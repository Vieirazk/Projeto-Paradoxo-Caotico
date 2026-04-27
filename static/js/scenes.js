// ═══════════════════════════════════════════════════════════════════════════
// HERO SCENE — Símbolo PARADO no centro com elementos ORBITANDO ao redor
// ═══════════════════════════════════════════════════════════════════════════
function initHeroScene() {
  const canvas = document.getElementById('hero-canvas');
  if (!canvas) return;
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
  camera.position.set(0, 0, 6);

  scene.add(new THREE.AmbientLight(0x4a0000, 0.5));
  const dl = new THREE.DirectionalLight(0xc41e3a, 1.4);
  dl.position.set(2, 3, 4);
  scene.add(dl);
  const dl2 = new THREE.DirectionalLight(0xc9a84c, 0.7);
  dl2.position.set(-3, -2, 2);
  scene.add(dl2);
  const dl3 = new THREE.DirectionalLight(0xb8c4d4, 0.4);
  dl3.position.set(0, 5, -3);
  scene.add(dl3);

  const loader = new THREE.TextureLoader();
  const symTex = loader.load('/static/img/simbolo.jpeg');

  // ── CENTRAL STATIC GROUP (símbolo PARADO) ──
  const centerGroup = new THREE.Group();

  // Disco central com símbolo (estático, só pulsa de leve)
  const discGeo = new THREE.CylinderGeometry(1.3, 1.3, 0.1, 64);
  const discMat = new THREE.MeshStandardMaterial({
    map: symTex, color: 0x9b1010, emissive: 0x4a0000, emissiveIntensity: 0.6,
    metalness: 0.7, roughness: 0.35, transparent: true, opacity: 0.95
  });
  const disc = new THREE.Mesh(discGeo, discMat);
  disc.rotation.x = Math.PI / 2;
  centerGroup.add(disc);

  // Halo brilhante atrás
  const haloGeo = new THREE.RingGeometry(1.4, 1.6, 64);
  const haloMat = new THREE.MeshBasicMaterial({ color: 0xc41e3a, side: THREE.DoubleSide, transparent: true, opacity: 0.4 });
  const halo = new THREE.Mesh(haloGeo, haloMat);
  centerGroup.add(halo);

  // Aura interna dourada
  const auraGeo = new THREE.RingGeometry(1.32, 1.42, 64);
  const auraMat = new THREE.MeshBasicMaterial({ color: 0xc9a84c, side: THREE.DoubleSide, transparent: true, opacity: 0.6 });
  const aura = new THREE.Mesh(auraGeo, auraMat);
  centerGroup.add(aura);

  scene.add(centerGroup);

  // ── ORBITING RINGS ── (rotacionam ao redor do centro)
  const orbitGroup1 = new THREE.Group();
  const ring1Geo = new THREE.TorusGeometry(2.0, 0.025, 16, 100);
  const ring1Mat = new THREE.MeshStandardMaterial({ color: 0xc41e3a, emissive: 0xc41e3a, emissiveIntensity: 1.0, metalness: 0.9 });
  const ring1 = new THREE.Mesh(ring1Geo, ring1Mat);
  ring1.rotation.x = Math.PI / 4;
  orbitGroup1.add(ring1);
  scene.add(orbitGroup1);

  const orbitGroup2 = new THREE.Group();
  const ring2Geo = new THREE.TorusGeometry(2.5, 0.018, 16, 100);
  const ring2Mat = new THREE.MeshStandardMaterial({ color: 0xc9a84c, emissive: 0xc9a84c, emissiveIntensity: 0.8, metalness: 0.9 });
  const ring2 = new THREE.Mesh(ring2Geo, ring2Mat);
  ring2.rotation.x = Math.PI / 2.5;
  ring2.rotation.y = Math.PI / 6;
  orbitGroup2.add(ring2);
  scene.add(orbitGroup2);

  const orbitGroup3 = new THREE.Group();
  const ring3Geo = new THREE.TorusGeometry(3.1, 0.012, 12, 80);
  const ring3Mat = new THREE.MeshStandardMaterial({ color: 0x8b0000, emissive: 0x8b0000, emissiveIntensity: 0.6 });
  const ring3 = new THREE.Mesh(ring3Geo, ring3Mat);
  ring3.rotation.x = Math.PI / 3;
  orbitGroup3.add(ring3);
  scene.add(orbitGroup3);

  // ── ORBITING DIAMONDS (8 fragmentos no anel mais próximo) ──
  const shards = [];
  for (let i = 0; i < 8; i++) {
    const sg = new THREE.OctahedronGeometry(0.1, 0);
    const sm = new THREE.MeshStandardMaterial({
      color: 0xf0d060, emissive: 0xc9a84c, emissiveIntensity: 1.5, metalness: 1
    });
    const s = new THREE.Mesh(sg, sm);
    shards.push({ mesh: s, baseAngle: (i / 8) * Math.PI * 2, radius: 2.2, speed: 0.3, axis: 'xz' });
    scene.add(s);
  }

  // Fragmentos no segundo anel (6, mais lentos)
  for (let i = 0; i < 6; i++) {
    const sg = new THREE.TetrahedronGeometry(0.08);
    const sm = new THREE.MeshStandardMaterial({
      color: 0xc41e3a, emissive: 0x8b0000, emissiveIntensity: 1.2, metalness: 0.9
    });
    const s = new THREE.Mesh(sg, sm);
    shards.push({ mesh: s, baseAngle: (i / 6) * Math.PI * 2, radius: 2.7, speed: -0.2, axis: 'tilt' });
    scene.add(s);
  }

  // Fragmentos no terceiro anel (4, ainda mais lentos)
  for (let i = 0; i < 4; i++) {
    const sg = new THREE.OctahedronGeometry(0.06);
    const sm = new THREE.MeshStandardMaterial({
      color: 0xb8c4d4, emissive: 0x4a5070, emissiveIntensity: 0.8
    });
    const s = new THREE.Mesh(sg, sm);
    shards.push({ mesh: s, baseAngle: (i / 4) * Math.PI * 2, radius: 3.3, speed: 0.12, axis: 'inverted' });
    scene.add(s);
  }

  // ── PARTICLES (sangue + dourado subindo) ──
  const partCount = 800;
  const partGeo = new THREE.BufferGeometry();
  const positions = new Float32Array(partCount * 3);
  const colors = new Float32Array(partCount * 3);
  const velocities = [];
  for (let i = 0; i < partCount; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 16;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 12;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 10;
    const r = Math.random();
    if (r > 0.85) { colors[i*3]=0.95;colors[i*3+1]=0.82;colors[i*3+2]=0.38; } // gold
    else if (r > 0.6) { colors[i*3]=0.77;colors[i*3+1]=0.12;colors[i*3+2]=0.23; } // bright red
    else { colors[i*3]=0.5;colors[i*3+1]=0;colors[i*3+2]=0; } // dark red
    velocities.push({
      x: (Math.random()-0.5)*0.003,
      y: Math.random()*0.005+0.001,
      z: (Math.random()-0.5)*0.003
    });
  }
  partGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  partGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const partMat = new THREE.PointsMaterial({ size: 0.045, vertexColors: true, transparent: true, opacity: 0.78 });
  const particles = new THREE.Points(partGeo, partMat);
  scene.add(particles);

  // ── BACKGROUND ENERGY WISPS ── (linhas vermelhas entrando e saindo)
  const wispCount = 12;
  const wisps = [];
  for (let i = 0; i < wispCount; i++) {
    const wg = new THREE.BufferGeometry();
    const wPos = new Float32Array(20 * 3);
    wg.setAttribute('position', new THREE.BufferAttribute(wPos, 3));
    const wm = new THREE.LineBasicMaterial({ color: 0xc41e3a, transparent: true, opacity: 0.3 });
    const w = new THREE.Line(wg, wm);
    scene.add(w);
    wisps.push({ line: w, geo: wg, phase: Math.random() * Math.PI * 2, speed: 0.5 + Math.random() * 0.5 });
  }

  let t = 0;
  function animate() {
    requestAnimationFrame(animate);
    t += 0.008;

    // Center pulsa (mas NÃO gira) — leve respiração
    const pulse = 1 + Math.sin(t * 1.5) * 0.04;
    centerGroup.scale.set(pulse, pulse, pulse);
    haloMat.opacity = 0.35 + Math.sin(t * 2) * 0.15;
    auraMat.opacity = 0.5 + Math.sin(t * 2.5) * 0.2;
    discMat.emissiveIntensity = 0.5 + Math.sin(t * 1.8) * 0.3;

    // Rings GIRAM ao redor do símbolo parado
    orbitGroup1.rotation.z += 0.005;
    orbitGroup1.rotation.x += 0.002;
    orbitGroup2.rotation.z -= 0.003;
    orbitGroup2.rotation.y += 0.003;
    orbitGroup3.rotation.x += 0.001;
    orbitGroup3.rotation.y -= 0.002;

    // Shards orbiting
    shards.forEach((s, i) => {
      const angle = s.baseAngle + t * s.speed;
      if (s.axis === 'xz') {
        s.mesh.position.set(Math.cos(angle) * s.radius, Math.sin(t * 0.8 + i) * 0.3, Math.sin(angle) * s.radius);
      } else if (s.axis === 'tilt') {
        s.mesh.position.set(Math.cos(angle) * s.radius, Math.cos(angle * 1.3) * 0.6, Math.sin(angle) * s.radius);
      } else {
        s.mesh.position.set(Math.sin(angle) * s.radius, Math.cos(angle) * s.radius * 0.7, Math.cos(angle * 0.8) * s.radius * 0.5);
      }
      s.mesh.rotation.x += 0.04;
      s.mesh.rotation.y += 0.06;
    });

    // Particles
    const pos = partGeo.attributes.position.array;
    for (let i = 0; i < partCount; i++) {
      pos[i*3] += velocities[i].x;
      pos[i*3+1] += velocities[i].y;
      pos[i*3+2] += velocities[i].z;
      if (pos[i*3+1] > 7) { pos[i*3+1] = -7; pos[i*3] = (Math.random()-0.5)*16; }
    }
    partGeo.attributes.position.needsUpdate = true;

    // Wisps
    wisps.forEach((w, idx) => {
      const wPos = w.geo.attributes.position.array;
      const ph = w.phase + t * w.speed;
      for (let i = 0; i < 20; i++) {
        const r = 4 + Math.sin(ph + i * 0.3) * 0.5;
        const a = ph + i * 0.15 + idx * 0.5;
        wPos[i*3] = Math.cos(a) * r;
        wPos[i*3+1] = Math.sin(ph * 0.7 + i * 0.4) * 3;
        wPos[i*3+2] = Math.sin(a) * r;
      }
      w.geo.attributes.position.needsUpdate = true;
      w.line.material.opacity = 0.15 + Math.sin(t * 2 + idx) * 0.15;
    });

    renderer.render(scene, camera);
  }

  function resize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }
  window.addEventListener('resize', resize);
  resize();
  animate();
}


