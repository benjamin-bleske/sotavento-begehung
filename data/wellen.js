// Gentle movement of the sea in the 360° panorama (seen from about 155 m, so no 3D waves).
// The photographed water drifts towards the shore, computed in metres on the water plane; the foam edge runs
// up and back, wind streaks pass and a little glitter shows. Only inside the water mask, the sand never moves.
// Maps: fuertev/wellen/maske.py, karten.py
export async function wellen({ THREE, scene, DIR, mobile, ver }) {
  const L = new THREE.TextureLoader(), dir = mobile ? DIR : DIR + "neu/";
  const [pic, map, flow] = await Promise.all(["meer.jpg", "meer_karte.png", "meer_fluss.png"].map(n => L.loadAsync(dir + n + ver)));
  pic.colorSpace = THREE.SRGBColorSpace;
  for (const t of [pic, map, flow]) { t.generateMipmaps = t === pic; t.minFilter = t === pic ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; }
  // part of the panorama (8192 x 4096) that holds the sea
  const X0 = 3072, X1 = 6656, Y0 = 2032, Y1 = 2368, nx = 48, ny = 6, P = [], I = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const a = ((X0 + (X1 - X0) * i / nx) / 8192 - .5) * 2 * Math.PI, e = (.5 - (Y0 + (Y1 - Y0) * j / ny) / 4096) * Math.PI;
    P.push(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e));
    if (i < nx && j < ny) { const k = j * (nx + 1) + i; I.push(k, k + 1, k + nx + 1, k + 1, k + nx + 2, k + nx + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
  const time = { value: 0 };
  const mat = new THREE.ShaderMaterial({
    uniforms: { t: time, pic: { value: pic }, map: { value: map }, flow: { value: flow } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    vertexShader: `varying vec3 d; void main() { d = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = vec4(p.xy, p.w * 0.999999, p.w); }`,
    fragmentShader: `precision highp float;
      uniform float t; uniform sampler2D pic, map, flow; varying vec3 d;
      const float EYE = 155.0, PI = 3.14159265;
      float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
      vec2 uvOf(vec3 r) { r = normalize(r); return vec2(((atan(r.z, r.x) / (2. * PI) + .5) * 8192. - ${X0}.) / ${X1 - X0}., 1. - ((.5 - asin(r.y) / PI) * 4096. - ${Y0}.) / ${Y1 - Y0}.); }
      vec3 water(vec2 p) { return texture2D(pic, uvOf(vec3(p.x, -EYE, p.y))).rgb; }
      void main() {
        vec3 r = normalize(d); vec2 uv = uvOf(r); vec3 m = texture2D(map, uv).rgb;
        if (m.r < .004) discard;
        vec2 p = r.xz * EYE / max(-r.y, .0073); float far = length(p), shore = m.g * m.g * 400.;
        vec2 f = normalize(texture2D(flow, uv).rg * 2. - 1. + 1e-4);
        float big = noise(p / 130.);
        // two copies of the photo drift shorewards in turn, each fades out before it starts again
        float reach = 26. * smoothstep(3., 70., shore) * (.75 + .5 * big), T = 9.;
        float a = fract(t / T + big * 1.7), b = fract(a + .5), w = abs(a * 2. - 1.);
        float bob = 2.2 * sin(t * .8 + shore * .11 + big * 9.) * smoothstep(2., 30., shore);
        vec3 c = mix(water(p - f * (a * reach + bob)), water(p - f * (b * reach + bob)), w);
        // swell lines and slow wind streaks, faded where they would get finer than a pixel
        float px = max(length(dFdx(p)), length(dFdy(p)));
        float bend = 26. * noise(p / 160. + t * .02) + 9. * noise(p / 45.);
        float swell = sin((shore + bend) / 6.5 + t * .62) * (1. - smoothstep(240., 370., shore)) * (1. - smoothstep(5., 16., px)) * smoothstep(.35, .75, noise(p / 75. + t * .02));
        float gust = noise(vec2(dot(p, vec2(.8, .6)) / 900. - t * .035, dot(p, vec2(-.6, .8)) / 260.)) + .5 * noise(p / 210. + t * vec2(-.05, .03)) - .75;
        c *= 1. + .045 * swell * smoothstep(8., 40., shore) + .10 * gust * smoothstep(20., 150., shore);
        // breakers: short pieces of crest run in and die at the beach
        float s = shore + 8. * noise(p / 34.) + 2.5 * noise(p / 10.);
        float run = s / 30. + t / 9., cr = fract(run), id = floor(run);
        float piece = smoothstep(.56, .74, noise(p / 44. + id * vec2(17.3, 5.1)));
        float crest = smoothstep(.0, .05, cr) * (1. - smoothstep(.07, .30, cr)) * piece * smoothstep(4., 12., shore) * (1. - smoothstep(38., 75., shore));
        float grain = .55 + .75 * noise(p * vec2(.55) + t * .15);
        // foam edge on the beach, up and back
        float up = 3.5 + 3.5 * sin(t * .55 + 5. * noise(p / 80.)) + 2. * noise(p / 9. + t * .12);
        float edge = (1. - smoothstep(up, up + 3., shore)) * .75;
        float foam = clamp((crest * .8 + edge * .8) * grain, 0., .85) * (1. - smoothstep(2500., 5200., far));
        c = mix(c, vec3(.80, .84, .85), foam);
        // a little glitter, more towards the sun (south-west)
        vec2 cell = floor(uv * vec2(${mobile ? "900., 168." : "1800., 336."})); vec2 ce = fract(uv * vec2(${mobile ? "900., 168." : "1800., 336."})) - .5; float k = hash(cell), sun = smoothstep(.35, 1., uv.x);
        float gl = step(.965, k) * (1. - smoothstep(.1, .5, length(ce))) * pow(max(0., sin(t * (1.2 + 2. * hash(cell + 9.)) + k * 900.)), 12.) * smoothstep(60., 300., shore);
        c += gl * (.012 + .075 * sun);
        gl_FragColor = linearToOutputTexel(vec4(c, m.r));
      }`
  });
  const mesh = new THREE.Mesh(g, mat); mesh.name = "Wellen"; mesh.frustumCulled = false; mesh.renderOrder = -1000; mesh.raycast = () => {};
  mesh.onBeforeRender = () => { time.value = performance.now() / 1000 % 3600; };
  scene.add(mesh);
  return mesh;
}
