import { ChatsController } from './ChatsController.js';
import { ChannelsController } from './ChannelsController.js';
import { WorkspaceWizardController } from './WorkspaceWizardController.js';
import { WorkspaceWizardModel } from '../models/WorkspaceWizardModel.js';
import { WorkspaceWizardView } from '../views/WorkspaceWizardView.js';
import { pollingService, POLLING_INTERVALS } from '../services/PollingService.js';

export class DashboardController {
  constructor(model, view, authModel = null, wizardController = null) {
    this.model = model;
    this.view = view;
    this.authModel = authModel;
    this.wizardController = wizardController;
    this.messagesPollInterval = null;
    this.messagesTickerInterval = null;
    this.lastMessagesSyncedTime = null;
    this.currentSelectedWorkspaceId = 'all';
    this.cachedOverallData = null;
    this.cachedWorkspaceChannelData = null;
    this.selectedSalesRange = '30d';
    this.selectedSalesCurrency = null;
    this.cachedSalesOverviewData = null;
    this.salesOverviewRequestSeq = 0;
    this.selectedProductsWorkspaceId = null;
    this.chatsController = new ChatsController(this.authModel, this.model);
    this.channelsController = new ChannelsController(this.authModel, this.model, this.view);

    if (!this.wizardController) {
      const wizardModel = new WorkspaceWizardModel(this.model.apiService, this.model);
      const wizardView = new WorkspaceWizardView();
      this.wizardController = new WorkspaceWizardController(wizardModel, wizardView, this.model);
    }

    this.wizardController.onOpenWorkspaceDetail = (workspaceId) => {
      this.openWorkspaceDetail(workspaceId);
    };
    this.wizardController.onWorkspaceActivated = (workspaceId) => {
      this.cachedAllWorkspaces = null;
      this.hasLoadedWorkspaces = false;
      if (this.model) {
        this.model.cachedUserWorkspaces = null;
      }
    };
    this.wizardController.onOpenAddProduct = ({ workspaceId, onSubmit }) => {
      const openFn = this.view.openCreateProductDrawer || this.view.openCreateProductModal;
      openFn.call(this.view, { workspaceId, onSubmit });
    };

    // Cache state to eliminate duplicate loading spinners
    this.hasLoadedOverview = false;
    this.hasLoadedUsers = false;
    this.cachedUsers = null;
    this.hasLoadedWorkspaces = false;
    this.cachedAllWorkspaces = null;
    this.productsCache = new Map(); // workspaceId -> products array
    this.cachedProductsHandlers = null;
    this.pollingRegistered = false;
  }

  updateSidebarUser() {
    const user = this.authModel?.user || window.Clerk?.user;
    if (user && typeof this.view?.renderSidebarUserProfile === 'function') {
      this.view.renderSidebarUserProfile(user);
    }
  }

  async init() {
    // 0. Render sidebar user profile from signed-in Clerk user
    this.updateSidebarUser();

    // 1. Delegate basic drawer and filter controls
    this.view.bindSidebarToggle((isOpen) => this.view.toggleSidebar(isOpen));
    this.view.bindTimeframeSelection(this.handleTimeframeChange.bind(this));

    // 2. Delegate sidebar navigation (e.g. #overview, #users)
    this.view.bindNavigation(this.handleNavigation.bind(this));

    // 3. Delegate role inline edit and save actions
    this.view.bindRoleActions({
      onEdit: this.handleEditRole.bind(this),
      onSave: this.handleSaveRole.bind(this)
    });

    // 3b. Delegate Add Workspace button click
    this.view.bindAddWorkspace(() => {
      window.location.hash = 'create-workspace';
    });

    // 3c. Delegate Create Channel form
    this.view.bindCreateChannel({
      onSubmit: this.handleCreateChannel.bind(this),
      onCancel: () => {
        if (this.currentDetailWorkspace) {
          this.openWorkspaceDetail(this.currentDetailWorkspace.id);
        } else {
          window.location.hash = 'workspaces';
        }
      }
    });

    // 3d. Header breadcrumb navigation handler
    this.view.onBreadcrumbNavigate = (target, workspaceId) => {
      if (target === 'workspaces') {
        window.location.hash = 'workspaces';
      } else if (target === 'create-workspace') {
        window.location.hash = 'create-workspace';
      } else if (target === 'workspace-detail' && workspaceId) {
        this.openWorkspaceDetail(workspaceId);
      }
    };

    // 4. Handle initial section display based on URL hash
    let initialHash = window.location.hash.replace('#', '') || 'overview';
    const isOAuthCallback = window.location.hash.startsWith('#meta-oauth-callback=');
    if (isOAuthCallback) {
      initialHash = 'workspaces';
    }
    const initialSidebarSection = (initialHash.startsWith('create-workspace') || initialHash.startsWith('edit-workspace')) ? 'workspaces' : initialHash;
    this.view.setActiveSidebarLink(initialSidebarSection);
    await this.handleNavigation(initialHash);

    window.addEventListener('hashchange', () => {
      const fullHash = window.location.hash || '';
      if (fullHash.startsWith('#meta-oauth-callback=')) {
        this.checkMetaOAuthCallback();
        return;
      }
      const hash = fullHash.replace('#', '') || 'overview';
      const sidebarSection = (hash.startsWith('create-workspace') || hash.startsWith('edit-workspace')) ? 'workspaces' : hash;
      this.view.setActiveSidebarLink(sidebarSection);
      this.handleNavigation(hash);
    });

    // 5. Initial metrics payload for overview
    const metrics = await this.model.fetchMetrics();
    this.view.renderMetrics(metrics);

    // 6. Concurrently fetch all initial dashboard data from the database
    this.view.showPageLoading("Initializing dashboard data...");
    try {
      await Promise.allSettled([
        this.loadMessagesCount(),
        this.loadProfilesMetric(),
        this.loadDmToCheckout(),
        this.loadTotalSales(),
        this.loadPlacedOrders(),
        this.loadSalesOverview({ showLoading: true })
      ]);
      this.hasLoadedOverview = true;
    } finally {
      this.view.hidePageLoading();
    }
    this.setupBackgroundPolling();

    // Check if redirected from Meta OAuth callback with payload in hash (when window.opener is null)
    if (isOAuthCallback) {
      await this.checkMetaOAuthCallback();
    }


// 7. Re-fetch ONLY if the authenticated user actually changes
    if (this.authModel) {
      let currentUserId = this.authModel?.user?.id || window.Clerk?.user?.id;

      this.authModel.onAuthStateChange(async ({ user }) => {
        if (user) {
          this.updateSidebarUser();
        }
        // Only trigger loading overlay if user.id exists AND is different from currentUserId
        if (user && user.id && user.id !== currentUserId) {
          currentUserId = user.id;
          this.view.showPageLoading("Updating session data...");
          try {
            await Promise.allSettled([
              this.loadMessagesCount(),
              this.loadProfilesMetric(),
              this.loadDmToCheckout(),
              this.loadTotalSales(),
              this.loadPlacedOrders(),
              this.loadSalesOverview({ showLoading: true })
            ]);
          } finally {
            this.view.hidePageLoading();
          }
        }
      });
    }
  }

