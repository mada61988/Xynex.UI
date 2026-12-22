/**
 * WorkspaceWizardController.js
 * Orchestrates the workspace onboarding wizard steps, routing, validation,
 * draft resumption, schema-driven brand forms, and workspace creation.
 */

import { SchemaFormRenderer } from '../views/SchemaFormRenderer.js';

export class WorkspaceWizardController {
  constructor(model, view, dashboardModel = null) {
    this.model = model;
    this.view = view;
    this.dashboardModel = dashboardModel;
    this.isInitialized = false;
  }

  init() {
    if (this.isInitialized) return;

    this.view.bindCallbacks({
      onBack: this.handleBack.bind(this),
      onNext: this.handleNext.bind(this),
      onBasicsSubmit: this.handleBasicsSubmit.bind(this),
      onBasicsChange: this.handleBasicsValidation.bind(this),
      onStepClick: this.handleStepClick.bind(this),
      onAddProduct: this.handleAddProductClick.bind(this),
      onSaveCompactProduct: this.handleSaveCompactProduct.bind(this),
      onActivate: this.handleActivate.bind(this),
      onConnectMeta: this.handleConnectMeta.bind(this),
      onDone: this.handleDone.bind(this)
    });

    this.isInitialized = true;
  }

  /**
   * Mounts the wizard into #section-create-workspace
   * @param {number|null} workspaceId - null for new workspace, integer for draft resume or edit
   * @param {object} [options] - e.g. { mode: 'edit' | 'create' }
   */
  async mount(workspaceId = null, options = {}) {
    this.init();
    this.mode = options.mode || 'create';

    if (!workspaceId) {
      // New wizard flow: #create-workspace
      this.mode = 'create';
      this.model.reset();
      this.view.renderWizard({
        currentStep: 'basics',
        steps: this.model.getSteps(),
        isDraft: false,
        workspaceId: null,
        model: this.model,
        mode: 'create'
      });
      return;
    }

    // Resuming existing draft or editing existing workspace:
    this.model.setWorkspaceId(workspaceId);
    this.view.renderLoading(this.mode === 'edit' ? "Loading workspace..." : "Loading workspace draft...");

    try {
      // Load definitions, sections, workspace, and products in parallel with onboarding status
      const [status, definitions, sections, workspace, products] = await Promise.all([
        this.model.fetchOnboardingStatus(workspaceId),
        this.model.loadDefinitions(),
        this.model.loadSections(workspaceId),
        this.model.loadWorkspace(workspaceId),
        this.model.loadProducts(workspaceId)
      ]);

      const initialStep = this.mode === 'edit' ? 'basics' : this.model.getFirstIncompleteStep();
      this.model.setCurrentStep(initialStep);

      const isStatusDraft = status?.status === 'draft' || workspace?.status === 'draft';

      this.view.renderWizard({
        currentStep: initialStep,
        steps: this.model.getSteps(),
        isDraft: isStatusDraft,
        workspaceId: Number(workspaceId),
        onboardingStatus: status,
        model: this.model,
        mode: this.mode
      });

      // If opening directly into review and canActivate or active, load prompt preview
      if (initialStep === 'review' && (status.canActivate || status?.status === 'active' || workspace?.status === 'active')) {
        try {
          const preview = await this.model.fetchPromptPreview(workspaceId);
          this.view.setPromptPreview(preview);
        } catch (_) {}
      }
    } catch (err) {
      console.error("WorkspaceWizardController: Error loading workspace:", err);
      const isForbiddenOrNotFound = err.status === 404 || err.status === 403 || err.status === 401;
      const friendlyMessage = isForbiddenOrNotFound
        ? "Workspace not found or you do not have permission to access it."
        : (err.message || err.serverMessage || "Unable to load workspace. Please try again.");

      this.view.renderNotFound(friendlyMessage);
    }
  }

