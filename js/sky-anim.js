/* Slide the "Let's Talk" hero form in from the right.
   Runs on load and again whenever the form scrolls back into view, so the
   animation is actually seen rather than finishing before the page settles.
   If this script does not run, the form simply displays normally. */
(function () {
  'use strict';

  function init() {
    var forms = document.querySelectorAll('.hero-two .hero-form');
    if (!forms.length) return;

    function play(el) {
      el.classList.remove('sky-slide');
      // force a reflow so re-adding the class restarts the animation
      void el.offsetWidth;
      el.classList.add('sky-slide');
    }

    if (!('IntersectionObserver' in window)) {
      // old browsers: just play once
      Array.prototype.forEach.call(forms, play);
      return;
    }

    // One-shot: slide the form in the first time it scrolls into view, then
    // stop observing so it does not replay (and glitch) on later scrolls.
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          play(entry.target);
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.25 });

    Array.prototype.forEach.call(forms, function (f) { io.observe(f); });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

/* ------------------------------------------------------------------
   Scroll reveal.

   Blocks lift into place the first time they scroll into view. Note the
   direction of this: the CSS resting state is the normal, visible one,
   and the keyframe is what starts from hidden. So if this script never
   runs -- old browser, blocked JS, an error above -- every section just
   renders as it always did. Nothing depends on JS to become visible.

   Items inside a grid or list are staggered a little so a row arrives as
   a sweep rather than all at once.
   ------------------------------------------------------------------ */
(function () {
  'use strict';

  // group selector -> per-child stagger in ms, and the variant class to use
  var GROUPS = [
    { sel: '.grid > .card, .grid > a.card', step: 80,  variant: '' },
    { sel: '.steps > .step',                step: 90,  variant: '' },
    { sel: '.stepflow > li',                step: 90,  variant: 'sky-in--left' },
    { sel: '.numgrid > .numitem',           step: 90,  variant: '' },
    { sel: '.checks > li',                  step: 55,  variant: 'sky-in--left' }
  ];

  // single blocks, no stagger
  var SINGLES = [
    { sel: '.sec-head',           variant: '' },
    { sel: '.qband',              variant: 'sky-in--sm' },
    { sel: 'section > .wrap > p', variant: 'sky-in--sm' },
    { sel: '.tablewrap',          variant: 'sky-in--sm' }
  ];

  function init() {
    if (!('IntersectionObserver' in window)) return;   // no observer: leave as-is

    var reduce = false; /* always animate — reduced-motion preference intentionally overridden */
    if (reduce) return;

    var targets = [];

    GROUPS.forEach(function (g) {
      // stagger restarts inside each container, not across the whole page
      Array.prototype.forEach.call(document.querySelectorAll(g.sel), function (el) {
        var parent = el.parentNode;
        if (!parent.__skyIdx) { parent.__skyIdx = 0; }
        var i = parent.__skyIdx++;
        targets.push({ el: el, delay: i * g.step, variant: g.variant });
      });
    });

    SINGLES.forEach(function (s) {
      Array.prototype.forEach.call(document.querySelectorAll(s.sel), function (el) {
        targets.push({ el: el, delay: 0, variant: s.variant });
      });
    });

    if (!targets.length) return;

    var map = new WeakMap();
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var t = map.get(entry.target);
        if (!t) return;
        entry.target.style.setProperty('--sky-d', t.delay + 'ms');
        entry.target.classList.remove('sky-armed');   // drop the hidden state as it reveals
        entry.target.classList.add('sky-in');
        if (t.variant) entry.target.classList.add(t.variant);
        io.unobserve(entry.target);          // one-shot: reveal, then leave alone
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

    // Only animate blocks that start BELOW the fold. Anything already on
    // screen at load is left visible and untouched, so nothing flickers
    // (hide-then-show) on load or as you scroll back over it. Below-fold
    // blocks are hidden up front, then slide in once — the first time they
    // reach the viewport — which is why they never re-animate on scroll.
    var vh = window.innerHeight || document.documentElement.clientHeight;
    targets.forEach(function (t) {
      if (t.el.getBoundingClientRect().top < vh - 40) return;  // visible now: leave it
      map.set(t.el, t);
      t.el.classList.add('sky-armed');
      io.observe(t.el);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
