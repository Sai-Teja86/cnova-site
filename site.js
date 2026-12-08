// Phone menu toggle, light/dark switch with its circle reveal, the sliding menu highlight, How it works, workflow journeys, product-name marks, the knowledge base (search, one article at a time, previous/next), the contents row and back-to-top, and the trial request form (opens the visitor's mail app; nothing is sent from this site). Motion is in motion.js.
const header = document.querySelector(".top");
const btn = document.querySelector(".menu-btn");
btn?.addEventListener("click", () => {
  const open = header.classList.toggle("open");
  btn.setAttribute("aria-expanded", String(open));
});

const form = document.getElementById("trial");
form?.addEventListener("submit", (e) => {
  e.preventDefault();
  const f = new FormData(form);
  const lines = [
    `Name: ${f.get("name")}`,
    `Company: ${f.get("company")}`,
    `Work email: ${f.get("email")}`,
    `Servers and devices in scope: ${f.get("size")}`,
    `Preferred deployment: ${f.get("deploy")}`,
    "",
    String(f.get("message") || ""),
  ];
  const to = form.dataset.to;
  location.href = `mailto:${to}?subject=${encodeURIComponent("Vaultgate enquiry: " + f.get("company"))}&body=${encodeURIComponent(lines.join("\n"))}`;
});

