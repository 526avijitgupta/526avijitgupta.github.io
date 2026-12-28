/* First-party, minimal GoatCounter integration. No third-party script runs here. */
(() => {
  "use strict";

  const path = document.currentScript?.dataset.path;
  const preferenceKey = "site-analytics-disabled";
  const toggle = document.getElementById("analytics-toggle");
  const status = document.getElementById("analytics-status");

  function browserOptOut() {
    return navigator.globalPrivacyControl === true ||
      navigator.doNotTrack === "1" || navigator.doNotTrack === "yes";
  }

  function analyticsDisabled() {
    try {
      return browserOptOut() || localStorage.getItem(preferenceKey) === "1";
    } catch {
      return true; // If we cannot read the preference, do not count.
    }
  }

  function updatePreference() {
    if (!toggle || !status) return;
    if (browserOptOut()) {
      status.textContent = "Analytics is disabled by your browser's privacy preference.";
      toggle.hidden = true;
      return;
    }
    try {
      const disabled = localStorage.getItem(preferenceKey) === "1";
      status.textContent = disabled ? "Analytics is disabled in this browser." : "Analytics is enabled in this browser.";
      toggle.textContent = disabled ? "Enable analytics" : "Disable analytics";
      toggle.hidden = false;
    } catch {
      status.textContent = "Analytics is disabled because your browser prevents access to the preference.";
      toggle.hidden = true;
    }
  }

  if (toggle && status) {
    toggle.addEventListener("click", () => {
      try {
        if (localStorage.getItem(preferenceKey) === "1") {
          localStorage.removeItem(preferenceKey);
        } else {
          localStorage.setItem(preferenceKey, "1");
        }
      } catch {
        status.textContent = "Couldn't save the preference. You can also block goatcounter.com in your browser.";
        return;
      }
      updatePreference();
    });
    updatePreference();
  }

  // The build supplies a fixed public path, never the visitor's URL, search,
  // query parameters, referrer, screen size, game state, or an identifier.
  if (location.origin !== "https://avijitgupta.com" ||
      !path || !path.startsWith("/") || path.startsWith("//") || /[?#]/.test(path)) return;

  function count() {
    if (analyticsDisabled()) return;
    const endpoint = "https://avijitgupta.goatcounter.com/count?p=" + encodeURIComponent(path);
    // GoatCounter's /count endpoint supports GET requests without its script.
    // Send no cookies or referrer and do not cache the count.
    fetch(endpoint, {
      method: "GET",
      mode: "no-cors",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      cache: "no-store",
      keepalive: true
    }).catch(() => {}); // Counting must never affect the site or games.
  }

  // Do not compete with the experiment's initial assets.
  if (document.readyState === "complete") count();
  else window.addEventListener("load", count, { once: true });
})();