  handleBack() {
    // Back never saves
    const steps = this.model.getSteps();
    const current = this.model.getCurrentStep();
    const currentIndex = steps.indexOf(current);

    if (currentIndex > 0) {
      const prevStep = steps[currentIndex - 1];
      this.model.setCurrentStep(prevStep);
      this.view.renderStep(prevStep, {
        model: this.model,
        workspaceId: this.model.getWorkspaceId(),
        mode: this.mode
      });
    } else {
      // At step 'basics': return to workspace detail in edit mode, or workspaces list
      if (this.mode === 'edit' && typeof this.onOpenWorkspaceDetail === 'function') {
        this.onOpenWorkspaceDetail(this.model.getWorkspaceId());
      } else {
        window.location.hash = 'workspaces';
      }
    }
  }

  handleDone() {
    const wsId = this.model.getWorkspaceId();
    if (typeof this.onOpenWorkspaceDetail === 'function') {
      this.onOpenWorkspaceDetail(wsId);
    } else {
      window.location.hash = 'workspaces';
    }
  }

  async handleNext() {
    const current = this.model.getCurrentStep();
    if (current === 'basics') {
      await this.handleBasicsSubmit();
    } else if (['brand_identity', 'welcome_message', 'brand_knowledge'].includes(current)) {
      await this.handleBrandStepSubmit(current);
    } else if (current === 'products') {
      const status = this.model.getOnboardingStatus();
      if (!status?.checks?.products?.ok) {
        this.view.showFeedback({
          type: 'error',
          message: 'Add at least one product with stock to continue.'
        });
        return;
      }
      // Advance to step 6 (review)
      const nextStep = 'review';
      this.model.setCurrentStep(nextStep);
      this.view.renderStep(nextStep, {
        model: this.model,
        workspaceId: this.model.getWorkspaceId(),
        mode: this.mode
      });

      if (status.canActivate || status?.status === 'active' || this.model.getWorkspace()?.status === 'active') {
        try {
          const preview = await this.model.fetchPromptPreview(this.model.getWorkspaceId());
          this.view.setPromptPreview(preview);
        } catch (err) {
          console.warn("WorkspaceWizardController: Failed to fetch prompt preview:", err);
        }
      }
    } else if (current === 'review') {
      const status = this.model.getOnboardingStatus();
      const isStatusActive = status?.status === 'active' || this.model.getWorkspace()?.status === 'active';
      if (isStatusActive) {
        this.handleDone();
      }
    }
  }

  async handleStepClick(stepKey) {
    if (!this.model.getWorkspaceId()) return;

    this.model.setCurrentStep(stepKey);
    this.view.renderStep(stepKey, {
      model: this.model,
      workspaceId: this.model.getWorkspaceId(),
      mode: this.mode
    });

    if (stepKey === 'review') {
      const currentStatus = this.model.getOnboardingStatus();
      const isStatusActive = currentStatus?.status === 'active' || this.model.getWorkspace()?.status === 'active';
      if (currentStatus?.canActivate || isStatusActive) {
        try {
          const preview = await this.model.fetchPromptPreview(this.model.getWorkspaceId());
          this.view.setPromptPreview(preview);
        } catch (err) {
          console.warn("WorkspaceWizardController: Preview not available:", err);
        }
      }
    }
  }

  handleBasicsValidation() {
    const name = this.view.getBasicsName().trim();
    const currency = this.view.getBasicsCurrency().trim();

    if (name) {
      const nameEl = document.getElementById('wizard-workspace-name');
      if (nameEl) nameEl.classList.remove('border-rose-500');
    }
    if (currency) {
      const currEl = document.getElementById('wizard-workspace-currency');
      if (currEl) currEl.classList.remove('border-rose-500');
    }
  }