// Knowledge base: one article at a time. The side menu marks the article being read, a search bar stays under the header, search shows
// matching articles as a list, and previous / next buttons sit below each article. Addresses are page.html#article-id.
const q = document.getElementById("kb-q");
if (q) {
  const body = document.querySelector(".kb-body"), kbBox = document.querySelector(".kb");
  const articles = [...body.querySelectorAll("article")];
  const catOf = new Map();
  let cat = "";
  for (const el of body.children) { if (el.classList.contains("kb-cat")) cat = el.textContent.trim(); else if (el.tagName === "ARTICLE") catOf.set(el, cat); }
  const titleOf = (a) => a.querySelector("h3")?.textContent.trim() || a.id;
  const links = new Map([...document.querySelectorAll(".kb-nav a")].map((a) => [a.getAttribute("href").slice(1), a]));
  const nav = document.querySelector(".kb-nav");
  // the search is a small floating island at the top right of the article column and stays in view while you read
  const search = q.closest(".kb-search");
  const tools = document.createElement("div");
  tools.className = "kb-tools";
  const topics = document.createElement("button");
  topics.type = "button";
  topics.className = "kb-topics";
  topics.setAttribute("aria-expanded", "false");
  topics.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h10"/></svg><span>Topics</span>';
  const lens = document.createElement("button");
  lens.type = "button";
  lens.className = "kb-lens";
  lens.setAttribute("aria-label", "Search the knowledge base");
  lens.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>';
  search.prepend(lens);
  tools.append(topics, search);
  body.prepend(tools);
  // scrolled away from the top, the search shrinks to a circle; it opens again on a click or when you are back at the top
  const fit = () => {
    const away = scrollY > kbBox.getBoundingClientRect().top + scrollY - (parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--top-h")) || 84) + 60;
    search.classList.toggle("collapsed", away && !search.classList.contains("held") && !q.value.trim());
  };
  lens.addEventListener("click", () => { search.classList.add("held"); search.classList.remove("collapsed"); q.focus(); });
  q.addEventListener("blur", () => { search.classList.remove("held"); fit(); });
  let fitQueued = 0;
  addEventListener("scroll", () => { if (!fitQueued) fitQueued = requestAnimationFrame(() => { fitQueued = 0; fit(); }); }, { passive: true });
  // on a phone the topic list is a drop-down from the Topics button
  topics.addEventListener("click", () => { const o = nav.classList.toggle("open"); topics.setAttribute("aria-expanded", String(o)); });
  nav.addEventListener("click", (e) => { if (e.target.closest("a")) { nav.classList.remove("open"); topics.setAttribute("aria-expanded", "false"); } });
  document.addEventListener("click", (e) => { if (nav.classList.contains("open") && !e.target.closest(".kb-nav, .kb-topics")) { nav.classList.remove("open"); topics.setAttribute("aria-expanded", "false"); } });
  const results = document.createElement("div");
  results.className = "kb-results";
  results.hidden = true;
  tools.insertAdjacentElement("afterend", results);
  const none = document.querySelector(".kb-none");
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let current = null;

  const crumb = (a) => `<p class="kb-crumb"><span>${catOf.get(a)}</span></p>`;
  const pager = (a) => {
    const i = articles.indexOf(a), p = articles[i - 1], n = articles[i + 1];
    const btn = (t, dir) => t ? `<a class="kb-step ${dir}" href="#${t.id}"><span class="kb-dir">${dir === "prev" ? "Previous" : "Next"}</span><b>${titleOf(t)}</b><small>${catOf.get(t)}</small></a>` : "<span></span>";
    return `<nav class="kb-pager" aria-label="Previous and next article">${btn(p, "prev")}${btn(n, "next")}</nav>`;
  };
  const open = (id, instant) => {
    const a = articles.find((x) => x.id === id) || articles[0];
    current = a;
    articles.forEach((x) => { x.hidden = x !== a; });
    body.querySelectorAll(".kb-cat").forEach((c) => { c.hidden = true; });
    body.querySelectorAll(".kb-crumb, .kb-pager").forEach((e) => e.remove());
    a.insertAdjacentHTML("afterbegin", crumb(a));
    a.insertAdjacentHTML("beforeend", pager(a));
    a.classList.remove("in"); void a.offsetWidth; if (!still) a.classList.add("in");
    links.forEach((l, k) => { l.classList.toggle("on", k === a.id); if (k === a.id) l.setAttribute("aria-current", "page"); else l.removeAttribute("aria-current"); });
    const on = links.get(a.id);
    if (on && nav) { const r = on.getBoundingClientRect(), n = nav.getBoundingClientRect(); if (r.top < n.top + 40 || r.bottom > n.bottom - 40) nav.scrollTo({ top: on.offsetTop - nav.clientHeight / 2, behavior: still || instant ? "auto" : "smooth" }); }
    document.title = `${titleOf(a)} · Knowledge Base · Vaultgate`;
  };
  const route = (instant) => {
    const id = decodeURIComponent(location.hash.slice(1));
    q.value = ""; showResults("");
    open(id, instant);
    fit();
    const top = kbBox.getBoundingClientRect().top + scrollY - (parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--top-h")) || 84) - 14;
    if (!instant && scrollY > top) scrollTo({ top, behavior: still ? "auto" : "smooth" });
  };
  const showResults = (text) => {
    const words = text.toLowerCase().split(/\s+/).filter(Boolean);
    articles.forEach((a) => { a.dataset.hit = words.length && words.every((w) => a.textContent.toLowerCase().includes(w)) ? "1" : ""; });
    if (!words.length) { results.hidden = true; if (none) none.hidden = true; links.forEach((l) => l.removeAttribute("hidden")); if (current) current.hidden = false; return; }
    const hits = articles.filter((a) => a.dataset.hit === "1");
    articles.forEach((a) => { a.hidden = true; });
    links.forEach((l, k) => l.toggleAttribute("hidden", !hits.some((a) => a.id === k)));
    const snip = (a) => {
      const t = a.textContent.replace(/\s+/g, " "), i = t.toLowerCase().indexOf(words[0]);
      return (i > 90 ? "…" : "") + t.slice(Math.max(0, i - 90), i + 130) + "…";
    };
    results.innerHTML = hits.length ? `<p class="kb-count">${hits.length} article${hits.length === 1 ? "" : "s"} match</p>` + hits.map((a) =>
      `<a class="kb-hit" href="#${a.id}"><span>${catOf.get(a)}</span><b>${titleOf(a)}</b><small>${snip(a).replace(/[<>&]/g, "")}</small></a>`).join("") : `<p class="kb-none">Nothing matches. Try fewer or different words.</p>`;
    results.hidden = false;
  };
  q.addEventListener("input", () => showResults(q.value));
  addEventListener("hashchange", () => route(false));
  route(true);
}

// Light/dark switch: follows the system until the visitor picks one; the pick is remembered on this browser.
// The new theme grows as a circle from the switch (browsers without view transitions, and reduced motion, change at once).
document.querySelector(".theme-btn")?.addEventListener("click", (e) => {
  const btn = e.currentTarget, root = document.documentElement;
  const dark = root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  const next = dark ? "light" : "dark";
  const system = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  try { next === system ? localStorage.removeItem("vg-theme") : localStorage.setItem("vg-theme", next); } catch (err) { /* storage off: this page only */ }
  const apply = () => { if (next === system) delete root.dataset.theme; else root.dataset.theme = next; };
  const failsafe = setTimeout(apply, 700);  // a browser that never draws the transition still switches
  if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) { clearTimeout(failsafe); return apply(); }
  const r = btn.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const t = document.startViewTransition(() => { clearTimeout(failsafe); apply(); });
  t.ready.then(() => root.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
    { duration: 650, easing: "cubic-bezier(.4, 0, .2, 1)", pseudoElement: "::view-transition-new(root)" })).catch(() => {});
});

