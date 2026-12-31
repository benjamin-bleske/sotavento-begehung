// No view through the ground: along the free edges of the modelled ground the plain terrain comes up to the edge
// (places from gipfel_modell/kanten.py), and every free edge gets a skirt that goes down into the terrain.
export async function heben(model, ver = "") {
  if (!model.getObjectByName("Gelaende_near")) return;                 // not in the phone version
  const J = await (await fetch(`data/neu/kanten.json${ver}`)).json(), key = (x, z) => Math.round(x * 1000) + "," + Math.round(z * 1000);
  for (const [names, list, up] of [[["Gelaende_near"], J.hoch, true], [["Boden_Route", "Boden_Hang"], J.runter, false]]) {
    const to = new Map(list.map(([x, z, y]) => [key(x, z), y]));
    for (const n of names) {
      const g = model.getObjectByName(n)?.geometry, p = g?.attributes.position; if (!p) continue;
      for (let i = 0; i < p.count; i++) { const y = to.get(key(p.getX(i), p.getZ(i))); if (y !== undefined && up === y > p.getY(i)) p.setY(i, y); }
      p.needsUpdate = true; g.computeBoundingSphere();
    }
  }
}
export function schuerzen(THREE, model, depth = .7) {
  for (const n of ["Gelaende_near", "Gelaende_mid", "Boden_Route", "Boden_Hang", "Steinweg_Boden", "Haufen_2_Fuss"]) {
    const m = model.getObjectByName(n); if (!m?.geometry.index) continue;
    const g = m.geometry, p = g.attributes.position, ix = g.index.array, ids = new Map(), id = new Uint32Array(p.count);
    for (let i = 0; i < p.count; i++) { const k = Math.round(p.getX(i) * 1000) + "," + Math.round(p.getY(i) * 1000) + "," + Math.round(p.getZ(i) * 1000); if (!ids.has(k)) ids.set(k, ids.size); id[i] = ids.get(k); }
    const N = ids.size, free = new Map();
    for (let t = 0; t < ix.length; t += 3) for (let c = 0; c < 3; c++) { const a = ix[t + c], b = ix[t + (c + 1) % 3], u = id[a], v = id[b]; if (u === v) continue; const k = Math.min(u, v) * N + Math.max(u, v); free.has(k) ? free.set(k, null) : free.set(k, [a, b]); }
    const edges = [...free.values()].filter(Boolean), low = new Map(), src = [];
    for (const e of edges) for (const a of e) if (!low.has(a)) { low.set(a, p.count + src.length); src.push(a); }
    const neu = new THREE.BufferGeometry();
    for (const [name, at] of Object.entries(g.attributes)) {
      const s = at.itemSize, arr = new at.array.constructor((p.count + src.length) * s); arr.set(at.array.subarray(0, p.count * s));
      src.forEach((a, i) => { for (let c = 0; c < s; c++) arr[(p.count + i) * s + c] = at.array[a * s + c]; if (name === "position") arr[(p.count + i) * s + 1] -= depth; });
      neu.setAttribute(name, new THREE.BufferAttribute(arr, s, at.normalized));
    }
    const idx = new Uint32Array(ix.length + edges.length * 6); idx.set(ix); edges.forEach(([a, b], i) => idx.set([a, low.get(a), b, b, low.get(a), low.get(b)], ix.length + i * 6));
    neu.setIndex(new THREE.BufferAttribute(idx, 1)); m.geometry = neu;
  }
}
