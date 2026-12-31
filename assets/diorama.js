/* ==========================================================================
   Tahfizh Labuang — Open-Plan Mushalla & Rumah Tahfizh 3D Diorama (Three.js)
   - Lantai 1: Ruangan lepas tanpa sekat, 2 halaqoh (1 Ustadz + 1 Ustadzah)
     lengkap dengan santri duduk bersila membaca Al-Qur'an + mihrab + rak kitab
   - Tangga kiri & kanan menuju Lantai 2
   - Garasi modern tetap dipertahankan di sisi kanan Lantai 1
   - Lantai 2: Aula lepas tanpa sekat, 2 halaqoh (2 Ustadzah + santri),
     plus pentas/panggung kecil di ujung paling kanan
   - Rooftop di atas Lantai 2: Dek santai dengan beberapa meja & kursi,
     string lights melengkung, semak hijau, dan panel surya
   - Mode Siang / Malam + kamera orbit 260° + animasi membaca halus
   ========================================================================== */

(function () {
  let scene, camera, renderer, controls;
  let autoRotate = false;
  let currentMode = 'dark';
  let nightLights = [];
  let emissiveItems = [];
  let pulseDots = [];
  let animatedNPCs = [];
  let sunLight, rimLight, hemiLight, ambientLight;
  let targetCamPos = null, targetLookAt = null;
  let initialized = false;
  let resizeHandler = null;

  const PRESETS = {
    home:     { pos: [10.6, 6.8, 13.8], target: [0.0, 2.75, 0.0] },
    mushalla: { pos: [-2.4, 2.5, 8.2],  target: [-1.5, 1.35, -0.3] },
    aula:     { pos: [0.2, 5.2, 8.6],   target: [0.0, 3.85, -0.3] },
    rooftop:  { pos: [6.8, 8.8, 9.6],   target: [0.2, 5.95, -0.3] }
  };

  function makeCanvasTex(w, h, drawFn, repeatX = 1, repeatY = 1) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    drawFn(c.getContext('2d'), w, h);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX || 1, repeatY || 1);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 4;
    return tex;
  }

  function createTextures() {
    const wood = makeCanvasTex(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#8b623c'; ctx.fillRect(0, 0, w, h);
      const rows = 8, rh = h / rows;
      for (let i = 0; i < rows; i++) {
        ctx.fillStyle = (i % 3 === 0) ? '#966b43' : (i % 3 === 1 ? '#7f5734' : '#8c643f');
        ctx.fillRect(0, i * rh, w, rh - 2);
        ctx.fillStyle = 'rgba(40,22,8,0.34)'; ctx.fillRect(0, (i + 1) * rh - 2, w, 2);
        const jx = ((i * 73) % (w - 30)) + 15;
        ctx.fillStyle = 'rgba(30,15,5,0.28)'; ctx.fillRect(jx, i * rh, 2, rh);
      }
    }, 3, 2);

    const woodLight = makeCanvasTex(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#b48b5e'; ctx.fillRect(0, 0, w, h);
      const rows = 8, rh = h / rows;
      for (let i = 0; i < rows; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#be9467' : '#ab8154';
        ctx.fillRect(0, i * rh, w, rh - 2);
        ctx.fillStyle = 'rgba(70,45,20,0.2)'; ctx.fillRect(0, (i + 1) * rh - 2, w, 2);
      }
    }, 3, 2);

    const carpet = makeCanvasTex(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#0d6e5e';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#d9ad4c';
      ctx.lineWidth = 8;
      ctx.strokeRect(10, 10, w - 20, h - 20);
      ctx.strokeStyle = 'rgba(217,173,76,0.35)';
      ctx.lineWidth = 2;
      for (let i = 28; i < w - 28; i += 28) {
        ctx.beginPath(); ctx.moveTo(i, 24); ctx.lineTo(i, h - 24); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      for (let y = 32; y < h; y += 64) {
        for (let x = 32; x < w; x += 64) {
          ctx.beginPath(); ctx.moveTo(x, y - 16); ctx.lineTo(x + 16, y); ctx.lineTo(x, y + 16); ctx.lineTo(x - 16, y); ctx.closePath(); ctx.stroke();
        }
      }
    }, 2, 1);

    const carpetAula = makeCanvasTex(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#135c59';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#e0b85a';
      ctx.lineWidth = 7;
      ctx.strokeRect(10, 10, w - 20, h - 20);
      ctx.strokeStyle = 'rgba(224,184,90,0.28)';
      ctx.lineWidth = 2;
      ctx.strokeRect(24, 24, w - 48, h - 48);
    }, 2, 1);

    const solar = makeCanvasTex(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#071327'; ctx.fillRect(0, 0, w, h);
      const cols = 6, rows = 10, cw = w / cols, rh = h / rows;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const g = ctx.createLinearGradient(c * cw, r * rh, (c + 1) * cw, (r + 1) * rh);
          g.addColorStop(0, '#0f2547'); g.addColorStop(1, '#091933');
          ctx.fillStyle = g; ctx.fillRect(c * cw + 2, r * rh + 2, cw - 4, rh - 4);
        }
      }
      ctx.strokeStyle = 'rgba(148,184,230,0.35)'; ctx.lineWidth = 1.5;
      for (let r = 0; r <= rows; r++) { ctx.beginPath(); ctx.moveTo(0, r * rh); ctx.lineTo(w, r * rh); ctx.stroke(); }
      for (let c = 0; c <= cols; c++) { ctx.beginPath(); ctx.moveTo(c * cw, 0); ctx.lineTo(c * cw, h); ctx.stroke(); }
    }, 1, 1);

    const calligraphy = makeCanvasTex(256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#0b3d35'; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#e0aa3e'; ctx.lineWidth = 6; ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.strokeStyle = 'rgba(224,170,62,0.5)'; ctx.lineWidth = 2; ctx.strokeRect(18, 18, w - 36, h - 36);
      ctx.fillStyle = '#f3cb6c';
      ctx.beginPath(); ctx.arc(w / 2, h / 2, 28, 0.35, Math.PI * 1.85); ctx.fill();
      ctx.fillStyle = '#0b3d35';
      ctx.beginPath(); ctx.arc(w / 2 + 8, h / 2 - 4, 22, 0, Math.PI * 2); ctx.fill();
    });

    return { wood, woodLight, carpet, carpetAula, solar, calligraphy };
  }

  function mat(color, opts = {}) {
    return new THREE.MeshStandardMaterial({
      color,
      map: opts.map || null,
      roughness: opts.roughness !== undefined ? opts.roughness : 0.72,
      metalness: opts.metalness !== undefined ? opts.metalness : 0.04,
      emissive: opts.emissive !== undefined ? opts.emissive : 0x000000,
      emissiveIntensity: opts.emissiveIntensity !== undefined ? opts.emissiveIntensity : 0,
      transparent: !!opts.transparent,
      opacity: opts.opacity !== undefined ? opts.opacity : 1
    });
  }

  function addBox(parent, w, h, d, material, x, y, z, shadow = true) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = shadow;
    mesh.receiveShadow = shadow;
    parent.add(mesh);
    return mesh;
  }

  function addCyl(parent, rt, rb, h, segs, material, x, y, z, shadow = true) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, segs), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = shadow;
    mesh.receiveShadow = shadow;
    parent.add(mesh);
    return mesh;
  }

  function addRoundedSlab(parent, w, d, h, radius, material, x, y, z, bevel = 0.06) {
    const shape = new THREE.Shape();
    const hw = w / 2, hd = d / 2, r = Math.min(radius, hw - 0.01, hd - 0.01);
    shape.moveTo(-hw + r, -hd);
    shape.lineTo(hw - r, -hd);
    shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
    shape.lineTo(hw, hd - r);
    shape.quadraticCurveTo(hw, hd, hw - r, hd);
    shape.lineTo(-hw + r, hd);
    shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
    shape.lineTo(-hw, -hd + r);
    shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: h,
      bevelEnabled: bevel > 0,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 4,
      curveSegments: 10
    });
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  function addLamp(parent, x, y, z, color = 0xffcb80, intensity = 1.6, dist = 7.2, bulbRadius = 0.11, showBulb = true) {
    if (showBulb) {
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(bulbRadius, 12, 12),
        new THREE.MeshStandardMaterial({ color: 0xfff5dc, emissive: color, emissiveIntensity: 1.8, roughness: 0.2 })
      );
      bulb.position.set(x, y, z);
      parent.add(bulb);
      emissiveItems.push({ mesh: bulb, day: 0.25, night: 1.85 });
    }
    const light = new THREE.PointLight(color, intensity, dist, 1.6);
    light.position.set(x, y - 0.14, z);
    parent.add(light);
    nightLights.push({ light, baseIntensity: intensity });
    return light;
  }

  function addPlant(parent, x, y, z, scale = 1, potColor = 0xd6cfc2) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.scale.setScalar(scale);
    addCyl(g, 0.2, 0.14, 0.3, 12, mat(potColor, { roughness: 0.7 }), 0, 0.15, 0);
    const l1 = mat(0x3a643d, { roughness: 0.8 }), l2 = mat(0x4b7a4a, { roughness: 0.78 });
    [0, 1.05, 2.1, 3.15, 4.2, 5.25].forEach((a, i) => {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), i % 2 ? l1 : l2);
      leaf.scale.set(0.75, 1.4, 0.25);
      leaf.position.set(Math.cos(a) * 0.14, 0.48 + (i % 2) * 0.08, Math.sin(a) * 0.14);
      leaf.rotation.y = -a + Math.PI / 2;
      leaf.rotation.z = -0.35;
      leaf.castShadow = true;
      g.add(leaf);
    });
    parent.add(g);
  }

  function addHedgeCluster(parent, x, y, z, count, spanX, scaleY = 1, addBuds = false) {
    const greens = [0x3d5c37, 0x4b6e41, 0x334e2e, 0x567948];
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0.5 : i / (count - 1);
      const r = 0.22 + Math.sin(i * 2.1) * 0.05;
      const b = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), mat(greens[i % greens.length], { roughness: 0.92 }));
      b.scale.set(1.15, scaleY, 0.95);
      b.position.set(x - spanX / 2 + t * spanX, y + r * 0.65 * scaleY, z + (i % 2 ? 0.06 : -0.05));
      b.castShadow = true;
      parent.add(b);
      if (addBuds && i % 2 === 0) {
        const bud = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), mat(0xffdf9a, { emissive: 0xffb347, emissiveIntensity: 1.5 }));
        bud.position.set(b.position.x + 0.06, b.position.y + 0.05, b.position.z + r * 0.85);
        parent.add(bud);
        emissiveItems.push({ mesh: bud, day: 0.1, night: 1.5 });
      }
    }
  }

  function addTree(parent, x, y, z, scale = 1) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.scale.setScalar(scale);
    addCyl(g, 0.09, 0.14, 1.05, 10, mat(0x523620, { roughness: 0.9 }), 0, 0.52, 0);
    [[0, 1.35, 0, 0.62, 0x456b3a], [-0.36, 1.15, 0.16, 0.42, 0x3b5e32], [0.36, 1.2, -0.1, 0.4, 0x527a44], [0.05, 1.75, -0.08, 0.38, 0x5b864a]].forEach(([bx, by, bz, r, c]) => {
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), mat(c, { roughness: 0.9 }));
      m.position.set(bx, by, bz); m.castShadow = true; g.add(m);
    });
    parent.add(g);
  }

  function addStaircase(parent, x, yStart, yEnd, zStart, zEnd, width, mWood, mRail) {
    const steps = 9;
    const g = new THREE.Group();
    for (let i = 0; i < steps; i++) {
      const t = i / (steps - 1);
      addBox(g, width, 0.07, 0.24, mWood, x, yStart + t * (yEnd - yStart), zStart + t * (zEnd - zStart), true);
    }
    const len = Math.hypot(yEnd - yStart, zEnd - zStart);
    const angle = Math.atan2(yEnd - yStart, zEnd - zStart);
    const railSide = x < 0 ? x + width / 2 + 0.03 : x - width / 2 - 0.03;
    const rail = addBox(g, 0.04, 0.04, len, mRail, railSide, (yStart + yEnd) / 2 + 0.56, (zStart + zEnd) / 2, false);
    rail.rotation.x = -angle;
    addBox(g, 0.04, 0.56, 0.04, mRail, railSide, yStart + 0.28, zStart, false);
    addBox(g, 0.04, 0.56, 0.04, mRail, railSide, yEnd + 0.28, zEnd, false);
    parent.add(g);
  }

  function addQuranShelf(parent, x, y, z, w = 1.35) {
    const mWoodDark = mat(0x52341c, { roughness: 0.7 });
    const mOak = mat(0x9d7042, { roughness: 0.62 });
    const colors = [0x0f766e, 0xd99b26, 0x1d4ed8, 0x7c2d12, 0x065f46, 0xfef3c7, 0x334155];
    addBox(parent, w, 1.48, 0.26, mWoodDark, x, y + 0.74, z, true);
    for (let s = 0; s < 3; s++) {
      const sy = y + 0.3 + s * 0.4;
      addBox(parent, w - 0.06, 0.04, 0.24, mOak, x, sy, z + 0.02, false);
      for (let b = 0; b < 6; b++) {
        const bx = x - (w - 0.26) / 2 + (b / 5) * (w - 0.26);
        addBox(parent, 0.14, 0.24, 0.18, mat(colors[(s + b) % colors.length]), bx, sy + 0.14, z + 0.04, false);
      }
    }
  }

  function addSittingPerson(parent, x, y, z, rotY, opts = {}) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    g.scale.setScalar(opts.isTeacher ? 1.12 : 0.92);

    const isFemale = !!opts.isFemale;
    const mRobe = mat(opts.robeColor || 0xf4f2ee, { roughness: 0.85 });
    const mSkin = mat(opts.skinColor || 0xdfbfa0, { roughness: 0.75 });
    const mCover = mat(opts.headCover || (isFemale ? 0x1e3a5f : 0xfaf8f5), { roughness: 0.8 });
    const mGold = mat(0xe0aa3e, { roughness: 0.4, metalness: 0.5 });

    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 0.14, 12), mRobe);
    leg.scale.set(1.15, 1, 0.95);
    leg.position.set(0, 0.07, 0.02);
    leg.castShadow = true;
    g.add(leg);

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 0.34, 12), mRobe);
    torso.position.set(0, 0.3, 0);
    torso.castShadow = true;
    g.add(torso);

    const upper = new THREE.Group();
    upper.position.set(0, 0.46, 0);
    g.add(upper);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 12), mSkin);
    head.position.set(0, 0.11, 0.01);
    head.castShadow = true;
    upper.add(head);

    if (isFemale) {
      const hijab = new THREE.Mesh(new THREE.SphereGeometry(0.122, 12, 12, 0, Math.PI * 2, 0, Math.PI * 0.68), mCover);
      hijab.position.set(0, 0.115, -0.012);
      upper.add(hijab);
      const shawl = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.175, 0.24, 12), mCover);
      shawl.position.set(0, -0.04, -0.01);
      upper.add(shawl);
    } else {
      addCyl(upper, 0.095, 0.102, 0.075, 12, mCover, 0, 0.185, 0, false);
      if (opts.isTeacher) {
        addCyl(upper, 0.098, 0.103, 0.016, 12, mGold, 0, 0.16, 0, false);
      }
    }

    addBox(g, 0.2, 0.08, 0.14, mat(0x5b3b22, { roughness: 0.7 }), 0, 0.06, 0.26, true);
    const pageL = addBox(g, 0.1, 0.015, 0.12, mat(0xfef9c3, { roughness: 0.6 }), -0.048, 0.12, 0.26, false);
    pageL.rotation.z = 0.22;
    const pageR = addBox(g, 0.1, 0.015, 0.12, mat(0xfef9c3, { roughness: 0.6 }),  0.048, 0.12, 0.26, false);
    pageR.rotation.z = -0.22;

    animatedNPCs.push({ group: upper, phase: Math.random() * Math.PI * 2, speed: 1.3 + Math.random() * 0.7 });
    parent.add(g);
  }

  function addHalaqoh(parent, cx, y, cz, { radius = 0.88, teacherType = 'ustadz', santriCount = 5, startAngle = -Math.PI / 2 }) {
    const g = new THREE.Group();
    g.position.set(cx, y, cz);
    const isFemale = teacherType === 'ustadzah';
    addSittingPerson(g, Math.cos(startAngle) * radius, 0, Math.sin(startAngle) * radius, Math.atan2(-Math.cos(startAngle), -Math.sin(startAngle)), {
      isTeacher: true, isFemale,
      robeColor: isFemale ? 0x0f766e : 0xfaf8f5,
      headCover: isFemale ? 0xd99b26 : 0x1e293b
    });
    const paletteMale = [0xe2e8f0, 0x3b82f6, 0x0f766e, 0xf59e0b, 0x64748b];
    const paletteFemale = [0xfde68a, 0x93c5fd, 0x6ee7b7, 0xfca5a5, 0xd8b4fe];
    for (let i = 0; i < santriCount; i++) {
      const a = startAngle + ((i + 1) / (santriCount + 1)) * Math.PI * 2;
      const sx = Math.cos(a) * radius, sz = Math.sin(a) * radius;
      addSittingPerson(g, sx, 0, sz, Math.atan2(-sx, -sz), {
        isTeacher: false, isFemale,
        robeColor: isFemale ? paletteFemale[i % paletteFemale.length] : paletteMale[i % paletteMale.length],
        headCover: isFemale ? 0xf8fafc : 0x1f2937
      });
    }
    parent.add(g);
  }

  function addLoungeSet(parent, x, y, z, mWood, mCharcoal, mCushion) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    addCyl(g, 0.42, 0.42, 0.045, 20, mWood, 0, 0.52, 0, true);
    addCyl(g, 0.035, 0.035, 0.5, 10, mCharcoal, 0, 0.26, 0, false);
    addCyl(g, 0.24, 0.24, 0.03, 14, mCharcoal, 0, 0.02, 0, false);
    addCyl(g, 0.055, 0.05, 0.09, 10, mCushion, -0.1, 0.59, 0.04, false);
    addCyl(g, 0.035, 0.03, 0.06, 8, mat(0xffffff), 0.12, 0.57, -0.05, false);
    [-0.68, 0.68].forEach((cx, idx) => {
      const ch = new THREE.Group();
      ch.position.set(cx, 0, 0);
      ch.rotation.y = idx === 0 ? Math.PI / 2 : -Math.PI / 2;
      addRoundedSlab(ch, 0.44, 0.42, 0.08, 0.06, mCushion, 0, 0.28, 0, 0.02);
      addRoundedSlab(ch, 0.42, 0.09, 0.36, 0.06, mCushion, 0, 0.38, -0.18, 0.02);
      [[-0.16,-0.15],[0.16,-0.15],[-0.16,0.15],[0.16,0.15]].forEach(([lx,lz]) => addBox(ch,0.04,0.28,0.04,mCharcoal,lx,0.14,lz,false));
      g.add(ch);
    });
    parent.add(g);
  }

  function buildScene(container) {
    nightLights = []; emissiveItems = []; pulseDots = []; animatedNPCs = [];
    scene = new THREE.Scene();
    const w = container.clientWidth || 640, h = container.clientHeight || 360;
    camera = new THREE.PerspectiveCamera(32, w / h, 0.1, 120);
    camera.position.set(...PRESETS.home.pos);

    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.target.set(...PRESETS.home.target);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 6.5;
    controls.maxDistance = 26;
    controls.minPolarAngle = 0.28;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;
    controls.minAzimuthAngle = -Math.PI * 0.72;
    controls.maxAzimuthAngle =  Math.PI * 0.72;
    controls.update();

    hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x1e2026, 0.48); scene.add(hemiLight);
    ambientLight = new THREE.AmbientLight(0xffffff, 0.2); scene.add(ambientLight);
    sunLight = new THREE.DirectionalLight(0xfff4d6, 0.58);
    sunLight.position.set(10, 17, 12); sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.left = -11; sunLight.shadow.camera.right = 11;
    sunLight.shadow.camera.top = 11; sunLight.shadow.camera.bottom = -11;
    scene.add(sunLight);
    rimLight = new THREE.DirectionalLight(0x93c5fd, 0.42);
    rimLight.position.set(-10, 8, -8); scene.add(rimLight);

    const T = createTextures();
    const root = new THREE.Group();
    scene.add(root);

    const mSidewalk = mat(0x6e737c, { roughness: 0.82 });
    const mGrass    = mat(0x3a5837, { roughness: 0.96 });
    const mShell    = mat(0x3e4450, { roughness: 0.72, metalness: 0.06 });
    const mWallWarm = mat(0xe6dfd3, { roughness: 0.86 });
    const mWood     = mat(0xffffff, { map: T.wood, roughness: 0.65 });
    const mWoodLt   = mat(0xffffff, { map: T.woodLight, roughness: 0.62 });
    const mWoodDark = mat(0x5b3b22, { roughness: 0.68 });
    const mOak      = mat(0x9d7042, { roughness: 0.6 });
    const mWhite    = mat(0xf4f2ee, { roughness: 0.5 });
    const mCharcoal = mat(0x1f2229, { roughness: 0.55, metalness: 0.15 });
    const mGold     = mat(0xe0aa3e, { roughness: 0.3, metalness: 0.72 });
    const mOrange   = mat(0xf28c28, { roughness: 0.78 });
    const mEmerald  = mat(0x0f6b5d, { roughness: 0.82 });

    // Base plinth & landscape (widened to frame luxury exterior stairs on both sides)
    addRoundedSlab(root, 15.6, 6.6, 0.24, 0.85, mSidewalk, 0.0, -0.26, 0.2, 0.06);
    addRoundedSlab(root, 14.9, 5.8, 0.14, 0.65, mGrass, 0.0, -0.02, 0.15, 0.03);
    for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) addBox(root, 0.94, 0.05, 0.56, mat(0x5f6570), 3.0 + c * 1.0, 0.13, 2.0 + r * 0.64);
    addHedgeCluster(root, -3.7, 0.12, 2.2, 7, 3.2, 0.9, true);
    addHedgeCluster(root, -0.1, 0.12, 2.25, 5, 1.8, 0.75, false);
    [-6.6, -4.2, -2.1, -0.3, 1.5, 6.6].forEach(bx => {
      const bz = Math.abs(bx) > 5.5 ? 2.55 : 2.38;
      addBox(root, 0.08, 0.42, 0.08, mCharcoal, bx, 0.3, bz);
      const cap = addBox(root, 0.12, 0.06, 0.12, mat(0xffe9b5, { emissive: 0xffb347, emissiveIntensity: 1.9 }), bx, 0.52, bz, false);
      emissiveItems.push({ mesh: cap, day: 0.2, night: 1.9 });
      const l = new THREE.PointLight(0xffb85c, 0.55, 2.6, 2);
      l.position.set(bx, 0.48, bz + 0.12); root.add(l);
      nightLights.push({ light: l, baseIntensity: 0.55 });
    });
    addTree(root, -7.35, 0.12, -0.5, 1.02);
    addTree(root,  7.25, 0.12,  0.5, 1.12);

    // Open-plan 2-story shell (NO solid side walls — open structural columns so exterior stairs connect seamlessly!)
    addBox(root, 11.2, 0.24, 4.1, mShell, 0.0, 0.24, -0.35);
    addBox(root, 11.2, 2.65, 0.2, mShell, 0.0, 1.56, -2.35);
    addBox(root, 11.2, 2.65, 0.2, mShell, 0.0, 4.22, -2.35);
    // Sleek corner structural columns (replacing solid side walls for open-side view)
    [[-5.5, -2.25], [-5.5, 1.58], [5.5, -2.25], [5.5, 1.58]].forEach(([cx, cz]) => {
      addBox(root, 0.18, 5.32, 0.18, mCharcoal, cx, 2.9, cz, true);
    });
    addBox(root, 0.18, 2.55, 3.9, mShell, 2.25, 1.56, -0.35); // only partition: hall | garage
    addBox(root, 11.2, 0.24, 4.15, mShell, 0.0, 2.88, -0.33);
    addBox(root, 11.4, 0.24, 4.35, mShell, 0.0, 5.54, -0.28);

    // Lantai 1 — Ruangan Lepas Tahfizh
    addBox(root, 7.52, 0.04, 3.85, mWood, -1.62, 0.37, -0.35);
    addBox(root, 7.52, 2.45, 0.06, mWallWarm, -1.62, 1.6, -2.22);
    addBox(root, 5.65, 0.025, 2.75, mat(0xffffff, { map: T.carpet, roughness: 0.9 }), -1.62, 0.4, -0.2, false);
    addBox(root, 1.45, 2.05, 0.09, mEmerald, -1.62, 1.42, -2.16);
    addBox(root, 1.58, 0.11, 0.16, mGold, -1.62, 2.46, -2.12);
    addBox(root, 1.15, 0.56, 0.04, mat(0xffffff, { map: T.calligraphy, roughness: 0.5 }), -1.62, 1.72, -2.1, false);
    addQuranShelf(root, -3.75, 0.39, -2.02, 1.3);
    addQuranShelf(root,  0.5,  0.39, -2.02, 1.3);

    // 2 Halaqoh L1: 1 Ustadz + 1 Ustadzah
    addHalaqoh(root, -3.05, 0.415, -0.15, { radius: 0.88, teacherType: 'ustadz', santriCount: 5, startAngle: -Math.PI / 2 });
    addHalaqoh(root, -0.22, 0.415, -0.15, { radius: 0.88, teacherType: 'ustadzah', santriCount: 5, startAngle: -Math.PI / 2 });
    [-3.05, -0.22].forEach(lx => {
      addCyl(root, 0.012, 0.012, 0.45, 6, mGold, lx, 2.55, -0.15, false);
      addLamp(root, lx, 2.32, -0.15, 0xffd27a, 1.9, 6.4, 0.13, true);
    });

    // Luxury EXTERIOR Floating Staircases (L1 -> L2 -> Rooftop) on Left & Right
    // Open side landings join the slabs seamlessly without solid walls blocking access
    [-6.02, 6.02].forEach(sx => {
      const sign = sx < 0 ? -1 : 1;
      // Landing deck at L1, L2, and Rooftop
      addBox(root, 1.15, 0.12, 1.15, mShell, sx, 0.24, 1.18, true);
      addBox(root, 1.15, 0.12, 1.15, mShell, sx, 2.88, -1.62, true);
      addBox(root, 1.15, 0.12, 1.15, mShell, sx, 5.54, 1.18, true);
      // Warm LED strip accent beneath L2 & Rooftop exterior landings
      const led1 = addBox(root, 0.95, 0.03, 0.06, mat(0xffe9b5, { emissive: 0xffb347, emissiveIntensity: 1.5 }), sx, 2.8, -1.06, false);
      const led2 = addBox(root, 0.95, 0.03, 0.06, mat(0xffe9b5, { emissive: 0xffb347, emissiveIntensity: 1.5 }), sx, 5.46, 0.62, false);
      emissiveItems.push({ mesh: led1, day: 0.15, night: 1.6 }, { mesh: led2, day: 0.15, night: 1.6 });
      // Support slender steel pillar at outer corner
      addBox(root, 0.1, 5.4, 0.1, mCharcoal, sx + sign * 0.48, 2.86, -2.05, true);
      addBox(root, 0.1, 5.4, 0.1, mCharcoal, sx + sign * 0.48, 2.86, 1.62, true);
      // Flight 1: L1 -> L2
      addStaircase(root, sx, 0.36, 2.86, 0.85, -1.2, 0.92, mOak, mCharcoal);
      // Flight 2: L2 -> Rooftop
      addStaircase(root, sx, 3.02, 5.54, -1.2, 0.85, 0.92, mOak, mCharcoal);
    });

    // Garasi (kanan L1)
    addBox(root, 3.05, 0.04, 3.85, mat(0x3a404c, { roughness: 0.78 }), 3.88, 0.37, -0.35);
    addBox(root, 0.05, 0.01, 2.7, mWhite, 2.85, 0.4, -0.15, false);
    addBox(root, 0.05, 0.01, 2.7, mWhite, 4.7, 0.4, -0.15, false);
    const car = new THREE.Group(); car.position.set(3.78, 0.4, -0.05);
    addRoundedSlab(car, 1.48, 2.65, 0.44, 0.22, mat(0x525a6a, { roughness: 0.32, metalness: 0.48 }), 0, 0.22, 0, 0.06);
    addRoundedSlab(car, 1.24, 1.45, 0.42, 0.18, mat(0x1f242e, { roughness: 0.18, metalness: 0.65 }), 0, 0.62, -0.18, 0.05);
    const bar = addBox(car, 1.18, 0.06, 0.05, mat(0xffffff, { emissive: 0xe0f2fe, emissiveIntensity: 1.55 }), 0, 0.48, 1.36, false);
    emissiveItems.push({ mesh: bar, day: 0.2, night: 1.65 });
    [[-0.72,-0.78],[0.72,-0.78],[-0.72,0.82],[0.72,0.82]].forEach(([wx,wz]) => {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.18, 20), mat(0x121417));
      t.rotation.z = Math.PI / 2; t.position.set(wx, 0.28, wz); car.add(t);
    });
    root.add(car);
    addBox(root, 0.12, 0.36, 0.24, mWhite, 2.42, 1.15, 0.25, false);
    root.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      new THREE.Vector3(2.46, 1.0, 0.25), new THREE.Vector3(2.65, 0.55, 0.45), new THREE.Vector3(3.05, 0.8, 0.35)
    ]), 16, 0.024, 8, false), mCharcoal));
    [0.72, 1.44].forEach(wy => {
      addBox(root, 0.64, 0.66, 0.62, mat(0xdcdde2), 5.02, wy, -1.8);
      const d = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.038, 10, 20), mCharcoal);
      d.position.set(5.02, wy - 0.02, -1.48); root.add(d);
    });
    addLamp(root, 3.85, 2.52, -0.3, 0xdbeafe, 0.85, 6.2, 0.08, false);

    // Lantai 2 — Aula Lepas + Pentas Kanan
    addBox(root, 10.8, 0.04, 3.85, mWoodLt, 0.0, 3.01, -0.35);
    addBox(root, 10.8, 2.42, 0.06, mWallWarm, 0.0, 4.24, -2.22);
    addBox(root, 7.6, 0.025, 2.85, mat(0xffffff, { map: T.carpetAula, roughness: 0.9 }), -1.15, 3.04, -0.2, false);
    addQuranShelf(root, -4.15, 3.03, -2.02, 1.4);
    addQuranShelf(root,  1.25, 3.03, -2.02, 1.4);
    addBox(root, 1.6, 0.78, 0.04, mat(0xffffff, { map: T.calligraphy, roughness: 0.5 }), -1.45, 4.45, -2.14, false);

    // 2 Halaqoh L2: 2 Ustadzah
    addHalaqoh(root, -3.05, 3.055, -0.15, { radius: 0.88, teacherType: 'ustadzah', santriCount: 5, startAngle: -Math.PI / 2 });
    addHalaqoh(root,  0.15, 3.055, -0.15, { radius: 0.88, teacherType: 'ustadzah', santriCount: 5, startAngle: -Math.PI / 2 });
    [-3.05, 0.15].forEach(lx => {
      addCyl(root, 0.012, 0.012, 0.45, 6, mGold, lx, 5.18, -0.15, false);
      addLamp(root, lx, 4.95, -0.15, 0xffd27a, 1.9, 6.4, 0.13, true);
    });

    // Pentas / Panggung di ujung paling kanan L2
    addRoundedSlab(root, 2.25, 3.4, 0.34, 0.12, mWoodDark, 4.25, 3.03, -0.35, 0.03);
    addBox(root, 2.05, 0.03, 3.15, mEmerald, 4.25, 3.39, -0.35, false);
    addBox(root, 0.34, 0.17, 2.2, mOak, 2.98, 3.12, -0.35, true);
    addBox(root, 0.48, 0.88, 0.42, mWoodDark, 3.95, 3.84, -0.35, true);
    addBox(root, 0.56, 0.05, 0.5, mGold, 3.95, 4.29, -0.35, false);
    addBox(root, 1.75, 1.85, 0.08, mEmerald, 4.25, 4.35, -2.14, true);
    addBox(root, 1.88, 0.1, 0.14, mGold, 4.25, 5.28, -2.1, true);
    addLamp(root, 4.25, 5.12, -0.45, 0xffe19c, 1.9, 5.8, 0.11, true);
    addPlant(root, 5.05, 3.39, -1.65, 0.85);
    addPlant(root, 5.05, 3.39,  0.95, 0.85);

    // Rooftop Santai (di atas Lantai 2)
    addBox(root, 7.6, 0.06, 3.8, mWood, 1.7, 5.69, -0.32, true);
    addBox(root, 11.2, 0.42, 0.12, mShell, 0.0, 5.86, 1.75, true);
    addBox(root, 0.12, 0.42, 4.15, mShell, -5.55, 5.86, -0.28, true);
    addBox(root, 0.12, 0.42, 4.15, mShell,  5.55, 5.86, -0.28, true);
    addHedgeCluster(root, 1.8, 5.72, -1.95, 11, 6.2, 0.9, false);
    addLoungeSet(root, 0.05, 5.72, -0.25, mOak, mCharcoal, mWhite);
    addLoungeSet(root, 2.75, 5.72, -0.25, mOak, mCharcoal, mOrange);
    addRoundedSlab(root, 0.72, 1.55, 0.16, 0.08, mWhite, 4.7, 5.82, -0.15, 0.03);
    addRoundedSlab(root, 0.46, 0.22, 0.1, 0.04, mOrange, 4.7, 6.02, -0.7, 0.02);

    [-1.4, 2.0, 5.2].forEach(px => {
      addCyl(root, 0.025, 0.025, 1.65, 8, mCharcoal, px, 6.52, -1.85, false);
      addCyl(root, 0.025, 0.025, 1.65, 8, mCharcoal, px, 6.52,  1.45, false);
    });
    [
      [new THREE.Vector3(-1.4, 7.28, -1.85), new THREE.Vector3(0.3, 6.72, -1.85), new THREE.Vector3(2.0, 7.28, -1.85)],
      [new THREE.Vector3(2.0, 7.28, -1.85),  new THREE.Vector3(3.6, 6.72, -1.85), new THREE.Vector3(5.2, 7.28, -1.85)],
      [new THREE.Vector3(-1.4, 7.22, 1.45),  new THREE.Vector3(0.3, 6.66, 1.45),  new THREE.Vector3(2.0, 7.22, 1.45)],
      [new THREE.Vector3(2.0, 7.22, 1.45),   new THREE.Vector3(3.6, 6.66, 1.45),  new THREE.Vector3(5.2, 7.22, 1.45)]
    ].forEach(pts => {
      const curve = new THREE.CatmullRomCurve3(pts);
      root.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.012, 6, false), mCharcoal));
      for (let i = 1; i <= 7; i++) {
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), mat(0xfff4d6, { emissive: 0xffb347, emissiveIntensity: 2.0 }));
        bulb.position.copy(curve.getPoint(i / 8)).add(new THREE.Vector3(0, -0.05, 0));
        root.add(bulb);
        emissiveItems.push({ mesh: bulb, day: 0.2, night: 2.1 });
      }
    });
    addLamp(root, 1.9, 6.95, -0.1, 0xffc06a, 1.5, 8.2, 0.05, false);

    for (let i = 0; i < 2; i++) {
      const panel = addBox(root, 1.55, 0.06, 2.25, mat(0xffffff, { map: T.solar, roughness: 0.18, metalness: 0.72 }), -4.4 + i * 1.72, 6.18, -0.65, true);
      panel.rotation.x = 0.32;
    }

    const conduitMat = mat(0xffffff, { emissive: 0xffc470, emissiveIntensity: 0.75, transparent: true, opacity: 0.45 });
    [
      [new THREE.Vector3(-5.2, 2.86, 1.72), new THREE.Vector3(5.2, 2.86, 1.72)],
      [new THREE.Vector3(-5.2, 5.52, 1.82), new THREE.Vector3(5.2, 5.52, 1.82)]
    ].forEach(([a, b]) => {
      root.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(a, b), 8, 0.022, 6, false), conduitMat));
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), new THREE.MeshBasicMaterial({ color: 0xffe8b0 }));
      root.add(dot);
      pulseDots.push({ dot, a, b, t: Math.random(), speed: 0.16 + Math.random() * 0.1 });
    });

    if (resizeHandler) window.removeEventListener('resize', resizeHandler);
    resizeHandler = () => {
      if (!container || !renderer || !camera) return;
      camera.aspect = (container.clientWidth || 640) / (container.clientHeight || 360);
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth || 640, container.clientHeight || 360);
    };
    window.addEventListener('resize', resizeHandler);

    initialized = true;
    applyLighting(currentMode);

    let lastTime = performance.now();
    (function animate(now) {
      requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const tSec = now * 0.001;
      animatedNPCs.forEach(n => { n.group.rotation.x = 0.08 + Math.sin(tSec * n.speed + n.phase) * 0.065; });
      pulseDots.forEach(p => { p.t = (p.t + dt * p.speed) % 1; p.dot.position.lerpVectors(p.a, p.b, p.t); });
      if (targetCamPos && targetLookAt) {
        camera.position.lerp(targetCamPos, 0.075);
        controls.target.lerp(targetLookAt, 0.075);
        if (camera.position.distanceTo(targetCamPos) < 0.08) { targetCamPos = null; targetLookAt = null; }
      }
      controls.autoRotate = autoRotate && !targetCamPos;
      controls.autoRotateSpeed = 0.65;
      controls.update();
      renderer.render(scene, camera);
    })(performance.now());
  }

  function applyLighting(mode) {
    currentMode = mode === 'light' ? 'light' : 'dark';
    if (!scene) return;
    const isDay = currentMode === 'light';
    scene.background = new THREE.Color(isDay ? 0xdde7f3 : 0x121316);
    hemiLight.intensity = isDay ? 1.2 : 0.44;
    ambientLight.intensity = isDay ? 0.48 : 0.18;
    sunLight.color.setHex(isDay ? 0xfff8e7 : 0xb0c9f0);
    sunLight.intensity = isDay ? 1.95 : 0.44;
    rimLight.intensity = isDay ? 0.25 : 0.42;
    nightLights.forEach(i => { i.light.intensity = isDay ? i.baseIntensity * 0.16 : i.baseIntensity * 1.12; });
    emissiveItems.forEach(i => {
      if (i.mesh && i.mesh.material && i.mesh.material.emissiveIntensity !== undefined) {
        i.mesh.material.emissiveIntensity = isDay ? i.day : i.night;
      }
    });
    pulseDots.forEach(p => { p.dot.visible = !isDay; });
  }

  function focusPreset(presetName) {
    const p = PRESETS[presetName] || PRESETS.home;
    targetCamPos = new THREE.Vector3(...p.pos);
    targetLookAt = new THREE.Vector3(...p.target);
  }

  function setAutoRotate(val) {
    autoRotate = !!val;
    const btn = document.getElementById('orbit-toggle-btn');
    if (btn) {
      btn.innerHTML = autoRotate ? '<i class="fa-solid fa-pause" style="font-size:12px"></i>' : '<i class="fa-solid fa-play" style="font-size:12px"></i>';
      btn.classList.toggle('ring-active', autoRotate);
    }
  }

  window.Diorama = {
    init(containerId, initialTheme) {
      const container = document.getElementById(containerId);
      if (!container || typeof THREE === 'undefined' || typeof THREE.OrbitControls === 'undefined') return;
      currentMode = initialTheme || 'dark';
      buildScene(container);
      const orbitBtn = document.getElementById('orbit-toggle-btn');
      if (orbitBtn) orbitBtn.addEventListener('click', () => setAutoRotate(!autoRotate));
    },
    setTimeMode: applyLighting,
    focusPreset,
    setAutoRotate,
    isInitialized: () => initialized
  };
})();