  setupBackgroundPolling() {
    if (this.pollingRegistered) return;
    this.pollingRegistered = true;

    // 1-second ticker to update "last synced X seconds"
    if (!this.messagesTickerInterval) {
      this.messagesTickerInterval = setInterval(() => {
        if (this.lastMessagesSyncedTime) {
          const elapsed = Math.floor((Date.now() - this.lastMessagesSyncedTime) / 1000);
          this.view.updateMessagesLastSynced(elapsed);
        }
      }, 1000);
    }

    // Task 1: Overview Live Messages Count (Priority 2: 8 seconds)
    pollingService.register('overview_messages', {
      section: 'overview',
      interval: POLLING_INTERVALS.MESSAGES_COUNT,
      fetchFn: async () => {
        const clerkId = this.authModel?.user?.id || window.Clerk?.user?.id;
        if (!clerkId) return null;
        if (this.currentSelectedWorkspaceId && this.currentSelectedWorkspaceId !== 'all') {
          return await this.model.fetchWorkspaceMessagesCount(this.currentSelectedWorkspaceId);
        }
        return await this.model.fetchMessagesCount(clerkId);
      },
      onUpdate: (count, hasChanged) => {
        if (count !== null && count !== undefined) {
          this.view.renderMessagesCount(count, hasChanged);
          this.lastMessagesSyncedTime = Date.now();
          this.view.updateMessagesLastSynced(0);
        }
      }
    });

    // Task 2: Overview Placed Orders (Priority 2: 12 seconds)
    pollingService.register('overview_orders', {
      section: 'overview',
      interval: POLLING_INTERVALS.PLACED_ORDERS,
      fetchFn: async () => {
        const clerkId = this.authModel?.user?.id || window.Clerk?.user?.id;
        if (!clerkId) return null;
        return await this.model.fetchPlacedOrders({
          clerkId,
          workspaceId: this.currentSelectedWorkspaceId
        });
      },
      onUpdate: (orders, hasChanged) => {
        if (Array.isArray(orders)) {
          this.view.renderPlacedOrders(orders, hasChanged);
        }
      }
    });

    // Task 3: Overview Sales & Conversion (Priority 2: 15 seconds)
    pollingService.register('overview_sales', {
      section: 'overview',
      interval: POLLING_INTERVALS.CONVERSION_SALES,
      fetchFn: async () => {
        const clerkId = this.authModel?.user?.id || window.Clerk?.user?.id;
        if (!clerkId) return null;
        const [sales, dm] = await Promise.allSettled([
          this.model.fetchTotalSales({ clerkId, workspaceId: this.currentSelectedWorkspaceId }),
          this.model.fetchDmToCheckout({ clerkId, workspaceId: this.currentSelectedWorkspaceId })
        ]);
        return {
          sales: sales.status === 'fulfilled' ? sales.value : null,
          dm: dm.status === 'fulfilled' ? dm.value : null
        };
      },
      onUpdate: (data, hasChanged) => {
        if (data?.sales) this.view.renderTotalSales(data.sales, hasChanged);
        if (data?.dm !== null && data?.dm !== undefined) this.view.renderDmToCheckout(data.dm, hasChanged);
      }
    });

    // Task 3b: Overview Sales Overview Chart (Priority 2: 15 seconds)
    pollingService.register('sales_overview', {
      section: 'overview',
      interval: 15000,
      fetchFn: async () => {
        const workspaceId = this.currentSelectedWorkspaceId || 'all';
        const range = this.selectedSalesRange || '30d';
        const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Cairo';
        return await this.model.fetchSalesOverview({
          workspaceId,
          range,
          timezone,
          forceRefresh: true
        });
      },
      compareFn: (a, b) => {
        try {
          return JSON.stringify(a) === JSON.stringify(b);
        } catch (_) {
          return a === b;
        }
      },
      onUpdate: (data, hasChanged) => {
        if (!data) return;
        const currentWs = this.currentSelectedWorkspaceId || 'all';
        const currentRange = this.selectedSalesRange || '30d';
        if (String(data.workspaceId) !== String(currentWs) || data.range !== currentRange) {
          return;
        }
        if (hasChanged) {
          this.cachedSalesOverviewData = data;
          this.view.renderSalesOverview(data, {
            selectedRange: this.selectedSalesRange,
            selectedCurrency: this.selectedSalesCurrency,
            channelsData: this.getChannelsSummaryForSelection(),
            onRangeChange: (newRange) => this.handleSalesRangeChange(newRange),
            onCurrencyChange: (newCurrency) => this.handleSalesCurrencyChange(newCurrency),
            onRetry: () => this.loadSalesOverview({ showLoading: true })
          });
        }
      }
    });

    // Task 4: Overview Channels Status (Priority 3: 25 seconds)
    pollingService.register('overview_channels', {
      section: 'overview',
      interval: POLLING_INTERVALS.CHANNELS_STATUS,
      fetchFn: async () => {
        const clerkId = this.authModel?.user?.id || window.Clerk?.user?.id;
        if (!clerkId) return null;
        if (this.currentSelectedWorkspaceId && this.currentSelectedWorkspaceId !== 'all') {
          return await this.model.fetchWorkspaceChannels(this.currentSelectedWorkspaceId);
        }
        return await this.model.fetchUserWorkspaces(clerkId);
      },
      onUpdate: (channelData, hasChanged) => {
        if (channelData) {
          if (this.currentSelectedWorkspaceId && this.currentSelectedWorkspaceId !== 'all') {
            this.cachedWorkspaceChannelData = channelData;
            this.view.renderChannelsMetric(channelData, hasChanged);
          } else {
            this.cachedOverallData = channelData;
            this.view.renderChannelsMetric({
              totalChannels: channelData.totalChannels,
              activeChannels: channelData.activeChannels,
              percentageOperational: channelData.percentageOperational
            }, hasChanged);
          }
          if (this.cachedSalesOverviewData) {
            this.view.renderSalesOverview(this.cachedSalesOverviewData, {
              selectedRange: this.selectedSalesRange,
              selectedCurrency: this.selectedSalesCurrency,
              channelsData: this.getChannelsSummaryForSelection(),
              onRangeChange: (newRange) => this.handleSalesRangeChange(newRange),
              onCurrencyChange: (newCurrency) => this.handleSalesCurrencyChange(newCurrency),
              onRetry: () => this.loadSalesOverview({ showLoading: true })
            });
          }
        }
      }
    });

    // Task 5: Users Table Directory (Priority 4: 45 seconds)
    pollingService.register('users_table', {
      section: 'users',
      interval: POLLING_INTERVALS.USERS_DIRECTORY,
      fetchFn: async () => {
        return await this.model.fetchUsers();
      },
      onUpdate: (users, hasChanged) => {
        if (Array.isArray(users)) {
          this.cachedUsers = users;
          this.view.renderUsersTable(users, hasChanged);
        }
      }
    });

    // Task 6: Workspaces Directory (Priority 4: 60 seconds)
    pollingService.register('workspaces_cards', {
      section: 'workspaces',
      interval: POLLING_INTERVALS.WORKSPACES_LIST,
      fetchFn: async () => {
        return await this.model.fetchAllWorkspaces();
      },
      onUpdate: (workspaces, hasChanged) => {
        if (Array.isArray(workspaces)) {
          this.cachedAllWorkspaces = workspaces;
          this.view.renderWorkspacesCards(workspaces, async (wsId) => {
            await this.openWorkspaceDetail(wsId);
          }, null, hasChanged);
        }
      }
    });

    // Task 7: Products Catalog (Priority 3: 35 seconds)
    pollingService.register('products_grid', {
      section: 'products',
      interval: POLLING_INTERVALS.PRODUCTS_CATALOG,
      fetchFn: async () => {
        if (!this.selectedProductsWorkspaceId) return null;
        return await this.model.fetchWorkspaceProducts(this.selectedProductsWorkspaceId);
      },
      onUpdate: (products, hasChanged) => {
        if (Array.isArray(products) && this.selectedProductsWorkspaceId) {
          this.productsCache.set(this.selectedProductsWorkspaceId, products);
          this.view.renderProductsCatalog(products, this.cachedProductsHandlers || {}, hasChanged);
        }
      }
    });
  }

