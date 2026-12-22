/**
 * WorkspaceWizardModel.js
 * Model managing workspace onboarding wizard state, step progression,
 * onboarding status caching, schema definitions, brand sections, and workspace creation.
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
    this.definitionsByKey = null;
    this.sectionsByKey = {};
    this.workspace = null;
    this.products = null;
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
    this.sectionsByKey = {};
    this.workspace = null;
    this.products = null;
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
   * Loads brand prompt section definitions once from API and caches them by section_key.
   * @returns {Promise<Record<string, object>>}
   */
  async loadDefinitions() {
    if (this.definitionsByKey) {
      return this.definitionsByKey;
    }
    const defs = await this.apiService.fetchBrandDefinitions('product');
    const map = {};
    if (Array.isArray(defs)) {
      defs.forEach(d => {
        const key = d.section_key || d.sectionKey;
        if (key) map[key] = d;
      });
    }
    this.definitionsByKey = map;
    return this.definitionsByKey;
  }

  getDefinitions() {
    return this.definitionsByKey || {};
  }

  getDefinition(sectionKey) {
    return this.definitionsByKey ? (this.definitionsByKey[sectionKey] || null) : null;
  }

  /**
   * Loads all saved prompt sections for the workspace and maps them by sectionKey.
   * @param {number} [workspaceId]
   * @returns {Promise<Record<string, object>>}
   */
  async loadSections(workspaceId) {
    const wsId = workspaceId || this.workspaceId;
    if (!wsId) {
      throw new Error("Workspace ID is required to fetch sections");
    }
    const res = await this.apiService.fetchWorkspaceSections(wsId);
    const sections = Array.isArray(res) ? res : (Array.isArray(res?.sections) ? res.sections : []);
    const map = {};
    sections.forEach(s => {
      const key = s.sectionKey || s.section_key;
      if (key) map[key] = s;
    });
    this.sectionsByKey = map;
    return this.sectionsByKey;
  }

  getSections() {
    return this.sectionsByKey || {};
  }

  getSectionData(sectionKey) {
    return this.sectionsByKey && this.sectionsByKey[sectionKey] ? this.sectionsByKey[sectionKey].data : null;
  }

  /**
   * Saves a brand prompt section for the workspace and updates the local cache.
   * @param {number} workspaceId
   * @param {string} sectionKey
   * @param {object} data
   * @returns {Promise<object>}
   */
  async saveSection(workspaceId, sectionKey, data) {
    const wsId = workspaceId || this.workspaceId;
    if (!wsId) {
      throw new Error("Workspace ID is required to save section");
    }
    const saved = await this.apiService.saveWorkspaceSection(wsId, sectionKey, data);
    this.sectionsByKey[sectionKey] = {
      sectionKey,
      data,
      ...(typeof saved === 'object' ? saved : {})
    };
    return saved;
  }

  /**
   * Loads a single workspace record by ID and caches it.
   * @param {number} workspaceId
   * @returns {Promise<object>}
   */
  async loadWorkspace(workspaceId) {
    const wsId = workspaceId || this.workspaceId;
    if (!wsId) {
      throw new Error("Workspace ID is required to load workspace");
    }
    const ws = await this.apiService.fetchWorkspace(wsId);
    this.workspace = ws;
    return ws;
  }

  getWorkspace() {
    return this.workspace;
  }

  /**
   * Updates workspace basics (name, currencyCode) via PUT /workspaces/:id
   * @param {number} workspaceId
   * @param {object} basics - { name, currencyCode }
   * @returns {Promise<object>}
   */
  async updateBasics(workspaceId, { name, currencyCode }) {
    const wsId = workspaceId || this.workspaceId;
    if (!wsId) {
      throw new Error("Workspace ID is required to update basics");
    }
    const updateData = {};
    if (name !== undefined) updateData.name = name;
    if (currencyCode !== undefined) updateData.currencyCode = currencyCode;

    const updated = await this.apiService.updateWorkspace(wsId, updateData);

    if (this.workspace) {
      this.workspace = {
        ...this.workspace,
        ...updateData
      };
    }

    if (this.dashboardModel) {
      this.dashboardModel.cachedUserWorkspaces = null;
      this.dashboardModel.cachedAllWorkspaces = null;
    }

    return updated;
  }

  /**
   * Loads products for the workspace from API and caches them.
   * @param {number} [workspaceId]
   * @returns {Promise<Array<object>>}
   */
  async loadProducts(workspaceId) {
    const wsId = workspaceId || this.workspaceId;
    if (!wsId) {
      throw new Error("Workspace ID is required to fetch products");
    }
    const res = await this.apiService.fetchWorkspaceProducts(wsId);
    let list = [];
    if (Array.isArray(res)) {
      list = res;
    } else if (res && Array.isArray(res.products)) {
      list = res.products;
    } else if (res && Array.isArray(res.data)) {
      list = res.data;
    }
    this.products = list;
    return this.products;
  }

  getProducts() {
    return this.products || [];
  }

  /**
   * Creates a new product for the workspace via POST /products/
   * @param {object} productData
   * @returns {Promise<object>}
   */
  async createProduct(productData) {
    const created = await this.apiService.createProduct(productData);
    if (!this.products) {
      this.products = [];
    }
    this.products.push(created);
    return created;
  }

  /**
   * Fetches the assembled prompt preview for the workspace.
   * @param {number} [workspaceId]
   * @returns {Promise<{ protocolVersion: string, template: string }>}
   */
  async fetchPromptPreview(workspaceId) {
    const wsId = workspaceId || this.workspaceId;
    if (!wsId) {
      throw new Error("Workspace ID is required to fetch prompt preview");
    }
    return await this.apiService.fetchPromptPreview(wsId);
  }

  /**
   * Activates the workspace via POST /workspaces/:id/activate
   * @param {number} [workspaceId]
   * @returns {Promise<object>}
   */
  async activateWorkspace(workspaceId) {
    const wsId = workspaceId || this.workspaceId;
    if (!wsId) {
      throw new Error("Workspace ID is required to activate workspace");
    }
    const activated = await this.apiService.activateWorkspace(wsId);
    if (this.workspace) {
      this.workspace = {
        ...this.workspace,
        ...(typeof activated === 'object' ? activated : {}),
        status: 'active'
      };
    }
    return activated;
  }

  /**
   * Computes product catalog statistics for the workspace.
   * @returns {{ totalProducts: number, activeWithStock: number, totalStock: number }}
   */
  getProductStats() {
    const products = this.products || [];
    let totalStock = 0;
    let activeWithStock = 0;

    for (const p of products) {
      const isActive = p.isActive !== false && p.is_active !== false && p.isActive !== 0 && p.is_active !== 0;
      const variants = p.productVariants || p.product_variants || [];
      let productStock = 0;
      let hasPositiveVariant = false;

      for (const v of variants) {
        const s = typeof v.stock === 'number' ? v.stock : (parseInt(v.stock, 10) || 0);
        productStock += s;
        if (s > 0) hasPositiveVariant = true;
      }

      totalStock += productStock;
      if (isActive && hasPositiveVariant) {
        activeWithStock++;
      }
    }

    return {
      totalProducts: products.length,
      activeWithStock,
      totalStock
    };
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
      const isStatusActive = this.onboardingStatus.status === 'active' || this.workspace?.status === 'active';
      return Boolean(this.onboardingStatus.canActivate || isStatusActive);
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
