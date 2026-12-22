/**
 * WorkspaceWizardView.js
 * Pure presentation layer for the Workspace Onboarding Wizard.
 * Renders step progress bar, active step panel, schema-driven brand forms,
 * field errors, and action controls.
 */

import { escapeHtml } from '../utils/sanitize.js';
import { SchemaFormRenderer } from './SchemaFormRenderer.js';
import { BRAND_FORM_LABELS } from '../config/brandFormLabels.js';

export const STEP_DEFINITIONS = [
  { key: 'basics', title: 'Basics', number: 1, icon: 'fa-solid fa-sliders', description: 'Name & currency' },
  { key: 'brand_identity', title: 'Brand Identity', number: 2, icon: 'fa-solid fa-fingerprint', description: 'Voice & persona' },
  { key: 'welcome_message', title: 'Welcome Message', number: 3, icon: 'fa-solid fa-comment-dots', description: 'Initial customer greeting' },
  { key: 'brand_knowledge', title: 'Brand Knowledge', number: 4, icon: 'fa-solid fa-book-open', description: 'Shipping & FAQ policies' },
  { key: 'products', title: 'Products', number: 5, icon: 'fa-solid fa-box-open', description: 'Catalog & active stock' },
  { key: 'review', title: 'Review & Activate', number: 6, icon: 'fa-solid fa-circle-check', description: 'Verification & launch' }
];

export class WorkspaceWizardView {
  constructor() {
    this.container = document.getElementById('section-create-workspace');
    this.callbacks = {};
  }

