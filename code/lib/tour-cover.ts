// Turns the screen black before moving to the tour from inside the app, so
// the next screen never flashes before Pip says hi. Pip's hello removes it;
// the timer is only a safety net.
export function coverForTour() {
  const d = document.documentElement;
  d.setAttribute("data-tour-black", "");
  setTimeout(() => d.removeAttribute("data-tour-black"), 6000);
}

// Melts the black cover away (the tour's first screen is ready under it).
export function uncoverTour() {
  const d = document.documentElement;
  if (!d.hasAttribute("data-tour-black")) return;
  d.setAttribute("data-tour-black", "fade");
  setTimeout(() => d.removeAttribute("data-tour-black"), 800);
}
