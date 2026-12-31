// A few boulders, clearly bigger than the gravel around them, scattered beside the walking route.
// Placed at random but with a fixed seed, so every visit shows the same ones.
export function steine({ THREE, scene, at, total, ground, off }) {
  let s = 2908; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, between = (a, b) => a + rnd() * (b - a);
  const group = new THREE.Group(); scene.add(group);
  // weathered boulders: a fine ball, pressed in by a few soft planes, then lumpy at three scales, shaded smoothly
  const hash = (i, j, k) => { const v = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v); };
  const mix = (a, b, t) => a + (b - a) * t;
  function noise(x, y, z) {
    const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = t => t * t * (3 - 2 * t), u = f(x - i), v = f(y - j), w = f(z - k);
    return mix(mix(mix(hash(i, j, k), hash(i + 1, j, k), u), mix(hash(i, j + 1, k), hash(i + 1, j + 1, k), u), v), mix(mix(hash(i, j, k + 1), hash(i + 1, j, k + 1), u), mix(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), u), v), w) * 2 - 1;
  }
  const lumps = Array.from({ length: 5 }, (_, shape) => {
    const ball = new THREE.IcosahedronGeometry(1, 24), from = ball.attributes.position, index = [], points = [], seen = new Map();
    for (let i = 0; i < from.count; i++) {                  // shared corners, so the shading runs over the edges
      const key = [from.getX(i), from.getY(i), from.getZ(i)].map(c => Math.round(c * 1e4)).join();
      if (!seen.has(key)) { seen.set(key, points.length); points.push(new THREE.Vector3().fromBufferAttribute(from, i)); }
      index.push(seen.get(key));
    }
    const g = new THREE.BufferGeometry(), pos = new Float32Array(points.length * 3), col = new Float32Array(points.length * 3), c = new THREE.Color(), off = shape * 17.3;
    const cuts = Array.from({ length: 6 }, () => [new THREE.Vector3(between(-1, 1), between(-1, 1), between(-1, 1)).normalize(), between(.7, .95)]);
    points.forEach((v, i) => {
      for (const [n, d] of cuts) { const over = v.dot(n) - d; if (over > 0) v.addScaledVector(n, -over * .8); }
      const n = (k, o) => noise(v.x * k + off + o, v.y * k + off, v.z * k - off);
      const rough = .16 * n(1.7, 0) + .11 * (.5 - Math.abs(n(3.1, 5))) + .04 * (.5 - Math.abs(n(8, 9)));      // the folded noise gives ridges
      v.multiplyScalar(1 + rough);
      v.toArray(pos, i * 3);
      const shade = .45 + .5 * rough + .09 * n(14, 2) + .06 * n(31, 4) + .05 * Math.max(0, v.y);
      c.setRGB(shade * 1.04, shade, shade * .93, THREE.SRGBColorSpace).toArray(col, i * 3);
    });
    g.setIndex(index); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
    return g;
  });
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const grain = new THREE.TextureLoader().load("data/fels.jpg", t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true; });
  mat.onBeforeCompile = sh => {             // the grain of real basalt, laid on from three sides
    sh.uniforms.uRock = { value: grain };
    sh.vertexShader = "varying vec3 sP, sN;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n sN = normal; sP = position * vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz));");
    sh.fragmentShader = "uniform sampler2D uRock;\nvarying vec3 sP, sN;\n" + sh.fragmentShader.replace("#include <dithering_fragment>", `#include <dithering_fragment>
      vec3 k = pow(abs(normalize(sN)), vec3(4.0)); k /= k.x + k.y + k.z;
      float g = texture2D(uRock, sP.zy * 1.1).r * k.x + texture2D(uRock, sP.xz * 1.1).r * k.y + texture2D(uRock, sP.xy * 1.1).r * k.z;
      gl_FragColor.rgb *= clamp(1.0 + (g - 0.5) * 1.7, 0.5, 1.6);`);
  };
  const stones = [];
  for (let d = 14; d < total - 24; d += between(7, 13)) {   // not at the car, not where the two stand
    const [x, z] = at(d), [fx, fz] = at(d + 1), len = Math.hypot(fx - x, fz - z) || 1, side = rnd() < .5 ? -1 : 1;
    const r = between(.5, 1.0), away = 1.8 + r + between(0, 3.5);
    const px = x - (fz - z) / len * side * away + between(-1, 1), pz = z + (fx - x) / len * side * away + between(-1, 1);
    // the whole route must stay clear, also where it bends back
    let near = 1e9; for (let e = Math.max(0, d - 30); e < Math.min(total, d + 30); e += 1) { const [a, b] = at(e); near = Math.min(near, Math.hypot(a - px, b - pz)); }
    if (near < r + 1.3) continue;
    const m = new THREE.Mesh(lumps[stones.length % lumps.length], mat);
    m.scale.set(r * between(.9, 1.25), r * between(.75, 1.0), r * between(.9, 1.15)); m.rotation.set(between(-.2, .2), between(0, 6.28), between(-.2, .2));
    m.position.set(px, 0, pz); group.add(m); stones.push(m);
    m.visible = !(d > 262 && d < 305) && ![17, 18, 20].includes(stones.length - 1);      // nor those that lay on the tracks      // none on the last stretch before the cairn
  }
  const settle = () => { for (const m of stones) m.position.y = Math.min(...[[0, 0], [.6, 0], [-.6, 0], [0, .6], [0, -.6]].map(([a, b]) => ground(m.position.x + a * m.scale.x, m.position.z + b * m.scale.z))) + off() + m.scale.y * .62; group.position.y = -off(); };
  settle();
  return { group, settle, count: stones.length };
}
