import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { initCookieConsent, trackEvent } from './consent.js';
import { initAuditForms } from './audit-form.js';

/**
 * Updates floating navbar shell state and scroll progress hairline.
 */
function updateNavbarState(header, scrollY, progress) {
  if (!header) {
    return;
  }
  header.classList.toggle('is-scrolled', scrollY > 36);
  const clamped = Math.min(1, Math.max(0, Number.isFinite(progress) ? progress : 0));
  header.style.setProperty('--scroll-progress', clamped.toFixed(4));
}

/**
 * Initializes Lenis smooth scrolling and navbar scroll sync (respects reduced motion).
 */
function initSmoothScroll() {
  const header = document.getElementById('site-header');
  const readNative = () => {
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    updateNavbarState(header, window.scrollY, maxScroll > 0 ? window.scrollY / maxScroll : 0);
  };

  readNative();

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    window.addEventListener('scroll', readNative, { passive: true });
    return null;
  }

  const lenis = new Lenis({
    autoRaf: true,
    duration: 1.08,
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    smoothWheel: true,
    anchors: { offset: -96 },
    stopInertiaOnNavigate: true,
  });

  lenis.on('scroll', ({ scroll, progress }) => {
    updateNavbarState(header, scroll, progress);
  });

  return lenis;
}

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
 * Manages accessible open/close, slide transitions, and Escape handling for the mobile drawer.
 */
function initMobileMenu(lenis = null) {
  const openBtn = document.getElementById('mobile-menu-open');
  const closeBtn = document.getElementById('mobile-menu-close');
  const drawer = document.getElementById('mobile-nav-drawer');
  if (!openBtn || !closeBtn || !drawer) {
    return;
  }

  const closeDrawer = (restoreFocus = true) => {
    drawer.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
    drawer.inert = true;
    openBtn.setAttribute('aria-expanded', 'false');
    lenis?.start();
    if (restoreFocus) {
      openBtn.focus();
    }
  };

  openBtn.addEventListener('click', () => {
    drawer.inert = false;
    drawer.setAttribute('aria-hidden', 'false');
    drawer.classList.add('is-open');
    openBtn.setAttribute('aria-expanded', 'true');
    lenis?.stop();
    closeBtn.focus();
  });

  closeBtn.addEventListener('click', () => closeDrawer(true));

  drawer.addEventListener('click', (event) => {
    if (event.target === drawer) {
      closeDrawer(true);
    }
  });

  drawer.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => closeDrawer(false));
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && drawer.classList.contains('is-open')) {
      closeDrawer(true);
    }
  });
}

/**
 * Activates a tab and corresponding animated panel inside the 8-pillar explorer.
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
 * Reveals below-the-fold sections and cards progressively via IntersectionObserver.
 */
function initScrollReveals() {
  const targets = Array.from(document.querySelectorAll('[data-reveal]'));
  if (!targets.length) {
    return;
  }

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reducedMotion || !('IntersectionObserver' in window)) {
    targets.forEach((el) => el.classList.add('is-visible'));
    return;
  }

  document.documentElement.classList.add('motion-ready');

  const observer = new IntersectionObserver(
    (entries, obs) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) {
          return;
        }
        entry.target.classList.add('is-visible');
        obs.unobserve(entry.target);
      });
    },
    { threshold: 0.08, rootMargin: '0px 0px -32px 0px' }
  );

  targets.forEach((el) => {
    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.92) {
      el.classList.add('is-visible');
    } else {
      observer.observe(el);
    }
  });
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
  const lenis = initSmoothScroll();
  updateCurrentYear();
  initMobileMenu(lenis);
  initPillarTabs();
  initScrollReveals();
  initCookieConsent();
  initAuditForms();
  initClickTracking();
});