  async loadMessagesCount(isBackground = false) {
    const clerkId = this.authModel?.user?.id || window.Clerk?.user?.id;
    if (!clerkId) {
      this.view.renderMessagesCountError("Authentication required");
      return;
    }

    if (!isBackground) {
      this.view.setMessagesCountLoading();
    }

    try {
      const count = await this.model.fetchMessagesCount(clerkId);
      this.view.renderMessagesCount(count);
      this.lastMessagesSyncedTime = Date.now();
      this.view.updateMessagesLastSynced(0);
    } catch (err) {
      console.error("DashboardController: Error loading messages count:", err);
      const serverMessage = err.serverMessage || err.message || "Server did not respond";
      if (!isBackground) {
        this.view.renderMessagesCountError(serverMessage);
      }
    }
  }

  async loadWorkspaceMessagesCount(workspaceId, isBackground = false) {
    if (!workspaceId || workspaceId === 'all') {
      return this.loadMessagesCount(isBackground);
    }

    if (!isBackground) {
      this.view.setMessagesCountLoading();
    }

    try {
      const count = await this.model.fetchWorkspaceMessagesCount(workspaceId);
      this.view.renderMessagesCount(count);
      this.lastMessagesSyncedTime = Date.now();
      this.view.updateMessagesLastSynced(0);
    } catch (err) {
      console.error(`DashboardController: Error loading messages for workspace ${workspaceId}:`, err);
      const serverMessage = err.serverMessage || err.message || "Server did not respond";
      if (!isBackground) {
        this.view.renderMessagesCountError(serverMessage);
      }
    }
  }