// ═══════════════════════════════════════════════════════════════════════════
// DICE 3D SCENE
// ═══════════════════════════════════════════════════════════════════════════
let diceScene, diceCamera, diceRenderer, diceMesh, diceParticles = [], diceRolling = false;

function initDiceScene() {
  if (diceRenderer) return;
  const canvas = document.getElementById('dice-canvas');
  const wrap = document.getElementById('dice-canvas-wrap');
  if (!canvas || !wrap) return;
  diceRenderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  diceRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  diceRenderer.setClearColor(0x000000, 0);
  diceRenderer.setSize(wrap.clientWidth, wrap.clientHeight);

  diceScene = new THREE.Scene();
  diceCamera = new THREE.PerspectiveCamera(50, wrap.clientWidth / wrap.clientHeight, 0.1, 100);
  diceCamera.position.set(0, 0, 4);

  diceScene.add(new THREE.AmbientLight(0x330011, 0.8));
  const dl = new THREE.DirectionalLight(0xffffff, 1.5);
  dl.position.set(3, 5, 5);
  diceScene.add(dl);
  const dl2 = new THREE.DirectionalLight(0xc41e3a, 1.2);
  dl2.position.set(-3, -2, 2);
  diceScene.add(dl2);
  const dl3 = new THREE.DirectionalLight(0xc9a84c, 0.8);
  dl3.position.set(0, 3, -3);
  diceScene.add(dl3);

  buildDiceMesh(20);

  // Particle system for rolls
  const pGeo = new THREE.BufferGeometry();
  const pPos = new Float32Array(300 * 3);
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const pMat = new THREE.PointsMaterial({ size: 0.07, color: 0xc41e3a, transparent: true, opacity: 0 });
  const pts = new THREE.Points(pGeo, pMat);
  diceScene.add(pts);

  function animateDice() {
    requestAnimationFrame(animateDice);
    if (diceRolling) {
      diceMesh.rotation.x += 0.18;
      diceMesh.rotation.y += 0.22;
      diceMesh.rotation.z += 0.14;
    } else {
      diceMesh.rotation.y += 0.005;
      diceMesh.rotation.x += 0.002;
    }
    diceParticles.forEach((p, i) => {
      p.life -= 0.025;
      p.x += p.vx; p.y += p.vy; p.z += p.vz;
      p.vy -= 0.008;
      if (p.life <= 0) diceParticles.splice(i, 1);
    });
    if (diceParticles.length > 0) {
      const pos = pGeo.attributes.position.array;
      diceParticles.forEach((p, i) => {
        if (i < 100) { pos[i*3]=p.x; pos[i*3+1]=p.y; pos[i*3+2]=p.z; }
      });
      pGeo.attributes.position.needsUpdate = true;
      pMat.opacity = Math.min(diceParticles.length / 50, 0.9);
    } else { pMat.opacity = 0; }
    diceRenderer.render(diceScene, diceCamera);
  }
  animateDice();

  const resizeDice = () => {
    const w = wrap.clientWidth, h = wrap.clientHeight;
    diceCamera.aspect = w / h;
    diceCamera.updateProjectionMatrix();
    diceRenderer.setSize(w, h);
  };
  window.addEventListener('resize', resizeDice);
}

