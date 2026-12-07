// Préréglages qualité + résolution dynamique.
export const PRESETS = {
  low:    { pixelRatio: 0.75, shadows: false, drawDist: 140, particles: 0.4, fog: true, antialias: false },
  medium: { pixelRatio: 1.0,  shadows: false, drawDist: 220, particles: 0.7, fog: true, antialias: false },
  high:   { pixelRatio: 1.5,  shadows: true,  drawDist: 320, particles: 1.0, fog: true, antialias: true },
};

export function detectQuality() {
  const mem = navigator.deviceMemory || 4;
  const cores = navigator.hardwareConcurrency || 4;
  const coarse = matchMedia('(pointer: coarse)').matches;
  if (coarse && (mem <= 3 || cores <= 4)) return 'low';
  if (coarse) return 'medium';
  if (mem >= 8 && cores >= 8) return 'high';
  return 'medium';
}

// Ajuste le pixelRatio selon le temps d'image mesuré (moyenne glissante).
export function createDynRes(renderer, getPreset) {
  let avg = 16.7, scale = 1, cooldown = 0;
  return {
    sample(dtMs) {
      avg = avg * 0.95 + dtMs * 0.05;
      if (cooldown > 0) { cooldown--; return; }
      const target = getPreset().pixelRatio;
      if (avg > 24 && scale > 0.55) { scale -= 0.1; cooldown = 60; apply(); }
      else if (avg < 15 && scale < 1) { scale = Math.min(1, scale + 0.05); cooldown = 120; apply(); }
      function apply() { renderer.setPixelRatio(Math.min(devicePixelRatio || 1, target) * scale); }
    },
    reset() { scale = 1; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, getPreset().pixelRatio)); },
    get fpsAvg() { return 1000 / avg; },
  };
}
