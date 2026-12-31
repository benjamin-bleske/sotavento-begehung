// What the aerial photo shows further out (31.12.2026): the car parks at the coast and on the upper track, the houses
// by the sea, the yard north of the big resort and the parked cars round it, and the lorry and skips by the small hotel.
// Each spot is read off a crop of data/mid.jpg: origin (metres x, z) and pixels per metre.
export function spots({ THREE, model, ground, off, modelBase, mobile, krone }) {
  const y = (x, z) => ground(x, z) + off - modelBase, up = new THREE.Vector3(0, 1, 0);
  const group = new THREE.Group(); group.name = "Hotel_Spots"; model.add(group);
  let s = 1231; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, between = (a, b) => a + rnd() * (b - a);
  const lambert = (color, extra) => new THREE.MeshLambertMaterial({ color, flatShading: true, side: THREE.DoubleSide, ...extra });
  const place = (x, z, a, lift = 0, k = 1) => {
    const n = new THREE.Vector3(ground(x - 1.5, z) - ground(x + 1.5, z), 3, ground(x, z - 1.5) - ground(x, z + 1.5)).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(up, n).multiply(new THREE.Quaternion().setFromAxisAngle(up, -a * Math.PI / 180));
    return new THREE.Matrix4().compose(new THREE.Vector3(x, y(x, z) + lift, z), q, new THREE.Vector3(k, k, k));
  };
  // ---- one instanced mesh per shape and colour set
  const stock = new Map();
  function put(key, geometry, material, matrix, color) {
    let e = stock.get(key); if (!e) stock.set(key, e = { geometry, material, list: [] });
    e.list.push([matrix, color]);
  }
  // ---- a small car in the outline of the Seat: body, glass house, roof, four wheels
  const side = (pts, width) => { const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), { depth: width, bevelEnabled: true, bevelThickness: .07, bevelSize: .07, bevelSegments: 2 }); g.translate(0, 0, -width / 2); return g; };
  const body = side([[-2.0, .35], [2.0, .35], [2.05, .72], [1.85, .92], [.85, 1.03], [-1.85, 1.08], [-2.05, .9], [-2.02, .45]], 1.6);
  const glass = side([[.95, 1.02], [.3, 1.48], [-1.45, 1.5], [-1.95, 1.06]], 1.5);
  const roof = side([[.32, 1.47], [.15, 1.56], [-1.35, 1.58], [-1.55, 1.48]], 1.46);
  const wheel = new THREE.CylinderGeometry(.33, .33, .24, 14); wheel.rotateX(Math.PI / 2);
  const paint = lambert(0xffffff), dark = lambert(0x1d2228), tyre = lambert(0x17181a);
  const COLOURS = [0xe9e9e6, 0xe9e9e6, 0xe9e9e6, 0x23252a, 0x23252a, 0x9aa0a6, 0x5b5f66, 0x7d2320, 0x2b4f86];
  function car(x, z, a) {
    const m = place(x, z, a), col = new THREE.Color(COLOURS[rnd() * COLOURS.length | 0]);
    put("body", body, paint, m, col); put("glass", glass, dark, m); put("roof", roof, paint, m, col);
    for (const [wx, wz] of [[1.3, .76], [1.3, -.76], [-1.3, .76], [-1.3, -.76]]) put("wheel", wheel, tyre, m.clone().multiply(new THREE.Matrix4().makeTranslation(wx, .33, wz)));
  }
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const block = (m, dx, dy, dz, sx, sy, sz, color) => put("box" + color, unit, lambert(color), m.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(dx, dy, dz), new THREE.Quaternion(), new THREE.Vector3(sx, sy, sz))));
  function camper(x, z, a, len = 6.2) {
    const m = place(x, z, a);
    block(m, -len * .1, 1.75, 0, len * .72, 2.1, 2.2, 0xe8e7e2); block(m, len * .36, 1.25, 0, len * .22, 1.4, 2.0, 0xdedcd4);
    block(m, len * .41, 1.6, 0, len * .13, .55, 2.04, 0x1d2228); block(m, -len * .1, 1.75, 0, len * .4, .5, 2.24, 0x39414b);
    for (const [wx, wz] of [[len * .32, .95], [len * .32, -.95], [-len * .3, .95], [-len * .3, -.95]]) put("wheel", wheel, tyre, m.clone().multiply(new THREE.Matrix4().makeTranslation(wx, .38, wz)).multiply(new THREE.Matrix4().makeScale(1.2, 1.2, 1.2)));
  }
  function lorry(x, z, a, color) {
    const m = place(x, z, a);
    block(m, -.9, 2.05, 0, 4.6, 2.3, 2.45, color); block(m, -.9, 2.05, 0, 4.66, 2.36, .08, 0x2f3a2c); block(m, -.3, .85, 0, 6.2, .25, 2.0, 0x26282b);
    block(m, 2.35, 1.55, 0, 1.6, 2.0, 2.3, 0xd9d7cf); block(m, 2.75, 2.0, 0, .85, .75, 2.34, 0x1d2228);
    for (const [wx, wz] of [[2.4, 1.0], [2.4, -1.0], [-1.1, 1.0], [-1.1, -1.0], [-2.3, 1.0], [-2.3, -1.0]]) put("wheel", wheel, tyre, m.clone().multiply(new THREE.Matrix4().makeTranslation(wx, .48, wz)).multiply(new THREE.Matrix4().makeScale(1.5, 1.5, 1.3)));
  }
  function skip(x, z, a, color) {
    const m = place(x, z, a);
    block(m, 0, .55, 0, 2.2, .9, 1.7, color); block(m, 0, 1.04, 0, 2.3, .08, 1.8, 0x22241f); block(m, 0, 1.1, 0, 1.9, .06, 1.45, 0x6c665a);
    for (const d of [-.7, .7]) block(m, d, .55, 0, .12, .95, 1.78, 0x2c2e28);
  }
  // ---- buildings: outline, height, wall and roof colour, with rows of windows
  function house(pts, high, wall = 0xeae5d8, top = 0xb4674b, windows = true) {
    const g = pts.map(([x, z]) => y(x, z)), foot = Math.min(...g) - .4, roofY = g.reduce((a, b) => a + b, 0) / g.length + high;
    const quad = [], win = [], cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cz = pts.reduce((a, p) => a + p[1], 0) / pts.length;
    for (let i = 0; i < pts.length; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % pts.length];
      quad.push(ax, foot, az, bx, foot, bz, bx, roofY + .25, bz, ax, foot, az, bx, roofY + .25, bz, ax, roofY + .25, az);
      const len = Math.hypot(bx - ax, bz - az), n = Math.floor(len / 3); if (!windows || !n || high < 2) continue;
      let nx = (bz - az) / len, nz = -(bx - ax) / len; if (nx * ((ax + bx) / 2 - cx) + nz * ((az + bz) / 2 - cz) < 0) nx = -nx, nz = -nz;
      for (let k = 0; k < n; k++) for (let h = roofY - 2.0; h > roofY - high - .1; h -= 2.8) {
        const t = (k + .5) / n, px = ax + (bx - ax) * t + nx * .04, pz = az + (bz - az) * t + nz * .04, ex = (bx - ax) / len * .55, ez = (bz - az) / len * .55;
        win.push(px - ex, h, pz - ez, px + ex, h, pz + ez, px + ex, h + 1.1, pz + ez, px - ex, h, pz - ez, px + ex, h + 1.1, pz + ez, px - ex, h + 1.1, pz - ez);
      }
    }
    const mesh = (p, color) => { const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); geo.computeVertexNormals(); const m = new THREE.Mesh(geo, lambert(color)); group.add(m); };
    mesh(quad, wall); if (win.length) mesh(win, 0x39434f);
    const flat = THREE.ShapeUtils.triangulateShape(pts.map(p => new THREE.Vector2(...p)), []).flatMap(t => t.flatMap(i => [pts[i][0], roofY, pts[i][1]]));
    mesh(flat, top);
    return roofY;
  }
  function wall(pts, high, thick, color) {
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1], [bx, bz] = pts[i], n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 2.5));
      for (let k = 0; k < n; k++) {
        const p = new THREE.Vector3(ax + (bx - ax) * k / n, 0, az + (bz - az) * k / n), q = new THREE.Vector3(ax + (bx - ax) * (k + 1) / n, 0, az + (bz - az) * (k + 1) / n);
        p.y = y(p.x, p.z); q.y = y(q.x, q.z);
        const d = q.clone().sub(p), len = d.length(), turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), d.normalize());
        put("box" + color, unit, lambert(color), new THREE.Matrix4().compose(p.add(q).multiplyScalar(.5).add(new THREE.Vector3(0, high / 2 - .25, 0)), turn, new THREE.Vector3(len + .15, high + .5, thick)));
      }
    }
  }
  const leaf = new THREE.IcosahedronGeometry(1, 1), lp = leaf.attributes.position;
  for (let i = 0; i < lp.count; i++) { const k = 1 + .35 * Math.sin(lp.getX(i) * 11 + lp.getY(i) * 7 + lp.getZ(i) * 5); lp.setXYZ(i, lp.getX(i) * k, lp.getY(i) * k, lp.getZ(i) * k); }
  const bush = (x, z, r) => put("leaf", leaf, lambert(0xffffff), new THREE.Matrix4().compose(new THREE.Vector3(x, y(x, z) + r * .5, z), new THREE.Quaternion().setFromAxisAngle(up, between(0, 6.3)), new THREE.Vector3(r, r * between(.6, .9), r)), krone(x, z).multiplyScalar(between(.9, 1.1)));
  const spot = (x0, z0, k) => (px, py) => [x0 + px / k, z0 + py / k];
  const poly = (at, list) => list.map(p => at(...p));
  // a row of n parked cars between two points of the picture, each turned by a degrees
  const row = (at, x1, y1, x2, y2, n, a) => { for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : 0; car(...at(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t), a + between(-4, 4)); } };

  // ---- the car parks at the coast
  {
    const at = spot(350, 270, 10);
    row(at, 450, 981, 450, 1008, 2, 0); row(at, 442, 1038, 442, 1038, 1, 0); row(at, 443, 1070, 450, 1128, 3, -8); row(at, 412, 1136, 412, 1136, 1, 55);
    row(at, 590, 906, 600, 1063, 6, 0); row(at, 590, 1124, 590, 1214, 4, 0);
    row(at, 796, 805, 798, 837, 2, 0); row(at, 790, 893, 830, 1286, 13, -4);
    row(at, 450, 1344, 453, 1350, 1, 100); row(at, 480, 1366, 535, 1388, 3, 95); row(at, 570, 1392, 660, 1396, 4, 92); row(at, 707, 1401, 770, 1401, 3, 90);
    row(at, 1250, 287, 1142, 497, 8, 28); row(at, 950, 398, 1006, 463, 3, -62); car(...at(900, 340), -70);
    camper(...at(768, 705), 88, 10.5); camper(...at(1075, 1028), 8, 7); camper(...at(1153, 1097), 82, 6.5); camper(...at(924, 1208), 80, 6.8);
    camper(...at(973, 1045), 78, 5); camper(...at(897, 1102), 72, 5.4); car(...at(1024, 1042), 75); car(...at(996, 1272), 100); camper(...at(1122, 1320), -25, 5.5); car(...at(1040, 1355), -20);
    house(poly(at, [[163, 735], [215, 665], [255, 693], [205, 765]]), 3.4);
    house(poly(at, [[343, 1493], [380, 1478], [396, 1515], [360, 1532]]), 2.4, 0xbfb8ad, 0x6d6964, false);
    house(poly(at, [[496, 1490], [545, 1475], [550, 1508], [502, 1516]]), 1.8, 0x9d8f7c, 0x8b7a66, false);
    wall(poly(at, [[818, 592], [832, 800], [838, 1010], [850, 1150], [862, 1262]]), 1.6, .8, 0x6b5f52); wall(poly(at, [[1173, 955], [1192, 1080], [1222, 1215]]), 1.4, .7, 0x6b5f52);
    wall(poly(at, [[402, 1322], [500, 1420], [700, 1432], [855, 1428]]), .7, .18, 0xe6e2d8); wall(poly(at, [[574, 1474], [760, 1470], [915, 1432]]), .7, .18, 0xe6e2d8);
    wall(poly(at, [[1033, 1388], [1150, 1350], [1235, 1295]]), .7, .25, 0xb9b09f);
  }
  // ---- the houses by the sea
  {
    const at = spot(580, 60, 10);
    house(poly(at, [[343, 188], [590, 205], [590, 350], [343, 335]]), 3.6, 0xf0ede4, 0xc9c2b4);
    house(poly(at, [[345, 215], [410, 218], [408, 300], [343, 296]]), 4.4, 0xf0ede4, 0xae6a52);
    house(poly(at, [[592, 222], [640, 226], [620, 332], [575, 326]]), 4.2, 0xf0ede4, 0x6e5a4e);
    house(poly(at, [[640, 250], [690, 254], [685, 385], [620, 378]]), 1.4, 0xf0ede4, 0xb58a78, false);
    house(poly(at, [[712, 276], [815, 282], [800, 392], [710, 384]]), .7, 0xece9df, 0x2f5a3a, false);
    house(poly(at, [[800, 350], [915, 372], [912, 418], [796, 398]]), 3.0, 0xf0ede4, 0xb89878);
    house(poly(at, [[806, 405], [898, 415], [890, 492], [802, 484]]), 3.0, 0xf0ede4, 0x8f8a82);
    house(poly(at, [[906, 440], [944, 444], [940, 498], [904, 496]]), 3.4);
    house(poly(at, [[248, 686], [258, 652], [360, 700], [347, 728]]), 3.0, 0xe9d9b8, 0xae6a52);
    house(poly(at, [[320, 792], [346, 708], [447, 735], [411, 832]]), 6.0, 0xe9d9b8, 0xb06a4e);
    house(poly(at, [[298, 835], [440, 872], [425, 892], [300, 850]]), 4.0, 0xe9d9b8, 0x9c5d46);
    house(poly(at, [[238, 890], [262, 838], [425, 900], [418, 955], [340, 958], [240, 912]]), 3.2, 0xe9d9b8, 0xa89a8a);
    const panels = (px1, py1, px2, py2, high) => { const [x, z] = at((px1 + px2) / 2, (py1 + py2) / 2); put("panel", unit, lambert(0x2b3550), new THREE.Matrix4().compose(new THREE.Vector3(x, y(x, z) + high, z), new THREE.Quaternion().setFromAxisAngle(up, -.07), new THREE.Vector3((px2 - px1) / 10, .12, (py2 - py1) / 10))); };
    panels(420, 204, 538, 232, 4.0); panels(417, 236, 536, 262, 4.0); panels(416, 266, 532, 290, 4.0); panels(258, 850, 312, 868, 3.45); panels(330, 870, 362, 886, 3.45); panels(372, 894, 404, 910, 3.45);
    wall(poly(at, [[642, 228], [920, 265], [916, 440], [620, 385]]), 1.6, .3, 0xf0ede4); wall(poly(at, [[1028, 155], [925, 262], [925, 312], [1040, 338], [1110, 390], [1155, 378]]), 1.2, .35, 0xf0ede4);
    wall(poly(at, [[500, 782], [592, 832], [495, 998], [440, 980]]), 1.5, .35, 0xd9c8a4); wall(poly(at, [[285, 955], [450, 1072]]), 1.0, .3, 0xd9d2c2);
    house(poly(at, [[520, 1040], [545, 1022], [565, 1050], [538, 1068]]), 2.2, 0xd8cfbb, 0xc2a888, false);
    for (const [px, py] of [[322, 303], [318, 332]]) car(...at(px, py), 5); camper(...at(507, 410), 8, 5); car(...at(180, 492), 25);
    for (const [px, py] of [[255, 400], [240, 440], [232, 470], [270, 420], [330, 405], [352, 420], [390, 495], [392, 520], [560, 445], [620, 590], [640, 570], [622, 615], [200, 180], [215, 200], [165, 300], [960, 280]]) bush(...at(px, py), between(.9, 1.9));
  }
  // ---- the yard north of the resort
  {
    const at = spot(-130, 370, 10);
    house(poly(at, [[672, 345], [890, 205], [1046, 420], [930, 500], [862, 392], [745, 462]]), 3.2, 0xeeeae0, 0x6f8f77, false);
    wall(poly(at, [[720, 408], [822, 345]]), 3.6, 1.0, 0xc9c7be); wall(poly(at, [[755, 455], [816, 575], [920, 525]]), 1.0, .3, 0x8f887a);
    house(poly(at, [[762, 860], [925, 812], [1072, 762], [1112, 922], [1030, 950], [800, 1018]]), 3.4, 0xe4ded0, 0xb06a52);
    house(poly(at, [[776, 862], [920, 818], [965, 966], [818, 1008]]), 4.0, 0xe4ded0, 0x17191c, false);
    house(poly(at, [[1093, 835], [1140, 822], [1165, 915], [1116, 928]]), 4.0, 0xe4ded0, 0x8b9280);
    house(poly(at, [[1086, 935], [1185, 908], [1200, 955], [1100, 985]]), 4.2, 0xf0ede4, 0x93998a);
    house(poly(at, [[1116, 1012], [1195, 990], [1210, 1045], [1130, 1068]]), 3.0, 0xf0ede4, 0xb9b6ae);
    house(poly(at, [[529, 950], [612, 930], [630, 996], [548, 1018]]), 2.6, 0xd8d6cf, 0x8d9aa4, false);
    house(poly(at, [[412, 1088], [532, 1070], [538, 1108], [416, 1120]]), 2.6, 0xc9b9a4, 0x8c5548);
    house(poly(at, [[258, 1105], [312, 1098], [300, 1168], [252, 1170]]), 2.8, 0xd8c9b0, 0xbc7048, false);
    // the round tank with its bridge
    const [tx, tz] = at(985, 1070), ty = y(tx, tz), ring = new THREE.Mesh(new THREE.CylinderGeometry(6.4, 6.4, 3.2, 40, 1, true), lambert(0xe9e6de)); ring.position.set(tx, ty + 1.2, tz); group.add(ring);
    const water = new THREE.Mesh(new THREE.CircleGeometry(6.2, 40), lambert(0x14181b)); water.rotation.x = -Math.PI / 2; water.position.set(tx, ty + 2.3, tz); group.add(water);
    wall(poly(at, [[925, 1056], [990, 1068]]), 3.2, .7, 0x9aa0a0);
    wall(poly(at, [[920, 1198], [1335, 1110]]), 1.4, .3, 0xe9e6de); wall(poly(at, [[610, 875], [1080, 758], [1290, 1010]]), 1.0, .25, 0x8f887a);
    for (let i = 0; i < (mobile ? 40 : 110); i++) bush(...at(between(440, 900), between(1060, 1270) - between(0, 40)), between(1.4, 2.8));
    for (let i = 0; i < 26; i++) block(place(...at(between(615, 690), between(870, 975)), between(0, 90)), 0, .4, 0, between(.6, 1.8), between(.4, .9), between(.5, 1.2), 0xd5d8da);
  }
  // ---- cars round the resort
  {
    const w = spot(-310, 490, 8);
    row(w, 1165, 192, 1215, 228, 2, 40); row(w, 1300, 265, 1385, 292, 3, 14); car(...w(1510, 305), 8);
    row(w, 1638, 328, 2000, 380, 9, 8); car(...w(1853, 401), 10); car(...w(1442, 358), 60);
    row(w, 1075, 263, 1040, 385, 4, 125); row(w, 1100, 310, 1068, 350, 2, 125); car(...w(960, 412), 40); car(...w(1155, 625), 45);
    row(w, 100, 805, 160, 945, 8, 160); row(w, 152, 655, 176, 725, 4, -18); row(w, 172, 775, 180, 800, 2, -30); row(w, 198, 848, 297, 815, 6, 70);
    row(w, 395, 850, 480, 885, 5, 100); car(...w(147, 578), 0); camper(...w(296, 605), 75, 7); car(...w(310, 652), 80); car(...w(102, 710), 85); car(...w(328, 852), 60);
    row(w, 155, 988, 170, 1030, 3, -20); row(w, 258, 955, 294, 1008, 3, -18); row(w, 1240, 838, 1240, 905, 4, 0);
    row(w, 1902, 455, 1932, 490, 2, 45); row(w, 1915, 555, 1875, 650, 4, 25); row(w, 1900, 672, 1945, 718, 4, 40);
    const e = spot(-60, 490, 8);
    row(e, 0, 381, 175, 374, 5, 0); row(e, 296, 362, 566, 295, 8, -15); row(e, 620, 280, 720, 265, 3, -5);
    row(e, 770, 250, 862, 255, 5, 95); row(e, 888, 262, 1012, 336, 7, 120); row(e, 250, 445, 540, 380, 14, 68); row(e, 15, 470, 36, 470, 2, 90); row(e, 98, 540, 140, 575, 4, -30);
    row(e, 1070, 410, 1243, 650, 15, -30); row(e, 1170, 342, 1330, 668, 18, -30); row(e, 1275, 208, 1500, 705, 30, -30); row(e, 1386, 690, 1488, 885, 12, -30);
    row(e, 1315, 822, 1352, 908, 5, -30); row(e, 1385, 950, 1422, 1000, 3, -30); row(e, 1525, 915, 1500, 955, 3, -35); row(e, 1270, 105, 1225, 180, 3, -62);
    row(e, 1065, 605, 1155, 655, 5, 80); car(...e(1215, 705), 45); car(...e(1252, 740), 30); car(...e(882, 350), 30); car(...e(998, 498), 85); car(...e(975, 428), 60); camper(...e(1328, 20), -55, 6);
  }
  // ---- the car parks on the upper track
  {
    const at = spot(640, -300, 8);
    row(at, 87, 308, 185, 308, 5, 92); row(at, 208, 312, 260, 308, 3, 100); row(at, 282, 320, 345, 342, 4, 108); row(at, 370, 358, 392, 362, 2, 96);
    row(at, 418, 207, 412, 245, 2, 100); row(at, 485, 205, 610, 273, 7, -62); car(...at(438, 341), 40); car(...at(506, 381), 55); car(...at(546, 427), 65); car(...at(609, 388), 15);
    row(at, 955, 424, 1052, 550, 7, -38); row(at, 936, 542, 958, 558, 2, -55); car(...at(864, 575), 12);
    row(at, 805, 600, 1005, 678, 10, 100); row(at, 1035, 693, 1195, 778, 8, 108);
  }
  // ---- by the small hotel: the lorry, the skips and the trailer (positions in its own crop, origin x 110, z -90, 8 px/m)
  {
    const at = spot(110, -90, 8);
    lorry(...at(205, 24), 66, 0x4d6b46);
    for (const [px, py, c] of [[264, 472, 0x44513c], [271, 495, 0x4a4c45], [276, 517, 0x3f4a55]]) skip(...at(px, py), -10, c);
    const m = place(...at(638, 848), 90); block(m, 0, 1.05, 0, 2.9, 1.3, 1.9, 0xd9d6cc); block(m, 1.9, .65, 0, 1.0, .1, .12, 0x33353a);
    for (const d of [-.95, .95]) put("wheel", wheel, tyre, m.clone().multiply(new THREE.Matrix4().makeTranslation(0, .33, d)));
  }
  // ---- between the road and the western wing: the tree belts, sheds, containers and cars (crop origin x -330, z 330, 4 px/m)
  {
    const at = spot(-330, 330, 4), trunk = new THREE.CylinderGeometry(.13, .2, 1, 6);
    const tree = (x, z, r) => {
      const g = y(x, z), h = r * between(.7, 1.2), green = krone(x, z).multiplyScalar(between(.9, 1.1));
      put("trunk", trunk, lambert(0x5a4a3a), new THREE.Matrix4().compose(new THREE.Vector3(x, g + h / 2, z), new THREE.Quaternion(), new THREE.Vector3(1, h, 1)));
      for (let i = 0; i < 3; i++) put("crown", leaf, lambert(0xffffff), new THREE.Matrix4().compose(new THREE.Vector3(x + between(-.5, .5) * r, g + h + r * between(.1, .7), z + between(-.5, .5) * r), new THREE.Quaternion().setFromEuler(new THREE.Euler(between(0, 3), between(0, 6), 0)), new THREE.Vector3(r, r * .8, r).multiplyScalar(between(.6, .9))), green);
    };
    // [centre x, centre y, half width, half height, trees]
    for (const [cx, cy, rx, ry, n] of [[165, 120, 24, 80, 22], [215, 250, 26, 70, 22], [270, 360, 36, 60, 26], [345, 455, 45, 50, 28], [420, 540, 45, 55, 28], [500, 700, 55, 65, 55], [575, 750, 45, 40, 30],
        [1070, 635, 95, 55, 80], [1020, 665, 45, 40, 18], [1165, 700, 50, 30, 18], [1050, 735, 40, 25, 9], [935, 765, 45, 25, 10], [1075, 780, 60, 20, 9], [640, 880, 40, 40, 16], [600, 990, 35, 55, 24], [480, 940, 30, 25, 7], [700, 910, 50, 40, 7]])
      for (let i = 0; i < (mobile ? n / 3 : n); i++) { const t = between(0, 6.3), k = Math.sqrt(rnd()); tree(...at(cx + rx * k * Math.cos(t), cy + ry * k * Math.sin(t)), between(1.1, 2.3)); }
    for (let i = 0; i < (mobile ? 40 : 140); i++) bush(...at(between(1340, 1510), between(410, 640)), between(.5, 1.3));
    house(poly(at, [[1012, 540], [1046, 534], [1052, 562], [1018, 570]]), 2.8, 0xd9d6cc, 0x9aa3a8, false);
    house(poly(at, [[778, 662], [804, 660], [807, 678], [781, 681]]), 2.4, 0xd8d6cf, 0x3f6a55, false);
    house(poly(at, [[1145, 668], [1172, 664], [1176, 684], [1150, 688]]), 2.6, 0xd8cfbb, 0x7a5848, false);
    house(poly(at, [[1016, 802], [1032, 802], [1033, 815], [1017, 815]]), 2.6, 0xd9b98a, 0xb06a4e, false);
    skip(...at(738, 634), 30, 0xa5402f); skip(...at(914, 606), 95, 0xa66a3c); skip(...at(914, 622), 95, 0xa66a3c);
    for (const [px, py, c] of [[975, 601, 0x8c4038], [1000, 597, 0x8c4038]]) skip(...at(px, py), -8, c);
    camper(...at(716, 630), 25, 5); camper(...at(228, 940), 75, 6);
    for (let i = 0; i < (mobile ? 25 : 70); i++) block(place(...at(between(470, 545), between(808, 858)), between(0, 180)), 0, between(.15, .7), 0, between(.3, 1.6), between(.15, .6), between(.2, .9), [0xc9ccce, 0x8a6a4c, 0x4d6a8a, 0xe4e2da][rnd() * 4 | 0]);
    for (const [px, py, a] of [[572, 790, 60], [598, 797, 118], [628, 796, 30], [605, 820, 115], [585, 806, 95], [616, 776, 25], [556, 803, 90], [606, 835, 30], [662, 736, 40], [686, 750, 40], [556, 876, 20], [655, 952, 55], [190, 990, 10], [130, 996, 80]]) car(...at(px, py), a);
    wall(poly(at, [[450, 832], [495, 800], [548, 838]]), 1.2, .3, 0xd9d2c2); wall(poly(at, [[640, 680], [760, 700], [860, 690], [970, 712]]), .6, .4, 0x8f887a);
  }
  for (const { geometry, material, list } of stock.values()) {
    const mesh = new THREE.InstancedMesh(geometry, material, list.length);
    list.forEach(([m, c], i) => { mesh.setMatrixAt(i, m); if (c) mesh.setColorAt(i, c); });
    mesh.computeBoundingSphere(); group.add(mesh);
  }
  return group;
}