function buildDiceMesh(sides) {
  if (diceMesh) diceScene.remove(diceMesh);
  let geo;
  if (sides === 4) geo = new THREE.TetrahedronGeometry(1.1);
  else if (sides === 6) geo = new THREE.BoxGeometry(1.5, 1.5, 1.5);
  else if (sides === 8) geo = new THREE.OctahedronGeometry(1.2);
  else if (sides === 12) geo = new THREE.DodecahedronGeometry(1.1);
  else if (sides === 20 || sides === 10 || sides === 100) geo = new THREE.IcosahedronGeometry(1.2, 0);
  else geo = new THREE.SphereGeometry(1.1, 16, 16);

  const mat = new THREE.MeshStandardMaterial({
    color: 0x1a0505, emissive: 0x3a0000, emissiveIntensity: 0.3,
    metalness: 0.7, roughness: 0.3
  });
  diceMesh = new THREE.Mesh(geo, mat);
  diceScene.add(diceMesh);

  const edgeGeo = new THREE.EdgesGeometry(geo);
  const edgeMat = new THREE.LineBasicMaterial({ color: 0xc41e3a, transparent: true, opacity: 0.55 });
  const edges = new THREE.LineSegments(edgeGeo, edgeMat);
  diceMesh.add(edges);
}

function setDiceColor(type) {
  if (!diceMesh) return;
  const m = diceMesh.material;
  if (type === 'crit') {
    m.color.set(0x3a0000); m.emissive.set(0xff2222); m.emissiveIntensity = 2.5;
    diceMesh.children[0].material.color.set(0xff4444);
    diceMesh.children[0].material.opacity = 1;
    spawnDiceParticles(0xff4444, 0xffaa00, 100);
  } else if (type === 'high') {
    m.color.set(0x1a1000); m.emissive.set(0xc9a84c); m.emissiveIntensity = 1.2;
    diceMesh.children[0].material.color.set(0xf0d060);
    spawnDiceParticles(0xc9a84c, 0xf0d060, 70);
  } else if (type === 'fumble') {
    m.color.set(0x0a002a); m.emissive.set(0xb020e0); m.emissiveIntensity = 1.0;
    diceMesh.children[0].material.color.set(0xb020e0);
    spawnDiceParticles(0xb020e0, 0x5a0060, 60);
  } else {
    m.color.set(0x1a0505); m.emissive.set(0x3a0000); m.emissiveIntensity = 0.3;
    diceMesh.children[0].material.color.set(0xc41e3a);
    diceMesh.children[0].material.opacity = 0.55;
  }
}

function spawnDiceParticles(c1, c2, qty=80) {
  for (let i = 0; i < qty; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 0.03 + Math.random() * 0.08;
    diceParticles.push({
      x: 0, y: 0, z: 0,
      vx: Math.cos(angle) * speed * Math.random(),
      vy: 0.05 + Math.random() * 0.12,
      vz: Math.sin(angle) * speed * Math.random(),
      life: 0.6 + Math.random() * 0.8
    });
  }
}
