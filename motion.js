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
const smooth = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };

// ------------------------------------------------------------------ the vault door (WebGL)

const VAULT_SHADER = `
precision highp float;
uniform vec2 uRes; uniform vec2 uCam; uniform float uDial, uHandle, uBolt, uOpen, uGlow, uLights, uShow;
uniform sampler2D uRoom;  // the room behind the door, drawn once on a canvas
#define PI 3.14159265
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
float sdCyl(vec3 p, float r, float h){ vec2 d = abs(vec2(length(p.xy), p.z)) - vec2(r, h); return min(max(d.x, d.y), 0.) + length(max(d, 0.)); }
float sdBox(vec3 p, vec3 b){ vec3 q = abs(p) - b; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.); }
float sdCap(vec3 p, vec3 a, vec3 b, float r){ vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h) - r; }
float sdTor(vec3 p, float R, float r){ return length(vec2(length(p.xy) - R, p.z)) - r; }
vec2 polar(vec2 p, float n){ float s = 2. * PI / n; float k = floor(atan(p.y, p.x) / s + .5); return rot(-k * s) * p; }
const float HX = 0.86;  // the hinge is on the right: the door swings open from left to right
const vec2 DIAL = vec2(-0.40, 0.40);
vec3 doorSpace(vec3 p){ vec3 q = p; q.xz = rot(uOpen) * (p.xz - vec2(HX, 0.)) + vec2(HX, 0.); return q; }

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
  vec3 c = mix(vec3(.006, .009, .02), vec3(.025, .045, .09), r.y * .5 + .5);
  c += vec3(1., .93, .82) * pow(max(dot(r, normalize(vec3(-.55, .75, .6))), 0.), 22.) * 5.5;
  c += vec3(1., .93, .82) * pow(max(dot(r, normalize(vec3(-.55, .75, .6))), 0.), 4.) * .25;
  c += vec3(.45, .62, 1.) * pow(max(dot(r, normalize(vec3(.9, .05, .35))), 0.), 10.) * 1.1;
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
    if (p.z < -.5 && rr < .9) {  // the inside of the vault: a room, seen through the opening like a window onto a deeper wall
      vec3 pd = ro + rd * ((-1.4 - ro.z) / rd.z);
      vec3 room = pow(texture2D(uRoom, pd.xy / 2.6 + .5).rgb, vec3(2.2));
      col = mix(vec3(.012, .02, .045), room * 1.9, uShow) + vec3(1., .72, .32) * smoothstep(.9, 0., rr) * uGlow * .025;
    } else {
      float brush = .5 + .5 * sin(rr * 160. + sin(atan(p.y, p.x) * 3.) * 2.);
      col = metal(vec3(.2, .23, .3) * (.9 + .1 * brush), .32, n, v, l, occ, sh);
    }
  } else if (h.y < 2.5) {  // brushed, blued steel: fine concentric grain
    float rr = length(q.xy);
    float grain = .5 + .5 * sin(rr * 210. + 1.3) * .6 + .2 * sin(rr * 31.);
    vec3 base = mix(vec3(.11, .16, .27), vec3(.18, .25, .38), grain);
    col = metal(base, .2 + .08 * grain, n, v, l, occ, sh);
    col *= .9 + .1 * smoothstep(.83, .78, rr);
    col += vec3(1., .72, .3) * uLights * (smoothstep(.022, .0, abs(rr - .72)) + smoothstep(.016, .0, abs(rr - .47)) * .8) * 1.4;  // the grooves light up as it unlocks
  } else if (h.y < 3.5) {
    col = metal(vec3(.95, .68, .3), .2, n, v, l, occ, sh) + vec3(1., .66, .24) * uLights * .55;
  } else if (h.y < 4.5) {  // the hub: teal enamel with the cream VG mark and its brass dot
    vec3 nl = n; nl.xz = rot(uOpen) * nl.xz;
    if (nl.z > .85) {
      vec2 u = q.xy / .15 * 60. * vec2(1., -1.) + 60.;
      float m = mark(u), dot1 = length(u - vec2(76., 60.)) - 5.;
      vec3 enamel = metal(vec3(.04, .1, .24), .12, n, v, l, occ, sh) + vec3(.02, .06, .16) * .5;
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
    col = mix(col, vec3(1., .85, .5), smoothstep(.012, .0, abs(dp.y)) * step(0., dp.x) * step(rr, .06));
  }
  col = col * 1.15 / (1. + col * .75);  // filmic roll-off
  col = pow(col, vec3(.4545));
  gl_FragColor = vec4(col, 1.);
}`;

