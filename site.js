// Light/dark switch, phone menu toggle, knowledge base search and section highlight, and the trial request form (opens the visitor's mail app; nothing is sent from this site). Motion is in motion.js.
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

// Knowledge base: filter articles as you type, and highlight the section being read.
const q = document.getElementById("kb-q");
if (q) {
  const articles = [...document.querySelectorAll(".kb-body article")];
  const cats = [...document.querySelectorAll(".kb-cat")];
  const navLinks = new Map([...document.querySelectorAll(".kb-nav a")].map((a) => [a.getAttribute("href").slice(1), a]));
  q.addEventListener("input", () => {
    const words = q.value.toLowerCase().split(/\s+/).filter(Boolean);
    let shown = 0;
    for (const a of articles) {
      const hit = words.every((w) => a.textContent.toLowerCase().includes(w));
      a.hidden = !hit;
      navLinks.get(a.id)?.toggleAttribute("hidden", !hit);
      shown += hit;
    }
    for (const c of cats) {  // a category heading shows while any of its articles does
      let el = c.nextElementSibling, any = false;
      while (el && el.tagName === "ARTICLE") { any ||= !el.hidden; el = el.nextElementSibling; }
      c.hidden = !any;
    }
    document.querySelector(".kb-none").hidden = shown > 0;
  });
  const seen = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      navLinks.forEach((a) => a.classList.remove("on"));
      navLinks.get(e.target.id)?.classList.add("on");
    }
  }, { rootMargin: "-90px 0px -70% 0px" });
  articles.forEach((a) => seen.observe(a));
}


// Light/dark switch: follows the system until the visitor picks one; the pick is remembered on this browser.
document.querySelector(".theme-btn")?.addEventListener("click", () => {
  const root = document.documentElement;
  const dark = root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  const next = dark ? "light" : "dark";
  const system = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  try { next === system ? localStorage.removeItem("vg-theme") : localStorage.setItem("vg-theme", next); } catch (e) { /* storage off: this page only */ }
  if (next === system) delete root.dataset.theme; else root.dataset.theme = next;
});

// Contents row: on pages that have one (Features, Specs, Workflow, Compliance, API, Releases) it moves out of the page head and
// stays under the header while you read, with the area you are in marked, so you never have to scroll back up to jump elsewhere.
const toc = document.querySelector(".toc");
const siteHeader = document.querySelector(".top");
const setBarOffset = () => document.documentElement.style.setProperty("--top-h", `${siteHeader?.offsetHeight || 60}px`);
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
    const line = (siteHeader?.offsetHeight || 60) + toc.offsetHeight + 24;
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
