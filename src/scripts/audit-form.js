import { trackEvent } from './consent.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const INDIA_MOBILE_PATTERN = /^[6-9]\d{9}$/;

/**
 * Strips spaces/dashes and optional +91/91/0 prefix to validate 10-digit Indian mobile numbers.
 */
function normalizeIndianPhone(rawPhone) {
  const digits = rawPhone.replace(/[\s()-]/g, '');
  if (digits.startsWith('+91')) {
    return digits.slice(3);
  }
  if (digits.startsWith('91') && digits.length === 12) {
    return digits.slice(2);
  }
  if (digits.startsWith('0') && digits.length === 11) {
    return digits.slice(1);
  }
  return digits;
}

/**
 * Validates optional URL input cleanly without rejecting empty values.
 */
function isValidOptionalUrl(rawUrl) {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Shows or clears an inline field validation message with proper ARIA attributes.
 */
function setFieldError(inputEl, message) {
  const errorEl = document.getElementById(`${inputEl.id}-error`);
  if (!errorEl) {
    return;
  }
  if (message) {
    inputEl.setAttribute('aria-invalid', 'true');
    inputEl.setAttribute('aria-describedby', errorEl.id);
    errorEl.textContent = message;
    errorEl.classList.remove('hidden');
    return;
  }
  inputEl.removeAttribute('aria-invalid');
  inputEl.removeAttribute('aria-describedby');
  errorEl.textContent = '';
  errorEl.classList.add('hidden');
}

/**
 * Validates all required form fields and returns the first invalid element or null.
 */
function validateFormFields(form) {
  const fields = {
    school: form.elements.schoolName,
    name: form.elements.contactName,
    phone: form.elements.phone,
    email: form.elements.email,
    city: form.elements.city,
    website: form.elements.websiteUrl,
    consent: form.elements.privacyConsent,
  };

  let firstInvalid = null;
  const markInvalid = (el, msg) => {
    setFieldError(el, msg);
    if (!firstInvalid) {
      firstInvalid = el;
    }
  };

  if (!fields.school.value.trim()) {
    markInvalid(fields.school, 'Please enter your school name.');
  } else {
    setFieldError(fields.school, '');
  }

  if (!fields.name.value.trim()) {
    markInvalid(fields.name, 'Please enter your name and role.');
  } else {
    setFieldError(fields.name, '');
  }

  const normalizedPhone = normalizeIndianPhone(fields.phone.value);
  if (!INDIA_MOBILE_PATTERN.test(normalizedPhone)) {
    markInvalid(
      fields.phone,
      'Enter a valid 10-digit Indian mobile number (e.g. +91 98765 43210).'
    );
  } else {
    setFieldError(fields.phone, '');
  }

  if (!EMAIL_PATTERN.test(fields.email.value.trim())) {
    markInvalid(fields.email, 'Enter a valid email address (e.g. principal@school.edu.in).');
  } else {
    setFieldError(fields.email, '');
  }

  if (!fields.city.value.trim()) {
    markInvalid(fields.city, 'Please enter your school city or district.');
  } else {
    setFieldError(fields.city, '');
  }

  if (!isValidOptionalUrl(fields.website.value)) {
    markInvalid(fields.website, 'Include https:// if adding a website URL, or leave it blank.');
  } else {
    setFieldError(fields.website, '');
  }

  if (!fields.consent.checked) {
    markInvalid(fields.consent, 'Please tick the privacy consent box so we may contact you.');
  } else {
    setFieldError(fields.consent, '');
  }

  return firstInvalid;
}

/**
 * Builds a structured enquiry payload and a pre-filled WhatsApp handoff link.
 */
function buildSubmissionData(form) {
  const interests = Array.from(form.querySelectorAll('input[name="interests[]"]:checked')).map(
    (box) => box.value
  );
  const normalizedPhone = normalizeIndianPhone(form.elements.phone.value);
  const data = {
    schoolName: form.elements.schoolName.value.trim(),
    contactName: form.elements.contactName.value.trim(),
    phone: `+91${normalizedPhone}`,
    email: form.elements.email.value.trim(),
    city: form.elements.city.value.trim(),
    websiteUrl: form.elements.websiteUrl.value.trim(),
    interests: interests.length ? interests : ['General School Digital Audit'],
    notes: form.elements.notes.value.trim(),
    privacyConsent: true,
    submittedAt: new Date().toISOString(),
  };

  const whatsappText = [
    `Free Digital Audit Request — ${data.schoolName}`,
    `Contact: ${data.contactName} (${data.phone}, ${data.email})`,
    `City: ${data.city}`,
    `Interests: ${data.interests.join(', ')}`,
    data.websiteUrl ? `Website: ${data.websiteUrl}` : '',
    data.notes ? `Notes: ${data.notes}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const whatsappNumber = document.body.dataset.whatsappNumber || '918838926094';
  const whatsappUrl = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(whatsappText)}`;

  return { data, whatsappUrl };
}

/**
 * Renders status banner safely using DOM text nodes (no raw HTML injection).
 */
function renderStatusBanner(statusBox, variant, titleText, detailText, actionLink = null) {
  statusBox.textContent = '';
  statusBox.className = 'rounded-xl border p-4 text-sm';

  if (variant === 'success') {
    statusBox.classList.add('border-emerald-200', 'bg-emerald-50', 'text-emerald-950');
  } else if (variant === 'info') {
    statusBox.classList.add('border-indigo-200', 'bg-indigo-50', 'text-ink');
  } else {
    statusBox.classList.add('border-red-200', 'bg-red-50', 'text-red-900');
  }

  const title = document.createElement('p');
  title.className = 'font-bold';
  title.textContent = titleText;

  const detail = document.createElement('p');
  detail.className = 'mt-1 leading-relaxed';
  detail.textContent = detailText;

  statusBox.append(title, detail);

  if (actionLink) {
    const link = document.createElement('a');
    link.href = actionLink.href;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.className = 'btn-primary mt-3 text-xs';
    link.textContent = actionLink.label;
    statusBox.appendChild(link);
  }
}

/**
 * Loads Cloudflare Turnstile lazily if a public site key is configured.
 */
function initTurnstileIfConfigured(form) {
  const siteKey = document.body.dataset.turnstileKey || '';
  const container = form.querySelector('[data-turnstile-container]');
  if (!siteKey || !container) {
    return;
  }
  const widget = document.createElement('div');
  widget.className = 'cf-turnstile';
  widget.dataset.sitekey = siteKey;
  container.appendChild(widget);

  if (!document.getElementById('tn-turnstile-script')) {
    const script = document.createElement('script');
    script.id = 'tn-turnstile-script';
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js';
    script.async = true;
    script.defer = true;
    document.head.appendChild(script);
  }
}

/**
 * Submits form payload to configured endpoint or provides verified WhatsApp handoff.
 */
async function handleFormSubmit(form, submitBtn, statusBox) {
  if (form.elements.companyFax?.value) {
    return;
  }

  const firstInvalid = validateFormFields(form);
  if (firstInvalid) {
    firstInvalid.focus();
    renderStatusBanner(
      statusBox,
      'error',
      'Please check the highlighted fields',
      'Complete all required school details and tick the privacy consent box.'
    );
    return;
  }

  const { data, whatsappUrl } = buildSubmissionData(form);
  const endpoint = document.body.dataset.formEndpoint || '';
  const defaultBtnLabel = submitBtn.textContent;

  submitBtn.disabled = true;
  submitBtn.textContent = 'Submitting…';

  if (!endpoint) {
    trackEvent('audit_form_prepared', { city: data.city });
    renderStatusBanner(
      statusBox,
      'info',
      'Ready to send to our Chennai school growth desk',
      'Direct email delivery endpoint is not yet connected in this environment. Send your filled audit brief straight to our team on WhatsApp:',
      { href: whatsappUrl, label: 'Send Audit Request on WhatsApp ↗' }
    );
    submitBtn.disabled = false;
    submitBtn.textContent = defaultBtnLabel;
    return;
  }

  try {
    const turnstileToken = form.querySelector('[name="cf-turnstile-response"]')?.value || '';
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ ...data, turnstileToken }),
    });

    if (!response.ok) {
      throw new Error(`Submission failed with status ${response.status}`);
    }

    trackEvent('audit_form_submit', { city: data.city });
    form.reset();
    renderStatusBanner(
      statusBox,
      'success',
      'Free Digital Audit request received',
      'Thank you. Our Chennai team will review your school presence and follow up within 1 business day.',
      { href: whatsappUrl, label: 'Also Share on WhatsApp for Faster Reply ↗' }
    );
  } catch (err) {
    console.error('Audit form submission failed:', err);
    renderStatusBanner(
      statusBox,
      'error',
      'Unable to submit online right now',
      'Please check your internet connection or send your audit request directly on WhatsApp below:',
      { href: whatsappUrl, label: 'Send Audit Request via WhatsApp ↗' }
    );
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = defaultBtnLabel;
  }
}

/**
 * Initializes all DPDP-compliant audit forms on the page.
 */
export function initAuditForms() {
  document.querySelectorAll('[data-audit-form]').forEach((form) => {
    const submitBtn = form.querySelector('[data-submit-btn]');
    const statusBox = form.querySelector('[data-form-status]');
    if (!submitBtn || !statusBox) {
      return;
    }

    initTurnstileIfConfigured(form);
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      handleFormSubmit(form, submitBtn, statusBox);
    });
  });
}
