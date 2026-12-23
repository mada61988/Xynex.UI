/**
 * SYNCORA UI Effects Engine
 * Provides subtle, executive-grade 3D card perspective tilt and cursor-tracking ambient lighting.
 * Built with strict performance caps (max ±4deg tilt) and prefers-reduced-motion guards.
 */

export function init3DEffects() {
  if (typeof window === 'undefined') return;

  // Check user motion preferences
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return;
  }

  const cards = document.querySelectorAll('.card-3d');
  cards.forEach((card) => {
    // Guard against attaching duplicate listeners on tab switches
    if (card.dataset.tiltBound === 'true') {
      return;
    }
    card.dataset.tiltBound = 'true';

    // Ensure relative positioning and overflow containment
    if (!card.style.position || card.style.position === 'static') {
      card.style.position = 'relative';
    }

    const handleMouseMove = (e) => {
      const rect = card.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      const centerX = rect.width / 2;
      const centerY = rect.height / 2;

      // Max tilt capped strictly at ±4 degrees
      const rotateX = ((y - centerY) / centerY) * -4;
      const rotateY = ((x - centerX) / centerX) * 4;

      card.style.transform = `perspective(1000px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) translateY(-2px)`;

      // Subtle ambient cursor-tracking radial highlight in Syncora signature orange (#FF6B1A)
      const percentX = Math.round((x / rect.width) * 100);
      const percentY = Math.round((y / rect.height) * 100);
      card.style.backgroundImage = `radial-gradient(circle 280px at ${percentX}% ${percentY}%, rgba(255, 107, 26, 0.08), transparent 70%)`;
    };

    const handleMouseLeave = () => {
      card.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg) translateY(0)';
      card.style.backgroundImage = 'none';
    };

    card.addEventListener('mousemove', handleMouseMove, { passive: true });
    card.addEventListener('mouseleave', handleMouseLeave, { passive: true });
  });
}

/**
 * Initializes interactive behaviors for the Auto-Hide Bottom-Center Floating Dock:
 * 1. Proximity auto-hide trigger zone: Reveals dock when cursor enters bottom ~70px of viewport.
 * 2. Magnetic proximity magnification: Scales and lifts adjacent icons on desktop mousemove.
 * 3. Spring bounce micro-interaction on click.
 * 4. Respects prefers-reduced-motion: reduce.
 */
export function initDockEffects() {
  if (typeof window === 'undefined') return;

  const dock = document.getElementById('dashboard-dock');
  if (!dock || dock.dataset.dockBound === 'true') return;
  dock.dataset.dockBound = 'true';

  const prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // 1. Bottom Trigger Zone Sensing (~70px from bottom edge)
  let isTicking = false;
  const handleWindowMouseMove = (e) => {
    if (isTicking) return;
    isTicking = true;
    requestAnimationFrame(() => {
      isTicking = false;
      const threshold = window.innerHeight - 70;
      if (e.clientY >= threshold) {
        dock.classList.add('dock-revealed');
      } else if (e.clientY < threshold - 25 && !dock.matches(':hover') && !dock.matches(':focus-within')) {
        dock.classList.remove('dock-revealed');
      }
    });
  };
  window.addEventListener('mousemove', handleWindowMouseMove, { passive: true });

  if (prefersReducedMotion) {
    return;
  }

  // 2. Magnetic Proximity Magnification Across Dock Items (Desktop >= 768px)
  const items = dock.querySelectorAll('.dock-item');
  const maxRadius = 110;

  const handleDockMouseMove = (e) => {
    if (window.innerWidth < 768) return;

    items.forEach((item) => {
      const rect = item.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const dist = Math.abs(e.clientX - centerX);

      if (dist < maxRadius) {
        const t = dist / maxRadius;
        // Smooth cosine easing curve
        const intensity = Math.cos((t * Math.PI) / 2);
        const scale = 1 + intensity * 0.28;
        const lift = -intensity * 8;
        item.style.transform = `translateY(${lift.toFixed(1)}px) scale(${scale.toFixed(3)})`;
      } else {
        item.style.transform = 'translateY(0px) scale(1)';
      }
    });
  };

  const handleDockMouseLeave = () => {
    items.forEach((item) => {
      item.style.transform = 'translateY(0px) scale(1)';
    });
  };

  dock.addEventListener('mousemove', handleDockMouseMove, { passive: true });
  dock.addEventListener('mouseleave', handleDockMouseLeave, { passive: true });

  // 3. Spring Bounce Animation on Item Click
  items.forEach((item) => {
    item.addEventListener('click', () => {
      item.classList.remove('animate-bounce-click');
      void item.offsetWidth; // Reflow to restart animation cleanly
      item.classList.add('animate-bounce-click');
      setTimeout(() => {
        item.classList.remove('animate-bounce-click');
      }, 400);
    });
  });
}

// Global window registration for non-module calls
if (typeof window !== 'undefined') {
  window.init3DEffects = init3DEffects;
  window.initDockEffects = initDockEffects;
}