  async loadProfilesMetric() {
    const clerkId = this.authModel?.user?.id || window.Clerk?.user?.id;
    if (!clerkId) {
      this.view.renderChannelsError("Authentication required");
      this.view.renderWorkspacesDropdown([], "Authentication required");
      return;
    }

    this.view.setChannelsLoading();
    try {
      // Calls fetchUserWorkspaces once and stores the workspaces to avoid redundant API requests
      const data = await this.model.fetchUserWorkspaces(clerkId);
      this.cachedOverallData = data;
      
      // Render overall channels metric (total channels across all profiles)
      this.view.renderChannelsMetric({
        totalChannels: data.totalChannels,
        activeChannels: data.activeChannels,
        percentageOperational: data.percentageOperational
      });

      // Render workspaces dropdown and wire selection handler
      this.view.renderWorkspacesDropdown(data.workspaces || data.profiles || [], null, async (selectedId) => {
        await this.handleWorkspaceSelection(selectedId);
      });
    } catch (err) {
      console.error("DashboardController: Error loading workspaces & channels metric:", err);
      const serverMessage = err.serverMessage || err.message || "Server did not respond";
      this.view.renderChannelsError(serverMessage);
      this.view.renderWorkspacesDropdown([], serverMessage);
    }
  }

  async handleWorkspaceSelection(selectedId) {
    this.currentSelectedWorkspaceId = selectedId;
    this.view.showPageLoading("Syncing workspace data...");

    try {
      if (selectedId === 'all') {
        // 1. Render overall channels metric across all workspaces
        if (this.cachedOverallData) {
          this.view.renderChannelsMetric({
            totalChannels: this.cachedOverallData.totalChannels,
            activeChannels: this.cachedOverallData.activeChannels,
            percentageOperational: this.cachedOverallData.percentageOperational
          });
        }

        // 2. Fetch overall user messages count, DM-to-checkout rate, total sales, and placed orders
        await Promise.allSettled([
          this.loadMessagesCount(),
          this.loadDmToCheckout('all'),
          this.loadTotalSales('all'),
          this.loadPlacedOrders('all'),
          this.loadSalesOverview({ showLoading: true })
        ]);
        return;
      }

      // A specific workspace is chosen:
      // Concurrently fetch channels, messages, DM-to-checkout rate, total sales, and placed orders for that workspace
      await Promise.allSettled([
        (async () => {
          this.view.setChannelsLoading();
          try {
            const channelData = await this.model.fetchWorkspaceChannels(selectedId);
            this.cachedWorkspaceChannelData = channelData;
            this.view.renderChannelsMetric(channelData);
          } catch (err) {
            console.error(`DashboardController: Error fetching channels for workspace ${selectedId}:`, err);
            const serverMessage = err.serverMessage || err.message || "Failed to load workspace channels";
            this.view.renderChannelsError(serverMessage);
          }
        })(),
        (async () => {
          await this.loadWorkspaceMessagesCount(selectedId);
        })(),
        (async () => {
          await this.loadDmToCheckout(selectedId);
        })(),
        (async () => {
          await this.loadTotalSales(selectedId);
        })(),
        (async () => {
          await this.loadPlacedOrders(selectedId);
        })(),
        (async () => {
          await this.loadSalesOverview({ showLoading: true });
        })()
      ]);
    } finally {
      // Hide the centered loading spinner once all data is fetched
      this.view.hidePageLoading();
    }
  }

  async loadPlacedOrders(workspaceId = null) {
    const clerkId = this.authModel?.user?.id || window.Clerk?.user?.id;
    if (!clerkId) {
      this.view.renderPlacedOrdersError("Authentication required");
      return;
    }

    this.view.setOrdersLoading();
    try {
      const orders = await this.model.fetchPlacedOrders({ clerkId, workspaceId });
      this.view.renderPlacedOrders(orders);
    } catch (err) {
      console.error("DashboardController: Error loading placed orders:", err);
      const serverMessage = err.serverMessage || err.message || "Failed to load placed orders";
      this.view.renderPlacedOrdersError(serverMessage);
    }
  }

  async loadTotalSales(workspaceId = null) {
    const clerkId = this.authModel?.user?.id || window.Clerk?.user?.id;
    if (!clerkId && (!workspaceId || workspaceId === 'all')) {
      this.view.renderTotalSalesError("Authentication required");
      return;
    }

    this.view.setTotalSalesLoading();
    try {
      const salesData = await this.model.fetchTotalSales({ clerkId, workspaceId });
      this.view.renderTotalSales(salesData);
    } catch (err) {
      console.error("DashboardController: Error loading total sales:", err);
      const serverMessage = err.serverMessage || err.message || "Server did not respond";
      this.view.renderTotalSalesError(serverMessage);
    }
  }

  async loadSalesOverview(options = { showLoading: true }) {
    const workspaceId = this.currentSelectedWorkspaceId || 'all';
    const range = this.selectedSalesRange || '30d';
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Cairo';
    const seq = ++this.salesOverviewRequestSeq;

    if (options.showLoading) {
      this.view.setSalesOverviewLoading();
    }

    try {
      const data = await this.model.fetchSalesOverview({
        workspaceId,
        range,
        timezone,
        forceRefresh: !options.showLoading
      });

      if (
        seq !== this.salesOverviewRequestSeq ||
        String(workspaceId) !== String(this.currentSelectedWorkspaceId || 'all') ||
        range !== (this.selectedSalesRange || '30d')
      ) {
        return;
      }

      this.cachedSalesOverviewData = data;
      pollingService.seedTaskData('sales_overview', data);

      this.view.renderSalesOverview(data, {
        selectedRange: this.selectedSalesRange,
        selectedCurrency: this.selectedSalesCurrency,
        channelsData: this.getChannelsSummaryForSelection(),
        onRangeChange: (newRange) => this.handleSalesRangeChange(newRange),
        onCurrencyChange: (newCurrency) => this.handleSalesCurrencyChange(newCurrency),
        onRetry: () => this.loadSalesOverview({ showLoading: true })
      });
    } catch (err) {
      if (
        seq !== this.salesOverviewRequestSeq ||
        String(workspaceId) !== String(this.currentSelectedWorkspaceId || 'all') ||
        range !== (this.selectedSalesRange || '30d')
      ) {
        return;
      }

      console.error("DashboardController: Error loading sales overview:", err);
      const serverMessage = err.serverMessage || err.message || "Failed to load sales overview";
      this.view.renderSalesOverviewError(serverMessage, () => this.loadSalesOverview({ showLoading: true }));
    }
  }