  async handleBasicsSubmit() {
    this.view.clearFeedback();
    this.view.clearFieldErrors();

    const name = this.view.getBasicsName().trim();
    const currencyCode = this.view.getBasicsCurrency().trim();
    const serviceType = 'product_based';

    let hasClientErrors = false;

    if (!name) {
      this.view.renderFieldError('wizard-workspace-name', 'Workspace name is required');
      hasClientErrors = true;
    }

    if (!currencyCode) {
      this.view.renderFieldError('wizard-workspace-currency', 'Currency code is required');
      hasClientErrors = true;
    }

    if (hasClientErrors) {
      this.view.showFeedback({
        type: 'error',
        message: 'Please fill out all required fields.'
      });
      return;
    }

    // 1. If new workspace: create via POST /workspaces
    if (!this.model.getWorkspaceId()) {
      this.view.setLoading(true, "Creating Workspace...");

      try {
        const payload = {
          name,
          serviceType,
          currencyCode
        };

        const created = await this.model.createWorkspace(payload);

        // Invalidate workspaces cache in dashboardModel so fresh list is fetched on navigation
        if (this.dashboardModel) {
          this.dashboardModel.cachedUserWorkspaces = null;
          this.dashboardModel.cachedAllWorkspaces = null;
        }

        // Navigate to the newly created workspace draft URL
        window.location.hash = `create-workspace/${created.id}`;
      } catch (err) {
        console.error("WorkspaceWizardController: Failed to create workspace:", err);
        this.view.setLoading(false);

        if (Array.isArray(err.errors) && err.errors.length > 0) {
          err.errors.forEach(e => {
            const field = e.field || e.param || 'wizard-workspace-name';
            this.view.renderFieldError(field, e.message || e.msg || 'Invalid value');
          });
        }

        const serverMessage = err.message || err.serverMessage || "Failed to create workspace. Please check your inputs.";
        this.view.showFeedback({
          type: 'error',
          message: serverMessage
        });
      }
      return;
    }

    // 2. If resuming draft: updateBasics ONLY if changed, then advance to next step
    const ws = this.model.getWorkspace() || {};
    const hasChanged = name !== ws.name || currencyCode !== ws.currencyCode;

    if (hasChanged) {
      this.view.setLoading(true, "Saving Store Basics...");
      try {
        await this.model.updateBasics(this.model.getWorkspaceId(), { name, currencyCode });
        await this.model.fetchOnboardingStatus(this.model.getWorkspaceId());
        ws.name = name;
        ws.currencyCode = currencyCode;
        const headerTitleEl = document.getElementById('wizard-header-title');
        if (headerTitleEl && this.mode === 'edit') {
          headerTitleEl.textContent = `Edit Workspace — ${name}`;
        }
        this.view.setLoading(false);
      } catch (err) {
        console.error("WorkspaceWizardController: Failed to update basics:", err);
        this.view.setLoading(false);
        this.view.showFeedback({
          type: 'error',
          message: err.message || err.serverMessage || "Failed to update store basics."
        });
        return;
      }
    }

    // Advance to next step (brand_identity)
    const nextStep = 'brand_identity';
    this.model.setCurrentStep(nextStep);
    this.view.renderStep(nextStep, {
      model: this.model,
      workspaceId: this.model.getWorkspaceId(),
      mode: this.mode
    });
  }

