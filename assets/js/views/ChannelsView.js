/**
 * ChannelsView.js
 * Handles DOM rendering, modal dialogs, bento cards, and interactive animations
 * for the Channels & Meta Integration interface.
 */
import { init3DEffects } from '../utils/uiEffects.js';

export class ChannelsView {
  constructor() {
    this._initElements();
  }

  _initElements() {
    // Top-level views
    this.channelsSection = document.getElementById('section-channels');
    this.unconnectedView = document.getElementById('unconnected-view');
    this.connectedView = document.getElementById('connected-view');

    // Sidebar status dot
    this.sidebarDot = document.getElementById('sidebar-channel-dot');

    // Active workspace indicator in connected view
    this.connectedWorkspaceId = document.getElementById('connected-workspace-id');

    // Bento grid container
    this.channelCardsGrid = document.getElementById('channel-cards-grid');

    // Modal elements
    this.modal = document.getElementById('oauth-modal');
    this.modalCloseBtn = document.getElementById('modal-close-btn');
    this.modalCancelBtn1 = document.getElementById('modal-cancel-btn-1');
    this.modalCancelBtn2 = document.getElementById('modal-cancel-btn-2');
    this.modalContinueBtn = document.getElementById('modal-continue-btn');
    this.confirmPageBtn = document.getElementById('confirm-page-btn');
    this.btnOpenModal = document.getElementById('btn-open-oauth-modal');
    this.btnResetConnection = document.getElementById('btn-reset-connection');

    this.modalStepPermissions = document.getElementById('modal-step-permissions');
    this.modalStepLoading = document.getElementById('modal-step-loading');
    this.modalLoadingTitle = document.getElementById('modal-loading-title');
    this.modalLoadingSub = document.getElementById('modal-loading-sub');
    this.modalStepPages = document.getElementById('modal-step-pages');
    this.pagesList = document.getElementById('pages-list');

    // Debugger / Simulator elements
    this.simulateDmBtn = document.getElementById('simulate-dm-btn');
    this.traceIdle = document.getElementById('trace-idle');
    this.traceSteps = document.getElementById('trace-steps');
    this.trace1 = document.getElementById('trace-1');
    this.trace2 = document.getElementById('trace-2');
    this.trace3 = document.getElementById('trace-3');
    this.tracePayloadJson = document.getElementById('trace-payload-json');
    this.traceDbResult = document.getElementById('trace-db-result');
    this.traceAiReply = document.getElementById('trace-ai-reply');
    this.traceLatency = document.getElementById('trace-latency');

    // Global toast container fallback
    this.toastContainer = document.getElementById('toast-container');
  }

  /**
   * Updates the 3-step visual onboarding progress indicator
   * @param {number} currentStep - 1, 2, or 3
   */
  updateProgressSteps(currentStep) {
    for (let i = 1; i <= 3; i++) {
      const circle = document.getElementById(`step-circle-${i}`);
      const title = document.getElementById(`step-title-${i}`);
      if (!circle || !title) continue;

      if (i < currentStep || (currentStep === 3 && i === 3)) {
        // Completed or Final Active Step
        circle.className = 'w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold border transition-all bg-emerald-500/20 text-emerald-400 border-emerald-500/40';
        circle.innerHTML = `<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"/></svg>`;
        title.className = 'text-sm font-semibold text-white';
      } else if (i === currentStep) {
        // Currently Active Step
        circle.className = 'w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold border transition-all bg-orange-500 text-white border-orange-400 shadow-orange-glow-sm';
        circle.textContent = i;
        title.className = 'text-sm font-semibold text-white';
      } else {
        // Upcoming Step
        circle.className = 'w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold border transition-all bg-zinc-900 text-zinc-400 border-white/10';
        circle.textContent = i;
        title.className = 'text-sm font-semibold text-zinc-400';
      }
    }
  }

