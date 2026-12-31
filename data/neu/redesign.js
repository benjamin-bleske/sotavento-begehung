// The look chosen on 29.12.2026 (number 2 of vorschlaege_blender everywhere): sand with basalt chips on the widened path and the slope,
// a sandy path between the rows of stones, the filmed bushes, balconies on the hotel, desert dust on the car.
// Replaces parts of the exported model; tiles, bush pictures and places come from vorschlaege_blender/stoffe.py.
export async function redesign({ THREE, model, terrain, renderer, uni: roads, DIR, mobile, ver }) {
const tl = new THREE.TextureLoader(), here = new URL(".", import.meta.url).href, json = async u => { const r = await fetch(u); if (!r.ok) throw new Error(u + " " + r.status); return r.json(); };
const picture = u => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(u)); i.src = u; });
const texture = u => tl.loadAsync(here + u);
const [orte, { points: route }, bed, info, mi, panoBild, tGer, tKies, tSand, sprites, tStr] = await Promise.all([json(here + "orte.json"), json("data/route.json?t=" + Date.now()), json("data/boden.json" + ver), json(DIR + "blender.json?t=" + Date.now()),
  picture("data/boden.png" + ver), picture(DIR + "panorama.jpg" + ver), texture("b_geroell.jpg"), texture("b_kies.jpg"), texture("b_sand.jpg"), texture("busch.png"), texture("strassen.png" + ver)]);
tStr.flipY = false; tStr.needsUpdate = true;
for (const t of [tGer, tKies, tSand]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; }   // raw picture values
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, span = (a, b) => a + (b - a) * rnd();

// ---- height of the modelled ground (relative to the model), nearest vertex
const cells = new Map(), key = (i, j) => i * 100003 + j;
for (const n of ["Boden_Route", "Boden_Hang"]) { const p = model.getObjectByName(n)?.geometry.attributes.position; if (p) for (let i = 0; i < p.count; i++) { const k = key(Math.floor(p.getX(i) / .4), Math.floor(p.getZ(i) / .4)); cells.has(k) ? cells.get(k).push(p.getX(i), p.getY(i), p.getZ(i)) : cells.set(k, [p.getX(i), p.getY(i), p.getZ(i)]); } }
function floor(x, z) {
  let best = 1, y = null; const a = Math.floor(x / .4), b = Math.floor(z / .4);
  for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) { const c = cells.get(key(i, j)); if (c) for (let k = 0; k < c.length; k += 3) { const d = (c[k] - x) ** 2 + (c[k + 2] - z) ** 2; if (d < best) { best = d; y = c[k + 1]; } } }
  return y;
}
// ---- how far a point lies from the line one walks (picture: 1 on the line, 0 at 2.4 m)
const X0 = -40, Z0 = -300, BW = 150, BH = 330, pf = Object.assign(document.createElement("canvas"), { width: BW * 10, height: BH * 10 }), px = pf.getContext("2d");
px.fillStyle = "#000"; px.fillRect(0, 0, pf.width, pf.height); px.lineCap = px.lineJoin = "round";
for (let k = 0; k < 24; k++) { px.strokeStyle = `rgb(${(k + 1) * 10},0,0)`; px.lineWidth = 48 * (1 - k / 24); px.beginPath(); route.forEach(([x, z], i) => px[i ? "lineTo" : "moveTo"]((x - X0) * 10, (z - Z0) * 10)); px.stroke(); }
const pfad = new THREE.CanvasTexture(pf); pfad.flipY = false;
const line = (x, z) => { let d = 1e9; for (let i = 0; i < route.length - 1; i++) { const [ax, az] = route[i], [bx, bz] = route[i + 1], l = (bx - ax) ** 2 + (bz - az) ** 2, t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l)); d = Math.min(d, Math.hypot(ax + (bx - ax) * t - x, az + (bz - az) * t - z)); } return d; };

