"""
Build SKY Bot's knowledge base from the website's own pages.

    py tools/build-sky-bot-kb.py        (run from the website folder)

Writes two files:
  worker/kb.json          full page knowledge the AI reads server-side
                          (not served to browsers: worker/ is in .assetsignore)
  js/sky-bot-index.json   light page index the chat widget uses in the browser
                          for suggestions, navigation and offline answers

Re-run it after changing page content so SKY Bot stays in step with the site.
Standard library only.
"""

import io
import json
import os
import re
from collections import Counter
from html.parser import HTMLParser

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# ---------------------------------------------------------------------------
# Pages SKY Bot knows about. Everything except category/emirate/keywords is
# read from the page itself. Keywords are extra search terms people type.
# ---------------------------------------------------------------------------
PAGES = [
    # main site
    ("index.html", "company", None, ["home", "sky corporate services", "who are you", "company"]),
    ("about.html", "about", None, ["about", "company profile", "who are you"]),
    ("contact.html", "contact", None, ["contact", "phone", "call", "email", "address", "office", "location", "reach", "whatsapp"]),
    ("privacy-policy.html", "legal", None, ["privacy", "personal data", "data protection", "cookies"]),
    ("terms.html", "legal", None, ["terms", "conditions", "terms and conditions", "legal"]),
    # company start-up hub
    ("services/company-startup.html", "hub", None, ["company startup", "start a business", "business setup", "home", "services", "offer", "discount"]),
    ("services/about.html", "about", None, ["about", "team", "managing director", "md", "vision", "mission", "why choose", "reviews", "faq"]),
    ("services/company-setup.html", "hub", None, ["company setup", "company formation", "free zone or mainland", "license", "licence", "jurisdiction"]),
    ("services/freezones.html", "hub", None, ["free zones", "freezones", "all free zones", "compare free zones", "which free zone", "cheapest free zone"]),
    # free zones
    ("services/fz-meydan.html", "free-zone", "Dubai", ["meydan", "meydan free zone"]),
    ("services/fz-difc.html", "free-zone", "Dubai", ["difc", "dubai international financial centre", "financial centre"]),
    ("services/fz-ifza.html", "free-zone", "Dubai", ["ifza", "international free zone authority"]),
    ("services/fz-dafza.html", "free-zone", "Dubai", ["dafza", "dubai airport free zone", "airport free zone"]),
    ("services/fz-dmcc.html", "free-zone", "Dubai", ["dmcc", "dubai multi commodities centre", "commodities", "jlt"]),
    ("services/fz-dubaisouth.html", "free-zone", "Dubai", ["dubai south", "dwc", "expo"]),
    ("services/fz-shams.html", "free-zone", "Sharjah", ["shams", "sharjah media city", "media city"]),
    ("services/fz-spc.html", "free-zone", "Sharjah", ["spc", "sharjah publishing city", "publishing"]),
    ("services/fz-saif.html", "free-zone", "Sharjah", ["saif", "saif zone", "sharjah airport free zone", "sharjah airport international free zone"]),
    ("services/fz-hamriyah.html", "free-zone", "Sharjah", ["hamriyah", "hfz", "hamriyah free zone"]),
    ("services/fz-srtip.html", "free-zone", "Sharjah", ["srtip", "strip", "sharjah research technology and innovation park", "research park", "innovation park"]),
    ("services/fz-ajman.html", "free-zone", "Ajman", ["ajman free zone", "afz", "afza"]),
    ("services/fz-ajman-nuventure.html", "free-zone", "Ajman", ["nuventure", "ancfz", "ajman nuventure", "nuventure centre"]),
    ("services/fz-rakez.html", "free-zone", "Ras Al Khaimah", ["rakez", "rak", "ras al khaimah", "ras al khaimah economic zone"]),
    # mainland
    ("services/ml-dubai.html", "mainland", "Dubai", ["dubai mainland", "mainland", "ded", "dubai llc", "dubai economy"]),
    ("services/ml-sharjah.html", "mainland", "Sharjah", ["sharjah mainland", "mainland", "sharjah llc", "sedd"]),
    ("services/ml-ajman.html", "mainland", "Ajman", ["ajman mainland", "mainland", "ajman llc", "ajman ded"]),
    # services
    ("services/acc-vat.html", "service", None, ["vat", "vat registration", "value added tax", "trn", "fta", "tax registration number"]),
    ("services/acc-tax.html", "service", None, ["corporate tax", "ct registration", "tax", "9%", "corporate tax registration"]),
    ("services/svc-visa.html", "service", None, ["visa", "pro", "pro services", "residence visa", "emirates id", "family visa", "employment visa", "investor visa", "golden visa"]),
    ("services/svc-web.html", "service", None, ["website", "web design", "app", "apps", "domain", "business email", "it services"]),
    ("services/bank-corporate.html", "banking", None, ["corporate bank account", "business bank account", "company bank account", "bank account"]),
    ("services/bank-personal.html", "banking", None, ["personal bank account", "personal account", "individual bank account"]),
    ("services/bank-nonresident.html", "banking", None, ["non resident", "non-resident", "non resident bank account", "offshore account"]),
    # SKY Financial Solutions
    ("services/banking-services.html", "financial", None, ["financial solutions", "sky financial", "finance", "funding", "capital", "credit", "corporate banking"]),
    ("services/fin-about.html", "financial", None, ["sky financial solutions", "about financial solutions"]),
    ("services/fin-assessment.html", "financial", None, ["capital assessment", "funding assessment", "eligibility"]),
    ("services/fin-process.html", "financial", None, ["capital raising", "execution plan", "funding process"]),
    ("services/fin-bank-accounts.html", "financial", None, ["sme bank account", "sme account"]),
    ("services/fin-bank-lending.html", "financial", None, ["business loan", "sme loan", "bank loan", "bank lending"]),
    ("services/fin-nbfi-lending.html", "financial", None, ["nbfi", "non bank lending", "finance company"]),
    ("services/fin-private-credit.html", "financial", None, ["private credit", "private funding", "private lending", "investor funding"]),
    ("services/fin-working-capital.html", "financial", None, ["working capital", "cash flow", "overdraft", "trade finance"]),
    ("services/fin-bill-discounting.html", "financial", None, ["bill discounting", "invoice discounting", "invoice finance", "receivables"]),
    ("services/fin-bridge-finance.html", "financial", None, ["bridge finance", "bridging loan", "short term funding", "short-term funding"]),
]

