import { initCookieConsent, trackEvent } from './consent.js';
import { initAuditForms } from './audit-form.js';

/**
 * Syncs footer copyright year dynamically so the year is never hard-coded (Checklist §3).
 */
function updateCurrentYear() {
  const year = String(new Date().getFullYear());
  document.querySelectorAll('[data-current-year]').forEach((el) => {
    el.textContent = year;
  });
}

/**
 * Manages accessible open/close and Escape handling for the mobile drawer.
 */
function initMobileMenu() {
  const openBtn = document.getElementById('mobile-menu-open');
  const closeBtn = document.getElementById('mobile-menu-close');
  const drawer = document.getElementById('mobile-nav-drawer');
  if (!openBtn || !closeBtn || !drawer) {
    return;
  }

  const closeDrawer = () => {
    drawer.classList.add('hidden');
    openBtn.setAttribute('aria-expanded', 'false');
    openBtn.focus();
  };

  openBtn.addEventListener('click', () => {
    drawer.classList.remove('hidden');
    openBtn.setAttribute('aria-expanded', 'true');
    closeBtn.focus();
  });

  closeBtn.addEventListener('click', closeDrawer);

  drawer.addEventListener('click', (event) => {
    if (event.target === drawer) {
      closeDrawer();
    }
  });

  drawer.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => {
      drawer.classList.add('hidden');
      openBtn.setAttribute('aria-expanded', 'false');
    });
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !drawer.classList.contains('hidden')) {
      closeDrawer();
    }
  });
}

/**
 * Activates a tab and corresponding panel inside the 8-pillar explorer.
 */
function activatePillarTab(tabs, panels, targetId, moveFocus = false) {
  tabs.forEach((tab) => {
    const isMatch = tab.dataset.pillarTarget === targetId;
    tab.setAttribute('aria-selected', String(isMatch));
    tab.tabIndex = isMatch ? 0 : -1;
    if (isMatch && moveFocus) {
      tab.focus();
    }
  });

  panels.forEach((panel) => {
    const isMatch = panel.dataset.pillarPanel === targetId;
    panel.hidden = !isMatch;
    panel.dataset.active = String(isMatch);
  });
}

/**
 * Wires WAI-ARIA tab switching and hash deep-linking for the 8 solution pillars.
 */
function initPillarTabs() {
  const container = document.querySelector('[data-pillar-explorer]');
  if (!container) {
    return;
  }

  const tabs = Array.from(container.querySelectorAll('[role="tab"]'));
  const panels = Array.from(container.querySelectorAll('[role="tabpanel"]'));
  if (!tabs.length || !panels.length) {
    return;
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => {
      const id = tab.dataset.pillarTarget;
      activatePillarTab(tabs, panels, id);
      trackEvent('pillar_tab_click', { pillar: id });
    });

    tab.addEventListener('keydown', (event) => {
      let nextIndex = null;
      if (event.key === 'ArrowRight') nextIndex = (index + 1) % tabs.length;
      if (event.key === 'ArrowLeft') nextIndex = (index - 1 + tabs.length) % tabs.length;
      if (event.key === 'Home') nextIndex = 0;
      if (event.key === 'End') nextIndex = tabs.length - 1;
      if (nextIndex === null) return;

      event.preventDefault();
      activatePillarTab(tabs, panels, tabs[nextIndex].dataset.pillarTarget, true);
    });
  });

  const hashId = window.location.hash.replace('#', '');
  if (hashId && tabs.some((tab) => tab.dataset.pillarTarget === hashId)) {
    activatePillarTab(tabs, panels, hashId);
  }
}

/**
 * Tracks direct phone and WhatsApp clicks when analytics consent is active.
 */
function initClickTracking() {
  document.querySelectorAll('[data-track]').forEach((el) => {
    el.addEventListener('click', () => {
      trackEvent(el.dataset.track, { href: el.getAttribute('href') || '' });
    });
  });
}

document.addEventListener('DOMContentLoaded', () => {
  updateCurrentYear();
  initMobileMenu();
  initPillarTabs();
  initCookieConsent();
  initAuditForms();
  initClickTracking();
});
