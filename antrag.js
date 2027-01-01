// The proposal at the end of the route: the two are beamed in while one walks up, then the camera goes
// into her eyes, into his, out to the side for the kiss.
// Data: data/antrag.{json,bin}, exported from antrag/antrag.blend (Antrag_Ort: she faces east)
import * as THREE from "three";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const MEET = 17;          // metres before the end of the route where they appear

export async function antrag(scene, base, ground) {
  const stamp = `?t=${Date.now()}`;
  const info = await (await fetch("data/antrag.json" + stamp)).json(), buf = await (await fetch("data/antrag.bin" + stamp)).arrayBuffer();
  const f32 = ([o, n]) => new Float32Array(buf, o, n), u32 = ([o, n]) => new Uint32Array(buf, o, n), u8 = ([o, n]) => new Uint8Array(buf, o, n);
  const root = new THREE.Group(); root.rotation.x = -Math.PI / 2; root.visible = false; scene.add(root);   // Blender z up -> y up
  const uShow = { value: 0 }, uTime = { value: 0 }, uBox = { value: 1 }, loader = new THREE.TextureLoader();

  // beamed in: first a body of pure light, which then turns into the real person. No holes, no particles.
  const NOISE = `float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
          return mix(mix(mix(h3(i), h3(i+vec3(1,0,0)), f.x), mix(h3(i+vec3(0,1,0)), h3(i+vec3(1,1,0)), f.x), f.y),
                     mix(mix(h3(i+vec3(0,0,1)), h3(i+vec3(1,0,1)), f.x), mix(h3(i+vec3(0,1,1)), h3(i+vec3(1,1,1)), f.x), f.y), f.z); }
        // tall thin curtains of light, running up and down
        float curtain(vec3 p, float t){ return n3(vec3(p.x * 26.0, p.y * 1.3 - t * 1.7, p.z * 26.0)) * 0.6 + n3(vec3(p.x * 61.0, p.y * 2.6 + t * 2.6, p.z * 61.0)) * 0.4; }\n`;
  function dissolve(mat, rim, lens, small) {      // small: the ring box, beamed in on its own and with finer curtains
    mat.onBeforeCompile = sh => {
      sh.uniforms.uShow = small ? uBox : uShow; sh.uniforms.uTime = uTime;
      sh.vertexShader = "varying vec3 vW;\n" + sh.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\n vW = (modelMatrix * vec4(transformed, 1.0)).xyz;");
      sh.fragmentShader = "uniform float uShow, uTime;\nvarying vec3 vW;\n" + NOISE
        + sh.fragmentShader.replace("#include <dithering_fragment>", `#include <dithering_fragment>
        ${rim ? `float fr = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.2);
        gl_FragColor.rgb += ${rim} * fr;` : ""}
        ${lens ? "" : "gl_FragColor.a = 1.0;"}
        if (uShow < 0.999) {
          float cu = curtain(vW * ${small ? "vec3(3.0, 5.0, 3.0)" : "1.0"}, uTime), hell = 1.0 - smoothstep(0.50, 0.96, uShow + (cu - 0.5) * 0.22);
          float kante = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 1.5);
          vec3 licht = mix(vec3(0.42, 0.68, 1.0), vec3(1.0), smoothstep(0.35, 0.75, cu)) * (0.72 + 0.45 * cu + 0.35 * kante);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, licht, hell);
          gl_FragColor.a *= smoothstep(0.14, 0.46, uShow + (cu - 0.5) * 0.10);
          ${small ? "if (gl_FragColor.a < 0.01) discard;" : ""}
        }`);
    };
    mat.customProgramCacheKey = () => "beam" + (rim || "") + !!lens + !!small;
    return mat;
  }
  const mats = {};
  function material(name, small) {
    const key = small ? name + "+box" : name;
    if (mats[key]) return mats[key];
    const d = info.materials[name], skin = /^(Haut|Lippen)_/.test(name), hair = /Haare|Bart|Braue/.test(name), lens = name === "Glas_Brille";
    const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(...d.color), roughness: Math.max(.25, d.rough), metalness: d.metal * .6, side: THREE.DoubleSide });
    m.emissive = new THREE.Color(...d.emit); m.emissiveIntensity = d.glow;
    if (d.map) { m.map = loader.load("data/" + d.map + stamp); m.map.colorSpace = THREE.SRGBColorSpace; m.emissive.set(0xffffff); m.emissiveMap = m.map; m.emissiveIntensity = .12; }
    let rim = null;
    if (skin) {          // solid warm skin, he a little darker; only a soft glow along the outline
      m.side = THREE.FrontSide; m.emissiveIntensity = d.glow + .06; m.roughness = .5;
      rim = name === "Haut_Er" ? "vec3(0.16, 0.08, 0.04)" : name === "Lippen_Er" ? "vec3(0.10, 0.05, 0.03)" : "vec3(0.22, 0.12, 0.07)";
    }
    if (hair) { m.emissiveIntensity = .035; m.roughness = .5; }
    if (lens) { m.transparent = true; m.opacity = .72; m.roughness = .05; m.depthWrite = false; }
    if (name === "Gold" || name === "Metall" || name === "Reissverschluss" || name === "Uhr_Gehaeuse") { m.emissive.copy(m.color); m.emissiveIntensity = .15; }
    if (name === "Samt") { m.roughness = 1; m.metalness = 0; }
    if (name === "LED") { m.emissive.set(0xfff0d0); m.emissiveIntensity = 0; }
    if (name === "Stein") { m.emissive.set(0xdcefff); m.emissiveIntensity = 1.1; }
    if (!lens) { m.blending = THREE.CustomBlending; m.blendSrc = THREE.SrcAlphaFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; }   // can fade in, yet is drawn with the solid things
    m.name = name;
    return mats[key] = dissolve(m, rim, lens, small);
  }
  // his skin again, with the light beard shadow mixed in per point (linear colours as in the blend)
  function shadowed(name) {
    const key = name + "+bart";
    if (!mats[key]) { delete mats[name]; const m = material(name); delete mats[name]; m.vertexColors = true; mats[key] = m; }
    return mats[key];
  }

  // skinned people: the skin matrix of every bone comes ready-made for every frame
  const people = {};
  for (const [who, p] of Object.entries(info.people)) {
    const g = new THREE.Group(); g.matrixAutoUpdate = false; g.matrix.set(...p.world); root.add(g);
    const bones = p.bones.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; return b; });
    people[who] = { g, bones, skeleton: new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4())), motion: f32(p.motion), shapes: Object.fromEntries(Object.entries(p.shapes).map(([k, r]) => [k, f32(r)])), head: [], morph: [], eye: V(...p.eye), headBone: p.head };
  }
  const box = new THREE.Group(), lid = new THREE.Group(), ringG = new THREE.Group(); root.add(box, ringG); box.add(lid);      // ringG: the ring leaves the box and ends on her finger
  for (const p of info.parts) {
    const attr = { position: new THREE.BufferAttribute(f32(p.pos), 3) };
    if (p.nor) attr.normal = new THREE.BufferAttribute(f32(p.nor), 3);
    if (p.uv) attr.uv = new THREE.BufferAttribute(f32(p.uv), 2);
    if (p.who) { attr.skinIndex = new THREE.BufferAttribute(u8(p.si), 4); attr.skinWeight = new THREE.BufferAttribute(f32(p.sw), 4); }
    const names = Object.keys(p.morphs), morph = names.map(k => new THREE.BufferAttribute(f32(p.morphs[k]), 3));
    for (const q of p.groups) {
      const geo = new THREE.BufferGeometry();
      for (const [k, a] of Object.entries(attr)) geo.setAttribute(k, a);
      geo.setIndex(new THREE.BufferAttribute(u32(q.idx), 1));
      if (!p.nor) geo.computeVertexNormals();
      if (morph.length) { geo.morphAttributes.position = morph; geo.morphTargetsRelative = true; }
      let mat;
      if (p.bart && q.mat === "Haut_Er") {
        const d = info.materials[q.mat].color, dark = [.13, .085, .065], b = f32(p.bart), c = new Float32Array(b.length * 3);
        for (let i = 0; i < b.length; i++) for (let k = 0; k < 3; k++) c[i * 3 + k] = 1 - Math.min(1, b[i] * .95) * (1 - dark[k] / d[k]);
        geo.setAttribute("color", new THREE.BufferAttribute(c, 3)); mat = shadowed(q.mat);
      } else mat = material(q.mat, !p.who);
      let mesh;
      if (p.who) {
        const P = people[p.who];
        mesh = new THREE.SkinnedMesh(geo, mat); mesh.bindMode = THREE.DetachedBindMode; mesh.bind(P.skeleton, new THREE.Matrix4()); P.g.add(mesh);
        if (q.head) P.head.push(mesh);
        if (morph.length) P.morph.push([mesh, names]);
      } else {
        mesh = new THREE.Mesh(geo, mat); mesh.matrixAutoUpdate = false; mesh.matrix.set(...p.local); ({ lid, ring: ringG }[p.box] || box).add(mesh);
      }
      mesh.frustumCulled = false; mesh.renderOrder = p.who ? 10 : 11; mesh.castShadow = q.mat !== "Glas_Brille";
    }
  }

  // the LED hidden in the lid lights the ring
  const lamp = new THREE.PointLight(0xffedcc, 0, .3, 2), ledOn = f32(info.led.on); lamp.position.set(...info.led.at); lid.add(lamp);
  const boxShow = info.boxbeam ? f32(info.boxbeam) : new Float32Array(info.frames).fill(1);

  // their shadow on the ground: a light that only casts it, and a patch of ground that only shows it
  const sun = new THREE.DirectionalLight(0xffffff, 0), patch = new THREE.PlaneGeometry(8, 8, 80, 80).rotateX(-Math.PI / 2);
  const shade = new THREE.Mesh(patch, new THREE.ShadowMaterial({ color: 0x141018, opacity: 0, depthWrite: false }));
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0005; sun.shadow.radius = 3;
  Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 14 }); sun.shadow.camera.updateProjectionMatrix();
  shade.receiveShadow = true; shade.renderOrder = 5; shade.visible = false; sun.visible = false; scene.add(sun, sun.target, shade);
  let laid = null;
  function lay(off) {                     // the patch follows the ground, never below the soles
    if (off === laid) return; laid = off;
    const P = Object.values(people).map(p => V().setFromMatrixPosition(p.g.matrix).applyAxisAngle(V(1, 0, 0), -Math.PI / 2));
    const c = P[0].clone().add(P[1]).multiplyScalar(.5), feet = base - off + c.y, a = patch.attributes.position;
    shade.position.set(c.x, 0, c.z);
    for (let i = 0; i < a.count; i++) a.setY(i, Math.max(feet, Math.min(feet + .25, ground(c.x + a.getX(i), c.z + a.getZ(i)))) + .015);
    a.needsUpdate = true; patch.computeBoundingSphere();
    sun.target.position.set(c.x, feet + .6, c.z); sun.position.copy(sun.target.position).add(V(-.64, .73, .25).setLength(7));
  }
  function cast(on, strength) { shade.visible = sun.visible = on; shade.material.opacity = .42 * strength; }

  // the small column of light in which the ring box appears
  const ray = new THREE.Mesh(new THREE.CylinderGeometry(.058, .058, .34, 40, 1, true).rotateX(Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uBox, uTime },
    vertexShader: `varying vec3 vP, vN, vV; void main() { vP = position; vec4 v = modelViewMatrix * vec4(position, 1.0); vV = -v.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * v; }`,
    fragmentShader: `uniform float uBox, uTime; varying vec3 vP, vN, vV;\n` + NOISE + `
      void main() {
        float an = smoothstep(0.0, 0.18, uBox) * (1.0 - smoothstep(0.60, 1.0, uBox)), ende = 1.0 - smoothstep(0.15, 1.0, abs(vP.z) / 0.17);
        float rund = abs(dot(normalize(vN), normalize(vV))), cu = curtain(vec3(vP.x * 5.0, vP.z * 5.0, vP.y * 5.0), uTime * 1.5), strahl = pow(smoothstep(0.35, 0.85, cu), 1.5);
        vec3 c = vec3(0.30, 0.55, 1.0) * (0.22 + 0.6 * strahl) + vec3(0.85, 0.94, 1.0) * strahl * strahl * 0.7;
        gl_FragColor = vec4(c * rund * ende * an, 1.0); }` }));
  ray.position.z = .025; ray.renderOrder = 12; ray.frustumCulled = false; ray.visible = false; box.add(ray);

  // pose everything at animation time t (seconds, 0..25)
  const q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), p0 = V(), p1 = V(), one = V(1, 1, 1);
  const boxM = f32(info.box.box), lidM = f32(info.box.lid), ringM = f32(info.box.ring), LAST = info.frames / info.fps;
  function frame(data, stride, t) { const f = Math.min(info.frames - 1, Math.max(0, t * info.fps)), i = Math.floor(f), j = Math.min(info.frames - 1, i + 1); return [i * stride, j * stride, f - i]; }
  function read(data, a, b, u, pos, quat, posFirst) {
    const qa = posFirst ? 3 : 0, pa = posFirst ? 0 : 4;
    quat.fromArray(data, a + qa).slerp(q1.fromArray(data, b + qa), u); pos.fromArray(data, a + pa).lerp(p1.fromArray(data, b + pa), u);
  }
  function pose(t) {
    for (const P of Object.values(people)) {
      const n = P.bones.length, [a, b, u] = frame(P.motion, n * 7, t);
      for (let k = 0; k < n; k++) { read(P.motion, a + k * 7, b + k * 7, u, p0, q0, false); P.bones[k].matrixWorld.compose(p0, q0, one); }
      const [i, j, w] = frame(null, 1, t);
      for (const [mesh, names] of P.morph) names.forEach((k, m) => mesh.morphTargetInfluences[m] = P.shapes[k] ? P.shapes[k][i] * (1 - w) + P.shapes[k][j] * w : 0);
    }
    let [a, b, u] = frame(boxM, 8, t); read(boxM, a, b, u, box.position, box.quaternion, true); box.scale.setScalar(boxM[a + 7] * (1 - u) + boxM[b + 7] * u);
    [a, b, u] = frame(ringM, 8, t); read(ringM, a, b, u, ringG.position, ringG.quaternion, true); ringG.scale.setScalar(ringM[a + 7] * (1 - u) + ringM[b + 7] * u);
    [a, b, u] = frame(lidM, 8, t); read(lidM, a, b, u, lid.position, lid.quaternion, true);
    const [i, j, w] = frame(null, 1, t), on = ledOn[i] * (1 - w) + ledOn[j] * w;
    lamp.intensity = .004 * on; if (mats["LED+box"]) mats["LED+box"].emissiveIntensity = 3 * on;
    // the ring box is beamed into his open hands: column of light around it, blue light on the palms
    const s = uBox.value = boxShow[i] * (1 - w) + boxShow[j] * w, on2 = s > 0 && s < 1;
    if (s <= 0) { box.scale.setScalar(.001); ringG.scale.setScalar(.001); }
    ray.visible = on2; if (on2) { lamp.intensity = .02 * Math.sin(Math.PI * s) ** 2; lamp.color.set(0x74aeff); } else lamp.color.set(0xffedcc);
  }
  const eye = who => { const P = people[who]; root.updateMatrixWorld(); return P.eye.clone().applyMatrix4(P.bones[P.headBone].matrixWorld).applyMatrix4(P.g.matrixWorld); };
  const ringAt = () => { root.updateMatrixWorld(); return ringG.getWorldPosition(V()); };

  // the beam: a column of light around each of them, opening from the middle, and its glow on the ground
  const beam = new THREE.Group(); beam.visible = false; scene.add(beam);
  const pillar = (inner) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.FrontSide, blending: THREE.AdditiveBlending, uniforms: { uShow, uTime, uIn: { value: inner } },
    vertexShader: `varying vec3 vP, vN, vV; void main() { vP = position; vec4 v = modelViewMatrix * vec4(position, 1.0); vV = -v.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * v; }`,
    fragmentShader: `uniform float uShow, uTime, uIn; varying vec3 vP, vN, vV;\n` + NOISE + `
      void main() {
        float an = smoothstep(0.0, 0.14, uShow) * (1.0 - smoothstep(0.70, 1.0, uShow)), offen = mix(0.08, 1.12, smoothstep(0.0, 0.34, uShow));
        float hoehe = abs(vP.y) / 1.12, ende = (1.0 - smoothstep(offen - 0.35, offen, hoehe)) * (1.0 - smoothstep(0.72, 1.0, hoehe));
        vec3 n = normalize(vN), v = normalize(vV); float rund = pow(clamp(abs(dot(normalize(n.xz), normalize(v.xz))), 0.0, 1.0), 1.8);      // bright in the middle, no hard outline
        float cu = curtain(vP + uIn * 3.0, uTime * 1.2), strahl = pow(smoothstep(0.42, 0.86, cu), 1.6);
        float glanz = pow(n3(vec3(vP.x * 70.0, vP.y * 24.0 - uTime * 5.0, vP.z * 70.0 + uTime * 3.0)), 9.0) * 3.0;
        vec3 c = vec3(0.30, 0.55, 1.0) * (0.16 + 0.55 * strahl) + vec3(0.85, 0.94, 1.0) * (strahl * strahl * 0.8 + glanz * 0.7);
        gl_FragColor = vec4(c * rund * ende * an * mix(0.75, 1.0, uIn) * mix(1.0, 0.5, smoothstep(0.2, 0.42, uShow)), 1.0); }` });
  const glow = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uShow }, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    vertexShader: `varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uShow; varying vec2 vP; void main() { float d = length(vP) / 1.3, an = smoothstep(0.08, 0.3, uShow) * (1.0 - smoothstep(0.65, 1.0, uShow)); gl_FragColor = vec4(vec3(0.35, 0.58, 1.0) * pow(max(0.0, 1.0 - d), 2.0) * 0.55 * an, 1.0); }` });
  const hull = [[.52, 0], [.33, 1]].map(([r, i]) => [new THREE.CylinderGeometry(r, r, 2.24, 48, 1, true), pillar(i)]), disc = new THREE.CircleGeometry(1.3, 40).rotateX(-Math.PI / 2);
  for (const who of Object.keys(people)) { const g = new THREE.Group(); g.name = who; for (const [geo, m] of hull) { const c = new THREE.Mesh(geo, m); c.position.y = 1.0; c.renderOrder = 12; g.add(c); } const d = new THREE.Mesh(disc, glow); d.position.y = .05; d.renderOrder = 11; g.add(d); beam.add(g); }
  function place() {                      // where they stand at the very beginning
    pose(0); root.updateMatrixWorld();
    for (const g of beam.children) { const e = eye(g.name); g.position.set(e.x, V().setFromMatrixPosition(people[g.name].g.matrixWorld).y, e.z); }
  }

  // ---- the film: camera and animation time as a function of show time T
  const END = 22.7;      // 1.1.2027: the film ends with the kiss, which has stood for a second by then
  const animTime = T => {   // [show time, animation time]
    const k = [[0, 0], [.8, 1.5], [7.8, 8.5], [9.8, 9.2], [18, 17.4], [19.6, 19.4], [21.7, 22.2], [END, 23.2]]      // 14.6..19.6: the ring is put on her finger, seen by him;
    for (let i = 1; i < k.length; i++) if (T <= k[i][0]) return k[i - 1][1] + (k[i][1] - k[i - 1][1]) * (T - k[i - 1][0]) / (k[i][0] - k[i - 1][0]);
    return LAST;
  };
  const bez = (a, m, b, u) => a.clone().multiplyScalar((1 - u) * (1 - u)).addScaledVector(m, 2 * u * (1 - u)).addScaledVector(b, u * u);
  // offsets of the camera are given for a couple standing exactly west-east; they turn with the two
  const stand = who => V().setFromMatrixPosition(people[who].g.matrix), line = stand("Er").sub(stand("Sie")), turn = Math.atan2(line.y, line.x);      // Blender axes: x east, y north
  const turned = (x, y, z) => V(x, y, z).applyAxisAngle(V(0, 1, 0), turn);
  let kiss = null;
  function middle() {       // where the two stand while kissing, and the spot to watch from (north, so the sea is behind)
    if (kiss) return kiss;
    pose(LAST); const c = eye("Sie").add(eye("Er")).multiplyScalar(.5);
    const look = V(c.x, c.y - .28, c.z), from = V(c.x, c.y - .02, c.z).add(turned(0, 0, -3.1));
    return kiss = { look, from };
  }
  function shot(T) {
    const t = animTime(T), { look: C, from: S } = middle();
    uTime.value = T; pose(t);
    const her = eye("Sie"), him = eye("Er"), ring = ringAt();
    const herSees = () => him.clone().lerp(ring, sm(5.9, 7.2, t) * .7);
    const hisSees = () => her.clone().add(V(0, -.1, 0)).lerp(ring, .72 * sm(14.0, 15.2, t) * (1 - sm(16.7, 17.8, t)));      // down to her hand and up again
    if (T < 7.8) return [her, herSees()];
    if (T < 9.8) { const u = sm(7.8, 9.8, T); return [bez(her, her.clone().add(him).multiplyScalar(.5).add(turned(0, .2, -1.15)), him, u), herSees().lerp(hisSees(), u)]; }
    if (T < 19.6) return [him, hisSees()];
    if (T < 21.4) { const u = sm(19.6, 21.4, T); return [bez(him, him.clone().add(turned(.5, .25, -1.6)), S, u), hisSees().lerp(C, sm(0, .7, u))]; }
    return [S, C];
  }

  let show = 0;           // 0..1: how far they have been beamed in
  const api = {
    END,
    ground(off) { root.position.y = base - off; kiss = null; lay(off); },
    reset() { show = 0; uShow.value = 0; root.visible = false; beam.visible = false; cast(false, 0); },
    // while walking: they are beamed in within four seconds, standing and waiting
    appear(dt) {
      if (!root.visible) { root.visible = true; place(); }
      show = Math.min(1, show + dt / 4); uShow.value = show; uTime.value += dt; beam.visible = show < 1;
      pose(0); cast(true, sm(.4, 1, show));
    },
    full() { root.visible = true; show = 1; uShow.value = 1; beam.visible = false; cast(true, 1); },
    firstEye() { pose(0); return [eye("Sie"), eye("Er")]; },
    shot,
    // no head in front of the lens
    heads(camera) { for (const who of Object.keys(people)) { const near = root.visible && camera.position.distanceTo(eye(who)) < .42; for (const m of people[who].head) m.visible = !near; } },
    get visible() { return root.visible; },
  };
  return api;
}
