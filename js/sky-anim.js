/* ==========================================================================
   SKY Company Setup pages — motion.

   1. Hero form slide-in.
   2. Smooth scrolling (Lenis, self-hosted in js/vendor/lenis.min.js).
   3. Ordered scroll reveal.

   Fail-safe throughout: if this file never runs, every page renders as plain
   static HTML. The only thing hidden before this script runs is section
   content, and the inline snippet in each page's <head> un-hides it on its
   own after 2.5 s if this script never arrives.
   ========================================================================== */

/* ---- 1. Slide the "Let's Talk" hero form in from the right -------------- */
(function () {
  'use strict';

  function init() {
    var forms = document.querySelectorAll('.hero-two .hero-form');
    if (!forms.length) return;

    function play(el) {
      el.classList.remove('sky-slide');
      void el.offsetWidth;            // reflow so re-adding restarts the animation
      el.classList.add('sky-slide');
    }

    if (!('IntersectionObserver' in window)) {
      Array.prototype.forEach.call(forms, play);
      return;
    }

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) { play(entry.target); io.unobserve(entry.target); }
      });
    }, { threshold: 0.25 });

    Array.prototype.forEach.call(forms, function (f) { io.observe(f); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();


/* ---- 2. Smooth scrolling ------------------------------------------------
   Wheel and trackpad scrolling glide to a stop instead of jumping in steps,
   and in-page links (#contact, #services...) ease to their target, landing
   below the sticky header. Touch scrolling is left native on phones and
   tablets: their own momentum already feels right, and replacing it costs
   battery and responsiveness.
   ------------------------------------------------------------------------ */
(function () {
  'use strict';

  if (typeof window.Lenis !== 'function') return;   // vendor file missing: native scroll

  var lenis = new window.Lenis({
    lerp: 0.09,               // lower = longer, silkier glide
    smoothWheel: true,
    wheelMultiplier: 1,
    autoRaf: true,
    anchors: false,           // handled below, so links to this page's own URL work too
    allowNestedScroll: true,  // the mobile menu and quote form scroll on their own
    prevent: function (node) {
      return !!(node && node.closest && node.closest('.sky-modal, nav.svc'));
    }
  });
  window.skyLenis = lenis;

  // No offset is added here: Lenis honours each section's CSS scroll-margin-top
  // (120px, or 170px under a section nav — see startup.css), which already
  // clears the sticky header. Adding the header height again overshoots.

  // In-page links: "#contact" and also "company-startup.html#contact" when
  // already on company-startup.html.
  document.addEventListener('click', function (ev) {
    if (ev.defaultPrevented || ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
    var a = ev.target.closest && ev.target.closest('a[href*="#"]');
    if (!a || a.target === '_blank') return;

    var url;
    try { url = new URL(a.getAttribute('href'), location.href); } catch (_) { return; }
    if (url.origin !== location.origin || url.pathname !== location.pathname || !url.hash || url.hash === '#') return;

    var target;
    try { target = document.querySelector(decodeURIComponent(url.hash)); } catch (_) { return; }
    if (!target) return;

    ev.preventDefault();
    var nav = document.getElementById('nav');
    if (nav) nav.classList.remove('open');          // close the mobile menu first
    lenis.scrollTo(target, { duration: 1.15 });
    if (history.pushState) history.pushState(null, '', url.hash);
  });

  // The quote pop-up locks the page by setting body overflow:hidden. Pause the
  // smooth scroller with it, otherwise the page keeps gliding underneath.
  var bodyLock = new MutationObserver(function () {
    if (document.body.style.overflow === 'hidden') lenis.stop();
    else lenis.start();
  });
  bodyLock.observe(document.body, { attributes: true, attributeFilter: ['style'] });
})();


/* ---- 3. Ordered scroll reveal -------------------------------------------
   Every block in a section's content lifts into place the first time it
   scrolls into view, strictly in reading order: heading, then intro text,
   then cards one after another. Containers such as grids, step lists and
   FAQs are broken into their children so a row arrives as a sweep.

   Ordering is enforced by a single queue rather than by fixed per-element
   delays, so a card that scrolls in alone appears immediately, while a batch
   that arrives together plays in sequence.
   ------------------------------------------------------------------------ */
(function () {
  'use strict';

  var root = document.documentElement;
  function release() { root.classList.remove('sky-pending'); }

  if (!('IntersectionObserver' in window)) { release(); return; }

  // Elements whose CHILDREN animate individually (instead of the element as one block).
  var CONTAINERS = [
    '.sec-head', '.fz-group-head', '.two-col', '.two-col > div',
    '.grid', '.fz-tiles', '.steps', '.stepflow', '.numgrid',
    '.proclist', '.faq', 'ul.checks', '.rows'
  ].join(',');

  // Animation style per element; first match wins. Default is a lift.
  var VARIANTS = [
    { sel: '.checks > li, .stepflow > li, .proclist > li', cls: 'sky-in--left', gap: 60 },
    { sel: '.kicker, .sec-head > p, .wrap > p, .two-col p, .tablewrap, .qband', cls: 'sky-in--sm', gap: 70 },
    { sel: '.numitem, .step', cls: 'sky-in--pop', gap: 90 },
    { sel: '*', cls: '', gap: 85 }
  ];

  var SKIP = 'script, style, template, [aria-hidden="true"], .sky-modal';

  function variantFor(el) {
    for (var i = 0; i < VARIANTS.length; i++) if (el.matches(VARIANTS[i].sel)) return VARIANTS[i];
    return VARIANTS[VARIANTS.length - 1];
  }

  function collect(el, out, depth) {
    if (depth > 4 || el.nodeType !== 1 || el.matches(SKIP)) return;
    if (el.matches(CONTAINERS)) {
      Array.prototype.forEach.call(el.children, function (c) { collect(c, out, depth + 1); });
    } else {
      out.push(el);
    }
  }

  function init() {
    var targets = [];
    var sections = document.querySelectorAll('body section:not(.hero-bg)');
    Array.prototype.forEach.call(sections, function (sec) {
      if (sec.closest('.sky-modal, header')) return;
      var wrap = sec.querySelector(':scope > .wrap');
      if (!wrap) return;
      Array.prototype.forEach.call(wrap.children, function (c) { collect(c, targets, 0); });
    });

    if (!targets.length) { release(); return; }

    var meta = new WeakMap();
    targets.forEach(function (el) {
      meta.set(el, variantFor(el));
      el.classList.add('sky-armed');          // hidden until its turn
    });

    // Content can be visible now: armed blocks are hidden by .sky-armed, the
    // rest of each section (backgrounds, decorations) shows straight away.
    release();

    // ---- the ordered queue ----
    var pending = [];
    var lastAt = 0;                            // when the previous block started
    var MAX_WAIT = 650;                        // never make a block wait longer than this

    // On first load, let the hero's own entrance play before content follows.
    var hero = document.querySelector('.hero-bg');
    if (hero && hero.getBoundingClientRect().bottom > 0) lastAt = performance.now() + 380;

    var scheduled = false;
    function flush() {
      scheduled = false;
      pending = pending.filter(function (el) { return meta.has(el); });  // swept meanwhile
      if (!pending.length) return;

      pending.sort(function (a, b) {
        return a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
      });

      var now = performance.now();
      var start = Math.max(now, lastAt);
      var gaps = pending.map(function (el) { return meta.get(el).gap; });
      var total = gaps.reduce(function (s, g) { return s + g; }, 0) - gaps[gaps.length - 1];

      // A fast scroll can deliver a dozen blocks at once. Compress the spacing
      // so the last one still arrives promptly instead of trickling in.
      var budget = Math.max(0, MAX_WAIT - (start - now));
      var scale = total > budget && total > 0 ? budget / total : 1;

      var t = start;
      pending.forEach(function (el, i) {
        var m = meta.get(el);
        el.style.setProperty('--sky-d', Math.round(t - now) + 'ms');
        el.classList.add('sky-in');
        if (m.cls) el.classList.add(m.cls);
        el.classList.remove('sky-armed');
        t += gaps[i] * scale;
        lastAt = t;                            // the next batch starts one gap after this block
      });
      pending = [];
    }

    // A fast flick, a scrollbar drag or the End key can carry a small block
    // through the viewport between two frames, so the observer never sees it.
    // Anything already scrolled past is shown at once (it is off-screen, so
    // there is nothing to animate) — otherwise scrolling back up would find
    // holes where headings or list items should be.
    //
    // Two more edge cases are caught here too:
    //  - a block straddling the top edge (mostly scrolled past) counts as passed;
    //  - at the very bottom of the page, blocks in view are queued directly,
    //    since the observer's bottom margin can never reach the last few lines.
    var remaining = targets.slice();
    function sweepPassed() {
      var vh = window.innerHeight || document.documentElement.clientHeight;
      var atBottom = window.scrollY + vh >= document.documentElement.scrollHeight - 2;
      remaining = remaining.filter(function (el) {
        if (!meta.has(el) || !el.classList.contains('sky-armed')) return false;  // done
        if (pending.indexOf(el) > -1) return true;                       // queued already
        var r = el.getBoundingClientRect();
        if (r.top < 0) {                                                 // passed: show now
          io.unobserve(el);
          el.classList.remove('sky-armed');
          meta.delete(el);
          return false;
        }
        if (atBottom && r.top < vh) {                                    // last lines: play
          io.unobserve(el);
          pending.push(el);
        }
        return true;
      });
      if (!remaining.length) window.removeEventListener('scroll', onScroll);
    }

    var sweepQueued = false;
    function onScroll() {
      if (sweepQueued) return;
      sweepQueued = true;
      requestAnimationFrame(function () {
        sweepQueued = false;
        sweepPassed();
        if (pending.length && !scheduled) { scheduled = true; requestAnimationFrame(flush); }
      });
    }
    window.addEventListener('scroll', onScroll, { passive: true });

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        io.unobserve(entry.target);
        pending.push(entry.target);
      });
      sweepPassed();
      if (pending.length && !scheduled) { scheduled = true; requestAnimationFrame(flush); }
    }, { threshold: 0.08, rootMargin: '0px 0px -6% 0px' });

    targets.forEach(function (el) { io.observe(el); });

    // Clean up after each block finishes, so hover transforms on cards
    // aren't fighting a finished keyframe.
    document.addEventListener('animationend', function (ev) {
      var el = ev.target;                    // animationend bubbles: only act on our own blocks
      if (!meta.has(el) || !el.classList.contains('sky-in')) return;
      el.classList.remove('sky-in', 'sky-in--sm', 'sky-in--left', 'sky-in--pop');
      el.style.removeProperty('--sky-d');
      meta.delete(el);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