// ---- ground: tiles made from the video and the summit splats, over everything the gravel mask covers
const uni = { tGer: { value: tGer }, tKies: { value: tKies }, tSand: { value: tSand }, tPfad: { value: pfad }, tStr: { value: tStr } };
const head = `uniform sampler2D tGer, tKies, tSand, tPfad, tStr;
const vec3 TON = vec3(0.918, 0.931, 1.000);      // the filmed sand is yellower than the summit splats: same hue as the filmed gravel
float vh(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(vh(i), vh(i + vec2(1, 0)), f.x), mix(vh(i + vec2(0, 1)), vh(i + vec2(1, 1)), f.x), f.y); }
float fb(vec2 p) { return vn(p) * 0.5 + vn(p * 2.1 + 7.0) * 0.28 + vn(p * 4.7 + 3.0) * 0.22; }
vec3 ohne(sampler2D t, vec2 p) {            // turned and shifted per patch: the tile never shows
  float k = vn(p * 0.55) * 7.0, i = floor(k), f = smoothstep(0.25, 0.75, fract(k)); vec2 dx = dFdx(p), dy = dFdy(p); 
  float a = i * 2.4, b = (i + 1.0) * 2.4; mat2 A = mat2(cos(a), sin(a), -sin(a), cos(a)), B = mat2(cos(b), sin(b), -sin(b), cos(b));
  return mix(textureGrad(t, A * p + i * 0.37, A * dx, A * dy).rgb, textureGrad(t, B * p + (i + 1.0) * 0.37, B * dx, B * dy).rgb, f); }
vec3 belag(vec2 p, float mitte, vec3 luft, float hoch) {
  float gross = fb(p / 9.0), fein = fb(p / 1.7 + 31.0);
  vec3 ger = ohne(tGer, p / 2.4), kies = ohne(tKies, p / 2.2), sand = ohne(tSand, p / 2.6) * TON;
  float s = smoothstep(0.44, 0.60, gross * 0.62 + fein * 0.42 + (dot(ger, vec3(0.33)) - 0.54) * 0.55);      // pale sand comes through the rubble
  vec3 c = mix(mix(ger, sand, s * 0.88), mix(sand, kies, 0.45), 0.75 * smoothstep(0.25, 0.8, mitte + (fein - 0.5) * 0.4));
  float l = dot(luft, vec3(0.3, 0.6, 0.1)); vec3 ton = luft / max(l, 0.05);                                                  // light and dark patches and a hint of colour of the aerial photo
  c *= clamp(mix(1.0, l / 0.60, 0.45), 0.72, 1.18); c *= mix(vec3(1.0), ton / dot(ton, vec3(0.3, 0.6, 0.1)), mix(0.75, 0.15, hoch));
  return c; }
`;
const wrap = (mat, code) => { const b = mat.onBeforeCompile, k = mat.customProgramCacheKey(); mat.onBeforeCompile = (sh, r) => { b.call(mat, sh, r); Object.assign(sh.uniforms, uni); code(sh); }; const nr = ++wrap.n; mat.customProgramCacheKey = () => "neu" + nr + k; mat.needsUpdate = true; };
wrap.n = 0;
const endOf = (src, add) => { const i = src.lastIndexOf("}"); return src.slice(0, i) + add + "\n}"; };
const mats = new Set(["near", "mid"].map(n => terrain.getObjectByName(n).material)); for (const m of model.children) if (/^(Boden_|Gelaende_)/.test(m.name)) mats.add(m.material);
const hangMat = model.getObjectByName("Boden_Hang")?.material;
for (const mat of mats) wrap(mat, sh => {
  const h = mat === hangMat ? "true" : "false";
  sh.fragmentShader = head + endOf(sh.fragmentShader, `
    { vec4 mk = texture2D(uMask, (gXZ - uBox.xy) / uBox.zw); float frei = 1.0 - mk.g;
      float wa = ${h} ? 0.0 : smoothstep(0.05, 0.6, mk.b) * frei, wh = (${h} ? 1.0 : mk.r * (1.0 - smoothstep(0.05, 0.6, mk.b))) * frei;
      if (wa + wh > 0.002) {
        vec2 nUv = vec2((gXZ.x + 200.0) / 400.0, 1.0 - (gXZ.y + 200.0) / 400.0), mUv = vec2((gXZ.x + 800.0) / 1600.0, 1.0 - (gXZ.y + 800.0) / 1600.0);
        vec3 luft = linearToOutputTexel(max(abs(gXZ.x), abs(gXZ.y)) < 199.5 ? texture2D(uNear, nUv, 1.5) : texture2D(uMid, mUv)).rgb;
        float mitte = texture2D(tPfad, (gXZ - vec2(${X0}.0, ${Z0}.0)) / vec2(${BW}.0, ${BH}.0)).r, hoch = smoothstep(105.0, 150.0, gY);
        if (wa > 0.002) gl_FragColor.rgb = mix(gl_FragColor.rgb, belag(gXZ, mitte, luft, hoch), wa);
        if (wh > 0.002) gl_FragColor.rgb = mix(gl_FragColor.rgb, belag(gXZ + 57.0, 0.0, luft, hoch), wh);
      }
      gl_FragColor.rgb *= 1.0 - 0.10 * texture2D(tStr, (gXZ - uBox.xy) / uBox.zw).r; }`);
});
// the path between the two rows of stones
const sb = model.getObjectByName("Steinweg_Boden"); sb.material = sb.material.clone();
wrap(sb.material, sh => {
  sh.vertexShader = "varying vec2 sXZ;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n sXZ = position.xz;");
  sh.fragmentShader = "varying vec2 sXZ;\n" + head + endOf(sh.fragmentShader, `
    { vec2 p = sXZ; float mitte = texture2D(tPfad, (p - vec2(${X0}.0, ${Z0}.0)) / vec2(${BW}.0, ${BH}.0)).r, f = fb(p / 1.1), g = fb(p / 5.0);
      vec3 kies = ohne(tKies, p / 2.0), sand = ohne(tSand, p / 2.6) * TON, ger = ohne(tGer, p / 2.4), c = mix(ger, sand, smoothstep(0.38, 0.62, f * 0.6 + g * 0.45));
      c = mix(c, mix(sand, kies, 0.30 + 0.3 * f), smoothstep(0.35, 0.85, mitte + (f - 0.5) * 0.55) * 0.85);
      gl_FragColor.rgb = c; }`);
});

