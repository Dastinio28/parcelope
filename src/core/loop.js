// Boucle à pas fixe (60 Hz) avec interpolation et rendu séparé.
export const STEP = 1 / 60;
export function createLoop({ update, render, maxSteps = 5 }) {
  let acc = 0, last = 0, running = false, raf = 0, timeScale = 1;
  const frame = (tMs) => {
    raf = requestAnimationFrame(frame);
    const t = tMs / 1000;
    let dt = last ? t - last : STEP;
    last = t;
    if (dt > 0.25) dt = 0.25;
    acc += dt * timeScale;
    let n = 0;
    while (acc >= STEP && n < maxSteps) { update(STEP); acc -= STEP; n++; }
    if (n === maxSteps) acc = 0;
    render(acc / STEP, dt);
  };
  return {
    start() { if (!running) { running = true; last = 0; raf = requestAnimationFrame(frame); } },
    stop() { running = false; cancelAnimationFrame(raf); },
    setTimeScale(s) { timeScale = s; },
    get timeScale() { return timeScale; },
    get running() { return running; },
  };
}