  async handleSalesRangeChange(newRange) {
    if (!newRange || newRange === this.selectedSalesRange) return;
    this.selectedSalesRange = newRange;
    await this.loadSalesOverview({ showLoading: true });
  }

  handleSalesCurrencyChange(newCurrency) {
    this.selectedSalesCurrency = newCurrency;
    if (this.cachedSalesOverviewData) {
      this.view.renderSalesOverview(this.cachedSalesOverviewData, {
        selectedRange: this.selectedSalesRange,
        selectedCurrency: this.selectedSalesCurrency,
        channelsData: this.getChannelsSummaryForSelection(),
        onRangeChange: (newRange) => this.handleSalesRangeChange(newRange),
        onCurrencyChange: (curr) => this.handleSalesCurrencyChange(curr),
        onRetry: () => this.loadSalesOverview({ showLoading: true })
      });
    }
  }

  getChannelsSummaryForSelection() {
    if (this.currentSelectedWorkspaceId === 'all') {
      return {
        totalChannels: this.cachedOverallData?.totalChannels || 0,
        activeChannels: this.cachedOverallData?.activeChannels || 0
      };
    }
    return {
      totalChannels: this.cachedWorkspaceChannelData?.totalChannels || 0,
      activeChannels: this.cachedWorkspaceChannelData?.activeChannels || 0
    };
  }

  async loadDmToCheckout(workspaceId = null) {
    const clerkId = this.authModel?.user?.id || window.Clerk?.user?.id;
    if (!clerkId && (!workspaceId || workspaceId === 'all')) {
      this.view.renderDmToCheckoutError("Authentication required");
      return;
    }

    this.view.setDmToCheckoutLoading();
    try {
      const percentage = await this.model.fetchDmToCheckout({ clerkId, workspaceId });
      this.view.renderDmToCheckout(percentage);
    } catch (err) {
      console.error("DashboardController: Error loading DM to checkout rate:", err);
      const serverMessage = err.serverMessage || err.message || "Server did not respond";
      this.view.renderDmToCheckoutError(serverMessage);
    }
  }

  async handleNavigation(target) {
    const section = target || 'overview';
    const baseSection = (section.startsWith('create-workspace') || section.startsWith('edit-workspace')) ? 'create-workspace' : section;
    pollingService.setActiveSection(baseSection);

    if (section === 'users') {
      this.view.showSection('users');

      // Loader visible ONLY on first entry when no data exists!
      if (!this.cachedUsers || !this.hasLoadedUsers) {
        this.view.renderUsersLoading();
        try {
          const users = await this.model.fetchUsers();
          this.cachedUsers = users;
          this.hasLoadedUsers = true;
          this.view.renderUsersTable(users);
          pollingService.seedTaskData('users_table', users);
        } catch (err) {
          console.error("DashboardController: Error fetching users:", err);
          const serverMessage = err.serverMessage || err.message || "Failed to communicate with server.";
          const status = err.status || (String(serverMessage).toLowerCase().includes('unauthorized') ? 401 : 403);
          this.view.renderUsersError({
            status: status,
            message: serverMessage
          }, () => this.handleNavigation('users'));
        }
      } else {
        // Cached data exists: render immediately with ZERO loader
        this.view.renderUsersTable(this.cachedUsers);
      }
    } else if (section === 'workspaces') {
      this.view.showSection('workspaces');

      // Loader visible ONLY on first entry when no data exists!
      if (!this.cachedAllWorkspaces || !this.hasLoadedWorkspaces) {
        this.view.renderWorkspacesCardsLoading();
        try {
          const workspaces = await this.model.fetchAllWorkspaces();
          this.cachedAllWorkspaces = workspaces;
          this.hasLoadedWorkspaces = true;
          this.view.renderWorkspacesCards(workspaces, async (workspaceId) => {
            await this.openWorkspaceDetail(workspaceId);
          });
          pollingService.seedTaskData('workspaces_cards', workspaces);
        } catch (err) {
          console.error("DashboardController: Error fetching workspaces:", err);
          const serverMessage = err.serverMessage || err.message || "Failed to communicate with server.";
          this.view.renderWorkspacesCardsError(serverMessage, () => this.handleNavigation('workspaces'));
        }
      } else {
        // Cached data exists: render immediately with ZERO loader
        this.view.renderWorkspacesCards(this.cachedAllWorkspaces, async (workspaceId) => {
          await this.openWorkspaceDetail(workspaceId);
        });
      }
    } else if (section === 'create-workspace' || section.startsWith('create-workspace/')) {
      this.view.showSection('create-workspace');
      let workspaceId = null;
      if (section.startsWith('create-workspace/')) {
        const rawId = section.slice('create-workspace/'.length);
        if (/^\d+$/.test(rawId) && Number(rawId) > 0) {
          workspaceId = Number(rawId);
        } else {
          // Reject non positive integers -> new wizard
          workspaceId = null;
        }
      }
      await this.wizardController.mount(workspaceId);
    } else if (section === 'edit-workspace' || section.startsWith('edit-workspace/')) {
      let workspaceId = null;
      if (section.startsWith('edit-workspace/')) {
        const rawId = section.slice('edit-workspace/'.length);
        if (/^\d+$/.test(rawId) && Number(rawId) > 0) {
          workspaceId = Number(rawId);
        }
      }
      if (!workspaceId) {
        window.location.hash = 'workspaces';
        return;
      }
      this.view.showSection('create-workspace');
      await this.wizardController.mount(workspaceId, { mode: 'edit' });
    } else if (section === 'products') {
      this.view.showSection('products');

      const clerkId = this.authModel?.user?.id || window.Clerk?.user?.id;
      let workspacesData = this.model.cachedUserWorkspaces;
      if (!workspacesData && clerkId) {
        try {
          workspacesData = await this.model.fetchUserWorkspaces(clerkId);
        } catch (e) {
          console.warn("DashboardController: Failed to fetch workspaces for products:", e);
        }
      }

      const workspaces = workspacesData?.workspaces || workspacesData?.profiles || [];

      // The first entering for this page, view the first workspace is for that user
      if (!this.selectedProductsWorkspaceId && workspaces.length > 0) {
        this.selectedProductsWorkspaceId = workspaces[0].id;
      }

      this.view.renderProductsWorkspaceOptions(workspaces, this.selectedProductsWorkspaceId);
      this.view.bindProductsWorkspaceChange(async (newWorkspaceId) => {
        await this.loadWorkspaceProducts(newWorkspaceId);
      });

      this.view.bindAddProductButton(() => {
        this.handleOpenCreateProduct();
      });

      if (this.selectedProductsWorkspaceId) {
        // If cached for this workspace, render with zero loader!
        if (this.productsCache.has(this.selectedProductsWorkspaceId)) {
          const cached = this.productsCache.get(this.selectedProductsWorkspaceId);
          this.view.renderProductsCatalog(cached, this.cachedProductsHandlers || {});
        } else {
          await this.loadWorkspaceProducts(this.selectedProductsWorkspaceId);
        }
      } else if (workspaces.length === 0) {
        this.view.renderProductsError("No workspaces found for this user.");
      }
    } else if (section === 'conversations' || section === 'chats') {
      this.view.showSection('conversations');
      if (this.chatsController) {
        await this.chatsController.init();
      }
    } else if (section === 'integrations') {
      this.view.showSection('integrations');
    } else if (section === 'analytics') {
      this.view.showSection('analytics');
    } else if (section === 'settings') {
      this.view.showSection('settings');
    } else {
      // Default to overview section
      this.view.showSection('overview');
      if (!this.hasLoadedOverview) {
        this.view.showPageLoading("Initializing dashboard data...");
        try {
          await Promise.allSettled([
            this.loadMessagesCount(),
            this.loadProfilesMetric(),
            this.loadDmToCheckout(),
            this.loadTotalSales(),
            this.loadPlacedOrders(),
            this.loadSalesOverview({ showLoading: true })
          ]);
          this.hasLoadedOverview = true;
        } finally {
          this.view.hidePageLoading();
        }
      } else if (this.cachedSalesOverviewData) {
        this.view.renderSalesOverview(this.cachedSalesOverviewData, {
          selectedRange: this.selectedSalesRange,
          selectedCurrency: this.selectedSalesCurrency,
          channelsData: this.getChannelsSummaryForSelection(),
          onRangeChange: (newRange) => this.handleSalesRangeChange(newRange),
          onCurrencyChange: (newCurrency) => this.handleSalesCurrencyChange(newCurrency),
          onRetry: () => this.loadSalesOverview({ showLoading: true })
        });
      }
    }
  }