  /**
   * Opens the Meta OAuth Modal on Step 1 (Permissions)
   */
  openModal() {
    if (!this.modal) return;
    if (this.modalStepPermissions) this.modalStepPermissions.classList.remove('hidden');
    if (this.modalStepLoading) this.modalStepLoading.classList.add('hidden');
    if (this.modalStepPages) this.modalStepPages.classList.add('hidden');

    this.modal.classList.remove('hidden');
    this.modal.classList.add('flex');
  }

  /**
   * Closes the Meta OAuth Modal
   */
  closeModal(hasConnectedPage = false) {
    if (!this.modal) return;
    this.modal.classList.add('hidden');
    this.modal.classList.remove('flex');
    if (!hasConnectedPage) {
      this.updateProgressSteps(1);
    }
  }

  /**
   * Shows the animated spinner inside the modal with custom messages
   */
  showModalLoading(title, endpoint) {
    if (this.modalStepPermissions) this.modalStepPermissions.classList.add('hidden');
    if (this.modalStepPages) this.modalStepPages.classList.add('hidden');
    if (this.modalStepLoading) {
      this.modalStepLoading.classList.remove('hidden');
      if (this.modalLoadingTitle) this.modalLoadingTitle.textContent = title;
      if (this.modalLoadingSub) this.modalLoadingSub.textContent = endpoint;
    }
  }

  /**
   * Displays the list of selectable pages returned by Meta Graph API
   */
  showPagesList(pages, selectedIndex, onSelectCallback) {
    if (this.modal) {
      this.modal.classList.remove('hidden');
      this.modal.classList.add('flex');
    }
    if (this.modalStepPermissions) this.modalStepPermissions.classList.add('hidden');
    if (this.modalStepLoading) this.modalStepLoading.classList.add('hidden');
    if (this.modalStepPages) this.modalStepPages.classList.remove('hidden');

    if (!this.pagesList) return;
    this.pagesList.innerHTML = pages.map((page, idx) => {
      const isSelected = idx === selectedIndex;
      return `
        <label data-page-index="${idx}" class="page-option-card block cursor-pointer p-4 rounded-2xl border transition-all ${
          isSelected 
            ? 'bg-orange-500/10 border-orange-500/50 shadow-orange-glow-sm' 
            : 'bg-black/30 border-white/10 hover:border-white/20'
        }">
          <div class="flex items-start justify-between gap-3">
            <div class="space-y-1.5">
              <div class="flex items-center gap-2">
                <span class="text-sm font-bold text-white">${this._escape(page.name)}</span>
                <span class="text-[10px] px-2 py-0.5 rounded-full bg-white/5 text-zinc-400 border border-white/10">${this._escape(page.category)}</span>
              </div>
              <div class="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                <span class="text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded border border-blue-500/20">FB ID: ${this._escape(page.id)}</span>
                ${page.igHandle
                  ? `<span class="text-pink-400 bg-pink-500/10 px-2 py-0.5 rounded border border-pink-500/20">IG: ${this._escape(page.igHandle)} (${this._escape(page.igId)})</span>`
                  : `<span class="text-zinc-500 bg-zinc-800/70 px-2 py-0.5 rounded border border-white/5">No Instagram linked</span>`
                }
              </div>
            </div>
            <div class="mt-1 w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${isSelected ? 'border-orange-500' : 'border-zinc-600'}">
              ${isSelected ? '<div class="w-2.5 h-2.5 rounded-full bg-orange-500"></div>' : ''}
            </div>
          </div>
        </label>
      `;
    }).join('');

    // Attach click listeners to cards
    const optionCards = this.pagesList.querySelectorAll('.page-option-card');
    optionCards.forEach(card => {
      card.addEventListener('click', (e) => {
        const idx = parseInt(card.getAttribute('data-page-index'), 10);
        if (!isNaN(idx) && onSelectCallback) {
          onSelectCallback(idx);
        }
      });
    });
  }

