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

// Global window registration for non-module calls
if (typeof window !== 'undefined') {
  window.init3DEffects = init3DEffects;
}