  handleOpenCreateProduct() {
    if (!this.selectedProductsWorkspaceId) {
      this.view.showToast({ type: 'error', message: 'Please select a workspace before adding a product.' });
      return;
    }
    const openFn = this.view.openCreateProductDrawer || this.view.openCreateProductModal;
    openFn.call(this.view, {
      workspaceId: this.selectedProductsWorkspaceId,
      onSubmit: async (productData) => {
        await this.model.createProduct(productData);
        const count = Array.isArray(productData.productVariants) ? productData.productVariants.length : 1;
        this.view.showToast({ 
          type: 'success', 
          message: `Product "${productData.name}" with ${count} ${count === 1 ? 'variant' : 'variants'} created successfully!` 
        });
        await this.loadWorkspaceProducts(this.selectedProductsWorkspaceId);
      }
    });
  }

  async loadWorkspaceProducts(workspaceId, isBackground = false) {
    if (!workspaceId) return;
    this.selectedProductsWorkspaceId = workspaceId;
    if (!isBackground) {
      this.view.renderProductsLoading();
    }

    try {
      const products = await this.model.fetchWorkspaceProducts(workspaceId);
      this.productsCache.set(workspaceId, products);

      const handlers = {
        onAddProduct: () => this.handleOpenCreateProduct(),
        onProductClick: (product) => {
          this.view.openProductDetailsModal(product, {
            onEdit: (p) => {
              console.log("Editing product in modal:", p.id);
            },
            onSave: async (productId, updateData) => {
              await this.model.updateProduct(productId, updateData);
              this.view.showToast({ type: 'success', message: 'Product updated successfully.' });
              await this.loadWorkspaceProducts(this.selectedProductsWorkspaceId);
            },
            onDelete: async (productId) => {
              await this.model.deleteProduct(productId);
              this.view.showToast({ type: 'success', message: 'Product deleted.' });
              await this.loadWorkspaceProducts(this.selectedProductsWorkspaceId);
            },
            onAddAttribute: async (productId, attributeName) => {
              const updated = await this.model.addProductAttribute(productId, { attribute: attributeName });
              this.view.showToast({ type: 'success', message: `Attribute "${attributeName}" added.` });
              await this.loadWorkspaceProducts(this.selectedProductsWorkspaceId);
              return updated;
            },
            onEditAttribute: async (productId, oldAttribute, newAttribute) => {
              const updated = await this.model.updateProductAttribute(productId, oldAttribute, newAttribute);
              this.view.showToast({ type: 'success', message: `Attribute updated to "${newAttribute}".` });
              await this.loadWorkspaceProducts(this.selectedProductsWorkspaceId);
              return updated;
            },
            onDeleteAttribute: async (productId, attributeName) => {
              const updated = await this.model.deleteProductAttribute(productId, attributeName);
              this.view.showToast({ type: 'success', message: `Attribute "${attributeName}" removed.` });
              await this.loadWorkspaceProducts(this.selectedProductsWorkspaceId);
              return updated;
            }
          });
        },
        onAddAttribute: async (productId, attributeName) => {
          const updated = await this.model.addProductAttribute(productId, { attribute: attributeName });
          this.view.showToast({ type: 'success', message: `Attribute "${attributeName}" added.` });
          await this.loadWorkspaceProducts(this.selectedProductsWorkspaceId);
          return updated;
        },
        onEditAttribute: async (productId, oldAttribute, newAttribute) => {
          const updated = await this.model.updateProductAttribute(productId, oldAttribute, newAttribute);
          this.view.showToast({ type: 'success', message: `Attribute updated to "${newAttribute}".` });
          await this.loadWorkspaceProducts(this.selectedProductsWorkspaceId);
          return updated;
        },
        onDeleteAttribute: async (productId, attributeName) => {
          const updated = await this.model.deleteProductAttribute(productId, attributeName);
          this.view.showToast({ type: 'success', message: `Attribute "${attributeName}" removed.` });
          await this.loadWorkspaceProducts(this.selectedProductsWorkspaceId);
          return updated;
        }
      };

      if (typeof this.view.renderProductsCatalog === 'function') {
        this.view.renderProductsCatalog(products, handlers);
      } else {
        this.view.renderProductsGrid(products, handlers.onProductClick);
      }
    } catch (err) {
      console.error(`DashboardController: Error loading products for workspace ${workspaceId}:`, err);
      const serverMessage = err.serverMessage || err.message || "Failed to load products";
      this.view.renderProductsError(serverMessage, () => this.loadWorkspaceProducts(workspaceId));
    }
  }

