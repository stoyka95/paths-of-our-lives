const reduced =
  typeof window === 'undefined' ? null : window.matchMedia('(prefers-reduced-motion: reduce)');

export const prefersReducedMotion = (): boolean => reduced?.matches ?? false;
