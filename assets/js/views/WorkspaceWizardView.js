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
  renderWizard({ currentStep = 'basics', steps = [], isDraft = false, workspaceId = null, model = null, onboardingStatus = null, mode = 'create' }) {
    if (!this.container) return;

    this.currentStep = currentStep;
    this.workspaceId = workspaceId;
    this.model = model;
    this.mode = mode || 'create';
    this.onboardingStatus = onboardingStatus || (this.model ? this.model.getOnboardingStatus() : null);

    const stepInfo = STEP_DEFINITIONS.find(s => s.key === currentStep) || STEP_DEFINITIONS[0];
    const statusVal = this.onboardingStatus?.status || this.model?.getWorkspace()?.status;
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
          <span>${this.mode === 'edit' ? 'Back to Workspace' : 'Back to Workspaces'}</span>
        </a>
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mt-2">
          <div>
            <h1 class="text-2xl sm:text-3xl font-heading font-extrabold tracking-tight text-white flex items-center gap-3">
              <div class="w-10 h-10 rounded-xl bg-[#222630] border border-white/10 flex items-center justify-center text-[#FF6B1A] shadow-inner shrink-0">
                <i class="fa-solid fa-wand-magic-sparkles text-lg"></i>
              </div>
              <span id="wizard-header-title"></span>
            </h1>
            <p class="text-xs sm:text-sm text-syncora-slate mt-1 font-sans">
              ${this.mode === 'edit' ? 'Update brand persona, autonomous AI behavioral rules, and product catalog.' : 'Configure brand persona, autonomous AI behavioral rules, and product catalog.'}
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

        ${isStatusActive ? `
          <div id="wizard-active-live-note" class="mb-6 p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs flex items-center gap-2.5">
            <i class="fa-solid fa-triangle-exclamation text-amber-400 text-sm shrink-0"></i>
            <span>Changes apply to Sara's replies right away.</span>
          </div>
        ` : ''}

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
              <span>${currentStep === 'basics' ? (this.mode === 'edit' ? 'Back to Workspace' : 'Back to Workspaces') : 'Back'}</span>
            </button>
          </div>

          <div class="flex items-center gap-3 w-full sm:w-auto">
            <span id="wizard-step-counter" class="text-xs text-syncora-slate hidden md:inline font-sans">
              Step ${stepInfo.number} of ${STEP_DEFINITIONS.length}
            </span>
            <button 
              type="button" 
              id="wizard-btn-next"
              class="${this._getNextButtonClass(currentStep)}"
              ${this._isStepNextDisabled(currentStep) ? 'disabled' : ''}
            >
              <span>${currentStep === 'basics' ? (this.isDraft || this.mode === 'edit' ? 'Continue' : 'Create & Continue') : 'Next'}</span>
              <i class="fa-solid fa-arrow-right text-xs"></i>
            </button>
          </div>
        </div>
      </div>
    `;

    // Populate values after HTML insertion
    const headerTitleEl = document.getElementById('wizard-header-title');
    if (headerTitleEl) {
      if (this.mode === 'edit') {
        const wsName = this.model?.getWorkspace()?.name || (this.workspaceId ? `Workspace #${this.workspaceId}` : '');
        headerTitleEl.textContent = wsName ? `Edit Workspace — ${wsName}` : 'Edit Workspace';
      } else if (this.workspaceId) {
        headerTitleEl.textContent = isStatusDraft ? `Workspace Setup #${this.workspaceId}` : `Workspace #${this.workspaceId}`;
      } else {
        headerTitleEl.textContent = 'Create Workspace';
      }
    }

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
    if (stepKey === 'products') {
      return this._generateProductsStepHtml();
    }
    if (stepKey === 'review') {
      return this._generateReviewStepHtml();
    }
    return '';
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
   * Step 5: Products & Inventory HTML
   */
  _generateProductsStepHtml() {
    const products = this.model?.getProducts() || [];
    const stats = this.model?.getProductStats() || { totalProducts: 0, activeWithStock: 0, totalStock: 0 };
    const checks = this.model?.getOnboardingStatus()?.checks;
    const productsOk = Boolean(checks?.products?.ok);
    const currency = this.model?.getWorkspace()?.currencyCode || 'USD';

    let tableRowsHtml = '';
    if (products.length > 0) {
      tableRowsHtml = products.map((p, idx) => {
        const variants = p.productVariants || p.product_variants || [];
        const vCount = variants.length;
        let pStock = 0;
        variants.forEach(v => {
          pStock += (typeof v.stock === 'number' ? v.stock : (parseInt(v.stock, 10) || 0));
        });
        const hasStock = pStock > 0;
        const priceNum = typeof p.price === 'number' ? p.price : (parseFloat(p.price) || 0);

        return `
          <tr class="transition hover:bg-white/5">
            <td class="py-3 px-4 font-semibold text-white">
              ${escapeHtml(p.name)}
            </td>
            <td class="py-3 px-3 text-syncora-slate">
              ${vCount} ${vCount === 1 ? 'variant' : 'variants'}
            </td>
            <td class="py-3 px-3 font-mono text-zinc-300">
              ${priceNum.toFixed(2)} ${escapeHtml(currency)}
            </td>
            <td class="py-3 px-3 font-mono text-white">
              ${pStock}
            </td>
            <td class="py-3 px-4 text-right">
              ${hasStock ? `
                <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[11px] font-semibold">
                  <i class="fa-solid fa-circle text-[6px]"></i> In Stock
                </span>
              ` : `
                <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-zinc-800 text-zinc-400 border border-white/10 text-[11px] font-semibold">
                  Out of Stock
                </span>
              `}
            </td>
          </tr>
        `;
      }).join('');
    }

    return `
      <div class="space-y-6">
        <div class="flex items-center justify-between pb-2 border-b border-white/5">
          <div>
            <h2 class="text-lg font-heading font-bold text-white flex items-center gap-2">
              <i class="fa-solid fa-boxes-stacked text-[#FF6B1A] text-sm"></i>
              <span>Products & Inventory</span>
            </h2>
            <p class="text-xs text-syncora-slate mt-0.5 font-sans">Add products with active variant stock to power Sara AI's product recommendations and checkout.</p>
          </div>
          <span class="text-xs font-mono text-syncora-slate px-2.5 py-1 rounded-lg bg-[#222630] border border-white/10">Step 5 / 6</span>
        </div>

        <!-- Inventory Summary Card -->
        <div class="p-4 sm:p-5 rounded-2xl bg-[#222630]/90 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div class="flex items-center gap-3.5">
            <div class="w-11 h-11 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-[#FF6B1A] text-base shrink-0">
              <i class="fa-solid fa-warehouse"></i>
            </div>
            <div>
              <div class="flex items-center gap-2">
                <span class="text-sm font-bold text-white font-mono">${stats.activeWithStock}</span>
                <span class="text-xs font-semibold text-white">${stats.activeWithStock === 1 ? 'product' : 'products'} with stock</span>
                ${productsOk ? `
                  <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[10px] font-semibold">
                    <i class="fa-solid fa-check text-[8px]"></i> Ready
                  </span>
                ` : ''}
              </div>
              <p class="text-xs text-syncora-slate font-sans mt-0.5">${stats.totalProducts} total catalog products · ${stats.totalStock} total available units</p>
            </div>
          </div>
          <button type="button" id="wizard-btn-add-product" class="px-5 py-2.5 rounded-xl bg-[#FF6B1A] hover:bg-[#E55A0E] text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition shadow-orange-glow-sm shrink-0">
            <i class="fa-solid fa-plus text-xs"></i>
            <span>Add Product</span>
          </button>
        </div>

        <!-- Readiness Banner -->
        ${!productsOk ? `
          <div id="wizard-products-warning-banner" class="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs flex items-center gap-2.5">
            <i class="fa-solid fa-triangle-exclamation text-amber-400 text-sm shrink-0"></i>
            <span>Add at least one product with stock to continue</span>
          </div>
        ` : `
          <div class="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-xs flex items-center gap-2.5">
            <i class="fa-solid fa-circle-check text-emerald-400 text-sm shrink-0"></i>
            <span>Product inventory requirement satisfied. You can continue to Review & Activate.</span>
          </div>
        `}

        <!-- Compact Product Creation Form (In-wizard fallback/quick form) -->
        <div id="wizard-compact-product-form-container" class="hidden p-5 sm:p-6 rounded-2xl bg-[#1A1D24] border border-[#FF6B1A]/30 space-y-5 animate-in fade-in duration-200 shadow-xl">
          <div class="flex items-center justify-between pb-3 border-b border-white/10">
            <div class="flex items-center gap-2.5">
              <div class="w-8 h-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-[#FF6B1A] text-xs">
                <i class="fa-solid fa-cube"></i>
              </div>
              <div>
                <h3 class="text-sm font-bold text-white">Add New Product</h3>
                <p class="text-[11px] text-syncora-slate">Define core details and variant inventory for this workspace.</p>
              </div>
            </div>
            <button type="button" id="wizard-btn-cancel-compact-product" class="text-zinc-400 hover:text-white p-1.5 rounded-lg hover:bg-white/5 transition cursor-pointer" aria-label="Cancel">
              <i class="fa-solid fa-xmark text-sm"></i>
            </button>
          </div>

          <div id="wizard-compact-product-feedback" class="hidden text-xs py-2 px-3 rounded-lg"></div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label for="wizard-product-name" class="block text-xs font-semibold uppercase tracking-wider text-syncora-silver mb-1.5">
                Product Name <span class="text-rose-400">*</span>
              </label>
              <input 
                type="text" 
                id="wizard-product-name" 
                dir="auto" 
                placeholder="e.g. Classic Oxford Shirt" 
                class="w-full bg-[#141417] border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-[#FF6B1A] transition" 
                required 
              />
            </div>
            <div>
              <label for="wizard-product-price" class="block text-xs font-semibold uppercase tracking-wider text-syncora-silver mb-1.5">
                Base Price (${escapeHtml(currency)}) <span class="text-rose-400">*</span>
              </label>
              <input 
                type="number" 
                id="wizard-product-price" 
                step="0.01" 
                min="0" 
                placeholder="29.99" 
                class="w-full bg-[#141417] border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono placeholder-zinc-500 focus:outline-none focus:border-[#FF6B1A] transition" 
                required 
              />
            </div>
          </div>

          <div>
            <label for="wizard-product-description" class="block text-xs font-semibold uppercase tracking-wider text-syncora-silver mb-1.5">
              Description <span class="text-zinc-500 text-[10px] font-normal">(Optional)</span>
            </label>
            <textarea 
              id="wizard-product-description" 
              dir="auto" 
              rows="2" 
              placeholder="Short product overview for Sara AI recommendations..." 
              class="w-full bg-[#141417] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-[#FF6B1A] transition"
            ></textarea>
          </div>

          <div>
            <label for="wizard-product-options" class="block text-xs font-semibold uppercase tracking-wider text-syncora-silver mb-1.5">
              Option Names <span class="text-zinc-500 text-[10px] font-normal">(e.g. Size, Color — comma separated, or leave blank)</span>
            </label>
            <input 
              type="text" 
              id="wizard-product-options" 
              dir="auto" 
              placeholder="Size, Color" 
              class="w-full bg-[#141417] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-[#FF6B1A] transition" 
            />
          </div>

          <!-- Variants Table -->
          <div class="space-y-2">
            <div class="flex items-center justify-between">
              <label class="block text-xs font-semibold uppercase tracking-wider text-syncora-silver">
                Variants Matrix <span class="text-rose-400">*</span>
              </label>
              <button type="button" id="wizard-btn-add-variant-row" class="text-xs text-[#FF6B1A] hover:text-[#E55A0E] font-semibold flex items-center gap-1 cursor-pointer">
                <i class="fa-solid fa-plus text-[10px]"></i>
                <span>Add Variant</span>
              </button>
            </div>

            <div class="border border-white/10 rounded-xl overflow-hidden bg-[#141417]/80">
              <table class="w-full text-left border-collapse" id="wizard-compact-variants-table">
                <thead>
                  <tr class="border-b border-white/10 text-[10px] font-bold uppercase text-syncora-slate bg-[#1A1D24]">
                    <th class="py-2.5 px-3">Option Value(s)</th>
                    <th class="py-2.5 px-3 w-32">Price (${escapeHtml(currency)})</th>
                    <th class="py-2.5 px-3 w-28">Stock</th>
                    <th class="py-2.5 px-2 w-10 text-right"></th>
                  </tr>
                </thead>
                <tbody id="wizard-compact-variants-tbody" class="divide-y divide-white/5 text-xs">
                  <!-- Dynamically populated rows -->
                </tbody>
              </table>
            </div>
          </div>

          <div class="flex items-center justify-end gap-3 pt-3 border-t border-white/10">
            <button type="button" id="wizard-btn-cancel-add-product" class="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-zinc-300 text-xs font-semibold transition cursor-pointer">
              Cancel
            </button>
            <button type="button" id="wizard-btn-save-compact-product" class="px-6 py-2 rounded-xl bg-[#FF6B1A] hover:bg-[#E55A0E] text-white text-xs font-semibold transition cursor-pointer flex items-center gap-2 shadow-orange-glow-sm">
              <i class="fa-solid fa-check text-xs"></i>
              <span>Save Product</span>
            </button>
          </div>
        </div>

        <!-- Products List Table or Empty State -->
        ${products.length === 0 ? `
          <div class="py-12 px-6 rounded-2xl bg-[#222630]/30 border border-white/5 text-center space-y-3">
            <div class="w-12 h-12 rounded-2xl bg-[#222630] border border-white/10 text-zinc-500 flex items-center justify-center mx-auto text-xl shadow-inner">
              <i class="fa-solid fa-box-open"></i>
            </div>
            <div class="space-y-1">
              <h4 class="text-sm font-bold text-white">No products added yet</h4>
              <p class="text-xs text-syncora-slate max-w-sm mx-auto font-sans">Click Add Product above to configure your first product and variant inventory.</p>
            </div>
          </div>
        ` : `
          <div class="overflow-x-auto no-scrollbar border border-white/10 rounded-2xl bg-[#141417]/80">
            <table class="w-full text-left border-collapse">
              <thead>
                <tr class="border-b border-white/10 text-[10px] font-bold uppercase text-syncora-slate tracking-wider bg-[#1A1D24]">
                  <th class="py-3 px-4">Product Name</th>
                  <th class="py-3 px-3">Variants</th>
                  <th class="py-3 px-3">Base Price</th>
                  <th class="py-3 px-3">Total Stock</th>
                  <th class="py-3 px-4 text-right">Status</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-white/5 text-xs">
                ${tableRowsHtml}
              </tbody>
            </table>
          </div>
        `}
      </div>
    `;
  }

  /**
   * Step 6: Review & Activate HTML
   */
  _generateReviewStepHtml() {
    const status = this.model?.getOnboardingStatus() || {};
    const checks = status.checks || {};
    const isStatusActive = status.status === 'active' || this.model?.getWorkspace()?.status === 'active';
    const canActivate = Boolean(status.canActivate);

    // Checklist 5 items configuration
    const checklistItems = [
      {
        key: 'basics',
        title: 'Store Basics',
        desc: 'Workspace name, commercial type, settlement currency',
        ok: Boolean(checks.basics?.ok),
        missingText: checks.basics && !checks.basics.ok && Array.isArray(checks.basics.missing)
          ? `Missing: ${checks.basics.missing.join(', ')}`
          : 'Basic information incomplete'
      },
      {
        key: 'brand_identity',
        title: 'Brand Identity',
        desc: 'Brand name, AI persona, gender, conversation tone',
        ok: !checks.brandSections?.missing?.includes('brand_identity') && !checks.brandSections?.invalid?.includes('brand_identity'),
        missingText: 'Persona & tone required'
      },
      {
        key: 'welcome_message',
        title: 'Welcome Message',
        desc: 'Core greeting message for new customer conversations',
        ok: !checks.brandSections?.missing?.includes('welcome_message') && !checks.brandSections?.invalid?.includes('welcome_message'),
        missingText: 'Greeting message required'
      },
      {
        key: 'brand_knowledge',
        title: 'Brand Knowledge',
        desc: 'Store rules, shipping regions, return policy, payment methods',
        ok: !checks.brandSections?.missing?.includes('brand_knowledge') && !checks.brandSections?.invalid?.includes('brand_knowledge'),
        missingText: 'Commercial policies incomplete'
      },
      {
        key: 'products',
        title: 'Products & Inventory',
        desc: 'Active products with at least one variant in stock',
        ok: Boolean(checks.products?.ok),
        missingText: 'At least 1 product with stock > 0 required'
      }
    ];

    const checklistHtml = checklistItems.map((item, idx) => {
      return `
        <div class="p-4 rounded-xl bg-[#222630]/60 border border-white/5 flex items-center justify-between gap-3">
          <div class="flex items-center gap-3">
            <div class="w-8 h-8 rounded-lg ${item.ok ? 'bg-emerald-500/10 text-emerald-400' : 'bg-rose-500/10 text-rose-400'} border ${item.ok ? 'border-emerald-500/20' : 'border-rose-500/20'} flex items-center justify-center text-xs shrink-0">
              <i class="fa-solid ${item.ok ? 'fa-check' : 'fa-xmark'}"></i>
            </div>
            <div>
              <h4 class="text-xs font-bold text-white flex items-center gap-2">
                <span>${idx + 1}. ${escapeHtml(item.title)}</span>
              </h4>
              <p class="text-[11px] ${item.ok ? 'text-syncora-slate' : 'text-rose-300'} font-sans mt-0.5">
                ${item.ok ? escapeHtml(item.desc) : escapeHtml(item.missingText)}
              </p>
            </div>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            ${item.ok ? `
              <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs font-semibold">
                <i class="fa-solid fa-check text-[10px]"></i> Ready
              </span>
            ` : `
              <button type="button" class="wizard-fix-step-btn px-3 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-white text-xs font-semibold border border-white/10 transition cursor-pointer" data-step-key="${item.key}">
                Fix
              </button>
            `}
          </div>
        </div>
      `;
    }).join('');

    return `
      <div class="space-y-6">
        <div class="flex items-center justify-between pb-2 border-b border-white/5">
          <div>
            <h2 class="text-lg font-heading font-bold text-white flex items-center gap-2">
              <i class="fa-solid fa-clipboard-check text-[#FF6B1A] text-sm"></i>
              <span>Review & Activate</span>
            </h2>
            <p class="text-xs text-syncora-slate mt-0.5 font-sans">Inspect onboarding checklist and system prompt preview before activating Sara AI.</p>
          </div>
          <span class="text-xs font-mono text-syncora-slate px-2.5 py-1 rounded-lg bg-[#222630] border border-white/10">Step 6 / 6</span>
        </div>

        <!-- Success Panel (Shown on activation) -->
        <div id="wizard-activation-success-panel" class="hidden p-6 sm:p-8 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-center space-y-4 animate-in fade-in duration-300">
          <div class="w-14 h-14 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto text-2xl shadow-inner">
            <i class="fa-solid fa-circle-check"></i>
          </div>
          <div class="space-y-1">
            <h3 class="text-xl font-heading font-extrabold text-white">Your workspace is live</h3>
            <p class="text-xs sm:text-sm text-zinc-300 max-w-md mx-auto">Sara AI has been activated for this workspace. Connect your Meta channels to start automating conversations and sales.</p>
          </div>
          <div class="pt-2">
            <button type="button" id="wizard-btn-connect-page-success" class="px-6 py-2.5 rounded-xl bg-[#FF6B1A] hover:bg-[#E55A0E] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition shadow-orange-glow">
              <i class="fa-brands fa-meta text-sm"></i>
              <span>Connect Facebook / Instagram page</span>
            </button>
          </div>
        </div>

        <!-- Status & Activation Banner -->
        ${isStatusActive ? `
          <div class="p-5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div class="flex items-center gap-3.5">
              <div class="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                <i class="fa-solid fa-circle-check text-lg"></i>
              </div>
              <div>
                <h4 class="text-sm font-bold text-white">This workspace is already active</h4>
                <p class="text-xs text-zinc-300 mt-0.5">Sara AI is operational. You can connect your Facebook / Instagram channels at any time.</p>
              </div>
            </div>
            <div class="flex items-center gap-3 shrink-0">
              <button type="button" id="wizard-btn-connect-page" class="px-4 py-2.5 rounded-xl bg-[#222630] hover:bg-[#2A2E3B] text-white border border-white/10 text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition">
                <i class="fa-brands fa-meta text-sm"></i>
                <span>Connect page</span>
              </button>
              <button type="button" id="wizard-btn-done" class="px-6 py-2.5 rounded-xl bg-[#FF6B1A] hover:bg-[#E55A0E] text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition shadow-orange-glow-sm">
                <i class="fa-solid fa-check text-xs"></i>
                <span>Done</span>
              </button>
            </div>
          </div>
        ` : `
          <div id="wizard-activate-card" class="p-5 rounded-2xl bg-[#222630] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h4 class="text-sm font-bold text-white flex items-center gap-2">
                <i class="fa-solid ${canActivate ? 'fa-circle-check text-emerald-400' : 'fa-triangle-exclamation text-amber-400'}"></i>
                <span>${canActivate ? 'Ready to Activate' : 'Incomplete Requirements'}</span>
              </h4>
              <p class="text-xs text-syncora-slate mt-0.5">
                ${canActivate ? 'All onboarding criteria are satisfied. Activate now to put Sara AI into service.' : 'Resolve the highlighted items in the checklist below to enable activation.'}
              </p>
            </div>
            <button 
              type="button" 
              id="wizard-btn-activate" 
              ${!canActivate ? 'disabled' : ''}
              class="w-full sm:w-auto px-7 py-3 rounded-xl font-semibold ${canActivate ? 'bg-[#FF6B1A] hover:bg-[#E55A0E] text-white cursor-pointer shadow-orange-glow-sm hover:shadow-orange-glow active:scale-[0.98]' : 'bg-[#222630] text-syncora-slate opacity-40 cursor-not-allowed border border-white/10'} text-xs sm:text-sm transition-all flex items-center justify-center gap-2"
            >
              <i class="fa-solid fa-bolt text-xs"></i>
              <span>Activate Workspace</span>
            </button>
          </div>
        `}

        <!-- Checklist -->
        <div class="space-y-3">
          <div class="flex items-center justify-between">
            <h3 class="text-xs font-bold uppercase tracking-wider text-syncora-silver flex items-center gap-2">
              <i class="fa-solid fa-list-check text-[#FF6B1A]"></i>
              <span>Readiness Checklist</span>
            </h3>
          </div>
          <div id="wizard-review-checklist-container" class="space-y-2">
            ${checklistHtml}
          </div>
        </div>

        <!-- Prompt Preview (Rendered only when canActivate or already active) -->
        ${(canActivate || isStatusActive) ? `
          <div id="wizard-prompt-preview-container" class="space-y-3 pt-4 border-t border-white/5">
            <div class="flex items-center justify-between">
              <h3 class="text-xs font-bold uppercase tracking-wider text-syncora-silver flex items-center gap-2">
                <i class="fa-solid fa-terminal text-[#FF6B1A]"></i>
                <span>Compiled System Prompt Preview</span>
                <span id="wizard-preview-protocol-badge" class="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#141417] border border-white/10 text-syncora-slate">
                  Loading preview...
                </span>
              </h3>
            </div>
            <pre id="wizard-prompt-preview-pre" class="p-4 rounded-xl bg-[#0E1015] border border-white/10 text-xs font-mono text-zinc-300 max-h-80 overflow-y-auto whitespace-pre-wrap select-all no-scrollbar leading-relaxed">Loading prompt preview...</pre>
          </div>
        ` : ''}
      </div>
    `;
  }

  /**
   * Safely injects prompt preview content strictly using textContent
   * @param {{ protocolVersion: string, template: string }} preview
   */
  setPromptPreview(preview) {
    const preEl = document.getElementById('wizard-prompt-preview-pre');
    const badgeEl = document.getElementById('wizard-preview-protocol-badge');
    if (preEl && preview?.template) {
      preEl.textContent = preview.template;
    }
    if (badgeEl && preview?.protocolVersion) {
      badgeEl.textContent = `Protocol ${preview.protocolVersion}`;
    }
  }

  /**
   * Sets loading state on the Activate Workspace button
   * @param {boolean} isLoading
   */
  setActivationLoading(isLoading) {
    const activateBtn = document.getElementById('wizard-btn-activate');
    if (!activateBtn) return;
    if (isLoading) {
      activateBtn.disabled = true;
      activateBtn.classList.add('opacity-60', 'cursor-wait');
      activateBtn.innerHTML = `<i class="fa-solid fa-spinner animate-spin text-xs"></i><span>Activating...</span>`;
    } else {
      activateBtn.disabled = false;
      activateBtn.classList.remove('opacity-60', 'cursor-wait');
      activateBtn.innerHTML = `<i class="fa-solid fa-bolt text-xs"></i><span>Activate Workspace</span>`;
    }
  }

  /**
   * Displays the "Your workspace is live" panel and binds the Connect Channel CTA
   * @param {number} workspaceId
   * @param {{ onConnect: Function }} options
   */
  renderActivationSuccess(workspaceId, { onConnect } = {}) {
    const panel = document.getElementById('wizard-activation-success-panel');
    const activateCard = document.getElementById('wizard-activate-card');
    if (panel) {
      panel.classList.remove('hidden');
    }
    if (activateCard) {
      activateCard.classList.add('hidden');
    }
    const connectBtn = document.getElementById('wizard-btn-connect-page-success');
    if (connectBtn && onConnect) {
      connectBtn.onclick = (e) => {
        e.preventDefault();
        onConnect();
      };
    }
  }

  /**
   * Toggles visibility of the compact in-wizard product creation form
   * @param {boolean} show
   */
  showCompactProductForm(show) {
    const formContainer = document.getElementById('wizard-compact-product-form-container');
    if (formContainer) {
      if (show) {
        formContainer.classList.remove('hidden');
        const nameInput = document.getElementById('wizard-product-name');
        if (nameInput) nameInput.focus();
        this._initCompactVariantsTable();
      } else {
        formContainer.classList.add('hidden');
      }
    }
  }

  _initCompactVariantsTable() {
    const tbody = document.getElementById('wizard-compact-variants-tbody');
    const priceInput = document.getElementById('wizard-product-price');
    if (!tbody) return;
    const baseP = priceInput ? priceInput.value : '';
    tbody.innerHTML = `
      <tr class="transition hover:bg-white/5" data-variant-row="0">
        <td class="py-2.5 px-3">
          <input type="text" class="wizard-variant-val-input w-full bg-[#141417] border border-white/10 rounded-lg px-2.5 py-1 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-[#FF6B1A]" value="Standard" placeholder="e.g. Medium / Black" />
        </td>
        <td class="py-2.5 px-3">
          <input type="number" step="0.01" min="0" class="wizard-variant-price-input w-full bg-[#141417] border border-white/10 rounded-lg px-2.5 py-1 text-xs text-white font-mono placeholder-zinc-500 focus:outline-none focus:border-[#FF6B1A]" value="${escapeHtml(baseP)}" placeholder="Price" />
        </td>
        <td class="py-2.5 px-3">
          <input type="number" step="1" min="0" class="wizard-variant-stock-input w-full bg-[#141417] border border-white/10 rounded-lg px-2.5 py-1 text-xs text-white font-mono placeholder-zinc-500 focus:outline-none focus:border-[#FF6B1A]" value="1" placeholder="Stock" />
        </td>
        <td class="py-2.5 px-2 text-right">
          <button type="button" class="btn-remove-variant-row text-zinc-500 hover:text-rose-400 p-1.5 rounded-lg hover:bg-white/5 transition cursor-pointer" title="Remove variant">
            <i class="fa-solid fa-trash text-xs"></i>
          </button>
        </td>
      </tr>
    `;
    this._bindVariantTableEvents();
  }

  _bindVariantTableEvents() {
    const tbody = document.getElementById('wizard-compact-variants-tbody');
    if (!tbody) return;
    tbody.querySelectorAll('.btn-remove-variant-row').forEach(btn => {
      btn.onclick = () => {
        const rows = tbody.querySelectorAll('tr');
        if (rows.length > 1) {
          btn.closest('tr')?.remove();
        } else {
          this.showFeedback({ type: 'error', message: 'At least one variant row is required.' });
        }
      };
    });
  }

  addCompactVariantRow() {
    const tbody = document.getElementById('wizard-compact-variants-tbody');
    const priceInput = document.getElementById('wizard-product-price');
    if (!tbody) return;
    const baseP = priceInput ? priceInput.value : '';
    const rowIdx = tbody.querySelectorAll('tr').length;
    const tr = document.createElement('tr');
    tr.className = "transition hover:bg-white/5";
    tr.dataset.variantRow = String(rowIdx);
    tr.innerHTML = `
      <td class="py-2.5 px-3">
        <input type="text" class="wizard-variant-val-input w-full bg-[#141417] border border-white/10 rounded-lg px-2.5 py-1 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-[#FF6B1A]" placeholder="e.g. Large / Blue" />
      </td>
      <td class="py-2.5 px-3">
        <input type="number" step="0.01" min="0" class="wizard-variant-price-input w-full bg-[#141417] border border-white/10 rounded-lg px-2.5 py-1 text-xs text-white font-mono placeholder-zinc-500 focus:outline-none focus:border-[#FF6B1A]" value="${escapeHtml(baseP)}" placeholder="Price" />
      </td>
      <td class="py-2.5 px-3">
        <input type="number" step="1" min="0" class="wizard-variant-stock-input w-full bg-[#141417] border border-white/10 rounded-lg px-2.5 py-1 text-xs text-white font-mono placeholder-zinc-500 focus:outline-none focus:border-[#FF6B1A]" value="1" placeholder="Stock" />
      </td>
      <td class="py-2.5 px-2 text-right">
        <button type="button" class="btn-remove-variant-row text-zinc-500 hover:text-rose-400 p-1.5 rounded-lg hover:bg-white/5 transition cursor-pointer" title="Remove variant">
          <i class="fa-solid fa-trash text-xs"></i>
        </button>
      </td>
    `;
    tbody.appendChild(tr);
    this._bindVariantTableEvents();
  }

  _isStepNextDisabled(stepKey) {
    if (stepKey === 'products') {
      const ok = Boolean(this.model?.getOnboardingStatus()?.checks?.products?.ok);
      return !ok;
    }
    return stepKey === 'review';
  }

  _getNextButtonClass(currentStep) {
    if (currentStep === 'basics' || ['brand_identity', 'welcome_message', 'brand_knowledge'].includes(currentStep)) {
      return "w-full sm:w-auto px-7 py-2.5 rounded-xl font-semibold bg-[#FF6B1A] hover:bg-[#E55A0E] text-white text-xs sm:text-sm transition-all shadow-orange-glow-sm hover:shadow-orange-glow active:scale-[0.98] flex items-center justify-center gap-2 cursor-pointer";
    }
    if (currentStep === 'products') {
      const ok = Boolean(this.model?.getOnboardingStatus()?.checks?.products?.ok);
      if (ok) {
        return "w-full sm:w-auto px-7 py-2.5 rounded-xl font-semibold bg-[#FF6B1A] hover:bg-[#E55A0E] text-white text-xs sm:text-sm transition-all shadow-orange-glow-sm hover:shadow-orange-glow active:scale-[0.98] flex items-center justify-center gap-2 cursor-pointer";
      }
      return "w-full sm:w-auto px-7 py-2.5 rounded-xl font-semibold bg-[#222630] text-syncora-slate opacity-40 cursor-not-allowed border border-white/10 text-xs sm:text-sm transition-all flex items-center justify-center gap-2";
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
      backLink.addEventListener('click', (e) => {
        if (this.mode === 'edit') {
          e.preventDefault();
          if (typeof this.callbacks.onDone === 'function') {
            this.callbacks.onDone();
          } else if (typeof this.callbacks.onBack === 'function') {
            this.callbacks.onBack();
          }
        }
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

    // Step 5: Products button
    const addProdBtn = this.container ? this.container.querySelector('#wizard-btn-add-product') : document.getElementById('wizard-btn-add-product');
    if (addProdBtn) {
      addProdBtn.onclick = (e) => {
        e.preventDefault();
        if (typeof this.callbacks.onAddProduct === 'function') {
          this.callbacks.onAddProduct();
        } else {
          this.showCompactProductForm(true);
        }
      };
    }

    // Step 5: Products button (Delegated click on wizard container for guaranteed coverage across re-renders)
    if (this.container && !this.container.dataset.addProdDelegated) {
      this.container.dataset.addProdDelegated = '1';
      this.container.addEventListener('click', (e) => {
        const btn = e.target.closest('#wizard-btn-add-product');
        if (btn) {
          e.preventDefault();
          if (typeof this.callbacks.onAddProduct === 'function') {
            this.callbacks.onAddProduct();
          } else {
            this.showCompactProductForm(true);
          }
        }
      });
    }

    // Step 5: Compact product form buttons
    const cancelBtn1 = document.getElementById('wizard-btn-cancel-compact-product');
    const cancelBtn2 = document.getElementById('wizard-btn-cancel-add-product');
    const handleCancel = (e) => {
      e.preventDefault();
      this.showCompactProductForm(false);
    };
    if (cancelBtn1) cancelBtn1.onclick = handleCancel;
    if (cancelBtn2) cancelBtn2.onclick = handleCancel;

    const addVarBtn = document.getElementById('wizard-btn-add-variant-row');
    if (addVarBtn) {
      addVarBtn.onclick = (e) => {
        e.preventDefault();
        this.addCompactVariantRow();
      };
    }

    const saveProdBtn = document.getElementById('wizard-btn-save-compact-product');
    if (saveProdBtn) {
      saveProdBtn.onclick = (e) => {
        e.preventDefault();
        if (typeof this.callbacks.onSaveCompactProduct === 'function') {
          this.callbacks.onSaveCompactProduct();
        }
      };
    }

    // Step 6: Activate button
    const activateBtn = document.getElementById('wizard-btn-activate');
    if (activateBtn) {
      activateBtn.onclick = (e) => {
        e.preventDefault();
        if (typeof this.callbacks.onActivate === 'function') {
          this.callbacks.onActivate();
        }
      };
    }

    // Step 6: Checklist fix buttons
    const fixBtns = this.container.querySelectorAll('.wizard-fix-step-btn');
    fixBtns.forEach(btn => {
      btn.onclick = (e) => {
        e.preventDefault();
        const stepKey = btn.dataset.stepKey;
        if (stepKey && typeof this.callbacks.onStepClick === 'function') {
          this.callbacks.onStepClick(stepKey);
        }
      };
    });

    // Step 6: Connect Facebook/Instagram buttons
    const connectBtn = document.getElementById('wizard-btn-connect-page');
    const connectSuccessBtn = document.getElementById('wizard-btn-connect-page-success');
    const handleConnect = (e) => {
      e.preventDefault();
      if (typeof this.callbacks.onConnectMeta === 'function') {
        this.callbacks.onConnectMeta();
      }
    };
    if (connectBtn) connectBtn.onclick = handleConnect;
    if (connectSuccessBtn) connectSuccessBtn.onclick = handleConnect;

    // Step 6: Done button (when status is active)
    const doneBtn = document.getElementById('wizard-btn-done');
    if (doneBtn) {
      doneBtn.onclick = (e) => {
        e.preventDefault();
        if (typeof this.callbacks.onDone === 'function') {
          this.callbacks.onDone();
        }
      };
    }
  }

  /**
   * Re-renders just the review checklist when onboarding status updates
   * @param {object} [status]
   */
  renderReviewChecklist(status) {
    if (status) {
      this.model?.setOnboardingStatus(status);
    }
    const container = document.getElementById('wizard-review-checklist-container');
    if (!container) return;

    const checks = this.model?.getOnboardingStatus()?.checks || {};
    const checklistItems = [
      {
        key: 'basics',
        title: 'Store Basics',
        desc: 'Workspace name, commercial type, settlement currency',
        ok: Boolean(checks.basics?.ok),
        missingText: checks.basics && !checks.basics.ok && Array.isArray(checks.basics.missing)
          ? `Missing: ${checks.basics.missing.join(', ')}`
          : 'Basic information incomplete'
      },
      {
        key: 'brand_identity',
        title: 'Brand Identity',
        desc: 'Brand name, AI persona, gender, conversation tone',
        ok: !checks.brandSections?.missing?.includes('brand_identity') && !checks.brandSections?.invalid?.includes('brand_identity'),
        missingText: 'Persona & tone required'
      },
      {
        key: 'welcome_message',
        title: 'Welcome Message',
        desc: 'Core greeting message for new customer conversations',
        ok: !checks.brandSections?.missing?.includes('welcome_message') && !checks.brandSections?.invalid?.includes('welcome_message'),
        missingText: 'Greeting message required'
      },
      {
        key: 'brand_knowledge',
        title: 'Brand Knowledge',
        desc: 'Store rules, shipping regions, return policy, payment methods',
        ok: !checks.brandSections?.missing?.includes('brand_knowledge') && !checks.brandSections?.invalid?.includes('brand_knowledge'),
        missingText: 'Commercial policies incomplete'
      },
      {
        key: 'products',
        title: 'Products & Inventory',
        desc: 'Active products with at least one variant in stock',
        ok: Boolean(checks.products?.ok),
        missingText: 'At least 1 product with stock > 0 required'
      }
    ];

    container.innerHTML = checklistItems.map((item, idx) => {
      return `
        <div class="p-4 rounded-xl bg-[#222630]/60 border border-white/5 flex items-center justify-between gap-3">
          <div class="flex items-center gap-3">
            <div class="w-8 h-8 rounded-lg ${item.ok ? 'bg-emerald-500/10 text-emerald-400' : 'bg-rose-500/10 text-rose-400'} border ${item.ok ? 'border-emerald-500/20' : 'border-rose-500/20'} flex items-center justify-center text-xs shrink-0">
              <i class="fa-solid ${item.ok ? 'fa-check' : 'fa-xmark'}"></i>
            </div>
            <div>
              <h4 class="text-xs font-bold text-white flex items-center gap-2">
                <span>${idx + 1}. ${escapeHtml(item.title)}</span>
              </h4>
              <p class="text-[11px] ${item.ok ? 'text-syncora-slate' : 'text-rose-300'} font-sans mt-0.5">
                ${item.ok ? escapeHtml(item.desc) : escapeHtml(item.missingText)}
              </p>
            </div>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            ${item.ok ? `
              <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs font-semibold">
                <i class="fa-solid fa-check text-[10px]"></i> Ready
              </span>
            ` : `
              <button type="button" class="wizard-fix-step-btn px-3 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-white text-xs font-semibold border border-white/10 transition cursor-pointer" data-step-key="${item.key}">
                Fix
              </button>
            `}
          </div>
        </div>
      `;
    }).join('');

    container.querySelectorAll('.wizard-fix-step-btn').forEach(btn => {
      btn.onclick = (e) => {
        e.preventDefault();
        const stepKey = btn.dataset.stepKey;
        if (stepKey && this.callbacks.onStepClick) {
          this.callbacks.onStepClick(stepKey);
        }
      };
    });
  }

  /**
   * Re-renders just the step content and step bar without recreating the outer frame
   */
  renderStep(stepKey, options = {}) {
    this.currentStep = stepKey;
    if (options.model) this.model = options.model;
    if (options.workspaceId !== undefined) this.workspaceId = options.workspaceId;
    if (options.mode !== undefined) this.mode = options.mode;

    const stepBarRoot = document.getElementById('wizard-step-bar-root');
    if (stepBarRoot) {
      stepBarRoot.innerHTML = this._generateStepBarHtml(stepKey);
    }

    const stepContentRoot = document.getElementById('wizard-step-content-root');
    if (stepContentRoot) {
      stepContentRoot.innerHTML = this._generateStepContentHtml(stepKey);
    }

    const stepEntry = STEP_DEFINITIONS.find(s => s.key === stepKey);
    const stepCounterEl = document.getElementById('wizard-step-counter');
    if (stepCounterEl && stepEntry) {
      stepCounterEl.textContent = `Step ${stepEntry.number} of ${STEP_DEFINITIONS.length}`;
    }

    const headerTitleEl = document.getElementById('wizard-header-title');
    if (headerTitleEl) {
      if (this.mode === 'edit') {
        const wsName = this.model?.getWorkspace()?.name || (this.workspaceId ? `Workspace #${this.workspaceId}` : '');
        headerTitleEl.textContent = wsName ? `Edit Workspace — ${wsName}` : 'Edit Workspace';
      } else if (this.workspaceId) {
        const isStatusDraft = this.model?.getOnboardingStatus()?.status === 'draft' || this.model?.getWorkspace()?.status === 'draft';
        headerTitleEl.textContent = isStatusDraft ? `Workspace Setup #${this.workspaceId}` : `Workspace #${this.workspaceId}`;
      } else {
        headerTitleEl.textContent = 'Create Workspace';
      }
    }

    // Populate values after insertion
    this._populateInitialStepValues(stepKey);

    const isStatusActive = this.model?.getOnboardingStatus()?.status === 'active' || this.model?.getWorkspace()?.status === 'active';

    const nextBtn = document.getElementById('wizard-btn-next');
    if (nextBtn) {
      if (stepKey === 'review') {
        if (isStatusActive) {
          nextBtn.style.display = '';
          nextBtn.className = "w-full sm:w-auto px-7 py-2.5 rounded-xl font-semibold bg-[#FF6B1A] hover:bg-[#E55A0E] text-white text-xs sm:text-sm transition-all shadow-orange-glow-sm hover:shadow-orange-glow active:scale-[0.98] flex items-center justify-center gap-2 cursor-pointer";
          nextBtn.disabled = false;
          const labelSpan = nextBtn.querySelector('span');
          if (labelSpan) {
            labelSpan.textContent = 'Done';
          }
        } else {
          nextBtn.style.display = 'none';
        }
      } else {
        nextBtn.style.display = '';
        nextBtn.className = this._getNextButtonClass(stepKey);
        nextBtn.disabled = this._isStepNextDisabled(stepKey);
        const labelSpan = nextBtn.querySelector('span');
        if (labelSpan) {
          labelSpan.textContent = stepKey === 'basics' ? (this.isDraft || this.mode === 'edit' ? 'Continue' : 'Create & Continue') : 'Next';
        }
      }
    }

    const backBtn = document.getElementById('wizard-btn-back');
    if (backBtn) {
      const labelSpan = backBtn.querySelector('span');
      if (labelSpan) {
        labelSpan.textContent = stepKey === 'basics' ? (this.mode === 'edit' ? 'Back to Workspace' : 'Back to Workspaces') : 'Back';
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

  bindCallbacks(callbacks = {}) {
    this.callbacks = {
      ...this.callbacks,
      ...callbacks
    };
  }
}