// Menu: a rounded highlight slides to the link under the pointer and back to the current page.
const navLinks = document.querySelector(".links");
if (navLinks && !matchMedia("(max-width: 1180px)").matches) {
  const pill = document.createElement("span");
  pill.className = "nav-pill";
  navLinks.appendChild(pill);
  const cur = () => navLinks.querySelector('a[aria-current="page"]');
  const to = (a, instant) => {
    if (!a) { pill.style.opacity = 0; return; }
    if (!instant && pill.style.opacity !== "1") instant = true;  // it appears in place, then slides between links
    if (instant) pill.style.transition = "none";
    pill.style.opacity = 1;
    pill.style.transform = `translate(${a.offsetLeft}px, ${a.offsetTop}px)`;
    pill.style.width = `${a.offsetWidth}px`; pill.style.height = `${a.offsetHeight}px`;
    if (instant) requestAnimationFrame(() => { pill.style.transition = ""; });
  };
  const home = () => to(null);
  navLinks.querySelectorAll("a").forEach((a) => { a.addEventListener("mouseenter", () => to(a)); a.addEventListener("focus", () => to(a)); });
  navLinks.addEventListener("mouseleave", home);
  navLinks.addEventListener("focusout", home);
  to(null, true);
}

// How it works: a self-playing film, not a control. Six scenes loop while it is on screen: a bubble glides between the parts, the part
// that is working lights up, a caption names the step with its key word marked, and a log types out what Vaultgate does.
// Reduced motion (and no script) shows the six steps as a plain list instead.
const HIW_STEPS = [
  { from: "user", to: "gateway", cap: "The user <mark class=\"pn\">signs in</mark> to Vaultgate. Never to the target.",
    log: ["auth    alice  single sign-on + MFA  ok"] },
  { from: "gateway", to: "policy", cap: "Policy decides <mark class=\"pn\">who, what and when</mark>.",
    log: ["policy  prod-db-01  allowed 09:00-18:00", "approval not required for this grant"] },
  { from: "policy", to: "vault", cap: "The password is <mark class=\"pn\">unsealed</mark>, never shown.",
    log: ["vault   svc_app v7  unsealed for this session"] },
  { from: "gateway", to: "target", cap: "The gateway <mark class=\"pn\">signs in for them</mark>.",
    log: ["gateway ssh svc_app@prod-db-01  connected"] },
  { from: "target", to: "recorder", cap: "Every key and screen is <mark class=\"pn\">recorded</mark>.",
    log: ["record  video + keystrokes + commands", "guard   'rm -rf /'  blocked"] },
  { from: "recorder", to: "vault", cap: "Then the password is <mark class=\"pn\">rotated</mark>.",
    log: ["rotate  svc_app v7 -> v8  verified", "audit   chain sealed  ok"] },
];
document.querySelectorAll("[data-hiw]").forEach((box) => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  box.classList.add("js");
  const stage = box.querySelector(".hiw-stage"), bubble = box.querySelector(".hiw-bubble"), cap = box.querySelector(".hiw-cap");
  const k = cap.querySelector(".hiw-k"), t = cap.querySelector(".hiw-t"), log = box.querySelector(".hiw-log");
  const dots = [...box.querySelectorAll(".hiw-dots li")];
  const part = (n) => stage.querySelector(`[data-c="${n}"], [data-n="${n}"]`);
  let i = -1, timer = 0;
  // One bubble, like the menu highlight: it wraps a part, then stretches to the next (the leading edge moves first, the trailing edge
  // follows) and settles around it.
  const rect = { l: 0, t: 0, r: 0, b: 0 };
  const place = (name, instant) => {
    const el = part(name);
    if (!el) return;
    const s = stage.getBoundingClientRect(), r = el.getBoundingClientRect(), pad = el.dataset.c ? 4 : 7;
    const n = { l: r.left - s.left - pad, t: r.top - s.top - pad, r: s.right - r.right - pad, b: s.bottom - r.bottom - pad };
    const fast = ".28s cubic-bezier(.3,.7,.2,1)", slow = ".62s cubic-bezier(.3,.7,.2,1)";
    const dur = (from, to, lowerIsLead) => (to < from === lowerIsLead ? fast : slow);
    bubble.style.transition = instant ? "none" : [
      `left ${dur(rect.l, n.l, true)}`, `right ${dur(rect.r, n.r, true)}`, `top ${dur(rect.t, n.t, true)}`, `bottom ${dur(rect.b, n.b, true)}`, "opacity .3s ease"].join(", ");
    Object.assign(bubble.style, { left: `${n.l}px`, top: `${n.t}px`, right: `${n.r}px`, bottom: `${n.b}px`, opacity: 1 });
    Object.assign(rect, n);
    if (instant) requestAnimationFrame(() => { bubble.style.transition = ""; });
  };
  const type = (line) => {
    const row = document.createElement("div");
    row.className = "hiw-line";
    row.style.setProperty("--n", line.length);
    row.textContent = line;
    log.appendChild(row);
    while (log.children.length > 7) log.firstElementChild.remove();
  };
  const show = (n, instant) => {
    i = (n + HIW_STEPS.length) % HIW_STEPS.length;
    const s = HIW_STEPS[i];
    if (i === 0) log.textContent = "";
    dots.forEach((d, q) => { d.classList.toggle("on", q === i); d.classList.toggle("done", q < i); });
    stage.querySelectorAll(".lit, .prev").forEach((e) => e.classList.remove("lit", "prev"));
    part(s.from)?.classList.add("prev");  // where it came from: a softer tone, so the new one reads as the one that matters
    setTimeout(() => { if (i === HIW_STEPS.indexOf(s)) part(s.to)?.classList.add("lit"); }, instant ? 0 : 260);
    part("vg")?.classList.add("lit");
    stage.dataset.step = i + 1;
    k.textContent = `STEP ${i + 1} OF ${HIW_STEPS.length}`;
    t.innerHTML = s.cap;
    t.classList.remove("in"); void t.offsetWidth; t.classList.add("in");
    t.querySelectorAll("mark").forEach((m) => m.classList.add("in"));
    place(s.from, true);
    if (instant) place(s.to, true);
    else requestAnimationFrame(() => requestAnimationFrame(() => place(s.to)));
    s.log.forEach((l, q) => setTimeout(() => { if (i === HIW_STEPS.indexOf(s)) type(l); }, 500 + q * 700));
  };
  const play = () => { clearInterval(timer); timer = setInterval(() => show(i + 1), 4200); };
  addEventListener("resize", () => i >= 0 && show(i, true));
  show(0, true);
  new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { show(0, true); play(); } else clearInterval(timer); }), { threshold: 0.35 }).observe(box);
});

