/* ==========================================================================
   ONE RATIO — a single composition on every screen that is not a phone.

   The site is drawn once, at a design width of 1440px, and that whole layout
   is scaled to whatever window it is opened in: a 13" laptop, a 27" monitor
   and a tablet all show the same composition in the same proportions, larger
   or smaller. Nothing reflows on the way.

   How it works: CSS `zoom` on the root scales the subtree AND the initial
   containing block, so the page lays out as if the window were exactly 1440px
   wide. Two things do not follow zoom, and are handled here and in the
   stylesheets:

     - Viewport units. 100vw stays the real window width, so every vw/vh in
       the stylesheets is written as calc(N * var(--vw)) / var(--vh), and the
       two variables are set below to one hundredth of the design width and of
       the scaled window height.
     - Media queries. They always test the real window, so a 1024px window
       would fire the tablet breakpoints and rearrange the layout. Every
       breakpoint above 768px was therefore narrowed to phones only; see the
       note at the top of each stylesheet.

   Phones (under 768px) are left exactly as they were: no zoom, no variables,
   and every mobile breakpoint still applies.

   This script runs before the first paint, so the page is never shown at the
   wrong size and then corrected.
   ========================================================================== */
(function () {
  var DESIGN = 1440;   /* the width the site is drawn at */
  var PHONE  = 768;    /* below this the phone layout takes over, untouched */
  var root = document.documentElement;

  /* The scrollbar is reserved from the first paint. Without this the script
     measures a window that is 15px wider than the one the page ends up with,
     and the layout settles at 1419px instead of 1440px — enough for anything
     sized to the full width to hang over the edge. Platforms with overlay
     scrollbars ignore it, and there the two measurements already agree. */
  var gutter = document.createElement("style");
  gutter.textContent = "html{scrollbar-gutter:stable}";
  (document.head || root).appendChild(gutter);

  function apply() {
    /* Two different widths, on purpose:
       innerWidth is what a media query tests (it counts the scrollbar), so the
       phone cutoff here lands on the same side as the 767.98px breakpoints in
       the stylesheets; clientWidth is the width actually available to draw in,
       so the scale leaves no sideways overflow. Both stay in real CSS pixels
       while the zoom is applied, so this never feeds back on itself. */
    var mq = window.innerWidth || root.clientWidth;
    var w = root.clientWidth;

    if (mq < PHONE) {
      root.classList.remove('is-scaled');
      root.style.zoom = '';
      root.style.removeProperty('--vw');
      root.style.removeProperty('--vh');
      return;
    }

    var s = w / DESIGN;
    root.classList.add('is-scaled');
    /* Writing the same zoom back would restart the observer, so skip it. */
    if (root.style.zoom !== String(s)) root.style.zoom = s;
    root.style.setProperty('--vw', (DESIGN / 100) + 'px');
    root.style.setProperty('--vh', (root.clientHeight / s / 100) + 'px');
  }

  /* The first pass runs before the page has been laid out once, so the
     window it measures can still be the one without a scrollbar. Rather than
     trust any single event to correct that, the measurement is simply taken
     again as the page comes up — each pass is a no-op once the number stops
     changing. Later passes cover window resizing and tablet rotation. */
  var pending;
  function schedule() {
    clearTimeout(pending);
    pending = setTimeout(apply, 0);
  }

  apply();
  [0, 120, 400, 1200].forEach(function (ms) { setTimeout(apply, ms); });
  document.addEventListener("DOMContentLoaded", apply);
  addEventListener("load", apply);
  addEventListener("pageshow", apply);
  addEventListener("resize", schedule);
  addEventListener("orientationchange", schedule);
  if (window.visualViewport) visualViewport.addEventListener("resize", schedule);
  if (window.ResizeObserver) new ResizeObserver(schedule).observe(root);
})();