  async handleBrandStepSubmit(stepKey) {
    this.view.clearFeedback();
    this.view.clearFieldErrors();

    const formEl = document.getElementById(`wizard-form-${stepKey}`);
    const def = this.model.getDefinition(stepKey);
    if (!formEl || !def?.input_schema) return;

    // Collect data adhering strictly to the schema
    const data = SchemaFormRenderer.collect(formEl, def.input_schema);

    // Client check of required fields and special rules
    const clientErrors = this.validateBrandSection(stepKey, def.input_schema, data);
    if (clientErrors.length > 0) {
      clientErrors.forEach(err => {
        this.view.renderFieldError(err.field, err.message);
      });
      this.view.showFeedback({
        type: 'error',
        message: 'Please correct the highlighted fields before proceeding.'
      });
      return;
    }

    // Disable Next while saving
    this.view.setLoading(true, "Saving Section...");

    try {
      await this.model.saveSection(this.model.getWorkspaceId(), stepKey, data);
      await this.model.fetchOnboardingStatus(this.model.getWorkspaceId());
      this.view.setLoading(false);

      // Advance to next step
      const steps = this.model.getSteps();
      const nextIndex = steps.indexOf(stepKey) + 1;
      if (nextIndex < steps.length) {
        const nextStep = steps[nextIndex];
        this.model.setCurrentStep(nextStep);
        this.view.renderStep(nextStep, {
          model: this.model,
          workspaceId: this.model.getWorkspaceId(),
          mode: this.mode
        });
      }
    } catch (err) {
      this.view.setLoading(false);
      console.error(`WorkspaceWizardController: Error saving ${stepKey}:`, err);

      // Map each server error field path to its input (data-path); unknown paths go to banner
      if (Array.isArray(err.errors) && err.errors.length > 0) {
        const unknownMessages = [];

        err.errors.forEach(e => {
          const fieldPath = e.field || '';
          const hasFieldInDom = Boolean(
            this.view.container?.querySelector(`[data-path="${fieldPath}"], [data-path-group="${fieldPath}"], [data-array-path="${fieldPath}"]`)
          );

          if (hasFieldInDom) {
            this.view.renderFieldError(fieldPath, e.message || 'Invalid value');
          } else {
            unknownMessages.push(fieldPath ? `${fieldPath}: ${e.message}` : (e.message || 'Validation error'));
          }
        });

        if (unknownMessages.length > 0) {
          this.view.showFeedback({
            type: 'error',
            message: unknownMessages.join('. ')
          });
        } else {
          this.view.showFeedback({
            type: 'error',
            message: 'Please correct the highlighted fields before proceeding.'
          });
        }
      } else {
        const serverMessage = err.message || err.serverMessage || "Failed to save section. Please check your inputs.";
        this.view.showFeedback({
          type: 'error',
          message: serverMessage
        });
      }
    }
  }

