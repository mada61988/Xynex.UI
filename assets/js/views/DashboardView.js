import { getAppUrl } from '../config.js';
import { init3DEffects } from '../utils/uiEffects.js';
import { safeUrl } from '../utils/sanitize.js';

/**
 * Pure display-state resolver for workspaces based on status and channels.
 * Display only; DB status is untouched.
 *
 * - draft -> 'draft' (SETUP REQUIRED)
 * - active with >= 1 channel where isActive !== false -> 'live' (green LIVE)
 * - active with no active channel -> 'no_channel' (amber NO CHANNEL)
 * - suspended -> 'suspended'
 * - archived -> 'archived'
 * - other -> status || 'offline'
 *
 * @param {object|string} ws - Workspace object or status string
 * @param {Array<object>} [channels] - Optional channels array
 * @returns {string} display state key
 */
export function getWorkspaceDisplayState(ws, channels) {
  if (!ws) return 'unknown';
  const status = String(typeof ws === 'string' ? ws : (ws.status || '')).toLowerCase().trim();
  if (status === 'draft') return 'draft';
  if (status === 'active') {
    const chList = Array.isArray(channels)
      ? channels
      : (Array.isArray(ws?.channels) ? ws.channels : []);
    const hasActiveChannel = chList.some(c => c && c.isActive !== false && c.is_active !== false);
    return hasActiveChannel ? 'live' : 'no_channel';
  }
  if (status === 'suspended') return 'suspended';
  if (status === 'archived') return 'archived';
  return status || 'unknown';
}

export class DashboardView {
  constructor() {
    this.sidebar = document.getElementById('sidebar');
    this.backdrop = document.getElementById('sidebar-backdrop');
    this.openBtn = document.getElementById('open-sidebar-btn');
    this.closeBtn = document.getElementById('close-sidebar-btn');
    this.timeframeBtns = document.querySelectorAll('.timeframe-btn');
    this.sidebarLinks = document.querySelectorAll('.sidebar-link');
    this.overviewSection = document.getElementById('section-overview');
    this.usersSection = document.getElementById('section-users');
    this.workspacesSection = document.getElementById('section-workspaces');
    this.usersTableContainer = document.getElementById('users-table-container');
    this.usersCountBadge = document.getElementById('users-count-badge');
    this.workspacesCardsContainer = document.getElementById('workspaces-cards-container');
    this.workspacesCountBadge = document.getElementById('workspaces-count-badge');

    // Workspaces dropdown elements
    this.navbarWorkspacesContainer = document.getElementById('navbar-workspaces-container');
    this.workspacesWrapper = document.getElementById('workspaces-dropdown-wrapper') || document.getElementById('channels-dropdown-wrapper');
    this.workspacesBtn = document.getElementById('workspaces-dropdown-btn') || document.getElementById('channels-dropdown-btn');
    this.workspacesMenu = document.getElementById('workspaces-dropdown-menu') || document.getElementById('channels-dropdown-menu');
    this.workspacesList = document.getElementById('workspaces-dropdown-list') || document.getElementById('channels-dropdown-list');
    this.selectedWorkspaceIcon = document.getElementById('selected-workspace-icon') || document.getElementById('selected-channel-icon');
    this.selectedWorkspaceName = document.getElementById('selected-workspace-name') || document.getElementById('selected-channel-name');
    this.selectedWorkspaceId = 'all';
    this.onWorkspaceSelectCallback = null;

    // Page-level centered loading overlay
    this.pageLoadingOverlay = document.getElementById('page-loading-overlay');
    this.pageLoadingText = document.getElementById('page-loading-text');

    // Master-Detail Workspace Detail elements
    this.workspaceDetailSection = document.getElementById('section-workspace-detail');
    this.workspaceBreadcrumbs = document.getElementById('workspace-breadcrumbs');
    this.workspaceDetailContent = document.getElementById('workspace-detail-content');
    this.navbarBreadcrumbsContainer = document.getElementById('navbar-breadcrumbs-container');
    this.modalContainer = document.getElementById('modal-container');
    this.onBreadcrumbNavigate = null;

    // Create Workspace elements & callbacks
    this.createWorkspaceSection = document.getElementById('section-create-workspace');
    this.btnAddWorkspace = document.getElementById('btn-add-workspace');
    this.onAddWorkspaceCallback = null;

    // Create Channel elements & callbacks
    this.createChannelSection = document.getElementById('section-create-channel');
    this.formCreateChannel = document.getElementById('form-create-channel');
    this.onOpenCreateChannelCallback = null;

    // Conversations Section
    this.conversationsSection = document.getElementById('section-conversations');

    // Products Section
    this.productsSection = document.getElementById('section-products');
    this.productsGridContainer = document.getElementById('products-grid-container');
    this.productsWorkspaceSelect = document.getElementById('products-workspace-select');
    this.productsViewMode = 'table';
    this.cachedProducts = [];
    this.cachedProductsHandlers = null;

    // Integrations, Analytics & Settings sections
    this.integrationsSection = document.getElementById('section-integrations');
    this.analyticsSection = document.getElementById('section-analytics');
    this.settingsSection = document.getElementById('section-settings');

    // Callbacks for role editing
    this.onEditRoleClick = null;
    this.onSaveRoleClick = null;

    this._bindWorkspacesDropdownEvents();
    this._bindSidebarLogout();
    this._bindProductsViewToggle();
  }