  /**
   * Switches the UI into the Connected Bento State
   */
  setConnectedState(page, autoReplyState, workspaceId = 'active', onToggleAutoReply, onCopyId, onReset) {
    this.closeModal(true);
    this.updateProgressSteps(3);

    // Update sidebar channel dot to glowing emerald
    if (this.sidebarDot) {
      this.sidebarDot.className = 'w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399] transition-all';
    }

    // Update workspace badge
    if (this.connectedWorkspaceId) {
      this.connectedWorkspaceId.textContent = `workspace_id: ${workspaceId}`;
    }

    // Toggle views
    if (this.unconnectedView) this.unconnectedView.classList.add('hidden');
    if (this.connectedView) this.connectedView.classList.remove('hidden');

    // Reset debugger panel
    if (this.traceIdle) this.traceIdle.classList.remove('hidden');
    if (this.traceSteps) this.traceSteps.classList.add('hidden');

    this.renderConnectedCards(page, autoReplyState, onToggleAutoReply, onCopyId, onReset);
  }

  /**
   * Renders Connected Bento Cards (Facebook Page + Instagram Account / Unlinked fallback)
   */
  renderConnectedCards(page, autoReplyState, onToggleAutoReply, onCopyId, onReset) {
    if (!this.channelCardsGrid || !page) return;

    // Card 1: Facebook Messenger Page Card
    const fbCardHtml = `
      <div class="card-3d bg-[#1A1D24] border border-white/10 rounded-2xl p-6 flex flex-col justify-between gap-6 shadow-elevation-2 relative">
        <div class="flex items-start justify-between gap-4">
          <div class="flex items-center gap-3.5">
            <div class="w-12 h-12 rounded-2xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center text-blue-400 shrink-0">
              <svg class="w-6 h-6" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.477 2 2 6.145 2 11.259c0 2.913 1.454 5.512 3.726 7.21V22l3.405-1.869c.909.252 1.871.388 2.869.388 5.523 0 10-4.145 10-9.26S17.523 2 12 2zm1.004 12.467l-2.548-2.717-4.97 2.717 5.468-5.804 2.61 2.717 4.908-2.717-5.468 5.804z"/></svg>
            </div>
            <div>
              <p class="text-xs font-medium text-zinc-400">Facebook Page</p>
              <h3 class="text-lg font-bold text-white tracking-tight">${this._escape(page.name)}</h3>
            </div>
          </div>
          <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 text-[11px] font-semibold shrink-0">
            <span class="relative flex h-2 w-2">
              <span class="status-pulse-ring absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span class="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
            Webhook Active
          </span>
        </div>

        <!-- Auto-captured Meta Page ID Pill -->
        <div class="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/10">
          <div class="min-w-0">
            <span class="text-[10px] uppercase tracking-wider text-zinc-500 block">Auto-Captured Meta Page ID</span>
            <span class="text-xs font-mono text-zinc-200">${this._escape(page.id)}</span>
          </div>
          <button type="button" id="copy-fb-id-btn" class="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white transition-colors cursor-pointer" title="Copy Page ID">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>
          </button>
        </div>

        <!-- Sara AI Auto-Reply Toggle -->
        <div class="pt-4 border-t border-white/10 flex items-center justify-between">
          <div>
            <p class="text-sm font-semibold text-white">Sara AI Auto-Reply</p>
            <p class="text-xs text-zinc-400">${autoReplyState.fb ? 'Autonomous DM replies enabled' : 'Paused — manual inbox only'}</p>
          </div>
          <button type="button" id="toggle-autoreply-fb-btn" role="switch" aria-checked="${autoReplyState.fb}" class="relative inline-flex h-7 w-12 items-center rounded-full transition-colors cursor-pointer ${autoReplyState.fb ? 'bg-[#FF6B1A] shadow-orange-glow-sm' : 'bg-zinc-700'}">
            <span class="inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${autoReplyState.fb ? 'translate-x-6' : 'translate-x-1'}"></span>
          </button>
        </div>
      </div>
    `;

    // Card 2: Instagram Business Card or Unlinked Fallback
    let igCardHtml = '';
    if (page.igHandle) {
      igCardHtml = `
        <div class="card-3d bg-[#1A1D24] border border-white/10 rounded-2xl p-6 flex flex-col justify-between gap-6 shadow-elevation-2 relative">
          <div class="flex items-start justify-between gap-4">
            <div class="flex items-center gap-3.5">
              <div class="w-12 h-12 rounded-2xl bg-pink-500/15 border border-pink-500/30 flex items-center justify-center text-pink-400 shrink-0">
                <svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="2" width="20" height="20" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg>
              </div>
              <div>
                <p class="text-xs font-medium text-zinc-400">Instagram Business</p>
                <h3 class="text-lg font-bold text-white tracking-tight">${this._escape(page.igHandle)}</h3>
              </div>
            </div>
            <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 text-[11px] font-semibold shrink-0">
              <span class="relative flex h-2 w-2">
                <span class="status-pulse-ring absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span class="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              Webhook Active
            </span>
          </div>

          <!-- Auto-captured IG Account ID Pill -->
          <div class="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/10">
            <div class="min-w-0">
              <span class="text-[10px] uppercase tracking-wider text-zinc-500 block">Auto-Captured Instagram Account ID</span>
              <span class="text-xs font-mono text-zinc-200">${this._escape(page.igId)}</span>
            </div>
            <button type="button" id="copy-ig-id-btn" class="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white transition-colors cursor-pointer" title="Copy Instagram ID">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>
            </button>
          </div>

          <!-- Sara AI Auto-Reply Toggle -->
          <div class="pt-4 border-t border-white/10 flex items-center justify-between">
            <div>
              <p class="text-sm font-semibold text-white">Sara AI Auto-Reply</p>
              <p class="text-xs text-zinc-400">${autoReplyState.ig ? 'Autonomous IG DM replies enabled' : 'Paused — manual inbox only'}</p>
            </div>
            <button type="button" id="toggle-autoreply-ig-btn" role="switch" aria-checked="${autoReplyState.ig}" class="relative inline-flex h-7 w-12 items-center rounded-full transition-colors cursor-pointer ${autoReplyState.ig ? 'bg-[#FF6B1A] shadow-orange-glow-sm' : 'bg-zinc-700'}">
              <span class="inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${autoReplyState.ig ? 'translate-x-6' : 'translate-x-1'}"></span>
            </button>
          </div>
        </div>
      `;
    } else {
      igCardHtml = `
        <div class="card-3d bg-[#1A1D24]/80 border border-dashed border-white/15 rounded-2xl p-6 flex flex-col items-center justify-center text-center gap-3 shadow-elevation-1">
          <div class="w-12 h-12 rounded-2xl bg-zinc-800/80 border border-white/10 flex items-center justify-center text-zinc-500">
            <svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="2" y="2" width="20" height="20" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg>
          </div>
          <div>
            <h4 class="text-sm font-bold text-zinc-200">No Instagram Account Linked</h4>
            <p class="text-xs text-zinc-400 max-w-xs mt-1">
              Meta Graph API did not detect an <code class="font-mono text-zinc-300">instagram_business_account</code> attached to "${this._escape(page.name)}".
            </p>
          </div>
          <button type="button" id="switch-page-with-ig-btn" class="mt-1 px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-orange-400 hover:text-orange-300 transition-colors cursor-pointer">
            Switch to a Page with Instagram
          </button>
        </div>
      `;
    }

    this.channelCardsGrid.innerHTML = fbCardHtml + igCardHtml;

    // Attach card event listeners
    const copyFbBtn = document.getElementById('copy-fb-id-btn');
    if (copyFbBtn && onCopyId) {
      copyFbBtn.addEventListener('click', () => onCopyId(page.id, 'Facebook Page ID'));
    }

    const copyIgBtn = document.getElementById('copy-ig-id-btn');
    if (copyIgBtn && onCopyId && page.igId) {
      copyIgBtn.addEventListener('click', () => onCopyId(page.igId, 'Instagram Account ID'));
    }

    const toggleFbBtn = document.getElementById('toggle-autoreply-fb-btn');
    if (toggleFbBtn && onToggleAutoReply) {
      toggleFbBtn.addEventListener('click', () => onToggleAutoReply('fb'));
    }

    const toggleIgBtn = document.getElementById('toggle-autoreply-ig-btn');
    if (toggleIgBtn && onToggleAutoReply) {
      toggleIgBtn.addEventListener('click', () => onToggleAutoReply('ig'));
    }

    const switchIgBtn = document.getElementById('switch-page-with-ig-btn');
    if (switchIgBtn && onReset) {
      switchIgBtn.addEventListener('click', () => onReset());
    }

    // Initialize 3D perspective tilt & ambient lighting on the newly rendered cards
    init3DEffects();
  }