  /**
   * Performs client validation against schema and custom business rules.
   *
   * @param {string} stepKey
   * @param {object} schema
   * @param {object} data
   * @returns {Array<{ field: string, message: string }>}
   */
  validateBrandSection(stepKey, schema, data) {
    const errors = [];
    if (!data || typeof data !== 'object') {
      errors.push({ field: 'data', message: 'Data must be an object' });
      return errors;
    }

    if (stepKey === 'brand_identity') {
      if (!data.brandName || !data.brandName.trim()) {
        errors.push({ field: 'brandName', message: 'Brand name is required' });
      } else if (data.brandName.length > 80) {
        errors.push({ field: 'brandName', message: 'Brand name cannot exceed 80 characters' });
      }

      if (!data.assistantName || !data.assistantName.trim()) {
        errors.push({ field: 'assistantName', message: 'Assistant name is required' });
      } else if (data.assistantName.length > 40) {
        errors.push({ field: 'assistantName', message: 'Assistant name cannot exceed 40 characters' });
      }

      if (!data.assistantGender || !['female', 'male'].includes(data.assistantGender)) {
        errors.push({ field: 'assistantGender', message: 'Please select an assistant gender' });
      }

      if (!data.tone || !['friendly', 'formal', 'playful'].includes(data.tone)) {
        errors.push({ field: 'tone', message: 'Please select a conversation tone' });
      }
    } else if (stepKey === 'welcome_message') {
      if (!data.coreMessage || !data.coreMessage.trim()) {
        errors.push({ field: 'coreMessage', message: 'Greeting message is required' });
      } else if (data.coreMessage.length > 300) {
        errors.push({ field: 'coreMessage', message: 'Greeting message cannot exceed 300 characters' });
      }
    } else if (stepKey === 'brand_knowledge') {
      // Store
      if (typeof data.store?.hasPhysicalStore !== 'boolean') {
        errors.push({ field: 'store.hasPhysicalStore', message: 'Please specify if you have a physical store' });
      }

      // Shipping
      if (!Array.isArray(data.shipping?.regions) || data.shipping.regions.length === 0) {
        errors.push({ field: 'shipping.regions', message: 'At least one delivery region is required' });
      } else {
        const hasValidRegion = data.shipping.regions.some(r => typeof r === 'string' && r.trim().length > 0);
        if (!hasValidRegion) {
          errors.push({ field: 'shipping.regions.0', message: 'Region name cannot be empty' });
        }
      }

      const minDays = data.shipping?.deliveryDaysMin;
      const maxDays = data.shipping?.deliveryDaysMax;

      if (minDays === undefined || isNaN(minDays) || minDays < 1 || minDays > 60) {
        errors.push({ field: 'shipping.deliveryDaysMin', message: 'Minimum delivery days is required (1-60)' });
      }

      if (maxDays === undefined || isNaN(maxDays) || maxDays < 1 || maxDays > 60) {
        errors.push({ field: 'shipping.deliveryDaysMax', message: 'Maximum delivery days is required (1-60)' });
      } else if (typeof minDays === 'number' && typeof maxDays === 'number' && maxDays < minDays) {
        // Custom Rule: deliveryDaysMax >= deliveryDaysMin
        errors.push({
          field: 'shipping.deliveryDaysMax',
          message: 'Maximum delivery days must be greater than or equal to minimum delivery days'
        });
      }

      // Returns
      if (typeof data.returns?.allowed !== 'boolean') {
        errors.push({ field: 'returns.allowed', message: 'Please specify if returns are allowed' });
      } else if (data.returns.allowed === true) {
        // Custom Rule: windowDays required when returns.allowed
        const windowDays = data.returns.windowDays;
        if (windowDays === undefined || isNaN(windowDays) || windowDays < 1 || windowDays > 365) {
          errors.push({
            field: 'returns.windowDays',
            message: 'Return window in days is required when returns are allowed (1-365 days)'
          });
        }
      }

      // Custom orders
      if (typeof data.customOrders?.available !== 'boolean') {
        errors.push({ field: 'customOrders.available', message: 'Please specify if custom orders are available' });
      }

      // Payment
      if (!Array.isArray(data.payment?.methods) || data.payment.methods.length === 0) {
        errors.push({ field: 'payment.methods', message: 'At least one payment method must be selected' });
      }

      // FAQs (optional, but if provided, question & answer required)
      if (Array.isArray(data.faqs)) {
        data.faqs.forEach((faq, idx) => {
          if (!faq.question || !faq.question.trim()) {
            errors.push({ field: `faqs.${idx}.question`, message: 'Question is required' });
          }
          if (!faq.answer || !faq.answer.trim()) {
            errors.push({ field: `faqs.${idx}.answer`, message: 'Answer is required' });
          }
        });
      }
    }

    return errors;
  }

  /**
   * Opens the product creation interface (reusing drawer if provided, or showing compact form)
   */
  handleAddProductClick() {
    let openedDrawer = false;
    if (typeof this.onOpenAddProduct === 'function') {
      try {
        const wsId = this.model.getWorkspaceId() || this.workspaceId;
        this.onOpenAddProduct({
          workspaceId: wsId,
          onSubmit: async (productData) => {
            await this.handleProductCreated(productData);
          }
        });
        const modalContainer = document.getElementById('modal-container');
        if (modalContainer && modalContainer.children.length > 0 && modalContainer.innerHTML.trim() !== '') {
          openedDrawer = true;
        }
      } catch (err) {
        console.warn("WorkspaceWizardController: Error opening add product drawer:", err);
      }
    }

    if (!openedDrawer) {
      this.view.showCompactProductForm(true);
    }
  }

  /**
   * Reloads products and status after a product is created
   * @param {object} productData
   */
  async handleProductCreated(productData) {
    await this.model.createProduct(productData);
    await this.model.loadProducts(this.model.getWorkspaceId());
    await this.model.fetchOnboardingStatus(this.model.getWorkspaceId());
    this.view.renderStep('products', {
      model: this.model,
      workspaceId: this.model.getWorkspaceId(),
      mode: this.mode
    });
    this.view.showFeedback({
      type: 'success',
      message: `Product "${productData.name || 'Product'}" created successfully.`
    });
  }

