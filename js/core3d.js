/* 3D: n8n glass core orchestrating Odoo, IA, Equipo, Correo, Excel */
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const canvas = document.getElementById("core3d");
const labelsBox = document.querySelector(".sys-labels");
const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const TEST = new URLSearchParams(location.search).has("shot");
const nextFrame = TEST ? (fn => setTimeout(fn, 40)) : (fn => requestAnimationFrame(fn));

if (canvas) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  } catch (e) { renderer = null; }

  if (renderer) start(renderer);
}

function start(renderer) {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  camera.position.set(0, 0.4, 12);

  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(4, 6, 5); scene.add(key);
  const rim = new THREE.DirectionalLight(0x7c9cff, 1.6); rim.position.set(-5, -2, -4); scene.add(rim);
  scene.add(new THREE.AmbientLight(0xffffff, 0.35));

  const world = new THREE.Group(); scene.add(world);

  /* ---- core ---- */
  const core = new THREE.Group(); world.add(core);
  // pearly faceted crystal: back faces tinted, front faces iridescent, heart glows through
  const crystalGeo = new THREE.IcosahedronGeometry(1.3, 0);
  const back = new THREE.Mesh(crystalGeo, new THREE.MeshPhysicalMaterial({ color: new THREE.Color("#4d6bff"), roughness: 0.25, metalness: 0.0, transparent: true, opacity: 0.4, side: THREE.BackSide, flatShading: true, depthWrite: false }));
  const glass = new THREE.Mesh(crystalGeo, new THREE.MeshPhysicalMaterial({ color: new THREE.Color("#eef0ff"), roughness: 0.06, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.04, iridescence: 1, iridescenceIOR: 1.35, iridescenceThicknessRange: [180, 620], transparent: true, opacity: 0.5, flatShading: true, depthWrite: false, envMapIntensity: 1.4 }));
  glass.add(back);
  glass.add(new THREE.LineSegments(new THREE.EdgesGeometry(crystalGeo), new THREE.LineBasicMaterial({ color: 0x9db2ff, transparent: true, opacity: 0.75 })));
  core.add(glass);
  const halo = new THREE.Mesh(new THREE.SphereGeometry(0.62, 32, 32), new THREE.MeshBasicMaterial({ color: 0x35d4c0, transparent: true, opacity: 0.3, depthWrite: false }));
  core.add(halo);
  const heartMat = new THREE.MeshStandardMaterial({ color: 0x35d4c0, emissive: 0x35d4c0, emissiveIntensity: 2.2, roughness: 0.3 });
  const heart = new THREE.Mesh(new THREE.SphereGeometry(0.4, 48, 48), heartMat);
  core.add(heart);
  const wire = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(1.62, 1)), new THREE.LineBasicMaterial({ color: 0xb9c8ff, transparent: true, opacity: 0.14 }));
  core.add(wire);

  // orbit rings
  const rings = [];
  [[2.35, 1.2, 0.3], [2.9, -0.5, 0.9], [3.5, 0.25, -0.6]].forEach(([r, rx, rz], i) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.006, 8, 220), new THREE.MeshBasicMaterial({ color: 0xb9c8ff, transparent: true, opacity: 0.2 - i * 0.04 }));
    m.rotation.set(Math.PI / 2 + rx, 0, rz); world.add(m); rings.push(m);
  });

  /* ---- satellites ---- */
  const NODES = [
    { key: "correo", label: "Correo", color: "#9D7BFF", pos: [-2.6, 1.4, 0.4] },
    { key: "excel", label: "Excel", color: "#3DDC97", pos: [-2.5, -1.5, 0.7] },
    { key: "ia", label: "IA", color: "#FFB357", pos: [2.6, 1.5, -0.2] },
    { key: "odoo", label: "Odoo", color: "#4D7CFF", pos: [2.5, -1.3, 0.6] },
    { key: "equipo", label: "Equipo", color: "#FF7EB3", pos: [0.3, -2.6, 0.2] }
  ];
  const nodeGeo = new RoundedBoxGeometry(0.62, 0.62, 0.62, 5, 0.16);
  NODES.forEach(n => {
    const mat = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(n.color), roughness: 0.22, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.12, emissive: new THREE.Color(n.color), emissiveIntensity: 0.0 });
    const mesh = new THREE.Mesh(nodeGeo, mat);
    mesh.position.set(...n.pos);
    mesh.rotation.set(Math.random() * 2, Math.random() * 2, 0);
    world.add(mesh);
    n.mesh = mesh; n.base = new THREE.Vector3(...n.pos); n.scale = 1;
    const el = document.createElement("span");
    el.className = "sys-label"; el.innerHTML = `<i style="background:${n.color}"></i>${n.label}`;
    labelsBox.appendChild(el); n.el = el;
  });
  const coreLabel = document.createElement("span");
  coreLabel.className = "sys-label on"; coreLabel.innerHTML = `<i style="background:#35D4C0"></i>n8n`;
  labelsBox.appendChild(coreLabel);

  const N = k => NODES.find(n => n.key === k);
  const CORE = { base: new THREE.Vector3(0, 0, 0) };

  /* ---- links + flowing particles ---- */
  const LINKS = [
    { a: N("correo"), b: CORE }, { a: N("excel"), b: CORE },
    { a: CORE, b: N("ia") }, { a: N("ia"), b: CORE },
    { a: CORE, b: N("odoo") }, { a: N("odoo"), b: N("equipo") }
  ];
  const STEP_LINKS = [[0, 1], [0, 1], [2, 3], [4], [5]];
  const STEP_NODES = [["correo", "excel"], [], ["ia"], ["odoo"], ["equipo", "odoo"]];

  const PER = 14;
  const pGeo = new THREE.SphereGeometry(0.045, 12, 12);
  LINKS.forEach((L, i) => {
    const A = L.a.base, B = L.b.base;
    const mid = A.clone().lerp(B, 0.5); mid.z += (i % 2 ? 0.9 : -0.9); mid.y += (i % 2 ? 0.35 : -0.35);
    L.curve = new THREE.QuadraticBezierCurve3(A.clone(), mid, B.clone());
    const pts = L.curve.getPoints(60);
    L.line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xb9c8ff, transparent: true, opacity: 0.12 }));
    world.add(L.line);
    const color = new THREE.Color(L.a === CORE ? "#35D4C0" : (L.a.mesh ? L.a.mesh.material.color : "#35D4C0"));
    L.pMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.0 });
    L.inst = new THREE.InstancedMesh(pGeo, L.pMat, PER);
    L.offsets = Array.from({ length: PER }, (_, k) => k / PER);
    L.speed = 0.06; L.target = 0; L.level = 0;
    world.add(L.inst);
  });

  /* ---- soft floor shadow ---- */
  const sc = document.createElement("canvas"); sc.width = sc.height = 256;
  const g = sc.getContext("2d"); const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grd.addColorStop(0, "rgba(77,124,255,.2)"); grd.addColorStop(1, "rgba(77,124,255,0)");
  g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false, toneMapped: false }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -4.2; scene.add(floor);

  /* ---- state ---- */
  let step = window.__coreStep || 0, active = false;
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  const camGoal = new THREE.Vector3(0, 0.4, 12), lookGoal = new THREE.Vector3(), look = new THREE.Vector3();
  const SHOTS = [
    { cam: [-1.0, 0.7, 11.4], look: [-0.5, 0.1, 0] },
    { cam: [0, 0.4, 10.2], look: [0, 0, 0] },
    { cam: [1.0, 0.8, 11.2], look: [0.5, 0.3, 0] },
    { cam: [0.9, -0.4, 11.4], look: [0.4, -0.4, 0] },
    { cam: [0.2, -1.0, 12], look: [0.5, -0.9, 0] }
  ];
  function applyStep(i) {
    step = i;
    LINKS.forEach((L, k) => L.target = STEP_LINKS[i].includes(k) ? 1 : 0.12);
    NODES.forEach(n => { const on = STEP_NODES[i].includes(n.key); n.scale = on ? 1.28 : 1; n.el.classList.toggle("on", on); });
    camGoal.set(...SHOTS[i].cam); lookGoal.set(...SHOTS[i].look);

  }
  applyStep(step);

  const setActive = v => { if (v === active) return; active = v; if (v) { clock.getDelta(); loop(); } };
  window.Core3D = { setStep: i => applyStep(i), setActive };
  // render only while the stage is on screen
  new IntersectionObserver(es => es.forEach(e => setActive(e.isIntersecting)), { rootMargin: "100px 0px" }).observe(canvas);

  window.addEventListener("mousemove", e => { mouse.tx = (e.clientX / window.innerWidth) * 2 - 1; mouse.ty = (e.clientY / window.innerHeight) * 2 - 1; }, { passive: true });

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // keep everything in frame on narrow screens
    camera.fov = w / h < 1 ? 46 : 34;
    camera.updateProjectionMatrix();
  }
  window.addEventListener("resize", resize); resize();

  /* ---- loop ---- */
  const clock = new THREE.Clock();
  const m4 = new THREE.Matrix4(), v3 = new THREE.Vector3(), proj = new THREE.Vector3();
  let raf = 0;
  function loop() {
    cancelAnimationFrame(raf); clearTimeout(raf);
    raf = nextFrame(frame);
  }
  function frame() {
    if (!active) return;
    const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;

    mouse.x += (mouse.tx - mouse.x) * 0.05; mouse.y += (mouse.ty - mouse.y) * 0.05;
    world.rotation.y = Math.sin(t * 0.18) * 0.18 + mouse.x * 0.22;
    world.rotation.x = mouse.y * 0.1;

    glass.rotation.y += dt * 0.25; glass.rotation.x += dt * 0.12;
    wire.rotation.y -= dt * 0.12; wire.rotation.z += dt * 0.05;
    const pulse = step === 1 ? 1 + Math.sin(t * 6) * 0.12 : 1 + Math.sin(t * 2) * 0.05;
    heart.scale.setScalar(pulse);
    halo.scale.setScalar(pulse * (1 + Math.sin(t * 1.3) * 0.08));
    heartMat.emissiveIntensity = step === 1 ? 3.2 : 2.2;
    rings.forEach((r, i) => r.rotation.z += dt * (0.05 + i * 0.03) * (i % 2 ? -1 : 1));

    NODES.forEach((n, i) => {
      n.mesh.rotation.x += dt * 0.3; n.mesh.rotation.y += dt * 0.4;
      n.mesh.position.y = n.base.y + Math.sin(t * 0.9 + i) * 0.08;
      const s = n.mesh.scale.x + (n.scale - n.mesh.scale.x) * 0.08; n.mesh.scale.setScalar(s);
      n.mesh.material.emissiveIntensity += ((n.scale > 1 ? 0.35 : 0) - n.mesh.material.emissiveIntensity) * 0.08;
    });

    LINKS.forEach(L => {
      L.level += (L.target - L.level) * 0.06;
      L.pMat.opacity = 0.15 + L.level * 0.85;
      L.line.material.opacity = 0.06 + L.level * 0.22;
      const sp = (0.05 + L.level * 0.28) * (reduce ? 0.55 : 1);
      for (let k = 0; k < PER; k++) {
        L.offsets[k] = (L.offsets[k] + dt * sp) % 1;
        L.curve.getPoint(L.offsets[k], v3);
        const sz = (0.6 + L.level * 0.9) * (0.6 + 0.4 * Math.sin(L.offsets[k] * Math.PI));
        m4.makeScale(sz, sz, sz).setPosition(v3);
        L.inst.setMatrixAt(k, m4);
      }
      L.inst.instanceMatrix.needsUpdate = true;
    });

    // cinematic dolly toward the active shot
    camera.position.lerp(camGoal, 0.035);
    look.lerp(lookGoal, 0.035);
    camera.lookAt(look);

    renderer.render(scene, camera);

    // labels
    const w = canvas.clientWidth, h = canvas.clientHeight, ox = canvas.offsetLeft, oy = canvas.offsetTop;
    NODES.forEach(n => {
      n.mesh.getWorldPosition(proj); proj.project(camera);
      n.el.style.transform = `translate(${ox + (proj.x * 0.5 + 0.5) * w}px, ${oy + (-proj.y * 0.5 + 0.5) * h}px) translate(-50%, -170%)`;
    });
    heart.getWorldPosition(proj); proj.project(camera);
    coreLabel.style.transform = `translate(${ox + (proj.x * 0.5 + 0.5) * w}px, ${oy + (-proj.y * 0.5 + 0.5) * h}px) translate(-50%, -50%)`;

    raf = nextFrame(frame);
  }
}