// ---- stones: broken basalt, half sunk in
function rock(k, fein) {
  const g = new THREE.IcosahedronGeometry(1, fein), p = g.attributes.position, v = new THREE.Vector3(), r = i => { const s = Math.sin(i * 91.7 + k * 17.3) * 43758.5; return s - Math.floor(s); };
  const cut = [...Array(13)].map((_, i) => [new THREE.Vector3(r(i) - .5, (r(i + 20) - .5) * .9, r(i + 40) - .5).normalize(), .34 + .30 * r(i + 60)]);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); for (const [n, d] of cut) { const o = v.dot(n) - d; if (o > 0) v.addScaledVector(n, -o); } p.setXYZ(i, v.x * 1.15, v.y * .72, v.z * .9); }
  g.computeVertexNormals(); const nn = g.attributes.normal, col = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i += 3) { const s = .80 + .45 * Math.max(0, nn.getY(i)) + .10 * r(Math.round(nn.getX(i) * 9) + 31 * Math.round(nn.getZ(i) * 9)); for (let j = 0; j < 9; j++) col[i * 3 + j] = s; } g.setAttribute("color", new THREE.BufferAttribute(col, 3)); return g;
}
const rocks = [0, 1, 2, 3, 4, 5, 6, 7].map(k => rock(k, k < 4 ? 2 : 0)), rockMat = new THREE.MeshLambertMaterial({ vertexColors: true });
let real; const neu = [], M = new THREE.Matrix4(), P = new THREE.Vector3(), R = new THREE.Quaternion(), Sc = new THREE.Vector3(), E = new THREE.Euler(), col = new THREE.Color();
function scatter(name, list) {               // list: [x, y, z, size, tone 0 dark .. 1 pale]
  const grp = new THREE.Group(); grp.name = name;
  rocks.forEach((g, k) => { const part = list.filter((s, i) => i % 4 + (s[3] < .06 ? 4 : 0) === k), m = new THREE.InstancedMesh(g, rockMat, part.length);
    part.forEach(([x, y, z, s, t], i) => { M.compose(P.set(x, y + s * .12, z), R.setFromEuler(E.set(span(-.4, .4), span(0, 6.3), span(-.4, .4))), Sc.set(s, s * span(.6, 1.05), s)); m.setMatrixAt(i, M); const c = .27 + .33 * t + span(-.04, .05); m.setColorAt(i, col.setRGB(c * (1 + .06 * t), c, c * (1.04 - .16 * t), THREE.SRGBColorSpace)); });
    m.frustumCulled = false; grp.add(m); });
  neu.push(grp);
}
const mc = Object.assign(document.createElement("canvas"), { width: mi.width, height: mi.height }), mx = mc.getContext("2d", { willReadFrequently: true }); mx.drawImage(mi, 0, 0);
const md = mx.getImageData(0, 0, mi.width, mi.height).data, mask = (x, z) => { const i = Math.floor((x - bed.x0) / bed.w * mi.width), j = Math.floor((z - bed.z0) / bed.h * mi.height); return i < 0 || j < 0 || i >= mi.width || j >= mi.height ? [0, 0, 0] : [0, 1, 2].map(k => md[(j * mi.width + i) * 4 + k] / 255); };
const size = () => .022 + .17 * Math.pow(rnd(), 7);
if (!mobile) {
  let L = [];
  for (let i = 0; i < 90000 && L.length < 30000; i++) {
    const k = Math.floor(rnd() * (route.length - 1)), [ax, az] = route[k], [bx, bz] = route[k + 1], len = Math.hypot(bx - ax, bz - az); if (rnd() * 25 > len || !len) continue;
    const t = rnd(), o = (rnd() < .5 ? -1 : 1) * (.2 + 13 * Math.pow(rnd(), 1.5)), x = ax + (bx - ax) * t - (bz - az) / len * o, z = az + (bz - az) * t + (bx - ax) / len * o, m = mask(x, z);
    if (m[1] > .3 || m[2] < .3 || z > -56 && Math.abs(o) < 1.6) continue;
    const y = floor(x, z), near = Math.abs(o) < .8; if (y === null || near && rnd() < .8) continue;
    L.push([x, y, z, size() * (near ? .4 : 1), rnd() < .35 ? span(.5, 1) : span(0, .35)]);
  }
  scatter("Steine_neu_Weg", L);
  const p = model.getObjectByName("Boden_Hang").geometry.attributes.position; L = [];
  for (let i = 0; i < 26000; i++) { const k = Math.floor(rnd() * p.count), x = p.getX(k) + span(-.3, .3), z = p.getZ(k) + span(-.3, .3); if (mask(x, z)[1] > .3) continue; L.push([x, p.getY(k), z, size(), rnd() < .3 ? span(.5, 1) : span(0, .35)]); }
  scatter("Steine_neu_Hang", L);
}
{ const L = [], p = sb.geometry.attributes.position;
  for (let i = 0; i < 2400; i++) { const k = Math.floor(rnd() * p.count), x = p.getX(k), z = p.getZ(k), d = line(x, z); if (rnd() > .06 + Math.min(1, d / 1.1) ** 2) continue; L.push([x + span(-.05, .05), p.getY(k), z + span(-.05, .05), .010 + .05 * Math.pow(rnd(), 3), rnd() < .35 ? span(.5, 1) : span(0, .4)]); }
  scatter("Steinweg_neu", L); }