  setChannelToggleLoading(platformOrId, isLoading) {
    const btn = platformOrId === 'fb' 
      ? document.getElementById('toggle-autoreply-fb-btn')
      : (platformOrId === 'ig' ? document.getElementById('toggle-autoreply-ig-btn') : null);
    if (!btn) return;

    if (isLoading) {
      btn.dataset.loading = 'true';
      btn.disabled = true;
      btn.dataset.originalHtml = btn.innerHTML;
      btn.innerHTML = `
        <span class="inline-flex items-center justify-center w-full h-full">
          <svg class="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
            <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"></path>
          </svg>
        </span>
      `;
    } else {
      btn.dataset.loading = 'false';
      btn.disabled = false;
      if (btn.dataset.originalHtml) {
        btn.innerHTML = btn.dataset.originalHtml;
      }
    }
  }

  /**
   * Resets the interface back to the Unconnected State
   */
  setUnconnectedState() {
    this.updateProgressSteps(1);

    if (this.sidebarDot) {
      this.sidebarDot.className = 'w-2 h-2 rounded-full bg-zinc-600 transition-colors';
    }

    if (this.connectedView) this.connectedView.classList.add('hidden');
    if (this.unconnectedView) this.unconnectedView.classList.remove('hidden');

    if (this.channelCardsGrid) this.channelCardsGrid.innerHTML = '';
    if (this.traceIdle) this.traceIdle.classList.remove('hidden');
    if (this.traceSteps) this.traceSteps.classList.add('hidden');
  }

