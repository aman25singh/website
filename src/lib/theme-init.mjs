// Runs in <head> before first paint, so a saved light/dark choice never
// flashes the wrong theme. Kept here as a string so astro.config.mjs can hash
// the exact same text for the Content Security Policy.
export const THEME_INIT = `(function(){try{var t=localStorage.getItem("theme");if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t)}catch(e){}})();`;