// ---- bushes
sprites.colorSpace = THREE.SRGBColorSpace; sprites.anisotropy = 8;
function cross(k) {                          // the filmed bush on three crossing cards, with a lower tilted one
  const pos = [], uv = [], idx = [], u0 = k / 3 + .004, u1 = (k + 1) / 3 - .004;
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4 + .2, x = Math.cos(a), z = Math.sin(a), n = pos.length / 3, fl = i % 2; pos.push(-x, -.34, -z, x, -.34, z, x, 1.42, z, -x, 1.42, -z); uv.push(fl ? u1 : u0, 0, fl ? u0 : u1, 0, fl ? u0 : u1, 1, fl ? u1 : u0, 1); idx.push(n, n + 1, n + 2, n, n + 2, n + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
const cardMat = new THREE.MeshBasicMaterial({ map: sprites, side: THREE.DoubleSide, alphaTest: .42 });
cardMat.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace("#include <alphatest_fragment>", "vec2 tx = vMapUv * vec2(1536.0, 512.0); float lod = max(0.0, 0.5 * log2(max(dot(dFdx(tx), dFdx(tx)), dot(dFdy(tx), dFdy(tx))))); diffuseColor.a *= 1.0 + lod * 0.32;\n#include <alphatest_fragment>"); };
const blob = (() => { const c = Object.assign(document.createElement("canvas"), { width: 64, height: 64 }), x = c.getContext("2d"), g = x.createRadialGradient(32, 32, 3, 32, 32, 32); g.addColorStop(0, "rgba(28,24,20,.62)"); g.addColorStop(.55, "rgba(28,24,20,.36)"); g.addColorStop(1, "rgba(28,24,20,0)"); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const shadeMat = new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), flat = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
function plants(set) {
  const L = orte.busch[set].filter(([x, z]) => mask(x, z)[1] < .3), grp = new THREE.Group(), up = new THREE.Vector3(0, 1, 0), n = new THREE.Vector3(), Rn = new THREE.Quaternion(); grp.name = set === "Buesche" ? "Buesche" : "Buesche_neu_Hang";
  const pick = L.map(() => Math.floor(rnd() * 3));
  const sh = new THREE.InstancedMesh(flat, shadeMat, L.length); sh.frustumCulled = false; sh.renderOrder = 1;
  L.forEach(([x, z, r, y], i) => { const e = .5, h = (a, b) => floor(a, b) ?? y; n.set(h(x - e, z) - h(x + e, z), 2 * e, h(x, z - e) - h(x, z + e)).normalize(); if (n.y < .6) n.copy(up); Rn.setFromUnitVectors(up, n); const w = Math.max(.2, r) * 1.45; sh.setMatrixAt(i, M.compose(P.set(x + r * .35, h(x, z) + .03, z - r * .12), Rn, Sc.set(w, 1, w))); });
  grp.add(sh);
  [0, 1, 2].forEach(k => { const id = L.map((_, i) => i).filter(i => pick[i] === k), im = new THREE.InstancedMesh(cross(k), cardMat, id.length); im.frustumCulled = false;
    id.forEach((q, i) => { const [x, z, r, y, h] = L[q], s = Math.min(1.05, Math.max(.17, r * 1.12)) * span(.9, 1.15), t = span(.82, 1.12), hh = span(.82, 1.05); im.setMatrixAt(i, M.compose(P.set(x, (floor(x, z) ?? y) - .02, z), R.setFromEuler(E.set(span(-.08, .08), span(0, 6.3), span(-.08, .08))), Sc.set(s, s * hh, s))); im.setColorAt(i, col.setRGB(t * 1.02, t, t * .97)); }); grp.add(im); });
  neu.push(grp);
}

if (!mobile) { plants("Buesche"); plants("Buesche_Hang"); }

// ---- hotel: every window becomes a real one, long rows get balconies
const wall = model.getObjectByName("Hotel_Waende"); wall.material = wall.material.clone();
{ wall.material.onBeforeCompile = sh => { sh.vertexShader = "varying vec3 hp;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n hp = position;"); sh.fragmentShader = "varying vec3 hp;\n" + head.split("vec3 ohne")[0].replace(/^uniform.*\n/, "") + endOf(sh.fragmentShader, `
  { vec3 n = normalize(cross(dFdx(hp), dFdy(hp))); float u = dot(hp.xz, normalize(vec2(-n.z, n.x) + 1e-5)), senk = 1.0 - smoothstep(0.5, 0.8, abs(n.y));
    float fleck = fb(vec2(u, hp.y) * 0.22), korn = vn(vec2(u, hp.y) * 9.0) * 0.5 + vn(vec2(u, hp.y) * 23.0) * 0.5, lauf = vn(vec2(u * 2.3, hp.y * 0.13)) * vn(vec2(u * 7.0, hp.y * 0.25));
    vec3 c = gl_FragColor.rgb * mix(1.0, 0.86 + 0.28 * fleck, senk) * (0.96 + 0.08 * korn); c *= 1.0 - senk * 0.22 * smoothstep(0.25, 0.6, lauf);
    gl_FragColor.rgb = c; }`); }; wall.material.customProgramCacheKey = () => "putz"; wall.material.needsUpdate = true; }
const boxG = new THREE.BoxGeometry(1, 1, 1);
{
  const F = orte.fenster, grp = new THREE.Group(); grp.name = "Hotel_neu"; const parts = {};
  const mats = { rahmen: new THREE.MeshLambertMaterial({ color: 0xffffff }), glas: new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .06, metalness: .55, envMap: echt(), envMapIntensity: .9 }), stoff: new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide }), dunkel: new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .34, depthWrite: false }) };
  const B = new THREE.Matrix4(), T = new THREE.Vector3(), O = new THREE.Vector3(), U = new THREE.Vector3(0, 1, 0), L = new THREE.Matrix4();
  const put = (m, f, du, dy, dn, w, h, d, c, tilt = 0) => { T.set(f[3], 0, f[4]).normalize(); O.set(f[5], 0, f[6]).normalize(); B.makeBasis(T, U, O).setPosition(f[0] + T.x * du + O.x * dn, f[1] + dy, f[2] + T.z * du + O.z * dn); if (T.clone().cross(U).dot(O) < 0) { T.negate(); B.makeBasis(T, U, O).setPosition(f[0] - T.x * du + O.x * dn, f[1] + dy, f[2] - T.z * du + O.z * dn); } L.makeRotationX(tilt); B.multiply(L).multiply(L.makeScale(w, h, d)); (parts[m] ||= []).push([B.clone(), new THREE.Color(c)]); };
  const lange = new Map(); F.forEach(f => { const k = Math.round(f[3] * 20) + "|" + Math.round((f[0] * f[5] + f[2] * f[6]) * 2); lange.set(k, (lange.get(k) || 0) + 1); });
  for (const f of F) { const k = Math.round(f[3] * 20) + "|" + Math.round((f[0] * f[5] + f[2] * f[6]) * 2), gross = lange.get(k) >= 12, zu = rnd();
    const tuer = gross, h = tuer ? 2.15 : 1.35, w = tuer ? 1.9 : 1.15, my = tuer ? -.42 : 0, fr = 0xe9e4d8, t = .10;
    put("glas", f, 0, my, .015, w, h, .02, zu < .5 ? 0x5a6a74 : 0x3c474e);
    if (zu < .55) put("stoff", f, (rnd() < .5 ? -1 : 1) * w * .25, my, .03, w * .46, h * .97, .004, zu < .3 ? 0xd9d2c2 : 0xb9ad98);        // curtains
    for (const s of [-1, 1]) { put("rahmen", f, s * (w / 2), my, .07, t, h + t, .20, fr); put("rahmen", f, 0, my + s * h / 2, .07, w + t, t, .20, fr); } put("rahmen", f, 0, my, .05, .05, h, .05, fr);
    put("dunkel", f, 0, my + h / 2 - .16, .035, w, .30, .004, 0x15120f);                                                                   // shadow of the lintel
    if (!tuer) put("rahmen", f, 0, -h / 2 - .1, .12, w + .3, .07, .28, 0xd8cdb8);
    if (tuer) { const bw = 2.95, bt = 1.25; put("rahmen", f, 0, -1.55, bt / 2, bw, .16, bt, 0xddd3c0); put("dunkel", f, 0, my + .15, .028, bw, 2.4, .004, 0x1c1712);
      put("glas", f, 0, -1.0, bt - .03, bw - .1, .85, .02, 0x9fb0b4); put("rahmen", f, 0, -.55, bt - .03, bw, .05, .06, 0xcfcac0); put("rahmen", f, bw / 2, -.1, bt / 2, .12, 2.9, bt, 0xd9cdb6); } }
  for (const [m, l] of Object.entries(parts)) { const im = new THREE.InstancedMesh(boxG, mats[m], l.length); l.forEach(([a, c], i) => { im.setMatrixAt(i, a); im.setColorAt(i, c); }); im.frustumCulled = false; if (m === "dunkel") im.renderOrder = 2; grp.add(im); }
  neu.push(grp);
}

