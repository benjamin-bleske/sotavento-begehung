// The rubble of the summit, modelled: a thin ground layer that fades out at its edges and loose closed stones.
// Data: <dir>/schotter.{json,bin,jpg} + schotter_kies.jpg from gipfel_modell/verteilen.py (viewer coordinates, height relative to the model)
export async function schotter({ THREE, model, camera, dir, ver = "", mobile = false }) {
  const J = await (await fetch(dir + "schotter.json" + ver)).json(), buf = await (await fetch(dir + "schotter.bin" + ver)).arrayBuffer();
  const load = n => new THREE.TextureLoader().loadAsync(dir + n + ver), [farbe, kies] = await Promise.all([load("schotter.jpg"), load("schotter_kies.jpg")]);
  farbe.flipY = false; farbe.anisotropy = 8; kies.wrapS = kies.wrapT = THREE.RepeatWrapping; kies.anisotropy = 16;      // raw picture values, as the terrain uses them
  const group = new THREE.Group(); group.name = "Schotter";
  // ---- ground
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(buf, J.pos, J.nv * 3), 3));
  geo.setAttribute("al", new THREE.BufferAttribute(new Uint8Array(buf, J.alpha, J.nv), 1, true));
  geo.setIndex(new THREE.BufferAttribute(new Uint32Array(buf, J.idx, J.ni), 1));
  const boden = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide,
    uniforms: { tF: { value: farbe }, tK: { value: kies }, box: { value: new THREE.Vector4(...J.box) } },
    vertexShader: `attribute float al; varying float vA; varying vec2 vP;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main() { vA = al; vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `uniform sampler2D tF, tK; uniform vec4 box; varying float vA; varying vec2 vP;
      #include <common>
      #include <logdepthbuf_pars_fragment>
      vec3 lin(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
      vec3 srgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, 1e-6), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
      void main() {
        #include <logdepthbuf_fragment>
        vec3 k = texture2D(tK, vP / 1.6).rgb * 3.0; vec3 c = srgb(clamp(lin(texture2D(tF, (vP - box.xy) / (box.zw - box.xy)).rgb) * k, 0.0, 1.0));
        float korn = dot(k, vec3(0.333));                       // the edge breaks up along the grains instead of ending in a line
        float a = vA > 0.98 ? 1.0 : smoothstep(0.0, 1.0, clamp(vA * 1.35 + (korn - 1.0) * 0.55 * vA * (1.0 - vA) * 4.0, 0.0, 1.0));
        if (a < 0.01) discard;
        gl_FragColor = vec4(c, a); }` }));
  boden.renderOrder = -2; group.add(boden);
  // ---- stones: one draw per 9 m square, the shape picked in the vertex shader
  const most = Math.max(...J.shapes.map(s => s.f.length)), px = new Float32Array(most * J.shapes.length * 4);
  J.shapes.forEach((s, k) => { for (let i = 0; i < s.f.length; i++) for (let c = 0; c < 3; c++) px[(k * most + i) * 4 + c] = s.v[s.f[i] * 3 + c]; });       // unused corners stay at 0: empty triangles
  const tS = new THREE.DataTexture(px, most, J.shapes.length, THREE.RGBAFormat, THREE.FloatType); tS.needsUpdate = true;
  const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { tS: { value: tS } },
    vertexShader: `uniform highp sampler2D tS; attribute vec3 iP; attribute vec4 iS, iA, iC; varying vec3 vC;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      float h(float n) { return fract(sin(n) * 43758.5453); }
      void main() {
        vec3 v = texelFetch(tS, ivec2(gl_VertexID, int(iS.w + 0.5)), 0).xyz * iS.xyz * 0.001;                    // z up, like in the maker
        float an = iA.x / 255.0 * 6.2831853, ti = iA.y / 255.0 * 1.6, ta = iA.z / 255.0 * 6.2831853, c = cos(ti), s = sin(ti); vec3 ax = vec3(cos(ta), sin(ta), 0.0);
        v = v * c + cross(ax, v) * s + ax * dot(v, ax) * (1.0 - c);
        float half_ = max(iS.z, iS.x * s * 0.8) * 0.001, up = clamp(0.86 + 0.22 * v.z / half_, 0.6, 1.08);
        v.xy = vec2(v.x * cos(an) - v.y * sin(an), v.x * sin(an) + v.y * cos(an));
        vC = clamp(iC.rgb * up * (0.93 + 0.14 * h(float(gl_VertexID / 3) + iA.w)), 0.0, 1.0);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(iP + vec3(v.x, v.z + half_ * 0.45, v.y), 1.0);
      #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `varying vec3 vC;
      #include <common>
      #include <logdepthbuf_pars_fragment>
      void main() {
        #include <logdepthbuf_fragment>
        gl_FragColor = vec4(vC, 1.0); }` });
  const dummy = new THREE.BufferAttribute(new Float32Array(most * 3), 3), raw = new Uint8Array(buf, J.stones, J.n * 24), pos = new DataView(buf, J.stones, J.n * 24), eye = new THREE.Vector3();
  for (const [from, n] of J.chunks) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", dummy); g.setDrawRange(0, most);
    const part = raw.slice(from * 24, (from + n) * 24), F = new THREE.InstancedInterleavedBuffer(new Float32Array(part.buffer), 6), B = new THREE.InstancedInterleavedBuffer(part, 24);
    g.setAttribute("iP", new THREE.InterleavedBufferAttribute(F, 3, 0));
    g.setAttribute("iS", new THREE.InterleavedBufferAttribute(B, 4, 12)); g.setAttribute("iA", new THREE.InterleavedBufferAttribute(B, 4, 16)); g.setAttribute("iC", new THREE.InterleavedBufferAttribute(B, 4, 20, true));
    const b = new THREE.Box3(); for (let i = 0; i < n; i++) b.expandByPoint(eye.set(pos.getFloat32((from + i) * 24, true), pos.getFloat32((from + i) * 24 + 4, true), pos.getFloat32((from + i) * 24 + 8, true)));
    g.boundingBox = b.expandByScalar(.4); g.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); g.instanceCount = n;
    const m = new THREE.Mesh(g, mat); m.name = "Schotter_Steine"; group.add(m);
    // big stones come first: draw only those that still cover about a pixel
    m.userData = { n, r: Uint8Array.from({ length: n }, (_, i) => part[i * 24 + 12]) };
  }
  group.userData.update = () => {
    eye.setFromMatrixPosition(camera.matrixWorld); group.worldToLocal(eye);
    for (const m of group.children) if (m.userData.n) { const min = Math.max(0, m.geometry.boundingBox.distanceToPoint(eye)) * (mobile ? 1.6 : 1.1), r = m.userData.r; let a = 0, b = r.length; while (a < b) { const c = (a + b) >> 1; r[c] >= min ? a = c + 1 : b = c; } m.geometry.instanceCount = a; m.visible = a > 0; }
  };
  boden.onBeforeRender = () => group.userData.update();
  model.add(group); return group;
}
