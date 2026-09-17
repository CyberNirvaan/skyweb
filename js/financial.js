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
     6  Capital assessment form
     7  Funding estimator
     8  Request Advisory pop-up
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

  /* ---------- 6  Capital assessment form ---------------------------------- */
  (function assessment() {
    var form = document.getElementById('assessForm');
    if (!form) return;

    var size = document.getElementById('facilitySize');
    var sizeOut = document.getElementById('sizeOut');
    var timing = document.getElementById('closeTimeline');
    var outSize = document.getElementById('outSize');
    var outType = document.getElementById('outType');
    var outTime = document.getElementById('outTime');
    var outChannel = document.getElementById('outChannel');

    // Slider positions, so the control reads in real facility brackets rather
    // than a raw number the visitor has to interpret.
    var BRACKETS = [
      'AED 50K – 500K', 'AED 500K – 1M', 'AED 1M – 5M', 'AED 5M', 'AED 5M – 10M', 'AED 10M – 25M',
      'AED 25M – 50M', 'AED 50M – 100M', 'AED 100M – 250M', 'AED 250M – 500M',
      'AED 500M – 1B', 'Above AED 1B'
    ];

    function bracket() {
      return BRACKETS[Number(size && size.value) || 0] || BRACKETS[0];
    }

    function facilityType() {
      var checked = form.querySelector('input[name="facilityType"]:checked');
      return checked ? checked.value : 'Domestic';
    }

    /* An indicative starting point only — deliberately coarse, and captioned as
       such in the markup. Urgency pushes toward private funding; larger tickets
       toward banks. Domestic vs cross-border no longer moves the suggestion now
       that trade finance has gone, but it still travels with the brief, because
       it changes which lenders we actually approach. */
    function suggestChannel() {
      var idx = Number(size && size.value) || 0;
      var urgent = timing && timing.value === 'Under 30 days';
      if (urgent) return 'Private funding / lending';
      if (idx <= 3) return 'NBFI lending';
      return 'SME / business loan';
    }

    function paint() {
      var b = bracket();
      if (sizeOut) sizeOut.textContent = b;
      if (outSize) { outSize.textContent = b; outSize.classList.add('is-set'); }
      if (outType) outType.textContent = facilityType();
      if (outTime && timing) {
        outTime.textContent = timing.options[timing.selectedIndex].value;
      }
      if (outChannel) outChannel.textContent = suggestChannel();

      // Paint the filled portion of the range track.
      if (size) {
        var pct = ((size.value - size.min) / (size.max - size.min)) * 100;
        size.style.setProperty('--pct', pct + '%');
      }
    }

    form.addEventListener('input', paint);
    form.addEventListener('change', paint);
    paint();

    /* No back end on this site, so the brief is handed to WhatsApp — the same
       route every other SKY form uses. */
    form.addEventListener('submit', function (e) {
      e.preventDefault();

      var company = (form.elements.company.value || '').trim();
      var name = (form.elements.contactName.value || '').trim();

      if (!company || !name) {
        var missing = !company ? form.elements.company : form.elements.contactName;
        missing.focus();
        missing.style.borderColor = '#c0392b';
        setTimeout(function () { missing.style.borderColor = ''; }, 2200);
        return;
      }

      var notes = (form.elements.notes.value || '').trim();
      var lines = [
        'Capital assessment request — SKY Financial Solutions',
        '',
        'Company: ' + company,
        'Contact: ' + name,
        'Target facility size: ' + bracket(),
        'Facility type: ' + facilityType(),
        'Target closing: ' + (timing ? timing.value : '—'),
        'Indicative channel: ' + suggestChannel()
      ];
      if (notes) lines.push('', 'Notes: ' + notes);

      window.open(
        'https://wa.me/971558353283?text=' + encodeURIComponent(lines.join('\n')),
        '_blank',
        'noopener'
      );
    });
  })();


  /* ---------- 7  Funding estimator (hub page) -----------------------------
     Indicative sizing only. Deliberately coarse arithmetic on two inputs, and
     captioned as such in the markup — it exists to start a conversation, not
     to stand in for a credit assessment. If this block never runs the section
     still reads: the resting HTML already shows a worked example.          */
  (function estimator() {
    var rev = document.getElementById('estRevenue');
    if (!rev) return;

    var revOut   = document.getElementById('estRevenueOut');
    var facility = document.getElementById('estFacility');
    var limitOut = document.getElementById('estLimit');
    var outType  = document.getElementById('estOutType');
    var outSec   = document.getElementById('estOutSec');
    var outChan  = document.getElementById('estOutChannel');
    var outTenor = document.getElementById('estOutTenor');
    var section  = document.getElementById('estimator');

    /* Share of annual turnover a lender will typically work from as a starting
       bracket, before any of the things that actually decide it — coverage,
       debtor quality, sector appetite — are looked at. */
    var SHAPE = {
      working: { label: 'Working capital line',    share: 0.20, tenor: '12 months, revolving' },
      bridge:  { label: 'Short-term funding',      share: 0.30, tenor: '1 to 12 months, bullet' },
      term:    { label: 'Term loan / capex',       share: 0.45, tenor: '3 to 7 years, amortising' },
      bill:    { label: 'Bill discounting',        share: 0.15, tenor: 'Rolling, per invoice' }
    };

    function security() {
      var checked = section && section.querySelector('input[name="estSecurity"]:checked');
      return checked ? checked.value : 'Secured';
    }

    /* Cash-flow-only lending sits at a materially lower advance against
       turnover than a secured facility — the discount here reflects that. */
    function secured() { return security() === 'Secured'; }

    function money(millions) {
      if (millions >= 100) return 'AED ' + Math.round(millions / 10) * 10 + 'M';
      if (millions >= 10)  return 'AED ' + Math.round(millions) + 'M';
      if (millions >= 1)   return 'AED ' + (Math.round(millions * 10) / 10) + 'M';
      return 'AED ' + (Math.round(millions * 1000 / 50) * 50) + 'K';
    }

    function channel(turnover, kind) {
      if (kind === 'bill')   return 'Bill discounting / NBFI';
      if (kind === 'bridge') return secured() ? 'Private funding / NBFI' : 'Private funding';
      if (!secured())        return turnover >= 25 ? 'Private funding' : 'NBFI lending';
      return turnover >= 10 ? 'SME / business loan' : 'NBFI lending';
    }

    function paint() {
      var turnover = Number(rev.value) || 1;                 // AED millions
      var kind = facility ? facility.value : 'working';
      var shape = SHAPE[kind] || SHAPE.working;

      var limit = turnover * shape.share * (secured() ? 1 : 0.6);

      if (revOut)   revOut.textContent = money(turnover);
      if (limitOut) limitOut.textContent = money(limit);
      if (outType)  outType.textContent = shape.label;
      if (outSec)   { outSec.textContent = secured() ? 'Tangible security' : 'Cash flow only'; }
      if (outChan)  { outChan.textContent = channel(turnover, kind); outChan.classList.add('is-set'); }
      if (outTenor) outTenor.textContent = shape.tenor;

      var pct = ((rev.value - rev.min) / (rev.max - rev.min)) * 100;
      rev.style.setProperty('--pct', pct + '%');
    }

    if (section) {
      section.addEventListener('input', paint);
      section.addEventListener('change', paint);
    }
    paint();
  })();


  /* ---------- 8  Request Advisory pop-up ----------------------------------
     Mirrors the Company Setup pages' quote modal. Any link or button whose
     label starts with "request advisory" opens it, so the header CTA and any
     in-page link both work without needing a handler of their own. With the
     script absent those links still navigate to the assessment page, which is
     the same brief in full-page form — so nothing is lost.                 */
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

    /* No back end here either — the brief goes to WhatsApp, the same route the
       capital assessment form above uses. */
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
