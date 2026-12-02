// Motion for the website, with no libraries:
//  * the home page's vault door, ray-marched in WebGL (brushed steel, brass, the VG emblem), which unlocks on load,
//    turns to follow the pointer and swings wider as the page scrolls;
//  * a canvas scene in every page head, drawn from what the page is about (data-scene);
//  * sections rising into view, stats counting up and cards tilting toward the pointer.
// Everything stays still for visitors with "reduce motion" set, and nothing draws while it's off screen.

const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const finePointer = matchMedia("(pointer: fine)").matches;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const span = (t, a, b) => ease((t - a) / (b - a));

// ------------------------------------------------------------------ the vault door (WebGL)

const VAULT_SHADER = `
precision highp float;
uniform vec2 uRes; uniform vec2 uCam; uniform float uDial, uHandle, uBolt, uOpen, uGlow;
#define PI 3.14159265
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
float sdCyl(vec3 p, float r, float h){ vec2 d = abs(vec2(length(p.xy), p.z)) - vec2(r, h); return min(max(d.x, d.y), 0.) + length(max(d, 0.)); }
float sdBox(vec3 p, vec3 b){ vec3 q = abs(p) - b; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.); }
float sdCap(vec3 p, vec3 a, vec3 b, float r){ vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h) - r; }
float sdTor(vec3 p, float R, float r){ return length(vec2(length(p.xy) - R, p.z)) - r; }
vec2 polar(vec2 p, float n){ float s = 2. * PI / n; float k = floor(atan(p.y, p.x) / s + .5); return rot(-k * s) * p; }
const float HX = -0.86;
const vec2 DIAL = vec2(0.40, 0.40);
vec3 doorSpace(vec3 p){ vec3 q = p; q.xz = rot(-uOpen) * (p.xz - vec2(HX, 0.)) + vec2(HX, 0.); return q; }

vec2 map(vec3 p){
  // the frame: a deep steel collar with a stepped lip, its back plate lit from inside
  float f = sdCyl(p - vec3(0., 0., -0.27), 1.2, 0.33) - 0.015;
  f = max(f, -sdCyl(p - vec3(0., 0., 0.08), 0.9, 0.62));
  f = min(f, sdTor(p - vec3(0., 0., 0.07), 1.03, 0.055));
  f = max(f, -sdTor(p - vec3(0., 0., 0.07), 1.13, 0.012));
  vec2 res = vec2(f, 1.);
  vec3 q = doorSpace(p);
  // the door: a thick disc with a chamfered edge, a raised centre plate and machined grooves
  float d = sdCyl(q - vec3(0., 0., -0.03), 0.83, 0.085) - 0.025;
  d = min(d, sdCyl(q - vec3(0., 0., 0.075), 0.6, 0.02) - 0.012);
  d = max(d, -sdTor(q - vec3(0., 0., 0.085), 0.72, 0.011));
  d = max(d, -sdTor(q - vec3(0., 0., 0.11), 0.47, 0.008));
  if (d < res.x) res = vec2(d, 2.);
  // brass: rivets, locking bolts, the hub's collar, three spokes with knobs, the combination dial
  vec3 r = q; r.xy = polar(r.xy, 28.);
  float b = length(r - vec3(0.77, 0., 0.06)) - 0.018;
  vec3 k = q; k.xy = polar(k.xy, 12.);
  float reach = 0.83 + uBolt;
  b = min(b, sdBox(k - vec3((0.7 + reach) * .5, 0., -0.03), vec3((reach - 0.7) * .5, 0.034, 0.034)) - 0.008);
  vec3 s = q - vec3(0., 0., 0.2); s.xy = rot(-uHandle) * s.xy; s.xy = polar(s.xy, 3.);
  b = min(b, sdCap(s, vec3(0.16, 0., 0.), vec3(0.47, 0., 0.), 0.024));
  b = min(b, length(s - vec3(0.5, 0., 0.)) - 0.05);
  b = min(b, sdCyl(q - vec3(0., 0., 0.12), 0.2, 0.03) - 0.01);
  if (b < res.x) res = vec2(b, 3.);
  float hub = sdCyl(q - vec3(0., 0., 0.19), 0.15, 0.045) - 0.012;
  if (hub < res.x) res = vec2(hub, 4.);
  float dial = sdCyl(q - vec3(DIAL, 0.11), 0.11, 0.035) - 0.008;
  if (dial < res.x) res = vec2(dial, 5.);
  return res;
}

vec3 normal(vec3 p){
  const vec2 e = vec2(.0008, -.0008);
  return normalize(e.xyy * map(p + e.xyy).x + e.yyx * map(p + e.yyx).x + e.yxy * map(p + e.yxy).x + e.xxx * map(p + e.xxx).x);
}

// a studio: a warm softbox above left, a teal rim light right, a low brass bounce
vec3 env(vec3 r){
  vec3 c = mix(vec3(.006, .012, .014), vec3(.03, .06, .065), r.y * .5 + .5);
  c += vec3(1., .93, .82) * pow(max(dot(r, normalize(vec3(-.55, .75, .6))), 0.), 22.) * 5.5;
  c += vec3(1., .93, .82) * pow(max(dot(r, normalize(vec3(-.55, .75, .6))), 0.), 4.) * .25;
  c += vec3(.12, .85, .72) * pow(max(dot(r, normalize(vec3(.9, .05, .35))), 0.), 10.) * 1.1;
  c += vec3(1., .66, .28) * pow(max(dot(r, normalize(vec3(.1, -.95, .4))), 0.), 6.) * .35;
  return c;
}

float ao(vec3 p, vec3 n){
  float o = 0., w = 1.;
  for (int i = 1; i <= 5; i++) { float h = .012 + .045 * float(i); o += (h - map(p + n * h).x) * w; w *= .7; }
  return clamp(1. - 2.2 * o, 0., 1.);
}

float shadow(vec3 p, vec3 l){
  float s = 1., t = .02;
  for (int i = 0; i < 24; i++) { float h = map(p + l * t).x; s = min(s, 10. * h / t); t += clamp(h, .01, .12); if (s < .02 || t > 2.5) break; }
  return clamp(s, 0., 1.);
}

// the VG mark on the hub, in the logo's own 120 x 120 units
float seg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0., 1.)); }
float mark(vec2 u){
  float d = min(seg(u, vec2(21., 40.), vec2(36.5, 80.)), seg(u, vec2(36.5, 80.), vec2(52., 40.)));
  vec2 g = u - vec2(82., 60.);
  float a = atan(g.y, g.x);
  float arc = (a > -0.70 && a < 0.0) ? min(length(u - vec2(98.1, 46.5)), length(u - vec2(103., 60.))) : abs(length(g) - 21.);
  d = min(d, arc);
  d = min(d, seg(u, vec2(88., 60.), vec2(103., 60.)));
  return d - 5.;
}

vec3 metal(vec3 base, float rough, vec3 n, vec3 v, vec3 l, float occ, float sh){
  vec3 r = reflect(-v, n);
  float fres = pow(1. - max(dot(n, v), 0.), 5.);
  vec3 F = base + (1. - base) * fres;
  vec3 spec = mix(env(r), env(n) * .7 + env(r) * .15, rough) * F;
  float hl = pow(max(dot(n, normalize(l + v)), 0.), mix(220., 18., rough)) * mix(3.5, .8, rough);
  return (spec + base * max(dot(n, l), 0.) * .18 * sh + vec3(1., .95, .85) * hl * sh * F) * occ;
}

void main(){
  vec2 uv = (gl_FragCoord.xy - .5 * uRes) / uRes.y;
  float yaw = uCam.x, pitch = uCam.y;
  vec3 ro = 4.3 * vec3(sin(yaw) * cos(pitch), sin(pitch), cos(yaw) * cos(pitch));
  vec3 fw = normalize(vec3(0., 0., -.08) - ro), rt = normalize(cross(fw, vec3(0., 1., 0.))), up = cross(rt, fw);
  vec3 rd = normalize(fw * 1.38 + uv.x * rt + uv.y * up);
  // only march inside the sphere that holds the vault
  float bb = dot(ro, rd), cc = dot(ro, ro) - 1.62 * 1.62, disc = bb * bb - cc;
  if (disc < 0.) { gl_FragColor = vec4(0.); return; }
  float t = max(-bb - sqrt(disc), 0.), tEnd = -bb + sqrt(disc);
  vec2 h = vec2(0.);
  bool hit = false;
  for (int i = 0; i < 120; i++) {
    h = map(ro + rd * t);
    if (h.x < .0006 * t) { hit = true; break; }
    t += h.x * .9;
    if (t > tEnd) break;
  }
  if (!hit) { gl_FragColor = vec4(0.); return; }
  vec3 p = ro + rd * t, n = normal(p), v = -rd;
  vec3 l = normalize(vec3(-.55, .75, .6));
  float occ = ao(p, n), sh = shadow(p + n * .004, l);
  vec3 q = doorSpace(p);
  vec3 col;
  if (h.y < 1.5) {
    float rr = length(p.xy);
    if (p.z < -.5 && rr < .9) {  // the lit inside of the vault
      col = mix(vec3(.02, .06, .06), vec3(.2, 1., .85), smoothstep(.9, 0., rr)) * (.25 + 1.6 * uGlow) + vec3(1., .72, .32) * smoothstep(.5, 0., rr) * uGlow * .6;
    } else {
      float brush = .5 + .5 * sin(rr * 160. + sin(atan(p.y, p.x) * 3.) * 2.);
      col = metal(vec3(.2, .25, .26) * (.9 + .1 * brush), .32, n, v, l, occ, sh);
    }
  } else if (h.y < 2.5) {  // brushed, blued steel: fine concentric grain
    float rr = length(q.xy);
    float grain = .5 + .5 * sin(rr * 210. + 1.3) * .6 + .2 * sin(rr * 31.);
    vec3 base = mix(vec3(.14, .34, .33), vec3(.22, .44, .42), grain);
    col = metal(base, .2 + .08 * grain, n, v, l, occ, sh);
    col *= .9 + .1 * smoothstep(.83, .78, rr);
  } else if (h.y < 3.5) {
    col = metal(vec3(.95, .68, .3), .2, n, v, l, occ, sh);
  } else if (h.y < 4.5) {  // the hub: teal enamel with the cream VG mark and its brass dot
    vec3 nl = n; nl.xz = rot(-uOpen) * nl.xz;
    if (nl.z > .85) {
      vec2 u = q.xy / .15 * 60. * vec2(1., -1.) + 60.;
      float m = mark(u), dot1 = length(u - vec2(76., 60.)) - 5.;
      vec3 enamel = metal(vec3(.04, .42, .38), .12, n, v, l, occ, sh) + vec3(.02, .18, .16) * .5;
      col = mix(vec3(.95, .93, .87) * (.55 + .45 * max(dot(n, l), 0.)) + env(reflect(-v, n)) * .08, enamel, smoothstep(-.8, .8, m));
      col = mix(metal(vec3(1., .72, .3), .15, n, v, l, occ, sh), col, smoothstep(-.8, .8, dot1));
    } else {
      col = metal(vec3(.95, .68, .3), .2, n, v, l, occ, sh);
    }
  } else {  // the combination dial: brass with engraved ticks and a teal index
    vec2 dp = rot(uDial) * (q.xy - DIAL);
    float a = atan(dp.y, dp.x), rr = length(dp);
    float tick = smoothstep(.06, .0, abs(fract(a / (2. * PI) * 40.) - .5) * 2. - .82) * step(.085, rr);
    col = metal(vec3(.92, .66, .3), .25, n, v, l, occ, sh) * (1. - .55 * tick);
    col = mix(col, vec3(.2, .9, .78), smoothstep(.012, .0, abs(dp.y)) * step(0., dp.x) * step(rr, .06));
  }
  col = col * 1.15 / (1. + col * .75);  // filmic roll-off
  col = pow(col, vec3(.4545));
  gl_FragColor = vec4(col, 1.);
}`;

