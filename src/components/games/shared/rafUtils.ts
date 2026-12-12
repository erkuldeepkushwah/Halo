/**
 * Runs a variable-interval stepped animation (such as a roulette wheel chase)
 * synchronized to requestAnimationFrame timestamps so frame pacing stays smooth
 * and never drifts or stacks timers on mobile devices.
 *
 * Returns a cancel function that immediately stops the sequence.
 */
export function runRafStepSequence(
  totalSteps: number,
  getStepDelayMs: (stepIndex: number) => number,
  onStep: (stepIndex: number) => void,
  onComplete: () => void
): () => void {
  let cancelled = false;
  let rafId: number | null = null;
  let currentStep = 0;
  let nextStepAt = performance.now() + getStepDelayMs(0);

  const tick = (now: number) => {
    if (cancelled) return;
    while (now >= nextStepAt && currentStep < totalSteps) {
      onStep(currentStep);
      currentStep += 1;
      if (currentStep >= totalSteps) {
        onComplete();
        return;
      }
      nextStepAt += getStepDelayMs(currentStep);
    }
    rafId = requestAnimationFrame(tick);
  };

  rafId = requestAnimationFrame(tick);

  return () => {
    cancelled = true;
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  };
}