  /**
   * Renders the complete wizard frame into section-create-workspace
   */
  renderWizard({ currentStep = 'basics', steps = [], isDraft = false, workspaceId = null, model = null, onboardingStatus = null }) {
    if (!this.container) return;

    this.currentStep = currentStep;
    this.workspaceId = workspaceId;
    this.model = model;
    this.onboardingStatus = onboardingStatus || (this.model ? this.model.getOnboardingStatus() : null);

    const stepInfo = STEP_DEFINITIONS.find(s => s.key === currentStep) || STEP_DEFINITIONS[0];
    const statusVal = this.onboardingStatus?.status;
    const isStatusDraft = statusVal === 'draft';
    const isStatusActive = statusVal === 'active';
    this.isDraft = isStatusDraft;

    let statusBadgeHtml = '';
    if (this.workspaceId && isStatusDraft) {
      statusBadgeHtml = `
        <div class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-400 font-medium shadow-elevation-1">
          <span class="w-2 h-2 rounded-full bg-amber-400 animate-pulse"></span>
          <span>Draft Mode</span>
        </div>
      `;
    } else if (this.workspaceId && isStatusActive) {
      statusBadgeHtml = `
        <div class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-400 font-medium shadow-elevation-1">
          <span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
          <span>Active</span>
        </div>
      `;
    } else {
      statusBadgeHtml = `
        <div class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-[#1A1D24] border border-white/10 text-xs text-syncora-silver font-medium shadow-elevation-1">
          <span class="w-2 h-2 rounded-full bg-emerald-400"></span>
          <span>New Workspace</span>
        </div>
      `;
    }

    this.container.innerHTML = `
      <!-- Back Link & Title Header -->
      <div class="flex flex-col gap-2">
        <a href="#workspaces" id="wizard-back-to-workspaces-btn" class="inline-flex items-center gap-2 text-xs font-semibold text-syncora-slate hover:text-white transition w-fit cursor-pointer group">
          <i class="fa-solid fa-arrow-left text-xs transition-transform group-hover:-translate-x-1"></i>
          <span>Back to Workspaces</span>
        </a>
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mt-2">
          <div>
            <h1 class="text-2xl sm:text-3xl font-heading font-extrabold tracking-tight text-white flex items-center gap-3">
              <div class="w-10 h-10 rounded-xl bg-[#222630] border border-white/10 flex items-center justify-center text-[#FF6B1A] shadow-inner shrink-0">
                <i class="fa-solid fa-wand-magic-sparkles text-lg"></i>
              </div>
              <span>${this.workspaceId ? (isStatusDraft ? `Workspace Setup <span class="text-xs font-mono text-syncora-slate font-normal ml-2">#${escapeHtml(this.workspaceId)}</span>` : `Workspace #${escapeHtml(this.workspaceId)}`) : 'Create Workspace'}</span>
            </h1>
            <p class="text-xs sm:text-sm text-syncora-slate mt-1 font-sans">
              Configure brand persona, autonomous AI behavioral rules, and product catalog.
            </p>
          </div>
          <div class="flex items-center gap-2.5">
            ${statusBadgeHtml}
            <div class="hidden sm:inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-[#1A1D24] border border-white/10 text-xs text-syncora-silver font-medium shadow-elevation-1">
              <i class="fa-solid fa-shield-halved text-emerald-400"></i>
              <span>AES-256 Isolation</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Stepper Progress Bar -->
      <div id="wizard-step-bar-root" class="w-full">
        ${this._generateStepBarHtml(currentStep)}
      </div>

      <!-- Main Wizard Bento Card -->
      <div class="bg-[#1A1D24]/95 border border-white/10 border-t border-t-white/20 rounded-3xl p-6 sm:p-10 relative overflow-hidden max-w-4xl shadow-elevation-2 backdrop-blur-sm">
        <!-- Ambient Glow Accent -->
        <div class="absolute -top-24 -right-24 w-80 h-80 bg-[#FF6B1A]/[0.05] rounded-full blur-3xl pointer-events-none"></div>

        <!-- Feedback / Error Banner Container -->
        <div id="wizard-feedback" class="hidden mb-6"></div>

        <!-- Step Content Mount Point -->
        <div id="wizard-step-content-root" class="relative">
          ${this._generateStepContentHtml(currentStep)}
        </div>

        <!-- Wizard Navigation Controls (Footer) -->
        <div class="pt-6 mt-8 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div>
            <button 
              type="button" 
              id="wizard-btn-back"
              class="w-full sm:w-auto px-6 py-2.5 rounded-xl font-semibold bg-[#222630] hover:bg-[#2A2E3B] text-syncora-silver hover:text-white border border-white/10 text-xs sm:text-sm transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <i class="fa-solid fa-arrow-left text-xs"></i>
              <span>${currentStep === 'basics' ? 'Back to Workspaces' : 'Back'}</span>
            </button>
          </div>

          <div class="flex items-center gap-3 w-full sm:w-auto">
            <span class="text-xs text-syncora-slate hidden md:inline font-sans">
              Step ${stepInfo.number} of ${STEP_DEFINITIONS.length}
            </span>
            <button 
              type="button" 
              id="wizard-btn-next"
              class="${this._getNextButtonClass(currentStep)}"
              ${this._isStepNextDisabled(currentStep) ? 'disabled' : ''}
            >
              <span>${currentStep === 'basics' ? (this.isDraft ? 'Continue' : 'Create & Continue') : 'Next'}</span>
              <i class="fa-solid fa-arrow-right text-xs"></i>
            </button>
          </div>
        </div>
      </div>
    `;

    // Populate values after HTML insertion
    this._populateInitialStepValues(currentStep);
    this._bindInternalEvents();
  }

  /**
   * Generates responsive step bar HTML
   */
  _generateStepBarHtml(activeKey) {
    const activeIndex = STEP_DEFINITIONS.findIndex(s => s.key === activeKey);

    return `
      <div class="bg-[#1A1D24]/80 border border-white/10 rounded-2xl p-3 sm:p-4 backdrop-blur-sm overflow-x-auto">
        <ol class="flex items-center min-w-[620px] justify-between gap-2">
          ${STEP_DEFINITIONS.map((step, idx) => {
            const isCurrent = step.key === activeKey;
            const isCompleted = this.model ? this.model.isStepComplete(step.key) : (idx < activeIndex);
            const isClickable = Boolean(this.workspaceId);

            let stateClasses = "border-white/10 bg-[#222630]/60 text-syncora-slate";
            let badgeClasses = "bg-white/5 text-syncora-slate border border-white/10";
            let iconOrNumber = step.number;

            if (isCurrent) {
              stateClasses = "border-[#FF6B1A] bg-[#FF6B1A]/10 text-white shadow-orange-glow-sm";
              badgeClasses = "bg-[#FF6B1A] text-white";
            } else if (isCompleted) {
              stateClasses = "border-emerald-500/30 bg-emerald-500/10 text-emerald-300";
              badgeClasses = "bg-emerald-500 text-white";
              iconOrNumber = '<i class="fa-solid fa-check text-[11px]"></i>';
            }

            return `
              <li class="flex-1 min-w-0">
                <button 
                  type="button"
                  data-step-key="${escapeHtml(step.key)}"
                  class="wizard-step-tab w-full text-left p-2.5 rounded-xl border transition-all flex items-center gap-2.5 ${stateClasses} ${isClickable ? 'cursor-pointer hover:border-white/20' : 'cursor-default'}"
                  ${!isClickable ? 'disabled' : ''}
                >
                  <div class="w-6 h-6 rounded-lg flex items-center justify-center font-heading font-bold text-xs shrink-0 ${badgeClasses}">
                    ${iconOrNumber}
                  </div>
                  <div class="min-w-0 flex-1">
                    <p class="text-xs font-semibold truncate ${isCurrent ? 'text-white' : (isCompleted ? 'text-emerald-300' : 'text-syncora-slate')}">
                      ${escapeHtml(step.title)}
                    </p>
                    <p class="text-[10px] text-syncora-slate truncate hidden xl:block">
                      ${escapeHtml(step.description)}
                    </p>
                  </div>
                </button>
              </li>
            `;
          }).join(`
            <li class="shrink-0 text-white/10 px-1 select-none">
              <i class="fa-solid fa-chevron-right text-[10px]"></i>
            </li>
          `)}
        </ol>
      </div>
    `;
  }

  /**
   * Generates step content HTML based on step key
   */
  _generateStepContentHtml(stepKey) {
    if (stepKey === 'basics') {
      return this._generateBasicsStepHtml();
    }
    if (['brand_identity', 'welcome_message', 'brand_knowledge'].includes(stepKey)) {
      return this._generateBrandStepHtml(stepKey);
    }
    return this._generatePlaceholderStepHtml(stepKey);
  }

  /**
   * Step 1: Basics Form HTML
   */
  _generateBasicsStepHtml() {
    return `
      <form id="wizard-form-basics" class="space-y-6" autocomplete="off">
        <div class="flex items-center justify-between pb-2 border-b border-white/5">
          <div>
            <h2 class="text-lg font-heading font-bold text-white flex items-center gap-2">
              <i class="fa-solid fa-sliders text-[#FF6B1A] text-sm"></i>
              <span>Store Basics</span>
            </h2>
            <p class="text-xs text-syncora-slate mt-0.5 font-sans">Primary workspace identifier, commercial service model, and settlement currency.</p>
          </div>
          <span class="text-xs font-mono text-syncora-slate px-2.5 py-1 rounded-lg bg-[#222630] border border-white/10">Step 1 / 6</span>
        </div>

        <!-- Field 1: Workspace Name -->
        <div>
          <label for="wizard-workspace-name" class="block text-xs font-semibold uppercase tracking-wider text-syncora-silver mb-2">
            Workspace Name <span class="text-rose-400 font-bold">*</span>
          </label>
          <div class="relative">
            <div class="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-syncora-slate">
              <i class="fa-solid fa-briefcase text-xs"></i>
            </div>
            <input 
              type="text" 
              id="wizard-workspace-name" 
              name="name" 
              required 
              dir="auto"
              placeholder="e.g. Luxe Apparel Store" 
              class="w-full bg-[#222630] border border-white/10 rounded-xl pl-9 pr-4 py-3 text-sm text-white placeholder-syncora-slate focus:outline-none focus:border-[#FF6B1A] focus:ring-1 focus:ring-[#FF6B1A] transition shadow-inner font-sans"
            >
          </div>
          <p class="text-[11px] text-syncora-slate mt-1.5 font-sans">Brand or storefront name for customer-facing Sara AI conversations.</p>
        </div>

        <!-- 2-Column Row: Service Type & Currency -->
        <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
          <!-- Field 2: Service Type Dropdown (Fixed to product_based for now) -->
          <div>
            <label for="wizard-workspace-service-type" class="block text-xs font-semibold uppercase tracking-wider text-syncora-silver mb-2 flex items-center justify-between">
              <span>Service Type <span class="text-rose-400 font-bold">*</span></span>
              <span class="text-[10px] lowercase font-normal text-amber-400/90 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">fixed in v1</span>
            </label>
            <div class="relative">
              <div class="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-syncora-slate">
                <i class="fa-solid fa-shapes text-xs"></i>
              </div>
              <select 
                id="wizard-workspace-service-type" 
                name="serviceType" 
                disabled
                class="w-full bg-[#1e2129] border border-white/10 rounded-xl pl-9 pr-8 py-3 text-sm text-zinc-300 opacity-90 appearance-none cursor-not-allowed shadow-inner font-sans"
              >
                <option value="product_based" selected>Product-Based Commerce</option>
              </select>
              <div class="absolute inset-y-0 right-0 pr-3.5 flex items-center pointer-events-none text-syncora-slate">
                <i class="fa-solid fa-lock text-xs"></i>
              </div>
            </div>
            <p class="text-[11px] text-syncora-slate mt-1.5 font-sans">Defines AI checkout flows. Product commerce is currently supported.</p>
          </div>

          <!-- Field 3: Currency Code Dropdown -->
          <div>
            <label for="wizard-workspace-currency" class="block text-xs font-semibold uppercase tracking-wider text-syncora-silver mb-2">
              Currency Code <span class="text-rose-400 font-bold">*</span>
            </label>
            <div class="relative">
              <div class="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-syncora-slate">
                <i class="fa-solid fa-coins text-xs"></i>
              </div>
              <select 
                id="wizard-workspace-currency" 
                name="currencyCode" 
                required 
                class="w-full bg-[#222630] border border-white/10 rounded-xl pl-9 pr-8 py-3 text-sm text-white focus:outline-none focus:border-[#FF6B1A] focus:ring-1 focus:ring-[#FF6B1A] transition appearance-none cursor-pointer shadow-inner font-sans"
              >
                <option value="" disabled selected>Select currency...</option>
                <option value="EGP">EGP - Egyptian Pound (E£)</option>
                <option value="USD">USD - US Dollar ($)</option>
                <option value="SAR">SAR - Saudi Riyal (﷼)</option>
              </select>
              <div class="absolute inset-y-0 right-0 pr-3.5 flex items-center pointer-events-none text-syncora-slate">
                <i class="fa-solid fa-chevron-down text-xs"></i>
              </div>
            </div>
            <p class="text-[11px] text-syncora-slate mt-1.5 font-sans">Primary currency for product pricing, carts, and order checkout.</p>
          </div>
        </div>
      </form>
    `;
  }

  /**
   * Generates Schema-Driven Brand Form Step HTML
   */
  _generateBrandStepHtml(stepKey) {
    const stepInfo = STEP_DEFINITIONS.find(s => s.key === stepKey) || {
      title: 'Brand Settings',
      number: 2,
      icon: 'fa-solid fa-sliders',
      description: 'Configure brand rules.'
    };

    const def = this.model ? this.model.getDefinition(stepKey) : null;
    const savedData = this.model ? (this.model.getSectionData(stepKey) || {}) : {};

    let schemaFormHtml = '';
    if (def && def.input_schema) {
      schemaFormHtml = SchemaFormRenderer.render(def.input_schema, savedData, {
        idPrefix: `wizard-${stepKey}`,
        labels: BRAND_FORM_LABELS
      });
    } else {
      schemaFormHtml = `
        <div class="p-6 rounded-2xl bg-[#222630]/30 border border-white/10 text-center">
          <p class="text-xs text-syncora-slate font-sans">No configuration schema found for this section.</p>
        </div>
      `;
    }

    return `
      <form id="wizard-form-${escapeHtml(stepKey)}" class="space-y-6" autocomplete="off">
        <div class="flex items-center justify-between pb-2 border-b border-white/5">
          <div>
            <h2 class="text-lg font-heading font-bold text-white flex items-center gap-2">
              <i class="${escapeHtml(stepInfo.icon)} text-[#FF6B1A] text-sm"></i>
              <span>${escapeHtml(stepInfo.title)}</span>
            </h2>
            <p class="text-xs text-syncora-slate mt-0.5 font-sans">${escapeHtml(stepInfo.description)}</p>
          </div>
          <span class="text-xs font-mono text-syncora-slate px-2.5 py-1 rounded-lg bg-[#222630] border border-white/10">
            Step ${stepInfo.number} / ${STEP_DEFINITIONS.length}
          </span>
        </div>

        <div class="brand-schema-form-root space-y-5">
          ${schemaFormHtml}
        </div>
      </form>
    `;
  }

  /**
   * Placeholder Panels for Steps 5 (products) & 6 (review)
   */
  _generatePlaceholderStepHtml(stepKey) {
    const step = STEP_DEFINITIONS.find(s => s.key === stepKey) || {
      title: 'Configuration',
      number: 5,
      icon: 'fa-solid fa-layer-group'
    };

    return `
      <div class="py-8 px-4 sm:p-10 rounded-2xl bg-[#222630]/40 border border-white/5 text-center space-y-5 animate-in fade-in duration-200">
        <div class="w-16 h-16 rounded-2xl bg-[#222630] border border-white/10 text-[#FF6B1A] flex items-center justify-center mx-auto text-2xl shadow-inner">
          <i class="${escapeHtml(step.icon)}"></i>
        </div>

        <div class="space-y-2 max-w-md mx-auto">
          <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-[11px] font-semibold text-syncora-silver">
            <span>Step ${step.number} of ${STEP_DEFINITIONS.length}</span>
            <span class="text-zinc-600">•</span>
            <span class="text-[#FF6B1A]">${escapeHtml(step.title)}</span>
          </div>
          <h2 class="text-2xl font-heading font-extrabold text-white tracking-tight">
            Coming in the next update
          </h2>
          <p class="text-xs sm:text-sm text-syncora-slate leading-relaxed font-sans">
            Configuration for <span class="text-white font-medium">${escapeHtml(step.title)}</span> will be activated in Phase 4.3.
          </p>
        </div>

        <div class="pt-2">
          <div class="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1A1D24] border border-white/10 text-xs text-syncora-slate">
            <i class="fa-solid fa-lock text-zinc-500 text-xs"></i>
            <span>Next step is disabled until form fields are activated</span>
          </div>
        </div>
      </div>
    `;
  }

  _isStepNextDisabled(stepKey) {
    return stepKey === 'products' || stepKey === 'review';
  }

  _getNextButtonClass(currentStep) {
    if (currentStep === 'basics' || ['brand_identity', 'welcome_message', 'brand_knowledge'].includes(currentStep)) {
      return "w-full sm:w-auto px-7 py-2.5 rounded-xl font-semibold bg-[#FF6B1A] hover:bg-[#E55A0E] text-white text-xs sm:text-sm transition-all shadow-orange-glow-sm hover:shadow-orange-glow active:scale-[0.98] flex items-center justify-center gap-2 cursor-pointer";
    }
    return "w-full sm:w-auto px-7 py-2.5 rounded-xl font-semibold bg-[#222630] text-syncora-slate opacity-40 cursor-not-allowed border border-white/10 text-xs sm:text-sm transition-all flex items-center justify-center gap-2";
  }

  _populateInitialStepValues(stepKey) {
    if (stepKey === 'basics') {
      const ws = this.model?.getWorkspace();
      if (ws) {
        this.setBasicsValues({ name: ws.name || '', currencyCode: ws.currencyCode || '' });
      }
    } else if (['brand_identity', 'welcome_message', 'brand_knowledge'].includes(stepKey)) {
      const formEl = document.getElementById(`wizard-form-${stepKey}`);
      const def = this.model?.getDefinition(stepKey);
      const savedData = this.model?.getSectionData(stepKey) || {};
      if (formEl && def?.input_schema) {
        SchemaFormRenderer.populate(formEl, def.input_schema, savedData, { idPrefix: `wizard-${stepKey}` });
      }
    }
  }

  _bindInternalEvents() {
    // Back to workspaces link
    const backLink = document.getElementById('wizard-back-to-workspaces-btn');
    if (backLink && !backLink.dataset.bound) {
      backLink.dataset.bound = '1';
      backLink.addEventListener('click', () => {
        // Allow default hash navigation to #workspaces
      });
    }

    // Back button (bind only once per element across re-renders)
    const backBtn = document.getElementById('wizard-btn-back');
    if (backBtn && this.callbacks.onBack && !backBtn.dataset.bound) {
      backBtn.dataset.bound = '1';
      backBtn.addEventListener('click', (e) => {
        e.preventDefault();
        this.callbacks.onBack();
      });
    }

    // Next button (bind only once per element across re-renders)
    const nextBtn = document.getElementById('wizard-btn-next');
    if (nextBtn && this.callbacks.onNext && !nextBtn.dataset.bound) {
      nextBtn.dataset.bound = '1';
      nextBtn.addEventListener('click', (e) => {
        e.preventDefault();
        if (nextBtn.disabled || nextBtn.dataset.loading) return;
        this.callbacks.onNext();
      });
    }

    // Basics form submit
    const basicsForm = document.getElementById('wizard-form-basics');
    if (basicsForm && this.callbacks.onBasicsSubmit) {
      basicsForm.addEventListener('submit', (e) => {
        e.preventDefault();
        this.callbacks.onBasicsSubmit();
      });
    }

    // Brand form submit
    if (['brand_identity', 'welcome_message', 'brand_knowledge'].includes(this.currentStep)) {
      const brandForm = document.getElementById(`wizard-form-${this.currentStep}`);
      if (brandForm && this.callbacks.onNext) {
        brandForm.addEventListener('submit', (e) => {
          e.preventDefault();
          this.callbacks.onNext();
        });
      }
    }

    // Step content root delegated events (Repeater Add/Remove & live char counters)
    const stepContentRoot = document.getElementById('wizard-step-content-root');
    if (stepContentRoot) {
      SchemaFormRenderer.bindEvents(stepContentRoot, {
        onChange: (e) => {
          if (e && e.target) {
            const target = e.target;
            target.classList.remove('border-rose-500', 'focus:border-rose-500', 'focus:ring-rose-500');
            const dataPath = target.dataset.path;
            if (dataPath) {
              const safeKey = dataPath.replace(/[^a-zA-Z0-9_-]/g, '-');
              const err = this.container.querySelector(`.field-error-${safeKey}`);
              if (err) err.remove();
            }
          }
        }
      });
    }

    // Real-time validation for basics form
    const nameInput = document.getElementById('wizard-workspace-name');
    const currencySelect = document.getElementById('wizard-workspace-currency');
    if (nameInput && currencySelect && this.callbacks.onBasicsChange) {
      nameInput.addEventListener('input', () => this.callbacks.onBasicsChange());
      currencySelect.addEventListener('change', () => this.callbacks.onBasicsChange());
    }

    // Step bar tabs click
    const stepTabs = this.container.querySelectorAll('.wizard-step-tab');
    stepTabs.forEach(tab => {
      tab.addEventListener('click', (e) => {
        e.preventDefault();
        const stepKey = tab.dataset.stepKey;
        if (stepKey && this.callbacks.onStepClick) {
          this.callbacks.onStepClick(stepKey);
        }
      });
    });
  }

  /**
   * Re-renders just the step content and step bar without recreating the outer frame
   */
  renderStep(stepKey, options = {}) {
    this.currentStep = stepKey;
    if (options.model) this.model = options.model;
    if (options.workspaceId !== undefined) this.workspaceId = options.workspaceId;

    const stepBarRoot = document.getElementById('wizard-step-bar-root');
    if (stepBarRoot) {
      stepBarRoot.innerHTML = this._generateStepBarHtml(stepKey);
    }

    const stepContentRoot = document.getElementById('wizard-step-content-root');
    if (stepContentRoot) {
      stepContentRoot.innerHTML = this._generateStepContentHtml(stepKey);
    }

    // Populate values after insertion
    this._populateInitialStepValues(stepKey);

    const nextBtn = document.getElementById('wizard-btn-next');
    if (nextBtn) {
      nextBtn.className = this._getNextButtonClass(stepKey);
      nextBtn.disabled = this._isStepNextDisabled(stepKey);
      const labelSpan = nextBtn.querySelector('span');
      if (labelSpan) {
        labelSpan.textContent = stepKey === 'basics' ? (this.isDraft ? 'Continue' : 'Create & Continue') : 'Next';
      }
    }

    const backBtn = document.getElementById('wizard-btn-back');
    if (backBtn) {
      const labelSpan = backBtn.querySelector('span');
      if (labelSpan) {
        labelSpan.textContent = stepKey === 'basics' ? 'Back to Workspaces' : 'Back';
      }
    }

    this._bindInternalEvents();
    this.clearFeedback();
    this.clearFieldErrors();
  }

  /**
   * Helper: shows friendly 404 / Non-owner not found message
   */
  renderNotFound(message) {
    if (!this.container) return;

    this.container.innerHTML = `
      <div class="flex flex-col gap-2">
        <a href="#workspaces" class="inline-flex items-center gap-2 text-xs font-semibold text-syncora-slate hover:text-white transition w-fit cursor-pointer group">
          <i class="fa-solid fa-arrow-left text-xs transition-transform group-hover:-translate-x-1"></i>
          <span>Back to Workspaces</span>
        </a>
      </div>

      <div class="bg-[#1A1D24]/95 border border-white/10 border-t border-t-white/20 rounded-3xl p-8 sm:p-12 text-center max-w-xl mx-auto space-y-5 shadow-elevation-2 backdrop-blur-sm mt-4">
        <div class="w-14 h-14 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400 mx-auto text-xl shadow-inner">
          <i class="fa-solid fa-triangle-exclamation"></i>
        </div>

        <div class="space-y-1.5">
          <h2 class="text-xl font-heading font-extrabold text-white">Workspace Draft Not Found</h2>
          <p class="text-xs sm:text-sm text-syncora-slate font-sans leading-relaxed">
            ${escapeHtml(message || "This workspace does not exist or you do not have permission to access it.")}
          </p>
        </div>

        <div class="pt-2">
          <a 
            href="#workspaces" 
            class="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl font-semibold bg-[#222630] hover:bg-[#2A2E3B] text-white text-xs transition border border-white/10"
          >
            <i class="fa-solid fa-arrow-left text-xs"></i>
            <span>Return to Workspaces</span>
          </a>
        </div>
      </div>
    `;
  }

  renderLoading(message = "Loading...") {
    if (!this.container) return;

    this.container.innerHTML = `
      <div class="bg-[#1A1D24]/95 border border-white/10 rounded-3xl p-12 text-center max-w-md mx-auto space-y-4 shadow-elevation-2 backdrop-blur-sm mt-12">
        <div class="w-12 h-12 rounded-2xl bg-[#222630] border border-white/10 flex items-center justify-center text-[#FF6B1A] mx-auto text-xl animate-spin">
          <i class="fa-solid fa-circle-notch"></i>
        </div>
        <p class="text-xs sm:text-sm font-medium text-syncora-silver font-sans">${escapeHtml(message)}</p>
      </div>
    `;
  }

  showFeedback({ type = 'error', message = '' }) {
    const fb = document.getElementById('wizard-feedback');
    if (!fb) return;

    fb.classList.remove('hidden');
    if (type === 'success') {
      fb.className = "mb-6 px-4 py-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center gap-3";
      fb.innerHTML = `
        <i class="fa-solid fa-circle-check text-emerald-400 shrink-0"></i>
        <span class="text-xs font-semibold text-emerald-300 font-sans">${escapeHtml(message)}</span>
      `;
    } else {
      fb.className = "mb-6 px-4 py-3 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center gap-3";
      fb.innerHTML = `
        <i class="fa-solid fa-circle-exclamation text-rose-400 shrink-0"></i>
        <span class="text-xs font-semibold text-rose-300 font-sans">${escapeHtml(message)}</span>
      `;
    }
  }

  clearFeedback() {
    const fb = document.getElementById('wizard-feedback');
    if (fb) {
      fb.classList.add('hidden');
      fb.innerHTML = '';
    }
  }

  renderFieldError(fieldId, errorMessage) {
    if (!this.container) return;

    // Search by data-path, ID, name, or container attribute
    let field = this.container.querySelector(`[data-path="${fieldId}"]`);
    if (!field) {
      field = document.getElementById(fieldId) || this.container.querySelector(`[name="${fieldId}"]`);
    }
    if (!field) {
      field = this.container.querySelector(`[data-path-group="${fieldId}"], [data-array-path="${fieldId}"], [data-object-path="${fieldId}"]`);
    }
    if (!field) return;

    if (field.matches('input, select, textarea')) {
      field.classList.add('border-rose-500', 'focus:border-rose-500', 'focus:ring-rose-500');
    }

    const safeKey = String(fieldId).replace(/[^a-zA-Z0-9_-]/g, '-');
    const existing = this.container.querySelectorAll(`.field-error-${safeKey}`);
    existing.forEach(el => el.remove());

    const errorEl = document.createElement('p');
    errorEl.className = `field-error field-error-${safeKey} text-xs text-rose-400 mt-1 font-sans flex items-center gap-1.5`;
    errorEl.innerHTML = `<i class="fa-solid fa-circle-exclamation text-[10px]"></i> <span>${escapeHtml(errorMessage)}</span>`;

    if (field.parentElement && field.parentElement.classList.contains('relative')) {
      field.parentElement.insertAdjacentElement('afterend', errorEl);
    } else {
      field.insertAdjacentElement('afterend', errorEl);
    }
  }

  clearFieldErrors() {
    if (!this.container) return;

    const errorEls = this.container.querySelectorAll('.field-error');
    errorEls.forEach(el => el.remove());

    const inputs = this.container.querySelectorAll('input, select, textarea');
    inputs.forEach(input => {
      input.classList.remove('border-rose-500', 'focus:border-rose-500', 'focus:ring-rose-500');
    });
  }

  setLoading(isLoading, text = "Saving...") {
    const nextBtn = document.getElementById('wizard-btn-next');
    if (!nextBtn) return;

    if (isLoading) {
      nextBtn.disabled = true;
      nextBtn.dataset.loading = "true";
      nextBtn.classList.add('opacity-80', 'cursor-wait');
      nextBtn.innerHTML = `
        <svg class="animate-spin h-3.5 w-3.5 text-white" fill="none" viewBox="0 0 24 24">
          <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
          <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
        </svg>
        <span>${escapeHtml(text)}</span>
      `;
    } else {
      delete nextBtn.dataset.loading;
      nextBtn.disabled = this._isStepNextDisabled(this.currentStep);
      nextBtn.classList.remove('opacity-80', 'cursor-wait');
      nextBtn.className = this._getNextButtonClass(this.currentStep);
      nextBtn.innerHTML = `
        <span>${this.currentStep === 'basics' ? (this.isDraft ? 'Continue' : 'Create & Continue') : 'Next'}</span>
        <i class="fa-solid fa-arrow-right text-xs"></i>
      `;
    }
  }

  getBasicsName() {
    const el = document.getElementById('wizard-workspace-name');
    return el ? el.value : '';
  }

  getBasicsCurrency() {
    const el = document.getElementById('wizard-workspace-currency');
    return el ? el.value : '';
  }

  setBasicsValues({ name = '', currencyCode = '' }) {
    const nameEl = document.getElementById('wizard-workspace-name');
    if (nameEl) nameEl.value = name;

    const currencyEl = document.getElementById('wizard-workspace-currency');
    if (currencyEl) currencyEl.value = currencyCode;
  }

  bindCallbacks({ onBack, onNext, onBasicsSubmit, onBasicsChange, onStepClick }) {
    this.callbacks = {
      onBack,
      onNext,
      onBasicsSubmit,
      onBasicsChange,
      onStepClick
    };
  }
}
