/* ============================================================
   SKY Bot: the site's chat assistant.

   - Sits directly above the page's WhatsApp button.
   - Answers with Claude through the Worker endpoint /api/sky-bot.
   - When that endpoint is unavailable (no API key yet, rate limited,
     a static preview server, offline), it answers from a built-in
     index of the site's pages (js/sky-bot-index.json) instead.
   - The conversation is kept in sessionStorage, so it follows the
     visitor from page to page until they close the tab.
   ============================================================ */
(function () {
  "use strict";
  if (window.__skyBot) return;
  window.__skyBot = true;

  var script = document.currentScript;
  var ROOT = new URL("../", (script && script.src) || location.href); // site root (this file lives in /js/)
  var API = new URL("api/sky-bot", ROOT).href;
  var INDEX_URL = new URL("js/sky-bot-index.json", ROOT).href;
  var AVATAR = new URL("images/logo-mark-clear.png", ROOT).href;

  var WA = "https://wa.me/971558353283";
  var PHONE = "+971 55 835 3283";
  var EMAIL = "enquiry@sky-corporateservices.com";

  var KEY = "skyBot.v1.";
  var MAX_HISTORY = 40;
  var MAX_INPUT = 800;

  var WELCOME =
    "Hi, I'm **SKY Bot**, the assistant for SKY Corporate Services. I can help you choose between free zones and mainland, plan visas and bank accounts, or find the right page on our site. What would you like to know?";

  var CHIPS = [
    { label: "Compare free zones", q: "Which free zone is right for my business?" },
    { label: "Mainland company setup", q: "How do I set up a mainland company?" },
    { label: "Visas & PRO services", q: "Can you help with residence visas and PRO services?" },
    { label: "Open a bank account", q: "Can you help me open a business bank account?" },
    { label: "VAT & corporate tax", q: "Do I need to register for VAT and corporate tax?" },
    { label: "Talk to a person", q: "I'd like to talk to a person.", wa: true },
  ];

  /* ---------- storage ---------- */
  function load(name, fallback) {
    try {
      var v = sessionStorage.getItem(KEY + name);
      return v == null ? fallback : JSON.parse(v);
    } catch (e) {
      return fallback;
    }
  }
  function save(name, value) {
    try {
      sessionStorage.setItem(KEY + name, JSON.stringify(value));
    } catch (e) {
      /* private mode or full: the chat still works for this page */
    }
  }

  var history = load("history", []); // [{role: "user"|"assistant", text}]
  if (!Array.isArray(history)) history = [];
  var busy = false;

  /* ---------- small helpers ---------- */
  function el(tag, attrs, html) {
    var n = document.createElement(tag);
    if (attrs) for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (html != null) n.innerHTML = html;
    return n;
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  var ICON = {
    chat:
      '<svg class="sb-ico-chat" viewBox="0 0 32 32" aria-hidden="true">' +
        '<path d="M16 3.2v4.3" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' +
        '<circle cx="16" cy="3.2" r="2" fill="#F2C879"/>' +
        '<rect x="5" y="8" width="22" height="17.5" rx="6" fill="currentColor"/>' +
        '<rect x="8.6" y="11.6" width="14.8" height="10.3" rx="4" fill="#173a66"/>' +
        '<circle cx="12.6" cy="16.2" r="1.9" fill="#7fd0ff"/><circle cx="19.4" cy="16.2" r="1.9" fill="#7fd0ff"/>' +
        '<path d="M13.6 19.6c1.4.9 3.4.9 4.8 0" fill="none" stroke="#7fd0ff" stroke-width="1.5" stroke-linecap="round"/>' +
        '<rect x="1.6" y="13.5" width="3.4" height="6.5" rx="1.6" fill="currentColor"/>' +
        '<rect x="27" y="13.5" width="3.4" height="6.5" rx="1.6" fill="currentColor"/>' +
        '<path d="M12 25.5v2.3M20 25.5v2.3" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>' +
      "</svg>",
    mic:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2.5" width="6" height="12" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/></svg>',
    stop: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6.5" y="6.5" width="11" height="11" rx="2.5"/></svg>',
    close:
      '<svg class="sb-ico-close" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    restart:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg>',
    send: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3.4 20.4 21 12 3.4 3.6 3.3 10l12.4 2-12.4 2z"/></svg>',
  };

  /* ---------- safe Markdown subset ---------- */
  // Escapes everything, then allows **bold**, [links](...) to this site,
  // WhatsApp, tel: and mailto: only, "- " / "1. " lists and line breaks.
  function safeHref(url) {
    url = url.trim();
    var m = url.match(/^https?:\/\/(?:www\.)?sky-corporateservices\.com(\/.*)?$/i);
    if (m) url = m[1] || "/";
    if (/^\/(?!\/)[^\s]*$/.test(url)) return { href: new URL(url.slice(1), ROOT).href, external: false };
    if (/^https:\/\/(wa\.me|api\.whatsapp\.com)\//i.test(url)) return { href: url, external: true };
    if (/^(tel:\+?[\d\s()-]{6,20}|mailto:[^\s@]+@[^\s@]+)$/i.test(url)) return { href: url, external: false };
    return null;
  }
  function inline(s) {
    var out = "";
    var re = /\[([^\]\n]{1,200})\]\(([^)\s]{1,300})\)|\*\*([^*\n]{1,300})\*\*/g;
    var last = 0, m;
    while ((m = re.exec(s))) {
      out += esc(s.slice(last, m.index));
      if (m[1] != null) {
        var link = safeHref(m[2]);
        var text = inlineBold(m[1]);
        out += link
          ? '<a href="' + esc(link.href) + '"' + (link.external ? ' target="_blank" rel="noopener"' : "") + ">" + text + "</a>"
          : text;
      } else {
        out += "<strong>" + esc(m[3]) + "</strong>";
      }
      last = re.lastIndex;
    }
    return out + esc(s.slice(last));
  }
  function inlineBold(s) {
    return esc(s).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  }
  function markdown(text) {
    var lines = String(text).replace(/\r/g, "").split("\n");
    var html = "", para = [], list = null;
    function flushPara() {
      if (para.length) html += "<p>" + para.map(inline).join("<br>") + "</p>";
      para = [];
    }
    function flushList() {
      if (list) html += "<" + list.tag + ">" + list.items.map(function (i) { return "<li>" + inline(i) + "</li>"; }).join("") + "</" + list.tag + ">";
      list = null;
    }
    lines.forEach(function (raw) {
      var line = raw.replace(/^#{1,6}\s+/, ""); // headings become plain lines
      var ul = line.match(/^\s*[-*•]\s+(.*)$/);
      var ol = line.match(/^\s*\d{1,2}[.)]\s+(.*)$/);
      if (ul || ol) {
        flushPara();
        var tag = ul ? "ul" : "ol";
        if (!list || list.tag !== tag) { flushList(); list = { tag: tag, items: [] }; }
        list.items.push((ul || ol)[1]);
      } else if (!line.trim()) {
        flushPara(); flushList();
      } else {
        flushList(); para.push(line.trim());
      }
    });
    flushPara(); flushList();
    return html;
  }

  /* ---------- UI ---------- */
  var root = el("div", { class: "skybot" });
  root.innerHTML =
    '<button type="button" class="skybot-hint">Ask SKY Bot</button>' +
    '<button type="button" class="skybot-launcher" aria-label="Chat with SKY Bot" aria-expanded="false" aria-controls="skybot-panel">' + ICON.chat + ICON.close + "</button>" +
    '<div id="skybot-panel" class="skybot-panel" role="dialog" aria-labelledby="skybot-title" data-lenis-prevent hidden>' +
      '<div class="skybot-head">' +
        '<span class="skybot-avatar"><img src="' + esc(AVATAR) + '" alt="" width="32" height="32"></span>' +
        '<div class="skybot-title"><div id="skybot-title" class="skybot-name">SKY Bot</div><div class="skybot-sub">Business setup assistant</div></div>' +
        '<button type="button" class="skybot-iconbtn" data-act="restart" title="Start a new chat" aria-label="Start a new chat">' + ICON.restart + "</button>" +
        '<button type="button" class="skybot-iconbtn" data-act="close" title="Close" aria-label="Close SKY Bot">' + ICON.x + "</button>" +
      "</div>" +
      '<div class="skybot-log" role="log" aria-live="polite" aria-relevant="additions" data-lenis-prevent></div>' +
      '<div class="skybot-chips"></div>' +
      '<form class="skybot-form" novalidate>' +
        '<label for="skybot-input" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">Message SKY Bot</label>' +
        '<textarea id="skybot-input" class="skybot-input" rows="1" maxlength="' + MAX_INPUT + '" placeholder="Ask about company setup…" autocomplete="off"></textarea>' +
        '<button type="button" class="skybot-mic" aria-label="Send a voice message" title="Send a voice message" hidden>' + ICON.mic + "</button>" +
        '<button type="submit" class="skybot-send" aria-label="Send" disabled>' + ICON.send + "</button>" +
      "</form>" +
      '<p class="skybot-foot">SKY Bot is an AI assistant and can make mistakes. Please confirm details with our team.</p>' +
    "</div>";

  var launcher = root.querySelector(".skybot-launcher");
  var hint = root.querySelector(".skybot-hint");
  var panel = root.querySelector(".skybot-panel");
  var log = root.querySelector(".skybot-log");
  var chips = root.querySelector(".skybot-chips");
  var form = root.querySelector(".skybot-form");
  var input = root.querySelector(".skybot-input");
  var sendBtn = root.querySelector(".skybot-send");
  var micBtn = root.querySelector(".skybot-mic");

  CHIPS.forEach(function (c) {
    var b = el("button", { type: "button", class: "skybot-chip" + (c.wa ? " is-wa" : "") });
    b.textContent = c.label;
    b.addEventListener("click", function () { send(c.q); });
    chips.appendChild(b);
  });

  function scrollDown() {
    log.scrollTop = log.scrollHeight;
  }

  function addBubble(role, text) {
    var b = el("div", { class: "sb-msg " + (role === "user" ? "sb-user" : "sb-bot") });
    if (role === "user") b.textContent = text;
    else b.innerHTML = markdown(text);
    log.appendChild(b);
    scrollDown();
    return b;
  }
  function addNote(text) {
    var n = el("div", { class: "sb-note" });
    n.textContent = text;
    log.appendChild(n);
    scrollDown();
  }
  function addTyping() {
    var t = el("div", { class: "sb-msg sb-bot sb-typing", "aria-label": "SKY Bot is typing" }, "<span></span><span></span><span></span>");
    log.appendChild(t);
    scrollDown();
    return t;
  }

  function renderAll() {
    log.innerHTML = "";
    addBubble("assistant", WELCOME);
    history.forEach(function (m) { addBubble(m.role, m.text); });
    chips.hidden = history.length > 0;
  }

  function remember(role, text) {
    history.push({ role: role, text: text });
    if (history.length > MAX_HISTORY) history = history.slice(-MAX_HISTORY);
    save("history", history);
  }

  /* ---------- open / close ---------- */
  var lastFocus = null;
  function setOpen(open, focus) {
    root.classList.toggle("is-open", open);
    panel.hidden = !open;
    launcher.setAttribute("aria-expanded", String(open));
    launcher.setAttribute("aria-label", open ? "Close SKY Bot" : "Chat with SKY Bot");
    save("open", open);
    if (!open && listening) stopVoice(true);
    if (open) {
      save("seen", true);
      hint.classList.remove("is-shown");
      loadIndex();
      scrollDown();
      if (focus !== false) {
        lastFocus = document.activeElement;
        setTimeout(function () { input.focus({ preventScroll: true }); }, 60);
      }
    } else if (focus !== false) {
      (lastFocus && lastFocus.focus ? lastFocus : launcher).focus({ preventScroll: true });
    }
  }

  launcher.addEventListener("click", function () { setOpen(panel.hidden); });
  hint.addEventListener("click", function () { setOpen(true); });
  root.querySelector('[data-act="close"]').addEventListener("click", function () { setOpen(false); });
  root.querySelector('[data-act="restart"]').addEventListener("click", function () {
    if (busy) return;
    history = [];
    save("history", history);
    renderAll();
    input.focus({ preventScroll: true });
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !panel.hidden) {
      if (listening) stopVoice(true);
      else setOpen(false);
    }
  });

  /* ---------- composer ---------- */
  function autosize() {
    input.style.height = "auto";
    input.style.height = Math.min(input.scrollHeight, 120) + "px";
    input.style.overflowY = input.scrollHeight > 120 ? "auto" : "hidden";
    sendBtn.disabled = busy || !input.value.trim();
  }
  input.addEventListener("input", autosize);
  input.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      form.requestSubmit ? form.requestSubmit() : send(input.value);
    }
  });
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    send(input.value);
  });

  function setBusy(b) {
    busy = b;
    autosize();
    micBtn.disabled = b;
  }

  /* ---------- voice messages ---------- */
  // Uses the browser's speech recognition (Chrome, Edge, Safari): the visitor
  // speaks, the words appear in the box as they talk, and the message is sent
  // when they stop. Browsers without it (e.g. Firefox) don't show the mic.
  var Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  var rec = null;
  var listening = false;
  var cancelled = false;
  var PLACEHOLDER = input.getAttribute("placeholder");

  function setListening(on) {
    listening = on;
    root.classList.toggle("is-listening", on);
    micBtn.innerHTML = on ? ICON.stop : ICON.mic;
    micBtn.setAttribute("aria-label", on ? "Stop and send voice message" : "Send a voice message");
    micBtn.setAttribute("title", on ? "Stop and send" : "Send a voice message");
    micBtn.setAttribute("aria-pressed", String(on));
    input.setAttribute("placeholder", on ? "Listening… speak now" : PLACEHOLDER);
  }

  function startVoice() {
    if (busy || listening) return;
    var before = input.value.trim();
    var heard = "";
    cancelled = false;
    try {
      rec = new Speech();
    } catch (e) {
      micBtn.hidden = true;
      return;
    }
    rec.lang = navigator.language || document.documentElement.lang || "en-US";
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;
    rec.onresult = function (e) {
      heard = "";
      for (var i = 0; i < e.results.length; i++) heard += e.results[i][0].transcript;
      input.value = (before ? before + " " : "") + heard.trim();
      autosize();
    };
    rec.onerror = function (e) {
      cancelled = true;
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        addNote("Microphone access is blocked. Allow it in your browser settings to send voice messages.");
      } else if (e.error === "no-speech") {
        addNote("I didn't hear anything. Tap the microphone and try again.");
      } else if (e.error === "audio-capture") {
        addNote("No microphone was found on this device.");
      } else if (e.error !== "aborted") {
        addNote("Voice messages aren't working right now. Please type your question instead.");
      }
    };
    rec.onend = function () {
      setListening(false);
      rec = null;
      if (!cancelled && heard.trim()) send(input.value);
      else autosize();
    };
    try {
      rec.start();
      setListening(true);
    } catch (e) {
      rec = null;
    }
  }

  function stopVoice(cancel) {
    if (!rec) return;
    if (cancel) {
      cancelled = true;
      rec.abort();
    } else {
      rec.stop(); // sends what was heard so far
    }
  }

  if (Speech && window.isSecureContext !== false) {
    micBtn.hidden = false;
    micBtn.addEventListener("click", function () {
      listening ? stopVoice(false) : startVoice();
    });
  }

  /* ---------- sending ---------- */
  function aiOff() {
    if (location.protocol === "file:") return true;
    var until = load("aiOffUntil", 0);
    return typeof until === "number" && Date.now() < until;
  }
  function pauseAi(ms) {
    save("aiOffUntil", Date.now() + ms);
  }

  function send(text) {
    text = String(text || "").trim().slice(0, MAX_INPUT);
    if (!text || busy) return;
    input.value = "";
    autosize();
    chips.hidden = true;
    addBubble("user", text);
    remember("user", text);
    setBusy(true);
    var typing = addTyping();

    var done = function () {
      setBusy(false);
      if (typeof window.matchMedia === "function" && !window.matchMedia("(max-width: 560px)").matches) {
        input.focus({ preventScroll: true });
      }
    };

    if (aiOff()) {
      answerLocally(text, typing).then(done);
    } else {
      askClaude(typing, text).then(done);
    }
  }

  function apiMessages() {
    return history.slice(-20).map(function (m) { return { role: m.role, content: m.text }; });
  }

  function askClaude(typing, question) {
    var controller = "AbortController" in window ? new AbortController() : null;
    var timer = controller && setTimeout(function () { controller.abort(); }, 45000);

    return fetch(API, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        messages: apiMessages(),
        page: { path: location.pathname, title: document.title },
      }),
      signal: controller ? controller.signal : undefined,
    })
      .then(function (res) {
        var type = res.headers.get("content-type") || "";
        if (!res.ok || type.indexOf("text/plain") !== 0 || !res.body) {
          if (res.status === 429) return answerLocally(question, typing, "You're sending messages quickly, so here's a quick answer from our site:");
          // 503 not_configured / 404 (no Worker, e.g. a static preview): use the
          // built-in answers for a while before trying the AI again.
          pauseAi(res.status === 404 || res.status === 405 || res.status === 503 ? 30 * 60e3 : 2 * 60e3);
          return answerLocally(question, typing);
        }
        return streamReply(res, typing);
      })
      .catch(function () {
        pauseAi(2 * 60e3);
        return answerLocally(question, typing);
      })
      .then(function () {
        if (timer) clearTimeout(timer);
      });
  }

  function streamReply(res, typing) {
    var reader = res.body.getReader();
    var decoder = new TextDecoder();
    var text = "";
    var bubble = null;
    var frame = 0;

    function paint() {
      frame = 0;
      if (!bubble) {
        typing.remove();
        bubble = addBubble("assistant", "");
      }
      var nearBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 80;
      bubble.innerHTML = markdown(text);
      if (nearBottom) scrollDown();
    }

    function pump() {
      return reader.read().then(function (r) {
        if (r.done) return;
        text += decoder.decode(r.value, { stream: true });
        if (!frame && text.trim()) frame = requestAnimationFrame(paint);
        return pump();
      });
    }

    return pump()
      .catch(function () {
        text += (text ? "\n\n" : "") + "Sorry, the connection dropped. Please try again, or [chat with our team on WhatsApp](" + WA + ").";
      })
      .then(function () {
        text += decoder.decode();
        if (frame) cancelAnimationFrame(frame);
        if (!text.trim()) text = "Sorry, I couldn't answer that just now. Please try again, or [chat with our team on WhatsApp](" + WA + ").";
        paint();
        remember("assistant", text.trim());
      });
  }

  /* ---------- built-in answers (no AI) ---------- */
  var index = null;
  var indexPromise = null;
  function loadIndex() {
    if (!indexPromise) {
      indexPromise = fetch(INDEX_URL)
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) { index = d && Array.isArray(d.pages) ? d : null; return index; })
        .catch(function () { return null; });
    }
    return indexPromise;
  }

  var STOP = " a an and are as at be can do does for from get have how i in is it me my of on or our please the to we what when where which who why with you your about tell want need know help like would should could much any some there this that will ";
  var GENERIC = " about home company services service offer discount process steps legal terms licence tax finance funding capital credit team office location reach call email phone contact privacy cookies ";
  function norm(s) {
    return (" " + String(s).toLowerCase()
      .replace(/licen[sc]e/g, "licence")
      .replace(/free[\s-]?zones?/g, "free zone")
      .replace(/[^a-z0-9%\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim() + " ");
  }
  function words(s) {
    return norm(s).trim().split(" ").filter(function (w) { return w.length > 2 && STOP.indexOf(" " + w + " ") < 0; })
      .map(function (w) { return w.length > 4 ? w.replace(/s$/, "") : w; });
  }

  var CONTACT_RE = /\b(talk|speak|chat) (to|with) (a |someone|somebody|person|human|agent|team|you)|\b(human|real person|representative|agent|call me|call you|phone number|contact|whatsapp|email|e mail|address|where are you|your office|located)\b/;
  var PRICE_RE = /\b(price|prices|pricing|cost|costs|fee|fees|how much|charges?|budget|cheap|cheapest|affordable|quote|quotation|package|packages|aed|dirhams?)\b/;
  var GREET_RE = /^\s*(hi|hello|hey|hiya|salam|salaam|assalam\w*|marhaba|good (morning|afternoon|evening))\b/;
  var ABOUT_RE = /\b(about (you|yourselves|your (company|firm|team|business))|about sky|who are you|what (do|does) (you|sky) do|what services)\b/;
  var THANKS_RE = /\b(thanks|thank you|thx|shukran|cheers)\b/;

  function scorePages(q) {
    if (!index) return [];
    var nq = norm(q);
    var qw = words(q);
    var wantsFz = / free zone | fz /.test(nq);
    var wantsMainland = / mainland | ded | llc /.test(nq);
    var emirates = {};
    index.pages.forEach(function (p) { if (p.emirate) emirates[p.emirate] = nq.indexOf(norm(p.emirate)) >= 0; });
    var namedEmirate = Object.keys(emirates).some(function (e) { return emirates[e]; });
    var scored = index.pages.map(function (p) {
      var score = 0;
      (p.keywords || []).forEach(function (k) {
        var nk = norm(k);
        if (!nk.trim() || nq.indexOf(nk) < 0) return;
        var n = nk.trim().split(" ").length;
        // A lone everyday word ("about", "home", "tax") is only a weak hint.
        score += n === 1 && GENERIC.indexOf(" " + nk.trim() + " ") >= 0 ? 1 : 2 + n;
      });
      var tw = words(p.title);
      qw.forEach(function (w) { if (tw.indexOf(w) >= 0) score += 1; });
      if (p.emirate && emirates[p.emirate]) score += 1.5;
      else if (p.emirate && namedEmirate) score -= 2; // they asked about a different emirate
      if (wantsFz && p.category === "free-zone") score += 1;
      if (wantsMainland && p.category === "mainland") score += 1.5;
      return { p: p, score: score };
    });
    scored.sort(function (a, b) { return b.score - a.score; });
    var seen = {};
    var top = scored.filter(function (s) {
      if (s.score < 3 || seen[s.p.url]) return false;
      seen[s.p.url] = true;
      return true;
    });
    if (!top.length) return [];
    var best = top[0].score;
    return top.filter(function (s) { return s.score >= best * 0.5; }).slice(0, 3).map(function (s) { return s.p; });
  }

  function contactText() {
    return (
      "You can reach the SKY team directly:\n" +
      "- [Chat on WhatsApp](" + WA + ")\n" +
      "- Call [" + PHONE + "](tel:" + PHONE.replace(/\s/g, "") + ")\n" +
      "- Email [" + EMAIL + "](mailto:" + EMAIL + ")\n\n" +
      "Our office is in the Ajman Free Zone C1 Building. See the [Contact page](/contact.html) for details."
    );
  }

  function localReply(q) {
    var nq = norm(q);
    var shortMsg = nq.trim().split(" ").length <= 4;
    if (GREET_RE.test(nq) && shortMsg) {
      return "Hello! How can I help? I can point you to free zone and mainland company setup, visas, bank accounts, VAT and corporate tax, and business financing.";
    }
    if (THANKS_RE.test(nq) && shortMsg) {
      return "You're welcome! Is there anything else I can help you with?";
    }
    if (ABOUT_RE.test(nq)) {
      return (
        "SKY Corporate Services is a UAE business setup consultancy based in Ajman Free Zone. We help you with:\n" +
        "- Free zone and mainland company formation\n" +
        "- Visas and PRO services\n" +
        "- Business and personal bank accounts\n" +
        "- VAT and corporate tax registration\n" +
        "- Business financing through SKY Financial Solutions\n\n" +
        "Read more [about us](/about.html) or see [company setup options](/services/company-setup.html)."
      );
    }
    var pages = scorePages(q);
    var onlyContact = !pages.length || pages[0].id === "contact";
    if (CONTACT_RE.test(nq) && onlyContact) return contactText();

    var out = [];
    if (PRICE_RE.test(nq)) {
      out.push(
        "Costs depend on the licence type, your business activity, the office option and how many visas you need, so our team prepares a free, no-obligation quote for you. [Get a quote on WhatsApp](" + WA + ")."
      );
    }
    if (pages.length === 1) {
      var p = pages[0];
      out.push((p.summary || p.title) + "\n\n[" + p.title + "](" + p.url + ")");
    } else if (pages.length > 1) {
      out.push(
        "Here's what I found on our site:\n" +
          pages.map(function (p) {
            return "- [" + p.title + "](" + p.url + ")" + (p.summary ? ": " + p.summary : "");
          }).join("\n")
      );
    }
    if (!out.length) {
      return (
        "I couldn't find that on our site. I can help with free zone and mainland company setup, visas, bank accounts, VAT and corporate tax, and business financing. " +
        "For anything else, [chat with our team on WhatsApp](" + WA + ") or call " + PHONE + "."
      );
    }
    if (!PRICE_RE.test(nq)) out.push("Want advice for your exact situation? [Chat with our team on WhatsApp](" + WA + ").");
    return out.join("\n\n");
  }

  function answerLocally(q, typing, lead) {
    var started = Date.now();
    return loadIndex().then(function () {
      var reply = localReply(q);
      if (lead) reply = lead + "\n\n" + reply;
      var wait = Math.max(0, 450 - (Date.now() - started));
      return new Promise(function (resolve) {
        setTimeout(function () {
          typing.remove();
          addBubble("assistant", reply);
          remember("assistant", reply);
          resolve();
        }, wait);
      });
    });
  }

  /* ---------- placement above the WhatsApp button ---------- */
  function findWhatsApp() {
    var links = document.querySelectorAll('a[href*="wa.me"], a[href*="whatsapp.com"]');
    for (var i = 0; i < links.length; i++) {
      if (getComputedStyle(links[i]).position === "fixed") return links[i];
    }
    return null;
  }
  function place() {
    var wa = findWhatsApp();
    if (!wa) return; // CSS defaults (bottom-right) apply
    var r = wa.getBoundingClientRect();
    if (!r.width) return;
    var size = Math.round(Math.max(52, Math.min(64, r.width)));
    root.style.setProperty("--sb-size", size + "px");
    // clientWidth/Height exclude scrollbars, matching how right/bottom are measured.
    var vw = document.documentElement.clientWidth || window.innerWidth;
    var vh = document.documentElement.clientHeight || window.innerHeight;
    var right = vw - r.right + (r.width - size) / 2;
    var bottom = vh - r.bottom + r.height + 14;
    root.style.setProperty("--sb-right", Math.max(8, Math.round(right)) + "px");
    root.style.setProperty("--sb-bottom", Math.max(8, Math.round(bottom)) + "px");
  }

  /* ---------- start ---------- */
  function start() {
    document.body.appendChild(root);
    renderAll();
    place();
    window.addEventListener("resize", place);
    window.addEventListener("load", place);
    // Any link to "#sky-bot" opens the chat (e.g. <a href="#sky-bot">Ask SKY Bot</a>).
    window.addEventListener("hashchange", function () {
      if (location.hash === "#sky-bot") setOpen(true);
    });
    if (load("open", false) || location.hash === "#sky-bot") setOpen(true, false);
    else if (!load("seen", false)) {
      setTimeout(function () { if (panel.hidden) hint.classList.add("is-shown"); }, 2500);
      setTimeout(function () { hint.classList.remove("is-shown"); }, 14000);
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