  /**
   * Handles saving product from the in-wizard compact form
   */
  async handleSaveCompactProduct() {
    this.view.clearFieldErrors();
    const nameEl = document.getElementById('wizard-product-name');
    const priceEl = document.getElementById('wizard-product-price');
    const descEl = document.getElementById('wizard-product-description');
    const optionsEl = document.getElementById('wizard-product-options');
    const feedbackEl = document.getElementById('wizard-compact-product-feedback');
    const saveBtn = document.getElementById('wizard-btn-save-compact-product');

    const name = nameEl ? nameEl.value.trim() : '';
    const price = priceEl ? parseFloat(priceEl.value) : NaN;
    const description = descEl ? descEl.value.trim() : '';
    const rawOptions = optionsEl ? optionsEl.value.trim() : '';

    let hasErrors = false;

    if (!name) {
      this.view.renderFieldError('wizard-product-name', 'Product Name is required.');
      hasErrors = true;
    }

    if (isNaN(price) || price < 0) {
      this.view.renderFieldError('wizard-product-price', 'Valid price is required (must be >= 0).');
      hasErrors = true;
    }

    // Collect options
    const options = rawOptions
      ? rawOptions.split(',').map(o => o.trim()).filter(Boolean)
      : ['Default'];
    if (options.length === 0) options.push('Default');

    // Collect variants from table
    const variantRows = document.querySelectorAll('#wizard-compact-variants-tbody tr');
    const variants = [];

    variantRows.forEach((tr, idx) => {
      const valInput = tr.querySelector('.wizard-variant-val-input');
      const priceInput = tr.querySelector('.wizard-variant-price-input');
      const stockInput = tr.querySelector('.wizard-variant-stock-input');

      const val = valInput ? valInput.value.trim() : 'Standard';
      const vPrice = priceInput && priceInput.value !== '' ? parseFloat(priceInput.value) : price;
      const vStock = stockInput && stockInput.value !== '' ? parseInt(stockInput.value, 10) : 0;

      if (isNaN(vPrice) || vPrice < 0) {
        hasErrors = true;
        this.view.renderFieldError('wizard-compact-variants-table', `Variant #${idx + 1} has an invalid price.`);
      }
      if (isNaN(vStock) || vStock < 0) {
        hasErrors = true;
        this.view.renderFieldError('wizard-compact-variants-table', `Variant #${idx + 1} has an invalid stock.`);
      }

      // Build attributes object
      const attrObj = {};
      if (options.length === 1) {
        attrObj[options[0]] = val || 'Standard';
      } else {
        const parts = val.split(/[\/,]/).map(p => p.trim());
        options.forEach((optName, oIdx) => {
          attrObj[optName] = parts[oIdx] || (oIdx === 0 ? val : 'Standard');
        });
      }

      const prodPrefix = (name || 'PROD').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) || 'PROD';
      variants.push({
        sku: `${prodPrefix}-${idx + 1}`,
        price: isNaN(vPrice) ? price : vPrice,
        stock: isNaN(vStock) ? 0 : vStock,
        attributes: attrObj
      });
    });

    if (variants.length === 0) {
      this.view.renderFieldError('wizard-compact-variants-table', 'At least one variant is required.');
      hasErrors = true;
    }

    if (hasErrors) return;