// The room behind the vault door: a server room seen down its length, with the organisation's infrastructure on the far wall.
// Drawn on a canvas once (no libraries, no images) and read by the shader.
function drawRoom(N) {
  const c = document.createElement("canvas"); c.width = c.height = N;
  const x = c.getContext("2d");
  const gold = "#d9b86a", blue = "#6fa8ff", S = N / 1024;
  x.scale(S, S);
  // walls, ceiling and floor drawn in perspective toward a far wall
  const g = x.createLinearGradient(0, 0, 0, 1024);
  g.addColorStop(0, "#050c1a"); g.addColorStop(.46, "#0a1830"); g.addColorStop(.5, "#0a1830"); g.addColorStop(1, "#050c19");
  x.fillStyle = g; x.fillRect(0, 0, 1024, 1024);
  const W = { l: 300, r: 724, t: 340, b: 600 };  // the far wall
  const quad = (pts, fill) => { x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); x.fillStyle = fill; x.fill(); };
  quad([[0, 0], [W.l, W.t], [W.r, W.t], [1024, 0]], "#0a1a32");  // ceiling
  quad([[0, 1024], [W.l, W.b], [W.r, W.b], [1024, 1024]], "#10264a");  // floor
  quad([[0, 0], [W.l, W.t], [W.l, W.b], [0, 1024]], "#0c1d3c");  // left wall
  quad([[1024, 0], [W.r, W.t], [W.r, W.b], [1024, 1024]], "#0c1d3c");  // right wall
  quad([[W.l, W.t], [W.r, W.t], [W.r, W.b], [W.l, W.b]], "#12306a");  // the far wall
  // floor lines and ceiling lights
  x.strokeStyle = "rgba(111,168,255,.22)"; x.lineWidth = 2;
  for (let i = 0; i <= 8; i++) { const fx = W.l + (W.r - W.l) * i / 8; x.beginPath(); x.moveTo(fx, W.b); x.lineTo(512 + (fx - 512) * 3.2, 1024); x.stroke(); }
  for (let i = 1; i <= 5; i++) { const k = Math.pow(i / 5, 1.8), fy = W.b + (1024 - W.b) * k; x.beginPath(); x.moveTo(W.l - (W.l) * k, fy); x.lineTo(W.r + (1024 - W.r) * k, fy); x.stroke(); }
  for (let i = 0; i < 3; i++) {
    const k = i / 3 + .12, y0 = W.t * (1 - k) + 6, hw = 60 + 160 * (1 - k) * (1 - k);
    x.fillStyle = "rgba(235,242,255,.9)"; x.shadowColor = "#cfe0ff"; x.shadowBlur = 26;
    x.fillRect(512 - hw, y0 * .55 + 12 + i * 22, hw * 2, 9); x.shadowBlur = 0;
  }
  // racks along both walls, with their lights
  const rack = (side, depth) => {
    const k = depth / 4, edge = side < 0 ? 0 : 1024, far = side < 0 ? W.l : W.r;
    const x0 = edge + (far - edge) * k, x1 = edge + (far - edge) * (k + .23);
    const top0 = 0 + W.t * k, top1 = W.t * (k + .23), bot0 = 1024 - (1024 - W.b) * k, bot1 = 1024 - (1024 - W.b) * (k + .23);
    const inset = (v, a, b) => a + (b - a) * v;
    quad([[x0, top0 + (bot0 - top0) * .1], [x1, top1 + (bot1 - top1) * .1], [x1, bot1], [x0, bot0]], "#142c58");
    for (let r = 0; r < 9; r++) {
      const v = .16 + r * .09;
      const ya = inset(v, top0, bot0), yb = inset(v, top1, bot1), n = 3 + (r % 2);
      for (let d = 0; d < n; d++) {
        const u = (d + .5) / n, px = inset(u, x0, x1), py = inset(u, ya, yb);
        x.fillStyle = (r + d + depth) % 3 ? blue : gold; x.globalAlpha = .9; x.shadowColor = x.fillStyle; x.shadowBlur = 8;
        x.fillRect(px - 4, py - 3, 8, 6);
      }
      x.shadowBlur = 0; x.globalAlpha = 1;
      x.strokeStyle = "rgba(111,168,255,.28)"; x.lineWidth = 1.5; x.beginPath(); x.moveTo(x0, ya); x.lineTo(x1, yb); x.stroke();
    }
  };
  for (let d = 3; d >= 0; d--) { rack(-1, d); rack(1, d); }
  // the far wall's screen: Organization Infrastructure, with six kinds of system
  const sx = 262, sy = 352, sw = 500, sh = 196;
  x.fillStyle = "#06122a"; x.strokeStyle = "rgba(217,184,106,.7)"; x.lineWidth = 3; x.shadowColor = "rgba(111,168,255,.7)"; x.shadowBlur = 30;
  x.beginPath(); x.roundRect(sx, sy, sw, sh, 10); x.fill(); x.stroke(); x.shadowBlur = 0;
  x.fillStyle = "#eaf0fb"; x.font = "600 31px Inter, system-ui, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle";
  x.fillText("Organization Infrastructure", 512, sy + 32);
  const ICONS = [["Servers", "M4 4h16v6H4zM4 14h16v6H4zM8 7h.01M8 17h.01"], ["Network", "M12 7.5v4.5M12 12L6 16.5M12 12l6 4.5M12 3a2.5 2.5 0 1 0 .01 0M5 17a2.5 2.5 0 1 0 .01 0M19 17a2.5 2.5 0 1 0 .01 0"],
    ["Endpoints", "M3 4h18v12H3zM8 20h8M12 16v4"], ["Applications", "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"],
    ["Databases", "M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"],
    ["Cloud", "M7 18a4 4 0 0 1-.5-8A6 6 0 0 1 18 9.5a4 4 0 0 1 0 8.5z"]];
  ICONS.forEach(([label, path], i) => {
    const cx = sx + 50 + i * 80, cy = sy + 110;
    x.fillStyle = "rgba(20,44,88,.9)"; x.strokeStyle = "rgba(111,168,255,.5)"; x.lineWidth = 1.5;
    x.beginPath(); x.roundRect(cx - 31, cy - 33, 62, 62, 9); x.fill(); x.stroke();
    x.save(); x.translate(cx - 19, cy - 28); x.scale(1.6, 1.6);
    x.strokeStyle = gold; x.lineWidth = 1.5; x.lineCap = x.lineJoin = "round"; x.stroke(new Path2D(path)); x.restore();
    x.fillStyle = "#b9c7df"; x.font = "500 14px Inter, system-ui, sans-serif"; x.fillText(label, cx, cy + 44);
  });
  // a desk with screens below it
  quad([[392, W.b - 34], [632, W.b - 34], [650, W.b], [374, W.b]], "#102a52");
  [[418, 0], [488, 1], [558, 0]].forEach(([mx, k]) => { x.fillStyle = k ? "#dfeaff" : "#7fb2ff"; x.shadowColor = "#7fb2ff"; x.shadowBlur = 14; x.fillRect(mx, W.b - 58, 48, 24); });
  x.shadowBlur = 0;
  // soft light from the ceiling and a vignette, so the room falls away from the door
  const v = x.createRadialGradient(512, 520, 120, 512, 520, 560);
  v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(2,6,14,.55)");
  x.fillStyle = v; x.fillRect(0, 0, 1024, 1024);
  return c;
}

