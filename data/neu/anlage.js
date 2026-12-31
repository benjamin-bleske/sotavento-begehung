// The rest of what the aerial photo shows around the hotel (31.12.2026): parked cars (the Seat in other colours),
// container and vans, walls, the orange ramp, pool loungers and the green scrub south of the hotel.
// Positions are read off a crop of data/mid.jpg with 8 pixels per metre, origin x = 110, z = -90.
export function anlage({ THREE, model, ground, off, modelBase, mobile, krone }) {
  const at = (px, py) => [110 + px / 8, -90 + py / 8];
  const y = (x, z) => ground(x, z) + off - modelBase;                 // height in the model's own space
  const group = new THREE.Group(); group.name = "Hotel_Anlage"; model.add(group);
  let s = 4711; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, between = (a, b) => a + rnd() * (b - a);
  const up = new THREE.Vector3(0, 1, 0);
  // a matrix standing on the ground at (x,z), turned by the angle a (degrees in the picture, clockwise), leaning with the slope
  function place(x, z, a, scale = [1, 1, 1], lift = 0) {
    const n = new THREE.Vector3(ground(x - 1.5, z) - ground(x + 1.5, z), 3, ground(x, z - 1.5) - ground(x, z + 1.5)).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(up, n).multiply(new THREE.Quaternion().setFromAxisAngle(up, -a * Math.PI / 180));
    return new THREE.Matrix4().compose(new THREE.Vector3(x, y(x, z) + lift, z), q, new THREE.Vector3(...scale));
  }
  // ---- cars: copies of the parts of the Seat, without plate, stickers and lettering
  const white = 0xe9e9e6, black = 0x23252a, silver = 0x9aa0a6, grey = 0x5b5f66, red = 0x7d2320, blue = 0x2b4f86, yellow = 0xc9a41e;
  const cars = [
    [230, 108, 14, white], [250, 153, -18, black], [256, 173, -18, black], [268, 192, -18, silver], [280, 240, -18, red], [305, 282, -18, black],
    [346, 148, -62, white], [418, 251, -62, silver], [442, 286, -62, silver],
    [345, 384, -12, white], [349, 404, -14, grey], [358, 424, -18, black], [373, 481, 8, silver], [369, 507, 10, silver], [356, 549, 28, white], [345, 567, 30, black],
    [582, 462, 68, white], [592, 497, 70, white], [606, 533, 70, black], [620, 568, 72, white], [632, 606, 76, grey], [646, 640, 82, white],
    [643, 678, -22, white], [608, 695, -26, black], [581, 733, 68, white], [592, 771, 72, blue], [648, 736, 2, white], [649, 754, 2, yellow], [648, 773, 2, silver],
    [640, 800, 24, white, 1.18], [638, 905, -48, blue],
    [1207, 939, 98, red], [1197, 983, 100, black], [1189, 1030, 100, blue], [1176, 1075, 102, black], [1223, 1112, 100, grey], [1137, 1175, -32, white]
  ];
  const corners = model.getObjectByName("Auto_Schatten")?.geometry.attributes.position;
  const parts = model.children.filter(m => /^Auto_(Lack|Dach|Glas|Reifen|Alu|Kunststoff|Ruecklicht|Scheinwerfer|LED)/.test(m.name) && !(mobile && /Kunststoff|Alu/.test(m.name)));
  if (corners && parts.length) {
    const c = [0, 1, 2, 3].map(i => new THREE.Vector3().fromBufferAttribute(corners, i));
    const mid = c[0].clone().add(c[1]).add(c[2]).add(c[3]).multiplyScalar(.25), turn = Math.atan2(c[1].z - c[0].z, c[1].x - c[0].x);
    const tyres = model.getObjectByName("Auto_Reifen").geometry; tyres.computeBoundingBox();
    for (const part of parts) {
      const g = part.geometry.clone(); g.translate(-mid.x, -tyres.boundingBox.min.y, -mid.z); g.rotateY(turn);
      const painted = /Lack|Dach/.test(part.name), mat = part.material.clone();
      if (painted) { mat.vertexColors = false; mat.color.set(0xffffff); mat.roughness = .35; mat.metalness = .15; }
      const mesh = new THREE.InstancedMesh(g, mat, cars.length);
      cars.forEach(([px, py, a, col, k = 1], i) => {
        const [x, z] = at(px, py);
        mesh.setMatrixAt(i, place(x, z, a, [k, k, k]));
        if (painted) mesh.setColorAt(i, new THREE.Color(col));
      });
      mesh.name = "Hotel_Autos"; group.add(mesh);
    }
  }
  const lambert = color => new THREE.MeshLambertMaterial({ color, flatShading: true });
  // ---- walls: a band along a line on the ground
  function wall(line, high, thick, color) {
    const pts = line.map(p => at(...p)), list = [];
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1], [bx, bz] = pts[i], n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 1.5));
      for (let k = 0; k < n; k++) list.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n, ax + (bx - ax) * (k + 1) / n, az + (bz - az) * (k + 1) / n]);
    }
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), lambert(color), list.length);
    list.forEach(([ax, az, bx, bz], i) => {
      const ya = y(ax, az), yb = y(bx, bz), from = new THREE.Vector3(ax, ya, az), to = new THREE.Vector3(bx, yb, bz), d = to.clone().sub(from), len = d.length();
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), d.normalize());
      mesh.setMatrixAt(i, new THREE.Matrix4().compose(from.add(to).multiplyScalar(.5).setY((ya + yb) / 2 + high / 2 - .25), q, new THREE.Vector3(len + .1, high + .5, thick)));
    });
    group.add(mesh);
  }
  wall([[598, 378], [640, 450], [690, 600], [722, 700], [713, 800], [700, 898], [678, 932], [620, 990], [590, 1030], [590, 1300], [620, 1370], [652, 1388]], .8, .35, 0xe4dccb);   // along the drive
  wall([[483, 1022], [608, 905]], 1.3, .7, 0xc4785a); wall([[608, 905], [565, 815]], 1.0, .35, 0xc4785a);                                    // the orange ramp
  for (const line of [[[400, 440], [400, 498], [470, 512]], [[440, 440], [470, 482]], [[425, 520], [375, 590], [366, 606]], [[452, 530], [402, 612]], [[360, 600], [420, 632], [456, 604]], [[348, 645], [416, 632]], [[380, 370], [398, 440]]])
    wall(line, .9, .3, 0xefe8da);                                                                                                            // stepped garden
  wall([[490, 935], [545, 890], [572, 912], [520, 975], [490, 935]], .5, .3, 0xcfc4b0);
  // ---- loungers on the pool deck (at the height of the pool)
  const pool = model.getObjectByName("Hotel_Pool")?.geometry.attributes.position;
  if (pool) {
    const h = pool.getY(0) + .06, spots = [[640, 1018, 100], [658, 1022, 100], [676, 1026, 100], [648, 992, 100], [668, 996, 100], [604, 1128, 10], [606, 1140, 10], [620, 1212, 0], [630, 1032, 100]];
    const bed = new THREE.InstancedMesh(new THREE.BoxGeometry(1.9, .28, .65), lambert(0xf2f2ee), spots.length);
    spots.forEach(([px, py, a], i) => { const [x, z] = at(px, py); bed.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(x, h + .14, z), new THREE.Quaternion().setFromAxisAngle(up, -a * Math.PI / 180), new THREE.Vector3(1, 1, 1))); });
    group.add(bed);
  }
  // ---- green scrub south of the hotel and a few shrubs between the houses
  const inside = (p, x, z) => p.reduce((r, a, i) => { const b = p[(i + p.length - 1) % p.length]; return (a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0] ? !r : r; }, false);
  const patch = [[825, 1490], [882, 1478], [962, 1580], [1045, 1650], [1105, 1760], [1185, 1830], [1280, 1900], [1270, 1918], [1050, 1915], [900, 1850], [798, 1780], [802, 1700], [862, 1650], [850, 1560]].map(p => at(...p));
  const shrubs = [], xs = patch.map(p => p[0]), zs = patch.map(p => p[1]);
  while (shrubs.length < (mobile ? 220 : 520)) { const x = between(Math.min(...xs), Math.max(...xs)), z = between(Math.min(...zs), Math.max(...zs)); if (inside(patch, x, z)) shrubs.push([x, z, between(.6, 1.6)]); }
  for (const [px, py] of [[530, 630], [545, 640], [470, 668], [455, 650], [720, 615], [740, 630], [715, 595], [626, 1452], [630, 1500], [622, 1540], [420, 440], [435, 470], [455, 925]]) shrubs.push([...at(px, py), between(.7, 1.3)]);
  const leaf = new THREE.IcosahedronGeometry(1, 1), p = leaf.attributes.position;
  for (let i = 0; i < p.count; i++) { const k = 1 + .35 * Math.sin(p.getX(i) * 11 + p.getY(i) * 7 + p.getZ(i) * 5); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); }
  leaf.computeVertexNormals();
  const green = new THREE.InstancedMesh(leaf, lambert(0xffffff), shrubs.length), tint = new THREE.Color();
  shrubs.forEach(([x, z, r], i) => {
    green.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(x, y(x, z) + r * .35, z), new THREE.Quaternion().setFromAxisAngle(up, between(0, 6.28)), new THREE.Vector3(r, r * between(.55, .8), r)));
    green.setColorAt(i, tint.copy(krone(x, z)).multiplyScalar(between(.9, 1.1)));
  });
  group.add(green);
  return group;
}
