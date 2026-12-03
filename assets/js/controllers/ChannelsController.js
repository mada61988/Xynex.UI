/**
 * ChannelsController.js
 * Manages the Channels & Meta Integration workflow, state transitions,
 * real Meta OAuth popup/redirect exchange, MySQL channel persistence,
 * and live webhook routing simulations.
 */
import { ChannelsView } from '../views/ChannelsView.js';
import { ApiService } from '../services/ApiServices.js';
import { CONFIG } from '../config.js';

export class ChannelsController {
  constructor(authModel = null, dashboardModel = null, dashboardView = null) {
    this.authModel = authModel;
    this.dashboardModel = dashboardModel;
    this.dashboardView = dashboardView;

    this.view = new ChannelsView();
    this.apiService = new ApiService();

    // Application state
    this.selectedPageIndex = 0;
    this.fetchedMetaPages = [];
    this.connectedPage = null;
    this.autoReplyState = { fb: true, ig: true };
    this.isSimulating = false;
    this.isInitialized = false;
    this.isModalBound = false;
    this.activeWorkspaceId = null;
    this.onChannelsChanged = null;
    this.boundPostMessageListener = null;
  }

  /**
   * Mounts the Channels controller for a specific workspace inside Workspace Detail
   * @param {string|number} workspaceId
   * @param {Function} onChannelsChanged - Callback to refresh workspace detail channels list
   */
  mountForWorkspace(workspaceId, onChannelsChanged) {
    this.activeWorkspaceId = String(workspaceId);
    this.onChannelsChanged = onChannelsChanged;
    this.view._initElements();

    if (!this.isModalBound) {
      this.bindModalEvents();
      this.isModalBound = true;
    }
  }

