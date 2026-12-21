/**
 * WorkspaceWizardModel.js
 * Model managing workspace onboarding wizard state, step progression,
 * onboarding status caching, and workspace creation.
 */

export class WorkspaceWizardModel {
  constructor(apiService, dashboardModel = null) {
    this.apiService = apiService;
    this.dashboardModel = dashboardModel;
    this.workspaceId = null;
    this.steps = [
      'basics',
      'brand_identity',
      'welcome_message',
      'brand_knowledge',
      'products',
      'review'
    ];
    this.currentStep = 'basics';
    this.onboardingStatus = null;
  }

  setWorkspaceId(id) {
    this.workspaceId = id ? Number(id) : null;
  }

  getWorkspaceId() {
    return this.workspaceId;
  }

  getSteps() {
    return [...this.steps];
  }

  setCurrentStep(step) {
    if (this.steps.includes(step)) {
      this.currentStep = step;
    }
  }

  getCurrentStep() {
    return this.currentStep;
  }

  setOnboardingStatus(status) {
    this.onboardingStatus = status;
  }

  getOnboardingStatus() {
    return this.onboardingStatus;
  }

  reset() {
    this.workspaceId = null;
    this.currentStep = 'basics';
    this.onboardingStatus = null;
  }

  async fetchOnboardingStatus(workspaceId) {
    const wsId = workspaceId || this.workspaceId;
    if (!wsId) {
      throw new Error("Workspace ID is required to fetch onboarding status");
    }
    const status = await this.apiService.fetchOnboardingStatus(wsId);
    this.onboardingStatus = status;
    return status;
  }

  /**
   * Determines first incomplete step in order:
   * basics -> brand sections in order (brand_identity, welcome_message, brand_knowledge) -> products -> review
   * @returns {string} stepKey
   */
  getFirstIncompleteStep() {
    if (!this.onboardingStatus || !this.onboardingStatus.checks) {
      return 'basics';
    }

    const { checks } = this.onboardingStatus;

    // 1. Basics Check
    if (!checks.basics?.ok) {
      return 'basics';
    }

    // 2. Brand Sections Check in order
    const missing = Array.isArray(checks.brandSections?.missing) ? checks.brandSections.missing : [];
    const invalid = Array.isArray(checks.brandSections?.invalid) ? checks.brandSections.invalid : [];
    const incomplete = new Set([...missing, ...invalid]);

    const brandOrder = ['brand_identity', 'welcome_message', 'brand_knowledge'];
    for (const key of brandOrder) {
      if (incomplete.has(key)) {
        return key;
      }
    }

    // 3. Products Check
    if (!checks.products?.ok) {
      return 'products';
    }

    // 4. Review Step
    return 'review';
  }

  isStepComplete(stepKey) {
    if (!this.onboardingStatus || !this.onboardingStatus.checks) {
      return false;
    }
    const { checks } = this.onboardingStatus;

    if (stepKey === 'basics') {
      return Boolean(checks.basics?.ok);
    }
    if (stepKey === 'products') {
      return Boolean(checks.products?.ok);
    }
    if (stepKey === 'review') {
      return Boolean(this.onboardingStatus.canActivate);
    }

    const missing = Array.isArray(checks.brandSections?.missing) ? checks.brandSections.missing : [];
    const invalid = Array.isArray(checks.brandSections?.invalid) ? checks.brandSections.invalid : [];
    return !missing.includes(stepKey) && !invalid.includes(stepKey);
  }

  async createWorkspace(payload) {
    let created;
    if (this.dashboardModel && typeof this.dashboardModel.createWorkspace === 'function') {
      created = await this.dashboardModel.createWorkspace(payload);
    } else {
      created = await this.apiService.createWorkspace(payload);
    }

    if (created && created.id) {
      this.workspaceId = Number(created.id);
    }
    return created;
  }
}
