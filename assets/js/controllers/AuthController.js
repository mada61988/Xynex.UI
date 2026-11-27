import { getAppUrl } from '../config.js';

export class AuthController {
  constructor(model, view) {
    this.model = model;
    this.view = view;
  }

  async init(path) {
    try {
      await this.model.init();
    } catch (e) {
      console.error("Auth init failed:", e);
    }

    const isDashboard = path.includes('dashboard.html') || path.endsWith('/dashboard');
    const isSignIn = path.includes('signin.html') || path.endsWith('/signin');
    const isSignUp = path.includes('signup.html') || path.endsWith('/signup');
    const homeUrl = getAppUrl('index.html');
    const signinUrl = getAppUrl('signin.html');
    const dashboardUrl = getAppUrl('dashboard.html');

    // Strict Route Protection Guard (Initial Load)
    if (!this.model.user && isDashboard) {
      const overlayText = document.getElementById('page-loading-text');
      if (overlayText) overlayText.textContent = "Redirecting to Sign In...";
      const overlay = document.getElementById('page-loading-overlay');
      if (overlay) overlay.classList.remove('hidden');
      window.location.href = signinUrl;
      return;
    }

    if (this.model.user && (isSignIn || isSignUp)) {
      window.location.href = dashboardUrl;
      return;
    }

    // Reactive Auth State Listener
    this.model.onAuthStateChange(({ session, user }) => {
      if (session === null || user === null) {
        if (isDashboard) {
          window.location.href = homeUrl;
        } else {
          this.updateLandingAuthUI(false);
        }
      } else if (user) {
        if (isSignIn || isSignUp) {
          window.location.href = dashboardUrl;
        } else {
          this.updateLandingAuthUI(true);
        }
      }
    });

    // Orchestrate views based on current path
    if (isSignIn) {
      await this.view.mountSignIn(this.model.clerk);
    } else if (isSignUp) {
      await this.view.mountSignUp(this.model.clerk);
    } else if (isDashboard) {
      this.view.mountUserButton(this.model.clerk);
    } else {
      this.updateLandingAuthUI(Boolean(this.model.user));
    }
  }

  updateLandingAuthUI(isAuthenticated) {
    const guestGroup = document.querySelectorAll('.auth-guest-only');
    const userGroup = document.querySelectorAll('.auth-user-only');
    if (isAuthenticated) {
      guestGroup.forEach(el => el.classList.add('hidden'));
      userGroup.forEach(el => el.classList.remove('hidden'));
      if (this.model.clerk) {
        this.view.mountUserButton(this.model.clerk);
      }
    } else {
      guestGroup.forEach(el => el.classList.remove('hidden'));
      userGroup.forEach(el => el.classList.add('hidden'));
    }
  }
}
