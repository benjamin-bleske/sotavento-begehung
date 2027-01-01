// The butterfly laid out of stones between the two cairns, rebuilt stone by stone from the user's photo IMG_5989.
// The photo's position and viewing direction put it on the ground; sizes come from the camera's focal length.
export function schmetterling({ THREE, scene, ground, off }) {
  // [x, y, width, height, kind] in the photo crop (1320x1080 px = photo pixels 340-1000 x 1000-1540 at 1200x1600)
  // kind: 0 black basalt, 1 brown-grey, 2 pale limestone
  const STEINE = [
    [510,48,110,40,0],[395,82,90,65,0],[545,100,115,70,0],[337,130,50,55,0],[395,145,58,50,0],[565,155,60,30,1],[343,195,45,55,0],[575,195,80,50,0],[320,240,45,50,2],[355,245,55,45,0],[570,245,75,65,0],[335,300,65,60,0],[545,335,80,95,0],[608,328,70,55,2],
    [668,300,75,55,1],[720,268,100,65,1],[810,275,85,60,0],[878,265,60,95,2],[925,280,90,85,0],[990,280,90,70,0],[1045,285,70,80,0],[1135,312,130,100,0],[1225,355,75,65,2],[1228,418,90,60,2],[1210,458,100,65,0],[1195,510,105,85,0],[1165,562,80,70,0],[1108,575,100,100,0],[1048,612,60,100,2],[975,615,110,115,1],[875,580,120,95,0],[930,525,60,40,0],
    [755,540,95,55,0],[770,610,95,90,0],[865,665,80,110,0],[895,775,100,110,0],[950,880,110,120,0],[880,945,125,150,0],[800,935,45,115,0],[730,905,95,135,0],[640,850,100,140,1],[545,730,160,170,1],[470,635,115,95,0],[465,535,135,100,0],[410,470,75,80,1],[370,440,50,60,1],[322,430,80,70,0],
    [255,465,60,55,0],[180,455,100,60,1],[115,432,85,65,0],[62,405,45,55,0],[68,350,65,65,1],[95,322,40,45,0],[142,292,95,50,0],[232,276,110,60,1]];
  const F = 647, HORIZONT = 745, EYE = 1.5, KURS = 213, CAM = [-.5, -16.7];
  const a = KURS * Math.PI / 180, fwd = [Math.sin(a), -Math.cos(a)], right = [Math.cos(a), Math.sin(a)];
  let s = 5989; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, between = (p, q) => p + rnd() * (q - p);
  const lumps = Array.from({ length: 6 }, () => {          // sharp-edged basalt: a ball cut by random planes
    const g = new THREE.IcosahedronGeometry(1, 3), p = g.attributes.position, v = new THREE.Vector3();
    const cuts = Array.from({ length: 11 }, () => [new THREE.Vector3(between(-1, 1), between(-1, 1), between(-1, 1)).normalize(), between(.55, .85)]);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); for (const [n, d] of cuts) { const over = v.dot(n) - d; if (over > 0) v.addScaledVector(n, -over); } p.setXYZ(i, v.x, v.y, v.z); }
    g.computeVertexNormals(); g.computeBoundingBox(); return g;
  });
  // colours as on the photographed heap 2: weathered, dusty, not black (1.1.2027)
  const COLOUR = [[122, 115, 106], [156, 141, 119], [210, 200, 180]];
  const grain = new THREE.TextureLoader().load("data/fels.jpg", t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true; });
  const dress = mat => { mat.onBeforeCompile = sh => {            // the grain of real rock, laid on from three sides, sand in the foot
    sh.uniforms.uRock = { value: grain };
    sh.vertexShader = "varying vec3 sP;\nvarying float sH;\n" + sh.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\n sP = (modelMatrix * vec4(transformed, 1.0)).xyz; sH = position.y;");
    sh.fragmentShader = "uniform sampler2D uRock;\nvarying vec3 sP;\nvarying float sH;\n" + sh.fragmentShader.replace("#include <dithering_fragment>", `#include <dithering_fragment>
      vec3 k = pow(abs(normalize(cross(dFdx(sP), dFdy(sP)))), vec3(4.0)); k /= k.x + k.y + k.z;
      float g = texture2D(uRock, sP.zy * 3.1).r * k.x + texture2D(uRock, sP.xz * 3.1).r * k.y + texture2D(uRock, sP.xy * 3.1).r * k.z;
      gl_FragColor.rgb *= clamp(1.0 + (g - 0.5) * 1.5, 0.55, 1.5);
      gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.64, 0.58, 0.49), 0.55 * (1.0 - smoothstep(-0.55, 0.15, sH)));`);
  }; return mat; };
  const group = new THREE.Group(); group.name = "Schmetterling"; scene.add(group);
  const stones = STEINE.map(([X, Y, w, h, kind], i) => {
    const u = 340 + X / 2, v = 1000 + (Y + h * .28) / 2;                   // where the stone touches the ground
    const d = EYE * F / (v - HORIZONT), side = d * (u - 600) / F, size = d / F / 2;
    const x = CAM[0] + fwd[0] * d + right[0] * side, z = CAM[1] + fwd[1] * d + right[1] * side;
    const mesh = new THREE.Mesh(lumps[i % lumps.length], dress(new THREE.MeshLambertMaterial({ flatShading: true })));
    const shade = between(.86, 1.14); mesh.material.color.setRGB(...COLOUR[kind].map(c => Math.min(1, c * shade / 255)), THREE.SRGBColorSpace);
    const rx = w * size * .58, rz = Math.max(w * .7, h * .6) * size * .58, ry = Math.min(rx, rz) * between(.75, 1);
    mesh.scale.set(rx, ry, rz); mesh.rotation.set(between(-.25, .25), -a + between(-.5, .5), between(-.25, .25));
    group.add(mesh); return { mesh, x, z, lift: ry * .18 };      // a little sunk into the sand
  });
  const settle = () => { for (const k of stones) k.mesh.position.set(k.x, ground(k.x, k.z) + k.lift, k.z); };
  const now = stones.reduce((m, k) => [m[0] + k.x / stones.length, m[1] + k.z / stones.length], [0, 0]);
  for (const k of stones) { k.x += -2.15 - now[0]; k.z += -9.1 - now[1]; }      // 1.1.2027: 1 m to the right and 2 m back towards him
  settle();
  const mid = stones.reduce((m, k) => [m[0] + k.x / stones.length, m[1] + k.z / stones.length], [0, 0]);
  return { group, settle, mid, cam: CAM };
}
