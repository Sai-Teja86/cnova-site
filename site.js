// Phone menu toggle, knowledge base search and section highlight, the trial request form (opens the visitor's mail app; nothing is sent from this site), and the motion: the home vault door, the features access map, reveal on scroll.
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

// ------------------------------------------------------------------ motion: everything below stays still with "reduce motion"
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const finePointer = matchMedia("(pointer: fine)").matches;

// Home: the vault door unlocks on load, follows the pointer, and opens wider as the page scrolls.
const vault = document.querySelector("[data-vault]");
if (vault) {
  const hero = vault.closest(".hero");
  if (still) {
    vault.classList.add("unlocked");
    vault.style.setProperty("--crack", "1");
  } else {
    setTimeout(() => vault.classList.add("unlocked"), 500);
    setTimeout(() => vault.style.setProperty("--crack", "1"), 2100);
    if (finePointer) {
      hero.addEventListener("pointermove", (e) => {
        const r = hero.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        vault.style.setProperty("--ry", `${(x * 22).toFixed(2)}deg`);
        vault.style.setProperty("--rx", `${(-y * 16).toFixed(2)}deg`);
      });
      hero.addEventListener("pointerleave", () => { vault.style.setProperty("--ry", "0deg"); vault.style.setProperty("--rx", "0deg"); });
    }
    const onScroll = () => {
      const p = Math.min(1, Math.max(0, scrollY / (hero.offsetHeight * 0.8)));
      vault.style.setProperty("--open", p.toFixed(3));
    };
    addEventListener("scroll", onScroll, { passive: true });
  }
}

// Features: a slowly turning globe of systems around Vaultgate, with sessions travelling to them.
const map = document.querySelector(".access-map");
if (map) {
  const ctx = map.getContext("2d");
  const KINDS = [["server", "#2dd4bf"], ["database", "#e0a94a"], ["firewall", "#f87171"], ["switch", "#93c5fd"]];
  const LABELS = ["prod-db-01", "dc01", "fw-edge", "web-03", "core-sw1", "erp-app", "pay-db", "vpn-gw", "k8s-node4", "hr-sql"];
  const N = 46, nodes = [];
  for (let i = 0; i < N; i++) {  // spread evenly over a sphere
    const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), t = i * 2.39996;
    nodes.push({ x: Math.cos(t) * r, y, z: Math.sin(t) * r, kind: KINDS[i % 4], label: i % 5 === 0 ? LABELS[(i / 5) % LABELS.length] : "" });
  }
  const pulses = [];
  let w = 0, h = 0, dpr = 1, angle = 0, tilt = 0.35, visible = true, last = 0;
  const size = () => {
    dpr = Math.min(devicePixelRatio || 1, 2);
    w = map.clientWidth; h = map.clientHeight;
    map.width = w * dpr; map.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  const project = (n) => {
    const ca = Math.cos(angle), sa = Math.sin(angle), ct = Math.cos(tilt), st = Math.sin(tilt);
    let x = n.x * ca + n.z * sa, z = -n.x * sa + n.z * ca, y = n.y;
    [y, z] = [y * ct - z * st, y * st + z * ct];
    const R = Math.min(w, h) * 0.36, s = 2.6 / (2.6 + z);
    return { x: w * 0.55 + x * R * s, y: h * 0.5 + y * R * s, z, s };
  };
  const draw = (now) => {
    const dt = Math.min(64, now - last || 16); last = now;
    if (!still) angle += dt * 0.00012;
    ctx.clearRect(0, 0, w, h);
    const cx = w * 0.55, cy = h * 0.5, R = Math.min(w, h) * 0.36;
    const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 1.25);
    halo.addColorStop(0, "rgba(45,212,191,.16)"); halo.addColorStop(1, "rgba(45,212,191,0)");
    ctx.fillStyle = halo; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "rgba(143,179,173,.14)"; ctx.lineWidth = 1;
    for (const k of [1, 0.66]) { ctx.beginPath(); ctx.ellipse(cx, cy, R * k, R * k * 0.34, 0, 0, Math.PI * 2); ctx.stroke(); }
    const pts = nodes.map((n) => ({ n, p: project(n) })).sort((a, b) => b.p.z - a.p.z);
    if (!still && Math.random() < dt / 260 && pulses.length < 9) pulses.push({ to: nodes[(Math.random() * N) | 0], t: 0 });
    for (const q of pulses) {  // a brokered session: a line from Vaultgate, then a pulse travelling along it
      const p = project(q.to), front = p.z < 0.2;
      q.t += dt / 1400;
      ctx.strokeStyle = `rgba(45,212,191,${(front ? 0.6 : 0.2) * Math.min(1, 2.2 - q.t)})`;
      ctx.lineWidth = front ? 1.4 : 1;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(p.x, p.y); ctx.stroke();
      ctx.lineWidth = 1;
      const k = Math.min(1, q.t);
      ctx.fillStyle = "#e0f7f3";
      ctx.beginPath(); ctx.arc(cx + (p.x - cx) * k, cy + (p.y - cy) * k, 2.2, 0, Math.PI * 2); ctx.fill();
      if (q.t > 1) { ctx.strokeStyle = `rgba(224,169,74,${Math.max(0, 2 - q.t)})`; ctx.beginPath(); ctx.arc(p.x, p.y, 4 + (q.t - 1) * 14, 0, Math.PI * 2); ctx.stroke(); }
    }
    for (let i = pulses.length - 1; i >= 0; i--) if (pulses[i].t > 2) pulses.splice(i, 1);
    ctx.font = "11px ui-monospace, Menlo, Consolas, monospace";
    for (const { n, p } of pts) {
      const near = (1 - p.z) / 2, a = 0.25 + near * 0.75;
      ctx.globalAlpha = a;
      ctx.fillStyle = n.kind[1];
      ctx.beginPath();
      if (n.kind[0] === "database") ctx.ellipse(p.x, p.y, 4 * p.s, 3 * p.s, 0, 0, Math.PI * 2);
      else if (n.kind[0] === "firewall") ctx.rect(p.x - 3.5 * p.s, p.y - 3.5 * p.s, 7 * p.s, 7 * p.s);
      else ctx.arc(p.x, p.y, 3.4 * p.s, 0, Math.PI * 2);
      ctx.fill();
      if (n.label && p.z < -0.35 && w > 520) { ctx.fillStyle = "#c9dcd8"; ctx.fillText(n.label, p.x + 8, p.y + 4); }
    }
    ctx.globalAlpha = 1;
    const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, 26);
    core.addColorStop(0, "rgba(45,212,191,.95)"); core.addColorStop(1, "rgba(45,212,191,0)");
    ctx.fillStyle = core; ctx.beginPath(); ctx.arc(cx, cy, 26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#0f766e"; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(cx - 13, cy - 13, 26, 26, 7) : ctx.rect(cx - 13, cy - 13, 26, 26); ctx.fill();
    ctx.fillStyle = "#f3f1ea"; ctx.font = "bold 12px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.fillText("VG", cx, cy + 4); ctx.textAlign = "start";
    if (visible && !still) requestAnimationFrame(draw);
  };
  size();
  addEventListener("resize", () => { size(); if (still) draw(performance.now()); });
  new IntersectionObserver(([e]) => {
    const was = visible; visible = e.isIntersecting && !document.hidden;
    if (visible && !was && !still) requestAnimationFrame(draw);
  }).observe(map);
  document.addEventListener("visibilitychange", () => { const was = visible; visible = !document.hidden; if (visible && !was && !still) requestAnimationFrame(draw); });
  requestAnimationFrame(draw);
}