function vaultDoor(canvas, hero) {
  const gl = canvas.getContext("webgl", { premultipliedAlpha: true, antialias: false, alpha: true });
  if (!gl) return false;
  const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn("vault shader:", gl.getShaderInfoLog(s)); return null; } return s; };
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
  const U = Object.fromEntries(["uRes", "uCam", "uDial", "uHandle", "uBolt", "uOpen", "uGlow", "uLights", "uShow", "uRoom"].map((n) => [n, gl.getUniformLocation(prog, n)]));
  // the room behind the door: drawn once, then sampled by the shader
  const tex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, drawRoom(1024));
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.uniform1i(U.uRoom, 0);

  const YAW = -0.3, PITCH = 0.12;
  const cam = { yaw: YAW, pitch: PITCH, ty: YAW, tp: PITCH };
  // away: 1 = the pointer is far from the door (open), 0 = right on it (shut and bolted)
  const door = { away: 1, target: 1 };
  let scroll = 0, start = performance.now(), last = 0, raf = 0, visible = true;
  const params = new URLSearchParams(location.search);
  const preview = Number(params.get("vault-t")) || 0;  // ?vault-t=3 shows the door three seconds into its opening
  // On a phone there is no pointer to follow: the vault starts open, a tap locks it, and another tap unlocks and opens it.
  // (?vault-touch=1 tries this on a computer, ?vault-touch=1&vault-locked=1 starts it locked.)
  const touch = !finePointer || params.get("vault-touch") === "1";
  const lock = { prog: params.get("vault-locked") === "1" ? 0 : 1, target: params.get("vault-locked") === "1" ? 0 : 1 };  // 1 = open, 0 = locked
  const hint = document.querySelector("[data-vault-hint]");
  const size = () => {
    const dpr = Math.min(devicePixelRatio || 1, finePointer ? 1.75 : 1.25);
    canvas.width = Math.round(canvas.clientWidth * dpr);
    canvas.height = Math.round(canvas.clientHeight * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  const frame = (now) => {
    raf = 0;
    const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
    const t = still ? 99 : (now - start) / 1000 + preview;
    // the pointer sets where the camera wants to be; it follows with a short, steady lag
    const k = 1 - Math.exp(-dt * 7);
    cam.yaw += (cam.ty - cam.yaw) * k; cam.pitch += (cam.tp - cam.pitch) * k;
    door.away += (door.target - door.away) * (1 - Math.exp(-dt * 4.5));
    // the opening on load, then the pointer: the nearer it comes, the further the door shuts, and it bolts when shut
    let unbolt, open, lights, dial, handle;
    const a = door.away;
    if (touch) {  // one progress value runs both ways: unlock (lights, handwheel, bolts), then swing open; closing is the reverse
      const p = lock.prog = still ? lock.target : lock.prog + clamp(lock.target - lock.prog, -dt / 2.4, dt / 2.4);
      unbolt = span(p, 0.12, 0.38); open = span(p, 0.38, 1) * 0.98;
      lights = span(p, 0, 0.3) * (1 - 0.6 * span(p, 0.55, 1)) * (0.8 + 0.2 * Math.sin(now / 200));
      dial = p * Math.PI * 5.2; handle = span(p, 0.1, 0.4) * Math.PI / 2;
    } else {
      // the opening on load, then the pointer: the nearer it comes, the further the door shuts, and it bolts when shut
      const intro = span(t, 2.7, 5.0), lockOff = span(t, 2.0, 2.8);
      unbolt = Math.min(lockOff, smooth(0.04, 0.3, a));
      open = intro * a * 0.98 + scroll * 0.2 * a;
      // the lights come on in the door's grooves and brass as it unlocks, ease off once it is open
      lights = span(t, 0.9, 2.1) * (1 - 0.6 * span(t, 3.0, 5.0)) * (0.8 + 0.2 * Math.sin(t * 5)) * smooth(0.04, 0.3, a);
      dial = span(t, 0.2, 1.8) * Math.PI * 5.2 + (1 - a) * Math.PI * 1.5;
      handle = span(t, 1.3, 2.3) * Math.PI / 2 * smooth(0.02, 0.35, a);
    }
    gl.uniform2f(U.uRes, canvas.width, canvas.height);
    gl.uniform2f(U.uCam, cam.yaw, cam.pitch);
    gl.uniform1f(U.uDial, dial);
    gl.uniform1f(U.uHandle, handle);
    gl.uniform1f(U.uBolt, 0.07 * (1 - unbolt));
    gl.uniform1f(U.uOpen, open);
    gl.uniform1f(U.uGlow, clamp(open * 1.7, 0, 1.2));
    gl.uniform1f(U.uLights, lights);
    gl.uniform1f(U.uShow, smooth(0.03, 0.6, open));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const settling = Math.abs(cam.ty - cam.yaw) + Math.abs(cam.tp - cam.pitch) + Math.abs(door.target - door.away) > 0.0005;
    if (visible && !still && (touch ? lock.prog !== lock.target : (t < 5.2 || settling))) raf = requestAnimationFrame(frame);
  };
  const kick = () => { if (!raf && visible) raf = requestAnimationFrame(frame); };
  size();
  canvas.classList.add("on");
  addEventListener("resize", () => { size(); kick(); });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; kick(); }).observe(canvas);
  if (touch) {
    canvas.removeAttribute("aria-hidden");
    canvas.setAttribute("role", "button"); canvas.tabIndex = 0;
    const say = () => {
      const open = lock.target === 1;
      canvas.setAttribute("aria-label", open ? "Vault door, open. Tap to lock it." : "Vault door, locked. Tap to unlock and open it.");
      if (hint) { hint.hidden = false; hint.textContent = open ? "Tap the vault to lock it" : "Tap the vault to unlock it"; }
    };
    const toggle = () => { lock.target = lock.target === 1 ? 0 : 1; say(); kick(); };
    canvas.addEventListener("click", toggle);
    canvas.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); } });
    canvas.style.cursor = "pointer";
    say();
  } else if (!still) {
    // Turn the door's face toward the pointer: the offset from the door's own centre, over half the hero, sets the angle.
    hero.addEventListener("pointermove", (e) => {
      const r = canvas.getBoundingClientRect(), hr = hero.getBoundingClientRect();
      const x = clamp((e.clientX - (r.left + r.width / 2)) / (hr.width / 2), -1, 1);
      const y = clamp((e.clientY - (r.top + r.height / 2)) / (hr.height / 2), -1, 1);
      cam.ty = YAW + x * 0.5; cam.tp = PITCH - y * 0.32;
      // distance from the door's centre, in door widths: within about half a door it is shut
      const d = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2)) / r.width;
      door.target = smooth(0.22, 0.85, d);
      kick();
    });
    hero.addEventListener("pointerleave", () => { cam.ty = YAW; cam.tp = PITCH; door.target = 1; kick(); });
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

const C = { teal: "#d9b86a", brass: "#8fb0e6", red: "#f87171", blue: "#93c5fd", text: "#c8d3e6", dim: "rgba(143,160,189,.16)" };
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
  glow(ctx, x, y, size * 2.2, "rgba(217,184,106,.9)");
  ctx.fillStyle = "#0e2a52"; ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(x - size, y - size, size * 2, size * 2, size * .55) : ctx.rect(x - size, y - size, size * 2, size * 2);
  ctx.fill();
  ctx.fillStyle = "#f3dc9c"; ctx.font = `bold ${Math.round(size * .9)}px system-ui, sans-serif`; ctx.textAlign = "center";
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

