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
      onStepClick: this.handleStepClick.bind(this)
    });

    this.isInitialized = true;
  }

  /**
   * Mounts the wizard into #section-create-workspace
   * @param {number|null} workspaceId - null for new workspace, integer for draft resume
   */
  async mount(workspaceId = null) {
    this.init();

    if (!workspaceId) {
      // New wizard flow: #create-workspace
      this.model.reset();
      this.view.renderWizard({
        currentStep: 'basics',
        steps: this.model.getSteps(),
        isDraft: false,
        workspaceId: null,
        model: this.model
      });
      return;
    }

    // Resuming existing draft: #create-workspace/<id>
    this.model.setWorkspaceId(workspaceId);
    this.view.renderLoading("Loading workspace draft...");

    try {
      // Load definitions, sections, and workspace in parallel with onboarding status
      const [status, definitions, sections, workspace] = await Promise.all([
        this.model.fetchOnboardingStatus(workspaceId),
        this.model.loadDefinitions(),
        this.model.loadSections(workspaceId),
        this.model.loadWorkspace(workspaceId)
      ]);

      const firstIncomplete = this.model.getFirstIncompleteStep();
      this.model.setCurrentStep(firstIncomplete);

      this.view.renderWizard({
        currentStep: firstIncomplete,
        steps: this.model.getSteps(),
        isDraft: true,
        workspaceId: Number(workspaceId),
        onboardingStatus: status,
        model: this.model
      });
    } catch (err) {
      console.error("WorkspaceWizardController: Error loading workspace draft:", err);
      const isForbiddenOrNotFound = err.status === 404 || err.status === 403 || err.status === 401;
      const friendlyMessage = isForbiddenOrNotFound
        ? "Workspace draft not found or you do not have permission to access it."
        : (err.message || err.serverMessage || "Unable to load workspace draft. Please try again.");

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
        workspaceId: this.model.getWorkspaceId()
      });
    } else {
      // At step 'basics': return to workspaces list
      window.location.hash = 'workspaces';
    }
  }

  handleNext() {
    const current = this.model.getCurrentStep();
    if (current === 'basics') {
      this.handleBasicsSubmit();
    } else if (['brand_identity', 'welcome_message', 'brand_knowledge'].includes(current)) {
      this.handleBrandStepSubmit(current);
    }
    // Steps 5 & 6 (products & review): Next is disabled
  }

  handleStepClick(stepKey) {
    if (!this.model.getWorkspaceId()) return;

    this.model.setCurrentStep(stepKey);
    this.view.renderStep(stepKey, {
      model: this.model,
      workspaceId: this.model.getWorkspaceId()
    });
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
      workspaceId: this.model.getWorkspaceId()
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
          workspaceId: this.model.getWorkspaceId()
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
}