TITLE_SUFFIX = re.compile(r"\s*[|—–-]\s*SKY (Corporate Services|Financial Solutions)\s*$")
VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"}
SKIP_TAGS = {"script", "style", "svg", "noscript", "template", "header", "footer", "nav", "form", "button", "select"}
# Decorative numbers on step and "why choose" cards ("1", "2"...).
SKIP_CLASSES = {"numbig", "n"}
# Copy that is still a template placeholder must never reach the bot.
PLACEHOLDER = re.compile(r"\[\s*placeholder|lorem ipsum", re.I)


# ---------------------------------------------------------------------------
# A tiny DOM, enough to walk the site's own markup.
# ---------------------------------------------------------------------------
class Node:
    __slots__ = ("tag", "attrs", "children", "parent")

    def __init__(self, tag, attrs, parent):
        self.tag, self.attrs, self.children, self.parent = tag, dict(attrs), [], parent

    def cls(self):
        return self.attrs.get("class") or ""

    def has(self, name):
        return name in self.cls().split()


class Builder(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.root = Node("#root", [], None)
        self.cur = self.root

    def handle_starttag(self, tag, attrs):
        node = Node(tag, attrs, self.cur)
        self.cur.children.append(node)
        if tag not in VOID:
            self.cur = node

    def handle_startendtag(self, tag, attrs):
        self.cur.children.append(Node(tag, attrs, self.cur))

    def handle_endtag(self, tag):
        n = self.cur
        while n is not self.root and n.tag != tag:
            n = n.parent
        if n is not self.root:
            self.cur = n.parent

    def handle_data(self, data):
        self.cur.children.append(data)


def parse(path):
    b = Builder()
    b.feed(io.open(path, encoding="utf-8").read())
    return b.root


def walk(node):
    for c in node.children:
        if isinstance(c, Node):
            yield c
            yield from walk(c)


def text(node):
    if isinstance(node, str):
        return node
    if node.tag in SKIP_TAGS or SKIP_CLASSES.intersection(node.cls().split()):
        return ""
    out = []
    for c in node.children:
        if isinstance(c, Node) and c.tag == "br":
            out.append(" ")
        else:
            out.append(text(c))
    return re.sub(r"\s+", " ", "".join(out)).strip()


def first(node, pred):
    for n in walk(node):
        if pred(n):
            return n
    return None


def inside(node, pred):
    p = node.parent
    while p is not None:
        if isinstance(p, Node) and pred(p):
            return True
        p = p.parent
    return False


# ---------------------------------------------------------------------------
# Extraction
# ---------------------------------------------------------------------------
ITEM_CLASSES = ("card", "numitem", "step", "plan", "review", "md-letter", "ob-item", "fz-tile")


def item_text(node):
    """'Heading — rest of the text' for a card-like block."""
    head = first(node, lambda n: n.tag in ("h3", "h4") or n.has("fz-tile__name"))
    whole = text(node)
    if head is None:
        return whole
    h = text(head)
    rest = whole[len(h):].strip() if whole.startswith(h) else whole.replace(h, "", 1).strip()
    rest = re.sub(r"^[\d\s.]+(?=[A-Za-z])", "", rest) if node.has("numitem") else rest
    return f"{h} — {rest}" if rest else h


def collect_facts(section):
    facts = []

    def visit(node):
        for c in node.children:
            if not isinstance(c, Node) or c.tag in SKIP_TAGS:
                continue
            if c.tag == "details":
                q = first(c, lambda n: n.tag == "summary")
                qt = text(q) if q else ""
                at = text(c)[len(qt):].strip()
                if qt:
                    facts.append(f"Q: {qt} A: {at}")
                continue
            if c.tag == "tr":
                cells = [text(x) for x in c.children if isinstance(x, Node) and x.tag in ("th", "td")]
                cells = [x for x in cells if x]
                if cells:
                    facts.append(": ".join(cells))
                continue
            if c.tag == "li":
                b = first(c, lambda n: n.tag in ("b", "strong"))
                if b is not None and text(b) and text(c) != text(b):
                    facts.append(f"{text(b)} — {text(c)[len(text(b)):].strip()}")
                else:
                    facts.append(text(c))
                continue
            if c.tag in ("div", "a", "article") and any(c.has(k) for k in ITEM_CLASSES):
                facts.append(item_text(c))
                continue
            if c.tag == "p" and not c.has("kicker"):
                facts.append(text(c))
                continue
            if c.tag in ("h1", "h2", "h3") or c.has("kicker") or c.has("crumb") or c.has("eyebrow"):
                continue
            visit(c)

    visit(section)
    cleaned = (re.sub(r"\s+", " ", x).strip(" —") for x in facts)
    return [f for f in cleaned if len(f) > 2 and not PLACEHOLDER.search(f)]


def neutral_heading(heading):
    """Headings for the shared entry, without one zone's name in them."""
    h = heading or "General"
    for pattern, label in (
        (r"^Why Choose", "Typical free zone benefits"),
        (r"Documents Required", "Documents required"),
        (r"^Key Features", "Typical free zone features"),
        (r"Simple Steps", "Getting started in 3 simple steps"),
        (r"Steps to Set ?up", "Setup process"),
    ):
        if re.search(pattern, h, re.I):
            return label
    return h


def is_hero(n):
    return n.tag == "section" and re.search(r"\bhero", n.cls() or "") is not None


def page_data(rel, category, emirate, keywords):
    root = parse(os.path.join(ROOT, rel))
    title_node = first(root, lambda n: n.tag == "title")
    title = TITLE_SUFFIX.sub("", text(title_node)) if title_node else rel
    desc_node = first(root, lambda n: n.tag == "meta" and n.attrs.get("name") == "description")
    description = (desc_node.attrs.get("content") or "").strip() if desc_node else ""

    h1 = first(root, lambda n: n.tag == "h1")
    hero = first(root, is_hero)
    sub = first(hero, lambda n: n.tag == "p" and (n.has("sub") or n.has("lead"))) if hero else None

    sections = []
    for sec in walk(root):
        if sec.tag != "section" or is_hero(sec) or sec.has("contact") or sec.has("fz-pagehead"):
            continue
        if inside(sec, lambda p: p.tag == "section" or p.has("sky-modal")):
            continue
        h2 = first(sec, lambda n: n.tag == "h2")
        facts = collect_facts(sec)
        if facts:
            sections.append({"heading": text(h2) if h2 else "", "facts": facts})

    # The main-site pages (about, contact) lay content out in .card-panel
    # blocks inside <main> rather than in <section>s.
    if not sections:
        main = first(root, lambda n: n.tag == "main")
        panels = [n for n in walk(main) if n.has("card-panel")] if main else []
        for panel in panels or ([main] if main else []):
            h2 = first(panel, lambda n: n.tag == "h2")
            facts = collect_facts(panel)
            if facts:
                sections.append({"heading": text(h2) if h2 else "", "facts": facts})

    url = "/" if rel == "index.html" else "/" + rel.replace("\\", "/")
    if rel == "index.html":
        pid = "home"
    elif rel == "services/about.html":
        pid = "startup-about"          # the main site has its own about.html
    else:
        pid = os.path.splitext(os.path.basename(rel))[0]
    return {
        "id": pid,
        "url": url,
        "title": title,
        "category": category,
        "emirate": emirate,
        "keywords": keywords,
        "summary": description or (text(sub) if sub else ""),
        "headline": text(h1) if h1 else "",
        "intro": text(sub) if sub else "",
        "sections": sections,
    }


def company_contact():
    """Phone, email, website and office address, read from the site footer."""
    root = parse(os.path.join(ROOT, "services", "company-startup.html"))
    contact = first(root, lambda n: n.tag == "section" and n.has("contact"))
    phones, email, website, office = [], "", "", []
    for a in walk(contact):
        href = a.attrs.get("href") or ""
        if a.tag == "a" and href.startswith("tel:"):
            num = text(a)
            if num and num not in phones:
                phones.append(num)
        elif a.tag == "a" and href.startswith("mailto:") and not email:
            email = href[len("mailto:"):]
        elif a.tag == "a" and "sky-corporateservices.com" in href and not href.startswith("mailto:") and not website:
            website = text(a) or href
    blob = text(contact)
    m = re.search(r"Office:\s*(.+?)(?:United Arab Emirates)", blob)
    if m:
        office = m.group(1).strip() + " United Arab Emirates"
    return {
        "name": "SKY Corporate Services",
        "tagline": "Elevating Corporate Success",
        "phones": phones,
        "whatsapp": "https://wa.me/971558353283",
        "email": email,
        "website": website,
        "office": office,
    }


def main():
    pages = [page_data(*p) for p in PAGES]

    # Drop boilerplate repeated across many pages ("Other services we can
    # handle", "What you can expect"...) so each page keeps what is its own.
    # Short facts ("100% foreign ownership") stay on every page they belong
    # to; only longer repeated passages move to the shared entry.
    counts = Counter(f for p in pages for s in p["sections"] for f in set(s["facts"]))
    shared = {f for f, n in counts.items() if n >= 4 and len(f) >= 50}
    common = {}                          # heading -> facts, kept once below
    for p in pages:
        kept = []
        for s in p["sections"]:
            facts = [f for f in s["facts"] if f not in shared]
            for f in s["facts"]:
                if f in shared and not any(f in v for v in common.values()):
                    common.setdefault(neutral_heading(s["heading"]), []).append(f)
            if facts:
                kept.append({"heading": s["heading"], "facts": facts})
        p["sections"] = kept

    # The shared material is still true for every page: keep one copy.
    pages.append({
        "id": "how-sky-works",
        "url": "/services/company-startup.html",
        "title": "How SKY Corporate Services works (applies to every service)",
        "category": "company",
        "emirate": None,
        "keywords": ["how it works", "process", "steps", "what to expect", "why sky"],
        "summary": "SKY Corporate Services' standard process, what clients can expect, and the services every client can add.",
        "headline": "",
        "intro": "",
        "sections": [{"heading": h, "facts": f} for h, f in common.items() if h != "Quick Links"],
    })

    # Cap each page so no single page dominates the prompt.
    budget = 2400
    for p in pages:
        used, out = 0, []
        for s in p["sections"]:
            facts = []
            for f in s["facts"]:
                if used + len(f) > budget:
                    break
                facts.append(f)
                used += len(f)
            if facts:
                out.append({"heading": s["heading"], "facts": facts})
            if used >= budget:
                break
        p["sections"] = out

    company = company_contact()
    kb = {"company": company, "pages": pages}
    index = {
        "company": company,
        "pages": [
            {k: p[k] for k in ("id", "url", "title", "category", "emirate", "keywords", "summary")}
            for p in pages
        ],
    }

    os.makedirs(os.path.join(ROOT, "worker"), exist_ok=True)
    with io.open(os.path.join(ROOT, "worker", "kb.json"), "w", encoding="utf-8", newline="\n") as f:
        json.dump(kb, f, ensure_ascii=False, indent=1)
        f.write("\n")
    with io.open(os.path.join(ROOT, "js", "sky-bot-index.json"), "w", encoding="utf-8", newline="\n") as f:
        json.dump(index, f, ensure_ascii=False, separators=(",", ":"))
        f.write("\n")

    chars = sum(len(json.dumps(p, ensure_ascii=False)) for p in pages)
    print(f"pages: {len(pages)}   knowledge: ~{chars // 4:,} tokens")
    print(f"contact: {company['phones']} | {company['email']} | {company['website']}")
    print(f"office : {company['office']}")


if __name__ == "__main__":
    main()
