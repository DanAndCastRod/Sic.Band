// Escena 3D ambiental para El Laboratorio de [SIC].
// 100% Three.js vendoreado local + escultura PBR Meshy (gesture-trace.glb),
// adaptando su contraste y posicion lateral entre capitulos SILENCE (papel mineral frio)
// y SIGNAL (camara oscura) sin interferir con la lectura editorial.

import {
  Box3,
  BufferAttribute,
  BufferGeometry,
  DirectionalLight,
  DoubleSide,
  Group,
  HemisphereLight,
  IcosahedronGeometry,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PointLight,
  Points,
  PointsMaterial,
  RingGeometry,
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from "./vendor/three.module.min.js";
import { GLTFLoader } from "./vendor/GLTFLoader.js";

const canvas = document.getElementById("lab-3d-canvas");
const statusNode = document.getElementById("lab-3d-status");
const pulseBtn = document.getElementById("lab-3d-pulse");
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const SECTION_PRESETS = {
  materia: {
    tone: "paper",
    camZ: 6.2,
    anchorX: 1.85,
    rimColor: 0xd21f2b,
    rimIntensity: 20,
    keyColor: 0xffffff,
    rotSpeed: 0.2,
  },
  radio: {
    tone: "dark",
    camZ: 5.7,
    anchorX: -1.7,
    rimColor: 0xd21f2b,
    rimIntensity: 30,
    keyColor: 0xf1f3f6,
    rotSpeed: 0.38,
  },
  prensa: {
    tone: "paper",
    camZ: 6.3,
    anchorX: 1.8,
    rimColor: 0xbb0603,
    rimIntensity: 18,
    keyColor: 0xffffff,
    rotSpeed: 0.18,
  },
  espejo: {
    tone: "dark",
    camZ: 5.6,
    anchorX: -1.6,
    rimColor: 0xd21f2b,
    rimIntensity: 32,
    keyColor: 0xf1f3f6,
    rotSpeed: 0.3,
  },
};

if (canvas && !reduced) {
  initLab3D(canvas);
}

function initLab3D(canvasEl) {
  let renderer = null;
  try {
    renderer = new WebGLRenderer({
      canvas: canvasEl,
      alpha: true,
      antialias: window.innerWidth > 900,
      powerPreference: "high-performance",
    });
  } catch {
    canvasEl.style.display = "none";
    return;
  }

  renderer.outputColorSpace = SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);

  let isSoftwareGpu = false;
  try {
    const gl = renderer.getContext();
    const dbg = gl.getExtension("WEBGL_debug_renderer_info");
    const rName = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || "") : "";
    isSoftwareGpu = /swiftshader|llvmpipe|software/i.test(rName);
  } catch {
    isSoftwareGpu = false;
  }

  const scene = new Scene();
  const camera = new PerspectiveCamera(36, 1, 0.1, 40);
  camera.position.set(0, 0.1, 6.2);

  scene.add(new HemisphereLight(0xf1f3f6, 0x090909, 0.85));
  const keyLight = new DirectionalLight(0xffffff, 2.3);
  keyLight.position.set(3.4, 4.2, 4.8);
  scene.add(keyLight);

  const rimLight = new PointLight(0xd21f2b, 22, 16, 1.7);
  rimLight.position.set(-2.4, 1.5, 2.9);
  scene.add(rimLight);

  const anchor = new Group();
  anchor.position.set(1.85, 0.06, 0);
  scene.add(anchor);

  const sculptureGroup = new Group();
  anchor.add(sculptureGroup);

  const fallbackGeo = new IcosahedronGeometry(1.02, 2);
  const fallbackMat = new MeshStandardMaterial({
    color: 0x161413,
    roughness: 0.52,
    metalness: 0.18,
    flatShading: true,
  });
  const fallbackMesh = new Mesh(fallbackGeo, fallbackMat);
  sculptureGroup.add(fallbackMesh);

  const ringGeo = new RingGeometry(1.58, 1.605, 64);
  const ringMat = new MeshBasicMaterial({
    color: 0xd21f2b,
    transparent: true,
    opacity: 0.24,
    side: DoubleSide,
    depthWrite: false,
  });
  const haloRing = new Mesh(ringGeo, ringMat);
  haloRing.position.z = -0.32;
  anchor.add(haloRing);

  const dustCount = isSoftwareGpu ? 90 : window.innerWidth < 768 ? 110 : 220;
  const dustPos = new Float32Array(dustCount * 3);
  const dustCol = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const rad = 1.4 + Math.random() * 4.2;
    dustPos[i * 3] = Math.cos(a) * rad;
    dustPos[i * 3 + 1] = (Math.random() - 0.5) * 4.8;
    dustPos[i * 3 + 2] = (Math.random() - 0.5) * 4.2;
    const isRed = Math.random() < 0.42;
    dustCol[i * 3] = isRed ? 0.82 : 0.18;
    dustCol[i * 3 + 1] = isRed ? 0.12 : 0.17;
    dustCol[i * 3 + 2] = isRed ? 0.16 : 0.16;
  }
  const dustGeo = new BufferGeometry();
  dustGeo.setAttribute("position", new BufferAttribute(dustPos, 3));
  dustGeo.setAttribute("color", new BufferAttribute(dustCol, 3));
  const dustMat = new PointsMaterial({
    size: 0.036,
    vertexColors: true,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  const dust = new Points(dustGeo, dustMat);
  scene.add(dust);

  const loader = new GLTFLoader();
  loader.load(
    "./assets/gesture/gesture-trace.glb",
    (gltf) => {
      const root = gltf.scene;
      root.traverse((child) => {
        if (child.isMesh) {
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          mats.forEach((m) => {
            if (!m) return;
            if (typeof m.metalness === "number") m.metalness = Math.min(m.metalness, 0.2);
            if (typeof m.roughness === "number") m.roughness = MathUtils.clamp(m.roughness, 0.36, 0.82);
            m.needsUpdate = true;
          });
        }
      });
      const box = new Box3().setFromObject(root);
      const size = new Vector3();
      const center = new Vector3();
      box.getSize(size);
      box.getCenter(center);
      const scale = 2.45 / Math.max(size.x, size.y, size.z, 0.001);
      root.scale.multiplyScalar(scale);
      root.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
      fallbackMesh.visible = false;
      sculptureGroup.add(root);
      if (statusNode) {
        statusNode.textContent = "Escultura 3D en línea · sincronizada con las 4 estaciones";
      }
      wake();
    },
    undefined,
    () => {}
  );

  let targetPreset = SECTION_PRESETS.materia;
  let pointerX = 0;
  let pointerY = 0;
  let pulseEnergy = 0;
  let audioLevel = 0;
  let audioBass = 0;
  let yawVel = 0;
  let raf = 0;
  let softTimer = 0;
  let lastT = performance.now();

  const applySection = (id) => {
    const preset = SECTION_PRESETS[id] || SECTION_PRESETS.materia;
    targetPreset = preset;
    rimLight.color.setHex(preset.rimColor);
    keyLight.color.setHex(preset.keyColor);
    canvasEl.style.opacity = preset.tone === "paper" ? "0.22" : "0.42";
    wake();
  };

  const triggerPulse = (power = 1.0, label = "") => {
    pulseEnergy = Math.max(pulseEnergy, MathUtils.clamp(power, 0.35, 1.4));
    yawVel += 1.35 * power;
    if (statusNode && label) {
      statusNode.textContent = label;
    }
    wake();
  };

  const resize = () => {
    const w = Math.max(320, window.innerWidth);
    const h = Math.max(320, window.innerHeight);
    const dpr = isSoftwareGpu ? 0.78 : Math.min(window.devicePixelRatio || 1, 1.5);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    wake();
  };

  function render(now) {
    raf = 0;
    if (document.hidden) return;
    const t0 = performance.now();
    const dt = Math.min(0.05, Math.max(0.004, (now - lastT) / 1000));
    lastT = now;

    const targetX = window.innerWidth < 960 ? 0 : targetPreset.anchorX;
    anchor.position.x += (targetX + pointerX * 0.24 - anchor.position.x) * Math.min(1, dt * 4.2);
    anchor.position.y += (0.06 + pointerY * 0.16 - anchor.position.y) * Math.min(1, dt * 4.2);
    camera.position.z += (targetPreset.camZ - camera.position.z) * Math.min(1, dt * 4.0);

    pulseEnergy = Math.max(0, pulseEnergy - dt * 1.65);
    yawVel *= Math.exp(-dt * 3.8);

    sculptureGroup.rotation.y += dt * (targetPreset.rotSpeed + yawVel + audioLevel * 0.55);
    sculptureGroup.rotation.x += (pointerY * 0.25 - sculptureGroup.rotation.x) * Math.min(1, dt * 5);

    const s = 1 + pulseEnergy * 0.12 + audioBass * 0.14;
    sculptureGroup.scale.setScalar(s);

    haloRing.rotation.z += dt * (0.2 + pulseEnergy * 1.4 + audioLevel * 0.7);
    ringMat.opacity = 0.14 + pulseEnergy * 0.34 + audioBass * 0.22;
    rimLight.intensity = targetPreset.rimIntensity + pulseEnergy * 24 + audioBass * 20;

    dust.rotation.y += dt * (0.06 + audioLevel * 0.25);

    renderer.render(scene, camera);
    const renderMs = performance.now() - t0;
    if (renderMs > 26) isSoftwareGpu = true;

    const delay = isSoftwareGpu ? (pulseEnergy > 0.05 || audioLevel > 0.05 ? 90 : 180) : 0;
    if (delay > 0) {
      if (!softTimer) {
        softTimer = window.setTimeout(() => {
          softTimer = 0;
          if (!document.hidden && !raf) raf = requestAnimationFrame(render);
        }, delay);
      }
    } else {
      raf = requestAnimationFrame(render);
    }
  }

  function wake() {
    if (!raf && !softTimer && !document.hidden) {
      lastT = performance.now();
      raf = requestAnimationFrame(render);
    }
  }

  window.addEventListener(
    "pointermove",
    (e) => {
      pointerX = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      pointerY = -((e.clientY / Math.max(1, window.innerHeight)) * 2 - 1);
    },
    { passive: true }
  );

  window.addEventListener("resize", resize, { passive: true });
  window.addEventListener("sic:lab-section", (e) => {
    if (e.detail?.id) applySection(e.detail.id);
  });
  window.addEventListener("sic:lab-pulse", (e) => {
    triggerPulse(e.detail?.power ?? 1.0, e.detail?.label ?? "");
  });
  window.addEventListener("sic:lab-audio", (e) => {
    audioLevel = MathUtils.clamp(e.detail?.level || 0, 0, 1);
    audioBass = MathUtils.clamp(e.detail?.low || 0, 0, 1);
  });

  pulseBtn?.addEventListener("click", () => {
    triggerPulse(1.15, "Impulso físico aplicado a la escultura en suspensión");
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      if (softTimer) clearTimeout(softTimer);
      softTimer = 0;
    } else {
      wake();
    }
  });

  applySection("materia");
  resize();
  wake();
}