function vaultDoor(canvas, hero) {
  const gl = canvas.getContext("webgl", { premultipliedAlpha: true, antialias: false, alpha: true });
  if (!gl) return false;
  const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; };
  const vs = make(gl.VERTEX_SHADER, "attribute vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }");
  const fs = make(gl.FRAGMENT_SHADER, VAULT_SHADER);
  if (!vs || !fs) return false;
  const prog = gl.createProgram();
  gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const U = Object.fromEntries(["uRes", "uCam", "uDial", "uHandle", "uBolt", "uOpen", "uGlow"].map((n) => [n, gl.getUniformLocation(prog, n)]));

  const cam = { yaw: 0.3, pitch: 0.12, ty: 0.3, tp: 0.12 };
  let scroll = 0, start = performance.now(), last = 0, raf = 0, visible = true;
  const size = () => {
    const dpr = Math.min(devicePixelRatio || 1, finePointer ? 1.75 : 1.25);
    canvas.width = Math.round(canvas.clientWidth * dpr);
    canvas.height = Math.round(canvas.clientHeight * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  const frame = (now) => {
    raf = 0;
    const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
    const t = still ? 99 : (now - start) / 1000;
    // the pointer sets where the camera wants to be; it follows with a short, steady lag
    const k = 1 - Math.exp(-dt * 7);
    cam.yaw += (cam.ty - cam.yaw) * k; cam.pitch += (cam.tp - cam.pitch) * k;
    const crack = span(t, 2.5, 4.4) * 0.62;
    gl.uniform2f(U.uRes, canvas.width, canvas.height);
    gl.uniform2f(U.uCam, cam.yaw, cam.pitch);
    gl.uniform1f(U.uDial, span(t, 0.2, 1.8) * Math.PI * 5.2);
    gl.uniform1f(U.uHandle, span(t, 1.3, 2.3) * Math.PI / 2);
    gl.uniform1f(U.uBolt, 0.07 * (1 - span(t, 1.9, 2.7)));
    gl.uniform1f(U.uOpen, crack + scroll * 0.7);
    gl.uniform1f(U.uGlow, clamp(crack * 1.6 + scroll * 1.2, 0, 1.2));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const settling = Math.abs(cam.ty - cam.yaw) + Math.abs(cam.tp - cam.pitch) > 0.0005;
    if (visible && !still && (t < 4.6 || settling)) raf = requestAnimationFrame(frame);
  };
  const kick = () => { if (!raf && visible) raf = requestAnimationFrame(frame); };
  size();
  canvas.classList.add("on");
  addEventListener("resize", () => { size(); kick(); });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; kick(); }).observe(canvas);
  if (!still) {
    // Turn the door's face toward the pointer: the offset from the door's own centre, over half the hero, sets the angle.
    hero.addEventListener("pointermove", (e) => {
      const r = canvas.getBoundingClientRect(), hr = hero.getBoundingClientRect();
      const x = clamp((e.clientX - (r.left + r.width / 2)) / (hr.width / 2), -1, 1);
      const y = clamp((e.clientY - (r.top + r.height / 2)) / (hr.height / 2), -1, 1);
      cam.ty = 0.3 + x * 0.5; cam.tp = 0.12 - y * 0.32;
      kick();
    });
    hero.addEventListener("pointerleave", () => { cam.ty = 0.3; cam.tp = 0.12; kick(); });
    addEventListener("scroll", () => { scroll = clamp(scrollY / (hero.offsetHeight * 0.85), 0, 1); kick(); }, { passive: true });
  }
  kick();
  return true;
}