  /**
   * Runs the 3-stage animated live webhook trace
   */
  runWebhookTrace(page, autoReplyState, workspaceId = '8921', onComplete) {
    if (!this.simulateDmBtn || !page) return;

    this.simulateDmBtn.disabled = true;
    this.simulateDmBtn.classList.add('opacity-60', 'cursor-not-allowed');

    if (this.traceIdle) this.traceIdle.classList.add('hidden');
    if (this.traceSteps) this.traceSteps.classList.remove('hidden');

    if (this.trace1) this.trace1.classList.add('opacity-0');
    if (this.trace2) this.trace2.classList.add('opacity-0');
    if (this.trace3) this.trace3.classList.add('opacity-0');

    const targetId = page.igId || page.id;
    const targetPlatform = page.igId ? 'instagram' : 'page';
    const sampleBuyerMsg = page.sampleBuyerMsg || `Hi! Are you open for orders today at ${page.name || 'your store'}?`;
    const sampleSaraReply = page.sampleSaraReply || `Hello! Thanks for messaging ${page.name || 'us'}. Sara AI is active and happy to help you with your inquiry!`;

    // Stage 1: Incoming Webhook Payload
    const payload = {
      object: targetPlatform,
      entry: [
        {
          id: targetId,
          time: Math.floor(Date.now() / 1000),
          messaging: [
            {
              sender: { id: '998877665544' },
              message: { text: sampleBuyerMsg }
            }
          ]
        }
      ]
    };

    if (this.tracePayloadJson) {
      this.tracePayloadJson.textContent = JSON.stringify(payload, null, 2);
    }

    setTimeout(() => {
      if (this.trace1) this.trace1.classList.remove('opacity-0');
    }, 80);

    // Stage 2: Database Lookup
    setTimeout(() => {
      if (this.traceDbResult) {
        this.traceDbResult.innerHTML = `
          <span class="text-zinc-500">SQL &gt;</span> SELECT workspace_id, page_access_token FROM channels WHERE meta_page_id = <span class="text-orange-400">'${this._escape(targetId)}'</span>;<br>
          <span class="text-emerald-400">MATCHED &gt;</span> workspace_id: <span class="text-white font-semibold">${this._escape(workspaceId)}</span> (${this._escape(page.name)}) | token: <span class="text-zinc-400">EAAGm0PX4ZC...active</span>
        `;
      }
      if (this.trace2) this.trace2.classList.remove('opacity-0');
    }, 520);

    // Stage 3: Sara AI Reply
    setTimeout(() => {
      const isEnabled = page.igId ? autoReplyState.ig : autoReplyState.fb;
      if (this.traceLatency && this.traceAiReply) {
        if (isEnabled) {
          this.traceLatency.textContent = 'Total: 58ms';
          this.traceAiReply.innerHTML = `
            <p class="text-[11px] font-mono text-zinc-400 mb-1.5">Buyer: "${this._escape(sampleBuyerMsg)}"</p>
            <p class="text-white"><span class="text-orange-400 font-semibold">Sara AI:</span> "${this._escape(sampleSaraReply)}"</p>
          `;
        } else {
          this.traceLatency.textContent = 'Skipped (Paused)';
          this.traceAiReply.innerHTML = `
            <p class="text-amber-400 text-xs font-medium">Auto-reply is currently toggled OFF for this channel. Message routed to Live Inbox for manual agent review.</p>
          `;
        }
      }
      if (this.trace3) this.trace3.classList.remove('opacity-0');

      this.simulateDmBtn.disabled = false;
      this.simulateDmBtn.classList.remove('opacity-60', 'cursor-not-allowed');

      if (onComplete) onComplete();
    }, 1050);
  }