// Every page: sections rise into view, numbers count up, cards tilt toward the pointer.
if (!still && "IntersectionObserver" in window) {
  document.documentElement.classList.add("motion");
  const groups = document.querySelectorAll("main .band .wrap > h2, main .band .wrap > .sub, main .grid > *, main .stats > *, main .band .card, .rel");
  const seen = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add("in"); seen.unobserve(e.target); }
  }, { rootMargin: "0px 0px -8% 0px" });
  groups.forEach((el) => {
    if (el.getBoundingClientRect().top < innerHeight) return;  // already on screen: leave it be
    const sibs = el.parentElement ? [...el.parentElement.children] : [];
    el.style.setProperty("--i", String(Math.min(6, Math.max(0, sibs.indexOf(el)))));
    el.classList.add("reveal");
    seen.observe(el);
  });
  const counters = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      counters.unobserve(e.target);
      const el = e.target, m = el.textContent.match(/^(\D*)(\d+)(.*)$/);
      if (!m) continue;
      const [, pre, num, post] = m, end = Number(num), start = performance.now();
      const step = (now) => {
        const k = Math.min(1, (now - start) / 1200), v = Math.round(end * (1 - Math.pow(1 - k, 3)));
        el.textContent = `${pre}${v}${post}`;
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }
  });
  document.querySelectorAll(".stat b").forEach((b) => counters.observe(b));
  if (finePointer) {
    document.querySelectorAll("main .card").forEach((card) => {
      card.classList.add("tilt");
      card.addEventListener("pointermove", (e) => {
        const r = card.getBoundingClientRect();
        card.style.setProperty("--ty", `${(((e.clientX - r.left) / r.width - 0.5) * 8).toFixed(2)}deg`);
        card.style.setProperty("--tx", `${(-((e.clientY - r.top) / r.height - 0.5) * 8).toFixed(2)}deg`);
      });
    });
  }
}
