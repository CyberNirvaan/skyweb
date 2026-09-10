/* ============================================================
   SKY Corporate Services — Cookie consent
   Self-contained: injects its own CSS + markup. No per-page CSS.
   Add to any page with ONE line before </body>:
     root pages :  <script src="js/sky-cookies.js?v=2" defer></script>
     /services/ :  <script src="../js/sky-cookies.js?v=2" defer></script>

   Behaviour:
   - First visit -> the box slides in from the left edge and rests
     on the left of the screen. Three choices:
       Accept all cookies          -> "accepted"  (Meta Pixel loads)
       Reject non-essential cookies-> "essential" (no pixel)
       Reject all cookies          -> "rejected"  (no pixel)
   - After a choice the box slides back out to the left and the
     choice is remembered (localStorage "sky_cookie_consent").
   - No floating icon. To let visitors change their mind, put this
     anywhere on a page (it is already on privacy-policy.html):
       <button onclick="SkyCookies.open()">Cookie preferences</button>
   ============================================================ */
(function () {
  if (window.SkyCookies) return;            // guard against double-load
  var KEY = 'sky_cookie_consent';           // "accepted" | "essential" | "rejected"

  /* ---- Meta (Facebook) Pixel --------------------------------------
     Paste your Pixel ID between the quotes below. Get it from
     Meta Events Manager -> Data sources -> your dataset (Pixel).
     While this is EMPTY, nothing loads and no cookies are set.     */
  var META_PIXEL_ID = '';                   // e.g. '1234567890123456'

  /* Work out where the site root is, so the privacy link is right
     from both /index.html and /services/whatever.html            */
  var thisScript = document.currentScript;
  var BASE = (function () {
    try {
      if (thisScript && thisScript.src) {
        var m = thisScript.src.match(/^(.*\/)js\/sky-cookies\.js/i);
        if (m) return m[1];
      }
    } catch (e) {}
    return /\/services\//i.test(location.pathname) ? '../' : '';
  })();
  var PRIVACY_URL = BASE + 'privacy-policy.html';

  function read()  { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function write(v){ try { localStorage.setItem(KEY, v); } catch (e) {} }

  // Loads the Meta Pixel — only ever called after "Accept all cookies".
  var pixelLoaded = false;
  function loadMetaPixel() {
    if (pixelLoaded || !META_PIXEL_ID) return;
    pixelLoaded = true;
    !function (f, b, e, v, n, t, s) {
      if (f.fbq) return; n = f.fbq = function () { n.callMethod ?
        n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
      if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0';
      n.queue = []; t = b.createElement(e); t.async = !0; t.src = v;
      s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
    }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
    window.fbq('init', META_PIXEL_ID);
    window.fbq('track', 'PageView');
  }

  // Clears Meta's cookies when the visitor refuses tracking.
  function clearMetaCookies() {
    ['_fbp', '_fbc'].forEach(function (c) { document.cookie = c + '=; Max-Age=0; path=/'; });
  }

  var css = ''
  + '.sky-cc,.sky-cc *{box-sizing:border-box}'
  /* pointer-events:none is load-bearing. The root keeps the card's layout box
     even when the card is parked off-screen, and it is never removed after a
     choice is made — so without this it stays behind as an invisible fixed
     block over the bottom of every page, eating taps on whatever is under it
     (the lower half of the open mobile menu, among other things). The card
     takes pointer-events back below, but only while it is actually open. */
  + '.sky-cc{position:fixed;left:22px;bottom:22px;z-index:9998;pointer-events:none;'
  +   'font-family:"Manrope","Segoe UI",system-ui,sans-serif}'
  /* ---- the box: parked off-screen left, slides in on .is-open ---- */
  + '.sky-cc__card{width:352px;max-width:calc(100vw - 44px);background:#fff;'
  +   'border:1px solid #E6E9EF;border-radius:16px;padding:22px 22px 18px;'
  +   'box-shadow:0 20px 50px rgba(16,31,52,.22);'
  +   'transform:translateX(calc(-100% - 60px));opacity:0;pointer-events:none;'
  +   'transition:transform .55s cubic-bezier(.22,.61,.36,1),opacity .4s ease}'
  + '.sky-cc.is-open .sky-cc__card{transform:translateX(0);opacity:1;pointer-events:auto}'
  + '.sky-cc__t{font-family:"Marcellus",Georgia,serif;font-size:1.24rem;color:#12263F;margin:0 0 7px;line-height:1.2}'
  + '.sky-cc__p{font-size:.85rem;line-height:1.55;color:#56677A;margin:0 0 15px}'
  /* ---- three stacked choices ---- */
  + '.sky-cc__btns{display:flex;flex-direction:column;gap:8px}'
  + '.sky-cc__btn{width:100%;font-family:inherit;font-weight:700;font-size:.83rem;border-radius:10px;'
  +   'padding:11px 14px;cursor:pointer;border:1.5px solid transparent;text-align:center;'
  +   'transition:transform .15s,box-shadow .2s,background .2s,color .2s,border-color .2s}'
  + '.sky-cc__btn:active{transform:translateY(1px)}'
  + '.sky-cc__btn:focus-visible{outline:2px solid #2E6BB0;outline-offset:2px}'
  + '.sky-cc__accept{background:linear-gradient(135deg,#E9A94D,#D9A241);color:#3A2A06;box-shadow:0 8px 18px rgba(217,162,65,.35)}'
  + '.sky-cc__accept:hover{box-shadow:0 10px 22px rgba(217,162,65,.5)}'
  + '.sky-cc__ess{background:#fff;color:#41566B;border-color:#CDD5DF}'
  + '.sky-cc__ess:hover{background:#F4F7FB;color:#12263F;border-color:#9FB1C6}'
  + '.sky-cc__none{background:transparent;color:#6B7C8D;border-color:transparent;font-weight:600;font-size:.8rem;padding:7px 14px}'
  + '.sky-cc__none:hover{color:#12263F;text-decoration:underline}'
  /* ---- privacy link ---- */
  + '.sky-cc__link{display:block;text-align:center;margin-top:12px;font-size:.76rem;'
  +   'color:#7A8896;text-decoration:underline;text-underline-offset:2px}'
  + '.sky-cc__link:hover{color:#B87A20}'
  + '@media (max-width:520px){.sky-cc{left:14px;right:14px;bottom:14px}'
  +   '.sky-cc__card{width:auto;max-width:none}}'
  /* On a phone the open card fills the bottom of the screen, which is where
     the bottom half of an open nav panel is. The menu is something the visitor
     just asked for, so it wins; the card comes back when the menu closes.
     Both selectors are here because the site runs two nav systems. */
  + '@media (max-width:1260px){body:has(.fin-nav.is-open) .sky-cc__card,'
  +   'body:has(nav.svc.open) .sky-cc__card{opacity:0;pointer-events:none}}'
  + '@media (prefers-reduced-motion:reduce){.sky-cc__card{transition:opacity .25s ease}}';

  function injectCSS() {
    var s = document.createElement('style');
    s.id = 'sky-cc-style';
    s.textContent = css;
    document.head.appendChild(s);
  }

  var root;

  function build() {
    root = document.createElement('div');
    root.className = 'sky-cc';
    root.innerHTML =
        '<div class="sky-cc__card" role="dialog" aria-label="Cookie consent" aria-live="polite">'
      +   '<p class="sky-cc__t">We value your privacy</p>'
      +   '<p class="sky-cc__p">We use cookies to run this site and, with your permission, to measure how '
      +     'our ads perform. Choose what you are comfortable with.</p>'
      +   '<div class="sky-cc__btns">'
      +     '<button type="button" class="sky-cc__btn sky-cc__accept">Accept all cookies</button>'
      +     '<button type="button" class="sky-cc__btn sky-cc__ess">Reject non-essential cookies</button>'
      +     '<button type="button" class="sky-cc__btn sky-cc__none">Reject all cookies</button>'
      +   '</div>'
      +   '<a class="sky-cc__link" href="' + PRIVACY_URL + '">Read our Privacy &amp; Cookie Policy</a>'
      + '</div>';
    document.body.appendChild(root);

    root.querySelector('.sky-cc__accept').addEventListener('click', function () { choose('accepted'); });
    root.querySelector('.sky-cc__ess').addEventListener('click',    function () { choose('essential'); });
    root.querySelector('.sky-cc__none').addEventListener('click',   function () { choose('rejected'); });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && root.classList.contains('is-open') && read()) closeCard();
    });
  }

  function openCard()  { root.classList.add('is-open'); }
  function closeCard() { root.classList.remove('is-open'); }

  function choose(value) {
    write(value);
    closeCard();                                     // slides back out to the left
    if (value === 'accepted') { loadMetaPixel(); }   // consent given -> fire the pixel
    else { clearMetaCookies(); }                     // refused -> remove tracking cookies
    try {
      window.dispatchEvent(new CustomEvent('sky:cookie-consent', {
        detail: { choice: value, accepted: value === 'accepted' }
      }));
    } catch (e) {}
  }

  function start() {
    injectCSS();
    build();
    var prev = read();
    if (!prev) { setTimeout(openCard, 700); }        // first visit -> slide in
    if (prev === 'accepted') { loadMetaPixel(); }    // returning visitor who accepted
  }

  // public API
  window.SkyCookies = {
    accepted: function () { return read() === 'accepted'; },
    consent:  function () { return read(); },        // "accepted" | "essential" | "rejected" | null
    open:     function () { if (root) openCard(); }, // reopen the box (e.g. from the privacy page)
    reset:    function () { try { localStorage.removeItem(KEY); } catch (e) {} if (root) openCard(); }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