  _bindSidebarLogout() {
    const logoutBtn = document.getElementById('sidebar-logout-btn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', async (e) => {
        e.preventDefault();
        if (window.Clerk) {
          try {
            await window.Clerk.signOut();
          } catch (_) {}
        }
        window.location.href = getAppUrl('signin.html');
      });
    }
  }

  /**
   * Populates the sidebar user profile block with data from the Clerk user.
   * Sets text via textContent and avatar image via .src.
   *
   * @param {object} user - Signed-in Clerk user object
   */
  renderSidebarUserProfile(user) {
    if (!user) return;

    const nameEl = document.getElementById('sidebar-user-name');
    const emailEl = document.getElementById('sidebar-user-email');
    const avatarEl = document.getElementById('sidebar-user-avatar');
    const initialsEl = document.getElementById('sidebar-user-initials');

    const primaryEmail = user.primaryEmailAddress?.emailAddress 
      || (Array.isArray(user.emailAddresses) && user.emailAddresses[0]?.emailAddress)
      || '';
    const fullName = (user.fullName || [user.firstName, user.lastName].filter(Boolean).join(' ')).trim();
    const displayName = fullName || user.username || primaryEmail || 'User';

    if (nameEl) {
      nameEl.textContent = displayName;
      nameEl.title = displayName;
    }

    if (emailEl) {
      emailEl.textContent = primaryEmail;
      emailEl.title = primaryEmail;
    }

    let initials = 'U';
    if (displayName) {
      const parts = displayName.trim().split(/[\s._-]+/).filter(Boolean);
      if (parts.length >= 2) {
        initials = (parts[0][0] + parts[1][0]).toUpperCase();
      } else {
        initials = displayName.slice(0, 2).toUpperCase();
      }
    }

    if (initialsEl) {
      initialsEl.textContent = initials;
    }

    const validAvatarUrl = safeUrl(user.imageUrl);
    if (avatarEl && validAvatarUrl) {
      avatarEl.src = validAvatarUrl;
      avatarEl.classList.remove('hidden');
      if (initialsEl) initialsEl.classList.add('hidden');

      avatarEl.addEventListener('error', () => {
        avatarEl.classList.add('hidden');
        if (initialsEl) initialsEl.classList.remove('hidden');
      });
    } else if (avatarEl) {
      avatarEl.classList.add('hidden');
      if (initialsEl) initialsEl.classList.remove('hidden');
    }
  }

  showPageLoading(message = "Syncing workspace data...") {
    if (this.pageLoadingText && message) {
      this.pageLoadingText.textContent = message;
    }
    if (this.pageLoadingOverlay) {
      this.pageLoadingOverlay.classList.remove('hidden');
    }
  }

  hidePageLoading() {
    if (this.pageLoadingOverlay) {
      this.pageLoadingOverlay.classList.add('hidden');
    }
  }

  flashUpdate(elementOrId) {
    const el = typeof elementOrId === 'string' ? document.getElementById(elementOrId) : elementOrId;
    if (!el) return;
    el.classList.remove('data-updated-pulse');
    void el.offsetWidth; // Trigger reflow to restart animation
    el.classList.add('data-updated-pulse');
    setTimeout(() => {
      if (el) el.classList.remove('data-updated-pulse');
    }, 1500);
  }

  bindCreateWorkspace({ onSubmit, onCancel }) {
    const form = document.getElementById('form-create-workspace');
    const nameInput = document.getElementById('create-workspace-name');
    const serviceTypeSelect = document.getElementById('create-workspace-service-type');
    const currencySelect = document.getElementById('create-workspace-currency');
    const submitBtn = document.getElementById('create-workspace-submit-btn');
    const cancelBtn = document.getElementById('back-to-workspaces-btn');

    if (!form || !submitBtn) return;

    // Real-time validation
    const checkFormValidity = () => {
      const name = nameInput.value.trim();
      const serviceType = serviceTypeSelect.value;
      const currencyCode = currencySelect.value;
      const isValid = Boolean(name && serviceType && currencyCode);

      if (isValid && !submitBtn.dataset.loading) {
        submitBtn.disabled = false;
        submitBtn.className = "w-full sm:w-auto px-7 py-3 rounded-xl font-semibold bg-[#FF6B1A] hover:bg-[#E55A0E] text-white text-xs sm:text-sm transition-all shadow-orange-glow-sm hover:shadow-orange-glow active:scale-[0.98] flex items-center justify-center gap-2 cursor-pointer";
      } else {
        submitBtn.disabled = true;
        submitBtn.className = "w-full sm:w-auto px-7 py-3 rounded-xl font-semibold bg-[#222630] text-syncora-slate opacity-40 cursor-not-allowed border border-white/10 text-xs sm:text-sm transition-all flex items-center justify-center gap-2";
      }
    };

    nameInput.addEventListener('input', checkFormValidity);
    [serviceTypeSelect, currencySelect].forEach(el => el.addEventListener('change', checkFormValidity));

    // Submit handler
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (submitBtn.disabled) return;
      
      const payload = {
        name: nameInput.value.trim(),
        serviceType: serviceTypeSelect.value,
        currencyCode: currencySelect.value
      };
      
      if (onSubmit) onSubmit(payload);
    });

    if (cancelBtn && onCancel) {
      cancelBtn.addEventListener('click', (e) => {
        e.preventDefault();
        onCancel();
      });
    }
  }

  setCreateWorkspaceLoading(isLoading) {
    const submitBtn = document.getElementById('create-workspace-submit-btn');
    if (!submitBtn) return;

    if (isLoading) {
      submitBtn.dataset.loading = "true";
      submitBtn.disabled = true;
      submitBtn.className = "w-full sm:w-auto px-7 py-3 rounded-xl font-semibold bg-[#222630] text-white opacity-80 cursor-wait border border-white/10 text-xs sm:text-sm transition-all flex items-center justify-center gap-2";
      submitBtn.innerHTML = `
        <svg class="animate-spin h-3.5 w-3.5 text-white" fill="none" viewBox="0 0 24 24">
          <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
          <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
        </svg>
        <span>Creating Workspace...</span>
      `;
    } else {
      delete submitBtn.dataset.loading;
      submitBtn.innerHTML = `
        <i class="fa-solid fa-plus text-xs"></i>
        <span>Create Workspace</span>
      `;
      // Dispatch input event to re-evaluate validity
      const nameInput = document.getElementById('create-workspace-name');
      if (nameInput) nameInput.dispatchEvent(new Event('input'));
    }
  }

  showCreateWorkspaceFeedback({ type, message }) {
    const fb = document.getElementById('create-workspace-feedback');
    if (!fb) return;

    fb.classList.remove('hidden');
    if (type === 'success') {
      fb.className = "mb-6 px-4 py-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center gap-3";
      fb.innerHTML = `
        <i class="fa-solid fa-circle-check text-emerald-400"></i>
        <span class="text-xs font-semibold text-emerald-300">${this._escape(message)}</span>
      `;
    } else {
      fb.className = "mb-6 px-4 py-3 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center gap-3";
      fb.innerHTML = `
        <i class="fa-solid fa-circle-exclamation text-rose-400"></i>
        <span class="text-xs font-semibold text-rose-300">${this._escape(message)}</span>
      `;
    }
  }

  resetCreateWorkspaceForm() {
    const form = document.getElementById('form-create-workspace');
    if (form) form.reset();
    
    const fb = document.getElementById('create-workspace-feedback');
    if (fb) fb.classList.add('hidden');

    const submitBtn = document.getElementById('create-workspace-submit-btn');
    if (submitBtn) {
      delete submitBtn.dataset.loading;
      submitBtn.disabled = true;
      submitBtn.className = "w-full sm:w-auto px-7 py-3 rounded-xl font-semibold bg-[#222630] text-syncora-slate opacity-40 cursor-not-allowed border border-white/10 text-xs sm:text-sm transition-all flex items-center justify-center gap-2";
      submitBtn.innerHTML = `
        <i class="fa-solid fa-plus text-xs"></i>
        <span>Create Workspace</span>
      `;
    }
  }

  bindAddWorkspace(handler) {
    this.onAddWorkspaceCallback = handler;

    document.addEventListener('click', (e) => {
      const btn = e.target.closest('#btn-add-workspace, [data-action="add-workspace"]');
      if (btn) {
        e.preventDefault();
        if (this.workspacesMenu) {
          this.workspacesMenu.classList.add('hidden');
        }
        handler();
      }
    });
  }

  openCreateChannelView(workspace) {
    const wsIdInput = document.getElementById('create-channel-workspace-id');
    const backBtnLabel = document.getElementById('back-to-workspace-detail-label');

    if (wsIdInput) wsIdInput.value = workspace.id;
    if (backBtnLabel) backBtnLabel.textContent = `Back to ${workspace.name || `Workspace #${workspace.id}`}`;

    this.renderHeaderBreadcrumbs([
      { label: 'Workspaces', target: 'workspaces', action: 'workspaces', icon: '<i class="fa-solid fa-briefcase text-xs text-zinc-400"></i>' },
      { label: workspace.name || `Workspace #${workspace.id}`, target: 'workspace-detail', action: 'workspace-detail', workspaceId: workspace.id },
      { label: 'Create Channel', icon: '<i class="fa-solid fa-circle-nodes text-xs text-white"></i>' }
    ]);

    this.resetCreateChannelForm();
    this.showSection('create-channel');
  }

  bindCreateChannel({ onSubmit, onCancel }) {
    const form = document.getElementById('form-create-channel');
    const wsIdInput = document.getElementById('create-channel-workspace-id');
    const platformSelect = document.getElementById('create-channel-platform');
    const platformIcon = document.getElementById('create-channel-platform-icon');
    const pageIdInput = document.getElementById('create-channel-page-id');
    const tokenInput = document.getElementById('create-channel-access-token');
    const toggleTokenBtn = document.getElementById('toggle-channel-token-visibility-btn');
    const submitBtn = document.getElementById('create-channel-submit-btn');
    const cancelBtn = document.getElementById('back-to-workspace-detail-btn');

    if (!form || !submitBtn) return;

    // Platform icon updater
    const updatePlatformIcon = () => {
      const val = platformSelect.value;
      if (platformIcon) {
        switch (val) {
          case 'instagram':
            platformIcon.innerHTML = `<i class="fa-brands fa-instagram text-pink-500"></i>`;
            break;
          case 'facebook':
            platformIcon.innerHTML = `<i class="fa-brands fa-facebook text-blue-500"></i>`;
            break;
          case 'whatsapp':
            platformIcon.innerHTML = `<i class="fa-brands fa-whatsapp text-emerald-400"></i>`;
            break;
          case 'telegram':
            platformIcon.innerHTML = `<i class="fa-brands fa-telegram text-sky-400"></i>`;
            break;
          case 'webchat':
            platformIcon.innerHTML = `<i class="fa-solid fa-comments text-amber-400"></i>`;
            break;
          default:
            platformIcon.innerHTML = `<i class="fa-solid fa-circle-nodes text-zinc-400"></i>`;
        }
      }
    };

    // Real-time validation
    const checkFormValidity = () => {
      const platform = platformSelect.value;
      const pageId = pageIdInput.value.trim();
      const token = tokenInput.value.trim();
      const isValid = Boolean(platform && pageId && token);

      if (isValid && !submitBtn.dataset.loading) {
        submitBtn.disabled = false;
        submitBtn.className = "w-full sm:w-auto px-7 py-3 rounded-xl font-semibold bg-[#FF6B1A] hover:bg-[#E55A0E] text-white text-xs sm:text-sm transition-all shadow-orange-glow-sm hover:shadow-orange-glow active:scale-[0.98] flex items-center justify-center gap-2 cursor-pointer";
      } else {
        submitBtn.disabled = true;
        submitBtn.className = "w-full sm:w-auto px-7 py-3 rounded-xl font-semibold bg-[#222630] text-syncora-slate opacity-40 cursor-not-allowed border border-white/10 text-xs sm:text-sm transition-all flex items-center justify-center gap-2";
      }
    };

    if (platformSelect) {
      platformSelect.addEventListener('change', () => {
        updatePlatformIcon();
        checkFormValidity();
      });
    }

    [pageIdInput, tokenInput].forEach(el => {
      if (el) el.addEventListener('input', checkFormValidity);
    });

    if (toggleTokenBtn && tokenInput) {
      toggleTokenBtn.addEventListener('click', () => {
        const type = tokenInput.getAttribute('type') === 'password' ? 'text' : 'password';
        tokenInput.setAttribute('type', type);
        toggleTokenBtn.innerHTML = type === 'password'
          ? '<i class="fa-regular fa-eye text-xs"></i>'
          : '<i class="fa-regular fa-eye-slash text-xs"></i>';
      });
    }

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (submitBtn.disabled) return;

      const payload = {
        workspaceId: Number(wsIdInput.value) || wsIdInput.value,
        platform: platformSelect.value,
        metaPageId: pageIdInput.value.trim(),
        pageAccessToken: tokenInput.value.trim()
      };

      if (onSubmit) onSubmit(payload);
    });

    if (cancelBtn && onCancel) {
      cancelBtn.addEventListener('click', (e) => {
        e.preventDefault();
        onCancel();
      });
    }
  }

  setCreateChannelLoading(isLoading) {
    const submitBtn = document.getElementById('create-channel-submit-btn');
    if (!submitBtn) return;

    if (isLoading) {
      submitBtn.dataset.loading = "true";
      submitBtn.disabled = true;
      submitBtn.className = "w-full sm:w-auto px-7 py-3 rounded-xl font-semibold bg-[#222630] text-white opacity-80 cursor-wait border border-white/10 text-xs sm:text-sm transition-all flex items-center justify-center gap-2";
      submitBtn.innerHTML = `
        <svg class="animate-spin h-3.5 w-3.5 text-white" fill="none" viewBox="0 0 24 24">
          <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
          <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
        </svg>
        <span>Connecting Channel...</span>
      `;
    } else {
      delete submitBtn.dataset.loading;
      submitBtn.innerHTML = `
        <i class="fa-solid fa-plus text-xs"></i>
        <span>Create Channel</span>
      `;
      const pageIdInput = document.getElementById('create-channel-page-id');
      if (pageIdInput) pageIdInput.dispatchEvent(new Event('input'));
    }
  }

  showCreateChannelFeedback({ type, message }) {
    const fb = document.getElementById('create-channel-feedback');
    if (!fb) return;

    fb.classList.remove('hidden');
    if (type === 'success') {
      fb.className = "mb-6 px-4 py-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center gap-3";
      fb.innerHTML = `
        <i class="fa-solid fa-circle-check text-emerald-400"></i>
        <span class="text-xs font-semibold text-emerald-300">${this._escape(message)}</span>
      `;
    } else {
      fb.className = "mb-6 px-4 py-3 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center gap-3";
      fb.innerHTML = `
        <i class="fa-solid fa-circle-exclamation text-rose-400"></i>
        <span class="text-xs font-semibold text-rose-300">${this._escape(message)}</span>
      `;
    }
  }

  resetCreateChannelForm() {
    const form = document.getElementById('form-create-channel');
    if (form) form.reset();

    const fb = document.getElementById('create-channel-feedback');
    if (fb) fb.classList.add('hidden');

    const icon = document.getElementById('create-channel-platform-icon');
    if (icon) icon.innerHTML = `<i class="fa-solid fa-circle-nodes text-syncora-slate"></i>`;

    const submitBtn = document.getElementById('create-channel-submit-btn');
    if (submitBtn) {
      delete submitBtn.dataset.loading;
      submitBtn.disabled = true;
      submitBtn.className = "w-full sm:w-auto px-7 py-3 rounded-xl font-semibold bg-[#222630] text-syncora-slate opacity-40 cursor-not-allowed border border-white/10 text-xs sm:text-sm transition-all flex items-center justify-center gap-2";
      submitBtn.innerHTML = `
        <i class="fa-solid fa-plus text-xs"></i>
        <span>Create Channel</span>
      `;
    }
  }

  _bindWorkspacesDropdownEvents() {
    if (this.workspacesBtn && this.workspacesMenu) {
      this.workspacesBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.workspacesMenu.classList.toggle('hidden');
      });

      document.addEventListener('click', (e) => {
        if (this.workspacesWrapper && !this.workspacesWrapper.contains(e.target)) {
          this.workspacesMenu.classList.add('hidden');
        }
      });
    }

    if (this.workspacesList) {
      this.workspacesList.addEventListener('click', (e) => {
        const addBtn = e.target.closest('[data-action="add-workspace"]');
        if (addBtn) {
          if (this.workspacesMenu) {
            this.workspacesMenu.classList.add('hidden');
          }
          if (this.onAddWorkspaceCallback) {
            this.onAddWorkspaceCallback();
          }
          return;
        }

        const item = e.target.closest('.workspace-item');
        if (item) {
          const workspaceId = item.dataset.workspaceId === 'all' ? 'all' : (Number(item.dataset.workspaceId) || item.dataset.workspaceId);
          const name = item.dataset.name;

          this.selectedWorkspaceId = workspaceId;
          if (this.selectedWorkspaceIcon) {
            this.selectedWorkspaceIcon.innerHTML = workspaceId === 'all'
              ? `<i class="fa-solid fa-layer-group text-zinc-300"></i>`
              : `<i class="fa-solid fa-briefcase text-zinc-300"></i>`;
          }
          if (this.selectedWorkspaceName) {
            this.selectedWorkspaceName.textContent = name;
          }
          if (this.workspacesMenu) {
            this.workspacesMenu.classList.add('hidden');
          }

          this.workspacesList.querySelectorAll('.workspace-item').forEach(btn => {
            if (btn === item) {
              btn.classList.add('bg-zinc-800/90', 'text-white', 'font-semibold');
              btn.classList.remove('text-zinc-300');
            } else {
              btn.classList.remove('bg-zinc-800/90', 'text-white', 'font-semibold');
              btn.classList.add('text-zinc-300');
            }
          });

          if (this.onWorkspaceSelectCallback) {
            this.onWorkspaceSelectCallback(workspaceId);
          }
        }
      });
    }
  }

  bindSidebarToggle(handler) {
    if (this.openBtn) this.openBtn.addEventListener('click', () => handler(true));
    if (this.closeBtn) this.closeBtn.addEventListener('click', () => handler(false));
    if (this.backdrop) this.backdrop.addEventListener('click', () => handler(false));
  }

  toggleSidebar(isOpen) {
    if (!this.sidebar || !this.backdrop) return;
    if (isOpen) {
      this.sidebar.classList.remove('-translate-x-full');
      this.backdrop.classList.remove('hidden');
    } else {
      this.sidebar.classList.add('-translate-x-full');
      this.backdrop.classList.add('hidden');
    }
  }

  bindTimeframeSelection(handler) {
    this.timeframeBtns.forEach(btn => {
      btn.addEventListener('click', (e) => {
        this._resetTimeframeStyles();
        e.target.classList.add('text-white', 'font-semibold', 'bg-zinc-800', 'shadow-sm');
        e.target.classList.remove('text-zinc-400', 'hover:text-white');
        handler(e.target.textContent.trim());
      });
    });
  }

  _resetTimeframeStyles() {
    this.timeframeBtns.forEach(b => {
      b.classList.remove('text-white', 'font-semibold', 'bg-zinc-800', 'shadow-sm');
      b.classList.add('text-zinc-400', 'hover:text-white');
    });
  }

  bindNavigation(handler) {
    this.sidebarLinks.forEach(link => {
      link.addEventListener('click', (e) => {
        const href = link.getAttribute('href');
        if (href && href.startsWith('#')) {
          e.preventDefault();
          const target = href.replace('#', '');
          window.location.hash = target;
          this.setActiveSidebarLink(target);
          if (window.innerWidth < 1024) {
            this.toggleSidebar(false);
          }
          handler(target);
        }
      });
    });
  }

  setActiveSidebarLink(targetSection) {
    const effectiveSection = (
      targetSection === 'create-workspace' || 
      targetSection === 'workspace-detail' || 
      targetSection === 'create-channel' ||
      targetSection.startsWith('create-workspace') ||
      targetSection.startsWith('edit-workspace')
    ) ? 'workspaces' : targetSection;
    this.sidebarLinks.forEach(link => {
      const href = link.getAttribute('href');
      const isTarget = href === `#${effectiveSection}`;

      if (isTarget) {
        link.classList.add('active', 'text-white', 'font-semibold');
        link.classList.remove('text-zinc-400', 'font-medium');
      } else {
        link.classList.remove('active', 'text-white', 'font-semibold');
        link.classList.add('text-zinc-400', 'font-medium');
      }
    });
  }

  showSection(sectionName) {
    if (this.overviewSection) this.overviewSection.classList.add('hidden');
    if (this.usersSection) this.usersSection.classList.add('hidden');
    if (this.workspacesSection) this.workspacesSection.classList.add('hidden');
    if (this.workspaceDetailSection) this.workspaceDetailSection.classList.add('hidden');
    if (this.createWorkspaceSection) this.createWorkspaceSection.classList.add('hidden');
    if (this.createChannelSection) this.createChannelSection.classList.add('hidden');
    if (this.conversationsSection) this.conversationsSection.classList.add('hidden');
    if (this.productsSection) this.productsSection.classList.add('hidden');
    if (this.integrationsSection) this.integrationsSection.classList.add('hidden');
    if (this.analyticsSection) this.analyticsSection.classList.add('hidden');
    if (this.settingsSection) this.settingsSection.classList.add('hidden');

    const isOverview = (sectionName === 'overview' || !sectionName || sectionName === '');

    if (sectionName === 'users') {
      if (this.usersSection) this.usersSection.classList.remove('hidden');
      this.renderHeaderBreadcrumbs([
        { label: 'Users Directory', icon: '<i class="fa-solid fa-user text-xs text-zinc-400"></i>' }
      ]);
    } else if (sectionName === 'products') {
      if (this.productsSection) this.productsSection.classList.remove('hidden');
      this.renderHeaderBreadcrumbs([
        { label: 'Products Catalog', icon: '<i class="fa-solid fa-boxes-stacked text-xs text-zinc-400"></i>' }
      ]);
    } else if (sectionName === 'conversations' || sectionName === 'chats') {
      if (this.conversationsSection) this.conversationsSection.classList.remove('hidden');
      this.renderHeaderBreadcrumbs([
        { label: 'Conversations', icon: '<i class="fa-solid fa-comments text-xs text-zinc-400"></i>' }
      ]);
    } else if (sectionName === 'workspaces' || sectionName === 'chatbots') {
      if (this.workspacesSection) this.workspacesSection.classList.remove('hidden');
      this.renderHeaderBreadcrumbs([
        { label: 'Workspaces', icon: '<i class="fa-solid fa-briefcase text-xs text-zinc-400"></i>' }
      ]);
    } else if (sectionName === 'workspace-detail') {
      if (this.workspaceDetailSection) this.workspaceDetailSection.classList.remove('hidden');
    } else if (sectionName === 'create-workspace') {
      if (this.createWorkspaceSection) this.createWorkspaceSection.classList.remove('hidden');
      this.renderHeaderBreadcrumbs([
        { label: 'Workspaces', icon: '<i class="fa-solid fa-briefcase text-xs text-zinc-400"></i>', target: 'workspaces' },
        { label: 'Create Workspace', icon: '<i class="fa-solid fa-square-plus text-xs text-white"></i>' }
      ]);
    } else if (sectionName === 'create-channel') {
      if (this.createChannelSection) this.createChannelSection.classList.remove('hidden');
    } else if (sectionName === 'integrations') {
      if (this.integrationsSection) this.integrationsSection.classList.remove('hidden');
      this.renderHeaderBreadcrumbs([
        { label: 'Integrations', icon: '<i class="fa-solid fa-plug-circle-bolt text-xs text-zinc-400"></i>' }
      ]);
    } else if (sectionName === 'analytics') {
      if (this.analyticsSection) this.analyticsSection.classList.remove('hidden');
      this.renderHeaderBreadcrumbs([
        { label: 'Analytics & Logs', icon: '<i class="fa-solid fa-chart-line text-xs text-zinc-400"></i>' }
      ]);
    } else if (sectionName === 'settings') {
      if (this.settingsSection) this.settingsSection.classList.remove('hidden');
      this.renderHeaderBreadcrumbs([
        { label: 'Settings', icon: '<i class="fa-solid fa-sliders text-xs text-zinc-400"></i>' }
      ]);
    } else {
      if (this.overviewSection) this.overviewSection.classList.remove('hidden');
      this.renderHeaderBreadcrumbs([]);
    }

    // Workspaces dropdown menu is visible on the overview tab only
    const navDropdown = this.navbarWorkspacesContainer || document.getElementById('navbar-workspaces-container');
    if (navDropdown) {
      if (isOverview) {
        navDropdown.classList.remove('hidden');
        navDropdown.classList.add('flex');
      } else {
        navDropdown.classList.add('hidden');
        navDropdown.classList.remove('flex');
      }
    }

    // Header breadcrumbs container is visible on all tabs EXCEPT Overview
    const breadcrumbNav = this.navbarBreadcrumbsContainer || document.getElementById('navbar-breadcrumbs-container');
    if (breadcrumbNav) {
      if (isOverview) {
        breadcrumbNav.classList.add('hidden');
        breadcrumbNav.classList.remove('flex');
      } else {
        breadcrumbNav.classList.remove('hidden');
        breadcrumbNav.classList.add('flex');
      }
    }

    this.setActiveSidebarLink(
      (sectionName === 'workspace-detail' || sectionName.startsWith('create-workspace') || sectionName.startsWith('edit-workspace')) 
        ? 'workspaces' 
        : sectionName
    );

    // Staggered entrance animation and 3D card tilt binding on section switch
    const activeSectionMap = {
      users: this.usersSection,
      products: this.productsSection,
      conversations: this.conversationsSection,
      chats: this.conversationsSection,
      workspaces: this.workspacesSection,
      chatbots: this.workspacesSection,
      'workspace-detail': this.workspaceDetailSection,
      'create-workspace': this.createWorkspaceSection,
      'create-channel': this.createChannelSection,
      integrations: this.integrationsSection,
      channels: this.channelsSection,
      analytics: this.analyticsSection,
      settings: this.settingsSection,
      overview: this.overviewSection
    };

    const activeSec = activeSectionMap[sectionName] || this.overviewSection;
    if (activeSec) {
      activeSec.classList.remove('animate-fade-and-rise');
      void activeSec.offsetWidth;
      activeSec.classList.add('animate-fade-and-rise');
    }

    init3DEffects();
  }

  renderHeaderBreadcrumbs(items = []) {
    const container = this.navbarBreadcrumbsContainer || document.getElementById('navbar-breadcrumbs-container');
    if (!container) return;

    if (!items || items.length === 0) {
      container.innerHTML = '';
      return;
    }

    const html = items.map((item, idx) => {
      const isFirst = idx === 0;

      let itemHtml = '';
      if (item.action || item.target) {
        itemHtml = `
          <button 
            type="button" 
            class="header-breadcrumb-btn hover:text-white transition flex items-center gap-1.5 cursor-pointer text-zinc-400"
            data-target="${this._escape(item.target || item.action)}"
            ${item.workspaceId ? `data-workspace-id="${this._escape(item.workspaceId)}"` : ''}
          >
            ${item.icon ? item.icon : (isFirst ? '<i class="fa-solid fa-layer-group text-xs text-zinc-400"></i>' : '')}
            <span>${this._escape(item.label)}</span>
          </button>
        `;
      } else {
        itemHtml = `
          <span class="text-white font-semibold flex items-center gap-1.5">
            ${item.icon ? item.icon : ''}
            <span>${this._escape(item.label)}</span>
          </span>
        `;
      }

      return `
        ${idx > 0 ? '<i class="fa-solid fa-chevron-right text-[10px] text-zinc-600"></i>' : ''}
        ${itemHtml}
      `;
    }).join('');

    container.innerHTML = html;

    // Attach click events on header breadcrumb buttons
    container.querySelectorAll('.header-breadcrumb-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.target;
        const wsId = btn.dataset.workspaceId;
        if (this.onBreadcrumbNavigate) {
          this.onBreadcrumbNavigate(target, wsId);
        }
      });
    });
  }

  renderMetrics(metrics) {
    console.log("DashboardView: Telemetry ready.");
  }

  setChannelsLoading() {
    const card = document.getElementById('card-metric-channels') || document.getElementById('card-metric-profiles');
    const icon = document.getElementById('icon-metric-channels') || document.getElementById('icon-metric-profiles');
    if (card) card.classList.remove('border-rose-500/30');
    if (icon) {
      icon.className = "w-8 h-8 rounded-lg bg-zinc-800/80 border border-zinc-700/60 flex items-center justify-center text-white transition";
    }

    const elCount = document.getElementById('metric-channels-count') || document.getElementById('metric-profiles-count');
    if (elCount) {
      elCount.className = "text-3xl font-extrabold text-white tracking-tight mb-2";
      elCount.innerHTML = `
        <span class="inline-flex items-center gap-2">
          <svg class="animate-spin h-6 w-6 text-zinc-400 inline" fill="none" viewBox="0 0 24 24">
            <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
            <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
        </span>
      `;
    }

    const elPercentage = document.getElementById('metric-channels-percentage') || document.getElementById('metric-profiles-percentage');
    if (elPercentage) {
      elPercentage.className = "text-zinc-500 font-medium flex items-center gap-1";
      elPercentage.textContent = "Connecting to API...";
    }
  }

  setProfilesLoading() {
    this.setChannelsLoading();
  }

  renderChannelsMetric({ totalChannels, activeChannels, percentageOperational, total, active, percentage }, animate = false) {
    const card = document.getElementById('card-metric-channels') || document.getElementById('card-metric-profiles');
    const icon = document.getElementById('icon-metric-channels') || document.getElementById('icon-metric-profiles');
    if (card) card.classList.remove('border-rose-500/30');
    if (icon) {
      icon.className = "w-8 h-8 rounded-lg bg-zinc-800/80 border border-zinc-700/60 flex items-center justify-center text-white transition";
    }

    const elCount = document.getElementById('metric-channels-count') || document.getElementById('metric-profiles-count');
    const elPercentage = document.getElementById('metric-channels-percentage') || document.getElementById('metric-profiles-percentage');
    const elSubtext = document.getElementById('metric-channels-subtext') || document.getElementById('metric-profiles-subtext');

    const tot = totalChannels !== undefined ? totalChannels : (total ?? 0);
    const act = activeChannels !== undefined ? activeChannels : (active ?? 0);
    const pct = percentageOperational !== undefined ? percentageOperational : (percentage ?? (tot > 0 ? Math.round((act / tot) * 100) : 0));

    if (elCount) {
      elCount.className = "text-3xl font-extrabold text-white tracking-tight mb-2";
      elCount.textContent = `${tot} / ${act}`;
    }

    if (elPercentage) {
      elPercentage.innerHTML = `
        <i class="fa-solid fa-circle-check text-[10px]"></i> ${pct}% Operational
      `;
      if (pct > 0) {
        elPercentage.className = "text-emerald-400 font-semibold flex items-center gap-1";
      } else {
        elPercentage.className = "text-zinc-400 font-semibold flex items-center gap-1";
      }
    }

    if (elSubtext) {
      elSubtext.textContent = `· ${act} Active of ${tot}`;
    }

    if (animate && card) {
      this.flashUpdate(card);
    }
  }

  renderProfilesMetric(args) {
    this.renderChannelsMetric(args);
  }

  renderChannelsError(errorMessage) {
    const card = document.getElementById('card-metric-channels') || document.getElementById('card-metric-profiles');
    const icon = document.getElementById('icon-metric-channels') || document.getElementById('icon-metric-profiles');
    if (card) card.classList.add('border-rose-500/30');
    if (icon) {
      icon.className = "w-8 h-8 rounded-lg bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400 transition";
    }

    const elCount = document.getElementById('metric-channels-count') || document.getElementById('metric-profiles-count');
    const elPercentage = document.getElementById('metric-channels-percentage') || document.getElementById('metric-profiles-percentage');
    const elSubtext = document.getElementById('metric-channels-subtext') || document.getElementById('metric-profiles-subtext');

    if (elCount) {
      elCount.className = "text-2xl font-bold text-rose-400 tracking-tight mb-2 flex items-center gap-2";
      elCount.innerHTML = `
        <i class="fa-solid fa-circle-exclamation text-lg"></i>
        <span>Unavailable</span>
      `;
    }

    if (elPercentage) {
      elPercentage.className = "text-rose-400 font-medium flex items-center gap-1.5 truncate max-w-[220px]";
      elPercentage.title = errorMessage || 'Server did not respond';
      elPercentage.innerHTML = `
        <span class="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0 animate-pulse"></span>
        <span class="truncate text-xs">${this._escape(errorMessage || 'Server did not respond')}</span>
      `;
    }

    if (elSubtext) {
      elSubtext.textContent = '';
    }
  }

  renderProfilesError(errorMessage) {
    this.renderChannelsError(errorMessage);
  }

  renderWorkspacesDropdown(profiles, errorMessage = null, onSelect = null) {
    if (onSelect) {
      this.onWorkspaceSelectCallback = onSelect;
    }

    if (!this.workspacesList || !this.selectedWorkspaceName) return;

    if (errorMessage || !profiles || profiles.length === 0) {
      if (this.selectedWorkspaceIcon) {
        this.selectedWorkspaceIcon.innerHTML = `<i class="fa-solid fa-layer-group text-syncora-slate"></i>`;
      }
      this.selectedWorkspaceName.textContent = errorMessage ? 'Workspace Error' : 'No Workspaces';
      this.workspacesList.innerHTML = `
        <div class="px-3 py-2 text-xs text-syncora-slate text-center font-sans">
          ${this._escape(errorMessage || 'No workspaces available')}
        </div>
      `;
      return;
    }

    if (!this.selectedWorkspaceId) {
      this.selectedWorkspaceId = 'all';
    }

    const isAllSelected = this.selectedWorkspaceId === 'all';
    let selectedProfile = null;

    if (isAllSelected) {
      if (this.selectedWorkspaceIcon) {
        this.selectedWorkspaceIcon.innerHTML = `<i class="fa-solid fa-layer-group text-[#FF6B1A]"></i>`;
      }
      this.selectedWorkspaceName.textContent = 'All Workspaces';
    } else {
      selectedProfile = profiles.find(p => p.id === this.selectedWorkspaceId);
      if (selectedProfile) {
        if (this.selectedWorkspaceIcon) {
          this.selectedWorkspaceIcon.innerHTML = `<i class="fa-solid fa-briefcase text-[#FF6B1A]"></i>`;
        }
        this.selectedWorkspaceName.textContent = selectedProfile.name || `Profile #${selectedProfile.id}`;
      } else {
        this.selectedWorkspaceId = 'all';
        if (this.selectedWorkspaceIcon) {
          this.selectedWorkspaceIcon.innerHTML = `<i class="fa-solid fa-layer-group text-[#FF6B1A]"></i>`;
        }
        this.selectedWorkspaceName.textContent = 'All Workspaces';
      }
    }

    // 1. "All Workspaces" option at the top of the list
    const allOptionHtml = `
      <button 
        type="button" 
        class="workspace-item w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs hover:bg-[#222630] transition text-left cursor-pointer ${isAllSelected ? 'bg-[#222630] text-white font-semibold border border-white/10' : 'text-syncora-silver'}"
        data-workspace-id="all"
        data-name="All Workspaces"
      >
        <div class="flex items-center gap-2.5 min-w-0 pr-2">
          <span class="text-sm shrink-0"><i class="fa-solid fa-layer-group ${isAllSelected ? 'text-[#FF6B1A]' : 'text-syncora-slate'}"></i></span>
          <div class="truncate">
            <div class="truncate text-white font-medium font-sans">All Workspaces</div>
            <div class="text-[10px] text-syncora-slate font-sans">Overall profiles view</div>
          </div>
        </div>
        <div class="shrink-0">
          <span class="text-[10px] font-semibold text-syncora-silver bg-[#1A1D24] px-1.5 py-0.5 rounded border border-white/10">
            ${profiles.length} Total
          </span>
        </div>
      </button>
      <div class="border-t border-white/10 my-1"></div>
    `;

    // 2. Individual profile workspace options
    const profilesHtml = profiles.map(p => {
      const name = p.name || `Profile #${p.id}`;
      const isSelected = p.id === this.selectedWorkspaceId;
      const isActiveStatus = String(p.status || '').toLowerCase() === 'active';
      const statusBadge = isActiveStatus
        ? `<span class="inline-flex items-center gap-1 text-[10px] text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20 font-semibold"><span class="w-1 h-1 rounded-full bg-emerald-400 animate-pulse"></span>Active</span>`
        : `<span class="inline-flex items-center gap-1 text-[10px] text-syncora-slate bg-[#1A1D24] px-1.5 py-0.5 rounded border border-white/10"><span class="w-1 h-1 rounded-full bg-zinc-500"></span>Offline</span>`;

      const channelCount = Array.isArray(p.channels) ? p.channels.length : 0;

      return `
        <button 
          type="button" 
          class="workspace-item w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs hover:bg-[#222630] transition text-left cursor-pointer ${isSelected ? 'bg-[#222630] text-white font-semibold border border-white/10' : 'text-syncora-silver'}"
          data-workspace-id="${p.id}"
          data-name="${this._escape(name)}"
        >
          <div class="flex items-center gap-2.5 min-w-0 pr-2">
            <span class="text-sm shrink-0"><i class="fa-solid fa-briefcase ${isSelected ? 'text-[#FF6B1A]' : 'text-syncora-slate'}"></i></span>
            <div class="truncate">
              <div class="truncate text-white font-medium font-sans">${this._escape(name)}</div>
              <div class="text-[10px] text-syncora-slate font-sans">${channelCount} ${channelCount === 1 ? 'Channel' : 'Channels'}</div>
            </div>
          </div>
          <div class="shrink-0">
            ${statusBadge}
          </div>
        </button>
      `;
    }).join('');

    const addWorkspaceFooterHtml = `
      <div class="pt-1.5 mt-1 border-t border-white/10">
        <button type="button" data-action="add-workspace" class="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-[#FF6B1A] hover:bg-[#E55A0E] text-xs font-semibold text-white transition-all shadow-orange-glow-sm hover:shadow-orange-glow active:scale-[0.98] cursor-pointer">
          <i class="fa-solid fa-plus text-xs"></i>
          <span>Add Workspace</span>
        </button>
      </div>
    `;

    this.workspacesList.innerHTML = allOptionHtml + profilesHtml + addWorkspaceFooterHtml;
  }

  renderChannelsDropdown(profiles, errorMessage = null) {
    this.renderWorkspacesDropdown(profiles, errorMessage);
  }

  _getChannelIcon(channel) {
    const ch = String(channel || '').toLowerCase().trim();
    switch (ch) {
      case 'all':
        return `<i class="fa-solid fa-layer-group text-zinc-300"></i>`;
      case 'instagram':
        return `<i class="fa-brands fa-instagram text-pink-500"></i>`;
      case 'facebook':
        return `<i class="fa-brands fa-facebook text-blue-500"></i>`;
      case 'whatsapp':
        return `<i class="fa-brands fa-whatsapp text-emerald-400"></i>`;
      case 'telegram':
        return `<i class="fa-brands fa-telegram text-sky-400"></i>`;
      case 'webchat':
        return `<i class="fa-solid fa-comments text-amber-400"></i>`;
      default:
        return `<i class="fa-solid fa-circle-nodes text-zinc-400"></i>`;
    }
  }

  renderMessagesCount(count, animate = false) {
    const card = document.getElementById('card-metric-messages');
    const icon = document.getElementById('icon-metric-messages');
    if (card) card.classList.remove('border-rose-500/30');
    if (icon) {
      icon.className = "w-8 h-8 rounded-lg bg-zinc-800/80 border border-zinc-700/60 flex items-center justify-center text-white transition";
    }

    const el = document.getElementById('metric-messages-handled');
    const elTrend = document.getElementById('metric-messages-trend');
    if (el) {
      el.className = "text-3xl font-extrabold text-white tracking-tight mb-2";
      el.textContent = typeof count === 'number' ? count.toLocaleString() : count;
    }
    if (elTrend) {
      elTrend.className = "text-emerald-400 font-semibold flex items-center gap-1";
      elTrend.innerHTML = `<i class="fa-solid fa-arrow-trend-up text-[10px]"></i> Live Synced`;
    }

    if (animate && card) {
      this.flashUpdate(card);
    }
  }

  updateMessagesLastSynced(seconds) {
    const elSynced = document.getElementById('metric-messages-last-synced');
    if (elSynced) {
      const sec = Math.max(0, Number(seconds) || 0);
      const unit = sec === 1 ? 'second' : 'seconds';
      elSynced.textContent = `· last synced ${sec} ${unit}`;
    }
  }

  setMessagesCountLoading() {
    const card = document.getElementById('card-metric-messages');
    const icon = document.getElementById('icon-metric-messages');
    if (card) card.classList.remove('border-rose-500/30');
    if (icon) {
      icon.className = "w-8 h-8 rounded-lg bg-zinc-800/80 border border-zinc-700/60 flex items-center justify-center text-white transition";
    }

    const el = document.getElementById('metric-messages-handled');
    if (el) {
      el.className = "text-3xl font-extrabold text-white tracking-tight mb-2";
      el.innerHTML = `
        <span class="inline-flex items-center gap-2">
          <svg class="animate-spin h-6 w-6 text-zinc-400 inline" fill="none" viewBox="0 0 24 24">
            <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
            <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
        </span>
      `;
    }
    const elTrend = document.getElementById('metric-messages-trend');
    if (elTrend) {
      elTrend.className = "text-zinc-500 font-medium flex items-center gap-0.5";
      elTrend.textContent = "Querying count...";
    }
    const elSynced = document.getElementById('metric-messages-last-synced');
    if (elSynced) {
      elSynced.textContent = '';
    }
  }

  renderMessagesCountError(errorMessage) {
    const card = document.getElementById('card-metric-messages');
    const icon = document.getElementById('icon-metric-messages');
    if (card) card.classList.add('border-rose-500/30');
    if (icon) {
      icon.className = "w-8 h-8 rounded-lg bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400 transition";
    }

    const elCount = document.getElementById('metric-messages-handled');
    const elTrend = document.getElementById('metric-messages-trend');
    const elSynced = document.getElementById('metric-messages-last-synced');

    if (elCount) {
      elCount.className = "text-2xl font-bold text-rose-400 tracking-tight mb-2 flex items-center gap-2";
      elCount.innerHTML = `
        <i class="fa-solid fa-circle-exclamation text-lg"></i>
        <span>Unavailable</span>
      `;
    }

    if (elTrend) {
      elTrend.className = "text-rose-400 font-medium flex items-center gap-1.5 truncate max-w-[220px]";
      elTrend.title = errorMessage || 'Server did not respond';
      elTrend.innerHTML = `
        <span class="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0 animate-pulse"></span>
        <span class="truncate text-xs">${this._escape(errorMessage || 'Server did not respond')}</span>
      `;
    }

    if (elSynced) {
      elSynced.textContent = '';
    }
  }

  renderDmToCheckout(percentage, animate = false) {
    const card = document.getElementById('card-metric-conversion');
    const icon = document.getElementById('icon-metric-conversion');
    if (card) card.classList.remove('border-rose-500/30');
    if (icon) {
      icon.className = "w-8 h-8 rounded-lg bg-zinc-800/80 border border-zinc-700/60 flex items-center justify-center text-white transition";
    }

    const elRate = document.getElementById('metric-conversion-rate');
    const elTrend = document.getElementById('metric-conversion-trend');
    const elSubtext = document.getElementById('metric-conversion-subtext');

    if (elRate) {
      elRate.className = "text-3xl font-extrabold text-white tracking-tight mb-2";
      elRate.textContent = `${percentage}%`;
    }

    if (elTrend) {
      elTrend.className = "text-emerald-400 font-semibold flex items-center gap-1";
      elTrend.innerHTML = `<i class="fa-solid fa-arrow-trend-up text-[10px]"></i> Live Synced`;
    }

    if (elSubtext) {
      elSubtext.textContent = '· Checkout conversion';
    }

    if (animate && card) {
      this.flashUpdate(card);
    }
  }

  setDmToCheckoutLoading() {
    const card = document.getElementById('card-metric-conversion');
    const icon = document.getElementById('icon-metric-conversion');
    if (card) card.classList.remove('border-rose-500/30');
    if (icon) {
      icon.className = "w-8 h-8 rounded-lg bg-zinc-800/80 border border-zinc-700/60 flex items-center justify-center text-white transition";
    }

    const elRate = document.getElementById('metric-conversion-rate');
    const elTrend = document.getElementById('metric-conversion-trend');

    if (elRate) {
      elRate.className = "text-3xl font-extrabold text-white tracking-tight mb-2";
      elRate.innerHTML = `
        <span class="inline-flex items-center gap-2">
          <svg class="animate-spin h-6 w-6 text-zinc-400 inline" fill="none" viewBox="0 0 24 24">
            <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
            <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
        </span>
      `;
    }

    if (elTrend) {
      elTrend.className = "text-zinc-500 font-medium flex items-center gap-1";
      elTrend.textContent = "Querying rate...";
    }
  }

  renderDmToCheckoutError(errorMessage) {
    const card = document.getElementById('card-metric-conversion');
    const icon = document.getElementById('icon-metric-conversion');
    if (card) card.classList.add('border-rose-500/30');
    if (icon) {
      icon.className = "w-8 h-8 rounded-lg bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400 transition";
    }

    const elRate = document.getElementById('metric-conversion-rate');
    const elTrend = document.getElementById('metric-conversion-trend');
    const elSubtext = document.getElementById('metric-conversion-subtext');

    if (elRate) {
      elRate.className = "text-2xl font-bold text-rose-400 tracking-tight mb-2 flex items-center gap-2";
      elRate.innerHTML = `
        <i class="fa-solid fa-circle-exclamation text-lg"></i>
        <span>Unavailable</span>
      `;
    }

    if (elTrend) {
      elTrend.className = "text-rose-400 font-medium flex items-center gap-1.5 truncate max-w-[220px]";
      elTrend.title = errorMessage || 'Server did not respond';
      elTrend.innerHTML = `
        <span class="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0 animate-pulse"></span>
        <span class="truncate text-xs">${this._escape(errorMessage || 'Server did not respond')}</span>
      `;
    }

    if (elSubtext) {
      elSubtext.textContent = '';
    }
  }

  renderTotalSales({ formattedSales, currency }) {
    const card = document.getElementById('card-metric-sales');
    const icon = document.getElementById('icon-metric-sales');
    if (card) card.classList.remove('border-rose-500/30');
    if (icon) {
      icon.className = "w-8 h-8 rounded-lg bg-zinc-800/80 border border-zinc-700/60 flex items-center justify-center text-white transition";
    }

    const elSales = document.getElementById('metric-total-sales');
    const elTrend = document.getElementById('metric-sales-trend');
    const elSubtext = document.getElementById('metric-sales-subtext');

    if (elSales) {
      elSales.className = "text-3xl font-extrabold text-white tracking-tight mb-2";
      elSales.textContent = formattedSales || '$0';
    }

    if (elTrend) {
      elTrend.className = "text-emerald-400 font-semibold flex items-center gap-1";
      elTrend.innerHTML = `<i class="fa-solid fa-arrow-trend-up text-[10px]"></i> Live Synced`;
    }

    if (elSubtext) {
      elSubtext.textContent = `· ${currency || 'USD'} total`;
    }
  }

  setTotalSalesLoading() {
    const card = document.getElementById('card-metric-sales');
    const icon = document.getElementById('icon-metric-sales');
    if (card) card.classList.remove('border-rose-500/30');
    if (icon) {
      icon.className = "w-8 h-8 rounded-lg bg-zinc-800/80 border border-zinc-700/60 flex items-center justify-center text-white transition";
    }

    const elSales = document.getElementById('metric-total-sales');
    const elTrend = document.getElementById('metric-sales-trend');

    if (elSales) {
      elSales.className = "text-3xl font-extrabold text-white tracking-tight mb-2";
      elSales.innerHTML = `
        <span class="inline-flex items-center gap-2">
          <svg class="animate-spin h-6 w-6 text-zinc-400 inline" fill="none" viewBox="0 0 24 24">
            <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
            <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
        </span>
      `;
    }

    if (elTrend) {
      elTrend.className = "text-zinc-500 font-medium flex items-center gap-1";
      elTrend.textContent = "Querying sales...";
    }
  }

  renderTotalSalesError(errorMessage) {
    const card = document.getElementById('card-metric-sales');
    const icon = document.getElementById('icon-metric-sales');
    if (card) card.classList.add('border-rose-500/30');
    if (icon) {
      icon.className = "w-8 h-8 rounded-lg bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400 transition";
    }

    const elSales = document.getElementById('metric-total-sales');
    const elTrend = document.getElementById('metric-sales-trend');
    const elSubtext = document.getElementById('metric-sales-subtext');

    if (elSales) {
      elSales.className = "text-2xl font-bold text-rose-400 tracking-tight mb-2 flex items-center gap-2";
      elSales.innerHTML = `
        <i class="fa-solid fa-circle-exclamation text-lg"></i>
        <span>Unavailable</span>
      `;
    }

    if (elTrend) {
      elTrend.className = "text-rose-400 font-medium flex items-center gap-1.5 truncate max-w-[220px]";
      elTrend.title = errorMessage || 'Server did not respond';
      elTrend.innerHTML = `
        <span class="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0 animate-pulse"></span>
        <span class="truncate text-xs">${this._escape(errorMessage || 'Server did not respond')}</span>
      `;
    }

    if (elSubtext) {
      elSubtext.textContent = '';
    }
  }

  setOrdersLoading() {
    const statusBadge = document.getElementById('orders-status-badge');
    const feed = document.getElementById('orders-feed-container');

    if (statusBadge) {
      statusBadge.innerHTML = `
        <span class="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
        <span id="orders-count-text">Syncing...</span>
      `;
    }

    if (feed) {
      feed.innerHTML = `
        <div class="py-12 flex flex-col items-center justify-center text-center text-zinc-500 gap-3">
          <svg class="animate-spin h-6 w-6 text-zinc-400" fill="none" viewBox="0 0 24 24">
            <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
            <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
          <span class="text-xs">Loading placed orders...</span>
        </div>
      `;
    }
  }

  renderPlacedOrders(orders, animate = false) {
    const statusBadge = document.getElementById('orders-status-badge');
    const feed = document.getElementById('orders-feed-container');
    const revenueEl = document.getElementById('orders-total-revenue');

    if (!Array.isArray(orders) || orders.length === 0) {
      if (statusBadge) {
        statusBadge.innerHTML = `
          <span class="w-1.5 h-1.5 rounded-full bg-zinc-500"></span>
          <span>0 Orders</span>
        `;
      }
      if (revenueEl) revenueEl.textContent = 'Total: $0.00';
      if (feed) {
        feed.innerHTML = `
          <div class="py-12 flex flex-col items-center justify-center text-center text-zinc-500 gap-2">
            <i class="fa-solid fa-box-open text-3xl mb-1 text-zinc-600"></i>
            <span class="text-sm font-semibold text-zinc-300">No placed orders found</span>
            <span class="text-xs text-zinc-500">Orders placed by customers will appear here in real-time.</span>
          </div>
        `;
      }
      return;
    }

    const totalRev = orders.reduce((sum, o) => sum + (Number(o.totalPrice) || 0), 0);
    if (revenueEl) {
      revenueEl.textContent = `Total: $${totalRev.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    }

    if (statusBadge) {
      statusBadge.innerHTML = `
        <span class="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
        <span>${orders.length} Confirmed</span>
      `;
    }

    if (feed) {
      feed.innerHTML = orders.map(order => {
        const dateStr = this._formatTimeAgo(order.createdAt);
        const senderDisplay = order.senderId 
          ? `@${this._escape(order.senderId.replace(/^U_\d+_/, ''))}` 
          : 'Customer';

        const itemsSummary = (order.items || []).map(item => `
          <div class="flex items-center gap-2 text-xs flex-wrap">
            <span class="text-white font-medium">${this._escape(item.productName)}</span>
            <span class="text-zinc-500 font-mono text-[11px]">(×${item.quantity})</span>
            ${item.sku ? `<span class="text-[10px] font-mono text-zinc-400 bg-zinc-900 border border-zinc-800 px-1.5 py-0.5 rounded">${this._escape(item.sku)}</span>` : ''}
          </div>
        `).join('');

        const statusClass = String(order.status || '').toUpperCase() === 'CONFIRMED'
          ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
          : 'bg-blue-500/10 text-blue-400 border-blue-500/20';

        return `
          <div class="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 group hover:bg-zinc-800/30 p-3 rounded-2xl transition-all duration-200">
            <div class="flex items-start gap-3.5 min-w-0">
              <div class="w-10 h-10 rounded-xl bg-zinc-800/80 border border-zinc-700/60 flex items-center justify-center text-emerald-400 font-bold text-xs shrink-0 shadow-sm mt-0.5">
                <i class="fa-solid fa-receipt text-sm"></i>
              </div>
              <div class="min-w-0 space-y-1">
                <div class="flex items-center gap-2">
                  <span class="text-sm font-bold text-white">Order #${order.id}</span>
                  <span class="text-xs text-zinc-400 font-mono">${senderDisplay}</span>
                  <span class="text-[10px] text-zinc-500">· ${dateStr}</span>
                </div>
                <div class="space-y-0.5">
                  ${itemsSummary}
                </div>
              </div>
            </div>
            <div class="flex items-center gap-3 self-end sm:self-center shrink-0">
              <span class="text-xs px-2.5 py-1 rounded-lg border font-semibold uppercase tracking-wider ${statusClass}">
                ${this._escape(order.status || 'Confirmed')}
              </span>
              <span class="text-sm font-mono font-bold text-white">$${Number(order.totalPrice || 0).toFixed(2)}</span>
            </div>
          </div>
        `;
      }).join('');
    }

    if (animate) {
      this.flashUpdate('card-placed-orders');
    }
  }

  renderPlacedOrdersError(errorMessage) {
    const statusBadge = document.getElementById('orders-status-badge');
    const feed = document.getElementById('orders-feed-container');
    const revenueEl = document.getElementById('orders-total-revenue');

    if (statusBadge) {
      statusBadge.innerHTML = `
        <span class="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse"></span>
        <span class="text-rose-400">Error</span>
      `;
    }

    if (revenueEl) revenueEl.textContent = '';

    if (feed) {
      feed.innerHTML = `
        <div class="py-10 flex flex-col items-center justify-center text-center text-rose-400 gap-2">
          <i class="fa-solid fa-triangle-exclamation text-2xl mb-1"></i>
          <span class="text-xs font-semibold">${this._escape(errorMessage || 'Failed to load placed orders')}</span>
          <span class="text-[11px] text-zinc-500">Could not retrieve orders from server.</span>
        </div>
      `;
    }
  }

  _formatTimeAgo(dateString) {
    if (!dateString) return '';
    try {
      const date = new Date(dateString);
      const now = new Date();
      const seconds = Math.floor((now - date) / 1000);
      if (seconds < 60) return 'Just now';
      const minutes = Math.floor(seconds / 60);
      if (minutes < 60) return `${minutes}m ago`;
      const hours = Math.floor(minutes / 60);
      if (hours < 24) return `${hours}h ago`;
      const days = Math.floor(hours / 24);
      if (days < 30) return `${days}d ago`;
      return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    } catch (_) {
      return '';
    }
  }

  renderUsersLoading() {
    if (this.usersCountBadge) {
      this.usersCountBadge.textContent = 'Syncing...';
    }
    if (this.usersTableContainer) {
      this.usersTableContainer.innerHTML = `
        <div class="bento-card rounded-3xl p-12 flex flex-col items-center justify-center gap-4 text-center">
          <svg class="animate-spin h-8 w-8 text-white" fill="none" viewBox="0 0 24 24">
            <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
            <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
          <div class="text-sm font-semibold text-zinc-300">Fetching workspace users...</div>
          <div class="text-xs text-zinc-500">Querying fetchUsers API service</div>
        </div>
      `;
    }
  }

  renderUsersError({ status, message }, onRetry = null) {
    if (this.usersCountBadge) {
      this.usersCountBadge.innerHTML = `
        <span class="w-2 h-2 rounded-full bg-rose-500 animate-pulse"></span>
        <span class="text-rose-400 font-semibold">${status ? `HTTP ${status}` : 'Access Error'}</span>
      `;
    }

    if (!this.usersTableContainer) return;

    const statusCode = Number(status) || 0;
    const isAuthError = statusCode === 401 || statusCode === 403 || 
      String(message).toLowerCase().includes('unauthorized') || 
      String(message).toLowerCase().includes('forbidden');

    let badgeText = `HTTP ${statusCode || 500}`;
    let errorTitle = 'Unable to Load User Directory';
    let errorDesc = 'The backend server encountered an issue while processing the user directory request.';

    if (statusCode === 403) {
      badgeText = '403 Forbidden';
      errorTitle = 'Access Restricted';
      errorDesc = 'Your authenticated account does not have sufficient administrative privileges to view or manage workspace user records.';
    } else if (statusCode === 401) {
      badgeText = '401 Unauthorized';
      errorTitle = 'Authentication Required';
      errorDesc = 'The backend API rejected the request because a valid authentication token was not provided or has expired.';
    }

    this.usersTableContainer.innerHTML = `
      <div class="bento-card rounded-3xl p-8 sm:p-12 relative overflow-hidden flex flex-col items-center text-center shadow-2xl border border-rose-500/20">
        <!-- Ambient Radial Background Glow -->
        <div class="absolute -top-24 -right-24 w-80 h-80 bg-rose-500/10 rounded-full blur-3xl pointer-events-none"></div>
        <div class="absolute -bottom-24 -left-24 w-80 h-80 bg-amber-500/5 rounded-full blur-3xl pointer-events-none"></div>

        <!-- Glowing Icon Badge -->
        <div class="relative w-16 h-16 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400 mb-6 shadow-xl shadow-rose-950/40">
          <i class="${isAuthError ? 'fa-solid fa-shield-halved' : 'fa-solid fa-triangle-exclamation'} text-2xl"></i>
          <span class="absolute -top-1 -right-1 flex h-3 w-3">
            <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
            <span class="relative inline-flex rounded-full h-3 w-3 bg-rose-500"></span>
          </span>
        </div>

        <!-- Status Tag -->
        <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-rose-500/10 text-rose-400 border border-rose-500/20 font-mono mb-3">
          <i class="fa-solid fa-lock text-[10px]"></i>
          <span>${badgeText}</span>
        </span>

        <!-- Title & Subtitle -->
        <h2 class="text-xl sm:text-2xl font-extrabold tracking-tight text-white mb-2">
          ${errorTitle}
        </h2>
        <p class="text-xs sm:text-sm text-zinc-400 max-w-lg leading-relaxed mb-6">
          ${errorDesc}
        </p>

        <!-- High-End Terminal-Style Server Message Box -->
        <div class="w-full max-w-lg bg-[#222630] border border-zinc-800 rounded-2xl p-4 sm:p-5 text-left shadow-inner mb-8">
          <div class="flex items-center justify-between pb-2.5 mb-2.5 border-b border-zinc-800 text-[11px] font-mono text-zinc-500 uppercase tracking-wider">
            <div class="flex items-center gap-2">
              <span class="w-2 h-2 rounded-full bg-rose-500"></span>
              <span class="text-zinc-400 font-semibold">Server Response Payload</span>
            </div>
            <span class="text-zinc-600 font-mono">/users/</span>
          </div>
          <div class="font-mono text-xs text-rose-300/90 leading-relaxed break-words bg-[#1A1D24] p-3.5 rounded-xl border border-zinc-800/80">
            <span class="text-zinc-600 select-none">&gt; </span>${this._escape(message)}
          </div>
        </div>

        <!-- Action CTAs -->
        <div class="flex flex-wrap items-center justify-center gap-3">
          <button 
            type="button" 
            id="retry-fetch-users-btn"
            class="inline-flex items-center gap-2 bg-white hover:bg-zinc-200 text-black px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition transform hover:scale-[1.02] shadow-lg cursor-pointer"
          >
            <i class="fa-solid fa-rotate-right text-xs"></i>
            <span>Try Again</span>
          </button>
          
          <button 
            type="button"
            id="error-back-overview-btn"
            class="inline-flex items-center gap-2 border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer"
          >
            <i class="fa-solid fa-chart-pie text-xs"></i>
            <span>Back to Overview</span>
          </button>
        </div>
      </div>
    `;

    // Bind retry button
    const retryBtn = document.getElementById('retry-fetch-users-btn');
    if (retryBtn && onRetry) {
      retryBtn.addEventListener('click', () => onRetry());
    }

    // Bind back to overview button
    const backBtn = document.getElementById('error-back-overview-btn');
    if (backBtn) {
      backBtn.addEventListener('click', () => {
        const overviewLink = document.querySelector('a[href="#overview"]');
        if (overviewLink) {
          overviewLink.click();
        } else {
          this.showSection('overview');
        }
      });
    }
  }

  bindRoleActions({ onEdit, onSave }) {
    this.onEditRoleClick = onEdit;
    this.onSaveRoleClick = onSave;
  }

  renderUsersTable(users, animate = false) {
    if (!this.usersTableContainer) return;

    if (this.usersCountBadge) {
      this.usersCountBadge.textContent = `${users.length} Users Total`;
    }

    if (!users || users.length === 0) {
      this.usersTableContainer.innerHTML = `
        <div class="bento-card rounded-3xl p-12 text-center text-zinc-400">
          <i class="fa-solid fa-users text-3xl mb-3 text-zinc-600"></i>
          <p class="text-sm font-semibold">No users found.</p>
        </div>
      `;
      return;
    }

    // Helper for Avatar rendering
    const getAvatarHtml = (user) => {
      if (user.imageUrl) {
        return `
          <img 
            src="${this._escape(user.imageUrl)}" 
            alt="${this._escape(user.username)}" 
            class="w-10 h-10 rounded-full object-cover border border-zinc-700/80 shrink-0 shadow-sm"
            loading="lazy"
            onerror="this.onerror=null;this.parentElement.innerHTML='<div class=\\'w-10 h-10 rounded-full bg-zinc-800 border border-zinc-700 flex items-center justify-center font-bold text-xs text-zinc-300\\'>${this._escape(user.username ? user.username.charAt(0).toUpperCase() : 'U')}</div>';"
          />
        `;
      }
      const initial = user.username ? user.username.charAt(0).toUpperCase() : 'U';
      return `
        <div class="w-10 h-10 rounded-full bg-gradient-to-tr from-purple-600 via-pink-600 to-amber-500 p-0.5 shrink-0 shadow-sm">
          <div class="w-full h-full bg-[#1A1D24] rounded-full flex items-center justify-center font-bold text-xs text-white">
            ${this._escape(initial)}
          </div>
        </div>
      `;
    };

    // Helper for Clerk ID pill
    const getClerkBadge = (user) => {
      return user.clerkId ? `
        <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-purple-500/10 text-purple-300 border border-purple-500/20 text-xs font-mono">
          <span class="w-1.5 h-1.5 rounded-full bg-purple-400"></span>
          ${this._escape(user.clerkId)}
        </span>
      ` : `
        <span class="text-xs text-zinc-500 font-mono italic">Local User</span>
      `;
    };

    // Desktop Table Rows (hidden on mobile, visible md:table-row-group)
    const rowsHtml = users.map(user => {
      const avatarHtml = getAvatarHtml(user);
      const clerkBadge = getClerkBadge(user);

      return `
        <tr class="hover:bg-zinc-800/30 transition group" id="user-row-${user.id}">
          <!-- User / Avatar -->
          <td class="py-4 pl-4 sm:pl-6 pr-4">
            <div class="flex items-center gap-3.5">
              ${avatarHtml}
              <div>
                <div class="text-sm font-bold text-white leading-tight">${this._escape(user.username)}</div>
                <div class="text-xs text-zinc-400 sm:hidden mt-0.5">${this._escape(user.email)}</div>
              </div>
            </div>
          </td>

          <!-- Email -->
          <td class="py-4 px-4 text-xs font-mono text-zinc-300 hidden sm:table-cell">
            ${this._escape(user.email)}
          </td>

          <!-- Role with Edit Button -->
          <td class="py-4 px-4">
            <div id="role-cell-${user.id}" data-role-cell="${user.id}" class="inline-flex items-center gap-2">
              <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-zinc-800 text-zinc-300 border border-zinc-700 capitalize">
                ${this._escape(user.role || 'user')}
              </span>
              <button 
                type="button" 
                class="edit-role-btn text-zinc-400 hover:text-white p-1 rounded-md hover:bg-zinc-800 transition cursor-pointer" 
                data-user-id="${user.id}" 
                data-current-role="${this._escape(user.role || 'user')}" 
                title="Edit Role"
              >
                <i class="fa-solid fa-pen-to-square text-xs pointer-events-none"></i>
              </button>
            </div>
          </td>

          <!-- Clerk Identity -->
          <td class="py-4 px-4">
            ${clerkBadge}
          </td>

          <!-- ID -->
          <td class="py-4 pl-4 pr-4 text-right">
            <span class="text-xs font-mono font-bold text-zinc-400">#${this._escape(user.id)}</span>
          </td>

          <!-- Actions: Save Button (Only available when editing) -->
          <td class="py-4 pl-4 pr-4 sm:pr-6 text-right">
            <div id="action-cell-${user.id}" data-action-cell="${user.id}" class="inline-flex items-center justify-end min-h-[28px]">
              <span class="text-xs text-zinc-600">—</span>
            </div>
          </td>
        </tr>
      `;
    }).join('');

    // Mobile Responsive Card List (visible only on mobile - Zero horizontal scroll)
    const mobileCardsHtml = users.map(user => {
      const avatarHtml = getAvatarHtml(user);
      const clerkBadge = getClerkBadge(user);

      return `
        <div class="user-mobile-card p-4 rounded-2xl bg-[#222630] border border-zinc-800/80 space-y-3.5 shadow-sm">
          <!-- Top Row: Avatar, Username, Email, and ID -->
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-3 min-w-0 pr-2">
              ${avatarHtml}
              <div class="min-w-0">
                <div class="text-sm font-bold text-white leading-tight truncate">${this._escape(user.username)}</div>
                <div class="text-xs text-zinc-400 font-mono truncate mt-0.5">${this._escape(user.email)}</div>
              </div>
            </div>
            <span class="text-xs font-mono font-bold text-zinc-500 bg-zinc-800/80 border border-zinc-700/60 px-2 py-0.5 rounded-md shrink-0">#${this._escape(user.id)}</span>
          </div>

          <!-- Middle Row: Clerk Identity -->
          <div class="flex items-center justify-between text-xs pt-2 border-t border-zinc-800/60">
            <span class="text-zinc-500 text-[11px] font-medium shrink-0">Clerk Identity:</span>
            <div class="truncate ml-2 text-right">
              ${clerkBadge}
            </div>
          </div>

          <!-- Bottom Row: Role & Actions -->
          <div class="flex items-center justify-between pt-2 border-t border-zinc-800/60">
            <div class="flex items-center gap-2">
              <span class="text-zinc-500 text-[11px] font-medium">Role:</span>
              <div data-role-cell="${user.id}" class="inline-flex items-center gap-2">
                <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-zinc-800 text-zinc-300 border border-zinc-700 capitalize">
                  ${this._escape(user.role || 'user')}
                </span>
                <button 
                  type="button" 
                  class="edit-role-btn text-zinc-400 hover:text-white p-1 rounded-md hover:bg-zinc-800 transition cursor-pointer" 
                  data-user-id="${user.id}" 
                  data-current-role="${this._escape(user.role || 'user')}" 
                  title="Edit Role"
                >
                  <i class="fa-solid fa-pen-to-square text-xs pointer-events-none"></i>
                </button>
              </div>
            </div>
            <div data-action-cell="${user.id}" class="inline-flex items-center justify-end min-h-[28px]">
              <span class="text-xs text-zinc-600">—</span>
            </div>
          </div>
        </div>
      `;
    }).join('');

    this.usersTableContainer.innerHTML = `
      <div class="bento-card rounded-3xl p-4 sm:p-8 flex flex-col justify-between overflow-hidden">
        <div>
          <div class="flex flex-col sm:flex-row sm:items-center justify-between pb-4 sm:pb-6 border-b border-zinc-800 gap-2">
            <div>
              <h2 class="text-base sm:text-lg font-bold text-white tracking-tight">Active User Records</h2>
              <p class="text-xs text-zinc-400 mt-0.5">Live records synchronized across database and identity providers.</p>
            </div>
            <div class="text-[11px] sm:text-xs text-zinc-500">
              <i class="fa-solid fa-shield-halved text-emerald-400 mr-1.5"></i> Password Hash Protected
            </div>
          </div>

          <!-- Desktop Table (md:block) -->
          <div class="hidden md:block overflow-x-auto no-scrollbar mt-2">
            <table class="w-full text-left border-collapse">
              <thead>
                <tr class="border-b border-zinc-800 text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                  <th class="py-4 pl-4 sm:pl-6 pr-4">User</th>
                  <th class="py-4 px-4">Email</th>
                  <th class="py-4 px-4">Role</th>
                  <th class="py-4 px-4">Clerk Identity</th>
                  <th class="py-4 pl-4 pr-4 text-right">ID</th>
                  <th class="py-4 pl-4 pr-4 sm:pr-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-zinc-800/60">
                ${rowsHtml}
              </tbody>
            </table>
          </div>

          <!-- Mobile User Cards (block md:hidden) -->
          <div class="block md:hidden space-y-3 mt-4">
            ${mobileCardsHtml}
          </div>
        </div>

        <div class="mt-6 pt-4 border-t border-zinc-800 flex justify-between items-center text-xs text-zinc-500">
          <span>Showing ${users.length} verified accounts</span>
          <span class="inline-flex items-center gap-1.5 text-zinc-400">
            <i class="fa-solid fa-lock text-zinc-500 text-[11px]"></i> Credentials securely isolated
          </span>
        </div>
      </div>
    `;

    // Attach delegated table interactions
    this._attachTableEvents();
  }

  _attachTableEvents() {
    if (!this.usersTableContainer) return;

    // Remove any previous listener by replacing clone or single handler
    this.usersTableContainer.onclick = (e) => {
      // 1. Edit Role Clicked
      const editBtn = e.target.closest('.edit-role-btn');
      if (editBtn) {
        const userId = editBtn.dataset.userId;
        const currentRole = editBtn.dataset.currentRole;
        if (this.onEditRoleClick) {
          this.onEditRoleClick(userId, currentRole);
        }
        return;
      }

      // 2. Cancel Role Clicked
      const cancelBtn = e.target.closest('.cancel-role-btn');
      if (cancelBtn) {
        const userId = cancelBtn.dataset.userId;
        const originalRole = cancelBtn.dataset.originalRole;
        this.cancelRoleEdit(userId, originalRole);
        return;
      }

      // 3. Save Role Clicked
      const saveBtn = e.target.closest('.save-role-btn');
      if (saveBtn && !saveBtn.disabled) {
        const userId = saveBtn.dataset.userId;
        const parentContainer = saveBtn.closest('.user-mobile-card') || saveBtn.closest('tr');
        const roleCell = parentContainer ? parentContainer.querySelector(`[data-role-cell="${userId}"]`) : (document.getElementById(`role-cell-${userId}`) || document.querySelector(`[data-role-cell="${userId}"]`));
        const select = roleCell ? roleCell.querySelector('.role-dropdown') : null;
        if (select && this.onSaveRoleClick) {
          this.setSaveButtonLoading(userId);
          this.onSaveRoleClick(userId, select.value);
        }
        return;
      }
    };

    // Listen for select dropdown changes to conditionally toggle the Save button
    this.usersTableContainer.onchange = (e) => {
      const select = e.target.closest('.role-dropdown');
      if (select) {
        const userId = select.dataset.userId;
        const originalRole = select.dataset.originalRole;
        const hasChanged = select.value !== originalRole;
        this.updateSaveButtonState(userId, hasChanged);
      }
    };
  }

  setRoleCellLoading(userId) {
    const roleCells = this.usersTableContainer ? this.usersTableContainer.querySelectorAll(`[data-role-cell="${userId}"], #role-cell-${userId}`) : [];
    roleCells.forEach(roleCell => {
      roleCell.innerHTML = `
        <span class="inline-flex items-center gap-1.5 text-xs text-zinc-400">
          <svg class="animate-spin h-3.5 w-3.5 text-zinc-400" fill="none" viewBox="0 0 24 24">
            <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
            <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
          <span>Loading roles...</span>
        </span>
      `;
    });
  }

  enableRoleEdit(userId, currentRole, roles) {
    const roleCells = this.usersTableContainer ? this.usersTableContainer.querySelectorAll(`[data-role-cell="${userId}"], #role-cell-${userId}`) : [];
    const actionCells = this.usersTableContainer ? this.usersTableContainer.querySelectorAll(`[data-action-cell="${userId}"], #action-cell-${userId}`) : [];

    const optionsHtml = roles.map(r => `
      <option value="${this._escape(r)}" ${r === currentRole ? 'selected' : ''}>
        ${this._formatRoleLabel(r)}
      </option>
    `).join('');

    roleCells.forEach(roleCell => {
      roleCell.innerHTML = `
        <div class="inline-flex items-center gap-1.5">
          <select 
            class="role-dropdown bg-[#222630] border border-zinc-700 rounded-lg px-2.5 py-1 text-xs text-white focus:outline-none focus:border-zinc-500 capitalize shadow-inner cursor-pointer"
            data-user-id="${userId}"
            data-original-role="${currentRole}"
          >
            ${optionsHtml}
          </select>
          <button 
            type="button" 
            class="cancel-role-btn text-zinc-500 hover:text-zinc-300 p-1 rounded hover:bg-zinc-800 transition cursor-pointer" 
            data-user-id="${userId}" 
            data-original-role="${currentRole}" 
            title="Cancel"
          >
            <i class="fa-solid fa-xmark text-xs pointer-events-none"></i>
          </button>
        </div>
      `;
    });

    actionCells.forEach(actionCell => {
      actionCell.innerHTML = `
        <button 
          type="button" 
          class="save-role-btn px-3 py-1 rounded-lg text-xs font-semibold transition bg-zinc-800 text-zinc-500 opacity-40 cursor-not-allowed border border-zinc-700" 
          data-user-id="${userId}" 
          disabled
        >
          Save
        </button>
      `;
    });
  }

  updateSaveButtonState(userId, hasChanged) {
    const actionCells = this.usersTableContainer ? this.usersTableContainer.querySelectorAll(`[data-action-cell="${userId}"], #action-cell-${userId}`) : [];
    actionCells.forEach(actionCell => {
      const saveBtn = actionCell.querySelector('.save-role-btn');
      if (!saveBtn) return;

      if (hasChanged) {
        saveBtn.disabled = false;
        saveBtn.className = "save-role-btn px-3 py-1 rounded-lg text-xs font-semibold transition bg-white text-black hover:bg-zinc-200 cursor-pointer shadow-sm border border-white transform hover:scale-[1.02]";
      } else {
        saveBtn.disabled = true;
        saveBtn.className = "save-role-btn px-3 py-1 rounded-lg text-xs font-semibold transition bg-zinc-800 text-zinc-500 opacity-40 cursor-not-allowed border border-zinc-700";
      }
    });
  }

  setSaveButtonLoading(userId) {
    const actionCells = this.usersTableContainer ? this.usersTableContainer.querySelectorAll(`[data-action-cell="${userId}"], #action-cell-${userId}`) : [];
    actionCells.forEach(actionCell => {
      const saveBtn = actionCell.querySelector('.save-role-btn');
      if (saveBtn) {
        saveBtn.disabled = true;
        saveBtn.innerHTML = `
          <svg class="animate-spin h-3.5 w-3.5 inline text-black mr-1" fill="none" viewBox="0 0 24 24">
            <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
            <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
          <span>Saving...</span>
        `;
      }
    });
  }

  cancelRoleEdit(userId, originalRole) {
    const roleCells = this.usersTableContainer ? this.usersTableContainer.querySelectorAll(`[data-role-cell="${userId}"], #role-cell-${userId}`) : [];
    const actionCells = this.usersTableContainer ? this.usersTableContainer.querySelectorAll(`[data-action-cell="${userId}"], #action-cell-${userId}`) : [];

    roleCells.forEach(roleCell => {
      roleCell.innerHTML = `
        <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-zinc-800 text-zinc-300 border border-zinc-700 capitalize">
          ${this._escape(originalRole)}
        </span>
        <button 
          type="button" 
          class="edit-role-btn text-zinc-400 hover:text-white p-1 rounded-md hover:bg-zinc-800 transition cursor-pointer" 
          data-user-id="${userId}" 
          data-current-role="${this._escape(originalRole)}" 
          title="Edit Role"
        >
          <i class="fa-solid fa-pen-to-square text-xs pointer-events-none"></i>
        </button>
      `;
    });

    actionCells.forEach(actionCell => {
      actionCell.innerHTML = `<span class="text-xs text-zinc-600">—</span>`;
    });
  }

  renderUserRoleSaved(userId, newRole) {
    const roleCells = this.usersTableContainer ? this.usersTableContainer.querySelectorAll(`[data-role-cell="${userId}"], #role-cell-${userId}`) : [];
    const actionCells = this.usersTableContainer ? this.usersTableContainer.querySelectorAll(`[data-action-cell="${userId}"], #action-cell-${userId}`) : [];

    roleCells.forEach(roleCell => {
      roleCell.innerHTML = `
        <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 capitalize">
          ${this._escape(newRole)}
        </span>
        <button 
          type="button" 
          class="edit-role-btn text-zinc-400 hover:text-white p-1 rounded-md hover:bg-zinc-800 transition cursor-pointer" 
          data-user-id="${userId}" 
          data-current-role="${this._escape(newRole)}" 
          title="Edit Role"
        >
          <i class="fa-solid fa-pen-to-square text-xs pointer-events-none"></i>
        </button>
      `;
    });

    actionCells.forEach(actionCell => {
      // Save button is no longer available once saved
      actionCell.innerHTML = `
        <span class="inline-flex items-center gap-1 text-xs text-emerald-400 font-medium">
          <i class="fa-solid fa-check text-[10px]"></i> Saved
        </span>
      `;
    });

    setTimeout(() => {
      actionCells.forEach(actionCell => {
        actionCell.innerHTML = `<span class="text-xs text-zinc-600">—</span>`;
      });
    }, 2000);
  }

  renderWorkspacesCardsLoading() {
    if (this.workspacesCountBadge) {
      this.workspacesCountBadge.textContent = 'Syncing...';
    }
    if (this.workspacesCardsContainer) {
      this.workspacesCardsContainer.innerHTML = `
        <div class="bg-[#1A1D24]/90 border border-white/10 rounded-3xl p-12 flex flex-col items-center justify-center gap-4 text-center shadow-elevation-1">
          <svg class="animate-spin h-8 w-8 text-[#FF6B1A]" fill="none" viewBox="0 0 24 24">
            <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
            <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
          <div class="text-sm font-semibold text-white font-heading">Fetching workspace directory...</div>
          <div class="text-xs text-syncora-slate font-sans">Querying /workspaces/ endpoint</div>
        </div>
      `;
    }
  }

  _getInitials(name) {
    if (!name) return 'WS';
    const parts = name.trim().split(/[\s._-]+/).filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  }

  getWorkspaceDisplayState(ws, channels) {
    return getWorkspaceDisplayState(ws, channels);
  }

  _getWorkspaceStatusBadge(wsOrStatus, channels) {
    const state = this.getWorkspaceDisplayState(wsOrStatus, channels);
    if (state === 'live') {
      return `
        <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[10px] font-bold uppercase tracking-wider">
          <span class="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span> LIVE
        </span>
      `;
    }
    if (state === 'no_channel') {
      return `
        <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 text-[10px] font-bold uppercase tracking-wider">
          <span class="w-1.5 h-1.5 rounded-full bg-amber-400"></span> NO CHANNEL
        </span>
      `;
    }
    if (state === 'draft') {
      return `
        <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 text-[10px] font-bold uppercase tracking-wider">
          <span class="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse"></span> Setup Required
        </span>
      `;
    }
    if (state === 'suspended') {
      return `
        <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-500/10 border border-rose-500/20 text-rose-400 text-[10px] font-bold uppercase tracking-wider">
          Suspended
        </span>
      `;
    }
    if (state === 'archived') {
      return `
        <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#222630] border border-white/10 text-syncora-slate text-[10px] font-bold uppercase tracking-wider">
          Archived
        </span>
      `;
    }
    return `
      <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#222630] border border-white/10 text-syncora-slate text-[10px] font-bold uppercase tracking-wider">
        Offline
      </span>
    `;
  }

  renderWorkspacesCards(workspaces, onSelectWorkspace = null, onOpenDetail = null, animate = false) {
    if (!this.workspacesCardsContainer) return;

    if (this.workspacesCountBadge) {
      this.workspacesCountBadge.textContent = `${(workspaces || []).length} Workspaces Total`;
    }

    if (!Array.isArray(workspaces) || workspaces.length === 0) {
      this.workspacesCardsContainer.innerHTML = `
        <div class="bg-[#1A1D24]/90 border border-white/10 rounded-3xl p-12 flex flex-col items-center justify-center text-center text-syncora-slate shadow-elevation-1">
          <div class="w-14 h-14 rounded-2xl bg-[#222630] border border-white/10 flex items-center justify-center text-[#FF6B1A] mb-3 shadow-inner text-2xl">
            <i class="fa-solid fa-briefcase"></i>
          </div>
          <p class="text-base font-semibold font-heading text-white">No workspaces found</p>
          <p class="text-xs text-syncora-slate mt-1 font-sans">Create or connect a workspace to see it listed here.</p>
        </div>
      `;
      return;
    }

    const cardsHtml = workspaces.map(ws => {
      const channels = Array.isArray(ws.channels) ? ws.channels : [];
      const displayState = this.getWorkspaceDisplayState(ws, channels);
      const isDraft = displayState === 'draft';
      const isNoChannel = displayState === 'no_channel';
      const serviceTypeFormatted = (ws.serviceType || 'product_based')
        .split('_')
        .map(w => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');

      return `
        <div class="card-3d group relative bg-[#1A1D24]/90 border border-white/10 border-t border-t-white/20 hover:border-[#FF6B1A]/40 rounded-3xl p-6 flex flex-col justify-between min-h-[240px] shadow-elevation-1 hover:shadow-elevation-2 transition-all duration-300 backdrop-blur-sm">
          <div>
            <div class="flex justify-between items-start mb-4">
              <div class="w-12 h-12 bg-[#222630] rounded-2xl flex items-center justify-center border border-white/10 text-white font-heading font-extrabold text-base shadow-inner group-hover:border-[#FF6B1A]/40 transition-colors">
                ${this._getInitials(ws.name)}
              </div>
              <div class="flex items-center gap-2">
                ${this._getWorkspaceStatusBadge(ws, channels)}
                <button 
                  type="button" 
                  class="edit-workspace-card-btn text-syncora-slate hover:text-white p-1.5 rounded-lg hover:bg-white/5 transition cursor-pointer"
                  data-workspace-id="${ws.id}"
                  title="Edit Workspace"
                  aria-label="Edit Workspace"
                >
                  <i class="fa-solid fa-pen-to-square text-xs"></i>
                </button>
              </div>
            </div>
            <h2 class="text-xl font-heading font-bold text-white tracking-tight truncate group-hover:text-[#FF6B1A] transition-colors" title="${this._escape(ws.name || `Workspace #${ws.id}`)}">
              ${this._escape(ws.name || `Workspace #${ws.id}`)}
            </h2>
            <p class="text-xs text-syncora-slate mt-1 font-sans capitalize">${this._escape(serviceTypeFormatted)}</p>
            ${isNoChannel ? `
              <p class="text-[11px] text-amber-400 font-sans mt-2 flex items-center gap-1.5">
                <i class="fa-solid fa-triangle-exclamation text-[10px] text-amber-400 shrink-0"></i>
                <span>Connect a channel so Sara can reply</span>
              </p>
            ` : ''}
          </div>
          <div class="flex items-center justify-between border-t border-white/10 pt-4 mt-4">
            <div class="flex items-center gap-2 text-xs text-syncora-slate font-medium font-sans">
              <i class="fa-solid fa-circle-nodes text-[#FF6B1A]"></i> <span>${channels.length} ${channels.length === 1 ? 'Channel' : 'Channels'}</span>
            </div>
            ${isDraft ? `
              <button 
                type="button" 
                class="continue-setup-btn text-xs font-semibold bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 hover:text-amber-300 border border-amber-500/20 hover:border-amber-500/30 px-4 py-2 rounded-xl transition-all active:scale-[0.98] cursor-pointer flex items-center gap-1.5 font-sans"
                data-action="continue-setup"
                data-workspace-id="${ws.id}"
              >
                <i class="fa-solid fa-wand-magic-sparkles text-xs"></i>
                <span>Continue setup</span>
              </button>
            ` : `
              <button 
                type="button" 
                class="manage-workspace-btn text-xs font-semibold bg-[#FF6B1A] hover:bg-[#E55A0E] text-white px-4 py-2 rounded-xl transition-all shadow-orange-glow-sm hover:shadow-orange-glow active:scale-[0.98] cursor-pointer flex items-center gap-1.5 font-sans"
                data-workspace-id="${ws.id}"
              >
                <span>Manage</span>
                <i class="fa-solid fa-arrow-right text-[10px] transition-transform group-hover:translate-x-0.5"></i>
              </button>
            `}
          </div>
        </div>
      `;
    }).join('');

    this.workspacesCardsContainer.innerHTML = `
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        ${cardsHtml}
      </div>
    `;

    // Bind Continue setup button interactions on draft cards
    this.workspacesCardsContainer.querySelectorAll('[data-action="continue-setup"]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const wsId = btn.dataset.workspaceId;
        if (wsId) {
          window.location.hash = `create-workspace/${wsId}`;
        }
      });
    });

    // Bind Edit button interactions on workspace cards
    this.workspacesCardsContainer.querySelectorAll('.edit-workspace-card-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const wsId = btn.dataset.workspaceId;
        if (wsId) {
          window.location.hash = `edit-workspace/${wsId}`;
        }
      });
    });

    const handleManage = typeof onOpenDetail === 'function' 
      ? onOpenDetail 
      : (typeof onSelectWorkspace === 'function' ? onSelectWorkspace : null);

    // Bind Manage button interactions on active workspace cards
    this.workspacesCardsContainer.querySelectorAll('.manage-workspace-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const wsId = btn.dataset.workspaceId;
        if (handleManage) {
          handleManage(wsId);
        }
      });
    });

    if (animate && this.workspacesCardsContainer) {
      this.flashUpdate(this.workspacesCardsContainer);
    }

    try {
      init3DEffects();
    } catch (_) {}
  }

  renderWorkspaceDetailView(workspace, channels, metrics = {}, callbacks = {}) {
    if (!this.workspaceDetailContent) return;

    const {
      onBackToWorkspaces,
      onConfigureChannel,
      onOpenEditWorkspace,
      onOpenCreateChannel,
      onConnectMeta,
      onToggleStatus,
      onDisconnect,
      onCopyId
    } = callbacks;

    const channelsList = Array.isArray(channels) ? channels : [];
    const displayState = this.getWorkspaceDisplayState(workspace, channelsList);
    const isNoChannel = displayState === 'no_channel';
    const isLive = displayState === 'live';

    // 1. Dynamic Breadcrumbs In Top Header: Workspaces / [Workspace Name]
    this.renderHeaderBreadcrumbs([
      { label: 'Workspaces', target: 'workspaces', action: 'workspaces', icon: '<i class="fa-solid fa-layer-group text-xs text-syncora-slate"></i>' },
      { label: workspace.name || `Workspace #${workspace.id}` }
    ]);

    // 2. Channels Cards HTML
    const channelsHtml = this._generateWorkspaceChannelsHtml(workspace, channelsList);

    // 3. Workspace Detail Master Content with Hero Data Banner & Channels
    this.workspaceDetailContent.innerHTML = `
      <div class="space-y-8 animate-in fade-in duration-200">
        ${isNoChannel ? `
          <!-- No Channel Warning Banner -->
          <div id="workspace-no-channel-banner" class="p-4 sm:p-5 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-elevation-1">
            <div class="flex items-center gap-3.5 min-w-0">
              <div class="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
                <i class="fa-solid fa-triangle-exclamation text-base"></i>
              </div>
              <div class="min-w-0">
                <p class="text-xs sm:text-sm font-semibold text-amber-300 font-sans">
                  No channel connected. Sara cannot reply to customers until you connect a Facebook or Instagram page.
                </p>
              </div>
            </div>
            <button
              type="button"
              id="btn-banner-connect-channel"
              class="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#FF6B1A] hover:bg-[#E55A0E] text-white font-semibold text-xs sm:text-sm transition shadow-orange-glow-sm hover:shadow-orange-glow active:scale-[0.98] shrink-0 cursor-pointer font-sans"
            >
              <i class="fa-brands fa-meta text-xs"></i>
              <span>Connect channel</span>
            </button>
          </div>
        ` : ''}

        <!-- Hero Workspace Data Banner with Metrics -->
        <div class="card-3d bg-[#1A1D24]/90 rounded-3xl p-6 sm:p-8 relative overflow-hidden flex flex-col gap-6 border border-white/10 border-t border-t-white/20 shadow-elevation-2 backdrop-blur-sm">
          <div class="absolute -top-16 -right-16 w-56 h-56 ${isLive ? 'bg-emerald-500/10' : (isNoChannel ? 'bg-amber-500/10' : 'bg-[#FF6B1A]/5')} rounded-full blur-3xl pointer-events-none"></div>

          <!-- Top Row: Avatar, Info, Status, Edit Button -->
          <div class="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div class="flex items-start gap-4 sm:gap-5 min-w-0">
              <div class="w-14 h-14 bg-[#222630] rounded-2xl flex items-center justify-center border border-white/10 text-white font-heading font-extrabold text-xl shadow-inner shrink-0">
                ${this._getInitials(workspace.name)}
              </div>

              <div class="min-w-0 space-y-1.5">
                <div class="flex items-center gap-3 flex-wrap">
                  <h1 id="workspace-hero-name" class="text-2xl sm:text-3xl font-heading font-extrabold tracking-tight text-white truncate" title="${this._escape(workspace.name || `Workspace #${workspace.id}`)}">
                    ${this._escape(workspace.name || `Workspace #${workspace.id}`)}
                  </h1>
                  <span id="workspace-hero-status-badge">${this._getWorkspaceStatusBadge(workspace, channelsList)}</span>
                </div>

                <!-- Metadata Details Row: Created, Service Type, Currency, Meta App ID, Meta App Secret -->
                <div class="flex flex-wrap items-center gap-3 text-xs text-syncora-slate font-mono">
                  <div class="flex items-center gap-1.5 text-syncora-silver font-sans">
                    <i class="fa-solid fa-calendar-days text-[11px] text-syncora-slate"></i>
                    <span id="workspace-hero-created">Created ${this._formatDate(workspace.createdAt)}</span>
                  </div>
                  <span>·</span>
                  <div class="flex items-center gap-1.5">
                    <span class="text-syncora-slate font-sans">Type:</span>
                    <span id="workspace-hero-service-type" class="px-2 py-0.5 rounded-lg bg-[#222630] text-syncora-silver border border-white/10 text-[11px] font-semibold capitalize font-sans">
                      ${this._formatServiceType(workspace.serviceType)}
                    </span>
                  </div>
                  <span>·</span>
                  <div class="flex items-center gap-1.5">
                    <span class="text-syncora-slate font-sans">Currency:</span>
                    <span id="workspace-hero-currency" class="px-2 py-0.5 rounded-lg bg-[#222630] text-emerald-400 border border-white/10 text-[11px] font-bold uppercase font-sans">
                      ${this._escape(workspace.currencyCode || 'USD')}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <!-- Edit Workspace Action Button -->
            <div class="flex items-center gap-3 shrink-0 self-start md:self-auto z-10">
              <button 
                type="button" 
                id="open-edit-workspace-btn"
                class="inline-flex items-center gap-2 bg-[#222630] hover:bg-[#2A2E3B] text-white border border-white/10 hover:border-white/20 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all shadow-elevation-1 active:scale-[0.98] cursor-pointer"
              >
                <i class="fa-solid fa-pen-to-square text-xs text-[#FF6B1A]"></i>
                <span>Edit Workspace</span>
              </button>
            </div>
          </div>

          <!-- Divider -->
          <div class="border-t border-white/10"></div>

          <!-- Bottom Row: 4 Metric Cards for This Workspace -->
          <div class="grid grid-cols-2 lg:grid-cols-4 gap-4 z-10 relative">
            
            <!-- 1. Total Sales -->
            <div class="card-3d p-4 rounded-2xl bg-[#222630]/90 border border-white/10 border-t border-t-white/20 flex flex-col justify-between shadow-elevation-1">
              <div class="flex items-center justify-between text-syncora-slate mb-2">
                <span class="text-[11px] font-semibold uppercase tracking-wider">Total Sales</span>
                <i class="fa-solid fa-sack-dollar text-xs text-emerald-400"></i>
              </div>
              <div class="text-xl sm:text-2xl font-heading font-extrabold text-white tracking-tight">${metrics.totalSales || '—'}</div>
              <div class="text-[10px] text-syncora-slate mt-1 font-sans">${metrics.currency || workspace.currencyCode || 'USD'} revenue</div>
            </div>

            <!-- 2. Total Messages Count -->
            <div class="card-3d p-4 rounded-2xl bg-[#222630]/90 border border-white/10 border-t border-t-white/20 flex flex-col justify-between shadow-elevation-1">
              <div class="flex items-center justify-between text-syncora-slate mb-2">
                <span class="text-[11px] font-semibold uppercase tracking-wider">Total Messages</span>
                <i class="fa-solid fa-comments text-xs text-[#FF6B1A]"></i>
              </div>
              <div class="text-xl sm:text-2xl font-heading font-extrabold text-white tracking-tight">${metrics.messagesCount !== undefined ? metrics.messagesCount : '—'}</div>
              <div class="text-[10px] text-syncora-slate mt-1 font-sans">Processed messages</div>
            </div>

            <!-- 3. DM to Checkouts -->
            <div class="card-3d p-4 rounded-2xl bg-[#222630]/90 border border-white/10 border-t border-t-white/20 flex flex-col justify-between shadow-elevation-1">
              <div class="flex items-center justify-between text-syncora-slate mb-2">
                <span class="text-[11px] font-semibold uppercase tracking-wider">DM-to-Checkout</span>
                <i class="fa-solid fa-bag-shopping text-xs text-amber-400"></i>
              </div>
              <div class="text-xl sm:text-2xl font-heading font-extrabold text-white tracking-tight">${metrics.dmToCheckout || '—'}</div>
              <div class="text-[10px] text-syncora-slate mt-1 font-sans">Conversion rate</div>
            </div>

            <!-- 4. Total Orders Placed -->
            <div class="card-3d p-4 rounded-2xl bg-[#222630]/90 border border-white/10 border-t border-t-white/20 flex flex-col justify-between shadow-elevation-1">
              <div class="flex items-center justify-between text-syncora-slate mb-2">
                <span class="text-[11px] font-semibold uppercase tracking-wider">Orders Placed</span>
                <i class="fa-solid fa-cart-check text-xs text-blue-400"></i>
              </div>
              <div class="text-xl sm:text-2xl font-heading font-extrabold text-white tracking-tight">${metrics.placedOrdersCount !== undefined ? metrics.placedOrdersCount : '—'}</div>
              <div class="text-[10px] text-syncora-slate mt-1 font-sans">Fulfilled orders</div>
            </div>

          </div>
        </div>

        <!-- Connected Channels Section -->
        <div class="space-y-4">
          <div class="flex items-center justify-between pb-1 flex-wrap gap-3">
            <div>
              <h2 class="text-xl font-heading font-bold text-white tracking-tight flex items-center gap-2">
                <span>Connected Channels</span>
              </h2>
              <p class="text-xs text-syncora-slate mt-0.5 font-sans">Integrations routing customer messages, orders, and Sara AI webhooks for this storefront.</p>
            </div>
            <div class="flex items-center gap-3">
              <span class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#1A1D24] border border-white/10 text-xs text-syncora-silver font-mono shadow-elevation-1">
                <i class="fa-solid fa-circle-nodes text-xs text-[#FF6B1A]"></i>
                <span id="workspace-channels-count-text">${channelsList.length} ${channelsList.length === 1 ? 'Channel' : 'Channels'}</span>
              </span>
              <button 
                type="button" 
                id="btn-connect-meta"
                class="inline-flex items-center gap-2 bg-[#FF6B1A] hover:bg-[#E55A0E] text-white px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all shadow-orange-glow-sm hover:shadow-orange-glow active:scale-[0.98] cursor-pointer"
                data-workspace-id="${workspace.id}"
              >
                <i class="fa-brands fa-meta text-sm"></i>
                <span>Connect Facebook & Instagram</span>
              </button>
            </div>
          </div>

          <!-- Channels Grid (2 Columns per inspiration) -->
          <div id="workspace-channels-grid" class="grid grid-cols-1 lg:grid-cols-2 gap-6">
            ${channelsHtml}
          </div>
        </div>
      </div>
    `;

    // 4. Attach Event Listeners
    const editBtn = document.getElementById('open-edit-workspace-btn');
    if (editBtn) {
      editBtn.addEventListener('click', () => {
        window.location.hash = `edit-workspace/${workspace.id}`;
      });
    }

    this._bindWorkspaceDetailChannelActions(workspace, channelsList, callbacks);

    try {
      init3DEffects();
    } catch (_) {}
  }

  _generateWorkspaceChannelsHtml(workspace, channelsList) {
    if (!channelsList || channelsList.length === 0) {
      return `
        <div class="col-span-full bg-[#1A1D24]/90 border border-white/10 rounded-3xl p-10 flex flex-col items-center justify-center text-center text-syncora-slate shadow-elevation-1">
          <div class="w-14 h-14 rounded-2xl bg-[#222630] border border-white/10 flex items-center justify-center text-[#FF6B1A] mb-3 shadow-inner text-2xl">
            <i class="fa-brands fa-meta"></i>
          </div>
          <p class="text-base font-semibold font-heading text-white">No channels connected yet</p>
          <p class="text-xs text-syncora-slate mt-0.5 mb-5 font-sans max-w-sm">Connect your Facebook Page and linked Instagram Business account to route customer messages, orders, and Sara AI webhooks.</p>
          <button 
            type="button" 
            id="btn-connect-meta-empty"
            class="inline-flex items-center gap-2 bg-[#FF6B1A] hover:bg-[#E55A0E] text-white px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all shadow-orange-glow-sm hover:shadow-orange-glow active:scale-[0.98] cursor-pointer"
            data-workspace-id="${workspace.id}"
          >
            <i class="fa-brands fa-meta text-sm"></i>
            <span>Connect Facebook & Instagram</span>
          </button>
        </div>
      `;
    }

    return channelsList.map(c => {
      const chPlatform = String(c.platform || c.channel || 'webchat').toLowerCase();
      const isChActive = c.isActive !== undefined ? Boolean(c.isActive) : (c.is_active !== undefined ? Boolean(c.is_active) : true);
      const pageName = c.pageName || c.page_name || (chPlatform === 'facebook' ? 'Facebook Page' : (chPlatform === 'instagram' ? 'Instagram Business' : chPlatform));
      const pageId = c.metaPageId || c.meta_page_id || c.id || 'N/A';
      const idLabel = chPlatform === 'facebook' ? 'Facebook Page ID' : (chPlatform === 'instagram' ? 'Instagram Business ID' : 'Channel ID');
      const platformTitle = chPlatform === 'facebook' ? 'Facebook Messenger' : (chPlatform === 'instagram' ? 'Instagram DMs' : chPlatform);

      const iconBg = chPlatform === 'facebook'
        ? 'bg-blue-500/15 border-blue-500/30 text-blue-400'
        : (chPlatform === 'instagram'
          ? 'bg-pink-500/15 border-pink-500/30 text-pink-400'
          : 'bg-[#222630] border-white/10 text-[#FF6B1A]');

      return `
        <div class="card-3d bg-[#1A1D24]/90 border border-white/10 border-t border-t-white/20 hover:border-[#FF6B1A]/40 rounded-3xl p-6 flex flex-col justify-between gap-5 shadow-elevation-1 hover:shadow-elevation-2 transition-all backdrop-blur-sm" data-channel-id="${c.id}">
          
          <!-- Top Row: Icon, Platform Name, Page Name & Live Status Badge -->
          <div class="flex items-start justify-between gap-3">
            <div class="flex items-center gap-3.5 min-w-0">
              <div class="w-12 h-12 rounded-2xl ${iconBg} border flex items-center justify-center text-xl shadow-inner shrink-0">
                ${this._getChannelIcon(chPlatform)}
              </div>
              <div class="min-w-0">
                <p class="text-xs font-medium text-syncora-slate font-sans capitalize">${this._escape(platformTitle)}</p>
                <h3 class="font-heading font-bold text-white text-base tracking-tight truncate" title="${this._escape(pageName)}">${this._escape(pageName)}</h3>
              </div>
            </div>

            <!-- Webhook Active / Paused Status Badge -->
            <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full ${isChActive ? 'bg-emerald-500/10 border border-emerald-500/25 text-emerald-400' : 'bg-[#222630] border border-white/10 text-syncora-slate'} text-[11px] font-semibold shrink-0">
              ${isChActive ? `
                <span class="relative flex h-2 w-2">
                  <span class="status-pulse-ring absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span class="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </span>
                Webhook Active
              ` : `
                <span class="w-1.5 h-1.5 rounded-full bg-zinc-500"></span>
                Paused
              `}
            </span>
          </div>

          <!-- Auto-Captured ID Pill with Copy button -->
          <div class="flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-black/40 border border-white/10">
            <div class="min-w-0">
              <span class="text-[10px] uppercase tracking-wider text-syncora-slate block font-sans">${idLabel}</span>
              <span class="text-xs font-mono text-syncora-silver truncate block">${this._escape(String(pageId))}</span>
            </div>
            <button 
              type="button" 
              class="btn-copy-channel-id p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-syncora-slate hover:text-white transition-colors cursor-pointer shrink-0" 
              data-id="${this._escape(String(pageId))}" 
              data-label="${idLabel}" 
              title="Copy ID"
            >
              <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>
            </button>
          </div>

          <!-- Sara AI Auto-Reply Toggle Switch -->
          <div class="pt-3 border-t border-white/10 flex items-center justify-between gap-4">
            <div class="min-w-0">
              <p class="text-xs font-semibold text-white font-sans">Sara AI Auto-Reply</p>
              <p class="channel-autoreply-subtext text-[11px] text-syncora-slate truncate transition-colors duration-200" data-channel-id="${c.id}">${isChActive ? 'Autonomous replies enabled' : 'Paused — manual inbox only'}</p>
            </div>
            <div class="channel-toggle-wrapper relative shrink-0 flex items-center justify-center min-w-[44px] min-h-[24px]" data-channel-id="${c.id}">
              <button 
                type="button" 
                class="btn-toggle-channel-autoreply relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer shrink-0 ${isChActive ? 'bg-[#FF6B1A] shadow-orange-glow-sm' : 'bg-zinc-700'}" 
                data-channel-id="${c.id}" 
                data-current-status="${isChActive}" 
                role="switch" 
                aria-checked="${isChActive}"
                title="Toggle Sara AI Auto-Reply"
              >
                <span class="inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${isChActive ? 'translate-x-6' : 'translate-x-1'}"></span>
              </button>
              <div class="channel-toggle-spinner hidden flex items-center justify-center h-6 w-11" data-channel-id="${c.id}" title="Updating Sara AI status...">
                <svg class="animate-spin h-5 w-5 text-[#FF6B1A]" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                  <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"></path>
                </svg>
              </div>
            </div>
          </div>

          <!-- Bottom Action Buttons: Settings & Disconnect -->
          <div class="pt-2 border-t border-white/5 flex items-center justify-between">
            <button 
              type="button" 
              class="configure-channel-btn text-xs text-syncora-slate hover:text-white font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              data-channel-id="${c.id}"
            >
              <i class="fa-solid fa-gear text-[11px] text-[#FF6B1A]"></i>
              <span>Settings</span>
            </button>
            <button 
              type="button" 
              class="btn-disconnect-channel text-xs text-rose-400 hover:text-rose-300 font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              data-channel-id="${c.id}"
              data-platform="${this._escape(chPlatform)}"
              data-name="${this._escape(pageName)}"
            >
              <i class="fa-solid fa-trash-can text-[11px]"></i>
              <span>Disconnect</span>
            </button>
          </div>

        </div>
      `;
    }).join('');
  }

  _bindWorkspaceDetailChannelActions(workspace, channelsList, callbacks = {}) {
    const { onConnectMeta, onToggleStatus, onDisconnect, onCopyId, onConfigureChannel } = callbacks;

    // Connect Meta buttons (header, empty state, and no-channel banner)
    const connectMetaBtn = document.getElementById('btn-connect-meta');
    if (connectMetaBtn && onConnectMeta) {
      connectMetaBtn.onclick = () => onConnectMeta();
    }
    const emptyConnectMetaBtn = document.getElementById('btn-connect-meta-empty');
    if (emptyConnectMetaBtn && onConnectMeta) {
      emptyConnectMetaBtn.onclick = () => onConnectMeta();
    }
    const bannerConnectMetaBtn = document.getElementById('btn-banner-connect-channel');
    if (bannerConnectMetaBtn && onConnectMeta) {
      bannerConnectMetaBtn.onclick = () => onConnectMeta();
    }

    // Delegated safeguard on #section-workspace-detail for connect buttons
    const wsDetailSection = document.getElementById('section-workspace-detail');
    if (wsDetailSection && !wsDetailSection.dataset.connectMetaBound) {
      wsDetailSection.dataset.connectMetaBound = 'true';
      wsDetailSection.addEventListener('click', (e) => {
        const btn = e.target.closest('#btn-connect-meta, #btn-connect-meta-empty, #btn-banner-connect-channel');
        if (btn && typeof this._lastConnectMetaCallback === 'function') {
          this._lastConnectMetaCallback();
        }
      });
    }
    if (onConnectMeta) {
      this._lastConnectMetaCallback = onConnectMeta;
    }

    // Copy ID buttons
    const copyBtns = wsDetailSection?.querySelectorAll('.btn-copy-channel-id') || [];
    copyBtns.forEach(btn => {
      btn.onclick = () => {
        const text = btn.dataset.id;
        const label = btn.dataset.label || 'Channel ID';
        if (onCopyId) onCopyId(text, label);
      };
    });

    // Auto-reply toggle buttons
    const toggleBtns = wsDetailSection?.querySelectorAll('.btn-toggle-channel-autoreply') || [];
    toggleBtns.forEach(btn => {
      btn.onclick = () => {
        if (btn.disabled || btn.dataset.loading === 'true') return;
        const channelId = btn.dataset.channelId;
        const currentStatus = btn.dataset.currentStatus === 'true';
        this.setChannelToggleLoading(channelId, true);
        if (onToggleStatus) {
          onToggleStatus(channelId, currentStatus);
        }
      };
    });

    // Disconnect buttons (with delete confirmation modal safeguard)
    const disconnectBtns = wsDetailSection?.querySelectorAll('.btn-disconnect-channel') || [];
    disconnectBtns.forEach(btn => {
      btn.onclick = () => {
        const channelId = btn.dataset.channelId;
        const platform = btn.dataset.platform;
        const name = btn.dataset.name;
        const targetChannel = (channelsList || []).find(c => Number(c.id) === Number(channelId)) || {
          id: channelId,
          platform,
          pageName: name,
          metaPageId: channelId
        };

        this.showDeleteChannelModal({
          workspace,
          channel: targetChannel,
          onConfirm: async (chId) => {
            if (onDisconnect) {
              await onDisconnect(chId, targetChannel);
            }
          }
        });
      };
    });

    // Settings / Configure channel buttons
    const configBtns = wsDetailSection?.querySelectorAll('.configure-channel-btn') || [];
    configBtns.forEach(btn => {
      btn.onclick = () => {
        const channelId = Number(btn.dataset.channelId);
        if (onConfigureChannel) onConfigureChannel(channelId);
      };
    });

    try {
      init3DEffects();
    } catch (_) {}
  }

  setChannelToggleLoading(channelId, isLoading) {
    if (!channelId) return;
    const strId = String(channelId);
    const btn = document.querySelector(`.btn-toggle-channel-autoreply[data-channel-id="${strId}"]`);
    const spinner = document.querySelector(`.channel-toggle-spinner[data-channel-id="${strId}"]`);
    const subtext = document.querySelector(`.channel-autoreply-subtext[data-channel-id="${strId}"]`);

    if (isLoading) {
      if (btn) {
        btn.classList.add('hidden');
        btn.disabled = true;
        btn.dataset.loading = 'true';
      }
      if (spinner) {
        spinner.classList.remove('hidden');
      }
      if (subtext) {
        subtext.dataset.originalText = subtext.textContent;
        subtext.textContent = 'Updating status...';
        subtext.classList.add('text-[#FF6B1A]', 'animate-pulse');
      }
    } else {
      if (spinner) {
        spinner.classList.add('hidden');
      }
      if (btn) {
        btn.classList.remove('hidden');
        btn.disabled = false;
        btn.dataset.loading = 'false';
        const currentActive = btn.dataset.currentStatus === 'true';
        if (subtext) {
          subtext.textContent = currentActive ? 'Autonomous replies enabled' : 'Paused — manual inbox only';
          subtext.classList.remove('text-[#FF6B1A]', 'animate-pulse');
        }
      }
    }
  }

  updateWorkspaceDetailChannels(workspace, channels, callbacks = {}) {
    const channelsList = Array.isArray(channels) ? channels : [];
    
    // Update count badge
    const countText = document.getElementById('workspace-channels-count-text');
    if (countText) {
      countText.textContent = `${channelsList.length} ${channelsList.length === 1 ? 'Channel' : 'Channels'}`;
    }

    // Update hero status badge
    const heroBadgeEl = document.getElementById('workspace-hero-status-badge');
    if (heroBadgeEl) {
      heroBadgeEl.innerHTML = this._getWorkspaceStatusBadge(workspace, channelsList);
    }

    // Remove banner if state is no longer no_channel
    const banner = document.getElementById('workspace-no-channel-banner');
    if (banner) {
      const displayState = this.getWorkspaceDisplayState(workspace, channelsList);
      if (displayState !== 'no_channel') {
        banner.remove();
      }
    }

    // Update channels grid
    const grid = document.getElementById('workspace-channels-grid');
    if (grid) {
      grid.innerHTML = this._generateWorkspaceChannelsHtml(workspace, channelsList);
      this._bindWorkspaceDetailChannelActions(workspace, channelsList, callbacks);
      if (typeof this.flashUpdate === 'function') {
        this.flashUpdate(grid);
      }
    }
  }

  _formatDate(dateStr) {
    if (!dateStr) return 'N/A';
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    } catch (_) {
      return dateStr;
    }
  }

  _formatServiceType(type) {
    if (!type) return 'Product Based';
    return String(type)
      .split('_')
      .map(w => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');
  }

  renderEditWorkspaceView(workspace, channels, { onBackToWorkspaces, onBackToWorkspaceDetail, onSaveWorkspace, onDeleteChannel }) {
    if (!this.workspaceDetailContent) return;

    const channelsList = Array.isArray(channels) ? channels : [];
    const isDraft = String(workspace.status || '').toLowerCase() === 'draft';

    // 1. Dynamic Breadcrumbs In Top Header: Workspaces / [Workspace Name] / Edit Workspace
    this.renderHeaderBreadcrumbs([
      { label: 'Workspaces', target: 'workspaces', action: 'workspaces', icon: '<i class="fa-solid fa-layer-group text-xs text-syncora-slate"></i>' },
      { label: workspace.name || `Workspace #${workspace.id}`, target: 'workspace-detail', action: 'workspace-detail', workspaceId: workspace.id },
      { label: 'Edit Workspace', icon: '<i class="fa-solid fa-pen-to-square text-xs text-syncora-slate"></i>' }
    ]);

    // 2. Edit Workspace Form View (Static card container - no mouse tilt)
    this.workspaceDetailContent.innerHTML = `
      <div class="space-y-8 animate-in fade-in duration-200">
        <div class="max-w-3xl space-y-4">
          ${isDraft ? `
            <div class="p-4 sm:p-5 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-elevation-1">
              <div class="flex items-center gap-3 min-w-0">
                <div class="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
                  <i class="fa-solid fa-triangle-exclamation text-base"></i>
                </div>
                <div class="min-w-0">
                  <p class="text-xs sm:text-sm font-semibold text-amber-300 font-sans">
                    Setup not finished. Sara will not reply until this workspace is activated.
                  </p>
                  <p class="text-[11px] text-amber-400/80 font-sans mt-0.5">
                    Complete brand configuration, guidelines, and catalog to activate autonomous AI replies.
                  </p>
                </div>
              </div>
              <button
                type="button"
                id="edit-page-continue-setup-btn"
                data-action="continue-setup"
                data-workspace-id="${workspace.id}"
                class="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-[#0E1015] font-semibold text-xs transition shadow-elevation-1 active:scale-[0.98] shrink-0 cursor-pointer font-sans"
              >
                <i class="fa-solid fa-wand-magic-sparkles text-xs"></i>
                <span>Continue setup</span>
              </button>
            </div>
          ` : ''}

          <div class="bg-[#1A1D24]/95 border border-white/10 border-t border-t-white/20 rounded-3xl overflow-hidden shadow-elevation-2 backdrop-blur-sm">
            
            <!-- Header -->
            <div class="p-6 sm:p-8 border-b border-white/10 bg-[#222630] flex items-center justify-between gap-4">
              <div class="flex items-center gap-4">
                <div class="w-12 h-12 bg-[#1A1D24] rounded-2xl flex items-center justify-center border border-white/10 text-white font-heading font-bold text-lg shadow-inner shrink-0">
                  ${this._getInitials(workspace.name)}
                </div>
                <div>
                  <h2 class="text-xl font-heading font-bold text-white tracking-tight flex items-center gap-2">
                    <span>Edit Workspace</span>
                    <span class="text-xs px-2.5 py-0.5 rounded-full border border-white/10 bg-[#1A1D24] text-syncora-silver font-mono">
                      ID #${workspace.id}
                    </span>
                    ${this._getWorkspaceStatusBadge(workspace, channelsList)}
                  </h2>
                  <p class="text-xs text-syncora-slate mt-0.5 font-sans">Update storefront metadata, service type model, and manage integrations.</p>
                </div>
              </div>
            </div>

            <!-- Form Body -->
            <form id="edit-workspace-page-form" class="p-6 sm:p-8 space-y-6">
              
              <!-- Workspace Name -->
              <div>
                <label for="edit-page-ws-name" class="block text-xs font-semibold text-syncora-silver uppercase tracking-wider mb-2 font-sans">
                  Workspace Name
                </label>
                <input 
                  type="text" 
                  id="edit-page-ws-name" 
                  value="${this._escape(workspace.name || '')}" 
                  required 
                  placeholder="e.g. Syncora Store"
                  class="w-full bg-[#222630] border border-white/10 focus:border-[#FF6B1A] focus:ring-1 focus:ring-[#FF6B1A] rounded-xl px-4 py-2.5 text-sm text-white font-medium transition shadow-inner font-sans"
                />
              </div>

              <!-- Service Type Dropdown Menu (2 options) -->
              <div>
                <label for="edit-page-ws-service-type" class="block text-xs font-semibold text-syncora-silver uppercase tracking-wider mb-2 font-sans">
                  Service Type
                </label>
                <div class="relative">
                  <select 
                    id="edit-page-ws-service-type" 
                    class="w-full appearance-none bg-[#222630] border border-white/10 focus:border-[#FF6B1A] focus:ring-1 focus:ring-[#FF6B1A] rounded-xl px-4 py-2.5 text-sm text-white font-medium transition pr-10 cursor-pointer shadow-inner font-sans"
                  >
                    <option value="product_based" ${workspace.serviceType === 'product_based' ? 'selected' : ''}>1- product_based (Product Based E-Commerce)</option>
                    <option value="service_based" ${workspace.serviceType === 'service_based' ? 'selected' : ''}>2- service_based (Service & Consultation Based)</option>
                  </select>
                  <div class="pointer-events-none absolute inset-y-0 right-0 flex items-center px-4 text-syncora-slate">
                    <i class="fa-solid fa-chevron-down text-xs"></i>
                  </div>
                </div>
                <p class="text-[11px] text-syncora-slate mt-1.5 font-sans">Select whether this storefront processes product SKU checkouts or booking services.</p>
              </div>

              <!-- Currency Code -->
              <div>
                <label for="edit-page-ws-currency" class="block text-xs font-semibold text-syncora-silver uppercase tracking-wider mb-2 font-sans">
                  Currency Code
                </label>
                <input 
                  type="text" 
                  id="edit-page-ws-currency" 
                  value="${this._escape(workspace.currencyCode || 'USD')}" 
                  maxlength="5" 
                  required 
                  placeholder="USD"
                  class="w-full bg-[#222630] border border-white/10 focus:border-[#FF6B1A] focus:ring-1 focus:ring-[#FF6B1A] rounded-xl px-4 py-2.5 text-sm text-white font-mono uppercase transition shadow-inner"
                />
                <p class="text-[11px] text-syncora-slate mt-1.5 font-sans">The ISO currency code for orders and checkouts (e.g. USD, EUR, GBP).</p>
              </div>

              <!-- Connected Channels Section (Delete Channel) -->
              <div class="pt-4 border-t border-white/10">
                <div class="flex items-center justify-between mb-3">
                  <label class="text-xs font-semibold text-syncora-silver uppercase tracking-wider font-sans">
                    Connected Channels (<span id="edit-page-channels-count">${channelsList.length}</span>)
                  </label>
                  <span class="text-[11px] text-syncora-slate font-sans">Manage integrations linked to this workspace</span>
                </div>

                <div id="edit-page-channels-list" class="space-y-2.5">
                  ${channelsList.length > 0 ? channelsList.map(c => `
                    <div class="flex items-center justify-between p-3 rounded-2xl bg-[#222630] border border-white/10 text-xs" id="channel-row-${c.id}">
                      <div class="flex items-center gap-3 min-w-0">
                        <div class="w-9 h-9 rounded-xl bg-[#1A1D24] border border-white/10 flex items-center justify-center shrink-0 text-[#FF6B1A]">
                          ${this._getChannelIcon(c.platform || c.channel)}
                        </div>
                        <div>
                          <div class="font-heading font-semibold text-white capitalize">${this._escape(c.platform || c.channel || 'channel')} Channel</div>
                          <div class="text-syncora-slate font-mono text-[11px]">ID: #${c.id} ${c.metaPageId ? `· Meta: ${this._escape(c.metaPageId)}` : ''}</div>
                        </div>
                      </div>
                      <button 
                        type="button" 
                        class="delete-channel-page-btn inline-flex items-center gap-1.5 text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 px-3 py-1.5 rounded-xl border border-rose-500/20 text-xs font-medium transition-all active:scale-[0.98] cursor-pointer"
                        data-channel-id="${c.id}"
                        data-platform="${this._escape(c.platform || c.channel || 'channel')}"
                      >
                        <i class="fa-solid fa-trash-can text-xs"></i>
                        <span>Delete</span>
                      </button>
                    </div>
                  `).join('') : '<p class="text-xs text-syncora-slate italic p-3 rounded-xl bg-[#222630] border border-white/10 font-sans">No channels linked to this workspace.</p>'}
                </div>
              </div>

              <!-- Error Notification Box -->
              <div id="edit-workspace-page-error" class="hidden p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs font-medium"></div>

              <!-- Form Actions -->
              <div class="pt-4 border-t border-white/10 flex items-center justify-between">
                <button 
                  type="button" 
                  id="cancel-edit-page-btn" 
                  class="px-4 py-2.5 rounded-xl text-xs font-semibold text-syncora-slate hover:text-white transition cursor-pointer flex items-center gap-2 font-sans"
                >
                  <i class="fa-solid fa-arrow-left text-xs"></i>
                  <span>Back to Workspace</span>
                </button>
                <button 
                  type="submit" 
                  id="save-edit-page-btn" 
                  class="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition border border-white/10 bg-[#222630] text-syncora-slate opacity-40 cursor-not-allowed"
                  disabled
                >
                  <span id="save-page-spinner" class="hidden w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                  <span>Save Changes</span>
                </button>
              </div>

            </form>
          </div>
        </div>
      </div>
    `;

    // Attach Event Listeners
    const cancelBtn = document.getElementById('cancel-edit-page-btn');
    if (cancelBtn && onBackToWorkspaceDetail) {
      cancelBtn.addEventListener('click', () => onBackToWorkspaceDetail());
    }

    const editContinueBtn = document.getElementById('edit-page-continue-setup-btn');
    if (editContinueBtn) {
      editContinueBtn.addEventListener('click', (e) => {
        e.preventDefault();
        const wsId = editContinueBtn.dataset.workspaceId;
        if (wsId) {
          window.location.hash = `create-workspace/${wsId}`;
        }
      });
    }

    const form = document.getElementById('edit-workspace-page-form');
    const saveBtn = document.getElementById('save-edit-page-btn');
    const spinner = document.getElementById('save-page-spinner');
    const errorBox = document.getElementById('edit-workspace-page-error');

    // Live form validation to toggle Save button
    if (form && saveBtn) {
      const nameInput = document.getElementById('edit-page-ws-name');
      const serviceSelect = document.getElementById('edit-page-ws-service-type');
      const currencyInput = document.getElementById('edit-page-ws-currency');

      const originalValues = {
        name: workspace.name || '',
        serviceType: workspace.serviceType || 'product_based',
        currencyCode: workspace.currencyCode || 'USD'
      };

      const checkChanges = () => {
        const currentName = nameInput?.value?.trim() || '';
        const currentService = serviceSelect?.value || 'product_based';
        const currentCurrency = currencyInput?.value?.trim().toUpperCase() || 'USD';

        const hasChanged = 
          currentName !== originalValues.name ||
          currentService !== originalValues.serviceType ||
          currentCurrency !== originalValues.currencyCode;

        if (hasChanged) {
          saveBtn.disabled = false;
          saveBtn.className = "inline-flex items-center gap-2 bg-[#FF6B1A] hover:bg-[#E55A0E] text-white px-6 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all shadow-orange-glow-sm hover:shadow-orange-glow active:scale-[0.98] cursor-pointer";
        } else {
          saveBtn.disabled = true;
          saveBtn.className = "inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition border border-white/10 bg-[#222630] text-syncora-slate opacity-40 cursor-not-allowed";
        }
      };

      form.addEventListener('input', checkChanges);
      form.addEventListener('change', checkChanges);
    }

    // Delete channel buttons
    this.workspaceDetailContent.querySelectorAll('.delete-channel-page-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        const channelId = Number(btn.dataset.channelId);
        const platform = btn.dataset.platform;
        if (!confirm(`Are you sure you want to delete the ${platform} channel (#${channelId})?`)) {
          return;
        }

        btn.disabled = true;
        btn.innerHTML = `<span class="w-3 h-3 border-2 border-rose-400 border-t-transparent rounded-full animate-spin"></span>`;

        try {
          if (onDeleteChannel) {
            await onDeleteChannel(channelId);
          }
          const row = document.getElementById(`channel-row-${channelId}`);
          if (row) row.remove();
          const countEl = document.getElementById('edit-page-channels-count');
          if (countEl) {
            const currentCount = parseInt(countEl.textContent, 10) || 1;
            countEl.textContent = Math.max(0, currentCount - 1);
          }
        } catch (err) {
          console.error("Failed to delete channel:", err);
          btn.disabled = false;
          btn.innerHTML = `<i class="fa-solid fa-trash-can text-xs"></i> <span>Delete</span>`;
          if (errorBox) {
            errorBox.textContent = err.serverMessage || err.message || "Failed to delete channel";
            errorBox.classList.remove('hidden');
          }
        }
      });
    });

    // Form submission
    if (form) {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const nameInput = document.getElementById('edit-page-ws-name');
        const serviceSelect = document.getElementById('edit-page-ws-service-type');
        const currencyInput = document.getElementById('edit-page-ws-currency');

        const updatedData = {
          name: nameInput?.value?.trim() || workspace.name,
          serviceType: serviceSelect?.value || 'product_based',
          currencyCode: currencyInput?.value?.trim().toUpperCase() || 'USD'
        };

        if (saveBtn) saveBtn.disabled = true;
        if (spinner) spinner.classList.remove('hidden');
        if (errorBox) errorBox.classList.add('hidden');

        try {
          if (onSaveWorkspace) {
            await onSaveWorkspace(updatedData);
          }
        } catch (err) {
          console.error("Failed to save workspace:", err);
          if (errorBox) {
            errorBox.textContent = err.serverMessage || err.message || "Failed to update workspace";
            errorBox.classList.remove('hidden');
          }
        } finally {
          if (saveBtn) saveBtn.disabled = false;
          if (spinner) spinner.classList.add('hidden');
        }
      });
    }
  }

  showDeleteChannelModal({ workspace, channel, onConfirm }) {
    if (!this.modalContainer) {
      this.modalContainer = document.getElementById('modal-container');
    }
    if (!this.modalContainer) return;

    const chPlatform = channel.platform || channel.channel || 'webchat';
    const wsName = workspace?.name || `Workspace #${workspace?.id || ''}`;
    const pageId = channel.metaPageId || channel.id || 'N/A';

    this.modalContainer.innerHTML = `
      <div id="delete-channel-modal-backdrop" class="fixed inset-0 bg-black/75 backdrop-blur-md z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
        <div class="bg-[#1A1D24] border border-white/10 border-t border-t-white/20 w-full max-w-md rounded-3xl p-6 sm:p-8 relative overflow-hidden shadow-elevation-3 modal-scale-in">
          
          <!-- Ambient Glow Accent -->
          <div class="absolute -top-20 -right-20 w-44 h-44 bg-rose-500/10 rounded-full blur-3xl pointer-events-none"></div>

          <!-- Danger Header Icon -->
          <div class="w-12 h-12 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400 mb-4 shadow-inner text-xl">
            <i class="fa-solid fa-triangle-exclamation"></i>
          </div>

          <!-- Title & Prompt -->
          <h3 class="text-lg sm:text-xl font-heading font-bold text-white tracking-tight mb-2">
            Delete Channel?
          </h3>
          <p class="text-xs sm:text-sm text-syncora-slate mb-5 leading-relaxed font-sans">
            Are you sure you want to delete this channel? Active conversation webhooks will be disconnected.
          </p>

          <!-- Channel & Workspace Metadata Callout Card -->
          <div class="bg-[#222630] border border-white/10 rounded-2xl p-4 space-y-2.5 mb-6 text-xs">
            <div class="flex items-center justify-between pb-2 border-b border-white/10">
              <span class="text-syncora-slate font-medium font-sans">Channel</span>
              <span class="text-white font-semibold flex items-center gap-1.5 capitalize font-sans">
                ${this._getChannelIcon(chPlatform)}
                <span>${this._escape(chPlatform)}</span>
              </span>
            </div>
            <div class="flex items-center justify-between pb-2 border-b border-white/10">
              <span class="text-syncora-slate font-medium font-sans">Workspace</span>
              <span class="text-white font-semibold flex items-center gap-1.5 font-sans">
                <i class="fa-solid fa-briefcase text-xs text-syncora-slate"></i>
                <span class="truncate max-w-[200px]">${this._escape(wsName)}</span>
              </span>
            </div>
            <div class="flex items-center justify-between">
              <span class="text-syncora-slate font-medium font-sans">Meta Page ID</span>
              <span class="font-mono text-syncora-silver font-semibold flex items-center gap-1">
                <i class="fa-solid fa-hashtag text-[11px] text-syncora-slate"></i>
                <span>${this._escape(pageId)}</span>
              </span>
            </div>
          </div>

          <!-- Error Feedback Container -->
          <div id="modal-delete-channel-error" class="hidden mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-400 font-medium"></div>

          <!-- Actions: Cancel and Yes (Destructive action kept in red/rose per UX guidelines) -->
          <div class="flex items-center justify-end gap-3 pt-2">
            <button 
              type="button" 
              id="modal-cancel-delete-channel-btn" 
              class="w-full sm:w-auto px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-[#222630] hover:bg-[#2A2E3B] text-syncora-silver border border-white/10 transition cursor-pointer font-sans"
            >
              Cancel
            </button>
            <button 
              type="button" 
              id="modal-confirm-delete-channel-btn" 
              class="w-full sm:w-auto px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-rose-600 hover:bg-rose-500 text-white transition-all flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-rose-950/40 active:scale-[0.98]"
            >
              <i class="fa-solid fa-trash-can text-xs"></i>
              <span>Yes</span>
            </button>
          </div>

        </div>
      </div>
    `;

    const backdrop = document.getElementById('delete-channel-modal-backdrop');
    const cancelBtn = document.getElementById('modal-cancel-delete-channel-btn');
    const confirmBtn = document.getElementById('modal-confirm-delete-channel-btn');
    const errorBox = document.getElementById('modal-delete-channel-error');

    const closeModal = () => {
      if (this.modalContainer) this.modalContainer.innerHTML = '';
      document.removeEventListener('keydown', handleKey);
    };

    const handleKey = (e) => {
      if (e.key === 'Escape') closeModal();
    };

    document.addEventListener('keydown', handleKey);

    if (cancelBtn) cancelBtn.addEventListener('click', closeModal);

    if (backdrop) {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) closeModal();
      });
    }

    if (confirmBtn) {
      confirmBtn.addEventListener('click', async () => {
        confirmBtn.disabled = true;
        if (cancelBtn) cancelBtn.disabled = true;
        confirmBtn.innerHTML = `
          <svg class="animate-spin h-3.5 w-3.5 text-white" fill="none" viewBox="0 0 24 24">
            <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
            <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
          <span>Deleting...</span>
        `;
        if (errorBox) errorBox.classList.add('hidden');

        try {
          if (onConfirm) {
            await onConfirm(channel.id);
          }
          closeModal();
        } catch (err) {
          console.error("Modal delete channel error:", err);
          confirmBtn.disabled = false;
          if (cancelBtn) cancelBtn.disabled = false;
          confirmBtn.innerHTML = `<i class="fa-solid fa-trash-can text-xs"></i> <span>Yes</span>`;
          if (errorBox) {
            errorBox.textContent = err.serverMessage || err.message || "Failed to delete channel";
            errorBox.classList.remove('hidden');
          }
        }
      });
    }
  }

  renderChannelConfigView(workspace, channel, { onBackToWorkspaces, onBackToWorkspaceDetail, onToggleStatus, onSaveChannel, onDeleteChannel }) {
    if (!this.workspaceDetailContent) return;

    const chPlatform = channel.platform || channel.channel || 'webchat';
    let isChActive = Boolean(channel.isActive);

    // 1. Dynamic Breadcrumbs In Top Header: Workspaces / [Workspace Name] / [Channel Name] Settings
    this.renderHeaderBreadcrumbs([
      { label: 'Workspaces', target: 'workspaces', action: 'workspaces', icon: '<i class="fa-solid fa-layer-group text-xs text-zinc-400"></i>' },
      { label: workspace.name || `Workspace #${workspace.id}`, target: 'workspace-detail', action: 'workspace-detail', workspaceId: workspace.id },
      { label: `${this._escape(chPlatform)} Settings`, icon: `<i class="fa-brands fa-${this._escape(chPlatform)}"></i>` }
    ]);

    // 2. Channel Configuration Panel
    this.workspaceDetailContent.innerHTML = `
      <div class="space-y-8 animate-in fade-in duration-200">
        <div class="max-w-3xl">
          <div class="bento-card rounded-3xl overflow-hidden border border-zinc-800 shadow-2xl">
            
            <!-- Config Header & Master Toggle (Triggers PATCH /channels/:id/status) -->
            <div class="p-6 sm:p-8 border-b border-zinc-800 bg-[#222630] flex items-center justify-between gap-4">
              <div class="flex items-center gap-4">
                <div id="edit-channel-icon-wrapper" class="w-12 h-12 bg-zinc-800 rounded-xl flex items-center justify-center border border-zinc-700 text-white font-bold text-lg shadow-inner shrink-0">
                  ${this._getChannelIcon(chPlatform)}
                </div>
                <div>
                  <h2 class="text-xl font-bold text-white tracking-tight flex items-center gap-2">
                    <span id="edit-channel-title" class="capitalize">${this._escape(chPlatform)}</span>
                    <span>Configuration</span>
                    <span class="text-xs px-2.5 py-0.5 rounded-full border border-zinc-700 bg-zinc-800 text-zinc-400 font-mono">
                      ID #${channel.id}
                    </span>
                  </h2>
                  <p class="text-xs text-zinc-400 mt-0.5">Manage API credentials and webhook routing for this integration.</p>
                </div>
              </div>

              <!-- THE MASTER TOGGLE (Triggers PATCH /channels/:id/status) -->
              <div class="flex flex-col items-end gap-2 shrink-0">
                <label class="relative inline-flex items-center cursor-pointer">
                  <input 
                    type="checkbox" 
                    id="channel-master-toggle" 
                    data-channel-id="${channel.id}" 
                    data-active="${isChActive ? 'true' : 'false'}" 
                    class="sr-only peer" 
                    ${isChActive ? 'checked' : ''}
                  >
                  <div class="w-11 h-6 bg-zinc-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500"></div>
                </label>
                <span id="channel-master-status-label" class="text-[10px] font-semibold ${isChActive ? 'text-emerald-400' : 'text-zinc-500'} tracking-wide uppercase">
                  ${isChActive ? 'Agent Active' : 'Agent Offline'}
                </span>
              </div>
            </div>

            <!-- Form Body -->
            <form id="edit-channel-page-form" class="p-6 sm:p-8 space-y-6">
              
              <!-- Platform Dropdown -->
              <div>
                <label for="edit-channel-platform" class="block text-xs font-semibold text-zinc-300 uppercase tracking-wider mb-2">
                  Platform
                </label>
                <div class="relative">
                  <select 
                    id="edit-channel-platform" 
                    class="w-full appearance-none bg-[#222630] border border-zinc-700 focus:border-zinc-400 focus:ring-1 focus:ring-zinc-400 rounded-xl px-4 py-2.5 text-sm text-white font-medium transition pr-10 cursor-pointer capitalize"
                  >
                    <option value="facebook" ${chPlatform === 'facebook' ? 'selected' : ''}>Facebook</option>
                    <option value="instagram" ${chPlatform === 'instagram' ? 'selected' : ''}>Instagram</option>
                    <option value="whatsapp" ${chPlatform === 'whatsapp' ? 'selected' : ''}>WhatsApp</option>
                    <option value="telegram" ${chPlatform === 'telegram' ? 'selected' : ''}>Telegram</option>
                    <option value="webchat" ${chPlatform === 'webchat' ? 'selected' : ''}>Webchat</option>
                  </select>
                  <div class="pointer-events-none absolute inset-y-0 right-0 flex items-center px-4 text-zinc-400">
                    <i class="fa-solid fa-chevron-down text-xs"></i>
                  </div>
                </div>
              </div>

              <!-- Meta Page ID -->
              <div>
                <label for="edit-channel-meta-page-id" class="block text-xs font-semibold text-zinc-300 uppercase tracking-wider mb-2">
                  Meta Page ID
                </label>
                <input 
                  type="text" 
                  id="edit-channel-meta-page-id" 
                  value="${this._escape(channel.metaPageId || '')}" 
                  placeholder="e.g. 10123456789"
                  class="w-full bg-[#222630] border border-zinc-700 focus:border-zinc-400 focus:ring-1 focus:ring-zinc-400 rounded-xl px-4 py-2.5 text-sm text-white font-mono transition"
                />
                <p class="text-[10px] text-zinc-500 mt-1.5">The numeric ID of your connected Facebook/Instagram page.</p>
              </div>

              <!-- Page Access Token -->
              <div>
                <label for="edit-channel-page-access-token" class="block text-xs font-semibold text-zinc-300 uppercase tracking-wider mb-2">
                  Page Access Token
                </label>
                <input 
                  type="text" 
                  id="edit-channel-page-access-token" 
                  value="${this._escape(channel.pageAccessToken || '')}" 
                  placeholder="EAAGm0PX4ZC..."
                  class="w-full bg-[#222630] border border-zinc-700 focus:border-zinc-400 focus:ring-1 focus:ring-zinc-400 rounded-xl px-4 py-2.5 text-sm text-white font-mono transition"
                />
                <p class="text-[10px] text-zinc-500 mt-1.5">The long-lived access token required to send and receive messages.</p>
              </div>
              
              <!-- Error Notification Box -->
              <div id="edit-channel-page-error" class="hidden p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs font-medium"></div>

              <!-- Form Actions -->
              <div class="pt-4 border-t border-zinc-800 flex flex-col sm:flex-row items-center justify-between gap-4">
                <button 
                  type="button" 
                  id="back-to-channels-list-btn" 
                  class="w-full sm:w-auto px-4 py-2.5 rounded-xl text-xs font-semibold text-zinc-400 hover:text-white transition cursor-pointer flex items-center justify-center gap-2"
                >
                  <i class="fa-solid fa-arrow-left text-xs"></i>
                  <span>Back to Workspace</span>
                </button>
                <div class="flex items-center gap-3 w-full sm:w-auto justify-end">
                  <button 
                    type="button" 
                    id="delete-channel-config-btn" 
                    class="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 hover:text-rose-300 cursor-pointer flex items-center gap-2"
                    data-channel-id="${channel.id}"
                  >
                    <i class="fa-solid fa-trash-can text-xs"></i>
                    <span>Delete Channel</span>
                  </button>
                  <button 
                    type="submit" 
                    id="save-channel-page-btn" 
                    class="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition border border-zinc-700 bg-zinc-800 text-zinc-500 opacity-40 cursor-not-allowed"
                    disabled
                  >
                    <span id="save-channel-spinner" class="hidden w-3.5 h-3.5 border-2 border-black border-t-transparent rounded-full animate-spin"></span>
                    <span>Save Changes</span>
                  </button>
                </div>
              </div>

            </form>
          </div>
        </div>
      </div>
    `;

    // Attach Event Listeners
    const backBtn = document.getElementById('back-to-channels-list-btn');
    if (backBtn && onBackToWorkspaceDetail) {
      backBtn.addEventListener('click', () => onBackToWorkspaceDetail());
    }

    const deleteBtn = document.getElementById('delete-channel-config-btn');
    if (deleteBtn && onDeleteChannel) {
      deleteBtn.addEventListener('click', () => {
        this.showDeleteChannelModal({
          workspace,
          channel,
          onConfirm: async (channelId) => {
            await onDeleteChannel(channelId);
          }
        });
      });
    }

    const toggle = document.getElementById('channel-master-toggle');
    const label = document.getElementById('channel-master-status-label');
    if (toggle && onToggleStatus) {
      toggle.addEventListener('change', async (e) => {
        const isChecked = e.target.checked;
        const previousState = !isChecked;
        const channelId = toggle.dataset.channelId;

        // Optimistic UI update
        if (isChecked) {
          label.textContent = 'Agent Active';
          label.className = 'text-[10px] font-semibold text-emerald-400 tracking-wide uppercase';
        } else {
          label.textContent = 'Agent Offline';
          label.className = 'text-[10px] font-semibold text-zinc-500 tracking-wide uppercase';
        }
        toggle.disabled = true;

        try {
          await onToggleStatus(channelId, isChecked);
          isChActive = isChecked;
          toggle.dataset.active = isChecked ? 'true' : 'false';
        } catch (err) {
          console.error("Failed to toggle status:", err);
          // Revert UI on failure
          toggle.checked = previousState;
          if (previousState) {
            label.textContent = 'Agent Active';
            label.className = 'text-[10px] font-semibold text-emerald-400 tracking-wide uppercase';
          } else {
            label.textContent = 'Agent Offline';
            label.className = 'text-[10px] font-semibold text-zinc-500 tracking-wide uppercase';
          }
          alert(err.serverMessage || err.message || "Failed to update channel status.");
        } finally {
          toggle.disabled = false;
        }
      });
    }

    const form = document.getElementById('edit-channel-page-form');
    const saveBtn = document.getElementById('save-channel-page-btn');
    const spinner = document.getElementById('save-channel-spinner');
    const errorBox = document.getElementById('edit-channel-page-error');
    const platformSelect = document.getElementById('edit-channel-platform');
    const titleSpan = document.getElementById('edit-channel-title');
    const iconWrapper = document.getElementById('edit-channel-icon-wrapper');

    // Dynamic Icon & Title update on Platform selection change
    if (platformSelect) {
      platformSelect.addEventListener('change', (e) => {
        const val = e.target.value;
        if (titleSpan) titleSpan.textContent = val;
        if (iconWrapper) iconWrapper.innerHTML = this._getChannelIcon(val);
      });
    }

    // Live form validation to toggle Save button
    if (form && saveBtn) {
      const metaPageInput = document.getElementById('edit-channel-meta-page-id');
      const tokenInput = document.getElementById('edit-channel-page-access-token');

      const originalValues = {
        platform: chPlatform,
        metaPageId: channel.metaPageId || '',
        pageAccessToken: channel.pageAccessToken || ''
      };

      const checkChanges = () => {
        const currentPlatform = platformSelect?.value || 'webchat';
        const currentMeta = metaPageInput?.value?.trim() || '';
        const currentToken = tokenInput?.value?.trim() || '';

        const hasChanged = 
          currentPlatform !== originalValues.platform ||
          currentMeta !== originalValues.metaPageId ||
          currentToken !== originalValues.pageAccessToken;

        if (hasChanged) {
          saveBtn.disabled = false;
          saveBtn.className = "inline-flex items-center gap-2 bg-white hover:bg-zinc-200 text-black px-6 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition transform hover:scale-[1.02] shadow-sm cursor-pointer border border-white";
        } else {
          saveBtn.disabled = true;
          saveBtn.className = "inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition border border-zinc-700 bg-zinc-800 text-zinc-500 opacity-40 cursor-not-allowed";
        }
      };

      form.addEventListener('input', checkChanges);
      form.addEventListener('change', checkChanges);
    }

    // Form submission
    if (form) {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const metaPageInput = document.getElementById('edit-channel-meta-page-id');
        const tokenInput = document.getElementById('edit-channel-page-access-token');

        const updatedData = {
          platform: platformSelect?.value || 'webchat',
          metaPageId: metaPageInput?.value?.trim() || null,
          pageAccessToken: tokenInput?.value?.trim() || null
        };

        if (saveBtn) saveBtn.disabled = true;
        if (spinner) spinner.classList.remove('hidden');
        if (errorBox) errorBox.classList.add('hidden');

        try {
          if (onSaveChannel) {
            await onSaveChannel(channel.id, updatedData);
          }
        } catch (err) {
          console.error("Failed to save channel:", err);
          if (errorBox) {
            errorBox.textContent = err.serverMessage || err.message || "Failed to update channel configuration";
            errorBox.classList.remove('hidden');
          }
        } finally {
          if (saveBtn) saveBtn.disabled = false;
          if (spinner) spinner.classList.add('hidden');
        }
      });
    }
  }

  renderWorkspacesCardsError(errorMessage, onRetry = null) {
    if (this.workspacesCountBadge) {
      this.workspacesCountBadge.innerHTML = `
        <span class="w-2 h-2 rounded-full bg-rose-500 animate-pulse"></span>
        <span class="text-rose-400 font-semibold">Error</span>
      `;
    }

    if (!this.workspacesCardsContainer) return;

    this.workspacesCardsContainer.innerHTML = `
      <div class="bento-card rounded-3xl p-8 sm:p-12 relative overflow-hidden flex flex-col items-center text-center shadow-2xl border border-rose-500/20">
        <div class="absolute -top-24 -right-24 w-80 h-80 bg-rose-500/10 rounded-full blur-3xl pointer-events-none"></div>
        <div class="relative w-16 h-16 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400 mb-6 shadow-xl shadow-rose-950/40">
          <i class="fa-solid fa-briefcase text-2xl"></i>
          <span class="absolute -top-1 -right-1 flex h-3 w-3">
            <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
            <span class="relative inline-flex rounded-full h-3 w-3 bg-rose-500"></span>
          </span>
        </div>

        <h2 class="text-xl sm:text-2xl font-extrabold tracking-tight text-white mb-2">
          Unable to Load Workspaces
        </h2>
        <p class="text-xs sm:text-sm text-zinc-400 max-w-lg leading-relaxed mb-6">
          The backend server rejected the request to retrieve the workspaces directory.
        </p>

        <div class="w-full max-w-lg bg-[#222630] border border-zinc-800 rounded-2xl p-4 sm:p-5 text-left shadow-inner mb-8">
          <div class="flex items-center justify-between pb-2.5 mb-2.5 border-b border-zinc-800 text-[11px] font-mono text-zinc-500 uppercase tracking-wider">
            <div class="flex items-center gap-2">
              <span class="w-2 h-2 rounded-full bg-rose-500"></span>
              <span class="text-zinc-400 font-semibold">Server Response Payload</span>
            </div>
            <span class="text-zinc-600 font-mono">/workspaces/</span>
          </div>
          <div class="font-mono text-xs text-rose-300/90 leading-relaxed break-words bg-[#1A1D24] p-3.5 rounded-xl border border-zinc-800/80">
            <span class="text-zinc-600 select-none">&gt; </span>${this._escape(errorMessage || 'Server did not respond')}
          </div>
        </div>

        <div class="flex flex-wrap items-center justify-center gap-3">
          <button 
            type="button" 
            id="retry-workspaces-btn"
            class="inline-flex items-center gap-2 bg-white hover:bg-zinc-200 text-black px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition transform hover:scale-[1.02] shadow-lg cursor-pointer"
          >
            <i class="fa-solid fa-rotate-right text-xs"></i>
            <span>Try Again</span>
          </button>
        </div>
      </div>
    `;

    const retryBtn = document.getElementById('retry-workspaces-btn');
    if (retryBtn && onRetry) {
      retryBtn.addEventListener('click', () => onRetry());
    }
  }

  /**
   * Luxury Toast Notification System
   */
  showToast({ type = 'info', message = '' } = {}) {
    let toastContainer = document.getElementById('toast-container');
    if (!toastContainer) {
      toastContainer = document.createElement('div');
      toastContainer.id = 'toast-container';
      toastContainer.className = 'fixed bottom-6 right-6 z-50 flex flex-col gap-2.5 pointer-events-none';
      document.body.appendChild(toastContainer);
    }

    const toast = document.createElement('div');
    const isSuccess = type === 'success';
    const isError = type === 'error';

    const icon = isSuccess 
      ? '<i class="fa-solid fa-circle-check text-emerald-400 text-sm"></i>' 
      : (isError 
        ? '<i class="fa-solid fa-triangle-exclamation text-rose-400 text-sm"></i>' 
        : '<i class="fa-solid fa-circle-info text-sky-400 text-sm"></i>');

    const borderStyle = isSuccess 
      ? 'border-emerald-500/30 shadow-emerald-500/10' 
      : (isError ? 'border-rose-500/30 shadow-rose-500/10' : 'border-zinc-700/80');

    toast.className = `flex items-center gap-3 px-4 py-3 rounded-2xl bg-[#1A1D24]/95 backdrop-blur-xl border ${borderStyle} text-white shadow-2xl text-xs font-medium pointer-events-auto transition-all duration-300 transform translate-y-3 opacity-0 max-w-sm`;
    toast.innerHTML = `
      ${icon}
      <span class="flex-1 leading-snug">${this._escape(message)}</span>
      <button type="button" class="text-zinc-500 hover:text-zinc-300 text-xs ml-1 cursor-pointer">
        <i class="fa-solid fa-xmark"></i>
      </button>
    `;

    const closeBtn = toast.querySelector('button');
    if (closeBtn) {
      closeBtn.onclick = () => {
        toast.classList.add('opacity-0', 'translate-y-2');
        setTimeout(() => toast.remove(), 300);
      };
    }

    toastContainer.appendChild(toast);
    requestAnimationFrame(() => {
      toast.classList.remove('opacity-0', 'translate-y-3');
    });

    setTimeout(() => {
      if (toast.parentElement) {
        toast.classList.add('opacity-0', 'translate-y-2');
        setTimeout(() => toast.remove(), 300);
      }
    }, 3500);
  }

  _bindProductsViewToggle() {
    const tableBtn = document.getElementById('products-view-table-btn');
    const gridBtn = document.getElementById('products-view-grid-btn');
    if (!tableBtn || !gridBtn) return;

    tableBtn.onclick = () => {
      if (this.productsViewMode === 'table') return;
      this.productsViewMode = 'table';
      this._updateProductsViewToggleButtons();
      if (this.cachedProducts && this.cachedProductsHandlers) {
        this.renderProductsCatalog(this.cachedProducts, this.cachedProductsHandlers);
      }
    };

    gridBtn.onclick = () => {
      if (this.productsViewMode === 'grid') return;
      this.productsViewMode = 'grid';
      this._updateProductsViewToggleButtons();
      if (this.cachedProducts && this.cachedProductsHandlers) {
        this.renderProductsCatalog(this.cachedProducts, this.cachedProductsHandlers);
      }
    };
  }

  _updateProductsViewToggleButtons() {
    const tableBtn = document.getElementById('products-view-table-btn');
    const gridBtn = document.getElementById('products-view-grid-btn');
    if (!tableBtn || !gridBtn) return;

    if (this.productsViewMode === 'table') {
      tableBtn.className = "px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition text-white bg-zinc-800 border border-zinc-700/80 shadow-sm cursor-pointer";
      gridBtn.className = "px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition text-zinc-400 hover:text-white cursor-pointer";
    } else {
      gridBtn.className = "px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition text-white bg-zinc-800 border border-zinc-700/80 shadow-sm cursor-pointer";
      tableBtn.className = "px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition text-zinc-400 hover:text-white cursor-pointer";
    }
  }

  renderProductsWorkspaceOptions(workspaces, selectedWorkspaceId) {
    if (!this.productsWorkspaceSelect) return;
    if (!workspaces || workspaces.length === 0) {
      this.productsWorkspaceSelect.innerHTML = `<option value="" disabled selected>No workspaces found</option>`;
      return;
    }
    this.productsWorkspaceSelect.innerHTML = workspaces.map(w => {
      const isSelected = String(w.id) === String(selectedWorkspaceId);
      return `<option value="${w.id}" class="bg-[#1A1D24] text-white" ${isSelected ? 'selected' : ''}>${this._escape(w.name || `Workspace #${w.id}`)}</option>`;
    }).join('');
  }

  bindProductsWorkspaceChange(handler) {
    if (this.productsWorkspaceSelect) {
      this.productsWorkspaceSelect.onchange = (e) => {
        handler(e.target.value);
      };
    }
  }

  renderProductsLoading() {
    if (!this.productsGridContainer) return;
    this.productsGridContainer.innerHTML = `
      <div class="bento-card rounded-3xl p-16 flex flex-col items-center justify-center gap-4 text-center">
        <svg class="animate-spin h-8 w-8 text-white" fill="none" viewBox="0 0 24 24">
          <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
          <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
        </svg>
        <div class="text-sm font-semibold text-zinc-300">Loading products catalog...</div>
        <div class="text-xs text-zinc-500">Querying workspace inventory and variants</div>
      </div>
    `;
  }

  renderProductsError(errorMessage, onRetry = null) {
    if (!this.productsGridContainer) return;
    this.productsGridContainer.innerHTML = `
      <div class="bento-card rounded-3xl p-10 flex flex-col items-center justify-center text-center border border-rose-500/20">
        <div class="w-14 h-14 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400 mb-4 shadow-xl">
          <i class="fa-solid fa-triangle-exclamation text-2xl"></i>
        </div>
        <h3 class="text-lg font-bold text-white mb-1">Failed to Load Products</h3>
        <p class="text-xs text-zinc-400 max-w-md mb-6">${this._escape(errorMessage || 'Server error occurred while fetching products.')}</p>
        ${onRetry ? `
          <button type="button" id="retry-fetch-products-btn" class="bg-white hover:bg-zinc-200 text-black px-5 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer">
            <i class="fa-solid fa-rotate-right mr-1.5"></i> Try Again
          </button>
        ` : ''}
      </div>
    `;
    if (onRetry) {
      const retryBtn = document.getElementById('retry-fetch-products-btn');
      if (retryBtn) retryBtn.onclick = () => onRetry();
    }
  }

  renderProductsEmpty(onAddClick = null) {
    if (!this.productsGridContainer) return;
    this.productsGridContainer.innerHTML = `
      <div class="bento-card rounded-3xl p-16 text-center flex flex-col items-center justify-center gap-4 text-zinc-400">
        <div class="w-16 h-16 rounded-2xl bg-zinc-800/80 border border-zinc-700/60 flex items-center justify-center text-zinc-400 text-3xl shadow-lg">
          <i class="fa-solid fa-box-open"></i>
        </div>
        <div class="text-base font-bold text-white">No products found</div>
        <p class="text-xs text-zinc-500 max-w-sm">This workspace does not have any product catalog items registered yet.</p>
        <button type="button" id="btn-empty-add-product" class="mt-2 inline-flex items-center gap-2 bg-white hover:bg-zinc-200 text-black px-5 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer shadow-md">
          <i class="fa-solid fa-plus text-xs"></i>
          <span>Add First Product</span>
        </button>
      </div>
    `;

    const emptyBtn = document.getElementById('btn-empty-add-product');
    if (emptyBtn) {
      emptyBtn.onclick = () => {
        if (onAddClick) onAddClick();
        else if (this.onAddProductClick) this.onAddProductClick();
      };
    }
  }

  bindAddProductButton(handler) {
    this.onAddProductClick = handler;
    const addBtn = document.getElementById('btn-add-product');
    if (addBtn) {
      addBtn.onclick = () => {
        if (this.onAddProductClick) this.onAddProductClick();
      };
    }
  }

  /**
   * Renders interactive attribute chips with inline edit and delete actions, plus + Add button
   */
  renderProductAttributesChips(productId, rawAttributes, { showLabels = true } = {}) {
    const list = Array.isArray(rawAttributes) 
      ? rawAttributes 
      : (rawAttributes && typeof rawAttributes === 'object' ? Object.keys(rawAttributes) : []);

    const chipsHtml = list.map(attr => `
      <div class="product-attr-chip group/chip relative inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#18181b] hover:bg-[#202024] border border-zinc-700/70 text-zinc-200 text-xs font-medium transition shadow-sm" data-product-id="${productId}" data-attribute="${this._escape(attr)}">
        <span class="attr-label select-none cursor-pointer hover:text-white" title="Click to edit attribute">${this._escape(attr)}</span>
        
        <button type="button" class="btn-edit-attr text-zinc-500 hover:text-zinc-200 opacity-60 group-hover/chip:opacity-100 transition p-0.5 cursor-pointer text-[10px]" title="Edit attribute">
          <i class="fa-solid fa-pen text-[9px]"></i>
        </button>

        <button type="button" class="btn-delete-attr text-zinc-500 hover:text-rose-400 opacity-60 group-hover/chip:opacity-100 transition p-0.5 cursor-pointer text-[11px]" title="Remove attribute">
          <i class="fa-solid fa-xmark"></i>
        </button>

        <!-- Inline Edit Box -->
        <div class="attr-edit-box hidden absolute inset-0 bg-[#18181b] rounded-lg border border-zinc-500 flex items-center px-1.5 z-10 shadow-lg">
          <input type="text" class="attr-edit-input w-24 bg-transparent text-xs text-white focus:outline-none font-medium" value="${this._escape(attr)}" />
          <button type="button" class="btn-confirm-edit text-emerald-400 hover:text-emerald-300 p-1 text-[10px] cursor-pointer" title="Save"><i class="fa-solid fa-check"></i></button>
          <button type="button" class="btn-cancel-edit text-zinc-400 hover:text-zinc-200 p-1 text-[10px] cursor-pointer" title="Cancel"><i class="fa-solid fa-xmark"></i></button>
        </div>
      </div>
    `).join('');

    const addBtnHtml = `
      <div class="inline-flex items-center attr-add-wrapper" data-product-id="${productId}">
        <button type="button" class="btn-open-add-attr border border-dashed border-zinc-700/90 hover:border-zinc-500 hover:bg-zinc-800/40 text-zinc-400 hover:text-zinc-200 px-2.5 py-1 rounded-lg text-xs font-medium inline-flex items-center gap-1 transition cursor-pointer">
          <i class="fa-solid fa-plus text-[9px]"></i>
          <span>Add</span>
        </button>
        <div class="attr-add-box hidden items-center gap-1 bg-[#18181b] border border-zinc-600 rounded-lg px-2 py-0.5 shadow-lg">
          <input type="text" placeholder="e.g. Material" class="attr-add-input w-24 bg-transparent text-xs text-white focus:outline-none placeholder-zinc-500 font-medium" />
          <button type="button" class="btn-confirm-add text-emerald-400 hover:text-emerald-300 p-1 text-[10px] cursor-pointer" title="Add attribute"><i class="fa-solid fa-check"></i></button>
          <button type="button" class="btn-cancel-add text-zinc-400 hover:text-zinc-200 p-1 text-[10px] cursor-pointer" title="Cancel"><i class="fa-solid fa-xmark"></i></button>
        </div>
      </div>
    `;

    return `<div class="flex items-center gap-1.5 flex-wrap attributes-list-container" data-product-id="${productId}">${chipsHtml}${addBtnHtml}</div>`;
  }

  /**
   * Binds interaction events to all attribute chips and add triggers
   */
  bindProductAttributesEvents(container, { onAddAttribute, onEditAttribute, onDeleteAttribute } = {}) {
    if (!container) return;

    // 1. Open Add Box
    container.querySelectorAll('.btn-open-add-attr').forEach(btn => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const wrapper = btn.closest('.attr-add-wrapper');
        const addBox = wrapper?.querySelector('.attr-add-box');
        const input = wrapper?.querySelector('.attr-add-input');
        if (addBox && input) {
          btn.classList.add('hidden');
          addBox.classList.remove('hidden');
          addBox.classList.add('flex');
          input.value = '';
          input.focus();
        }
      };
    });

    // Cancel Add Box
    container.querySelectorAll('.btn-cancel-add').forEach(btn => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const wrapper = btn.closest('.attr-add-wrapper');
        const openBtn = wrapper?.querySelector('.btn-open-add-attr');
        const addBox = wrapper?.querySelector('.attr-add-box');
        if (openBtn && addBox) {
          addBox.classList.add('hidden');
          addBox.classList.remove('flex');
          openBtn.classList.remove('hidden');
        }
      };
    });

    // Confirm Add
    const handleConfirmAdd = async (wrapper) => {
      const pid = Number(wrapper.dataset.productId);
      const input = wrapper.querySelector('.attr-add-input');
      const val = input?.value.trim();
      if (!val) return;

      const confirmBtn = wrapper.querySelector('.btn-confirm-add');
      if (confirmBtn) {
        confirmBtn.innerHTML = `<svg class="animate-spin h-3 w-3 inline text-emerald-400" fill="none" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>`;
      }
      if (input) input.disabled = true;

      try {
        if (onAddAttribute) {
          await onAddAttribute(pid, val);
        }
      } catch (err) {
        if (confirmBtn) confirmBtn.innerHTML = `<i class="fa-solid fa-check"></i>`;
        if (input) input.disabled = false;
        this.showToast({ type: 'error', message: err.serverMessage || err.message || 'Failed to add attribute' });
      }
    };

    container.querySelectorAll('.btn-confirm-add').forEach(btn => {
      btn.onclick = (e) => {
        e.stopPropagation();
        handleConfirmAdd(btn.closest('.attr-add-wrapper'));
      };
    });

    container.querySelectorAll('.attr-add-input').forEach(input => {
      input.onkeydown = (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          e.stopPropagation();
          handleConfirmAdd(input.closest('.attr-add-wrapper'));
        } else if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          const wrapper = input.closest('.attr-add-wrapper');
          wrapper?.querySelector('.btn-cancel-add')?.click();
        }
      };
    });

    // 2. Open Edit Box
    container.querySelectorAll('.btn-edit-attr, .attr-label').forEach(el => {
      el.onclick = (e) => {
        e.stopPropagation();
        const chip = el.closest('.product-attr-chip');
        const editBox = chip?.querySelector('.attr-edit-box');
        const input = chip?.querySelector('.attr-edit-input');
        if (editBox && input) {
          editBox.classList.remove('hidden');
          input.focus();
          input.select();
        }
      };
    });

    // Cancel Edit Box
    container.querySelectorAll('.btn-cancel-edit').forEach(btn => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const chip = btn.closest('.product-attr-chip');
        chip?.querySelector('.attr-edit-box')?.classList.add('hidden');
      };
    });

    // Confirm Edit
    const handleConfirmEdit = async (chip) => {
      const pid = Number(chip.dataset.productId);
      const oldAttr = chip.dataset.attribute;
      const input = chip.querySelector('.attr-edit-input');
      const newAttr = input?.value.trim();

      if (!newAttr || newAttr === oldAttr) {
        chip.querySelector('.attr-edit-box')?.classList.add('hidden');
        return;
      }

      const confirmBtn = chip.querySelector('.btn-confirm-edit');
      if (confirmBtn) {
        confirmBtn.innerHTML = `<svg class="animate-spin h-3 w-3 inline text-emerald-400" fill="none" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>`;
      }
      if (input) input.disabled = true;

      try {
        if (onEditAttribute) {
          await onEditAttribute(pid, oldAttr, newAttr);
        }
      } catch (err) {
        if (confirmBtn) confirmBtn.innerHTML = `<i class="fa-solid fa-check"></i>`;
        if (input) input.disabled = false;
        this.showToast({ type: 'error', message: err.serverMessage || err.message || 'Failed to edit attribute' });
      }
    };

    container.querySelectorAll('.btn-confirm-edit').forEach(btn => {
      btn.onclick = (e) => {
        e.stopPropagation();
        handleConfirmEdit(btn.closest('.product-attr-chip'));
      };
    });

    container.querySelectorAll('.attr-edit-input').forEach(input => {
      input.onkeydown = (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          e.stopPropagation();
          handleConfirmEdit(input.closest('.product-attr-chip'));
        } else if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          const chip = input.closest('.product-attr-chip');
          chip?.querySelector('.btn-cancel-edit')?.click();
        }
      };
    });

    // 3. Delete Attribute
    container.querySelectorAll('.btn-delete-attr').forEach(btn => {
      btn.onclick = async (e) => {
        e.stopPropagation();
        const chip = btn.closest('.product-attr-chip');
        const pid = Number(chip.dataset.productId);
        const attr = chip.dataset.attribute;

        btn.disabled = true;
        btn.innerHTML = `<svg class="animate-spin h-3 w-3 inline text-rose-400" fill="none" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>`;

        try {
          if (onDeleteAttribute) {
            await onDeleteAttribute(pid, attr);
          }
        } catch (err) {
          btn.disabled = false;
          btn.innerHTML = `<i class="fa-solid fa-xmark"></i>`;
          this.showToast({ type: 'error', message: err.serverMessage || err.message || 'Failed to delete attribute' });
        }
      };
    });
  }

  /**
   * Enterprise Table View for Products with Interactive Attributes
   */
  renderProductsTable(products, handlers = {}) {
    if (!this.productsGridContainer) return;
    const { onProductClick } = handlers;

    if (!products || products.length === 0) {
      this.renderProductsEmpty(handlers.onAddProduct);
      return;
    }

    const rowsHtml = products.map(p => {
      const priceFormatted = `$${Number(p.price || 0).toFixed(2)}`;
      const variantsCount = Array.isArray(p.productVariants) ? p.productVariants.length : 0;
      const attributesChips = this.renderProductAttributesChips(p.id, p.attributes);

      let imageHtml;
      if (p.imageUrl) {
        imageHtml = `<img src="${this._escape(p.imageUrl)}" alt="${this._escape(p.name)}" class="w-full h-full object-cover" onerror="this.onerror=null;this.parentElement.innerHTML='<i class=\\'fa-solid fa-box text-zinc-600 text-sm\\'></i>';" />`;
      } else {
        imageHtml = `<i class="fa-solid fa-box text-zinc-600 text-sm"></i>`;
      }

      return `
        <tr class="hover:bg-zinc-800/30 transition group/row" data-product-id="${p.id}">
          <!-- Product Name & Thumbnail -->
          <td class="py-3.5 px-5">
            <div class="flex items-center gap-3.5">
              <div class="w-11 h-11 rounded-xl overflow-hidden bg-zinc-900 border border-zinc-800 shrink-0 flex items-center justify-center">
                ${imageHtml}
              </div>
              <div class="min-w-0">
                <div class="text-xs sm:text-sm font-bold text-white hover:text-zinc-200 transition cursor-pointer truncate max-w-[180px] sm:max-w-[220px] btn-product-title" title="${this._escape(p.name)}">
                  ${this._escape(p.name)}
                </div>
                <div class="text-[11px] text-zinc-500 truncate max-w-[180px] sm:max-w-[220px] mt-0.5">
                  ${this._escape(p.description || 'No description')}
                </div>
                <span class="text-[10px] font-mono text-zinc-500">ID #${p.id}</span>
              </div>
            </div>
          </td>

          <!-- Price -->
          <td class="py-3.5 px-4 font-mono font-extrabold text-xs sm:text-sm text-white whitespace-nowrap">
            ${priceFormatted}
          </td>

          <!-- Status -->
          <td class="py-3.5 px-4 whitespace-nowrap">
            <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold ${p.isActive !== false ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shadow-sm' : 'bg-zinc-800 text-zinc-400 border border-zinc-700'}">
              ${p.isActive !== false ? 'Active' : 'Draft'}
            </span>
          </td>

          <!-- Variants -->
          <td class="py-3.5 px-4 whitespace-nowrap">
            <span class="text-[11px] font-semibold text-zinc-400 bg-zinc-800/80 px-2.5 py-1 rounded-lg border border-zinc-700/60 inline-flex items-center gap-1.5">
              <i class="fa-solid fa-layer-group text-[10px] text-zinc-500"></i>
              <span>${variantsCount}</span>
            </span>
          </td>

          <!-- Attributes (Interactive!) -->
          <td class="py-3.5 px-5">
            ${attributesChips}
          </td>

          <!-- Actions -->
          <td class="py-3.5 px-5 text-right whitespace-nowrap">
            <button type="button" class="btn-product-details border border-zinc-700 bg-zinc-900/90 hover:bg-zinc-800 hover:text-white text-zinc-300 px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer shadow-sm inline-flex items-center gap-1.5" data-product-id="${p.id}">
              <span>Details</span>
              <i class="fa-solid fa-arrow-right text-[10px]"></i>
            </button>
          </td>
        </tr>
      `;
    }).join('');

    this.productsGridContainer.innerHTML = `
      <div class="bento-card rounded-3xl overflow-hidden border border-zinc-800/80 shadow-2xl bg-[#1A1D24]">
        <!-- Table Toolbar -->
        <div class="p-5 border-b border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#222630]/40">
          <div class="flex items-center gap-2">
            <span class="text-xs font-bold uppercase tracking-wider text-zinc-400">Inventory Catalog</span>
            <span class="text-[11px] font-mono text-zinc-400 bg-zinc-900 border border-zinc-800 px-2.5 py-0.5 rounded-full">${products.length} Products</span>
          </div>
          <div class="text-[11px] text-zinc-500 flex items-center gap-1.5">
            <i class="fa-solid fa-wand-magic-sparkles text-amber-400 text-xs"></i>
            <span>Interactive attributes: Click to edit, hover <i class="fa-solid fa-xmark text-[10px] text-zinc-400"></i> to delete, or click <span class="text-zinc-300 font-semibold">+ Add</span>.</span>
          </div>
        </div>

        <!-- Table Body -->
        <div class="overflow-x-auto no-scrollbar">
          <table class="w-full text-left border-collapse">
            <thead>
              <tr class="border-b border-zinc-800 text-[10px] font-bold uppercase text-zinc-500 tracking-wider bg-[#222630]/80">
                <th class="py-3.5 px-5">Product</th>
                <th class="py-3.5 px-4">Price</th>
                <th class="py-3.5 px-4">Status</th>
                <th class="py-3.5 px-4">Variants</th>
                <th class="py-3.5 px-5 min-w-[300px]">Attributes</th>
                <th class="py-3.5 px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-zinc-800/60">
              ${rowsHtml}
            </tbody>
          </table>
        </div>
      </div>
    `;

    // Bind Attributes Events
    this.bindProductAttributesEvents(this.productsGridContainer, handlers);

    // Bind Details click
    this.productsGridContainer.querySelectorAll('.btn-product-details, .btn-product-title').forEach(btn => {
      btn.onclick = () => {
        const pid = Number(btn.closest('[data-product-id]').dataset.productId);
        const product = products.find(p => p.id === pid);
        if (product && onProductClick) onProductClick(product);
      };
    });
  }

  /**
   * Grid Cards View for Products with Interactive Attributes
   */
  renderProductsGrid(products, handlers = {}) {
    if (!this.productsGridContainer) return;
    const onProductClick = typeof handlers === 'function' ? handlers : handlers.onProductClick;

    if (!products || products.length === 0) {
      this.renderProductsEmpty(handlers.onAddProduct);
      return;
    }

    const cardsHtml = products.map(p => {
      const priceFormatted = `$${Number(p.price || 0).toFixed(2)}`;
      const variantsCount = Array.isArray(p.productVariants) ? p.productVariants.length : 0;
      const attributesChips = this.renderProductAttributesChips(p.id, p.attributes);

      let imageHtml;
      if (p.imageUrl) {
        imageHtml = `
          <img 
            src="${this._escape(p.imageUrl)}" 
            alt="${this._escape(p.name)}" 
            class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" 
            loading="lazy"
            onerror="this.onerror=null;this.parentElement.innerHTML='<div class=\\'w-full h-full flex flex-col items-center justify-center text-zinc-600 gap-1 bg-zinc-900/80\\'><i class=\\'fa-solid fa-box text-3xl text-zinc-700\\'></i><span class=\\'text-[10px] text-zinc-500\\'>No image</span></div>';"
          />
        `;
      } else {
        imageHtml = `
          <div class="w-full h-full flex flex-col items-center justify-center text-zinc-600 gap-1 bg-zinc-900/60">
            <i class="fa-solid fa-box text-3xl text-zinc-700"></i>
            <span class="text-[10px] text-zinc-500 font-medium">No Image</span>
          </div>
        `;
      }

      return `
        <div 
          class="product-box bento-card rounded-2xl p-4 hover:border-zinc-500/60 transition duration-300 transform hover:-translate-y-1 hover:shadow-2xl flex flex-col justify-between group relative"
          data-product-id="${p.id}"
        >
          <div>
            <!-- Product Image Box -->
            <div class="relative w-full h-44 rounded-xl overflow-hidden bg-zinc-900 border border-zinc-800/80 mb-3 flex items-center justify-center cursor-pointer btn-open-modal-trigger">
              ${imageHtml}
              <span class="absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold shadow-sm ${p.isActive !== false ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 backdrop-blur-md' : 'bg-zinc-800/90 text-zinc-400 border border-zinc-700'}">
                ${p.isActive !== false ? 'Active' : 'Draft'}
              </span>
            </div>

            <!-- Product Name -->
            <h3 class="text-sm font-bold text-white group-hover:text-zinc-200 transition truncate cursor-pointer btn-open-modal-trigger" title="${this._escape(p.name)}">
              ${this._escape(p.name)}
            </h3>

            <!-- Description snippet -->
            <p class="text-xs text-zinc-400 line-clamp-2 mt-1 leading-relaxed">
              ${this._escape(p.description || 'No description provided')}
            </p>

            <!-- Variants info badge -->
            <div class="mt-2.5 flex items-center gap-1.5">
              <span class="text-[10px] font-semibold text-zinc-400 bg-zinc-800/80 px-2 py-0.5 rounded-md border border-zinc-700/60">
                ${variantsCount} ${variantsCount === 1 ? 'Variant' : 'Variants'}
              </span>
            </div>

            <!-- Interactive Attributes Area -->
            <div class="mt-3 pt-2.5 border-t border-zinc-800/80">
              <span class="text-[10px] uppercase font-bold text-zinc-500 block mb-1.5">Attributes:</span>
              ${attributesChips}
            </div>
          </div>

          <!-- Price & Action CTA -->
          <div class="mt-4 pt-3 border-t border-zinc-800/80 flex items-center justify-between">
            <div>
              <span class="text-[10px] uppercase font-bold text-zinc-500">Price</span>
              <div class="text-base font-extrabold text-white leading-tight">
                ${priceFormatted}
              </div>
            </div>
            <button type="button" class="btn-card-details inline-flex items-center gap-1 text-[11px] font-semibold text-zinc-400 hover:text-white transition cursor-pointer">
              <span>Details</span>
              <i class="fa-solid fa-arrow-right text-[10px]"></i>
            </button>
          </div>
        </div>
      `;
    }).join('');

    this.productsGridContainer.innerHTML = `
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        ${cardsHtml}
      </div>
    `;

    // Bind Attributes Events
    this.bindProductAttributesEvents(this.productsGridContainer, handlers);

    // Bind click events on cards for details
    this.productsGridContainer.querySelectorAll('.btn-open-modal-trigger, .btn-card-details').forEach(el => {
      el.onclick = (e) => {
        const card = el.closest('.product-box');
        const pid = Number(card.dataset.productId);
        const product = products.find(p => p.id === pid);
        if (product && onProductClick) {
          onProductClick(product);
        }
      };
    });
  }

  /**
   * Universal Catalog Renderer routing to active view mode (Table or Grid)
   */
  renderProductsCatalog(products, handlers = {}, animate = false) {
    this.cachedProducts = products;
    this.cachedProductsHandlers = handlers;

    if (!products || products.length === 0) {
      this.renderProductsEmpty(handlers.onAddProduct);
      return;
    }

    if (this.productsViewMode === 'grid') {
      this.renderProductsGrid(products, handlers);
    } else {
      this.renderProductsTable(products, handlers);
    }

    if (animate && this.productsGridContainer) {
      this.flashUpdate(this.productsGridContainer);
    }
  }

  /**
   * Product Details & Attributes Management Modal
   */
  openProductDetailsModal(product, handlers = {}) {
    const { onEdit, onSave, onDelete, onAddAttribute, onEditAttribute, onDeleteAttribute } = handlers;

    if (!this.modalContainer) {
      this.modalContainer = document.getElementById('modal-container');
    }
    if (!this.modalContainer) return;

    const variants = Array.isArray(product.productVariants) ? product.productVariants : [];

    let imageHtml;
    if (product.imageUrl) {
      imageHtml = `
        <img 
          src="${this._escape(product.imageUrl)}" 
          alt="${this._escape(product.name)}" 
          class="w-full h-56 sm:h-64 object-cover rounded-2xl bg-zinc-900 border border-zinc-800" 
          onerror="this.onerror=null;this.parentElement.innerHTML='<div class=\\'w-full h-56 sm:h-64 rounded-2xl bg-zinc-900 border border-zinc-800 flex flex-col items-center justify-center text-zinc-600 gap-2\\'><i class=\\'fa-solid fa-box text-4xl\\'></i><span class=\\'text-xs\\'>No image</span></div>';"
        />
      `;
    } else {
      imageHtml = `
        <div class="w-full h-56 sm:h-64 rounded-2xl bg-zinc-900 border border-zinc-800 flex flex-col items-center justify-center text-zinc-600 gap-2">
          <i class="fa-solid fa-box text-4xl text-zinc-700"></i>
          <span class="text-xs text-zinc-500 font-medium">No Image Available</span>
        </div>
      `;
    }

    const variantsRows = variants.map(v => {
      let attrDisplay = '—';
      if (v.attributes && typeof v.attributes === 'object') {
        attrDisplay = Object.entries(v.attributes).map(([k, val]) => `<span class="text-white font-medium">${this._escape(k)}:</span> ${this._escape(val)}`).join(' · ');
      }
      return `
        <tr class="hover:bg-zinc-800/40 transition">
          <td class="py-3 px-3 text-xs font-mono font-bold text-white">
            <div class="flex items-center gap-2">
              ${v.imageUrl ? `<img src="${this._escape(v.imageUrl)}" class="w-6 h-6 rounded-lg object-cover border border-zinc-700/80 shrink-0" onerror="this.remove()" />` : ''}
              <span>${this._escape(v.sku || 'N/A')}</span>
            </div>
          </td>
          <td class="py-3 px-3 text-xs text-zinc-300">${attrDisplay}</td>
          <td class="py-3 px-3 text-xs font-mono font-semibold text-white">$${Number(v.price || 0).toFixed(2)}</td>
          <td class="py-3 px-3 text-right">
            <span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${v.stock > 0 ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'}">
              ${v.stock} in stock
            </span>
          </td>
        </tr>
      `;
    }).join('');

    const attributesChipsHtml = this.renderProductAttributesChips(product.id, product.attributes);

    this.modalContainer.innerHTML = `
      <div id="product-modal-backdrop" class="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
        <div class="bento-card w-full max-w-2xl rounded-3xl p-6 sm:p-8 relative border border-zinc-700/80 shadow-2xl max-h-[90vh] overflow-y-auto no-scrollbar">
          
          <!-- Close Button -->
          <button type="button" id="close-product-modal-btn" class="absolute top-5 right-5 text-zinc-400 hover:text-white p-2 rounded-xl hover:bg-zinc-800 transition cursor-pointer" aria-label="Close modal">
            <i class="fa-solid fa-xmark text-sm"></i>
          </button>

          <!-- VIEW MODE -->
          <div id="product-modal-view-mode" class="space-y-6">
            <div class="flex flex-col sm:flex-row gap-6 items-start">
              <div class="w-full sm:w-1/2 shrink-0">
                ${imageHtml}
              </div>
              <div class="w-full sm:w-1/2 flex flex-col justify-between h-full space-y-4">
                <div>
                  <div class="flex items-center gap-2 mb-2">
                    <span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold ${product.isActive !== false ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-zinc-800 text-zinc-400 border border-zinc-700'}">
                      ${product.isActive !== false ? 'Active' : 'Draft'}
                    </span>
                    <span class="text-zinc-500 text-xs font-mono">ID #${product.id}</span>
                  </div>
                  <h2 class="text-xl sm:text-2xl font-extrabold text-white leading-tight">${this._escape(product.name)}</h2>
                  <div class="text-2xl font-extrabold text-white mt-2">$${Number(product.price || 0).toFixed(2)}</div>
                </div>

                <p class="text-xs sm:text-sm text-zinc-400 leading-relaxed">${this._escape(product.description || 'No description provided.')}</p>

                <!-- Interactive Attributes Management Section in Modal -->
                <div class="pt-3 border-t border-zinc-800">
                  <div class="flex items-center justify-between mb-2">
                    <span class="text-[10px] font-bold uppercase text-zinc-400 tracking-wider">Product Attributes:</span>
                    <span class="text-[10px] text-zinc-500 flex items-center gap-1">
                      <i class="fa-solid fa-bolt text-amber-400 text-[9px]"></i> Live Sync
                    </span>
                  </div>
                  <div id="modal-attributes-container">
                    ${attributesChipsHtml}
                  </div>
                </div>
              </div>
            </div>

            <!-- Variants Table -->
            <div class="pt-4 border-t border-zinc-800">
              <div class="flex items-center justify-between mb-3">
                <h3 class="text-xs font-bold uppercase tracking-wider text-zinc-400">Product Variants (${variants.length})</h3>
                <span class="text-[11px] text-zinc-500">Live inventory status</span>
              </div>
              
              ${variants.length > 0 ? `
                <div class="overflow-x-auto no-scrollbar border border-zinc-800/80 rounded-2xl bg-[#222630]/60">
                  <table class="w-full text-left border-collapse">
                    <thead>
                      <tr class="border-b border-zinc-800 text-[10px] font-bold uppercase text-zinc-500 tracking-wider">
                        <th class="py-2.5 px-3">SKU</th>
                        <th class="py-2.5 px-3">Attributes</th>
                        <th class="py-2.5 px-3">Price</th>
                        <th class="py-2.5 px-3 text-right">Stock</th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-zinc-800/60">
                      ${variantsRows}
                    </tbody>
                  </table>
                </div>
              ` : `
                <div class="p-4 rounded-xl bg-zinc-900/40 text-center text-xs text-zinc-500">No variants registered for this product.</div>
              `}
            </div>

            <!-- Footer Actions -->
            <div class="pt-4 border-t border-zinc-800 flex items-center justify-between">
              <span class="text-[11px] text-zinc-500">Workspace #${product.workspaceId}</span>
              <div class="flex items-center gap-3">
                <button type="button" id="start-edit-product-btn" class="bg-white hover:bg-zinc-200 text-black px-4 py-2 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer shadow-md">
                  <i class="fa-solid fa-pen-to-square text-xs"></i>
                  <span>Edit Product</span>
                </button>
                <button type="button" id="cancel-product-modal-btn" class="border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 px-4 py-2 rounded-xl text-xs font-medium transition cursor-pointer">
                  Close
                </button>
              </div>
            </div>
          </div>

          <!-- EDIT FORM MODE -->
          <div id="product-modal-edit-mode" class="hidden space-y-5">
            <div class="pb-3 border-b border-zinc-800">
              <h2 class="text-lg font-bold text-white flex items-center gap-2">
                <i class="fa-solid fa-pen-to-square text-zinc-400"></i>
                <span>Edit Product Details</span>
              </h2>
              <p class="text-xs text-zinc-400 mt-0.5">Modify information for SKU catalog sync.</p>
            </div>

            <form id="product-edit-form" class="space-y-4">
              <div>
                <label class="block text-xs font-semibold uppercase tracking-wider text-zinc-300 mb-1.5">Product Name</label>
                <input 
                  type="text" 
                  id="edit-product-name" 
                  value="${this._escape(product.name)}" 
                  required 
                  class="w-full bg-[#222630] border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-zinc-500 focus:ring-1 focus:ring-zinc-500"
                />
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label class="block text-xs font-semibold uppercase tracking-wider text-zinc-300 mb-1.5">Price ($)</label>
                  <input 
                    type="number" 
                    step="0.01" 
                    id="edit-product-price" 
                    value="${product.price || 0}" 
                    required 
                    class="w-full bg-[#222630] border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm text-white font-mono focus:outline-none focus:border-zinc-500 focus:ring-1 focus:ring-zinc-500"
                  />
                </div>

                <div>
                  <label class="block text-xs font-semibold uppercase tracking-wider text-zinc-300 mb-1.5">Status</label>
                  <select 
                    id="edit-product-status" 
                    class="w-full bg-[#222630] border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-zinc-500"
                  >
                    <option value="true" ${product.isActive !== false ? 'selected' : ''}>Active</option>
                    <option value="false" ${product.isActive === false ? 'selected' : ''}>Draft / Inactive</option>
                  </select>
                </div>
              </div>

              <div>
                <label class="block text-xs font-semibold uppercase tracking-wider text-zinc-300 mb-1.5">Image URL</label>
                <input 
                  type="url" 
                  id="edit-product-image" 
                  value="${this._escape(product.imageUrl || '')}" 
                  placeholder="https://..." 
                  class="w-full bg-[#222630] border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-zinc-500"
                />
              </div>

              <div>
                <label class="block text-xs font-semibold uppercase tracking-wider text-zinc-300 mb-1.5">Description</label>
                <textarea 
                  id="edit-product-description" 
                  rows="3" 
                  class="w-full bg-[#222630] border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-zinc-500"
                >${this._escape(product.description || '')}</textarea>
              </div>

              <div id="product-edit-feedback" class="hidden text-xs py-2 px-3 rounded-lg"></div>

              <div class="pt-4 border-t border-zinc-800 flex items-center justify-between">
                <button type="button" id="delete-product-btn" class="border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 hover:text-rose-300 px-4 py-2.5 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer">
                  <i class="fa-solid fa-trash text-xs"></i>
                  <span>Delete Product</span>
                </button>
                <div class="flex items-center gap-3">
                  <button type="button" id="cancel-edit-mode-btn" class="border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 px-4 py-2.5 rounded-xl text-xs font-medium transition cursor-pointer">
                    Cancel
                  </button>
                  <button type="submit" id="save-product-changes-btn" class="bg-white hover:bg-zinc-200 text-black px-5 py-2.5 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer shadow-md">
                    <span>Save Changes</span>
                  </button>
                </div>
              </div>
            </form>
          </div>

        </div>
      </div>
    `;

    // Bind Modal Attributes Management Events
    const modalAttrsContainer = document.getElementById('modal-attributes-container');
    const refreshModalAttributes = (updatedProduct) => {
      if (updatedProduct && updatedProduct.attributes !== undefined) {
        product.attributes = updatedProduct.attributes;
      }
      if (modalAttrsContainer) {
        modalAttrsContainer.innerHTML = this.renderProductAttributesChips(product.id, product.attributes);
        this.bindProductAttributesEvents(modalAttrsContainer, modalAttrHandlers);
      }
    };

    const modalAttrHandlers = {
      onAddAttribute: async (pid, val) => {
        if (onAddAttribute) {
          const res = await onAddAttribute(pid, val);
          refreshModalAttributes(res);
          return res;
        }
      },
      onEditAttribute: async (pid, oldVal, newVal) => {
        if (onEditAttribute) {
          const res = await onEditAttribute(pid, oldVal, newVal);
          refreshModalAttributes(res);
          return res;
        }
      },
      onDeleteAttribute: async (pid, val) => {
        if (onDeleteAttribute) {
          const res = await onDeleteAttribute(pid, val);
          refreshModalAttributes(res);
          return res;
        }
      }
    };

    this.bindProductAttributesEvents(modalAttrsContainer, modalAttrHandlers);

    // Event handlers for modal modes
    const viewMode = document.getElementById('product-modal-view-mode');
    const editMode = document.getElementById('product-modal-edit-mode');
    const startEditBtn = document.getElementById('start-edit-product-btn');
    const cancelEditBtn = document.getElementById('cancel-edit-mode-btn');
    const deleteBtn = document.getElementById('delete-product-btn');
    const closeBtn = document.getElementById('close-product-modal-btn');
    const cancelModalBtn = document.getElementById('cancel-product-modal-btn');
    const backdrop = document.getElementById('product-modal-backdrop');
    const editForm = document.getElementById('product-edit-form');

    if (startEditBtn && viewMode && editMode) {
      startEditBtn.onclick = () => {
        viewMode.classList.add('hidden');
        editMode.classList.remove('hidden');
        if (onEdit) onEdit(product);
      };
    }

    if (cancelEditBtn && viewMode && editMode) {
      cancelEditBtn.onclick = () => {
        editMode.classList.add('hidden');
        viewMode.classList.remove('hidden');
      };
    }

    const handleClose = () => this.closeProductDetailsModal();
    if (closeBtn) closeBtn.onclick = handleClose;
    if (cancelModalBtn) cancelModalBtn.onclick = handleClose;
    if (backdrop) {
      backdrop.onclick = (e) => {
        if (e.target === backdrop) handleClose();
      };
    }

    if (editForm && onSave) {
      editForm.onsubmit = async (e) => {
        e.preventDefault();
        const submitBtn = document.getElementById('save-product-changes-btn');
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.innerHTML = `<svg class="animate-spin h-3.5 w-3.5 inline text-black mr-1" fill="none" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>Saving...`;
        }

        const updateData = {
          name: document.getElementById('edit-product-name')?.value.trim() || product.name,
          price: document.getElementById('edit-product-price')?.value || product.price,
          description: document.getElementById('edit-product-description')?.value.trim() || product.description,
          imageUrl: document.getElementById('edit-product-image')?.value.trim() || product.imageUrl,
          isActive: document.getElementById('edit-product-status')?.value === 'true'
        };

        try {
          await onSave(product.id, updateData);
          this.closeProductDetailsModal();
        } catch (err) {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Save Changes';
          }
          const fb = document.getElementById('product-edit-feedback');
          if (fb) {
            fb.className = "text-xs py-2 px-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 block";
            fb.textContent = err.serverMessage || err.message || "Failed to update product.";
          }
        }
      };
    }

    if (deleteBtn && onDelete) {
      deleteBtn.onclick = async () => {
        const confirmDelete = window.confirm(`Are you sure you want to delete "${product.name}"? This action cannot be undone.`);
        if (!confirmDelete) return;

        deleteBtn.disabled = true;
        deleteBtn.innerHTML = `<svg class="animate-spin h-3.5 w-3.5 inline text-rose-400 mr-1" fill="none" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>Deleting...`;

        try {
          await onDelete(product.id);
          this.closeProductDetailsModal();
        } catch (err) {
          deleteBtn.disabled = false;
          deleteBtn.innerHTML = `<i class="fa-solid fa-trash text-xs"></i><span>Delete Product</span>`;
          const fb = document.getElementById('product-edit-feedback');
          if (fb) {
            fb.className = "text-xs py-2 px-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 block";
            fb.textContent = err.serverMessage || err.message || "Failed to delete product.";
          }
        }
      };
    }
  }

  closeProductDetailsModal() {
    if (!this.modalContainer) {
      this.modalContainer = document.getElementById('modal-container');
    }
    if (this.modalContainer) {
      this.modalContainer.innerHTML = '';
    }
  }

  /**
   * Opens the Option-to-Matrix Slide-out Drawer for creating a product and its variants
   */
  openCreateProductDrawer({ workspaceId, onSubmit }) {
    if (!this.modalContainer) {
      this.modalContainer = document.getElementById('modal-container');
    }
    if (!this.modalContainer) {
      console.warn("DashboardView.openCreateProductDrawer: #modal-container not found in DOM");
      return;
    }

    // Local Component State - Clean slate with NO hardcoded default values
    let state = {
      name: '',
      price: '',
      status: true,
      imageUrl: '',
      description: '',
      hasOptions: false,
      options: [],
      // Tracks user-edited values per combination key
      customMatrixData: new Map(),
      // Set of excluded combinations
      excludedKeys: new Set(),
      singleSku: '',
      singleStock: 0
    };

    let nextOptionId = 1;

    // Helper: Compute Cartesian Product of Options
    const computeCombinations = () => {
      const activeOptions = state.options
        .map(o => ({
          name: o.name.trim(),
          values: o.values.map(v => v.trim()).filter(Boolean)
        }))
        .filter(o => o.name && o.values.length > 0);

      if (activeOptions.length === 0) return [];

      return activeOptions.reduce((acc, currentOpt) => {
        const next = [];
        acc.forEach(combo => {
          currentOpt.values.forEach(val => {
            next.push({
              ...combo,
              [currentOpt.name]: val
            });
          });
        });
        return next;
      }, [{}]);
    };

    // Helper: Generate a suggested SKU for a combination
    const buildSuggestedSku = (combo) => {
      const prodPrefix = (state.name.trim() || 'PROD')
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '')
        .slice(0, 6) || 'PROD';

      const comboParts = Object.values(combo)
        .map(v => String(v).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4))
        .filter(Boolean)
        .join('-');

      return comboParts ? `${prodPrefix}-${comboParts}` : `${prodPrefix}-01`;
    };

    // Helper: Generate combination key
    const getComboKey = (combo) => {
      return Object.entries(combo)
        .sort(([k1], [k2]) => k1.localeCompare(k2))
        .map(([k, v]) => `${k}:${v}`)
        .join('|');
    };

    this.modalContainer.innerHTML = `
      <div id="create-product-drawer-backdrop" class="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex justify-end transition-opacity duration-300 opacity-0">
        <div id="create-product-drawer" class="w-full max-w-3xl h-full bg-[#1A1D24] border-l border-zinc-800/80 shadow-2xl flex flex-col transform translate-x-full transition-transform duration-300 ease-out">
          
          <!-- Sticky Drawer Header -->
          <div class="px-6 py-5 border-b border-zinc-800 bg-[#222630]/95 backdrop-blur-md flex items-center justify-between shrink-0">
            <div class="flex items-center gap-3">
              <div class="w-9 h-9 rounded-xl bg-white text-black flex items-center justify-center font-bold text-sm shadow-md">
                <i class="fa-solid fa-boxes-stacked"></i>
              </div>
              <div>
                <h2 class="text-base sm:text-lg font-bold text-white tracking-tight flex items-center gap-2">
                  <span>Create Product</span>
                  <span class="text-[10px] font-mono uppercase bg-zinc-800 text-zinc-400 px-2 py-0.5 rounded-full border border-zinc-700/60">Option-to-Matrix</span>
                </h2>
                <p class="text-xs text-zinc-400">Configure base details, options, and generate variant inventory matrix.</p>
              </div>
            </div>
            <button type="button" id="close-product-drawer-btn" class="text-zinc-400 hover:text-white p-2 rounded-xl hover:bg-zinc-800 transition cursor-pointer" aria-label="Close drawer">
              <i class="fa-solid fa-xmark text-sm"></i>
            </button>
          </div>

          <!-- Scrollable Drawer Body -->
          <div class="flex-1 overflow-y-auto p-6 sm:p-8 space-y-6 no-scrollbar">
            
            <div id="create-product-feedback" class="hidden text-xs py-2.5 px-3.5 rounded-xl"></div>

            <!-- SECTION 1: BASE DETAILS -->
            <div class="bento-card p-5 sm:p-6 rounded-2xl bg-[#222630] border border-zinc-800 space-y-4">
              <div class="flex items-center justify-between pb-3 border-b border-zinc-800/80">
                <h3 class="text-xs font-bold uppercase tracking-wider text-zinc-300 flex items-center gap-2">
                  <i class="fa-solid fa-cube text-zinc-400"></i>
                  <span>1. Base Details</span>
                </h3>
                <span class="text-[11px] text-zinc-500">Core catalog identifiers</span>
              </div>

              <!-- Product Name -->
              <div>
                <label for="drawer-product-name" class="block text-xs font-semibold uppercase tracking-wider text-zinc-300 mb-1.5">
                  Product Name <span class="text-rose-400">*</span>
                </label>
                <input 
                  type="text" 
                  id="drawer-product-name" 
                  value="${this._escape(state.name)}"
                  placeholder="e.g. Classic Oxford Cotton Shirt" 
                  class="w-full bg-[#18181b] border border-zinc-700/80 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-zinc-400 focus:ring-1 focus:ring-zinc-400 transition"
                  required
                />
              </div>

              <!-- Price & Status -->
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label for="drawer-product-price" class="block text-xs font-semibold uppercase tracking-wider text-zinc-300 mb-1.5">
                    Base Price ($) <span class="text-rose-400">*</span>
                  </label>
                  <div class="relative">
                    <span class="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-zinc-400 font-mono text-xs font-bold">$</span>
                    <input 
                      type="number" 
                      step="0.01" 
                      min="0" 
                      id="drawer-product-price" 
                      value="${state.price}" 
                      placeholder="49.99" 
                      class="w-full bg-[#18181b] border border-zinc-700/80 rounded-xl pl-8 pr-3.5 py-2.5 text-sm text-white font-mono focus:outline-none focus:border-zinc-400 transition"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label for="drawer-product-status" class="block text-xs font-semibold uppercase tracking-wider text-zinc-300 mb-1.5">
                    Storefront Status
                  </label>
                  <select 
                    id="drawer-product-status" 
                    class="w-full bg-[#18181b] border border-zinc-700/80 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-zinc-400 cursor-pointer"
                  >
                    <option value="true" ${state.status ? 'selected' : ''}>Active (Immediately visible)</option>
                    <option value="false" ${!state.status ? 'selected' : ''}>Draft (Hidden from customers)</option>
                  </select>
                </div>
              </div>

              <!-- Media Upload / Image URL -->
              <div>
                <label for="drawer-product-image" class="block text-xs font-semibold uppercase tracking-wider text-zinc-300 mb-1.5">
                  Media / Image URL (Optional)
                </label>
                <div class="flex gap-3">
                  <input 
                    type="url" 
                    id="drawer-product-image" 
                    value="${this._escape(state.imageUrl)}"
                    placeholder="https://images.unsplash.com/..." 
                    class="flex-1 bg-[#18181b] border border-zinc-700/80 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-zinc-400 transition"
                  />
                  <div id="drawer-image-preview" class="w-10 h-10 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-600 shrink-0 overflow-hidden">
                    <i class="fa-solid fa-image text-sm"></i>
                  </div>
                </div>
              </div>

              <!-- Description -->
              <div>
                <label for="drawer-product-description" class="block text-xs font-semibold uppercase tracking-wider text-zinc-300 mb-1.5">
                  Description
                </label>
                <textarea 
                  id="drawer-product-description" 
                  rows="2" 
                  placeholder="Detail specifications, sizing, materials, or features..." 
                  class="w-full bg-[#18181b] border border-zinc-700/80 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-zinc-400 transition"
                >${this._escape(state.description)}</textarea>
              </div>
            </div>

            <!-- SECTION 2: VARIANT GENERATOR (OPTIONS) -->
            <div class="bento-card p-5 sm:p-6 rounded-2xl bg-[#222630] border border-zinc-800 space-y-4">
              <div class="flex items-center justify-between pb-3 border-b border-zinc-800/80">
                <div class="flex items-center gap-2">
                  <i class="fa-solid fa-sliders text-zinc-400"></i>
                  <div>
                    <h3 class="text-xs font-bold uppercase tracking-wider text-zinc-300">2. Variant Options</h3>
                    <p class="text-[11px] text-zinc-500">Configure dimensional attributes (e.g. Size, Color, Material)</p>
                  </div>
                </div>
                
                <!-- Options Switch Toggle -->
                <label class="relative inline-flex items-center cursor-pointer">
                  <input type="checkbox" id="drawer-options-toggle" class="sr-only peer" ${state.hasOptions ? 'checked' : ''}>
                  <div class="w-11 h-6 bg-zinc-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500"></div>
                </label>
              </div>

              <!-- Options Builder (Visible when Toggle is ON) -->
              <div id="drawer-options-builder" class="${state.hasOptions ? 'space-y-4' : 'hidden'}">
                <div id="drawer-options-list" class="space-y-3">
                  <!-- Option cards rendered dynamically -->
                </div>

                <button 
                  type="button" 
                  id="drawer-add-option-btn" 
                  class="w-full py-2.5 rounded-xl border border-dashed border-zinc-700 hover:border-zinc-500 bg-zinc-900/40 hover:bg-zinc-800/40 text-xs font-semibold text-zinc-300 hover:text-white transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <i class="fa-solid fa-plus text-xs"></i>
                  <span>Add Another Option</span>
                </button>
              </div>

              <!-- Single Variant Fallback (When Toggle is OFF) -->
              <div id="drawer-single-variant-box" class="${!state.hasOptions ? 'space-y-3' : 'hidden'}">
                <p class="text-xs text-zinc-400 leading-relaxed">
                  This product has no multiple variant options. A default single SKU will be created with your base price.
                </p>
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                  <div>
                    <label class="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-1">SKU</label>
                    <input 
                      type="text" 
                      id="drawer-single-sku" 
                      value="${this._escape(state.singleSku)}" 
                      class="w-full bg-[#18181b] border border-zinc-700/80 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-zinc-400"
                    />
                  </div>
                  <div>
                    <label class="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-1">Initial Stock</label>
                    <input 
                      type="number" 
                      min="0" 
                      id="drawer-single-stock" 
                      value="${state.singleStock}" 
                      class="w-full bg-[#18181b] border border-zinc-700/80 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-zinc-400"
                    />
                  </div>
                  <div>
                    <label class="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-1">Variant Image URL</label>
                    <input 
                      type="url" 
                      id="drawer-single-image" 
                      placeholder="Defaults to base image..." 
                      class="w-full bg-[#18181b] border border-zinc-700/80 rounded-xl px-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-zinc-400"
                    />
                  </div>
                </div>
              </div>
            </div>

            <!-- SECTION 3: DYNAMIC MATRIX TABLE -->
            <div id="drawer-matrix-section" class="bento-card p-5 sm:p-6 rounded-2xl bg-[#222630] border border-zinc-800 space-y-4 ${state.hasOptions ? '' : 'hidden'}">
              <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-zinc-800/80">
                <div class="flex items-center gap-2">
                  <i class="fa-solid fa-table-cells text-zinc-400"></i>
                  <div>
                    <h3 class="text-xs font-bold uppercase tracking-wider text-zinc-300">3. Variant Matrix</h3>
                    <p class="text-[11px] text-zinc-500">Cartesian permutations generated from your options</p>
                  </div>
                </div>

                <div class="flex items-center gap-2">
                  <span id="drawer-matrix-counter" class="text-[11px] font-mono text-zinc-400 bg-zinc-800/90 border border-zinc-700/80 px-2.5 py-0.5 rounded-full font-bold">
                    0 Variants
                  </span>
                  <button 
                    type="button" 
                    id="drawer-sync-prices-btn" 
                    class="text-[10px] font-semibold text-zinc-400 hover:text-white bg-zinc-900 border border-zinc-800 hover:border-zinc-700 px-2.5 py-1 rounded-lg transition cursor-pointer"
                    title="Reset all variant prices to Base Price"
                  >
                    Sync Prices
                  </button>
                </div>
              </div>

              <!-- Matrix Table Container -->
              <div id="drawer-matrix-table-container">
                <!-- Rendered dynamically -->
              </div>
            </div>

          </div>

          <!-- Sticky Drawer Footer -->
          <div class="px-6 py-4 border-t border-zinc-800 bg-[#222630]/95 backdrop-blur-md flex items-center justify-between shrink-0">
            <div class="text-xs text-zinc-400 flex items-center gap-2">
              <span id="drawer-footer-summary">0 variants configured</span>
            </div>

            <div class="flex items-center gap-3">
              <button 
                type="button" 
                id="drawer-cancel-btn" 
                class="border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 px-4 py-2.5 rounded-xl text-xs font-medium transition cursor-pointer"
              >
                Cancel
              </button>
              <button 
                type="button" 
                id="drawer-submit-btn" 
                class="bg-white hover:bg-zinc-200 text-black px-6 py-2.5 rounded-xl text-xs font-semibold transition flex items-center gap-2 cursor-pointer shadow-md"
              >
                <i class="fa-solid fa-plus text-xs"></i>
                <span>Save Product</span>
              </button>
            </div>
          </div>

        </div>
      </div>
    `;

    // References
    const backdrop = document.getElementById('create-product-drawer-backdrop');
    const drawer = document.getElementById('create-product-drawer');
    const closeBtn = document.getElementById('close-product-drawer-btn');
    const cancelBtn = document.getElementById('drawer-cancel-btn');
    const submitBtn = document.getElementById('drawer-submit-btn');
    const optionsToggle = document.getElementById('drawer-options-toggle');
    const optionsBuilder = document.getElementById('drawer-options-builder');
    const singleVariantBox = document.getElementById('drawer-single-variant-box');
    const matrixSection = document.getElementById('drawer-matrix-section');
    const optionsList = document.getElementById('drawer-options-list');
    const addOptionBtn = document.getElementById('drawer-add-option-btn');
    const matrixTableContainer = document.getElementById('drawer-matrix-table-container');
    const matrixCounter = document.getElementById('drawer-matrix-counter');
    const footerSummary = document.getElementById('drawer-footer-summary');
    const syncPricesBtn = document.getElementById('drawer-sync-prices-btn');
    const nameInput = document.getElementById('drawer-product-name');
    const priceInput = document.getElementById('drawer-product-price');
    const imageInput = document.getElementById('drawer-product-image');
    const imagePreview = document.getElementById('drawer-image-preview');

    // Trigger smooth slide-in
    requestAnimationFrame(() => {
      if (backdrop) backdrop.classList.remove('opacity-0');
      if (drawer) drawer.classList.remove('translate-x-full');
    });

    const closeDrawer = () => {
      if (drawer) drawer.classList.add('translate-x-full');
      if (backdrop) backdrop.classList.add('opacity-0');
      setTimeout(() => this.closeProductDetailsModal(), 300);
    };

    if (closeBtn) closeBtn.onclick = closeDrawer;
    if (cancelBtn) cancelBtn.onclick = closeDrawer;
    if (backdrop) {
      backdrop.onclick = (e) => {
        if (e.target === backdrop) closeDrawer();
      };
    }

    // Image preview helper
    if (imageInput && imagePreview) {
      imageInput.oninput = () => {
        const val = imageInput.value.trim();
        state.imageUrl = val;
        if (val) {
          imagePreview.innerHTML = `<img src="${this._escape(val)}" class="w-full h-full object-cover" onerror="this.parentElement.innerHTML='<i class=\\'fa-solid fa-image text-sm\\'></i>';" />`;
        } else {
          imagePreview.innerHTML = `<i class="fa-solid fa-image text-sm"></i>`;
        }
      };
    }

    // Name & Base Price input listeners
    if (nameInput) {
      nameInput.oninput = () => {
        state.name = nameInput.value;
        renderMatrixTable();
      };
    }

    if (priceInput) {
      priceInput.oninput = () => {
        const p = parseFloat(priceInput.value) || 0;
        state.price = p;
      };
    }

    // Toggle Handler: Multi-options vs Single Product
    if (optionsToggle) {
      optionsToggle.onchange = () => {
        state.hasOptions = optionsToggle.checked;
        if (state.hasOptions) {
          if (state.options.length === 0) {
            state.options.push({ id: nextOptionId++, name: '', values: [] });
            renderOptionsList();
          }
          optionsBuilder.classList.remove('hidden');
          singleVariantBox.classList.add('hidden');
          matrixSection.classList.remove('hidden');
        } else {
          optionsBuilder.classList.add('hidden');
          singleVariantBox.classList.remove('hidden');
          matrixSection.classList.add('hidden');
        }
        renderMatrixTable();
        updateFooterSummary();
      };
    }

    // Render Option Builder Cards
    const renderOptionsList = () => {
      if (!optionsList) return;

      if (state.options.length === 0) {
        optionsList.innerHTML = `
          <div class="p-4 rounded-xl bg-[#141417] border border-zinc-800 text-center text-zinc-500 text-xs">
            No options defined yet. Click "Add Option" below to specify an option (e.g. Size, Color, Model).
          </div>
        `;
        return;
      }

      optionsList.innerHTML = state.options.map((opt, idx) => `
        <div class="option-card p-4 rounded-xl bg-[#141417] border border-zinc-800 space-y-3" data-option-id="${opt.id}">
          <div class="flex items-center justify-between gap-3">
            <div class="flex-1">
              <label class="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
                Option ${idx + 1} Name
              </label>
              <input 
                type="text" 
                value="${this._escape(opt.name)}" 
                placeholder="e.g. Size, Color, Material, Model" 
                class="option-name-input w-full bg-[#1e1e22] border border-zinc-700/80 rounded-lg px-3 py-1.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-zinc-400 font-semibold"
              />
            </div>
            ${state.options.length > 1 ? `
              <button type="button" class="btn-remove-option text-zinc-500 hover:text-rose-400 p-1.5 rounded-lg hover:bg-zinc-800/80 transition cursor-pointer text-xs mt-3.5" title="Remove option">
                <i class="fa-solid fa-trash"></i>
              </button>
            ` : ''}
          </div>

          <!-- Tags list & Input -->
          <div>
            <label class="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
              Option Values
            </label>
            <div class="p-2.5 rounded-xl bg-[#18181b] border border-zinc-700/60 flex flex-wrap items-center gap-1.5 min-h-[38px]">
              ${opt.values.map(val => `
                <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-800 text-zinc-200 border border-zinc-700 text-xs font-medium">
                  <span>${this._escape(val)}</span>
                  <button type="button" class="btn-remove-tag text-zinc-500 hover:text-rose-400 cursor-pointer text-[10px]" data-val="${this._escape(val)}">
                    <i class="fa-solid fa-xmark"></i>
                  </button>
                </span>
              `).join('')}

              <input 
                type="text" 
                placeholder="Add value and press Enter..." 
                class="option-value-input bg-transparent text-xs text-white placeholder-zinc-500 focus:outline-none px-2 py-0.5 flex-1 min-w-[150px]"
              />
            </div>
          </div>
        </div>
      `).join('');

      // Bind Option Card Events
      optionsList.querySelectorAll('.option-card').forEach(card => {
        const optId = Number(card.dataset.optionId);
        const opt = state.options.find(o => o.id === optId);
        if (!opt) return;

        // Name input
        const nameInp = card.querySelector('.option-name-input');
        if (nameInp) {
          nameInp.oninput = () => {
            opt.name = nameInp.value;
            renderMatrixTable();
          };
        }

        // Value tag removal
        card.querySelectorAll('.btn-remove-tag').forEach(btn => {
          btn.onclick = () => {
            const valToRemove = btn.dataset.val;
            opt.values = opt.values.filter(v => v !== valToRemove);
            renderOptionsList();
            renderMatrixTable();
          };
        });

        // Value tag input
        const valInp = card.querySelector('.option-value-input');
        if (valInp) {
          valInp.onkeydown = (e) => {
            if (e.key === 'Enter' || e.key === ',') {
              e.preventDefault();
              const val = valInp.value.trim().replace(/^,|,$/g, '');
              if (val && !opt.values.includes(val)) {
                opt.values.push(val);
                valInp.value = '';
                renderOptionsList();
                renderMatrixTable();
              }
            }
          };
        }

        // Remove option card
        const removeOptBtn = card.querySelector('.btn-remove-option');
        if (removeOptBtn) {
          removeOptBtn.onclick = () => {
            state.options = state.options.filter(o => o.id !== optId);
            renderOptionsList();
            renderMatrixTable();
          };
        }
      });
    };

    // Render Dynamic Matrix Table (Cartesian Product Permutations)
    const renderMatrixTable = () => {
      if (!matrixTableContainer) return;

      const combinations = computeCombinations();

      if (combinations.length === 0) {
        matrixTableContainer.innerHTML = `
          <div class="p-8 text-center rounded-xl bg-[#141417] border border-zinc-800 text-zinc-500 text-xs">
            <i class="fa-solid fa-wand-magic-sparkles text-lg text-zinc-600 mb-2 block"></i>
            Add option values above (e.g. S, M, L) to automatically generate the variant matrix table.
          </div>
        `;
        if (matrixCounter) matrixCounter.textContent = '0 Variants';
        updateFooterSummary(0);
        return;
      }

      const activeCombinations = combinations.filter(combo => !state.excludedKeys.has(getComboKey(combo)));

      if (matrixCounter) {
        matrixCounter.textContent = `${activeCombinations.length} of ${combinations.length} Active`;
      }

      const rowsHtml = combinations.map(combo => {
        const key = getComboKey(combo);
        const isExcluded = state.excludedKeys.has(key);
        const custom = state.customMatrixData.get(key) || {};

        const comboLabel = Object.values(combo).join(' · ');
        const sku = custom.sku !== undefined ? custom.sku : buildSuggestedSku(combo);
        const price = custom.price !== undefined ? custom.price : (state.price !== '' ? state.price : '');
        const stock = custom.stock !== undefined ? custom.stock : 0;
        const variantImg = custom.imageUrl || '';

        return `
          <tr class="transition group/row ${isExcluded ? 'opacity-40 bg-zinc-900/50' : 'hover:bg-zinc-800/30'}" data-combo-key="${this._escape(key)}">
            <!-- Combination Badge -->
            <td class="py-2.5 px-3.5">
              <span class="inline-flex items-center px-2 py-0.5 rounded-lg text-xs font-semibold ${isExcluded ? 'bg-zinc-800 text-zinc-500 line-through' : 'bg-zinc-800/90 text-zinc-200 border border-zinc-700/60'}">
                ${this._escape(comboLabel)}
              </span>
            </td>

            <!-- Variant Image URL & Thumbnail -->
            <td class="py-2.5 px-3">
              <div class="flex items-center gap-2">
                <div class="matrix-variant-img-preview w-8 h-8 rounded-lg overflow-hidden bg-zinc-900 border border-zinc-700/80 flex items-center justify-center shrink-0 text-zinc-500">
                  ${variantImg ? `<img src="${this._escape(variantImg)}" class="w-full h-full object-cover" onerror="this.onerror=null;this.parentElement.innerHTML='<i class=\\'fa-solid fa-image text-xs text-zinc-600\\'></i>';" />` : `<i class="fa-solid fa-image text-xs text-zinc-600"></i>`}
                </div>
                <input 
                  type="url" 
                  value="${this._escape(custom.imageUrl || '')}" 
                  placeholder="URL..." 
                  ${isExcluded ? 'disabled' : ''}
                  class="matrix-image-input w-28 sm:w-36 bg-[#18181b] border border-zinc-700/80 rounded-lg px-2.5 py-1 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-zinc-400"
                  title="Custom image URL for this specific variant (defaults to base image)"
                />
              </div>
            </td>

            <!-- SKU Input -->
            <td class="py-2.5 px-3">
              <input 
                type="text" 
                value="${this._escape(sku)}" 
                ${isExcluded ? 'disabled' : ''}
                class="matrix-sku-input w-full bg-[#18181b] border border-zinc-700/80 rounded-lg px-2.5 py-1 text-xs text-white font-mono focus:outline-none focus:border-zinc-400"
              />
            </td>

            <!-- Price Input -->
            <td class="py-2.5 px-3">
              <div class="relative">
                <span class="absolute inset-y-0 left-0 pl-2 flex items-center text-zinc-500 font-mono text-[10px]">$</span>
                <input 
                  type="number" 
                  step="0.01" 
                  min="0" 
                  value="${price}" 
                  ${isExcluded ? 'disabled' : ''}
                  class="matrix-price-input w-24 bg-[#18181b] border border-zinc-700/80 rounded-lg pl-5 pr-2 py-1 text-xs text-white font-mono focus:outline-none focus:border-zinc-400"
                />
              </div>
            </td>

            <!-- Stock Input -->
            <td class="py-2.5 px-3">
              <input 
                type="number" 
                min="0" 
                value="${stock}" 
                ${isExcluded ? 'disabled' : ''}
                class="matrix-stock-input w-20 bg-[#18181b] border border-zinc-700/80 rounded-lg px-2.5 py-1 text-xs text-white font-mono focus:outline-none focus:border-zinc-400"
              />
            </td>

            <!-- Action: Delete Row / Restore Row -->
            <td class="py-2.5 px-3 text-right">
              ${isExcluded ? `
                <button type="button" class="btn-restore-matrix-row text-xs text-emerald-400 hover:text-emerald-300 px-2 py-1 rounded hover:bg-zinc-800 transition cursor-pointer">
                  Restore
                </button>
              ` : `
                <button type="button" class="btn-delete-matrix-row text-zinc-500 hover:text-rose-400 p-1.5 rounded-lg hover:bg-zinc-800 transition cursor-pointer" title="Exclude this variant">
                  <i class="fa-solid fa-trash text-xs"></i>
                </button>
              `}
            </td>
          </tr>
        `;
      }).join('');

      matrixTableContainer.innerHTML = `
        <div class="overflow-x-auto no-scrollbar border border-zinc-800/80 rounded-2xl bg-[#222630]/60">
          <table class="w-full text-left border-collapse">
            <thead>
              <tr class="border-b border-zinc-800 text-[10px] font-bold uppercase text-zinc-400 tracking-wider bg-[#141417]">
                <th class="py-3 px-3.5">Variant Combination</th>
                <th class="py-3 px-3">Variant Image</th>
                <th class="py-3 px-3">SKU</th>
                <th class="py-3 px-3">Price ($)</th>
                <th class="py-3 px-3">Stock</th>
                <th class="py-3 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-zinc-800/60">
              ${rowsHtml}
            </tbody>
          </table>
        </div>
      `;

      // Bind Matrix row inputs & delete actions
      matrixTableContainer.querySelectorAll('tr[data-combo-key]').forEach(tr => {
        const key = tr.dataset.comboKey;

        const skuInp = tr.querySelector('.matrix-sku-input');
        const priceInp = tr.querySelector('.matrix-price-input');
        const stockInp = tr.querySelector('.matrix-stock-input');
        const imgInp = tr.querySelector('.matrix-image-input');
        const imgPreview = tr.querySelector('.matrix-variant-img-preview');

        const saveCustomData = () => {
          const prev = state.customMatrixData.get(key) || {};
          state.customMatrixData.set(key, {
            sku: skuInp ? skuInp.value.trim() : prev.sku,
            price: priceInp ? parseFloat(priceInp.value) || 0 : prev.price,
            stock: stockInp ? parseInt(stockInp.value, 10) || 0 : prev.stock,
            imageUrl: imgInp ? imgInp.value.trim() : prev.imageUrl
          });
        };

        if (skuInp) skuInp.oninput = saveCustomData;
        if (priceInp) priceInp.oninput = saveCustomData;
        if (stockInp) stockInp.oninput = saveCustomData;

        if (imgInp && imgPreview) {
          imgInp.oninput = () => {
            saveCustomData();
            const val = imgInp.value.trim() || state.imageUrl;
            if (val) {
              imgPreview.innerHTML = `<img src="${this._escape(val)}" class="w-full h-full object-cover" onerror="this.onerror=null;this.parentElement.innerHTML='<i class=\\'fa-solid fa-image text-xs text-zinc-600\\'></i>';" />`;
            } else {
              imgPreview.innerHTML = `<i class="fa-solid fa-image text-xs text-zinc-600"></i>`;
            }
          };
        }

        const delBtn = tr.querySelector('.btn-delete-matrix-row');
        if (delBtn) {
          delBtn.onclick = () => {
            state.excludedKeys.add(key);
            renderMatrixTable();
          };
        }

        const restoreBtn = tr.querySelector('.btn-restore-matrix-row');
        if (restoreBtn) {
          restoreBtn.onclick = () => {
            state.excludedKeys.delete(key);
            renderMatrixTable();
          };
        }
      });

      updateFooterSummary(activeCombinations.length);
    };

    // Update bottom footer counter
    const updateFooterSummary = (activeCount = null) => {
      if (!footerSummary) return;
      if (!state.hasOptions) {
        footerSummary.textContent = 'Single item catalog product (1 variant)';
        return;
      }
      const count = activeCount !== null ? activeCount : computeCombinations().filter(c => !state.excludedKeys.has(getComboKey(c))).length;
      footerSummary.textContent = `${count} ${count === 1 ? 'variant' : 'variants'} will be created`;
    };

    // Add option button
    if (addOptionBtn) {
      addOptionBtn.onclick = () => {
        if (state.options.length >= 4) {
          this.showToast({ type: 'info', message: 'Maximum 4 option dimensions supported.' });
          return;
        }
        state.options.push({
          id: nextOptionId++,
          name: '',
          values: []
        });
        renderOptionsList();
      };
    }

    // Sync prices button
    if (syncPricesBtn) {
      syncPricesBtn.onclick = () => {
        const baseP = parseFloat(priceInput ? priceInput.value : state.price) || 0;
        state.customMatrixData.forEach((val) => {
          val.price = baseP;
        });
        // Clear custom price overrides so all follow base price
        for (const [k, v] of state.customMatrixData.entries()) {
          v.price = baseP;
        }
        renderMatrixTable();
        this.showToast({ type: 'info', message: `All variant prices synchronized to $${baseP.toFixed(2)}.` });
      };
    }

    // Initial render
    renderOptionsList();
    renderMatrixTable();

    // Submit handler: Form state aggregation & API execution
    if (submitBtn) {
      submitBtn.onclick = async () => {
        const feedback = document.getElementById('create-product-feedback');
        const nameVal = nameInput ? nameInput.value.trim() : state.name;
        const basePriceVal = priceInput ? parseFloat(priceInput.value) : state.price;

        if (!nameVal) {
          if (feedback) {
            feedback.className = "text-xs py-2 px-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 block";
            feedback.textContent = "Product Name is required.";
          }
          if (nameInput) nameInput.focus();
          return;
        }

        if (isNaN(basePriceVal) || basePriceVal < 0) {
          if (feedback) {
            feedback.className = "text-xs py-2 px-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 block";
            feedback.textContent = "Please enter a valid Base Price.";
          }
          if (priceInput) priceInput.focus();
          return;
        }

        let attributesArray = [];
        let variantsArray = [];

        if (state.hasOptions) {
          const combinations = computeCombinations();
          const activeCombos = combinations.filter(combo => !state.excludedKeys.has(getComboKey(combo)));

          if (activeCombos.length === 0) {
            if (feedback) {
              feedback.className = "text-xs py-2 px-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 block";
              feedback.textContent = "Please define at least one option value to generate active variants.";
            }
            return;
          }

          // Attributes array: list of option dimension names (e.g. ["Size", "Color"])
          attributesArray = state.options
            .map(o => o.name.trim())
            .filter(Boolean);

          // Variants array: all active rows in the dynamic matrix
          variantsArray = activeCombos.map(combo => {
            const key = getComboKey(combo);
            const custom = state.customMatrixData.get(key) || {};

            const sku = custom.sku !== undefined ? custom.sku : buildSuggestedSku(combo);
            const price = custom.price !== undefined ? parseFloat(custom.price) : basePriceVal;
            const stock = (custom.stock !== undefined && custom.stock !== '') ? (parseInt(custom.stock, 10) || 0) : 0;
            const variantImageUrl = (custom.imageUrl && custom.imageUrl.trim() !== '')
              ? custom.imageUrl.trim()
              : (state.imageUrl || null);

            return {
              sku: sku || `${nameVal.replace(/\s+/g, '-').toUpperCase().slice(0, 8)}-${Math.random().toString(36).slice(2, 6)}`,
              price: isNaN(price) ? basePriceVal : price,
              stock: isNaN(stock) ? 0 : stock,
              imageUrl: variantImageUrl,
              attributes: combo // Exact { Size: "M", Color: "Black" } object
            };
          });
        } else {
          // Single item without options
          const singleSkuVal = document.getElementById('drawer-single-sku')?.value.trim() || `${nameVal.replace(/\s+/g, '-').toUpperCase().slice(0, 8)}-01`;
          const singleStockVal = parseInt(document.getElementById('drawer-single-stock')?.value || '0', 10);
          const singleImageVal = document.getElementById('drawer-single-image')?.value.trim() || state.imageUrl || null;

          attributesArray = ['Default'];
          variantsArray = [
            {
              sku: singleSkuVal,
              price: basePriceVal,
              stock: isNaN(singleStockVal) ? 0 : singleStockVal,
              imageUrl: singleImageVal,
              attributes: { Default: 'Standard' }
            }
          ];
        }

        // Aggregate Complete Payload matching Backend Schema
        const payload = {
          workspaceId: Number(workspaceId),
          name: nameVal,
          price: basePriceVal,
          isActive: document.getElementById('drawer-product-status')?.value === 'true',
          imageUrl: state.imageUrl || null,
          description: document.getElementById('drawer-product-description')?.value.trim() || null,
          attributes: attributesArray,
          productVariants: variantsArray
        };

        submitBtn.disabled = true;
        submitBtn.innerHTML = `<svg class="animate-spin h-3.5 w-3.5 inline text-black mr-1" fill="none" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>Saving Matrix...`;

        try {
          if (onSubmit) {
            await onSubmit(payload);
          }
          closeDrawer();
        } catch (err) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = `<i class="fa-solid fa-plus text-xs"></i><span>Save Product</span>`;
          if (feedback) {
            feedback.className = "text-xs py-2.5 px-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 block";
            feedback.textContent = err.serverMessage || err.message || "Failed to create product.";
          }
        }
      };
    }
  }

  /**
   * Backward-compatible alias routing to the modern Option-to-Matrix slide-out drawer
   */
  openCreateProductModal(args) {
    return this.openCreateProductDrawer(args);
  }

  _formatRoleLabel(role) {
    if (!role) return '';
    return role
      .split('_')
      .map(w => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');
  }

  _escape(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }
}