const vaultCanvas = document.querySelector(".vault-gl");
if (vaultCanvas && !vaultDoor(vaultCanvas, vaultCanvas.closest(".hero"))) {
  document.querySelector("[data-vault]")?.classList.add("shown", "unlocked");  // no WebGL: the drawn door
}

// ------------------------------------------------------------------ page-head scenes (2D canvas, simple 3D)

const C = { teal: "#2dd4bf", brass: "#e0a94a", red: "#f87171", blue: "#93c5fd", text: "#c9dcd8", dim: "rgba(143,179,173,.16)" };
const MONO = "11px ui-monospace, Menlo, Consolas, monospace";

// A point on a unit sphere/space turned by `a` around the vertical axis and tilted, projected around the scene centre.
function proj(s, x, y, z) {
  const ca = Math.cos(s.a), sa = Math.sin(s.a), ct = Math.cos(s.tilt), st = Math.sin(s.tilt);
  const X = x * ca + z * sa; let Z = -x * sa + z * ca; let Y = y;
  [Y, Z] = [Y * ct - Z * st, Y * st + Z * ct];
  const k = 2.8 / (2.8 + Z);
  return { x: s.cx + X * s.R * k, y: s.cy + Y * s.R * k, z: Z, k };
}
function glow(ctx, x, y, r, color, alpha = 1) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color); g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.globalAlpha = alpha; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
}
function core(ctx, x, y, size = 13) {
  glow(ctx, x, y, size * 2.2, "rgba(45,212,191,.9)");
  ctx.fillStyle = "#0f766e"; ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(x - size, y - size, size * 2, size * 2, size * .55) : ctx.rect(x - size, y - size, size * 2, size * 2);
  ctx.fill();
  ctx.fillStyle = "#f3f1ea"; ctx.font = `bold ${Math.round(size * .9)}px system-ui, sans-serif`; ctx.textAlign = "center";
  ctx.fillText("VG", x, y + size * .33); ctx.textAlign = "start";
}
function dot(ctx, p, color, r = 3.4, shape = "circle") {
  const s = r * p.k; ctx.fillStyle = color; ctx.beginPath();
  if (shape === "square") ctx.rect(p.x - s, p.y - s, s * 2, s * 2);
  else if (shape === "db") ctx.ellipse(p.x, p.y, s * 1.2, s * .85, 0, 0, 7);
  else ctx.arc(p.x, p.y, s, 0, 7);
  ctx.fill();
}
function label(ctx, s, text, x, y, color = C.text, align = "start") {
  if (!s.labels) return;
  ctx.font = MONO; ctx.fillStyle = color; ctx.textAlign = align; ctx.fillText(text, x, y); ctx.textAlign = "start";
}
function line(ctx, a, b, color, w = 1, dash) {
  ctx.strokeStyle = color; ctx.lineWidth = w; if (dash) ctx.setLineDash(dash);
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.setLineDash([]); ctx.lineWidth = 1;
}
const lerpP = (a, b, k) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
function ring(ctx, s, r, color, tiltOff = 0, y = 0) {
  ctx.strokeStyle = color; ctx.beginPath();
  for (let i = 0; i <= 64; i++) {
    const t = (i / 64) * Math.PI * 2, p = proj({ ...s, tilt: s.tilt + tiltOff }, Math.cos(t) * r, y, Math.sin(t) * r);
    i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y);
  }
  ctx.stroke();
}
const sphere = (n) => Array.from({ length: n }, (_, i) => {
  const y = 1 - (i / (n - 1)) * 2, r = Math.sqrt(1 - y * y), t = i * 2.39996;
  return { x: Math.cos(t) * r, y, z: Math.sin(t) * r, i };
});

