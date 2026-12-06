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
    if (instant) pill.style.transition = "none";
    pill.style.opacity = 1;
    pill.style.transform = `translate(${a.offsetLeft}px, ${a.offsetTop}px)`;
    pill.style.width = `${a.offsetWidth}px`; pill.style.height = `${a.offsetHeight}px`;
    if (instant) requestAnimationFrame(() => { pill.style.transition = ""; });
  };
  const home = () => to(cur());
  navLinks.querySelectorAll("a").forEach((a) => { a.addEventListener("mouseenter", () => to(a)); a.addEventListener("focus", () => to(a)); });
  navLinks.addEventListener("mouseleave", home);
  navLinks.addEventListener("focusout", home);
  addEventListener("resize", () => to(cur(), true));
  if (document.fonts?.ready) document.fonts.ready.then(() => to(cur(), true));
  to(cur(), true);
}

// How it works: six steps play in turn. The packet travels between the parts that take part, the matching part of Vaultgate lights up,
// and the step is shown with a progress bar. Hover, focus or a click pauses it; reduced motion shows the steps without playing them.
document.querySelectorAll("[data-hiw]").forEach((box) => {
  const stage = box.querySelector(".hiw-stage"), dot = box.querySelector(".hiw-dot");
  const steps = [...box.querySelectorAll(".hiw-steps button")];
  const part = (k) => stage.querySelector(`[data-c="${k}"], [data-n="${k}"]`);
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let i = -1, timer = 0, paused = false, seen = false;
  const place = (el, instant) => {
    if (!el) return;
    const s = stage.getBoundingClientRect(), r = el.getBoundingClientRect();
    if (instant) dot.style.transition = "none";
    dot.style.transform = `translate(${r.left - s.left + r.width / 2 - 7}px, ${r.top - s.top + r.height / 2 - 7}px)`;
    if (instant) requestAnimationFrame(() => { dot.style.transition = ""; });
  };
  const show = (n, instant) => {
    i = (n + steps.length) % steps.length;
    const b = steps[i];
    steps.forEach((s, k) => { s.classList.toggle("on", k === i); s.classList.toggle("done", k < i); s.setAttribute("aria-current", k === i ? "step" : "false"); });
    stage.querySelectorAll(".lit").forEach((e) => e.classList.remove("lit"));
    for (const k of [b.dataset.from, b.dataset.to]) part(k)?.classList.add("lit");
    stage.dataset.step = i + 1;
    place(part(b.dataset.from), true);
    if (instant) place(part(b.dataset.to), true);
    else requestAnimationFrame(() => requestAnimationFrame(() => place(part(b.dataset.to))));
  };
  const play = () => { clearInterval(timer); if (still || paused || !seen) return; timer = setInterval(() => show(i + 1), 3400); box.classList.add("playing"); };
  const stop = () => { clearInterval(timer); box.classList.remove("playing"); };
  steps.forEach((b, k) => b.addEventListener("click", () => { paused = true; stop(); show(k); }));
  box.addEventListener("mouseenter", () => { paused = true; stop(); });
  box.addEventListener("mouseleave", () => { paused = false; play(); });
  addEventListener("resize", () => i >= 0 && show(i, true));
  show(0, true);
  new IntersectionObserver((es) => es.forEach((e) => { seen = e.isIntersecting; if (seen) { if (i < 0) show(0, true); play(); } else stop(); }), { threshold: 0.4 }).observe(box);
});

// Contents row: on pages that have one (Features, Specs, Workflow, Compliance, API, Releases) it moves out of the page head and
// stays under the header while you read, with the area you are in marked, so you never have to scroll back up to jump elsewhere.
const toc = document.querySelector(".toc");
const siteHeader = document.querySelector(".top");
const setBarOffset = () => document.documentElement.style.setProperty("--top-h", `${(siteHeader?.offsetHeight || 60) + 24}px`);  // the header floats 12px from the top, with 12px above it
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
    const line = (siteHeader?.offsetHeight || 60) + 24 + toc.offsetHeight + 24;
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