// --- shared drawing: depth-faded wireframes, curved paths with comet trails, ripples and labelled pills
const depthAlpha = (z, r = 1) => .18 + .82 * clamp((1 - z / r) / 2, 0, 1);
function wireSphere(ctx, s, r, alpha, rgb = "217,184,106", lat = 5, lon = 8) {
  const seg = 36, lines = [];
  for (let i = 1; i <= lat; i++) { const y = -1 + (2 * i) / (lat + 1), rr = Math.sqrt(1 - y * y); lines.push((t) => [Math.cos(t) * rr, y, Math.sin(t) * rr]); }
  for (let j = 0; j < lon; j++) { const a = (j / lon) * Math.PI; lines.push((t) => [Math.cos(t) * Math.cos(a), Math.sin(t), Math.cos(t) * Math.sin(a)]); }
  ctx.lineWidth = 1;
  for (const f of lines) {
    let prev = null;
    for (let i = 0; i <= seg; i++) {
      const [x, y, z] = f((i / seg) * Math.PI * 2), p = proj(s, x * r, y * r, z * r);
      if (prev) { ctx.strokeStyle = `rgba(${rgb},${alpha * depthAlpha((p.z + prev.z) / 2, r)})`; ctx.beginPath(); ctx.moveTo(prev.x, prev.y); ctx.lineTo(p.x, p.y); ctx.stroke(); }
      prev = p;
    }
  }
}
function orbit(ctx, s, r, tiltOff, alpha, rgb = "143,179,173") {
  const q = { ...s, tilt: s.tilt + tiltOff };
  let prev = null;
  for (let i = 0; i <= 72; i++) {
    const t = (i / 72) * Math.PI * 2, p = proj(q, Math.cos(t) * r, 0, Math.sin(t) * r);
    if (prev) { ctx.strokeStyle = `rgba(${rgb},${alpha * depthAlpha((p.z + prev.z) / 2, r)})`; ctx.beginPath(); ctx.moveTo(prev.x, prev.y); ctx.lineTo(p.x, p.y); ctx.stroke(); }
    prev = p;
  }
  return q;
}
const bez = (a, c, b, t) => ({ x: (1 - t) ** 2 * a.x + 2 * (1 - t) * t * c.x + t * t * b.x, y: (1 - t) ** 2 * a.y + 2 * (1 - t) * t * c.y + t * t * b.y });
function comet(ctx, a, c, b, t, rgb, len = .28, width = 2) {
  const n = 14, head = clamp(t, 0, 1), tail = clamp(t - len, 0, 1);
  if (head <= 0) return;
  let prev = bez(a, c, b, tail);
  for (let i = 1; i <= n; i++) {
    const k = tail + ((head - tail) * i) / n, p = bez(a, c, b, k);
    ctx.strokeStyle = `rgba(${rgb},${(i / n) * .9})`; ctx.lineWidth = width * (i / n);
    ctx.beginPath(); ctx.moveTo(prev.x, prev.y); ctx.lineTo(p.x, p.y); ctx.stroke(); prev = p;
  }
  ctx.lineWidth = 1;
  if (t <= 1) glow(ctx, prev.x, prev.y, 9, `rgba(${rgb},.95)`);
}
function ripples(ctx, list, dt) {
  for (let i = list.length - 1; i >= 0; i--) {
    const r = list[i]; r.t += dt / 900;
    if (r.t > 1) { list.splice(i, 1); continue; }
    ctx.strokeStyle = `rgba(${r.rgb},${(1 - r.t) * .9})`; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(r.x, r.y, 4 + r.t * 22, (4 + r.t * 22) * (r.flat || 1), 0, 0, 7); ctx.stroke(); ctx.lineWidth = 1;
  }
}
function pill(ctx, s, text, x, y, rgb = "201,220,216", alpha = 1, align = "left") {
  if (!s.labels || alpha <= .02) return;
  ctx.font = MONO;
  const w = ctx.measureText(text).width + 14, h = 19, x0 = align === "center" ? x - w / 2 : align === "right" ? x - w : x;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = "rgba(4,11,23,.84)"; ctx.strokeStyle = `rgba(${rgb},.55)`;
  ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x0, y - h / 2, w, h, 9) : ctx.rect(x0, y - h / 2, w, h); ctx.fill(); ctx.stroke();
  ctx.fillStyle = `rgb(${rgb})`; ctx.fillText(text, x0 + 7, y + 4);
  ctx.globalAlpha = 1;
}
const RGB = { teal: "217,184,106", brass: "143,176,230", red: "248,113,113", blue: "147,197,253", violet: "196,181,253", green: "134,239,172", text: "200,211,230" };
const pick = (list) => list[(Math.random() * list.length) | 0];
function box3(ctx, s, cx, cy, cz, w, h, d, rgb, alpha = 1) {  // a shaded cuboid, faces drawn back to front
  const V = [];
  for (const x of [-w, w]) for (const y of [-h, h]) for (const z of [-d, d]) V.push(proj(s, cx + x, cy + y, cz + z));
  const F = [[0, 1, 3, 2, -1], [4, 5, 7, 6, 1], [0, 1, 5, 4, -.4], [2, 3, 7, 6, .55], [0, 2, 6, 4, .2], [1, 3, 7, 5, -.2]];
  F.map((f) => ({ f, z: (V[f[0]].z + V[f[1]].z + V[f[2]].z + V[f[3]].z) / 4 })).sort((a, b) => b.z - a.z).forEach(({ f }) => {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = `rgba(${rgb},${.1 + .14 * (f[4] + 1)})`; ctx.strokeStyle = `rgba(${rgb},.75)`;
    ctx.beginPath(); f.slice(0, 4).forEach((k, i) => (i ? ctx.lineTo(V[k].x, V[k].y) : ctx.moveTo(V[k].x, V[k].y))); ctx.closePath(); ctx.fill(); ctx.stroke();
  });
  ctx.globalAlpha = 1;
  return proj(s, cx, cy, cz);
}

