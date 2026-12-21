/**
 * WorkspaceWizardController.js
 * Orchestrates the workspace onboarding wizard steps, routing, validation,
 * draft resumption, and workspace creation.
 */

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
      const status = await this.model.fetchOnboardingStatus(workspaceId);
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
      console.error("WorkspaceWizardController: Error fetching onboarding status:", err);
      const isForbiddenOrNotFound = err.status === 404 || err.status === 403 || err.status === 401;
      const friendlyMessage = isForbiddenOrNotFound
        ? "Workspace draft not found or you do not have permission to access it."
        : (err.message || err.serverMessage || "Unable to load workspace draft. Please try again.");

      this.view.renderNotFound(friendlyMessage);
    }
  }

  handleBack() {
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
    }
    // Steps 2-6 placeholders: Next is disabled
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

    // If new workspace: create via POST /workspaces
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
        // Let hashchange listener trigger handleNavigation to open the draft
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

    // If already has workspaceId (resuming draft): advance to next step (brand_identity)
    const nextStep = 'brand_identity';
    this.model.setCurrentStep(nextStep);
    this.view.renderStep(nextStep, {
      model: this.model,
      workspaceId: this.model.getWorkspaceId()
    });
  }
}