// ---- car
function echt() {                  // the real surroundings: the panorama of the place, sand below the horizon
  if (real) return real; const c = Object.assign(document.createElement("canvas"), { width: 2048, height: 1024 }), x = c.getContext("2d"); x.drawImage(panoBild, 0, 0, 2048, 1024);
  const g = x.createLinearGradient(0, 512, 0, 1024); g.addColorStop(0, "rgba(168,150,124,.25)"); g.addColorStop(.12, "#a8967c"); g.addColorStop(1, "#6d6152"); x.fillStyle = g; x.fillRect(0, 505, 2048, 519);
  const s = x.createRadialGradient(560, 235, 0, 560, 235, 70); s.addColorStop(0, "#fff"); s.addColorStop(.3, "#fffaf0"); s.addColorStop(1, "rgba(255,250,240,0)"); x.fillStyle = s; x.fillRect(480, 160, 160, 150);
  const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; return real = new THREE.PMREMGenerator(renderer).fromEquirectangular(t).texture;
}
const wagen = model.children.filter(m => m.name.startsWith("Auto_") && m.material.isMeshPhysicalMaterial).map(m => [m, m.material]), [e0, e1, e2] = info.shadow.map(a => new THREE.Vector3(...a));
const ax = e1.clone().sub(e0).normalize(), ay = e2.clone().sub(e1).normalize(), mid = e0.clone().add(e2).multiplyScalar(.5), az = ax.clone().cross(ay).normalize(); if (az.y < 0) az.negate();
const carM = new THREE.Matrix4().makeBasis(ax, ay, az).setPosition(mid), carI = carM.clone().invert();
for (const [m, alt] of wagen) {
      const n = m.name.slice(5), k = alt.clone(); k.envMap = echt(); k.envMapIntensity = 1;
      if (n === "Lack_grau") Object.assign(k, { metalness: .82, roughness: .34, clearcoat: 1, clearcoatRoughness: .04 }); if (n === "Dach_weiss") Object.assign(k, { metalness: 0, roughness: .35, clearcoat: 1, clearcoatRoughness: .05 });
      if (n === "Reifen" || n === "Kunststoff") Object.assign(k, { roughness: .82, metalness: 0, clearcoat: 0 }); if (n === "Alu") Object.assign(k, { metalness: .9, roughness: .28 }); if (n === "Glas") Object.assign(k, { metalness: .1, roughness: .02, envMapIntensity: 1.5 });
      if (/Scheinwerfer|Chrom/.test(n)) Object.assign(k, { metalness: .6, roughness: .05, envMapIntensity: 1.8 });
      k.onBeforeCompile = sh => { sh.uniforms.uInv = { value: carI }; sh.vertexShader = "uniform mat4 uInv; varying vec3 cp; varying vec3 cn;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n cp = (uInv * vec4(position, 1.0)).xyz; cn = normalize((uInv * vec4(normal, 0.0)).xyz);");
        sh.fragmentShader = "varying vec3 cp; varying vec3 cn;\n" + head.split("vec3 ohne")[0].replace(/^uniform.*\n/, "") + sh.fragmentShader
          .replace("#include <color_fragment>", `#include <color_fragment>
            ${n === "Lack_grau" ? "diffuseColor.rgb = vec3(0.125, 0.134, 0.128) * (0.9 + 0.25 * vh(floor(cp.xy * 900.0) + floor(cp.z * 900.0)));" : ""}${n === "Glas" ? "diffuseColor.rgb = vec3(0.012, 0.016, 0.018);" : ""}
            float hoehe = cp.z, st = 0.0;
            float fl = fb(cp.xz * 3.1 + cp.y * 1.7), fe = vn(cp.xz * 38.0) * 0.5 + vn(cp.yz * 61.0) * 0.5; st = smoothstep(1.05, 0.15, hoehe + (fl - 0.5) * 0.7) * 0.85 + smoothstep(0.35, 0.95, cn.z) * (0.35 + 0.5 * fl);
            st *= 0.55 + 0.75 * smoothstep(0.3, 0.7, fl); st = clamp(st * (0.7 + 0.6 * fe), 0.0, 0.88); ${n === "Glas" ? "st *= 0.42; float wi = length(vec2(abs(cp.y) - 0.28, (cp.z - 0.95) * 1.2)); if (cp.x > 0.2) st *= smoothstep(0.50, 0.56, wi);" : ""}${n === "Reifen" ? "st = max(st, 0.55);" : ""}
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.46, 0.38, 0.27), st);`)
          .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.95, st);").replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\n metalnessFactor *= 1.0 - st;").replace("material.clearcoat = clearcoat;", "material.clearcoat = clearcoat * (1.0 - st);"); };
      k.customProgramCacheKey = () => "staub" + n; m.material = k;
}

// ---- only now, with everything ready, the old parts go
for (const n of ["Splitt_Route", "Splitt_Weit", "Splitt_Hang", "Buesche", "Buesche_Hang", "Hotel_Fenster"]) { const m = model.getObjectByName(n); if (m) { model.remove(m); m.geometry.dispose(); } }
model.add(...neu);
}