const SCENES = {
  // Features: systems on a turning globe, sessions travelling to them from Vaultgate.
  globe() {
    const KINDS = [["circle", C.teal], ["db", C.brass], ["square", C.red], ["circle", C.blue]];
    const NAMES = ["prod-db-01", "dc01", "fw-edge", "web-03", "core-sw1", "erp-app", "pay-db", "vpn-gw", "k8s-node4", "hr-sql"];
    const nodes = sphere(46).map((n) => ({ ...n, kind: KINDS[n.i % 4], name: n.i % 5 === 0 ? NAMES[(n.i / 5) % NAMES.length] : "" }));
    const pulses = [];
    return (ctx, s, dt) => {
      s.a += dt * 0.00012;
      for (const k of [1, 0.66]) ring(ctx, s, k, C.dim);
      if (Math.random() < dt / 260 && pulses.length < 9) pulses.push({ to: nodes[(Math.random() * nodes.length) | 0], t: 0 });
      for (const q of pulses) {
        const p = proj(s, q.to.x, q.to.y, q.to.z), c = { x: s.cx, y: s.cy };
        q.t += dt / 1400;
        line(ctx, c, p, `rgba(45,212,191,${(p.z < .2 ? .6 : .2) * Math.min(1, 2.2 - q.t)})`, p.z < .2 ? 1.4 : 1);
        const m = lerpP(c, p, Math.min(1, q.t)); ctx.fillStyle = "#e0f7f3"; ctx.beginPath(); ctx.arc(m.x, m.y, 2.2, 0, 7); ctx.fill();
        if (q.t > 1) { ctx.strokeStyle = `rgba(224,169,74,${Math.max(0, 2 - q.t)})`; ctx.beginPath(); ctx.arc(p.x, p.y, 4 + (q.t - 1) * 14, 0, 7); ctx.stroke(); }
      }
      for (let i = pulses.length - 1; i >= 0; i--) if (pulses[i].t > 2) pulses.splice(i, 1);
      for (const n of nodes.map((n) => ({ n, p: proj(s, n.x, n.y, n.z) })).sort((a, b) => b.p.z - a.p.z)) {
        ctx.globalAlpha = .25 + .75 * (1 - n.p.z) / 2; dot(ctx, n.p, n.n.kind[1], 3.4, n.n.kind[0]);
        if (n.n.name && n.p.z < -.35) label(ctx, s, n.n.name, n.p.x + 8, n.p.y + 4);
        ctx.globalAlpha = 1;
      }
      core(ctx, s.cx, s.cy);
    };
  },

  // Specifications: the appliance with its real ports on orbits, traffic going in and out.
  ports() {
    const orbits = [
      { r: .5, tilt: .95, speed: 1, color: C.teal, ports: ["443 HTTPS", "2200 SSH gateway"], inbound: true },
      { r: .85, tilt: .55, speed: -.7, color: C.brass, ports: ["22 SSH", "3389 RDP", "5900 VNC", "445 SMB", "636 LDAPS"] },
      { r: 1.18, tilt: 1.05, speed: .45, color: C.blue, ports: ["1433 SQL", "1521 Oracle", "5432 PostgreSQL", "6514 Syslog", "123 NTP"] },
    ];
    return (ctx, s, dt, now) => {
      s.a += dt * 0.0001;
      for (const o of orbits) {
        ring(ctx, s, o.r, "rgba(143,179,173,.13)", o.tilt);
        o.ports.forEach((name, i) => {
          const t = now * 0.00012 * o.speed + (i / o.ports.length) * Math.PI * 2;
          const p = proj({ ...s, tilt: s.tilt + o.tilt }, Math.cos(t) * o.r, 0, Math.sin(t) * o.r);
          const flow = (now / 1600 + i * .37) % 1, k = o.inbound ? 1 - flow : flow;
          const m = lerpP({ x: s.cx, y: s.cy }, p, k);
          line(ctx, { x: s.cx, y: s.cy }, p, `rgba(143,179,173,${p.z < 0 ? .16 : .06})`);
          ctx.fillStyle = o.color; ctx.globalAlpha = p.z < 0 ? .9 : .35; ctx.beginPath(); ctx.arc(m.x, m.y, 1.8, 0, 7); ctx.fill();
          dot(ctx, p, o.color, 4, "square"); ctx.globalAlpha = 1;
          if (p.z < .1) label(ctx, s, name, p.x + 9, p.y + 4, o.inbound ? C.teal : C.text);
        });
      }
      core(ctx, s.cx, s.cy);
      label(ctx, s, "inbound", s.cx - 26, s.cy + 34, "rgba(45,212,191,.8)");
    };
  },

  // Workflow: a request travelling through approval, checkout, the session, recording and the audit log.
  flow() {
    const steps = ["Request", "Approve", "Check out", "Session", "Record", "Audit"];
    const tokens = [];
    return (ctx, s, dt, now) => {
      s.a = Math.sin(now * 0.00018) * .25;
      const pts = steps.map((_, i) => { const u = i / (steps.length - 1); return proj(s, (u - .5) * 2.2, Math.sin(u * Math.PI) * -.45, Math.cos(u * Math.PI) * .35); });
      for (let i = 0; i < pts.length - 1; i++) line(ctx, pts[i], pts[i + 1], "rgba(143,179,173,.25)", 1.2, [4, 5]);
      if (Math.random() < dt / 900 && tokens.length < 4) tokens.push({ t: 0 });
      const lit = new Array(steps.length).fill(0);
      for (const tk of tokens) {
        tk.t += dt / 900;
        const seg = Math.min(steps.length - 1.001, tk.t), i = Math.floor(seg);
        const m = lerpP(pts[i], pts[i + 1], seg - i);
        glow(ctx, m.x, m.y, 12, "rgba(224,169,74,.8)");
        lit[Math.round(seg)] = Math.max(lit[Math.round(seg)], 1 - Math.abs(seg - Math.round(seg)) * 2);
      }
      for (let i = tokens.length - 1; i >= 0; i--) if (tokens[i].t > steps.length - 1) tokens.splice(i, 1);
      pts.forEach((p, i) => {
        glow(ctx, p.x, p.y, 22 * p.k, "rgba(45,212,191,.55)", .3 + lit[i] * .7);
        ctx.fillStyle = i === steps.length - 1 ? C.brass : C.teal; ctx.beginPath(); ctx.arc(p.x, p.y, 5.5 * p.k, 0, 7); ctx.fill();
        label(ctx, s, steps[i], p.x, p.y + 22 * p.k, C.text, "center");
      });
    };
  },

  // Platforms: three orbits of what Vaultgate manages, by kind.
  platforms() {
    const orbits = [
      { r: .5, tilt: .95, speed: 1.2, color: C.teal, items: ["Linux", "Windows", "AD", "Unix"] },
      { r: .84, tilt: .55, speed: -.8, color: C.brass, items: ["SQL Server", "Oracle", "MySQL", "PostgreSQL", "MariaDB"] },
      { r: 1.18, tilt: 1.0, speed: .5, color: C.red, items: ["Cisco IOS", "FortiGate", "PAN-OS", "Junos", "Arista", "F5", "Check Point", "MikroTik"] },
    ];
    return (ctx, s, dt, now) => {
      for (const o of orbits) {
        ring(ctx, s, o.r, "rgba(143,179,173,.14)", o.tilt);
        const placed = o.items.map((name, i) => {
          const t = now * 0.0001 * o.speed + (i / o.items.length) * Math.PI * 2;
          return { name, p: proj({ ...s, tilt: s.tilt + o.tilt }, Math.cos(t) * o.r, 0, Math.sin(t) * o.r) };
        }).sort((a, b) => b.p.z - a.p.z);
        for (const { name, p } of placed) {
          ctx.globalAlpha = .3 + .7 * (1 - p.z) / 2; dot(ctx, p, o.color, 4.2, o.color === C.brass ? "db" : o.color === C.red ? "square" : "circle");
          if (p.z < 0) label(ctx, s, name, p.x + 9, p.y + 4); ctx.globalAlpha = 1;
        }
      }
      core(ctx, s.cx, s.cy);
    };
  },

  // Security: layered shells around the vault; hostile traffic stops at the outer shell, approved sessions reach in.
  shield() {
    const layers = [["TLS 1.3", 1.15], ["MFA", .9], ["Policy", .68], ["AES-256-GCM", .46]];
    const parts = [];
    return (ctx, s, dt, now) => {
      s.a += dt * 0.00009;
      layers.forEach(([name, r], i) => {
        const g = ctx.createRadialGradient(s.cx, s.cy, s.R * r * .7, s.cx, s.cy, s.R * r);
        g.addColorStop(0, "rgba(45,212,191,0)"); g.addColorStop(1, `rgba(45,212,191,${.05 + i * .025})`);
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s.cx, s.cy, s.R * r, 0, 7); ctx.fill();
        ctx.strokeStyle = `rgba(45,212,191,${.22 + i * .08})`; ctx.beginPath(); ctx.arc(s.cx, s.cy, s.R * r, 0, 7); ctx.stroke();
        ring(ctx, s, r, `rgba(45,212,191,${.08 + i * .04})`, .9);
        const ang = -.9 + i * .55, x = s.cx + Math.cos(ang) * s.R * r, y = s.cy + Math.sin(ang) * s.R * r;
        ctx.fillStyle = i === 3 ? C.brass : C.teal; ctx.beginPath(); ctx.arc(x, y, 2.5, 0, 7); ctx.fill();
        label(ctx, s, name, x + 8, y + 4, i === 3 ? C.brass : C.text);
      });
      if (Math.random() < dt / 500 && parts.length < 14) {
        const a = Math.random() * Math.PI * 2, ok = Math.random() < .45;
        parts.push({ a, t: 0, ok });
      }
      for (const q of parts) {
        q.t += dt / 2200;
        const stopAt = q.ok ? 1 : .38, k = q.ok ? q.t : Math.min(q.t, stopAt) - Math.max(0, q.t - stopAt) * .8;
        const r = 1.7 - k * 1.7;
        const p = proj(s, Math.cos(q.a) * r, Math.sin(q.a * 1.7) * .3 * r, Math.sin(q.a) * r);
        ctx.fillStyle = q.ok ? C.teal : C.red; ctx.globalAlpha = Math.max(0, 1 - Math.max(0, q.t - (q.ok ? .9 : .5)) * 3);
        ctx.beginPath(); ctx.arc(p.x, p.y, 2.6, 0, 7); ctx.fill();
        if (!q.ok && Math.abs(q.t - stopAt) < .06) glow(ctx, p.x, p.y, 16, "rgba(248,113,113,.8)");
        ctx.globalAlpha = 1;
      }
      for (let i = parts.length - 1; i >= 0; i--) if (parts[i].t > 1.3) parts.splice(i, 1);
      core(ctx, s.cx, s.cy, 12);
    };
  },

  // Compliance: the audit log as a hash chain, each new event sealed to the one before.
  chain() {
    const STD = ["ISO 27001", "SOC 2", "PCI DSS", "NIST 800-53", "DPDP"];
    let shift = 0;
    const hex = (i) => ((i * 2654435761) >>> 0).toString(16).padStart(8, "0").slice(0, 6);
    return (ctx, s, dt, now) => {
      shift += dt / 2600;
      s.a = -.55 + Math.sin(now * .00015) * .12;
      const n = 7, base = Math.floor(shift), f = shift - base;
      const boxes = [];
      for (let i = 0; i < n; i++) {
        const u = i - f, x = (u - (n - 1) / 2) * .36 + .15;
        boxes.push({ id: base + i, p: proj(s, x, 0, 0), u });
      }
      for (let i = 0; i < n - 1; i++) line(ctx, boxes[i].p, boxes[i + 1].p, `rgba(224,169,74,${.25 + .5 * (i === n - 2 ? 1 - f : 1)})`, 1.5);
      for (const b of boxes) {
        const w = 26 * b.p.k, alpha = clamp(1 - Math.abs(b.u - (n - 1) / 2) / ((n - 1) / 2), 0, 1);
        ctx.globalAlpha = .2 + .8 * alpha;
        ctx.fillStyle = "rgba(15,118,110,.35)"; ctx.strokeStyle = C.teal; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.rect(b.p.x - w, b.p.y - w * .62, w * 2, w * 1.24); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(b.p.x - w, b.p.y - w * .62); ctx.lineTo(b.p.x - w * .7, b.p.y - w * .95); ctx.lineTo(b.p.x + w * 1.3, b.p.y - w * .95); ctx.lineTo(b.p.x + w, b.p.y - w * .62); ctx.stroke();
        label(ctx, s, `#${hex(b.id)}`, b.p.x, b.p.y + 4, C.text, "center");
        ctx.globalAlpha = 1;
      }
      const last = boxes[n - 1];
      glow(ctx, last.p.x, last.p.y, 34, "rgba(45,212,191,.6)", Math.max(0, 1 - f * 2));
      STD.forEach((name, i) => {
        const t = now * .00011 + i / STD.length * Math.PI * 2;
        const p = proj(s, Math.cos(t) * 1.1, -.7 + Math.sin(t * 2) * .05, Math.sin(t) * .5);
        ctx.globalAlpha = .4 + .6 * (1 - p.z) / 2; label(ctx, s, name, p.x, p.y, C.brass, "center"); ctx.globalAlpha = 1;
      });
    };
  },

  // Deployment: your data centre (primary, standby, witness) and Vaultgate Cloud reached by an outbound connector.
  sites() {
    const dc = [["Primary", -.75, -.25, 0], ["Standby", -1.05, .3, .2], ["Witness", -.45, .35, -.2]];
    return (ctx, s, dt, now) => {
      s.a = Math.sin(now * .00016) * .35;
      const P = dc.map(([n, x, y, z]) => ({ n, p: proj(s, x, y, z) }));
      const cloud = proj(s, .85, -.15, 0), conn = proj(s, .1, .45, .1);
      for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) line(ctx, P[i].p, P[j].p, "rgba(143,179,173,.3)");
      const beat = (now / 1100) % 1;
      for (const [a, b] of [[0, 1], [0, 2]]) { const m = lerpP(P[a].p, P[b].p, beat); glow(ctx, m.x, m.y, 8, "rgba(45,212,191,.9)"); }
      line(ctx, conn, cloud, "rgba(224,169,74,.55)", 1.5, [6, 6]);
      const out = (now / 1500) % 1, m = lerpP(conn, cloud, out);
      glow(ctx, m.x, m.y, 10, "rgba(224,169,74,.9)");
      ctx.strokeStyle = "rgba(143,179,173,.18)"; ctx.setLineDash([3, 5]);
      ctx.beginPath(); ctx.ellipse(proj(s, -.75, .1, 0).x, proj(s, -.75, .1, 0).y, s.R * .62, s.R * .55, 0, 0, 7); ctx.stroke(); ctx.setLineDash([]);
      P.forEach(({ n, p }, i) => { glow(ctx, p.x, p.y, 18, i ? "rgba(147,197,253,.5)" : "rgba(45,212,191,.7)"); dot(ctx, p, i === 0 ? C.teal : C.blue, 5, "square"); label(ctx, s, n, p.x + 10, p.y + 4); });
      dot(ctx, conn, C.brass, 4.5); label(ctx, s, "connector", conn.x + 9, conn.y + 4, C.brass);
      core(ctx, cloud.x, cloud.y, 14); label(ctx, s, "Vaultgate Cloud", cloud.x, cloud.y + 34, C.text, "center");
      const lbl = proj(s, -.75, -.7, 0); label(ctx, s, "your data centre", lbl.x, lbl.y, "rgba(201,220,216,.7)", "center");
    };
  },

  // Knowledge Base: topics linked to each other, a highlight travelling along the links.
  graph(topics = ["Install", "Setup", "Users", "Policies", "Rotation", "Sessions", "Recording", "Backup", "Failover", "Updates", "Recovery kit", "API", "Connectors", "Audit"]) {
    const nodes = sphere(topics.length).map((n, i) => ({ ...n, name: topics[i] }));
    const edges = [];
    nodes.forEach((a, i) => nodes.map((b, j) => ({ j, d: (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2 })).sort((p, q) => p.d - q.d).slice(1, 3).forEach(({ j }) => { if (i < j) edges.push([i, j]); }));
    let walk = { e: 0, t: 0 };
    return (ctx, s, dt) => {
      s.a += dt * .00011;
      const P = nodes.map((n) => proj(s, n.x, n.y, n.z));
      for (const [i, j] of edges) line(ctx, P[i], P[j], `rgba(143,179,173,${P[i].z + P[j].z < 0 ? .3 : .1})`);
      walk.t += dt / 900;
      if (walk.t > 1) walk = { e: (Math.random() * edges.length) | 0, t: 0 };
      const [i, j] = edges[walk.e] || [0, 1], m = lerpP(P[i], P[j], walk.t);
      glow(ctx, m.x, m.y, 12, "rgba(224,169,74,.85)");
      nodes.map((n, k) => ({ n, p: P[k] })).sort((a, b) => b.p.z - a.p.z).forEach(({ n, p }) => {
        ctx.globalAlpha = .3 + .7 * (1 - p.z) / 2; dot(ctx, p, C.teal, 4.2);
        if (p.z < .15) label(ctx, s, n.name, p.x + 9, p.y + 4); ctx.globalAlpha = 1;
      });
    };
  },

  // FAQ: questions that light up as answered.
  answers() {
    const nodes = sphere(26);
    const done = new Map();
    return (ctx, s, dt, now) => {
      s.a += dt * .0001;
      if (Math.random() < dt / 400) done.set((Math.random() * nodes.length) | 0, now);
      for (const n of nodes.map((n) => ({ n, p: proj(s, n.x, n.y, n.z) })).sort((a, b) => b.p.z - a.p.z)) {
        const at = done.get(n.n.i), age = at ? (now - at) / 1000 : 9, on = age < 2.5;
        ctx.globalAlpha = .3 + .7 * (1 - n.p.z) / 2;
        if (on) glow(ctx, n.p.x, n.p.y, 18 * n.p.k, "rgba(45,212,191,.8)", 1 - age / 2.5);
        ctx.font = `bold ${Math.round(13 * n.p.k)}px system-ui, sans-serif`; ctx.textAlign = "center";
        ctx.fillStyle = on ? C.teal : C.brass; ctx.fillText(on ? "✓" : "?", n.p.x, n.p.y + 4); ctx.textAlign = "start";
        ctx.globalAlpha = 1;
      }
      core(ctx, s.cx, s.cy, 11);
    };
  },

  // Releases: versions along a helix, the newest at the front.
  helix() {
    const versions = Array.from({ length: 24 }, (_, i) => `0.1.0-${74 - i}`).filter((v) => v !== "0.1.0-73");
    return (ctx, s, dt, now) => {
      const turn = now * .00025;
      const pts = versions.map((v, i) => {
        const t = i * .55 + turn, y = -.8 + i * .075;
        return { v, i, p: proj({ ...s, a: 0 }, Math.cos(t) * .7, y, Math.sin(t) * .7) };
      });
      for (let i = 0; i < pts.length - 1; i++) line(ctx, pts[i].p, pts[i + 1].p, "rgba(143,179,173,.18)");
      pts.slice().sort((a, b) => b.p.z - a.p.z).forEach(({ v, i, p }) => {
        ctx.globalAlpha = clamp(1 - i / pts.length, .15, 1) * (.4 + .6 * (1 - p.z) / 2);
        if (i === 0) glow(ctx, p.x, p.y, 22, "rgba(224,169,74,.9)");
        dot(ctx, p, i === 0 ? C.brass : C.teal, i === 0 ? 5.5 : 3.6);
        if (i < 8 && p.z < .3) label(ctx, s, v, p.x + 10, p.y + 4, i === 0 ? C.brass : C.text);
        ctx.globalAlpha = 1;
      });
    };
  },

  // Contact: a message from you reaching our team, and the reply.
  contact() {
    const stars = sphere(40);
    return (ctx, s, dt, now) => {
      s.a += dt * .00008;
      for (const n of stars) { const p = proj(s, n.x * 1.2, n.y * 1.2, n.z * 1.2); ctx.globalAlpha = .15 + .4 * (1 - p.z) / 2; dot(ctx, p, C.blue, 1.6); }
      ctx.globalAlpha = 1;
      const you = { x: s.cx - s.R * .8, y: s.cy + s.R * .25 }, us = { x: s.cx + s.R * .7, y: s.cy - s.R * .2 };
      ctx.strokeStyle = "rgba(224,169,74,.45)"; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(you.x, you.y);
      ctx.quadraticCurveTo(s.cx, s.cy - s.R * .9, us.x, us.y); ctx.stroke(); ctx.lineWidth = 1;
      const k = (now / 2200) % 2, fwd = k < 1, u = fwd ? k : 2 - k;
      const q = { x: (1 - u) ** 2 * you.x + 2 * (1 - u) * u * s.cx + u * u * us.x, y: (1 - u) ** 2 * you.y + 2 * (1 - u) * u * (s.cy - s.R * .9) + u * u * us.y };
      glow(ctx, q.x, q.y, 12, fwd ? "rgba(224,169,74,.95)" : "rgba(45,212,191,.95)");
      glow(ctx, you.x, you.y, 20, "rgba(224,169,74,.7)"); dot(ctx, { ...you, k: 1 }, C.brass, 6);
      label(ctx, s, "you", you.x, you.y + 26, C.text, "center");
      core(ctx, us.x, us.y, 14); label(ctx, s, "our team", us.x, us.y + 34, C.text, "center");
    };
  },

  // Privacy: data moving inside your network's boundary, and staying there.
  contained() {
    const parts = Array.from({ length: 34 }, () => ({ a: Math.random() * 7, b: Math.random() * 7, r: .3 + Math.random() * .55, v: .4 + Math.random() }));
    return (ctx, s, dt, now) => {
      s.a += dt * .0001;
      ring(ctx, s, 1, "rgba(45,212,191,.35)"); ring(ctx, s, 1, "rgba(45,212,191,.22)", Math.PI / 2); ring(ctx, s, 1, "rgba(45,212,191,.15)", Math.PI / 4);
      for (const q of parts) {
        const t = now * .0004 * q.v;
        const p = proj(s, Math.cos(q.a + t) * q.r, Math.sin(q.b + t * .7) * q.r * .8, Math.sin(q.a + t) * q.r);
        ctx.globalAlpha = .35 + .65 * (1 - p.z) / 2; dot(ctx, p, C.teal, 2.4);
      }
      ctx.globalAlpha = 1;
      const tries = (now / 3000) % 1, edge = proj(s, Math.min(1, .4 + tries * 1.2) * 1, 0, 0);
      dot(ctx, edge, C.brass, 3.2);
      if (tries > .5) glow(ctx, edge.x, edge.y, 20, "rgba(224,169,74,.7)", 1 - (tries - .5) * 2);
      label(ctx, s, "your network", s.cx, s.cy - s.R - 10, "rgba(201,220,216,.75)", "center");
      core(ctx, s.cx, s.cy, 11);
    };
  },

  // Terms: the licence, signed.
  signed() {
    return (ctx, s, dt, now) => {
      const a = Math.sin(now * .0003) * .35;
      for (let i = 2; i >= 0; i--) {
        const q = { ...s, a: a + i * .08 }, o = i * .12;
        const c = [[-.55, -.75], [.55, -.75], [.55, .75], [-.55, .75]].map(([x, y]) => proj(q, x + o, y + o, -o));
        ctx.fillStyle = `rgba(15,30,32,${.85 - i * .2})`; ctx.strokeStyle = `rgba(143,179,173,${.4 - i * .1})`;
        ctx.beginPath(); c.forEach((p, k) => (k ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath(); ctx.fill(); ctx.stroke();
        if (i === 0) for (let l = 0; l < 7; l++) line(ctx, proj(q, -.4, -.5 + l * .14, 0), proj(q, l % 3 === 2 ? .1 : .4, -.5 + l * .14, 0), "rgba(201,220,216,.25)");
      }
      const seal = proj({ ...s, a }, .3, .5, 0);
      glow(ctx, seal.x, seal.y, 24, "rgba(224,169,74,.6)", .6 + .4 * Math.sin(now * .003));
      core(ctx, seal.x, seal.y, 11);
    };
  },

  // Page not found: one node adrift from the network, trying to reconnect.
  lost() {
    const nodes = sphere(22);
    return (ctx, s, dt, now) => {
      s.a += dt * .0001;
      const P = nodes.map((n) => proj(s, n.x * .7, n.y * .7, n.z * .7));
      P.forEach((p, i) => { if (i) line(ctx, p, P[(i * 7) % P.length], "rgba(143,179,173,.12)"); ctx.globalAlpha = .4 + .6 * (1 - p.z) / 2; dot(ctx, p, C.teal, 3); ctx.globalAlpha = 1; });
      const drift = { x: s.cx + s.R * (1.05 + Math.sin(now * .0007) * .08), y: s.cy - s.R * (.55 + Math.cos(now * .0005) * .08), k: 1 };
      line(ctx, P[0], drift, `rgba(248,113,113,${.3 + .3 * Math.sin(now * .004)})`, 1.2, [3, 6]);
      glow(ctx, drift.x, drift.y, 16, "rgba(248,113,113,.7)"); dot(ctx, drift, C.red, 5);
      label(ctx, s, "404", drift.x + 12, drift.y + 4, C.red);
    };
  },
};

function startScene(canvas) {
  const make = SCENES[canvas.dataset.scene];
  if (!make) return;
  const ctx = canvas.getContext("2d"), draw = make();
  const s = { a: 0, tilt: .35, cx: 0, cy: 0, R: 1, labels: true };
  let last = 0, visible = true, raf = 0;
  const size = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2), w = canvas.clientWidth, h = canvas.clientHeight;
    canvas.width = w * dpr; canvas.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    Object.assign(s, { cx: w * .55, cy: h * .52, R: Math.min(w, h) * .4, labels: w > 520, w, h });
  };
  const tick = (now) => {
    raf = 0;
    const dt = Math.min(64, now - (last || now)); last = now;
    ctx.clearRect(0, 0, s.w, s.h);
    glow(ctx, s.cx, s.cy, s.R * 1.3, "rgba(45,212,191,.14)");
    draw(ctx, s, still ? 0 : dt, still ? 4000 : now);
    if (visible && !still && !document.hidden) raf = requestAnimationFrame(tick);
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
  size();
  addEventListener("resize", () => { size(); kick(); });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) kick(); }).observe(canvas);
  document.addEventListener("visibilitychange", () => { if (!document.hidden && visible) kick(); });
  kick();
}
document.querySelectorAll("canvas.scene").forEach(startScene);

// ------------------------------------------------------------------ every page: reveal, counters, card tilt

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
      const [, pre, num, post] = m, end = Number(num), t0 = performance.now();
      const step = (now) => {
        const k = Math.min(1, (now - t0) / 1200);
        el.textContent = `${pre}${Math.round(end * (1 - Math.pow(1 - k, 3)))}${post}`;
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
      card.addEventListener("pointerleave", () => { card.style.setProperty("--ty", "0deg"); card.style.setProperty("--tx", "0deg"); });
    });
  }
}
