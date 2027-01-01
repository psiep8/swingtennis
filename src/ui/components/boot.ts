// Modern boot screen (G9 UI-1/UI-4): hides raw HUD and pairing panel while the stadium loads, then fades out.
// DOM only; the game calls progress() while the assets load and ready() when the menu or match is ready.
export type BootScreen = {
  /** value 0..1 and the short line shown under the bar. */
  progress(value: number, label: string): void;
  /** Reveal the game/menu under the fading boot screen. Safe to call more than once. */
  ready(): void;
};

export function createBoot(): BootScreen {
  const root = document.querySelector<HTMLElement>('#boot');
  const bar = document.querySelector<HTMLElement>('#boot-bar');
  const step = document.querySelector<HTMLElement>('#boot-step');
  let done = false;

  return {
    progress(value, label) {
      if (done) return;
      const v = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
      if (bar) bar.style.transform = `scaleX(${v.toFixed(3)})`;
      if (step) step.textContent = label;
      root?.setAttribute('aria-valuenow', String(Math.round(v * 100)));
    },
    ready() {
      if (done) return;
      done = true;
      document.body.classList.add('pronto');
      if (!root) return;
      root.classList.add('done');
      window.setTimeout(() => {
        root.hidden = true;
      }, 320);
    },
  };
}
