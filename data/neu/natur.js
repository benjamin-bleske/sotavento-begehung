// Makes the modelled stone heaps look grown into the ground, like the photographed heap 2 (1.1.2027):
// sandy colours, an irregular foot instead of a circle, stones scattered around.
export function natur({ THREE, scene, model, ground, off }) {
  let s = 112027; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, between = (a, b) => a + rnd() * (b - a);
  // colours of the photographed heap and the sand around it (sRGB), dark to light
  const TONE = [[112, 100, 86], [134, 121, 104], [156, 142, 122], [174, 160, 138], [194, 180, 157]];
  const tone = () => { const t = TONE[Math.min(4, Math.floor(rnd() ** 1.1 * 5))], f = between(.93, 1.07); return new THREE.Color().setRGB(...t.map(c => Math.min(1, c * f / 255)), THREE.SRGBColorSpace); };

  // ---- heap 1
  const heap = model.getObjectByName("Haufen1_massiv"), core = model.getObjectByName("Haufen1_Kern");
  if (heap) {
    const all = heap.geometry.attributes.position; heap.geometry.computeBoundingBox();
    const box = heap.geometry.boundingBox, cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2, R = (box.max.x - box.min.x) / 2, H = box.max.y - box.min.y;
    // radius factor by direction: lobes and a longer side, strongest at the foot
    const form = (x, y, z) => {
      const a = Math.atan2(z - cz, x - cx), low = 1 - Math.min(1, Math.max(0, (y - box.min.y) / H));
      const f = .3 * Math.cos(a - 2.5) ** 2 - .16 + .2 * Math.sin(2 * a + .6) + .14 * Math.sin(3 * a + 2.1) + .08 * Math.sin(5 * a + .3);
      return 1 + f * (.35 + .65 * low);
    };
    // the single stones of the mesh: corners joined by triangles
    const index = heap.geometry.index, parent = Array.from({ length: all.count }, (_, i) => i);
    const find = i => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
    for (let i = 0; i < index.count; i += 3) { const a = find(index.getX(i)); parent[find(index.getX(i + 1))] = a; parent[find(index.getX(i + 2))] = a; }
    const stones = new Map(); for (let i = 0; i < all.count; i++) { const r = find(i); if (!stones.has(r)) stones.set(r, []); stones.get(r).push(i); }
    const colour = heap.geometry.attributes.color;
    for (const list of stones.values()) {
      const m = list.reduce((t, i) => [t[0] + all.getX(i) / list.length, t[1] + all.getY(i) / list.length, t[2] + all.getZ(i) / list.length], [0, 0, 0]);
      const f = form(...m) + between(-.08, .08), dx = (m[0] - cx) * (f - 1), dz = (m[2] - cz) * (f - 1), c = tone();
      const foot = ground(m[0] + dx, m[2] + dz) - ground(m[0], m[2]);      // follow the slope when moved outwards
      for (const i of list) { all.setXYZ(i, all.getX(i) + dx, all.getY(i) + foot, all.getZ(i) + dz); colour.setXYZ(i, c.r, c.g, c.b); }
    }
    all.needsUpdate = colour.needsUpdate = true; heap.geometry.computeBoundingSphere();
    if (core) {                                              // the dark filling behind the stones: sand-brown, same outline, a bit inside
      const p = core.geometry.attributes.position, k = core.geometry.attributes.color, c = new THREE.Color().setRGB(.40, .35, .29, THREE.SRGBColorSpace);
      for (let i = 0; i < p.count; i++) {
        const f = form(p.getX(i), p.getY(i), p.getZ(i)) * .93;
        p.setXYZ(i, cx + (p.getX(i) - cx) * f, p.getY(i), cz + (p.getZ(i) - cz) * f); k.setXYZ(i, c.r, c.g, c.b);
      }
      p.needsUpdate = k.needsUpdate = true; core.geometry.computeBoundingSphere();
    }
    // stones that have rolled off, thinning out unevenly
    const g = new THREE.IcosahedronGeometry(1, 1), q = g.attributes.position, v = new THREE.Vector3();
    const cuts = Array.from({ length: 8 }, () => [new THREE.Vector3(between(-1, 1), between(-1, 1), between(-1, 1)).normalize(), between(.5, .85)]);
    for (let i = 0; i < q.count; i++) { v.fromBufferAttribute(q, i); for (const [n, d] of cuts) { const over = v.dot(n) - d; if (over > 0) v.addScaledVector(n, -over); } q.setXYZ(i, v.x, v.y, v.z); }
    g.computeVertexNormals();
    const mesh = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ flatShading: true }), 420), o = new THREE.Object3D();
    for (let i = 0; i < mesh.count; i++) {
      const a = between(0, 6.283), rim = R * form(cx + Math.cos(a), box.min.y, cz + Math.sin(a)), d = rim * (.9 + rnd() ** 2.2 * .75), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
      const r = between(.025, .075) * (rnd() < .06 ? 2 : 1);
      o.position.set(x, ground(x, z) + off() + r * .25, z); o.scale.set(r * between(.9, 1.4), r * between(.5, .8), r * between(.9, 1.4)); o.rotation.set(between(-.3, .3), between(0, 6.28), between(-.3, .3)); o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix); mesh.setColorAt(i, tone());
    }
    mesh.name = "Haufen1_Streu"; scene.add(mesh);
  }
  // ---- the dark stones behind the horseshoe
  const back = model.getObjectByName("Haufen_Huf_Rueck");
  if (back) {
    const k = back.geometry.attributes.color, sand = new THREE.Color().setRGB(.60, .54, .46, THREE.SRGBColorSpace), c = new THREE.Color();
    for (let i = 0; i < k.count; i++) { c.setRGB(k.getX(i), k.getY(i), k.getZ(i)).lerp(sand, .6); k.setXYZ(i, c.r, c.g, c.b); }
    k.needsUpdate = true;
  }
}
