// Colours taken from the aerial photo: one median colour per hotel roof, and the colour of the tree crowns.
export function farben({ THREE, terrain }) {
  const img = terrain.getObjectByName("mid").material.map.image;                      // 1600 m, x and z from -800
  const c = Object.assign(document.createElement("canvas"), { width: img.width, height: img.height }), g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(img, 0, 0);
  const k = img.width / 1600, mid = a => a.sort((p, q) => p - q)[a.length >> 1];
  const median = list => new THREE.Color().setRGB(...[0, 1, 2].map(i => mid(list.map(p => p[i])) / 255), THREE.SRGBColorSpace);
  // the crowns round a spot: of the pixels within r metres the darker ones, greenish ones first
  function krone(x, z, r = 2.5) {
    const s = Math.max(3, Math.round(2 * r * k)), d = g.getImageData(Math.round((x + 800) * k - s / 2), Math.round((z + 800) * k - s / 2), s, s).data, all = [];
    for (let i = 0; i < d.length; i += 4) all.push([d[i], d[i + 1], d[i + 2]]);
    all.sort((p, q) => p[0] + p[1] + p[2] - q[0] - q[1] - q[2]);
    const green = all.slice(0, Math.ceil(all.length * .7)).filter(p => p[1] - (p[0] + p[2]) / 2 >= 4);      // crown pixels only, no asphalt or sand
    return green.length > 3 ? median(green) : (belt ||= krone(-62, 489, 12)).clone();                     // else the crowns of the big tree belt
  }
  let belt;
  // hotel roofs: every connected roof surface gets the median colour of its own patch of the photo, plus an edge
  function daecher(mesh) {
    const geo = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry, p = geo.attributes.position, uv = geo.attributes.uv, n = p.count / 3;
    const key = i => [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 50)).join(), owner = [...Array(n).keys()], find = i => owner[i] === i ? i : owner[i] = find(owner[i]), seen = new Map();
    for (let t = 0; t < n; t++) for (let j = 0; j < 3; j++) { const v = key(3 * t + j); if (seen.has(v)) owner[find(t)] = find(seen.get(v)); else seen.set(v, t); }
    const parts = new Map(); for (let t = 0; t < n; t++) (parts.get(find(t)) || parts.set(find(t), []).get(find(t))).push(t);
    const pos = [], col = [];
    for (const tris of parts.values()) {
      const pixels = [], edges = new Map();
      for (const t of tris) {
        for (let a = .05; a < 1; a += .09) for (let b = .05; a + b < 1; b += .09) {
          const w = [a, b, 1 - a - b], u = w.reduce((s, f, j) => s + f * uv.getX(3 * t + j), 0), v = w.reduce((s, f, j) => s + f * uv.getY(3 * t + j), 0);
          pixels.push([u * img.width, (1 - v) * img.height]);
        }
        for (let j = 0; j < 3; j++) { const a = 3 * t + j, b = 3 * t + (j + 1) % 3, e = [key(a), key(b)].sort().join("|"); edges.has(e) ? edges.delete(e) : edges.set(e, [a, b]); }
      }
      const data = pixels.map(([x, y]) => g.getImageData(Math.min(img.width - 1, x | 0), Math.min(img.height - 1, y | 0), 1, 1).data);
      const top = median(data), side = top.clone().multiplyScalar(.62), add = (i, lift, cl) => { pos.push(p.getX(i), p.getY(i) + lift, p.getZ(i)); col.push(cl.r, cl.g, cl.b); };
      for (const t of tris) for (let j = 0; j < 3; j++) add(3 * t + j, .3, top);
      for (const [a, b] of edges.values()) for (const [i, lift] of [[a, -.1], [b, -.1], [b, .42], [a, -.1], [b, .42], [a, .42]]) add(i, lift, side);
    }
    const out = new THREE.BufferGeometry(); out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    mesh.geometry = out; mesh.material = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
    return parts.size;
  }
  // palms modelled in Blender: their green parts take the crown colour of the photo at their place
  function palmen(mesh) {
    const p = mesh.geometry.attributes.position, col = mesh.geometry.attributes.color; if (!col) return;
    const cache = new Map();
    for (let i = 0; i < p.count; i++) {
      if (!(col.getY(i) > col.getX(i) * 1.05)) continue;                              // trunks stay brown
      const at = Math.round(p.getX(i) / 6) + "," + Math.round(p.getZ(i) / 6); let c = cache.get(at);
      if (!c) cache.set(at, c = krone(Math.round(p.getX(i) / 6) * 6, Math.round(p.getZ(i) / 6) * 6, 3));
      col.setXYZ(i, c.r, c.g, c.b);
    }
    col.needsUpdate = true; mesh.material.color?.set(0xffffff);
  }
  return { krone, daecher, palmen };
}