  async openWorkspaceDetail(workspaceId) {
    this.view.showPageLoading("Loading workspace details...");
    try {
      let workspaces = this.model.cachedUserWorkspaces?.workspaces;
      if (!workspaces || workspaces.length === 0) {
        workspaces = await this.model.fetchAllWorkspaces();
      }
      const workspace = (workspaces || []).find(w => String(w.id) === String(workspaceId)) || {
        id: workspaceId,
        name: `Workspace #${workspaceId}`,
        status: 'active'
      };

      // Concurrently fetch channels and the 4 workspace metrics
      const [channelDataRes, salesRes, messagesRes, dmRes, ordersRes] = await Promise.allSettled([
        this.model.fetchWorkspaceChannels(workspaceId),
        this.model.fetchWorkspaceTotalSales(workspaceId),
        this.model.fetchWorkspaceMessagesCount(workspaceId),
        this.model.fetchWorkspaceDmToCheckout(workspaceId),
        this.model.fetchWorkspacePlacedOrders(workspaceId)
      ]);

      let channels = [];
      if (channelDataRes.status === 'fulfilled') {
        const cd = channelDataRes.value;
        channels = cd?.channels || (Array.isArray(cd) ? cd : (workspace.channels || []));
      } else {
        console.warn("Could not fetch workspace channels directly, using embedded channels:", channelDataRes.reason);
        channels = workspace.channels || [];
      }

      const metrics = {
        totalSales: salesRes.status === 'fulfilled' ? (salesRes.value?.formattedSales || '—') : '—',
        currency: salesRes.status === 'fulfilled' ? (salesRes.value?.currency || workspace.currencyCode || 'USD') : (workspace.currencyCode || 'USD'),
        messagesCount: messagesRes.status === 'fulfilled' ? (typeof messagesRes.value === 'number' ? messagesRes.value.toLocaleString() : messagesRes.value) : '—',
        dmToCheckout: dmRes.status === 'fulfilled' ? `${dmRes.value}%` : '—',
        placedOrdersCount: ordersRes.status === 'fulfilled' ? (Array.isArray(ordersRes.value) ? ordersRes.value.length : (ordersRes.value?.count ?? ordersRes.value ?? 0)) : '—'
      };

      this.currentDetailWorkspace = workspace;
      this.view.showSection('workspace-detail');

      const buildChannelCallbacks = (currentChannelsList) => ({
        onBackToWorkspaces: () => {
          this.handleNavigation('workspaces');
        },
        onConnectMeta: () => {
          this.channelsController.handleStartMetaOAuth();
        },
        onToggleStatus: (channelId, status) => {
          this.channelsController.handleToggleAutoReply(channelId, status);
        },
        onDisconnect: (channelId, info) => {
          this.channelsController.handleDisconnectChannel(channelId, info);
        },
        onCopyId: (text, label) => {
          this.channelsController.handleCopyId(text, label);
        },
        onConfigureChannel: (channelId) => {
          const channel = (currentChannelsList || []).find(c => Number(c.id) === Number(channelId)) || {
            id: channelId,
            platform: 'channel',
            isActive: true
          };
          this.openChannelConfig(workspace, channel, currentChannelsList);
        },
        onOpenEditWorkspace: () => {
          window.location.hash = `edit-workspace/${workspace.id}`;
        },
        onOpenCreateChannel: (ws) => {
          this.openCreateChannel(ws || workspace);
        }
      });

      this.view.renderWorkspaceDetailView(workspace, channels, metrics, buildChannelCallbacks(channels));

      // Mount ChannelsController scoped to this active workspace
      this.channelsController.mountForWorkspace(workspace.id, async () => {
        try {
          const refreshedData = await this.model.fetchWorkspaceChannels(workspace.id);
          const updatedChannels = refreshedData?.channels || (Array.isArray(refreshedData) ? refreshedData : []);
          this.view.updateWorkspaceDetailChannels(workspace, updatedChannels, buildChannelCallbacks(updatedChannels));
          // Refresh background caches
          this.loadProfilesMetric().catch(() => {});
        } catch (refreshErr) {
          console.warn('[DashboardController] Error refreshing workspace channels:', refreshErr);
        }
      });
    } catch (err) {
      console.error("DashboardController: Error opening workspace detail:", err);
    } finally {
      this.view.hidePageLoading();
    }
  }