// Workflow pages: each journey plays when it scrolls into view. The steps rise in one after another, and then a highlight keeps
// travelling along them while the journey is on screen.
document.querySelectorAll(".wf").forEach((wf) => {
  const items = [...wf.querySelectorAll(".steps li")];
  if (!items.length) return;
  items.forEach((li, q) => li.style.setProperty("--i", q));
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let timer = 0, at = -1;
  const tick = () => { at = (at + 1) % items.length; items.forEach((li, q) => li.classList.toggle("now", q === at)); wf.style.setProperty("--p", (at + 1) / items.length); };
  new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { wf.classList.add("run"); if (!still) { clearInterval(timer); tick(); timer = setInterval(tick, 1700); } }
    else clearInterval(timer);
  }), { threshold: 0.12 }).observe(wf.querySelector(".steps"));
});

// The product name in headings is highlighted with a box that wipes in once the heading is seen.
const marks = document.querySelectorAll("mark.pn");
if ("IntersectionObserver" in window && marks.length) {
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.6 });
  marks.forEach((m) => io.observe(m));
} else marks.forEach((m) => m.classList.add("in"));

// Contents row: on pages that have one (Features, Specs, Workflow, Compliance, API, Releases) it moves out of the page head and
// stays under the header while you read, with the area you are in marked, so you never have to scroll back up to jump elsewhere.
const toc = document.querySelector(".toc");
const siteHeader = document.querySelector(".top");
const setBarOffset = () => {
  document.documentElement.style.setProperty("--top-h", `${(siteHeader?.offsetHeight || 60) + 12}px`);
  document.documentElement.style.setProperty("--mask-h", `${(siteHeader?.offsetHeight || 60) + 12}px`);  // page area above the bar's bottom edge, hidden behind it
};  // the header floats 12px from the top, with 12px above it
setBarOffset();
addEventListener("resize", setBarOffset);
if (document.fonts?.ready) document.fonts.ready.then(setBarOffset);
if (toc) {
  const main = document.querySelector("main");
  (toc.closest(".head") || main?.firstElementChild)?.insertAdjacentElement("afterend", toc);
  toc.classList.add("toc-bar");
  document.documentElement.classList.add("has-bar");
  const chips = [...toc.querySelectorAll('a[href^="#"]')].map((a) => ({ a, el: document.getElementById(decodeURIComponent(a.getAttribute("href").slice(1))) })).filter((c) => c.el);
  let spy = 0, current = null;
  const spyNow = () => {
    spy = 0;
    const line = (siteHeader?.offsetHeight || 60) + 12 + toc.offsetHeight + 24;
    let on = null;
    for (const c of chips) if (c.el.getBoundingClientRect().top <= line) on = c;
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4 && chips.length) on = chips[chips.length - 1];  // the last area can't reach the line at the very end
    if (on === current) return;
    current = on;
    for (const c of chips) { c.a.classList.toggle("on", c === on); if (c === on) c.a.setAttribute("aria-current", "true"); else c.a.removeAttribute("aria-current"); }
    if (on) toc.scrollTo({ left: on.a.offsetLeft - (toc.clientWidth - on.a.offsetWidth) / 2, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  const queueSpy = () => { if (!spy) spy = requestAnimationFrame(spyNow); };
  addEventListener("scroll", queueSpy, { passive: true });
  addEventListener("resize", queueSpy);
  addEventListener("hashchange", queueSpy);
  spyNow();
}

// Back to top: a round button that appears once you have scrolled a screen or so, on every page.
const toTop = document.createElement("button");
toTop.type = "button";
toTop.className = "to-top";
toTop.setAttribute("aria-label", "Back to top");
toTop.setAttribute("title", "Back to top");
toTop.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V6M6 11l6-6 6 6"/></svg>';
toTop.addEventListener("click", () => scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }));
document.body.appendChild(toTop);
let topQueued = 0;
const showTop = () => { topQueued = 0; toTop.classList.toggle("show", scrollY > innerHeight * 0.9); };
addEventListener("scroll", () => { if (!topQueued) topQueued = requestAnimationFrame(showTop); }, { passive: true });
showTop();
