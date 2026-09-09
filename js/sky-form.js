/* ============================================================================
   SKY Corporate Services — shared "Let's Talk" form behaviour
   ----------------------------------------------------------------------------
   1. Turns every .hf-phone country-code chip into a searchable dropdown of
      every dialling code in the world.
   2. Rebuilds every <select name="service"> from the live top-bar menus, so the
      form's list of products and services always mirrors the "Company Setup"
      and "Services" tabs. If the menus are missing, the markup's own <option>s
      are left untouched.
   Both run on DOMContentLoaded and are safe to load on every page.
   ========================================================================== */
(function () {
  'use strict';

  /* -- country dialling codes: name | ISO 3166-1 alpha-2 | dial code -------- */
  var COUNTRIES = ('Afghanistan|AF|93,Albania|AL|355,Algeria|DZ|213,American Samoa|AS|1684,'
    + 'Andorra|AD|376,Angola|AO|244,Anguilla|AI|1264,Antigua and Barbuda|AG|1268,'
    + 'Argentina|AR|54,Armenia|AM|374,Aruba|AW|297,Australia|AU|61,Austria|AT|43,'
    + 'Azerbaijan|AZ|994,Bahamas|BS|1242,Bahrain|BH|973,Bangladesh|BD|880,Barbados|BB|1246,'
    + 'Belarus|BY|375,Belgium|BE|32,Belize|BZ|501,Benin|BJ|229,Bermuda|BM|1441,Bhutan|BT|975,'
    + 'Bolivia|BO|591,Bosnia and Herzegovina|BA|387,Botswana|BW|267,Brazil|BR|55,'
    + 'British Virgin Islands|VG|1284,Brunei|BN|673,Bulgaria|BG|359,Burkina Faso|BF|226,'
    + 'Burundi|BI|257,Cambodia|KH|855,Cameroon|CM|237,Canada|CA|1,Cape Verde|CV|238,'
    + 'Cayman Islands|KY|1345,Central African Republic|CF|236,Chad|TD|235,Chile|CL|56,'
    + 'China|CN|86,Colombia|CO|57,Comoros|KM|269,Congo (Brazzaville)|CG|242,'
    + 'Congo (Kinshasa)|CD|243,Cook Islands|CK|682,Costa Rica|CR|506,Croatia|HR|385,'
    + 'Cuba|CU|53,Curacao|CW|599,Cyprus|CY|357,Czechia|CZ|420,Denmark|DK|45,Djibouti|DJ|253,'
    + 'Dominica|DM|1767,Dominican Republic|DO|1809,Ecuador|EC|593,Egypt|EG|20,'
    + 'El Salvador|SV|503,Equatorial Guinea|GQ|240,Eritrea|ER|291,Estonia|EE|372,'
    + 'Eswatini|SZ|268,Ethiopia|ET|251,Faroe Islands|FO|298,Fiji|FJ|679,Finland|FI|358,'
    + 'France|FR|33,French Guiana|GF|594,French Polynesia|PF|689,Gabon|GA|241,Gambia|GM|220,'
    + 'Georgia|GE|995,Germany|DE|49,Ghana|GH|233,Gibraltar|GI|350,Greece|GR|30,'
    + 'Greenland|GL|299,Grenada|GD|1473,Guadeloupe|GP|590,Guam|GU|1671,Guatemala|GT|502,'
    + 'Guernsey|GG|44,Guinea|GN|224,Guinea-Bissau|GW|245,Guyana|GY|592,Haiti|HT|509,'
    + 'Honduras|HN|504,Hong Kong|HK|852,Hungary|HU|36,Iceland|IS|354,India|IN|91,'
    + 'Indonesia|ID|62,Iran|IR|98,Iraq|IQ|964,Ireland|IE|353,Isle of Man|IM|44,Israel|IL|972,'
    + 'Italy|IT|39,Ivory Coast|CI|225,Jamaica|JM|1876,Japan|JP|81,Jersey|JE|44,Jordan|JO|962,'
    + 'Kazakhstan|KZ|7,Kenya|KE|254,Kiribati|KI|686,Kosovo|XK|383,Kuwait|KW|965,'
    + 'Kyrgyzstan|KG|996,Laos|LA|856,Latvia|LV|371,Lebanon|LB|961,Lesotho|LS|266,'
    + 'Liberia|LR|231,Libya|LY|218,Liechtenstein|LI|423,Lithuania|LT|370,Luxembourg|LU|352,'
    + 'Macau|MO|853,Madagascar|MG|261,Malawi|MW|265,Malaysia|MY|60,Maldives|MV|960,'
    + 'Mali|ML|223,Malta|MT|356,Marshall Islands|MH|692,Martinique|MQ|596,Mauritania|MR|222,'
    + 'Mauritius|MU|230,Mexico|MX|52,Micronesia|FM|691,Moldova|MD|373,Monaco|MC|377,'
    + 'Mongolia|MN|976,Montenegro|ME|382,Montserrat|MS|1664,Morocco|MA|212,Mozambique|MZ|258,'
    + 'Myanmar|MM|95,Namibia|NA|264,Nauru|NR|674,Nepal|NP|977,Netherlands|NL|31,'
    + 'New Caledonia|NC|687,New Zealand|NZ|64,Nicaragua|NI|505,Niger|NE|227,Nigeria|NG|234,'
    + 'North Korea|KP|850,North Macedonia|MK|389,Norway|NO|47,Oman|OM|968,Pakistan|PK|92,'
    + 'Palau|PW|680,Palestine|PS|970,Panama|PA|507,Papua New Guinea|PG|675,Paraguay|PY|595,'
    + 'Peru|PE|51,Philippines|PH|63,Poland|PL|48,Portugal|PT|351,Puerto Rico|PR|1787,'
    + 'Qatar|QA|974,Reunion|RE|262,Romania|RO|40,Russia|RU|7,Rwanda|RW|250,'
    + 'Saint Kitts and Nevis|KN|1869,Saint Lucia|LC|1758,Saint Vincent and the Grenadines|VC|1784,'
    + 'Samoa|WS|685,San Marino|SM|378,Sao Tome and Principe|ST|239,Saudi Arabia|SA|966,'
    + 'Senegal|SN|221,Serbia|RS|381,Seychelles|SC|248,Sierra Leone|SL|232,Singapore|SG|65,'
    + 'Sint Maarten|SX|1721,Slovakia|SK|421,Slovenia|SI|386,Solomon Islands|SB|677,'
    + 'Somalia|SO|252,South Africa|ZA|27,South Korea|KR|82,South Sudan|SS|211,Spain|ES|34,'
    + 'Sri Lanka|LK|94,Sudan|SD|249,Suriname|SR|597,Sweden|SE|46,Switzerland|CH|41,'
    + 'Syria|SY|963,Taiwan|TW|886,Tajikistan|TJ|992,Tanzania|TZ|255,Thailand|TH|66,'
    + 'Timor-Leste|TL|670,Togo|TG|228,Tonga|TO|676,Trinidad and Tobago|TT|1868,Tunisia|TN|216,'
    + 'Turkey|TR|90,Turkmenistan|TM|993,Turks and Caicos Islands|TC|1649,Tuvalu|TV|688,'
    + 'Uganda|UG|256,Ukraine|UA|380,United Arab Emirates|AE|971,United Kingdom|GB|44,'
    + 'United States|US|1,Uruguay|UY|598,Uzbekistan|UZ|998,Vanuatu|VU|678,Vatican City|VA|379,'
    + 'Venezuela|VE|58,Vietnam|VN|84,Yemen|YE|967,Zambia|ZM|260,Zimbabwe|ZW|263')
    .split(',').map(function (row) {
      var p = row.split('|');
      return { name: p[0], iso: p[1], dial: '+' + p[2] };
    });

  var DEFAULT_ISO = 'AE';

  function flagOf(iso) {
    // regional indicator symbols render as the country's flag
    return String.fromCodePoint.apply(null, iso.toUpperCase().split('').map(function (ch) {
      return 0x1F1E6 + ch.charCodeAt(0) - 65;
    }));
  }

  /* ======================================================================== */
  /* 1. country-code dropdown                                                  */
  /* ======================================================================== */
  function buildPicker(wrap) {
    var chip = wrap.querySelector('.hf-cc');
    if (!chip) return;

    var start = COUNTRIES.filter(function (c) { return c.iso === DEFAULT_ISO; })[0] || COUNTRIES[0];

    var box = document.createElement('div');
    box.className = 'cc';
    box.innerHTML =
      '<button type="button" class="cc-btn" aria-haspopup="listbox" aria-expanded="false">'
      + '<span class="cc-flag"></span><span class="cc-dial"></span><span class="cc-car" aria-hidden="true">&#9662;</span>'
      + '</button>'
      + '<div class="cc-menu" hidden>'
      + '<input type="text" class="cc-search" placeholder="Search country or code" aria-label="Search country or code" autocomplete="off">'
      + '<ul class="cc-list" role="listbox"></ul>'
      + '<p class="cc-empty" hidden>No match</p>'
      + '</div>';

    var hidden = document.createElement('input');
    hidden.type = 'hidden';
    hidden.name = 'countrycode';
    hidden.value = start.dial;

    var btn = box.querySelector('.cc-btn');
    var menu = box.querySelector('.cc-menu');
    var search = box.querySelector('.cc-search');
    var list = box.querySelector('.cc-list');
    var empty = box.querySelector('.cc-empty');
    var flagEl = box.querySelector('.cc-flag');
    var dialEl = box.querySelector('.cc-dial');

    function select(c) {
      flagEl.textContent = flagOf(c.iso);
      dialEl.textContent = c.dial;
      hidden.value = c.dial;
      btn.setAttribute('aria-label', c.name + ' ' + c.dial);
    }

    COUNTRIES.forEach(function (c) {
      var li = document.createElement('li');
      li.className = 'cc-opt';
      li.setAttribute('role', 'option');
      li.dataset.name = (c.name + ' ' + c.iso).toLowerCase();
      li.dataset.dial = c.dial.replace('+', '');
      li.innerHTML = '<span class="cc-of">' + flagOf(c.iso) + '</span>'
        + '<span class="cc-on">' + c.name + '</span>'
        + '<span class="cc-od">' + c.dial + '</span>';
      li.addEventListener('click', function () { select(c); close(); });
      list.appendChild(li);
    });

    function open() {
      menu.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
      search.value = '';
      filter('');
      search.focus();
    }
    function close() {
      menu.hidden = true;
      btn.setAttribute('aria-expanded', 'false');
    }
    function filter(q) {
      q = q.trim().toLowerCase().replace(/^\+/, '');
      // a numeric query matches dialling codes from the start, so "44" finds
      // the United Kingdom rather than every code that merely contains "44"
      var numeric = q !== '' && /^[0-9]+$/.test(q);
      var shown = 0;
      [].forEach.call(list.children, function (li) {
        var hit = !q
          || (numeric ? li.dataset.dial.indexOf(q) === 0
                      : li.dataset.name.indexOf(q) > -1);
        li.hidden = !hit;
        if (hit) shown++;
      });
      empty.hidden = shown > 0;
    }

    btn.addEventListener('click', function (e) {
      e.preventDefault();
      menu.hidden ? open() : close();
    });
    search.addEventListener('input', function () { filter(search.value); });
    search.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { close(); btn.focus(); }
      if (e.key === 'Enter') {
        e.preventDefault();
        var first = [].filter.call(list.children, function (li) { return !li.hidden; })[0];
        if (first) first.click();
      }
    });
    document.addEventListener('click', function (e) {
      if (!box.contains(e.target)) close();
    });

    select(start);
    chip.replaceWith(box);
    wrap.insertBefore(hidden, wrap.firstChild);
  }

  /* ======================================================================== */
  /* 2. service list, mirrored from the top-bar menus                          */
  /* ======================================================================== */
  function menuOptions(tabLabel) {
    var items = [].slice.call(document.querySelectorAll('nav.svc > .item'));
    var tab = items.filter(function (it) {
      var a = it.querySelector(':scope > a');
      return a && a.textContent.trim() === tabLabel;
    })[0];
    if (!tab) return null;
    var drop = tab.querySelector(':scope > .drop');
    if (!drop) return null;

    var out = [];
    [].forEach.call(drop.children, function (node) {
      if (node.tagName === 'A') {
        out.push(node.textContent.trim());
      } else if (node.classList.contains('subitem')) {
        var parent = node.querySelector(':scope > a').textContent.trim();
        var kids = [].slice.call(node.querySelectorAll(':scope > .flyout > a'))
          .map(function (a) { return a.textContent.trim(); });
        var groups = [].slice.call(node.querySelectorAll(':scope > .flyout > .subitem'));
        if (groups.length) {
          groups.forEach(function (g) {
            var gname = g.querySelector(':scope > a').textContent.trim();
            [].forEach.call(g.querySelectorAll(':scope > .flyout > a'), function (a) {
              out.push(parent + ' — ' + gname + ' — ' + a.textContent.trim());
            });
          });
        } else if (kids.length) {
          kids.forEach(function (k) { out.push(parent + ' — ' + k); });
        } else {
          out.push(parent);
        }
      }
    });
    return out.length ? out : null;
  }

  function syncServices() {
    var setup = menuOptions('Company Setup');
    var services = menuOptions('Services');
    if (!setup && !services) return;               // menus absent — leave markup alone

    [].forEach.call(document.querySelectorAll('select[name="service"]'), function (sel) {
      var previous = sel.value;
      sel.required = true;
      sel.innerHTML = '';
      var placeholder = new Option('Select a service', '');
      placeholder.disabled = true;
      placeholder.selected = true;
      sel.appendChild(placeholder);

      [['Company Setup', setup], ['Services', services]].forEach(function (pair) {
        if (!pair[1]) return;
        var g = document.createElement('optgroup');
        g.label = pair[0];
        pair[1].forEach(function (label) { g.appendChild(new Option(label, label)); });
        sel.appendChild(g);
      });
      var other = document.createElement('optgroup');
      other.label = 'Other';
      other.appendChild(new Option('Something else', 'Something else'));
      sel.appendChild(other);

      if (previous && [].some.call(sel.options, function (o) { return o.value === previous; })) {
        sel.value = previous;
      }
    });
  }

  function init() {
    [].forEach.call(document.querySelectorAll('.hf-phone'), buildPicker);
    syncServices();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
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