  /**
   * Toast notification system matching SYNCORA executive styling
   */
  showToast(message, type = 'info') {
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      container.className = 'fixed bottom-6 right-6 z-50 flex flex-col gap-2.5 pointer-events-none';
      document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    const colors = {
      success: 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300',
      info: 'bg-[#1A1D24]/95 border-white/15 text-zinc-200',
      orange: 'bg-[#FF6B1A]/15 border-[#FF6B1A]/35 text-[#FFA066]',
      error: 'bg-rose-500/15 border-rose-500/30 text-rose-300'
    };

    const dotColor = type === 'success' 
      ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' 
      : (type === 'orange' 
        ? 'bg-[#FF6B1A] shadow-orange-glow-sm' 
        : (type === 'error' ? 'bg-rose-400 shadow-[0_0_8px_#f43f5e]' : 'bg-zinc-400'));

    toast.className = `pointer-events-auto flex items-center gap-2.5 px-4 py-3 rounded-2xl border backdrop-blur-xl text-xs sm:text-sm font-medium shadow-elevation-2 animate-fade-up ${colors[type] || colors.info}`;
    toast.innerHTML = `
      <span class="w-2 h-2 rounded-full ${dotColor} shrink-0"></span>
      <span class="leading-snug">${this._escape(message)}</span>
    `;

    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(6px)';
      toast.style.transition = 'all 0.25s ease';
      setTimeout(() => toast.remove(), 260);
    }, 2800);
  }

  /**
   * Safe HTML escaping helper
   */
  _escape(str) {
    if (str === null || str === undefined) return '';
    const div = document.createElement('div');
    div.textContent = String(str);
    return div.innerHTML;
  }
}
