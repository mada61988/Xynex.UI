import { AuthModel } from './models/AuthModel.js';
import { DashboardModel } from './models/DashboardModel.js';
import { AuthView } from './views/AuthView.js';
import { DashboardView } from './views/DashboardView.js';
import { DockView } from './views/DockView.js';
import { AuthController } from './controllers/AuthController.js';
import { DashboardController } from './controllers/DashboardController.js';
import { DockController } from './controllers/DockController.js';
import { WorkspaceWizardModel } from './models/WorkspaceWizardModel.js';
import { WorkspaceWizardView } from './views/WorkspaceWizardView.js';
import { WorkspaceWizardController } from './controllers/WorkspaceWizardController.js';
import { init3DEffects, initDockEffects } from './utils/uiEffects.js';

// S7: Global capture-phase error listener for image fallbacks (registered once at module level)
if (!window.__syncora_img_error_bound) {
  window.__syncora_img_error_bound = true;

  const ICON_CLASS_MAP = {
    box: 'fa-solid fa-box text-zinc-600',
    image: 'fa-solid fa-image text-xs text-zinc-600'
  };

  document.addEventListener('error', (e) => {
    const target = e.target;
    if (!target || target.tagName !== 'IMG') return;

    if (target.hasAttribute('data-fallback-remove')) {
      target.remove();
      return;
    }

    if (target.hasAttribute('data-fallback-initial')) {
      const initial = target.getAttribute('data-fallback-initial') || 'U';
      const placeholder = document.createElement('div');
      placeholder.className = 'w-full h-full flex items-center justify-center bg-zinc-800 border border-zinc-700 font-bold text-xs text-zinc-300 rounded-full';
      placeholder.textContent = initial;
      target.replaceWith(placeholder);
      return;
    }

    if (target.hasAttribute('data-fallback-icon')) {
      const iconKey = target.getAttribute('data-fallback-icon');
      const iconClass = ICON_CLASS_MAP[iconKey];
      if (iconClass) {
        const iconElem = document.createElement('i');
        iconElem.className = iconClass;
        target.replaceWith(iconElem);
      }
    }
  }, true);

  // S7: Global delegated action handler for reload
  document.addEventListener('click', (e) => {
    if (e.target && e.target.closest('[data-action="reload-page"]')) {
      window.location.reload();
    }
  });
}

document.addEventListener('DOMContentLoaded', async () => {
  // Auto-normalize 127.0.0.1 to localhost for Clerk dev instance cookie compatibility
  if (typeof window !== 'undefined' && window.location.hostname === '127.0.0.1') {
    window.location.hostname = 'localhost';
    return;
  }

  const path = window.location.pathname;
  const isDashboard = path.includes('dashboard.html') || path.endsWith('/dashboard');

  // 1. Core Authentication & Route Protection (Required on all pages)
  const authModel = new AuthModel();
  const authView = new AuthView();
  const authController = new AuthController(authModel, authView);
  try {
    await authController.init(path);
  } catch (err) {
    console.error("Auth init error:", err);
  }

  // If redirecting unauthenticated visitor away from dashboard, avoid running dashboard controllers
  if (isDashboard && !authModel.user) {
    return;
  }

  // 2. Landing Page Layout (Dock & Drawer)
  if (document.querySelector('.awwwards-dock') || document.getElementById('mobile-drawer-toggle')) {
    const dockView = new DockView();
    const dockController = new DockController(dockView);
    dockController.init();
  }

  // 3. Dashboard Interactivity (Metrics, Dock & Navigation)
  if (isDashboard || document.getElementById('dashboard-dock') || document.getElementById('sidebar')) {
    const dashboardModel = new DashboardModel();
    const dashboardView = new DashboardView();
    const wizardModel = new WorkspaceWizardModel(dashboardModel.apiService, dashboardModel);
    const wizardView = new WorkspaceWizardView();
    const wizardController = new WorkspaceWizardController(wizardModel, wizardView, dashboardModel);
    wizardController.init();

    const dashboardController = new DashboardController(dashboardModel, dashboardView, authModel, wizardController);
    dashboardController.init();
  }

  // 4. Initialize executive 3D card tilt & floating dock effects
  init3DEffects();
  initDockEffects();
});
