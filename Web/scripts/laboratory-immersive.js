// Escena 3D de camara oscura para El Laboratorio de [SIC].
// 100% Three.js vendoreado local + escultura PBR Meshy (gesture-trace.glb),
// particulas de ceniza/bermellon, anillo orbital diegetico y reaccion a
// eventos del laboratorio (sic:lab-section, sic:lab-pulse, sic:lab-audio).

import {
  Box3,
  BufferAttribute,
  BufferGeometry,
  DirectionalLight,
  DoubleSide,
  FogExp2,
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
const titleNode = document.getElementById("lab-telemetry-title");
const copyNode = document.getElementById("lab-telemetry-copy");
const statusNode = document.getElementById("lab-3d-status");
const pulseBtn = document.getElementById("lab-3d-pulse");

const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const SECTION_PRESETS = {
  materia: {
    title: "01 / COLISIONADOR DE MATERIA",
    copy: "Monolito en suspension · friccion y gravedad",
    camZ: 6.4,
    anchorX: 1.55,
    rimColor: 0xbb0603,
    rimIntensity: 24,
    keyColor: 0xf3f1eb,
    rotSpeed: 0.24,
  },
  radio: {
    title: "02 / RADIO DE ONDA CORTA",
    copy: "Portadora analogica · interferencia y sintonia",
    camZ: 5.7,
    anchorX: -1.45,
    rimColor: 0xe3120c,
    rimIntensity: 32,
    keyColor: 0xffd8ce,
    rotSpeed: 0.42,
  },
  prensa: {
    title: "03 / PRENSA DE CONFLICTO",
    copy: "Archivo semantico · tinta roja y papel tiza",
    camZ: 6.1,
    anchorX: 1.4,
    rimColor: 0xbb0603,
    rimIntensity: 22,
    keyColor: 0xf6efe4,
    rotSpeed: 0.2,
  },
  espejo: {
    title: "04 / CUARTO OSCURO",
    copy: "Revelado litografico · luz rasante bermellon",
    camZ: 5.4,
    anchorX: -1.3,
    rimColor: 0xff1e16,
    rimIntensity: 36,
    keyColor: 0xdbeafe,
    rotSpeed: 0.34,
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
  renderer.setClearColor(0x0a0908, 0);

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
  scene.fog = new FogExp2(0x0a0908, 0.085);

  const camera = new PerspectiveCamera(38, 1, 0.1, 40);
  camera.position.set(0, 0.12, 6.4);

  scene.add(new HemisphereLight(0xf3f1eb, 0x0a0908, 0.65));
  const keyLight = new DirectionalLight(0xf3f1eb, 2.2);
  keyLight.position.set(3.4, 4.4, 4.8);
  scene.add(keyLight);

  const rimLight = new PointLight(0xbb0603, 24, 16, 1.7);
  rimLight.position.set(-2.4, 1.5, 2.9);
  scene.add(rimLight);

  const fillLight = new PointLight(0xf3f1eb, 10, 14, 1.8);
  fillLight.position.set(2.8, -1.6, 2.2);
  scene.add(fillLight);

  const anchor = new Group();
  anchor.position.set(1.55, 0.06, 0);
  scene.add(anchor);

  const sculptureGroup = new Group();
  anchor.add(sculptureGroup);

  // Nucleo mineral procedural inmediato mientras carga el GLB de Meshy
  const fallbackGeo = new IcosahedronGeometry(1.05, 2);
  const fallbackMat = new MeshStandardMaterial({
    color: 0x181513,
    roughness: 0.48,
    metalness: 0.22,
    flatShading: true,
  });
  const fallbackMesh = new Mesh(fallbackGeo, fallbackMat);
  sculptureGroup.add(fallbackMesh);

  // Anillo diegetico orbital fino
  const ringGeo = new RingGeometry(1.62, 1.66, 64);
  const ringMat = new MeshBasicMaterial({
    color: 0xbb0603,
    transparent: true,
    opacity: 0.2,
    side: DoubleSide,
    depthWrite: false,
  });
  const haloRing = new Mesh(ringGeo, ringMat);
  haloRing.position.z = -0.35;
  anchor.add(haloRing);

  // Particulas de ceniza y pigmento rojo suspendidas en el cuarto oscuro
  const dustCount = isSoftwareGpu ? 140 : window.innerWidth < 768 ? 160 : 320;
  const dustPos = new Float32Array(dustCount * 3);
  const dustCol = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const rad = 1.4 + Math.random() * 4.4;
    dustPos[i * 3] = Math.cos(a) * rad;
    dustPos[i * 3 + 1] = (Math.random() - 0.5) * 5.2;
    dustPos[i * 3 + 2] = (Math.random() - 0.5) * 5.0;
    const isRed = Math.random() < 0.34;
    dustCol[i * 3] = isRed ? 0.78 : 0.95;
    dustCol[i * 3 + 1] = isRed ? 0.04 : 0.94;
    dustCol[i * 3 + 2] = isRed ? 0.03 : 0.92;
  }
  const dustGeo = new BufferGeometry();
  dustGeo.setAttribute("position", new BufferAttribute(dustPos, 3));
  dustGeo.setAttribute("color", new BufferAttribute(dustCol, 3));
  const dustMat = new PointsMaterial({
    size: 0.04,
    vertexColors: true,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  });
  const dust = new Points(dustGeo, dustMat);
  scene.add(dust);

  // Carga de la escultura real PBR de Meshy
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
            if (typeof m.metalness === "number") m.metalness = Math.min(m.metalness, 0.22);
            if (typeof m.roughness === "number") m.roughness = MathUtils.clamp(m.roughness, 0.3, 0.78);
            m.needsUpdate = true;
          });
        }
      });
      const box = new Box3().setFromObject(root);
      const size = new Vector3();
      const center = new Vector3();
      box.getSize(size);
      box.getCenter(center);
      const scale = 2.65 / Math.max(size.x, size.y, size.z, 0.001);
      root.scale.multiplyScalar(scale);
      root.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
      fallbackMesh.visible = false;
      sculptureGroup.add(root);
      if (statusNode) {
        statusNode.textContent = "Escultura 3D cargada · reacciona a cada instrumento";
      }
    },
    undefined,
    () => {}
  );

  let activeSection = document.body?.dataset?.labSection || "materia";
  let targetPreset = SECTION_PRESETS[activeSection] || SECTION_PRESETS.materia;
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
    activeSection = id;
    targetPreset = preset;
    rimLight.color.setHex(preset.rimColor);
    keyLight.color.setHex(preset.keyColor);
    if (titleNode) titleNode.textContent = preset.title;
    if (copyNode) copyNode.textContent = preset.copy;
  };

  const triggerPulse = (power = 1.0, label = "") => {
    pulseEnergy = Math.max(pulseEnergy, MathUtils.clamp(power, 0.35, 1.4));
    yawVel += 2.2 * power;
    if (statusNode && label) {
      statusNode.textContent = label;
    }
  };

  const resize = () => {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const pr = isSoftwareGpu ? 0.75 : Math.min(window.devicePixelRatio || 1, w < 720 ? 1.2 : 1.5);
    renderer.setPixelRatio(pr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };

  const render = (now) => {
    raf = 0;
    if (document.hidden) return;

    const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
    lastT = now;

    pulseEnergy = Math.max(0, pulseEnergy - dt * 1.9);
    yawVel *= Math.exp(-dt * 4.2);

    const desktopShift = window.innerWidth > 980 ? targetPreset.anchorX : 0;
    anchor.position.x += (desktopShift - anchor.position.x) * Math.min(1, dt * 3.8);
    anchor.position.y = Math.sin(now * 0.0011) * 0.1 + pointerY * -0.18;

    camera.position.z += (targetPreset.camZ - camera.position.z) * Math.min(1, dt * 3.5);
    camera.position.x += (pointerX * 0.42 - camera.position.x) * Math.min(1, dt * 4);
    camera.lookAt(anchor.position.x * 0.35, 0, 0);

    sculptureGroup.rotation.y += (targetPreset.rotSpeed + yawVel + audioLevel * 0.5) * dt;
    sculptureGroup.rotation.x += (pointerY * 0.28 - sculptureGroup.rotation.x) * Math.min(1, dt * 4.5);

    const sc = 1 + audioBass * 0.14 + pulseEnergy * 0.11;
    sculptureGroup.scale.setScalar(sc);

    rimLight.intensity = targetPreset.rimIntensity + audioBass * 28 + pulseEnergy * 24;
    ringMat.opacity = 0.16 + audioLevel * 0.24 + pulseEnergy * 0.38;
    haloRing.rotation.z += dt * (0.25 + audioLevel * 0.65 + pulseEnergy * 1.4);
    haloRing.scale.setScalar(1 + pulseEnergy * 0.14 + audioBass * 0.08);

    dust.rotation.y += dt * (0.045 + audioLevel * 0.14);
    dust.rotation.x = pointerY * 0.08;

    renderer.render(scene, camera);

    if (isSoftwareGpu) {
      if (!softTimer) {
        softTimer = window.setTimeout(() => {
          softTimer = 0;
          if (!document.hidden && !raf) raf = requestAnimationFrame(render);
        }, 120);
      }
    } else {
      raf = requestAnimationFrame(render);
    }
  };

  window.addEventListener("pointermove", (e) => {
    pointerX = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
    pointerY = (e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1;
  }, { passive: true });

  window.addEventListener("sic:lab-section", (e) => {
    if (e.detail?.id) applySection(e.detail.id);
  });

  window.addEventListener("sic:lab-pulse", (e) => {
    triggerPulse(e.detail?.power ?? 0.9, e.detail?.label || "");
  });

  window.addEventListener("sic:lab-audio", (e) => {
    audioLevel = e.detail?.playing ? e.detail.level || 0 : 0;
    audioBass = e.detail?.playing ? e.detail.low || 0 : 0;
  });

  pulseBtn?.addEventListener("click", () => {
    triggerPulse(1.25, "Pulso enviado a la escultura 3D · retroceso activo");
  });

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && !raf) {
      lastT = performance.now();
      raf = requestAnimationFrame(render);
    }
  });

  window.addEventListener("resize", resize, { passive: true });
  applySection(activeSection);
  resize();
  raf = requestAnimationFrame(render);
}
