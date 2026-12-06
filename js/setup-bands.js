/* ==========================================================================
   SKY Company Setup pages — vector decoration on the colour bands.
   Loaded only by the Company Setup page and the pages under it (free zones,
   mainland). Adds the decorative SVGs to:
     - the gold offer band   (.offer-band--promo)
     - every blue band       (section.alt) — alternate bands are mirrored
     - the dark contact band (section.contact)
   Styles live in css/setup-bands.css. Everything is aria-hidden and sits
   behind the content, so if this script never runs the page is unchanged.
   ========================================================================== */
(function () {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';
  var SPARK = 'M0-10C1-2 2-1 10 0 2 1 1 2 0 10-1 2-2 1-10 0-2-1-1-2 0-10Z';

  var DEFS =
    '<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>' +
      '<symbol id="sky-star8" viewBox="-100 -100 200 200">' +
        '<g fill="none" stroke="currentColor" stroke-width="1.2">' +
          '<circle r="97" stroke-dasharray="1.5 6" vector-effect="non-scaling-stroke"/>' +
          '<circle r="86" vector-effect="non-scaling-stroke"/>' +
          '<rect x="-59" y="-59" width="118" height="118" vector-effect="non-scaling-stroke"/>' +
          '<rect x="-59" y="-59" width="118" height="118" transform="rotate(45)" vector-effect="non-scaling-stroke"/>' +
          '<circle r="44" vector-effect="non-scaling-stroke"/>' +
          '<rect x="-28" y="-28" width="56" height="56" transform="rotate(22.5)" vector-effect="non-scaling-stroke"/>' +
          '<rect x="-28" y="-28" width="56" height="56" transform="rotate(67.5)" vector-effect="non-scaling-stroke"/>' +
          '<circle r="7" vector-effect="non-scaling-stroke"/>' +
          '<path d="M0-86V-59M0 59V86M-86 0H-59M59 0H86M-61-61L-42-42M42 42L61 61M61-61L42-42M-42 42L-61 61" vector-effect="non-scaling-stroke"/>' +
        '</g>' +
      '</symbol>' +
      '<symbol id="sky-spark" viewBox="-10 -10 20 20"><path fill="currentColor" d="' + SPARK + '"/></symbol>' +
    '</defs></svg>';

  function sparkG(x, y, s, cls) {
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><path class="spark' + (cls ? ' ' + cls : '') + '" d="' + SPARK + '"/></g>';
  }
  function spark(style, cls) {
    return '<svg class="lic-spark' + (cls ? ' ' + cls : '') + '" style="' + style + '" focusable="false"><use href="#sky-spark"/></svg>';
  }

  /* gold offer band */
  var OFFER =
    '<span class="ob-dots"></span>' +
    '<svg class="ob-waves" viewBox="0 0 1200 200" preserveAspectRatio="none" focusable="false">' +
      '<path class="ln w3" d="M0 62C250 112 450 22 700 72S1050 122 1200 52"/>' +
      '<path class="ln w2" d="M0 162C220 112 420 200 620 152S1000 96 1200 142"/>' +
      '<path class="ln w1" d="M0 142C200 92 400 192 600 132S1000 72 1200 122"/>' +
    '</svg>' +
    '<svg class="ob-rings" viewBox="0 0 440 200" preserveAspectRatio="xMaxYMid slice" focusable="false">' +
      '<circle cx="380" cy="100" r="34" stroke-opacity=".55"/>' +
      '<circle cx="380" cy="100" r="62" stroke-opacity=".45"/>' +
      '<circle class="dash ring-spin" cx="380" cy="100" r="88" stroke-opacity=".6"/>' +
      '<circle cx="380" cy="100" r="116" stroke-opacity=".32"/>' +
      '<circle cx="380" cy="100" r="150" stroke-opacity=".22"/>' +
      '<circle cx="380" cy="100" r="188" stroke-opacity=".14"/>' +
      '<circle cx="380" cy="100" r="230" stroke-opacity=".08"/>' +
      sparkG(292, 40, 1) + sparkG(222, 152, 0.6, 's2') + sparkG(420, 26, 0.5, 's3') +
    '</svg>';

  /* blue band */
  var BLUE =
    '<svg class="lic-waves lic-waves--top" viewBox="0 0 1200 240" preserveAspectRatio="none" focusable="false">' +
      '<path class="ln w2" d="M0 40C220 90 420 0 640 50S1010 110 1200 30"/>' +
      '<path class="ln w1" d="M0 62C240 112 440 18 660 72S1020 128 1200 54"/>' +
    '</svg>' +
    '<svg class="lic-waves lic-waves--bottom" viewBox="0 0 1200 240" preserveAspectRatio="none" focusable="false">' +
      '<path class="ln w2" d="M0 200C220 150 420 236 620 190S1000 130 1200 176"/>' +
      '<path class="ln w3" d="M0 168C200 118 400 214 600 156S1000 96 1200 146"/>' +
      '<path class="ln w1" d="M0 184C210 134 410 226 610 172S1000 112 1200 160"/>' +
    '</svg>' +
    '<svg class="lic-rings" viewBox="0 0 620 620" focusable="false">' +
      '<circle cx="310" cy="310" r="40" stroke-opacity=".5"/>' +
      '<circle cx="310" cy="310" r="78" stroke-opacity=".42"/>' +
      '<circle class="dash ring-spin gold" cx="310" cy="310" r="116" stroke-opacity=".7"/>' +
      '<circle cx="310" cy="310" r="154" stroke-opacity=".3"/>' +
      '<circle cx="310" cy="310" r="196" stroke-opacity=".2"/>' +
      '<circle cx="310" cy="310" r="242" stroke-opacity=".13"/>' +
      '<circle cx="310" cy="310" r="292" stroke-opacity=".07"/>' +
    '</svg>' +
    '<svg class="lic-star" focusable="false"><use href="#sky-star8"/></svg>' +
    '<svg class="lic-arcs" viewBox="0 0 460 340" focusable="false">' +
      '<path class="ln" d="M380 340A80 80 0 0 1 460 260M330 340A130 130 0 0 1 460 210M280 340A180 180 0 0 1 460 160M230 340A230 230 0 0 1 460 110M180 340A280 280 0 0 1 460 60M130 340A330 330 0 0 1 460 10"/>' +
    '</svg>' +
    '<span class="lic-dots lic-dots--tl"></span>' +
    '<span class="lic-dots lic-dots--br"></span>' +
    spark('left:7%;top:22%', 'gold') +
    spark('left:15%;top:13%;animation-delay:1.2s', 'sm') +
    spark('right:22%;top:8%;animation-delay:.6s') +
    spark('right:9%;top:28%;animation-delay:2s', 'sm gold') +
    spark('left:4%;bottom:30%;animation-delay:2.6s', 'sm') +
    spark('right:30%;bottom:9%;animation-delay:1.6s', 'gold');

  /* One vector design for a whole page (body.fz-blue), instead of a
     separate one on every band. Sits behind the page, fixed to the view,
     so the page reads as a single continuous picture while it scrolls. */
  var PAGE =
    '<svg class="pg-waves pg-waves--top" viewBox="0 0 1200 240" preserveAspectRatio="none" focusable="false">' +
      '<path class="ln w2" d="M0 40C220 90 420 0 640 50S1010 110 1200 30"/>' +
      '<path class="ln w1" d="M0 62C240 112 440 18 660 72S1020 128 1200 54"/>' +
    '</svg>' +
    '<svg class="pg-waves pg-waves--bottom" viewBox="0 0 1200 240" preserveAspectRatio="none" focusable="false">' +
      '<path class="ln w2" d="M0 200C220 150 420 236 620 190S1000 130 1200 176"/>' +
      '<path class="ln w3" d="M0 168C200 118 400 214 600 156S1000 96 1200 146"/>' +
      '<path class="ln w1" d="M0 184C210 134 410 226 610 172S1000 112 1200 160"/>' +
    '</svg>' +
    '<svg class="pg-rings" viewBox="0 0 620 620" focusable="false">' +
      '<circle cx="310" cy="310" r="40" stroke-opacity=".5"/>' +
      '<circle cx="310" cy="310" r="78" stroke-opacity=".42"/>' +
      '<circle class="dash ring-spin gold" cx="310" cy="310" r="116" stroke-opacity=".7"/>' +
      '<circle cx="310" cy="310" r="154" stroke-opacity=".3"/>' +
      '<circle cx="310" cy="310" r="196" stroke-opacity=".2"/>' +
      '<circle cx="310" cy="310" r="242" stroke-opacity=".13"/>' +
      '<circle cx="310" cy="310" r="292" stroke-opacity=".07"/>' +
    '</svg>' +
    '<svg class="pg-star" focusable="false"><use href="#sky-star8"/></svg>' +
    '<svg class="pg-arcs" viewBox="0 0 460 340" focusable="false">' +
      '<path class="ln" d="M380 340A80 80 0 0 1 460 260M330 340A130 130 0 0 1 460 210M280 340A180 180 0 0 1 460 160M230 340A230 230 0 0 1 460 110M180 340A280 280 0 0 1 460 60M130 340A330 330 0 0 1 460 10"/>' +
    '</svg>' +
    '<span class="pg-dots pg-dots--tl"></span>' +
    '<span class="pg-dots pg-dots--br"></span>' +
    spark('left:6%;top:18%', 'gold') +
    spark('left:13%;top:9%;animation-delay:1.2s', 'sm') +
    spark('right:20%;top:12%;animation-delay:.6s') +
    spark('right:8%;top:34%;animation-delay:2s', 'sm gold') +
    spark('left:4%;bottom:26%;animation-delay:2.6s', 'sm') +
    spark('right:28%;bottom:12%;animation-delay:1.6s', 'gold');

  /* dark contact band */
  var CONTACT =
    '<svg class="ct-arcs" viewBox="0 0 520 360" focusable="false">' +
      '<path class="ln" d="M80 0A80 80 0 0 1 0 80M130 0A130 130 0 0 1 0 130M180 0A180 180 0 0 1 0 180M230 0A230 230 0 0 1 0 230M280 0A280 280 0 0 1 0 280M330 0A330 330 0 0 1 0 330"/>' +
    '</svg>' +
    '<span class="ct-dots"></span>' +
    '<svg class="ct-star" focusable="false"><use href="#sky-star8"/></svg>';

  /* white band */
  var WHITE =
    '<svg class="wht-waves" viewBox="0 0 1200 240" preserveAspectRatio="none" focusable="false">' +
      '<path class="ln w2" d="M0 200C220 150 420 236 620 190S1000 130 1200 176"/>' +
      '<path class="ln w3" d="M0 168C200 118 400 214 600 156S1000 96 1200 146"/>' +
      '<path class="ln w1" d="M0 184C210 134 410 226 610 172S1000 112 1200 160"/>' +
    '</svg>' +
    '<svg class="wht-rings" viewBox="0 0 620 620" focusable="false">' +
      '<circle cx="310" cy="310" r="40" stroke-opacity=".16"/>' +
      '<circle cx="310" cy="310" r="78" stroke-opacity=".13"/>' +
      '<circle class="dash ring-spin" cx="310" cy="310" r="116" stroke-opacity=".6"/>' +
      '<circle cx="310" cy="310" r="154" stroke-opacity=".1"/>' +
      '<circle cx="310" cy="310" r="196" stroke-opacity=".07"/>' +
      '<circle cx="310" cy="310" r="242" stroke-opacity=".05"/>' +
    '</svg>' +
    '<svg class="wht-star" focusable="false"><use href="#sky-star8"/></svg>' +
    '<span class="wht-dots"></span>' +
    spark('left:9%;top:18%') +
    spark('right:12%;top:42%;animation-delay:1.2s', 'sm blue') +
    spark('right:34%;bottom:12%;animation-delay:2s');

  /* A plain section counts as a white band when nothing paints a picture
     behind it and its colour (or the page's, if transparent) is light. */
  function isLight(el) {
    var cs = getComputedStyle(el);
    if (cs.backgroundImage && cs.backgroundImage !== 'none') return false;
    var c = cs.backgroundColor;
    var m = c.match(/rgba?\(([^)]+)\)/);
    if (!m) return false;
    var p = m[1].split(',').map(parseFloat);
    if (p.length === 4 && p[3] === 0) return el === document.body ? false : isLight(document.body);
    return (0.299 * p[0] + 0.587 * p[1] + 0.114 * p[2]) > 225;
  }

  function deco(cls, html) {
    var d = document.createElement('div');
    d.className = 'band-deco ' + cls;
    d.setAttribute('aria-hidden', 'true');
    d.innerHTML = html;
    return d;
  }

  function init() {
    if (!document.getElementById('sky-star8')) {
      document.body.insertAdjacentHTML('afterbegin', DEFS);
    }

    // Pages painted as one continuous colour (the Free Zones index) get a
    // single vector design behind the whole page, not one per band.
    if (document.body.classList.contains('fz-blue')) {
      if (!document.querySelector('.page-deco')) {
        document.body.appendChild(deco('pg-deco page-deco', PAGE));
      }
      return;
    }

    Array.prototype.forEach.call(document.querySelectorAll('.offer-band--promo'), function (band) {
      if (band.querySelector(':scope > .band-deco')) return;
      band.insertBefore(deco('ob-deco', OFFER), band.firstChild);
    });

    var blue = 0, white = 0;
    Array.prototype.forEach.call(document.querySelectorAll('section'), function (sec) {
      if (sec.querySelector(':scope > .band-deco')) return;
      var cl = sec.classList, kind, html;
      if (cl.contains('contact')) { kind = 'contact-deco'; html = CONTACT; }
      else if (cl.contains('alt') || cl.contains('vat-band')) {
        kind = 'lic-deco' + (blue++ % 2 ? ' band-deco--flip' : ''); html = BLUE;
      }
      else if (/\bhero/.test(sec.className)) { return; }        // photo heroes keep their own look
      else if (isLight(sec)) {
        kind = 'wht-deco' + (white++ % 2 ? ' band-deco--flip' : ''); html = WHITE;
      }
      else { return; }
      cl.add('deco-band');
      sec.insertBefore(deco(kind, html), sec.firstChild);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
