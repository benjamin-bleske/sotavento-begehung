// Stone edging under the two photo layers that stood a little above the ground: the "1" and the horseshoe (31.12.2026).
// data/neu/raender.json holds the underside of each splat layer in 15 cm cells; stones are stacked along its outline
// from the visible ground up to that underside.
export async function raender({ THREE, scene, terrain, model, spots, ver }) {
  const cells = await (await fetch(`data/neu/raender.json${ver}&n=1`)).json();
  let s = 3112; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, between = (a, b) => a + rnd() * (b - a);
  const lumps = Array.from({ length: 6 }, () => {          // angular stones: a ball cut by random planes
    const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position, v = new THREE.Vector3();
    const cuts = Array.from({ length: 10 }, () => [new THREE.Vector3(between(-1, 1), between(-1, 1), between(-1, 1)).normalize(), between(.55, .9)]);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); for (const [n, d] of cuts) { const over = v.dot(n) - d; if (over > 0) v.addScaledVector(n, -over); } p.setXYZ(i, v.x, v.y, v.z); }
    g.computeVertexNormals(); return g;
  });
  // height of what one sees as ground around a spot: the highest ground triangle under the point
  const modelled = model.children.filter(m => /^(Boden|Gelaende)/.test(m.name)), surveyed = [terrain.getObjectByName("near")];   // the modelled ground wins where it exists
  function floor(points, grounds) {
    const xs = points.map(c => c[0]), zs = points.map(c => c[1]), lo = [Math.min(...xs) - .5, Math.min(...zs) - .5], hi = [Math.max(...xs) + .5, Math.max(...zs) + .5], tris = [];
    for (const m of grounds) {
      const p = m.geometry.attributes.position, ix = m.geometry.index;
      for (let i = 0, n = ix ? ix.count : p.count; i < n; i += 3) {
        const [a, b, c] = [0, 1, 2].map(k => ix ? ix.getX(i + k) : i + k), x = [p.getX(a), p.getX(b), p.getX(c)];
        if (Math.max(...x) < lo[0] || Math.min(...x) > hi[0]) continue;
        const z = [p.getZ(a), p.getZ(b), p.getZ(c)];
        if (Math.max(...z) < lo[1] || Math.min(...z) > hi[1]) continue;
        tris.push([x, [p.getY(a), p.getY(b), p.getY(c)], z]);
      }
    }
    return (px, pz) => {
      let h = -1e9;
      for (const [x, y, z] of tris) {
        const det = (z[1] - z[2]) * (x[0] - x[2]) + (x[2] - x[1]) * (z[0] - z[2]); if (!det) continue;
        const u = ((z[1] - z[2]) * (px - x[2]) + (x[2] - x[1]) * (pz - z[2])) / det, v = ((z[2] - z[0]) * (px - x[2]) + (x[0] - x[2]) * (pz - z[2])) / det;
        if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6) h = Math.max(h, u * y[0] + v * y[1] + (1 - u - v) * y[2]);
      }
      return h;
    };
  }
  const groups = {}, tint = new THREE.Color();
  // the grain of real basalt on the stones, so they do not look like smooth clay
  const grain = new THREE.TextureLoader().load(`data/fels.jpg${ver}`, t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true; });
  const stoneMat = new THREE.MeshLambertMaterial({ flatShading: true });
  stoneMat.onBeforeCompile = sh => {
    sh.uniforms.uRock = { value: grain };
    sh.vertexShader = "varying vec3 sP;\n" + sh.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\n sP = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;");
    sh.fragmentShader = "uniform sampler2D uRock;\nvarying vec3 sP;\n" + sh.fragmentShader.replace("#include <dithering_fragment>", `#include <dithering_fragment>
      vec3 k = pow(abs(normalize(cross(dFdx(sP), dFdy(sP)))), vec3(4.0)); k /= k.x + k.y + k.z;
      float g = texture2D(uRock, sP.zy * 2.6).r * k.x + texture2D(uRock, sP.xz * 2.6).r * k.y + texture2D(uRock, sP.xy * 2.6).r * k.z;
      gl_FragColor.rgb *= clamp(1.0 + (g - 0.5) * 1.3, 0.6, 1.45);`);
  };
  for (const [name, list] of Object.entries(cells)) {
    const sink = spots[name] || 0, key = (x, z) => Math.round(x / .15 - .5) + "," + Math.round(z / .15 - .5), has = new Set(list.map(c => key(c[0], c[1])));
    const fine = floor(list, modelled), coarse = floor(list, surveyed), height = (x, z) => Math.max(fine(x, z), coarse(x, z) - .35)      /* never further down than the sunk floor */, stones = [], shades = [];
    // round the "1" only the outer ring (convex outline) gets stones, nothing in the slot between the stones of the figure
    let edge = list;
    if (name === "eins") {
      const pts = list.map(c => [c[0], c[1]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]), turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
      const half = p => p.reduce((h, q) => { while (h.length > 1 && turn(h.at(-2), h.at(-1), q) <= 0) h.pop(); h.push(q); return h; }, []).slice(0, -1);
      const hull = [...half(pts), ...half([...pts].reverse())];
      const dist = (x, z) => Math.min(...hull.map((a, i) => { const b = hull[(i + 1) % hull.length], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); }));
      edge = list.filter(c => dist(c[0], c[1]) < .2);
    }
    // the horseshoe is open towards where its photos were taken from: nothing is put in front of it
    if (name === "huf") {
      const cx = list.reduce((t, c) => t + c[0], 0) / list.length, cz = list.reduce((t, c) => t + c[1], 0) / list.length;
      const vx = 7.3 - cx, vz = 30.4 - cz, n = Math.hypot(vx, vz);
      edge = list.filter(c => ((c[0] - cx) * vx + (c[1] - cz) * vz) / n < .15);
    }
    for (const [x, z, low] of edge) {
      // outline cells only; push the stone a little outwards
      let ox = 0, oz = 0;
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (!has.has(key(x + i * .15, z + j * .15))) { ox += i; oz += j; }
      if (!ox && !oz && name !== "eins") continue;
      const g = height(x, z), top = Math.min(low - sink + .04, g + .45); if (g < -1e8 || top - g < .05) continue;
      const len = Math.hypot(ox, oz) || 1, px = x + ox / len * .04, pz = z + oz / len * .04;
      for (let h = g; h < top - .02;) {
        const r = between(.055, .12) * (rnd() < .12 ? 1.45 : 1), m = new THREE.Object3D();
        m.position.set(px + between(-.08, .08), Math.min(h + r * .45, top - r * .35), pz + between(-.08, .08));
        m.scale.set(r * between(.9, 1.35), r * between(.6, .9), r * between(.9, 1.35)); m.rotation.set(between(-.4, .4), between(0, 6.28), between(-.4, .4));
        m.updateMatrix(); stones.push(m.matrix.clone()); h += r * .9;
        const t = rnd(); shades.push(name === "eins" ? (t < .2 ? between(.5, .6) : t < .75 ? between(.66, .78) : between(.8, .88)) : t < .25 ? between(.46, .54) : t < .75 ? between(.56, .66) : between(.68, .76));      // sandy, like the ground (1.1.2027)
      }
    }
    const group = groups[name] = new THREE.Group(); scene.add(group);
    lumps.forEach((g, i) => {
      const own = stones.map((_, k) => k).filter(k => k % lumps.length === i); if (!own.length) return;
      const mesh = new THREE.InstancedMesh(g, stoneMat, own.length);
      const warm = name === "eins" ? [1.04, 1, .9] : [1.08, 1, .86];
      own.forEach((k, n) => { mesh.setMatrixAt(n, stones[k]); mesh.setColorAt(n, tint.setRGB(...warm.map(f => Math.min(1, shades[k] * f)), THREE.SRGBColorSpace)); });
      group.add(mesh);
    });
    group.userData.count = stones.length;
  }
  return groups;
}
