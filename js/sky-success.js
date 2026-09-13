/**
 * SKY — form submission confirmation popup.
 *
 * Shows a small confirmation with a one-time animated tick after a form is
 * submitted. Used by the "Get a Free Quote" modal on the Company Setup pages
 * and the "Request Advisory" modal on the Financial Solutions pages.
 *
 *   SkySuccess.show();                                  // default wording
 *   SkySuccess.show({ title: '…', message: '…' });      // custom wording
 *
 * ---------------------------------------------------------------------------
 * DELIVERY: form submissions are emailed via Web3Forms. Each form type has its
 * own key/inbox — "Get a Free Quote" and "Request Advisory". See the WEB3FORMS
 * map above deliver(). If a key is unset, that form shows a "please call us"
 * fallback instead of a false success.
 * ---------------------------------------------------------------------------
 */
window.SkySuccess = (function () {
  'use strict';

  var STYLE_ID = 'sky-success-styles';
  var overlay = null;
  var lastFocus = null;

  /* Colours are literal, not CSS variables: this component is shared by two
     stylesheets (startup.css and financial.css) that define different tokens
     under the same names, so inheriting them would render differently — or
     invisibly — depending on the page. */
  var CSS = [
    /* Above the quote/advisory modals (10000) and the cookie banner (9998). */
    '.sky-ok{position:fixed;inset:0;z-index:10001;display:none;align-items:center;',
    'justify-content:center;padding:20px;background:rgba(12,18,32,.55);',
    '-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px)}',
    '.sky-ok.open{display:flex}',
    '.sky-ok__card{position:relative;width:100%;max-width:370px;padding:38px 30px 30px;',
    'border-radius:16px;background:#fff;text-align:center;',
    'box-shadow:0 24px 60px rgba(10,26,47,.28);',
    'font-family:"Manrope","Segoe UI",system-ui,-apple-system,sans-serif;',
    'animation:sky-ok-in .34s cubic-bezier(.22,.61,.36,1) both}',
    '@keyframes sky-ok-in{from{opacity:0;transform:translateY(14px) scale(.96)}',
    'to{opacity:1;transform:none}}',

    '.sky-ok__close{position:absolute;top:10px;right:14px;border:0;background:none;',
    'font-size:26px;line-height:1;color:#9aa4b5;cursor:pointer;padding:4px 6px}',
    '.sky-ok__close:hover{color:#5a6473}',

    '.sky-ok__mark{width:74px;height:74px;margin:0 auto 22px;border-radius:50%;',
    'background:#16a34a;display:flex;align-items:center;justify-content:center;',
    'box-shadow:0 0 0 0 rgba(22,163,74,.42);animation:sky-ok-pop .42s cubic-bezier(.22,.61,.36,1) both,',
    'sky-ok-ring .9s ease-out .3s both}',
    '@keyframes sky-ok-pop{0%{transform:scale(.4);opacity:0}60%{transform:scale(1.08)}',
    '100%{transform:scale(1);opacity:1}}',
    '@keyframes sky-ok-ring{to{box-shadow:0 0 0 18px rgba(22,163,74,0)}}',

    '.sky-ok__mark svg{width:40px;height:40px;display:block}',
    '.sky-ok__mark path{stroke:#fff;stroke-width:3.2;stroke-linecap:round;',
    'stroke-linejoin:round;fill:none;stroke-dasharray:32;stroke-dashoffset:32;',
    'animation:sky-ok-tick .42s cubic-bezier(.65,0,.45,1) .3s forwards}',
    '@keyframes sky-ok-tick{to{stroke-dashoffset:0}}',

    // Error/warning variant: amber circle, static "!" (no green tick, no ring).
    '.sky-ok__mark--error{background:#E0A83E;box-shadow:none;',
    'animation:sky-ok-pop .42s cubic-bezier(.22,.61,.36,1) both}',
    '.sky-ok__mark--error path{stroke-dasharray:none;stroke-dashoffset:0;animation:none}',

    '.sky-ok__title{margin:0 0 8px;font-size:1.12rem;font-weight:800;color:#0E2949;',
    'line-height:1.35}',
    '.sky-ok__msg{margin:0;font-size:.95rem;line-height:1.6;color:#5A6473}',

    '@media (prefers-reduced-motion: reduce) and (min-width: 999999px){',
    '.sky-ok__card,.sky-ok__mark{animation:none}',
    '.sky-ok__mark path{animation:none;stroke-dashoffset:0}}'
  ].join('');

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    var s = document.createElement('style');
    s.id = STYLE_ID;
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  function build() {
    if (overlay) return overlay;
    injectStyles();

    overlay = document.createElement('div');
    overlay.className = 'sky-ok';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-live', 'polite');
    overlay.innerHTML =
      '<div class="sky-ok__card">' +
        '<button class="sky-ok__close" type="button" aria-label="Close">&times;</button>' +
        '<div class="sky-ok__mark" aria-hidden="true">' +
          '<svg viewBox="0 0 32 32"><path d="M7 16.5l6 6 12-13"/></svg>' +
        '</div>' +
        '<p class="sky-ok__title"></p>' +
        '<p class="sky-ok__msg"></p>' +
      '</div>';

    overlay.addEventListener('click', function (e) {
      if (e.target === overlay || e.target.closest('.sky-ok__close')) hide();
    });
    document.body.appendChild(overlay);
    return overlay;
  }

  function onKey(e) {
    if (e.key === 'Escape') hide();
  }

  var TICK_SVG = '<svg viewBox="0 0 32 32"><path d="M7 16.5l6 6 12-13"/></svg>';
  // Exclamation: a vertical stroke plus a dot (short round-capped segment).
  var WARN_SVG = '<svg viewBox="0 0 32 32"><path d="M16 8.5v9.5"/><path d="M16 23.4v0.1"/></svg>';

  function show(opts) {
    opts = opts || {};
    var el = build();

    // Treat it as an error/warning popup when asked, or when the wording is a
    // failure message (the form fallbacks use "…could not send…"), so the icon
    // never contradicts the text.
    var isError = opts.variant === 'error' || /could not send/i.test(opts.title || '');

    el.querySelector('.sky-ok__title').textContent =
      opts.title || 'Your Quote was sent to our team';
    el.querySelector('.sky-ok__msg').textContent =
      opts.message || 'Our Team Will Get In Touch You Shortly';

    // Rebuild the mark fresh so its entrance animation replays each time, and
    // swap its icon/colour for success (green tick) vs error (amber "!").
    var oldMark = el.querySelector('.sky-ok__mark');
    var fresh = document.createElement('div');
    fresh.className = 'sky-ok__mark' + (isError ? ' sky-ok__mark--error' : '');
    fresh.setAttribute('aria-hidden', 'true');
    fresh.innerHTML = isError ? WARN_SVG : TICK_SVG;
    oldMark.parentNode.replaceChild(fresh, oldMark);

    lastFocus = document.activeElement;
    el.classList.add('open');
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKey);

    var close = el.querySelector('.sky-ok__close');
    if (close) close.focus();
  }

  function hide() {
    if (!overlay) return;
    overlay.classList.remove('open');
    document.body.style.overflow = '';
    document.removeEventListener('keydown', onKey);
    if (lastFocus && lastFocus.focus) lastFocus.focus();
    lastFocus = null;
  }

  // =======================================================================
  //  DELIVERY — form submissions are emailed via Web3Forms.
  //
  //  Each form type has its own Web3Forms access key, so each goes to its own
  //  inbox. A key can ONLY ever deliver to the account it was created under, so
  //  it is safe to keep here. To change where a form's emails land, log in to
  //  https://web3forms.com with the destination account and swap its key below.
  //
  //    quote    -> "Get a Free Quote" (Company Setup pages)
  //                -> the Gmail this key was created under (sky.csfzc@gmail.com)
  //    advisory -> "Request Advisory" (Financial Solutions pages)
  //                -> finance@sky-corporateservices.com
  // =======================================================================
  var WEB3FORMS = {
    quote: {
      key: 'fdf8104c-1789-458f-be76-858f90c766db',
      subject: 'New "Get a Free Quote" — SKY Company Setup',
      fallbackPage: 'SKY Company Setup'
    },
    advisory: {
      key: '2d9c9061-6b6c-4a00-87bf-b45ed1de9fe7',
      subject: 'New "Request Advisory" — SKY Financial Solutions',
      fallbackPage: 'SKY Financial Solutions'
    }
  };

  // Pull the applicant's email out of the message so replies go straight back.
  function replyToFrom(message) {
    var m = /Email:\s*(\S+@\S+\.\S+)/i.exec(message || '');
    return m ? m[1].replace(/[.,;]$/, '') : '';
  }

  function deliver(payload) {
    payload = payload || {};
    var cfg = WEB3FORMS[payload.formType];

    if (!cfg) {
      console.warn('[SkySuccess] No delivery configured for form type:', payload.formType);
      return Promise.resolve(false);
    }

    if (!cfg.key || cfg.key.indexOf('PASTE_') === 0) {
      console.warn(
        '[SkySuccess] Web3Forms key not set for "' + payload.formType + '" — this ' +
        'submission was NOT emailed. Add the key in js/sky-success.js.'
      );
      return Promise.resolve(false);
    }

    return fetch('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({
        access_key: cfg.key,
        subject: cfg.subject,
        from_name: 'SKY Corporate Services website',
        replyto: replyToFrom(payload.message),
        page: payload.source || cfg.fallbackPage,
        message: payload.message || '(no details captured)'
      })
    })
      .then(function (r) { return r.json().catch(function () { return {}; }); })
      .then(function (data) {
        if (!data.success) {
          console.error('[SkySuccess] Web3Forms rejected the submission:', data);
          return false;
        }
        return true;
      })
      .catch(function (err) {
        console.error('[SkySuccess] Could not reach Web3Forms:', err);
        return false;
      });
  }

  return { show: show, hide: hide, deliver: deliver };
})();