  openCreateChannel(workspace) {
    this.currentDetailWorkspace = workspace;
    this.view.openCreateChannelView(workspace);
  }

  async handleCreateChannel(payload) {
    this.view.setCreateChannelLoading(true);
    try {
      await this.model.createChannel(payload);
      this.view.showCreateChannelFeedback({ type: 'success', message: 'Channel connected successfully!' });

      // Refresh workspaces/channels cache
      await this.loadProfilesMetric();

      // Return to workspace detail view
      setTimeout(() => {
        this.view.resetCreateChannelForm();
        this.openWorkspaceDetail(payload.workspaceId);
      }, 1500);
    } catch (err) {
      console.error("DashboardController: Error creating channel:", err);
      const serverMessage = err.serverMessage || err.message || "Failed to create channel";
      this.view.showCreateChannelFeedback({ type: 'error', message: serverMessage });
      this.view.setCreateChannelLoading(false);
    }
  }

  openChannelConfig(workspace, channel, allChannels) {
    this.view.renderChannelConfigView(workspace, channel, {
      onBackToWorkspaces: () => {
        this.handleNavigation('workspaces');
      },
      onBackToWorkspaceDetail: () => {
        this.openWorkspaceDetail(workspace.id);
      },
      onToggleStatus: async (channelId, newStatus) => {
        await this.model.updateChannelStatus(channelId, newStatus);
        channel.isActive = newStatus;
        const ch = (allChannels || []).find(c => Number(c.id) === Number(channelId));
        if (ch) ch.isActive = newStatus;
      },
      onSaveChannel: async (channelId, updatedData) => {
        await this.model.updateChannel(channelId, updatedData);
        channel.platform = updatedData.platform;
        channel.metaPageId = updatedData.metaPageId;
        channel.pageAccessToken = updatedData.pageAccessToken;
        const ch = (allChannels || []).find(c => Number(c.id) === Number(channelId));
        if (ch) {
          ch.platform = updatedData.platform;
          ch.metaPageId = updatedData.metaPageId;
          ch.pageAccessToken = updatedData.pageAccessToken;
        }
        await this.openWorkspaceDetail(workspace.id);
      },
      onDeleteChannel: async (channelId) => {
        await this.model.deleteChannel(channelId);
        const idx = (allChannels || []).findIndex(c => Number(c.id) === Number(channelId));
        if (idx !== -1) {
          allChannels.splice(idx, 1);
        }
        await this.loadProfilesMetric();
        await this.openWorkspaceDetail(workspace.id);
      }
    });
  }

  async handleEditRole(userId, currentRole) {
    this.view.setRoleCellLoading(userId);
    try {
      const roles = await this.model.fetchRoles();
      this.view.enableRoleEdit(userId, currentRole, roles);
    } catch (err) {
      console.error("DashboardController: Failed to fetch roles:", err);
      this.view.cancelRoleEdit(userId, currentRole);
      this.view.showToast({ type: 'error', message: "Failed to load roles. Please try again." });
    }
  }

  async handleSaveRole(userId, newRole) {
    try {
      await this.model.updateUserRole(userId, newRole);
      this.view.renderUserRoleSaved(userId, newRole);
      this.view.showToast({ type: 'success', message: `Role updated to ${newRole}` });
    } catch (err) {
      console.error("DashboardController: Failed to save user role:", err);
      this.view.cancelRoleEdit(userId, this.model.getUserRole(userId));
      this.view.showToast({ type: 'error', message: "Couldn't save role. Please try again." });
    }
  }

  async handleTimeframeChange(timeframe) {
    console.log(`DashboardController: Timeframe changed to ${timeframe}`);
    const metrics = await this.model.fetchMetrics(); 
    this.view.renderMetrics(metrics);
  }

  /**
   * Checks if redirected from Meta OAuth callback with encoded payload in URL hash
   * Fallback flow when window.opener is null
   */
  async checkMetaOAuthCallback() {
    const hash = window.location.hash || '';
    if (!hash.startsWith('#meta-oauth-callback=')) {
      return;
    }

    try {
      const rawEncoded = hash.slice('#meta-oauth-callback='.length);

      // 1. Immediately clear hash with replaceState so tokens/pages don't stay in the URL
      const cleanUrl = window.location.pathname + window.location.search;
      window.history.replaceState(null, document.title, cleanUrl);

      // Decode UTF-8 safe base64 payload
      const decodeBase64Utf8 = (base64Str) => {
        try {
          const binary = atob(base64Str);
          const bytes = Uint8Array.from(binary, c => c.charCodeAt(0));
          return new TextDecoder().decode(bytes);
        } catch (e) {
          return decodeURIComponent(escape(atob(base64Str)));
        }
      };

      const decodedStr = decodeBase64Utf8(decodeURIComponent(rawEncoded));
      const payload = JSON.parse(decodedStr);

      if (payload && payload.workspaceId) {
        // 2. Open the exact workspace detail view
        await this.openWorkspaceDetail(payload.workspaceId);

        // 3. Trigger channelsController to open the Page Selection Modal with pages
        if (this.channelsController && typeof this.channelsController.handleOAuthSuccess === 'function') {
          this.channelsController.handleOAuthSuccess(payload);
        }
      }
    } catch (err) {
      console.error('[DashboardController] Failed to parse Meta OAuth callback from hash:', err);
      this.view.showToast({
        type: 'error',
        message: 'Failed to process Meta authorization response.'
      });
    }
  }
}