  /**
   * Binds modal interactions once per application lifecycle
   */
  bindModalEvents() {
    // 1. Close modal triggers
    if (this.view.modalCloseBtn) {
      this.view.modalCloseBtn.onclick = () => this.handleCloseModal();
    }
    if (this.view.modalCancelBtn1) {
      this.view.modalCancelBtn1.onclick = () => this.handleCloseModal();
    }
    if (this.view.modalCancelBtn2) {
      this.view.modalCancelBtn2.onclick = () => this.handleCloseModal();
    }

    // Close on backdrop click (outside the modal card)
    if (this.view.modal) {
      this.view.modal.onclick = (e) => {
        if (e.target === this.view.modal) {
          this.handleCloseModal();
        }
      };
    }

    // Close on Escape key
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.view.modal && !this.view.modal.classList.contains('hidden')) {
        this.handleCloseModal();
      }
    });

    // 2. Step 1 -> 2: Continue with Meta (launches Meta OAuth dialog)
    if (this.view.modalContinueBtn) {
      this.view.modalContinueBtn.onclick = () => this.handleStartMetaOAuth();
    }

    // 3. Step 2 -> 3: Connect Selected Page & Subscribe
    if (this.view.confirmPageBtn) {
      this.view.confirmPageBtn.onclick = () => this.handleConnectSelectedPage();
    }

    // 4. Listen for postMessage from the OAuth callback popup window
    if (!this.boundPostMessageListener) {
      this.boundPostMessageListener = this.handleOAuthPostMessage.bind(this);
      window.addEventListener('message', this.boundPostMessageListener);
    }
  }

  /**
   * Resolves the active workspace ID from models or localStorage fallback
   */
  getActiveWorkspaceId() {
    if (this.activeWorkspaceId) {
      return this.activeWorkspaceId;
    }
    if (this.dashboardModel?.currentSelectedWorkspaceId && this.dashboardModel.currentSelectedWorkspaceId !== 'all') {
      return this.dashboardModel.currentSelectedWorkspaceId;
    }
    const workspaces = this.dashboardModel?.getUserWorkspaces?.() || [];
    if (workspaces.length > 0 && workspaces[0].id) {
      return workspaces[0].id;
    }
    const stored = localStorage.getItem('activeWorkspaceId') || localStorage.getItem('currentWorkspaceId');
    if (stored && stored !== 'all') return stored;
    return null;
  }

  /**
   * Initializes event listeners once. Guarded by isInitialized flag.
   */
  async init() {
    this.view._initElements();

    const activeWsId = this.getActiveWorkspaceId();
    if (!activeWsId) {
      this.view.showToast('Please select a workspace before viewing channels.', 'warning');
      return;
    }

    // 1. Fetch live channels from backend
    try {
      await this.loadWorkspaceChannels(activeWsId);
    } catch (err) {
      console.warn('[ChannelsController] Failed to load workspace channels from backend:', err);
      this.syncView();
    }

    // 2. Check for OAuth callback code in URL (direct redirect fallback)
    await this.checkForUrlOAuthCode();

    // 3. Guard listeners binding to once only
    if (this.isInitialized) {
      return;
    }

    this.bindEvents();
    this.isInitialized = true;
  }

  /**
   * Fetches real channels attached to the active workspace from MySQL
   */
  async loadWorkspaceChannels(workspaceId) {
    if (!workspaceId) return;

    try {
      const channels = await this.apiService.fetchWorkspaceChannels(workspaceId);
      const channelList = Array.isArray(channels) ? channels : [];

      const fb = channelList.find(c => c.platform === 'facebook');
      const ig = channelList.find(c => c.platform === 'instagram');

      if (fb) {
        this.connectedPage = {
          id: fb.metaPageId || fb.meta_page_id || 'N/A',
          name: fb.pageName || fb.page_name || 'Facebook Page',
          category: 'Connected Business Page',
          fbChannelId: fb.id,
          igChannelId: ig ? ig.id : null,
          igHandle: ig ? (ig.pageName || ig.page_name || `@${fb.pageName || fb.page_name || 'instagram'}`) : null,
          igId: ig ? (ig.metaPageId || ig.meta_page_id) : null,
          sampleBuyerMsg: `Hi! Do you have any product stock or booking slots available at ${fb.pageName || fb.page_name || 'your store'}?`,
          sampleSaraReply: `Hi there! Thanks for reaching out to ${fb.pageName || fb.page_name || 'us'}. Sara AI is active and ready to assist you!`
        };

        this.autoReplyState = {
          fb: fb.isActive !== undefined ? Boolean(fb.isActive) : (fb.is_active !== undefined ? Boolean(fb.is_active) : true),
          ig: ig ? (ig.isActive !== undefined ? Boolean(ig.isActive) : (ig.is_active !== undefined ? Boolean(ig.is_active) : true)) : false
        };

        this.view.setConnectedState(
          this.connectedPage,
          this.autoReplyState,
          workspaceId,
          this.handleToggleAutoReply.bind(this),
          this.handleCopyId.bind(this),
          this.handleResetConnection.bind(this)
        );
      } else {
        this.connectedPage = null;
        this.view.setUnconnectedState();
      }
    } catch (err) {
      console.warn('[ChannelsController] loadWorkspaceChannels:', err);
      this.connectedPage = null;
      this.view.setUnconnectedState();
    }
  }

  /**
   * Checks if the window was redirected back with ?code=...&state=...
   */
  async checkForUrlOAuthCode() {
    const urlParams = new URLSearchParams(window.location.search);
    const code = urlParams.get('code');
    const state = urlParams.get('state');

    if (code) {
      // Remove query parameters from URL without reloading
      const cleanUrl = window.location.pathname + window.location.hash;
      window.history.replaceState({}, document.title, cleanUrl);

      this.view.openModal();
      this.view.updateProgressSteps(2);
      this.view.showModalLoading(
        'Exchanging Meta Token & Fetching Pages...',
        'GET /v21.0/me/accounts?fields=id,name,instagram_business_account'
      );

      try {
        const result = await this.apiService.exchangeMetaOAuthCode(code, state);
        this.handleMetaPagesReceived(result.pages);
      } catch (err) {
        console.error('[ChannelsController] Failed to exchange direct OAuth code:', err);
        this.view.showToast(err.serverMessage || err.message || 'Failed to exchange Meta code', 'info');
        this.view.closeModal(Boolean(this.connectedPage));
      }
    }
  }

  /**
   * Synchronizes the view with the current controller state
   */
  syncView() {
    const activeWsId = this.getActiveWorkspaceId();
    if (this.connectedPage) {
      this.view.setConnectedState(
        this.connectedPage,
        this.autoReplyState,
        activeWsId,
        this.handleToggleAutoReply.bind(this),
        this.handleCopyId.bind(this),
        this.handleResetConnection.bind(this)
      );
    } else {
      this.view.setUnconnectedState();
    }
  }

  /**
   * Binds user event listeners for modal and simulation interactions
   */
  bindEvents() {
    // 1. Open OAuth modal button
    if (this.view.btnOpenModal) {
      this.view.btnOpenModal.addEventListener('click', () => this.handleOpenModal());
    }

    // 2. Close modal triggers
    if (this.view.modalCloseBtn) {
      this.view.modalCloseBtn.addEventListener('click', () => this.handleCloseModal());
    }
    if (this.view.modalCancelBtn1) {
      this.view.modalCancelBtn1.addEventListener('click', () => this.handleCloseModal());
    }
    if (this.view.modalCancelBtn2) {
      this.view.modalCancelBtn2.addEventListener('click', () => this.handleCloseModal());
    }

    // Close on backdrop click (outside the modal card)
    if (this.view.modal) {
      this.view.modal.addEventListener('click', (e) => {
        if (e.target === this.view.modal) {
          this.handleCloseModal();
        }
      });
    }

    // Close on Escape key
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.view.modal && !this.view.modal.classList.contains('hidden')) {
        this.handleCloseModal();
      }
    });

    // 3. Step 1 -> 2: Continue with Meta (launches Meta OAuth dialog)
    if (this.view.modalContinueBtn) {
      this.view.modalContinueBtn.addEventListener('click', () => this.handleStartMetaOAuth());
    }

    // 4. Step 2 -> 3: Connect Selected Page & Subscribe
    if (this.view.confirmPageBtn) {
      this.view.confirmPageBtn.addEventListener('click', () => this.handleConnectSelectedPage());
    }

    // 5. Reset connection / switch page button
    if (this.view.btnResetConnection) {
      this.view.btnResetConnection.addEventListener('click', () => this.handleResetConnection());
    }

    // 6. Simulate incoming DM button
    if (this.view.simulateDmBtn) {
      this.view.simulateDmBtn.addEventListener('click', () => this.handleSimulateIncomingDM());
    }

    // 7. Listen for postMessage from the OAuth callback popup window
    if (!this.boundPostMessageListener) {
      this.boundPostMessageListener = this.handleOAuthPostMessage.bind(this);
      window.addEventListener('message', this.boundPostMessageListener);
    }
  }

  /**
   * Opens the Meta OAuth Modal in permissions overview step
   */
  handleOpenModal() {
    this.view.openModal();
  }

  /**
   * Closes the Meta OAuth Modal
   */
  handleCloseModal() {
    this.view.closeModal(Boolean(this.connectedPage));
  }

  /**
   * Initiates Meta OAuth flow: generates auth URL and opens OAuth popup
   */
  async handleStartMetaOAuth() {
    const activeWsId = this.getActiveWorkspaceId();
    if (!activeWsId) {
      this.view.showToast('Please select a workspace before connecting.', 'warning');
      return;
    }

    this.view.updateProgressSteps(2);
    this.view.showModalLoading(
      'Redirecting to Meta for Authorization...',
      'Opening https://www.facebook.com/v21.0/dialog/oauth'
    );

    try {
      const { authUrl } = await this.apiService.getMetaAuthUrl(activeWsId);

      // Open OAuth dialog in centered popup window
      const width = 620;
      const height = 750;
      const left = window.screenX + (window.outerWidth - width) / 2;
      const top = window.screenY + (window.outerHeight - height) / 2;

      const popup = window.open(
        authUrl,
        'xynex_meta_oauth',
        `width=${width},height=${height},left=${left},top=${top},status=0,menubar=0,toolbar=0,resizable=1`
      );

      if (!popup || popup.closed || typeof popup.closed === 'undefined') {
        // Popup was blocked by browser; fallback to full page redirect
        console.warn('[ChannelsController] Popup blocked, redirecting in same window');
        window.location.href = authUrl;
        return;
      }

      this.view.showModalLoading(
        'Waiting for Meta Authorization...',
        'Please complete login and select permissions in the Meta popup window.'
      );
    } catch (err) {
      console.error('[ChannelsController] Failed to generate Meta Auth URL:', err);
      this.view.showToast(err.serverMessage || err.message || 'Failed to start Meta OAuth', 'info');
      this.view.closeModal(Boolean(this.connectedPage));
    }
  }

  /**
   * Handles successful OAuth callback payload (from popup postMessage or direct redirect fallback)
   * @param {Object} payload - { workspaceId, pages }
   */
  handleOAuthSuccess(payload) {
    if (!payload) return;
    if (payload.workspaceId) {
      this.activeWorkspaceId = String(payload.workspaceId);
    }

    this.view._initElements();
    if (!this.isModalBound) {
      this.bindModalEvents();
      this.isModalBound = true;
    }

    this.view.openModal();
    this.handleMetaPagesReceived(payload.pages || []);
  }

  /**
   * Handles postMessage payloads emitted by the OAuth callback bridge
   */
  handleOAuthPostMessage(event) {
    // S3: Verify event origin
    const allowedOrigins = [
      window.location.origin,
      new URL(CONFIG.API_BASE_URL, window.location.href).origin
    ];
    if (!allowedOrigins.includes(event.origin)) {
      console.warn('[ChannelsController] Ignored postMessage from unauthorized origin:', event.origin);
      return;
    }

    // Only handle messages structured from our Meta callback bridge
    if (!event.data || typeof event.data !== 'object') return;

    if (event.data.type === 'META_OAUTH_SUCCESS') {
      this.handleOAuthSuccess(event.data);
    } else if (event.data.type === 'META_OAUTH_ERROR') {
      console.error('[ChannelsController] Meta OAuth error received:', event.data.error);
      this.view.showToast(event.data.error || 'Meta authorization was cancelled or failed.', 'info');
      this.view.closeModal(Boolean(this.connectedPage));
    }
  }

  /**
   * Processes received Facebook pages & Instagram accounts and populates the modal list
   */
  handleMetaPagesReceived(rawPages) {
    if (!rawPages || rawPages.length === 0) {
      this.view.showToast('No Facebook Pages found under this Meta account. Please create or manage a Page first.', 'info');
      this.view.closeModal(Boolean(this.connectedPage));
      return;
    }

    // Normalize for the view template
    this.fetchedMetaPages = rawPages.map(page => {
      const ig = page.instagramBusinessAccount || null;
      return {
        id: String(page.id),
        name: page.name,
        category: page.category || 'Business Page',
        accessToken: page.accessToken,
        igHandle: ig ? (ig.username ? `@${ig.username}` : (ig.name || `@${page.name.toLowerCase().replace(/\s+/g, '')}`)) : null,
        igId: ig ? String(ig.id) : null,
        instagramBusinessAccount: ig
      };
    });

    this.selectedPageIndex = 0;
    this.view.updateProgressSteps(2);
    this.view.showPagesList(
      this.fetchedMetaPages,
      this.selectedPageIndex,
      (idx) => this.handleSelectPage(idx)
    );
  }

  /**
   * Selects a page radio option
   */
  handleSelectPage(index) {
    this.selectedPageIndex = index;
    this.view.showPagesList(
      this.fetchedMetaPages,
      this.selectedPageIndex,
      (idx) => this.handleSelectPage(idx)
    );
  }

  /**
   * Step 2 -> Step 3: Subscribes Webhook and transitions to Connected Bento View
   */
  async handleConnectSelectedPage() {
    const page = this.fetchedMetaPages[this.selectedPageIndex];
    if (!page) {
      this.view.showToast('Please select a Facebook Page to connect.', 'info');
      return;
    }

    const activeWsId = this.getActiveWorkspaceId();

    this.view.showModalLoading(
      'Subscribing Webhook & Saving Channel...',
      `POST /v21.0/${page.id}/subscribed_apps`
    );

    try {
      await this.apiService.connectMetaPage({
        workspaceId: activeWsId,
        facebookPage: {
          id: page.id,
          name: page.name,
          accessToken: page.accessToken
        },
        instagramAccount: page.instagramBusinessAccount ? {
          id: page.instagramBusinessAccount.id,
          username: page.instagramBusinessAccount.username,
          name: page.instagramBusinessAccount.name
        } : null
      });

      this.view.showToast(`Connected "${page.name}" & subscribed webhooks!`, 'success');
      this.view.closeModal(true);

      // Notify workspace detail to refresh channels list
      if (typeof this.onChannelsChanged === 'function') {
        await this.onChannelsChanged(activeWsId);
      }
    } catch (err) {
      console.error('[ChannelsController] Failed to connect page:', err);
      this.view.showToast(err.serverMessage || err.message || 'Failed to save channel connection', 'info');
      this.view.closeModal(Boolean(this.connectedPage));
    }
  }

  /**
   * Helper to display notifications using DashboardView or ChannelsView
   */
  _notifyToast({ type = 'info', message = '' } = {}) {
    if (this.dashboardView && typeof this.dashboardView.showToast === 'function') {
      this.dashboardView.showToast({ type, message });
    } else if (this.view && typeof this.view.showToast === 'function') {
      this.view.showToast(message, type === 'error' ? 'error' : (type === 'success' ? 'success' : 'info'));
    }
  }

  /**
   * Toggles Sara AI Auto-Reply for a channel
   */
  async handleToggleAutoReply(channelIdOrPlatform, currentStatus) {
    let channelId = channelIdOrPlatform;
    let newStatus;

    if (channelIdOrPlatform === 'fb' || channelIdOrPlatform === 'ig') {
      channelId = channelIdOrPlatform === 'fb' ? this.connectedPage?.fbChannelId : this.connectedPage?.igChannelId;
      newStatus = !this.autoReplyState[channelIdOrPlatform];
    } else {
      newStatus = !currentStatus;
    }

    if (!channelId) {
      this._notifyToast({ type: 'error', message: 'Channel record not found for toggle.' });
      return;
    }

    // Set loading spinner state on toggle button
    if (this.dashboardView && typeof this.dashboardView.setChannelToggleLoading === 'function') {
      this.dashboardView.setChannelToggleLoading(channelId, true);
    }
    if (this.view && typeof this.view.setChannelToggleLoading === 'function') {
      this.view.setChannelToggleLoading(channelIdOrPlatform, true);
    }

    try {
      await this.apiService.updateChannelStatus(channelId, newStatus, { timeout: 15000 });

      if (channelIdOrPlatform === 'fb' || channelIdOrPlatform === 'ig') {
        this.autoReplyState[channelIdOrPlatform] = newStatus;
      }

      this._notifyToast({
        type: newStatus ? 'success' : 'info',
        message: `Sara AI Auto-Reply ${newStatus ? 'enabled' : 'paused'}.`
      });

      const activeWsId = this.getActiveWorkspaceId();
      if (typeof this.onChannelsChanged === 'function') {
        await this.onChannelsChanged(activeWsId);
      }
    } catch (err) {
      console.error('[ChannelsController] updateChannelStatus error:', err);

      // Revert loading spinner on error or timeout
      if (this.dashboardView && typeof this.dashboardView.setChannelToggleLoading === 'function') {
        this.dashboardView.setChannelToggleLoading(channelId, false);
      }
      if (this.view && typeof this.view.setChannelToggleLoading === 'function') {
        this.view.setChannelToggleLoading(channelIdOrPlatform, false);
      }

      const errorMessage = err.isTimeout
        ? 'Cannot connect to server. Request timed out.'
        : (err.serverMessage || err.message || 'Failed to update channel status.');

      this._notifyToast({
        type: 'error',
        message: errorMessage
      });
    }
  }

  /**
   * Disconnects a channel from the workspace
   */
  async handleDisconnectChannel(channelId) {
    if (!channelId) return;

    try {
      await this.apiService.deleteChannel(channelId);
      this.view.showToast('Channel disconnected successfully.', 'info');

      const activeWsId = this.getActiveWorkspaceId();
      if (typeof this.onChannelsChanged === 'function') {
        await this.onChannelsChanged(activeWsId);
      }
    } catch (err) {
      console.error('[ChannelsController] deleteChannel error:', err);
      this.view.showToast(err.serverMessage || 'Failed to disconnect channel', 'info');
    }
  }

  /**
   * Copies an ID to the clipboard with toast confirmation
   */
  handleCopyId(text, label) {
    if (!text) return;

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text)
        .then(() => {
          this.view.showToast(`Copied ${label}: ${text}`, 'success');
        })
        .catch(() => {
          this._fallbackCopy(text, label);
        });
    } else {
      this._fallbackCopy(text, label);
    }
  }

  /**
   * Fallback copy mechanism for iframe / restricted clipboard environments
   */
  _fallbackCopy(text, label) {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      this.view.showToast(`Copied ${label}: ${text}`, 'success');
    } catch (err) {
      this.view.showToast('Unable to copy ID to clipboard.', 'info');
    }
  }

  /**
   * Simulates an incoming DM webhook with 3-stage animated trace
   */
  handleSimulateIncomingDM() {
    if (!this.connectedPage || this.isSimulating) return;
    this.isSimulating = true;

    const activeWsId = this.getActiveWorkspaceId();
    this.view.runWebhookTrace(
      this.connectedPage,
      this.autoReplyState,
      activeWsId,
      () => {
        this.isSimulating = false;
      }
    );
  }

  /**
   * Resets connection back to the Unconnected State and deletes rows from backend
   */
  async handleResetConnection() {
    if (!confirm('Are you sure you want to disconnect this Meta Page and Instagram account?')) {
      return;
    }

    try {
      if (this.connectedPage?.fbChannelId) {
        await this.apiService.deleteChannel(this.connectedPage.fbChannelId);
      }
      if (this.connectedPage?.igChannelId) {
        await this.apiService.deleteChannel(this.connectedPage.igChannelId);
      }
    } catch (err) {
      console.warn('[ChannelsController] Failed to delete channel on backend:', err);
    }

    this.connectedPage = null;
    this.selectedPageIndex = 0;
    this.autoReplyState = { fb: true, ig: true };
    this.view.setUnconnectedState();
    this.view.showToast('Channels disconnected. Ready to connect a new page.', 'info');
  }
}
