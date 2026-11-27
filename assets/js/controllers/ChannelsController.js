/**
 * ChannelsController.js
 * Manages the Channels & Meta Integration workflow, state transitions,
 * mock Graph API interactions, and live webhook routing simulations.
 */
import { ChannelsView } from '../views/ChannelsView.js';

export class ChannelsController {
  constructor(authModel = null, dashboardModel = null, dashboardView = null) {
    this.authModel = authModel;
    this.dashboardModel = dashboardModel;
    this.dashboardView = dashboardView;

    this.view = new ChannelsView();

    // Mocked Meta Graph API pages returned by GET /me/accounts
    this.metaPages = [
      {
        id: '104938271625344',
        name: 'Aura Studio & Skincare',
        category: 'Beauty & Service Bookings',
        igHandle: '@aurastudio.eg',
        igId: '17841405928371',
        sampleBuyerMsg: 'Hi! Do you have any facial booking slots available tomorrow at 5 PM?',
        sampleSaraReply: 'Hi there! Yes, Aura Studio has a Hydrafacial slot open tomorrow at 5:00 PM (45 mins, 850 EGP). Would you like me to lock this booking for you?'
      },
      {
        id: '108291048571920',
        name: 'Kairo Streetwear',
        category: 'Apparel & Retail',
        igHandle: '@kairostreetwear',
        igId: '17841409912044',
        sampleBuyerMsg: 'Is the Oversized Charcoal Hoodie still in stock in size L? How fast is Cairo shipping?',
        sampleSaraReply: 'Hey! Good news—we have 4 units of the Oversized Charcoal Hoodie (Size L) in stock for 1,250 EGP. Cairo delivery via Bosta takes 24–48 hours. Ready to order?'
      },
      {
        id: '101129384756102',
        name: 'Personal Archive',
        category: 'Personal Blog',
        igHandle: null,
        igId: null,
        sampleBuyerMsg: 'Hello, are you open for collaborations?',
        sampleSaraReply: 'Hi! Thanks for reaching out to Personal Archive. I have logged your collaboration inquiry and notified the admin team!'
      }
    ];

    // Application state
    this.selectedPageIndex = 0;
    this.connectedPage = null;
    this.autoReplyState = { fb: true, ig: true };
    this.isSimulating = false;
    this.isInitialized = false;
  }

  /**
   * Initializes event listeners once. Guarded by isInitialized flag.
   */
  async init() {
    this.view._initElements();

    // If returning to the view, maintain current visual state
    if (this.isInitialized) {
      this.syncView();
      return;
    }

    this.bindEvents();
    this.syncView();
    this.isInitialized = true;
  }

  /**
   * Synchronizes the view with the current controller state
   */
  syncView() {
    if (this.connectedPage) {
      const activeWsId = this.dashboardModel?.currentWorkspaceId || '8921';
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

    // 3. Step 1 -> 2: Continue with Meta
    if (this.view.modalContinueBtn) {
      this.view.modalContinueBtn.addEventListener('click', () => this.handleStartFetchingPages());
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
  }

  /**
   * Opens the Meta OAuth Modal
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
   * Step 1 -> Step 2: Simulates Graph API call to /me/accounts
   */
  handleStartFetchingPages() {
    this.view.updateProgressSteps(2);
    this.view.showModalLoading(
      'Fetching your pages from Meta Graph API...',
      'GET /v21.0/me/accounts?fields=id,name,instagram_business_account'
    );

    setTimeout(() => {
      this.view.showPagesList(
        this.metaPages,
        this.selectedPageIndex,
        (idx) => this.handleSelectPage(idx)
      );
    }, 800);
  }

  /**
   * Selects a page radio option
   */
  handleSelectPage(index) {
    this.selectedPageIndex = index;
    this.view.showPagesList(
      this.metaPages,
      this.selectedPageIndex,
      (idx) => this.handleSelectPage(idx)
    );
  }

  /**
   * Step 2 -> Step 3: Subscribes Webhook and transitions to Connected Bento View
   */
  handleConnectSelectedPage() {
    const page = this.metaPages[this.selectedPageIndex];
    if (!page) return;

    this.view.showModalLoading(
      'Subscribing page to Xynex Webhook...',
      `POST /v21.0/${page.id}/subscribed_apps`
    );

    setTimeout(() => {
      this.connectedPage = page;
      this.autoReplyState = { fb: true, ig: true };

      const activeWsId = this.dashboardModel?.currentWorkspaceId || '8921';
      this.view.setConnectedState(
        this.connectedPage,
        this.autoReplyState,
        activeWsId,
        this.handleToggleAutoReply.bind(this),
        this.handleCopyId.bind(this),
        this.handleResetConnection.bind(this)
      );

      this.view.showToast(`Connected "${page.name}" & subscribed webhooks!`, 'success');
    }, 900);
  }

  /**
   * Toggles Sara AI Auto-Reply for Facebook or Instagram
   */
  handleToggleAutoReply(platform) {
    this.autoReplyState[platform] = !this.autoReplyState[platform];
    const isEnabled = this.autoReplyState[platform];
    const label = platform === 'fb' ? 'Facebook Messenger' : 'Instagram DMs';

    const activeWsId = this.dashboardModel?.currentWorkspaceId || '8921';
    this.view.renderConnectedCards(
      this.connectedPage,
      this.autoReplyState,
      this.handleToggleAutoReply.bind(this),
      this.handleCopyId.bind(this),
      this.handleResetConnection.bind(this)
    );

    this.view.showToast(
      `Sara AI Auto-Reply ${isEnabled ? 'enabled' : 'paused'} for ${label}.`,
      isEnabled ? 'orange' : 'info'
    );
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

    const activeWsId = this.dashboardModel?.currentWorkspaceId || '8921';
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
   * Resets connection back to the Unconnected State
   */
  handleResetConnection() {
    this.connectedPage = null;
    this.selectedPageIndex = 0;
    this.autoReplyState = { fb: true, ig: true };
    this.view.setUnconnectedState();
    this.view.showToast('Channels disconnected. Ready to test onboarding again.', 'info');
  }
}
