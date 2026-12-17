/* ============================================================================
   SKY Financial Solutions — page behaviour
   ----------------------------------------------------------------------------
   Vanilla JS, no dependencies. Each block is independent and guards its own
   selectors, so a missing element disables one feature rather than throwing and
   killing the rest of the file.

   Design rule followed throughout: the page's resting HTML/CSS state is the
   fully usable one. Everything here is enhancement — if the script never runs,
   the content still reads, the timeline still shows every phase, and the form
   still submits.

     1  Sticky header shadow
     2  Mobile navigation
     3  Scroll spy for the section nav
     4  Reveal on scroll
     5  Execution timeline progress
     6  Funding estimator
     7  Request Advisory pop-up
   ========================================================================== */
(function () {
  'use strict';

  var reduceMotion = false; /* always animate — reduced-motion preference intentionally overridden */

  /* ---------- 1  Sticky header shadow ------------------------------------ */
  (function stickyHeader() {
    var header = document.querySelector('.fin-header');
    if (!header) return;

    var ticking = false;
    function update() {
      header.classList.toggle('is-stuck', window.scrollY > 8);
      ticking = false;
    }
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    update();
  })();

  /* ---------- 2  Mobile navigation --------------------------------------- */
  (function mobileNav() {
    var toggle = document.getElementById('navToggle');
    var nav = document.getElementById('finNav');
    if (!toggle || !nav) return;

    function setOpen(open) {
      nav.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    }

    toggle.addEventListener('click', function () {
      setOpen(toggle.getAttribute('aria-expanded') !== 'true');
    });

    // Tapping a link should close the panel behind it.
    nav.addEventListener('click', function (e) {
      if (e.target.closest('a')) setOpen(false);
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') setOpen(false);
    });

    // Leaving the mobile breakpoint must not strand the panel in an open state.
    // 1260 matches the CSS breakpoint where .fin-nav stops being a panel.
    window.addEventListener('resize', function () {
      if (window.innerWidth > 1260) setOpen(false);
    });
  })();

  /* ---------- 3  Scroll spy ----------------------------------------------
     Smooth scrolling itself is CSS (`scroll-behavior:smooth` plus
     `scroll-padding-top` for the sticky header), so anchor links work with the
     script absent. This only lights up the matching nav item.

     Since the section pages were split out, the nav is mostly page links and
     the active item is set in the markup as the page is generated. The only
     in-page anchor left is Contact, and a spy over a single link would just
     light a second item up alongside the real one. So it stands down unless
     there are at least two anchors to choose between — which is what happens
     on a long single-page layout, the case it was written for.              */
  (function scrollSpy() {
    var links = [].slice.call(document.querySelectorAll('.fin-nav a[href^="#"]'));
    if (links.length < 2 || !('IntersectionObserver' in window)) return;

    var map = {};
    var sections = [];
    links.forEach(function (a) {
      var id = a.getAttribute('href').slice(1);
      var el = document.getElementById(id);
      if (el) { map[id] = a; sections.push(el); }
    });
    if (!sections.length) return;

    var visible = {};
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { visible[e.target.id] = e.isIntersecting; });

      // The topmost section currently on screen wins.
      var current = null;
      for (var i = 0; i < sections.length; i++) {
        if (visible[sections[i].id]) { current = sections[i].id; break; }
      }
      links.forEach(function (a) { a.classList.remove('is-active'); });
      if (current && map[current]) map[current].classList.add('is-active');
    }, { rootMargin: '-45% 0px -45% 0px', threshold: 0 });

    sections.forEach(function (s) { io.observe(s); });
  })();

  /* ---------- 4  Reveal on scroll ----------------------------------------
     `.reveal` on its own does nothing — those elements are already visible.
     Adding `.reveal-in` is what runs the keyframe, and the keyframe is the part
     that starts from hidden. An element already on screen at load animates in;
     one that is never observed simply stays visible. Nothing can be stranded
     invisible by a failure here.                                            */
  (function reveal() {
    if (reduceMotion || !('IntersectionObserver' in window)) return;

    var targets = [].slice.call(document.querySelectorAll('.reveal'));
    if (!targets.length) return;

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.remove('reveal-armed');   // drop the hidden state as it reveals
        e.target.classList.add('reveal-in');
        io.unobserve(e.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

    // Only animate blocks that start below the fold; hide those up front so they
    // slide in cleanly. Blocks already on screen at load are left visible and
    // untouched, so nothing flickers (hide-then-show) on load or on scroll-back.
    var vh = window.innerHeight || document.documentElement.clientHeight;
    targets.forEach(function (el) {
      if (el.getBoundingClientRect().top < vh - 40) return;  // visible now: leave it
      el.classList.add('reveal-armed');
      io.observe(el);
    });
  })();

  /* ---------- 5  Execution timeline progress ------------------------------ */
  (function timeline() {
    var wrap = document.getElementById('timeline');
    var fill = document.getElementById('timelineFill');
    if (!wrap) return;

    var steps = [].slice.call(wrap.querySelectorAll('.step'));
    if (!steps.length) return;

    // No observer, or motion suppressed: show the plan complete rather than
    // leaving a permanently empty rail.
    if (reduceMotion || !('IntersectionObserver' in window)) {
      steps.forEach(function (s) { s.classList.add('is-reached'); });
      if (fill) fill.style.width = '100%';
      return;
    }

    var reached = 0;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var el = e.target;
        el.classList.add('is-reached');
        io.unobserve(el);

        reached = Math.max(reached, steps.indexOf(el) + 1);
        if (fill) {
          // Stop the fill at the centre of the furthest dot reached.
          var pct = steps.length > 1
            ? ((reached - 0.5) / steps.length) * 100
            : 100;
          fill.style.width = Math.min(100, pct) + '%';
        }
      });
    }, { threshold: 0.5 });

    steps.forEach(function (s) { io.observe(s); });
  })();

  /* ---------- 6  Funding estimator ----------------------------------------
     Used in two places: the home page, where the visitor picks the facility,
     and the banner of each core service page, where the facility is fixed by
     data-facility on the #estimator element.

     Indicative sizing only. Deliberately coarse arithmetic on two inputs, and
     captioned as such in the markup — it exists to start a conversation, not
     to stand in for a credit assessment. If this block never runs the section
     still reads: the resting HTML already shows a worked example.          */
  (function estimator() {
    var section = document.getElementById('estimator');
    var rev = document.getElementById('estRevenue');
    if (!section || !rev) return;

    var revOut   = document.getElementById('estRevenueOut');
    var facility = document.getElementById('estFacility');
    var limitOut = document.getElementById('estLimit');
    var outType  = document.getElementById('estOutType');
    var outRange = document.getElementById('estOutRange');
    var outSec   = document.getElementById('estOutSec');
    var outChan  = document.getElementById('estOutChannel');
    var outTenor = document.getElementById('estOutTenor');

    /* All money is in AED millions.
       min/max   the published range for the facility. A result never falls
                 outside it. Keep these in step with the ranges in the pages.
       turnover  slider [lowest, highest, step, starting point]
       share     share of annual turnover used as the starting bracket, before
                 any of the things that actually decide it are looked at.     */
    var SHAPE = {
      sme:       { label: 'SME / Business Loan',  min: 0.25,  max: 2,    turnover: [0.5, 25, 0.5, 8],
                   share: 0.20, tenor: '1 to 4 years, amortising', channel: ['Bank lending', 'NBFI lending'] },
      working:   { label: 'Working Capital',      min: 0.025, max: 0.25, turnover: [0.5, 5, 0.1, 3],
                   share: 0.05, tenor: '12 months, revolving',     channel: ['Bank lending', 'NBFI lending'] },
      nbfi:      { label: 'NBFI Lending',         min: 0.05,  max: 0.5,  turnover: [0.5, 5, 0.1, 3],
                   share: 0.10, tenor: '1 to 3 years, amortising', channel: ['NBFI lending', 'NBFI lending'] },
      'private': { label: 'Private Funding',      min: 0.5,   max: 3,    turnover: [3, 20, 0.5, 10],
                   share: 0.15, tenor: '1 to 3 years, by structure', channel: ['Private funding', 'Private funding'] }
    };

    function kind() {
      var k = facility ? facility.value : section.getAttribute('data-facility');
      return SHAPE[k] ? k : 'sme';
    }

    function secured() {
      var checked = section.querySelector('input[name="estSecurity"]:checked');
      return !checked || checked.value === 'Secured';
    }

    function amount(millions) {
      if (millions >= 1000) return (Math.round(millions / 100) / 10) + 'B';
      if (millions >= 100)  return Math.round(millions / 10) * 10 + 'M';
      if (millions >= 10)   return Math.round(millions) + 'M';
      if (millions >= 1)    return (Math.round(millions * 10) / 10) + 'M';
      return Math.round(millions * 1000 / 5) * 5 + 'K';
    }

    // Each facility suits a different size of business, so the turnover slider
    // is rescaled when the facility changes.
    function rescale() {
      var t = SHAPE[kind()].turnover;
      rev.min = t[0]; rev.max = t[1]; rev.step = t[2]; rev.value = t[3];
    }

    function paint() {
      var shape = SHAPE[kind()];
      var turnover = Number(rev.value);

      /* Cash-flow-only lending sits at a materially lower advance against
         turnover than a secured facility — the discount here reflects that. */
      var limit = turnover * shape.share * (secured() ? 1 : 0.6);
      limit = Math.min(shape.max, Math.max(shape.min, limit));
      var top = shape.open && limit >= shape.max ? '+' : '';

      if (revOut)   revOut.textContent = 'AED ' + amount(turnover);
      rev.setAttribute('aria-valuetext', 'AED ' + amount(turnover));
      if (limitOut) limitOut.textContent = 'AED ' + amount(limit) + top;
      if (outType && facility) outType.textContent = shape.label;
      if (outRange) outRange.textContent = 'AED ' + amount(shape.min) + ' – ' + amount(shape.max) + (shape.open ? '+' : '');
      if (outSec)   outSec.textContent = secured() ? 'Tangible security' : 'Cash flow only';
      if (outChan)  { outChan.textContent = shape.channel[secured() ? 0 : 1]; outChan.classList.add('is-set'); }
      if (outTenor) outTenor.textContent = shape.tenor;

      var pct = ((rev.value - rev.min) / (rev.max - rev.min)) * 100;
      rev.style.setProperty('--pct', pct + '%');
    }

    if (facility) facility.addEventListener('change', rescale);
    section.addEventListener('input', paint);
    section.addEventListener('change', paint);
    rescale();
    paint();
  })();


  /* ---------- 7  Request Advisory pop-up ----------------------------------
     Mirrors the Company Setup pages' quote modal. Any link or button whose
     label starts with "request advisory" opens it, so the header CTA and any
     in-page link both work without needing a handler of their own. With the
     script absent those links still go to the contact details in the footer.  */
  (function advisoryModal() {
    var modal = document.getElementById('sky-advisory-modal');
    if (!modal) return;

    var lastFocus = null;

    function open(trigger) {
      lastFocus = trigger || document.activeElement;
      modal.classList.add('open');
      modal.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';
      var first = modal.querySelector('input, select, textarea, button');
      if (first) first.focus();
    }

    function close() {
      modal.classList.remove('open');
      modal.setAttribute('aria-hidden', 'true');
      document.body.style.overflow = '';
      if (lastFocus && lastFocus.focus) lastFocus.focus();
      lastFocus = null;
    }

    window.openAdvisoryModal = open;
    window.closeAdvisoryModal = close;

    document.addEventListener('click', function (e) {
      if (e.target.closest('[data-close]')) { close(); return; }
      if (e.target.closest('.sky-modal__card')) return;   // clicks inside the card

      var trigger = e.target.closest('a, button');
      if (!trigger) return;
      var label = (trigger.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
      if (label.indexOf('request advisory') === 0) {
        e.preventDefault();
        open(trigger);
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && modal.classList.contains('open')) close();
    });

    // Keep tabbing inside the dialog while it is open.
    modal.addEventListener('keydown', function (e) {
      if (e.key !== 'Tab') return;
      var items = [].slice.call(
        modal.querySelectorAll('a[href], button, input, select, textarea')
      ).filter(function (el) { return el.offsetParent !== null; });
      if (!items.length) return;

      var first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });

    /* No back end on this site: SkySuccess (js/sky-success.js) emails the request. */
    var form = modal.querySelector('form');
    if (!form) return;

    form.addEventListener('submit', function (e) {
      e.preventDefault();

      function val(name) {
        var el = form.elements[name];
        return el ? (el.value || '').trim() : '';
      }

      var lines = [
        'Advisory request — SKY Financial Solutions',
        '',
        'Name: ' + val('fullname'),
        'Company: ' + val('company'),
        'Email: ' + val('email'),
        'Phone: +971 ' + val('phone'),
        'Requirement: ' + val('facility')
      ];
      var notes = val('enquiry');
      if (notes) lines.push('', 'Notes: ' + notes);

      if (window.SkySuccess) {
        close();
        SkySuccess.show({
          title: 'Your Request was sent to our team',
          message: 'Our Team Will Get In Touch You Shortly'
        });
        form.reset();
        SkySuccess.deliver({
          formType: 'advisory',
          source: 'SKY Financial Solutions',
          message: lines.join('\n')
        }).then(function (ok) {
          if (ok === false) {
            SkySuccess.show({
              title: 'We could not send that just now',
              message: 'Please call +971 55 835 3283 or email finance@sky-corporateservices.com and we will pick it up right away.'
            });
          }
        });
      } else {
        form.reset();
        close();
      }
    });
  })();


})();

/* ============================================================================
   Phone fields accept digits only.

   type="tel" / inputmode="numeric" only hint the on-screen keyboard — a
   desktop keyboard can still type letters. This strips every non-digit as the
   user types or pastes, and restores the caret to where it was rather than
   throwing it to the end of the field.

   Delegated from document so it covers the "Get a Free Quote" modal too.
   ========================================================================== */
(function () {
  'use strict';
  function digitsOnly(el) {
    var before = el.value;
    var after = before.replace(/\D+/g, '');
    if (after === before) return;                 // nothing to strip
    var caret = el.selectionStart;
    // count the non-digits that sat before the caret — that is how far it moves
    var removedBefore = before.slice(0, caret).replace(/\d+/g, '').length;
    el.value = after;
    var pos = Math.max(0, caret - removedBefore);
    try { el.setSelectionRange(pos, pos); } catch (e) {}
  }
  document.addEventListener('input', function (e) {
    var t = e.target;
    if (t && t.tagName === 'INPUT' && t.name === 'phone') digitsOnly(t);
  });
})();
