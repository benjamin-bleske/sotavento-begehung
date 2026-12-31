// Bushes and loose stones over the rest of the hill (data/neu/huegel.json): bushes stand where the aerial photo shows one.
export async function huegel({ THREE, scene, ground, off, ver }) {
  const data = await (await fetch(`data/neu/huegel.json${ver}`)).json(), sprites = await new THREE.TextureLoader().loadAsync(`data/neu/busch.png${ver}`);
  sprites.colorSpace = THREE.SRGBColorSpace; sprites.anisotropy = 8;
  let s = 64; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, span = (a, b) => a + (b - a) * rnd();
  const M = new THREE.Matrix4(), P = new THREE.Vector3(), R = new THREE.Quaternion(), Sc = new THREE.Vector3(), E = new THREE.Euler(), col = new THREE.Color();
  // the same crossed cards as the bushes on the summit (data/neu/redesign.js)
  function cross(k) {
    const pos = [], uv = [], idx = [], u0 = k / 3 + .004, u1 = (k + 1) / 3 - .004;
    for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3 + .2, x = Math.cos(a), z = Math.sin(a), n = pos.length / 3; pos.push(-x, -.34, -z, x, -.34, z, x, 1.42, z, -x, 1.42, -z); uv.push(u0, 0, u1, 0, u1, 1, u0, 1); idx.push(n, n + 1, n + 2, n, n + 2, n + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
  }
  const cardMat = new THREE.MeshBasicMaterial({ map: sprites, side: THREE.DoubleSide, alphaTest: .42 });
  cardMat.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace("#include <alphatest_fragment>", "vec2 tx = vMapUv * vec2(1536.0, 512.0); float lod = max(0.0, 0.5 * log2(max(dot(dFdx(tx), dFdx(tx)), dot(dFdy(tx), dFdy(tx))))); diffuseColor.a *= 1.0 + lod * 0.32;\n#include <alphatest_fragment>"); };
  const bushes = new THREE.Group(), stones = new THREE.Group(); scene.add(bushes, stones);
  // in squares of 80 m, so what is out of sight is not drawn
  const squares = list => { const m = new Map(); for (const e of list) { const k = Math.floor(e[0] / 80) + "," + Math.floor(e[1] / 80); (m.get(k) || m.set(k, []).get(k)).push(e); } return [...m.values()]; };
  const cards = [0, 1, 2].map(cross);
  for (const list of squares(data.busch)) [0, 1, 2].forEach(k => {
    const own = list.filter((_, i) => i % 3 === k); if (!own.length) return;
    const mesh = new THREE.InstancedMesh(cards[k], cardMat, own.length);
    own.forEach(([x, z, r], i) => { const size = r * span(.85, 1.15), t = span(.82, 1.12); mesh.setMatrixAt(i, M.compose(P.set(x, ground(x, z) - .03, z), R.setFromEuler(E.set(0, span(0, 6.3), 0)), Sc.set(size, size * span(.75, 1), size))); mesh.setColorAt(i, col.setRGB(t * 1.02, t, t * .97)); });
    mesh.computeBoundingSphere(); bushes.add(mesh);
  });
  const rock = new THREE.IcosahedronGeometry(1, 0), rockMat = new THREE.MeshLambertMaterial({ flatShading: true });
  for (const list of squares(data.steine)) {
    const mesh = new THREE.InstancedMesh(rock, rockMat, list.length);
    list.forEach(([x, z, size, tone], i) => { mesh.setMatrixAt(i, M.compose(P.set(x, ground(x, z) + size * .12, z), R.setFromEuler(E.set(span(-.5, .5), span(0, 6.3), span(-.5, .5))), Sc.set(size, size * span(.45, .75), size * span(.7, 1)))); const c = .24 + .3 * tone * tone; mesh.setColorAt(i, col.setRGB(c * 1.05, c, c * .93, THREE.SRGBColorSpace)); });
    mesh.computeBoundingSphere(); stones.add(mesh);
  }
  const from = off(), settle = () => bushes.position.y = stones.position.y = from - off();
  return { bushes, stones, settle };
}