const SCENES = {
  // Features: systems on a turning globe; each brokered session arcs out from Vaultgate and lands with a ripple.
  globe() {
    const KINDS = [["circle", "teal"], ["db", "brass"], ["square", "red"], ["circle", "blue"]];
    const NAMES = ["prod-db-01", "dc01", "fw-edge", "web-03", "core-sw1", "erp-app", "pay-db", "vpn-gw", "k8s-node4", "hr-sql", "linux-17", "san-ctl"];
    const nodes = sphere(54).map((n) => ({ ...n, kind: KINDS[n.i % 4], name: NAMES[n.i % NAMES.length] }));
    const live = [], rip = [];
    return (ctx, s, dt) => {
      s.a += dt * 0.00011;
      wireSphere(ctx, s, 1, .14);
      if (Math.random() < dt / 420 && live.length < 6) live.push({ n: pick(nodes), t: 0 });
      const c = { x: s.cx, y: s.cy };
      for (let i = live.length - 1; i >= 0; i--) {
        const q = live[i], n = q.n, p = proj(s, n.x, n.y, n.z), ctrl = proj(s, n.x * .55, n.y * .55 - .55, n.z * .55);
        const before = q.t; q.t += dt / 1300;
        if (before < 1 && q.t >= 1) { rip.push({ x: p.x, y: p.y, t: 0, rgb: RGB[n.kind[1]] }); q.p = p; }
        comet(ctx, c, ctrl, p, q.t, RGB.teal, .35, p.z < .3 ? 2.2 : 1.2);
        if (q.t > 1) pill(ctx, s, n.name, p.x + 10, p.y - 10, RGB[n.kind[1]], Math.max(0, 1 - (q.t - 1) * 1.2) * (p.z < .4 ? 1 : 0));
        if (q.t > 2) live.splice(i, 1);
      }
      ripples(ctx, rip, dt);
      for (const { n, p } of nodes.map((n) => ({ n, p: proj(s, n.x, n.y, n.z) })).sort((a, b) => b.p.z - a.p.z)) {
        ctx.globalAlpha = depthAlpha(p.z); dot(ctx, p, `rgb(${RGB[n.kind[1]]})`, 3.4, n.kind[0]); ctx.globalAlpha = 1;
      }
      core(ctx, s.cx, s.cy);
    };
  },

  // Specifications: Vaultgate's real ports on three orbits, with traffic streaming in to it and out from it.
  ports() {
    const orbits = [
      { r: .55, tilt: .95, speed: 1, rgb: RGB.teal, ports: ["443 HTTPS", "2200 SSH gateway"], inbound: true },
      { r: .84, tilt: .55, speed: -.7, rgb: RGB.brass, ports: ["22 SSH", "3389 RDP", "5900 VNC", "445 SMB", "636 LDAPS"] },
      { r: 1.18, tilt: 1.05, speed: .45, rgb: RGB.blue, ports: ["1433 SQL Server", "1521 Oracle", "5432 PostgreSQL", "6514 Syslog", "123 NTP"] },
    ];
    return (ctx, s, dt, now) => {
      s.a += dt * 0.00008;
      ctx.save(); ctx.translate(s.cx, s.cy); ctx.rotate(now * .0004); ctx.strokeStyle = "rgba(217,184,106,.35)"; ctx.setLineDash([2, 7]);
      ctx.beginPath(); ctx.arc(0, 0, 30, 0, 7); ctx.stroke(); ctx.rotate(-now * .0009); ctx.setLineDash([12, 10]); ctx.beginPath(); ctx.arc(0, 0, 40, 0, 7); ctx.stroke(); ctx.restore(); ctx.setLineDash([]);
      const all = [];
      for (const o of orbits) {
        const q = orbit(ctx, s, o.r, o.tilt, .35);
        o.ports.forEach((name, i) => {
          const t = now * 0.00011 * o.speed + (i / o.ports.length) * Math.PI * 2;
          all.push({ o, name, p: proj(q, Math.cos(t) * o.r, 0, Math.sin(t) * o.r) });
        });
      }
      all.sort((a, b) => b.p.z - a.p.z);
      for (const { o, name, p } of all) {
        const front = p.z < 0;
        ctx.strokeStyle = `rgba(${o.rgb},${front ? .7 : .18})`; ctx.lineWidth = front ? 1.4 : 1;
        ctx.setLineDash([3, 7]); ctx.lineDashOffset = (o.inbound ? 1 : -1) * now * .03;
        ctx.beginPath(); ctx.moveTo(s.cx, s.cy); ctx.lineTo(p.x, p.y); ctx.stroke(); ctx.setLineDash([]); ctx.lineWidth = 1;
        ctx.globalAlpha = depthAlpha(p.z, 1.2); dot(ctx, p, `rgb(${o.rgb})`, 4.2, "square"); ctx.globalAlpha = 1;
        if (front && Math.hypot(p.x - s.cx, p.y - s.cy) > 48) pill(ctx, s, name, p.x + (p.x < s.cx ? -9 : 9), p.y, o.rgb, depthAlpha(p.z, 1.2), p.x < s.cx ? "right" : "left");
      }
      core(ctx, s.cx, s.cy);
      pill(ctx, s, "in: 443 · 2200   out: the rest", s.cx, s.cy + s.R * 1.32, RGB.text, .8, "center");
    };
  },

  // Platforms: what Vaultgate manages, on three orbits; now and then a password is rotated on one of them.
  platforms() {
    const orbits = [
      { r: .5, tilt: .95, speed: 1.1, rgb: RGB.teal, shape: "circle", items: ["Linux", "Windows", "Active Directory", "Unix"] },
      { r: .84, tilt: .55, speed: -.75, rgb: RGB.brass, shape: "db", items: ["SQL Server", "Oracle", "MySQL", "PostgreSQL", "MariaDB"] },
      { r: 1.18, tilt: 1.0, speed: .5, rgb: RGB.red, shape: "square", items: ["Cisco IOS", "FortiGate", "PAN-OS", "Junos", "Arista EOS", "F5 BIG-IP", "Check Point", "MikroTik"] },
    ];
    let event = null;
    const rip = [];
    return (ctx, s, dt, now) => {
      s.a += dt * 0.00006;
      const all = [];
      for (const o of orbits) {
        const q = orbit(ctx, s, o.r, o.tilt, .35);
        o.items.forEach((name, i) => {
          const t = now * 0.0001 * o.speed + (i / o.items.length) * Math.PI * 2;
          all.push({ o, name, p: proj(q, Math.cos(t) * o.r, 0, Math.sin(t) * o.r) });
        });
      }
      if (!event || event.t > 2.4) {
        const front = all.filter((x) => x.p.z < -.1);
        if (front.length) event = { name: pick(front).name, t: 0 };
      }
      all.sort((a, b) => b.p.z - a.p.z);
      for (const it of all) {
        ctx.globalAlpha = depthAlpha(it.p.z, 1.2); dot(ctx, it.p, `rgb(${it.o.rgb})`, 4.4, it.o.shape); ctx.globalAlpha = 1;
        if (it.p.z < .05 && Math.hypot(it.p.x - s.cx, it.p.y - s.cy) > 48) pill(ctx, s, it.name, it.p.x + (it.p.x < s.cx ? -10 : 10), it.p.y, it.o.rgb, depthAlpha(it.p.z, 1.2) * .85, it.p.x < s.cx ? "right" : "left");
      }
      if (event) {
        const it = all.find((x) => x.name === event.name), before = event.t;
        event.t += dt / 1000;
        if (it) {
          const c = { x: s.cx, y: s.cy }, ctrl = { x: (s.cx + it.p.x) / 2, y: Math.min(s.cy, it.p.y) - 40 };
          comet(ctx, c, ctrl, it.p, event.t, RGB.brass, .4, 2.2);
          if (before < 1 && event.t >= 1) rip.push({ x: it.p.x, y: it.p.y, t: 0, rgb: RGB.brass });
          if (event.t > 1) pill(ctx, s, "password rotated ✓", it.p.x + 10, it.p.y - 22, RGB.green, Math.max(0, 1 - (event.t - 1.6) * 1.5));
        }
      }
      ripples(ctx, rip, dt);
      core(ctx, s.cx, s.cy);
    };
  },

  // Security: shells of protection around the vault; hostile traffic breaks on the outer shell, approved sessions pass.
  shield() {
    const layers = [["TLS 1.3", 1.18, .00012], ["MFA", .9, -.00016], ["Policy", .66, .0002], ["AES-256-GCM", .44, -.00025]];
    const parts = [], rip = [];
    return (ctx, s, dt, now) => {
      layers.forEach(([name, r, spin], i) => {
        wireSphere(ctx, { ...s, a: now * spin }, r, .08 + i * .05, i === 3 ? RGB.brass : RGB.teal, 4, 6);
      });
      if (Math.random() < dt / 380 && parts.length < 12) {
        const u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2, rr = Math.sqrt(1 - u * u);
        parts.push({ d: [Math.cos(th) * rr, u * .7, Math.sin(th) * rr], r: 2, ok: Math.random() < .4, trail: [], hit: false });
      }
      for (let i = parts.length - 1; i >= 0; i--) {
        const q = parts[i];
        q.r -= dt / 1000 * (q.hit ? -.9 : .75);
        if (!q.ok && !q.hit && q.r <= 1.18) { q.hit = true; const p = proj(s, q.d[0] * 1.18, q.d[1] * 1.18, q.d[2] * 1.18); rip.push({ x: p.x, y: p.y, t: 0, rgb: RGB.red }); }
        if (q.ok) for (const [, r] of layers) if (Math.abs(q.r - r) < .02) { const p = proj(s, q.d[0] * r, q.d[1] * r, q.d[2] * r); glow(ctx, p.x, p.y, 12, "rgba(217,184,106,.7)"); }
        const p = proj(s, q.d[0] * q.r, q.d[1] * q.r, q.d[2] * q.r);
        q.trail.push(p); if (q.trail.length > 10) q.trail.shift();
        const rgb = q.ok ? RGB.teal : RGB.red;
        for (let k = 1; k < q.trail.length; k++) { ctx.strokeStyle = `rgba(${rgb},${k / q.trail.length * .9})`; ctx.lineWidth = 2 * k / q.trail.length; ctx.beginPath(); ctx.moveTo(q.trail[k - 1].x, q.trail[k - 1].y); ctx.lineTo(q.trail[k].x, q.trail[k].y); ctx.stroke(); }
        ctx.lineWidth = 1;
        if ((q.ok && q.r < .08) || q.r > 2.1) { if (q.ok) glow(ctx, s.cx, s.cy, 40, "rgba(217,184,106,.8)"); parts.splice(i, 1); }
      }
      ripples(ctx, rip, dt);
      core(ctx, s.cx, s.cy, 12);
      layers.forEach(([name, r], i) => {
        const a = -.75 + i * .5, x = s.cx + Math.cos(a) * s.R * r, y = s.cy + Math.sin(a) * s.R * r;
        ctx.fillStyle = `rgb(${i === 3 ? RGB.brass : RGB.teal})`; ctx.beginPath(); ctx.arc(x, y, 2.5, 0, 7); ctx.fill();
        pill(ctx, s, name, x + 8, y, i === 3 ? RGB.brass : RGB.teal, .9);
      });
    };
  },

  // Compliance: the audit log as a hash chain. New events are sealed to the one before; a check runs down the chain.
  chain() {
    const STD = ["ISO 27001", "SOC 2", "PCI DSS v4.0", "NIST 800-53", "DPDP Act", "CERT-In"];
    const hex = (i) => ((i * 2654435761) >>> 0).toString(16).padStart(8, "0").slice(0, 6);
    let shift = 0;
    return (ctx, s, dt, now) => {
      shift += dt / 2400;
      const q = { ...s, a: -.62 + Math.sin(now * .00014) * .1, tilt: .42 };
      const n = 5, base = Math.floor(shift), f = shift - base, gap = .4;
      const verify = (now / 3800) % 1.4;
      const pos = [];
      for (let i = 0; i < n; i++) pos.push({ id: base + i, x: (i - f - (n - 1) / 2) * gap + .32 });
      for (let i = 0; i < n - 1; i++) {
        const a = proj(q, pos[i].x + .13, 0, 0), b = proj(q, pos[i + 1].x - .13, 0, 0);
        line(ctx, a, b, `rgba(${RGB.brass},${i === n - 2 ? .3 + .6 * f : .85})`, 2);
      }
      pos.forEach((b, i) => {
        const fade = i === 0 ? 1 - f : i === n - 1 ? Math.min(1, f * 2) : 1;
        const checked = Math.abs((b.x + 1.2) / 2.4 - verify) < .08;
        const c = box3(ctx, q, b.x, 0, 0, .13, .13, .13, checked ? RGB.green : RGB.teal, fade);
        ctx.globalAlpha = fade; pill(ctx, s, `#${hex(b.id)}`, c.x, c.y + 38 * c.k, checked ? RGB.green : RGB.text, fade, "center"); ctx.globalAlpha = 1;
        if (checked) glow(ctx, c.x, c.y, 30, "rgba(134,239,172,.55)");
      });
      const last = proj(q, pos[n - 1].x, 0, 0);
      if (f < .4) glow(ctx, last.x, last.y, 44, `rgba(217,184,106,${.7 * (1 - f / .4)})`);
      STD.forEach((name, i) => {
        const t = now * .0001 + (i / STD.length) * Math.PI * 2;
        const p = proj(s, Math.cos(t) * 1.25, -.78 + Math.sin(t) * .08, Math.sin(t) * .45);
        pill(ctx, s, name, p.x, p.y, RGB.brass, depthAlpha(p.z, .6) * .95, "center");
      });
    };
  },

  // Deployment: your data centre (primary, standby, witness) and Vaultgate Cloud over an outbound connector. Every
  // few seconds the primary fails and the standby takes over the address, as automatic failover does.
  sites() {
    const racks = [["Primary", -1.15, .05, .2], ["Standby", -.45, .05, .2], ["Witness", -.8, .05, -.45]];
    return (ctx, s, dt, now) => {
      const q = { ...s, cx: s.cx - s.R * .05, cy: s.cy + s.R * .08, R: s.R * .85, a: -.25 + Math.sin(now * .00012) * .15, tilt: .45 };
      const cyc = (now / 1000) % 11, down = cyc > 5.5 && cyc < 9.5, moved = cyc > 6.6 && cyc < 10.2;
      const floor = [[-1.5, -.8], [-.1, -.8], [-.1, .65], [-1.5, .65]].map(([x, z]) => proj(q, x, .3, z));
      ctx.fillStyle = "rgba(217,184,106,.05)"; ctx.strokeStyle = "rgba(143,160,189,.25)"; ctx.setLineDash([3, 5]);
      ctx.beginPath(); floor.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
      const P = racks.map(([name, x, y, z], i) => {
        const bad = i === 0 && down;
        const c = box3(ctx, q, x, y - .12, z, .09, .26, .09, bad ? RGB.red : i === 2 ? RGB.blue : RGB.teal);
        for (let l = 0; l < 4; l++) { const led = proj(q, x - .095, y - .3 + l * .1, z - .05); ctx.fillStyle = bad ? "#f87171" : (Math.floor(now / 300 + l + i) % 3 ? "#86efac" : "#14532d"); ctx.fillRect(led.x - 1.5, led.y - 1.5, 3, 3); }
        return { name, c: proj(q, x, y - .5, z), under: proj(q, x, y + .32, z), base: c, bad };
      });
      for (const [a, b] of [[0, 2], [1, 2], [0, 1]]) line(ctx, P[a].base, P[b].base, `rgba(${RGB.text},.25)`, 1, [2, 4]);
      if (!down) { const m = lerpP(P[0].base, P[1].base, (now / 1200) % 1); glow(ctx, m.x, m.y, 9, "rgba(217,184,106,.9)"); }
      else { const m = lerpP(P[2].base, P[1].base, (now / 500) % 1); glow(ctx, m.x, m.y, 9, "rgba(147,197,253,.9)"); }
      const vipOn = moved ? P[1] : P[0];
      pill(ctx, s, "virtual address", vipOn.c.x, vipOn.c.y - 6, RGB.brass, 1, "center");
      P.forEach((r) => pill(ctx, s, r.bad ? `${r.name}: down` : r.name, r.under.x, r.under.y + 6, r.bad ? RGB.red : RGB.text, .9, "center"));
      const conn = proj(q, -.2, .25, -.65), cloud = proj(q, .95, -.25, -.1), ctrl = proj(q, .45, -.9, -.35);
      dot(ctx, conn, `rgb(${RGB.brass})`, 4.6, "square");
      ctx.strokeStyle = "rgba(224,169,74,.35)"; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(conn.x, conn.y); ctx.quadraticCurveTo(ctrl.x, ctrl.y, cloud.x, cloud.y); ctx.stroke(); ctx.lineWidth = 1;
      for (let k = 0; k < 5; k++) { const t = ((now / 1800) + k / 5) % 1, p = bez(conn, ctrl, cloud, t); glow(ctx, p.x, p.y, 7, "rgba(224,169,74,.95)"); }
      pill(ctx, s, "connector: outbound only", conn.x + 20, conn.y + 22, RGB.brass, .9, "center");
      wireSphere(ctx, { ...s, cx: cloud.x, cy: cloud.y, R: s.R * .9, a: now * .0002, tilt: .4 }, .32, .25, RGB.teal, 3, 5);
      core(ctx, cloud.x, cloud.y, 13);
      pill(ctx, s, "Vaultgate Cloud", cloud.x, cloud.y + 46, RGB.teal, .95, "center");
    };
  },

  // Knowledge Base: the real articles, grouped round their categories. Typing in the search lights up what matches;
  // otherwise a reader moves from article to article.
  graph() {
    const cats = [], palette = [RGB.teal, RGB.brass, RGB.blue, RGB.violet, RGB.green, RGB.red];
    let cur = null;
    document.querySelectorAll(".kb-body > *").forEach((el) => {
      if (el.classList.contains("kb-cat")) cats.push(cur = { name: el.textContent.trim(), arts: [] });
      else if (el.tagName === "ARTICLE" && cur) cur.arts.push({ el, title: el.querySelector("h3")?.textContent.trim() || el.id });
    });
    if (!cats.length) return SCENES.answers();
    const hubs = sphere(Math.max(cats.length, 2)).slice(0, cats.length);
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const nodes = [];
    cats.forEach((c, i) => {
      const h = hubs[i], H = [h.x * .7, h.y * .7, h.z * .7];
      c.pos = H; c.rgb = palette[i % palette.length];
      c.arts.forEach((a) => {
        const v = [rnd() - .5, rnd() - .5, rnd() - .5], l = Math.hypot(...v) || 1, r = .16 + rnd() * .14;
        a.pos = [H[0] + v[0] / l * r, H[1] + v[1] / l * r, H[2] + v[2] / l * r]; a.cat = c; nodes.push(a);
      });
    });
    const q = document.getElementById("kb-q");
    let reader = { a: pick(nodes), t: 0 };
    return (ctx, s, dt, now) => {
      s.a += dt * .00007;
      const searching = q && q.value.trim().length > 0;
      const P = (v) => proj(s, v[0], v[1], v[2]);
      for (const c of cats) {
        const hp = P(c.pos);
        line(ctx, { x: s.cx, y: s.cy }, hp, `rgba(${c.rgb},${searching ? .08 : .22})`);
        for (const a of c.arts) line(ctx, hp, P(a.pos), `rgba(${c.rgb},${(searching ? (a.el.dataset.hit !== "1" ? .03 : .5) : .2) * depthAlpha(hp.z)})`);
      }
      const drawn = nodes.map((a) => ({ a, p: P(a.pos) })).sort((x, y) => y.p.z - x.p.z);
      for (const { a, p } of drawn) {
        const on = searching && a.el.dataset.hit === "1";
        ctx.globalAlpha = (searching ? (on ? 1 : .12) : depthAlpha(p.z)) ;
        if (on) glow(ctx, p.x, p.y, 14, `rgba(${a.cat.rgb},.8)`);
        dot(ctx, p, `rgb(${a.cat.rgb})`, on ? 4.2 : 3.2); ctx.globalAlpha = 1;
      }
      if (searching) {
        const hits = drawn.filter(({ a }) => a.el.dataset.hit === "1");
        hits.forEach(({ a, p }, i) => {
          comet(ctx, { x: s.cx, y: s.cy }, { x: (s.cx + p.x) / 2, y: (s.cy + p.y) / 2 - 30 }, p, ((now / 1400) + i * .13) % 1.3, a.cat.rgb, .3, 1.6);
        });
        hits.slice(-7).forEach(({ a, p }) => pill(ctx, s, a.title, p.x + 9, p.y, a.cat.rgb, .95));
        if (!hits.length) pill(ctx, s, "no match", s.cx, s.cy + 40, RGB.red, .9, "center");
      } else {
        reader.t += dt / 1700;
        if (reader.t > 1.6) reader = { a: pick(nodes), t: 0 };
        const p = P(reader.a.pos), hp = P(reader.a.cat.pos);
        comet(ctx, hp, { x: (hp.x + p.x) / 2, y: Math.min(hp.y, p.y) - 18 }, p, reader.t, reader.a.cat.rgb, .45, 1.8);
        if (reader.t > 1) pill(ctx, s, reader.a.title, p.x + 10, p.y, reader.a.cat.rgb, Math.min(1, (reader.t - 1) * 4));
        for (const c of cats) { const hp2 = P(c.pos); if (hp2.z < .1) pill(ctx, s, c.name, hp2.x, hp2.y - 14, c.rgb, depthAlpha(hp2.z, .7) * .9, "center"); }
      }
      core(ctx, s.cx, s.cy, 12);
    };
  },

  // FAQ: the page's own questions on a globe; one at a time is answered and shown.
  answers() {
    const qs = [...document.querySelectorAll("details summary")].map((x) => x.textContent.trim()).slice(0, 16);
    const list = qs.length ? qs : Array.from({ length: 12 }, (_, i) => `Question ${i + 1}`);
    const nodes = sphere(list.length).map((n, i) => ({ ...n, q: list[i].length > 42 ? `${list[i].slice(0, 40)}…` : list[i] }));
    let cur = null;
    const done = new Set();
    return (ctx, s, dt, now) => {
      s.a += dt * .0001;
      wireSphere(ctx, s, 1, .1);
      if (!cur || cur.t > 2.6) {
        const front = nodes.map((n) => ({ n, p: proj(s, n.x, n.y, n.z) })).filter((x) => x.p.z < -.2);
        if (front.length) { cur = { n: pick(front).n, t: 0 }; }
      }
      const c = { x: s.cx, y: s.cy };
      for (const { n, p } of nodes.map((n) => ({ n, p: proj(s, n.x, n.y, n.z) })).sort((a, b) => b.p.z - a.p.z)) {
        const active = cur && cur.n === n && cur.t > 1;
        ctx.globalAlpha = depthAlpha(p.z);
        if (active) glow(ctx, p.x, p.y, 20, "rgba(217,184,106,.85)");
        ctx.font = `bold ${Math.round(14 * p.k)}px system-ui, sans-serif`; ctx.textAlign = "center";
        ctx.fillStyle = active || done.has(n.i) ? `rgb(${RGB.teal})` : `rgb(${RGB.brass})`;
        ctx.fillText(active || done.has(n.i) ? "✓" : "?", p.x, p.y + 5); ctx.textAlign = "start"; ctx.globalAlpha = 1;
      }
      if (cur) {
        const p = proj(s, cur.n.x, cur.n.y, cur.n.z), before = cur.t;
        cur.t += dt / 1000;
        comet(ctx, c, { x: (c.x + p.x) / 2, y: Math.min(c.y, p.y) - 30 }, p, cur.t, RGB.teal, .4, 2);
        if (before < 1 && cur.t >= 1) done.add(cur.n.i);
        if (cur.t > 1) pill(ctx, s, cur.n.q, Math.min(p.x + 12, s.w - 300), p.y - 18, RGB.teal, Math.min(1, (cur.t - 1) * 4) * Math.max(0, 1 - (cur.t - 2.2) * 3));
        if (done.size > nodes.length * .7) done.clear();
      }
      core(ctx, s.cx, s.cy, 12);
    };
  },

  // Contact: a message from you across the globe to our team, and the reply back.
  contact() {
    return (ctx, s, dt, now) => {
      s.a += dt * .00008;
      wireSphere(ctx, s, .95, .16);
      const you = proj(s, -.75, .25, -.6), us = { x: s.cx + s.R * 1.05, y: s.cy - s.R * .45, k: 1 };
      const ctrl = { x: (you.x + us.x) / 2, y: Math.min(you.y, us.y) - s.R * .7 };
      ctx.strokeStyle = "rgba(143,179,173,.3)"; ctx.setLineDash([3, 6]); ctx.beginPath(); ctx.moveTo(you.x, you.y); ctx.quadraticCurveTo(ctrl.x, ctrl.y, us.x, us.y); ctx.stroke(); ctx.setLineDash([]);
      const k = (now / 2400) % 2;
      if (k < 1) comet(ctx, you, ctrl, us, k * 1.1, RGB.brass, .35, 2.2);
      else comet(ctx, us, ctrl, you, (k - 1) * 1.1, RGB.teal, .35, 2.2);
      glow(ctx, you.x, you.y, 22, "rgba(224,169,74,.7)"); dot(ctx, you, `rgb(${RGB.brass})`, 5.5);
      pill(ctx, s, "you", you.x, you.y + 22, RGB.brass, 1, "center");
      core(ctx, us.x, us.y, 14);
      pill(ctx, s, k < 1 ? "request received" : "our team replies", us.x, us.y + 38, RGB.teal, 1, "center");
    };
  },

  // Privacy: what we hold stays inside its boundary; anything heading out is turned back.
  contained() {
    const parts = Array.from({ length: 30 }, () => ({ a: Math.random() * 7, b: Math.random() * 7, r: .25 + Math.random() * .55, v: .4 + Math.random(), trail: [] }));
    const rip = [];
    let leak = null;
    return (ctx, s, dt, now) => {
      s.a += dt * .0001;
      wireSphere(ctx, s, 1, .32);
      for (const q of parts) {
        const t = now * .00035 * q.v;
        const p = proj(s, Math.cos(q.a + t) * q.r, Math.sin(q.b + t * .7) * q.r * .8, Math.sin(q.a + t) * q.r);
        q.trail.push(p); if (q.trail.length > 6) q.trail.shift();
        for (let k = 1; k < q.trail.length; k++) { ctx.strokeStyle = `rgba(${RGB.teal},${k / q.trail.length * .5 * depthAlpha(p.z)})`; ctx.beginPath(); ctx.moveTo(q.trail[k - 1].x, q.trail[k - 1].y); ctx.lineTo(q.trail[k].x, q.trail[k].y); ctx.stroke(); }
        ctx.globalAlpha = depthAlpha(p.z); dot(ctx, p, `rgb(${RGB.teal})`, 2.3); ctx.globalAlpha = 1;
      }
      if (!leak || leak.t > 2) { const th = Math.random() * 7; leak = { d: [Math.cos(th), (Math.random() - .5) * .6, Math.sin(th)], t: 0, hit: false }; }
      leak.t += dt / 1000;
      const r = leak.t < 1 ? leak.t : 1 - (leak.t - 1) * .6;
      const p = proj(s, leak.d[0] * r, leak.d[1] * r, leak.d[2] * r);
      if (!leak.hit && leak.t >= 1) { leak.hit = true; rip.push({ x: p.x, y: p.y, t: 0, rgb: RGB.brass }); }
      glow(ctx, p.x, p.y, 8, "rgba(224,169,74,.9)");
      ripples(ctx, rip, dt);
      pill(ctx, s, "your data stays here", s.cx, s.cy - s.R - 14, RGB.teal, .9, "center");
      core(ctx, s.cx, s.cy, 11);
    };
  },

  // Workflow: a request travelling through approval, checkout, the session, recording and the audit log.
  flow() {
    const steps = ["Request", "Approve", "Check out", "Session", "Record", "Audit"];
    const tokens = [];
    return (ctx, s, dt, now) => {
      s.a = Math.sin(now * 0.00018) * .25;
      const pts = steps.map((_, i) => { const u = i / (steps.length - 1); return proj(s, (u - .5) * 2.2, Math.sin(u * Math.PI) * -.45, Math.cos(u * Math.PI) * .35); });
      for (let i = 0; i < pts.length - 1; i++) line(ctx, pts[i], pts[i + 1], "rgba(143,160,189,.25)", 1.2, [4, 5]);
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
        glow(ctx, p.x, p.y, 22 * p.k, "rgba(217,184,106,.55)", .3 + lit[i] * .7);
        ctx.fillStyle = i === steps.length - 1 ? C.brass : C.teal; ctx.beginPath(); ctx.arc(p.x, p.y, 5.5 * p.k, 0, 7); ctx.fill();
        label(ctx, s, steps[i], p.x, p.y + 22 * p.k, C.text, "center");
      });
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
    glow(ctx, s.cx, s.cy, s.R * 1.3, "rgba(217,184,106,.14)");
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
