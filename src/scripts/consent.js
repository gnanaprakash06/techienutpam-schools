const CONSENT_STORAGE_KEY = 'tn_schools_cookie_consent_v1';

/**
 * Safely parses stored consent preference from localStorage.
 */
function readStoredConsent() {
  try {
    const raw = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/**
 * Persists consent preference to localStorage.
 */
function saveConsent(analyticsAllowed) {
  const payload = {
    essential: true,
    analytics: Boolean(analyticsAllowed),
    updatedAt: new Date().toISOString(),
  };
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Storage may be unavailable in private browsing modes; runtime state still applies.
  }
  return payload;
}

/**
 * Dynamically injects Google Tag Manager only after explicit opt-in consent (Checklist §5 & §11).
 */
function loadGtmIfConfigured(gtmId) {
  if (!gtmId || document.getElementById('tn-gtm-script')) {
    return;
  }
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });

  const script = document.createElement('script');
  script.id = 'tn-gtm-script';
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(gtmId)}`;
  document.head.appendChild(script);
}

/**
 * Emits a conversion event when analytics consent has been granted.
 */
export function trackEvent(eventName, params = {}) {
  const state = readStoredConsent();
  if (!state?.analytics || !Array.isArray(window.dataLayer)) {
    return;
  }
  window.dataLayer.push({ event: eventName, ...params });
}

/**
 * Initializes the cookie consent banner and preference drawer.
 */
export function initCookieConsent() {
  const banner = document.getElementById('cookie-consent-banner');
  if (!banner) {
    return;
  }

  const gtmId = document.body.dataset.gtmId || '';
  const settingsPanel = document.getElementById('cookie-settings-panel');
  const toggleBtn = document.getElementById('cookie-toggle-settings');
  const saveBtn = document.getElementById('cookie-save-settings');
  const analyticsToggle = document.getElementById('cookie-analytics-toggle');

  const applyAndHide = (analyticsAllowed) => {
    saveConsent(analyticsAllowed);
    banner.classList.add('hidden');
    if (analyticsAllowed) {
      loadGtmIfConfigured(gtmId);
    }
  };

  const existing = readStoredConsent();
  if (!existing) {
    banner.classList.remove('hidden');
  } else {
    if (analyticsToggle) {
      analyticsToggle.checked = Boolean(existing.analytics);
    }
    if (existing.analytics) {
      loadGtmIfConfigured(gtmId);
    }
  }

  document.getElementById('cookie-accept-all')?.addEventListener('click', () => applyAndHide(true));
  document
    .getElementById('cookie-reject-nonessential')
    ?.addEventListener('click', () => applyAndHide(false));
  saveBtn?.addEventListener('click', () => applyAndHide(Boolean(analyticsToggle?.checked)));

  toggleBtn?.addEventListener('click', () => {
    const isHidden = settingsPanel?.classList.toggle('hidden');
    toggleBtn.setAttribute('aria-expanded', String(!isHidden));
    saveBtn?.classList.toggle('hidden', Boolean(isHidden));
  });

  document.querySelectorAll('[data-open-cookie-settings]').forEach((trigger) => {
    trigger.addEventListener('click', () => {
      const current = readStoredConsent();
      if (analyticsToggle) {
        analyticsToggle.checked = Boolean(current?.analytics);
      }
      settingsPanel?.classList.remove('hidden');
      saveBtn?.classList.remove('hidden');
      toggleBtn?.setAttribute('aria-expanded', 'true');
      banner.classList.remove('hidden');
    });
  });
}