    const payload = {
      workspaceId: Number(this.model.getWorkspaceId()),
      name,
      description: description || null,
      price,
      attributes: options,
      productVariants: variants
    };

    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.innerHTML = `<i class="fa-solid fa-spinner animate-spin text-xs"></i><span>Saving...</span>`;
    }

    try {
      await this.model.createProduct(payload);
      await this.model.loadProducts(this.model.getWorkspaceId());
      await this.model.fetchOnboardingStatus(this.model.getWorkspaceId());
      this.view.showCompactProductForm(false);
      this.view.renderStep('products', {
        model: this.model,
        workspaceId: this.model.getWorkspaceId(),
        mode: this.mode
      });
      this.view.showFeedback({
        type: 'success',
        message: `Product "${name}" created successfully.`
      });
    } catch (err) {
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.innerHTML = `<i class="fa-solid fa-check text-xs"></i><span>Save Product</span>`;
      }
      console.error("WorkspaceWizardController: Error creating product:", err);

      const msg = err.serverMessage || err.message || '';
      let mapped = false;

      if (Array.isArray(err.errors) && err.errors.length > 0) {
        err.errors.forEach(e => {
          const field = e.field || '';
          const message = e.message || msg;
          if (field === 'name' || field.includes('name')) {
            this.view.renderFieldError('wizard-product-name', message);
            mapped = true;
          } else if (field === 'price' || field.includes('price')) {
            this.view.renderFieldError('wizard-product-price', message);
            mapped = true;
          } else if (field.includes('variant') || field.includes('stock') || field.includes('attributes')) {
            this.view.renderFieldError('wizard-compact-variants-table', message);
            mapped = true;
          }
        });
      }

      if (!mapped) {
        if (msg.includes('PRODUCT_NAME_REQUIRED') || msg.toLowerCase().includes('name is required')) {
          this.view.renderFieldError('wizard-product-name', 'Product Name is required.');
        } else if (msg.includes('PRODUCT_PRICE_REQUIRED') || msg.toLowerCase().includes('price')) {
          this.view.renderFieldError('wizard-product-price', 'Valid price is required.');
        } else if (msg.includes('AT_LEAST_ONE_VARIANT_REQUIRED') || msg.toLowerCase().includes('variant') || msg.toLowerCase().includes('stock')) {
          this.view.renderFieldError('wizard-compact-variants-table', msg);
        } else {
          if (feedbackEl) {
            feedbackEl.className = "text-xs py-2.5 px-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 block mb-3";
            feedbackEl.textContent = msg || "Failed to create product.";
          }
        }
      }
    }
  }

  /**
   * Activates the workspace from Step 6 (Review)
   */
  async handleActivate() {
    this.view.clearFeedback();
    const wsId = this.model.getWorkspaceId();
    if (!wsId) return;

    this.view.setActivationLoading(true);

    try {
      await this.model.activateWorkspace(wsId);
      await this.model.fetchOnboardingStatus(wsId);
      await this.model.loadWorkspace(wsId);

      // Refresh dashboard caches so workspaces list shows ACTIVE
      if (typeof this.onWorkspaceActivated === 'function') {
        this.onWorkspaceActivated(wsId);
      }

      this.view.renderActivationSuccess(wsId, {
        onConnect: () => this.handleConnectMeta()
      });
    } catch (err) {
      this.view.setActivationLoading(false);
      console.error("WorkspaceWizardController: Activation error:", err);

      if (err.status === 400) {
        // Re-render checklist from reloaded onboarding status or errors
        try {
          await this.model.fetchOnboardingStatus(wsId);
        } catch (_) {}
        this.view.renderStep('review', {
          model: this.model,
          workspaceId: wsId
        });
        this.view.showFeedback({
          type: 'error',
          message: err.serverMessage || err.message || "Cannot activate workspace. Please ensure all onboarding items are completed."
        });
      } else if (err.status === 409) {
        this.view.showFeedback({
          type: 'error',
          message: err.serverMessage || err.message || "This workspace cannot be activated in its current state."
        });
      } else {
        this.view.showFeedback({
          type: 'error',
          message: err.serverMessage || err.message || "An unexpected error occurred during activation."
        });
      }
    }
  }

  /**
   * Opens the connected channels flow in workspace detail
   */
  handleConnectMeta() {
    const wsId = this.model.getWorkspaceId();
    if (typeof this.onOpenWorkspaceDetail === 'function' && wsId) {
      this.onOpenWorkspaceDetail(wsId);
    } else {
      window.location.hash = 'workspaces';
    }
  }
}
