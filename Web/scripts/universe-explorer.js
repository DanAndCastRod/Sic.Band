// Estacion 3D · Plataforma 03 de [SIC] (Sentence In Conflict).
// Arquitectura 3D brutalista 100% local (cero dependencia CDN y cero fallo CORS):
// - Anden de concreto y acero con vias ferroviarias y luminarias industriales
// - Tren 3D real (./assets/sic_rodin_train.glb) con focos, vibracion y vapor
// - Fortaleza de Cristal central audio-reactiva en 3 bandas
// - Monolito escultorico Meshy (./assets/gesture/gesture-signal.glb) con impacto fisico
// - Galeria retroiluminada de discos y fotografia real en vivo de [SIC]
// - Banco de cassettes sonoro con reproduccion real desde media.releven.cc
// - Modos Orbita Libre, Recorrer Anden (WASD + joystick movil) y Tour Cinematico
// - 3 atmosferas: Noche de Anden, Tormenta Roja (relampagos) y Alba Mineral

import {
  ACESFilmicToneMapping,
  AmbientLight,
  Box3,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  ClampToEdgeWrapping,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  FogExp2,
  Group,
  HemisphereLight,
  IcosahedronGeometry,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  Points,
  PointsMaterial,
  Raycaster,
  RepeatWrapping,
  RingGeometry,
  Scene,
  SRGBColorSpace,
  TextureLoader,
  TorusGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "./vendor/three.module.min.js";
import { GLTFLoader } from "./vendor/GLTFLoader.js";
import { TRACK_ENVELOPES } from "./audio-envelopes.js";
import { createThreeBandAnalyzer, createSicSfx } from "./audio-reactive.js";

const TRACKS = {
  mssWhite: {
    title: "Mss White",
    url: "https://media.releven.cc/bands/sic/audio/2026/10/d59f1567730375188b8f497875b6c5b6.wav",
  },
  desdeSol: {
    title: "Desde que el sol brilla",
    url: "https://media.releven.cc/bands/sic/audio/2026/10/69e1f89d1eb2dbc236866450723243a3.wav",
  },
  animal: {
    title: "Animal",
    url: "https://media.releven.cc/bands/sic/audio/2026/10/3e4bcbf49346fba93a08144a5b50729a.wav",
  },
  uroboros: {
    title: "Uroboros",
    url: "https://media.releven.cc/bands/sic/audio/2026/10/8e8cfe02bba540d6fc35ed88c6e782a6.wav",
  },
  alReves: {
    title: "Al revés",
    url: "https://media.releven.cc/bands/sic/audio/2026/10/f5861271d3ae05b0fe652758f5f0866b.wav",
  },
};

const STATION_NODES = [
  {
    id: "estacion",
    shortLabel: "01 Estación",
    kicker: "01 / 10 · ESTACIÓN CENTRAL",
    title: "Plataforma 03 · [SIC]",
    tag: "ANDÉN BRUTALISTA · PEREIRA",
    copy: "Arquitectura de concreto, acero y luz rasante donde convergen el tren de tránsito, la fortaleza de cristal, los discos y el tótem escultórico de Sentence In Conflict.",
    image: "./assets/v17/banda-shuffle-stage.webp",
    trackKey: "mssWhite",
    target: [0.4, 1.9, 0.2],
    orbit: { yaw: Math.PI + 0.36, pitch: 0.22, dist: 15.8 },
    walkPos: [-9.2, 1.65, 1.8],
  },
  {
    id: "tren",
    shortLabel: "02 El Tren",
    kicker: "02 / 10 · LOCOMOTORA EN VÍA",
    title: "Tren de Tránsito",
    tag: "VÍA FERROVIARIA · ACTO CONTINUO",
    copy: "Detenido sobre los rieles paralelos de la plataforma 3 con focos encendidos y motor en ralentí. Simboliza el desplazamiento constante de la banda entre el silencio y el estallido.",
    image: "./assets/v17/live-stage-red-960.webp",
    trackKey: "mssWhite",
    target: [-1.4, 1.4, -5.6],
    orbit: { yaw: 0.52, pitch: 0.22, dist: 9.8 },
    walkPos: [-3.5, 1.65, -2.0],
  },
  {
    id: "cristal",
    shortLabel: "03 Cristal",
    kicker: "03 / 10 · MONUMENTO AUDIO-REACTIVO",
    title: "Fortaleza de Cristal",
    tag: "FRECUENCIAS CONGELADAS · CENTRO",
    copy: "Quince agujas facetadas emergen del cráter central del andén. Al encender el sonido de la estación, cada aguja refracta los graves y transientes de la batería en tiempo real.",
    image: "./assets/v17/kvs17-altb-impasto.webp",
    trackKey: "uroboros",
    target: [0.0, 2.2, 0.3],
    orbit: { yaw: Math.PI - 0.38, pitch: 0.22, dist: 7.4 },
    walkPos: [-2.4, 1.65, 2.4],
  },
  {
    id: "totem",
    shortLabel: "04 Tótem 3D",
    kicker: "04 / 10 · ESCULTURA DE SEÑAL",
    title: "Monolito de Señal",
    tag: "PIEZA ESCULTÓRICA INTERACTIVA",
    copy: "Escultura brutalista en basalto y bermellón sobre pedestal de concreto. Haz clic directamente sobre ella para aplicar retroceso físico y disparar una descarga de partículas.",
    image: "./assets/v17/plate-03-signal-static.webp",
    trackKey: "animal",
    target: [7.6, 2.2, 0.4],
    orbit: { yaw: -0.62, pitch: 0.18, dist: 6.2 },
    walkPos: [4.8, 1.65, 2.4],
  },
  {
    id: "mural-banda",
    shortLabel: "05 La Banda",
    kicker: "05 / 10 · TRES FUERZAS EN TARIMA",
    title: "Juan Pablo · Francisco · Daniel",
    tag: "MURAL EN DIRECTO · PEREIRA",
    copy: "Batería frontal de Juan Pablo Hurtado, bajo de cinco cuerdas de Francisco Valencia y guitarra y voz de Daniel Castañeda en igualdad de peso escénico.",
    image: "./assets/v17/trace-dmp06423-960.webp",
    trackKey: "animal",
    target: [0.0, 2.45, 5.95],
    orbit: { yaw: Math.PI, pitch: 0.04, dist: 5.4 },
    walkPos: [0.0, 1.65, 2.6],
  },
  {
    id: "poster-mss-white",
    shortLabel: "06 Mss White",
    kicker: "06 / 10 · SINGLE 2025",
    title: "Mss White",
    tag: "CAJA DE LUZ · GALERÍA SUR",
    copy: "Verdad cruda, sombra y pulso contenido llevado del estudio a la tarima sin artificios. Pulsa escuchar para encender la estación con esta pista.",
    image: "./assets/v17/cover-mss-white-360.webp",
    trackKey: "mssWhite",
    target: [-6.4, 2.4, 5.95],
    orbit: { yaw: Math.PI + 0.14, pitch: 0.04, dist: 4.5 },
    walkPos: [-6.4, 1.65, 2.8],
  },
  {
    id: "poster-sol",
    shortLabel: "07 El Sol",
    kicker: "07 / 10 · ÁLBUM LP 2024",
    title: "Desde que el sol brilla",
    tag: "CAJA DE LUZ · 6 CANCIONES",
    copy: "Obra central del trío: guitarras afiladas, dinámicas de silencio a estallido y seis capítulos interconectados desde Risaralda.",
    image: "./assets/v17/cover-desde-sol-360.webp",
    trackKey: "desdeSol",
    target: [-3.2, 2.4, 5.95],
    orbit: { yaw: Math.PI + 0.08, pitch: 0.04, dist: 4.5 },
    walkPos: [-3.2, 1.65, 2.8],
  },
  {
    id: "poster-al-reves",
    shortLabel: "08 Al Revés",
    kicker: "08 / 10 · EP DEBUT 2018",
    title: "Al Revés",
    tag: "CAJA DE LUZ · ARCHIVO DE ORIGEN",
    copy: "Primera placa grabada por [SIC]: crudeza grunge, distorsión áspera e inversión semántica que definió el carácter de la banda.",
    image: "./assets/v17/cover-al-reves-360.webp",
    trackKey: "alReves",
    target: [3.2, 2.4, 5.95],
    orbit: { yaw: Math.PI - 0.08, pitch: 0.04, dist: 4.5 },
    walkPos: [3.2, 1.65, 2.8],
  },
  {
    id: "poster-ambiguous",
    shortLabel: "09 Ambiguous",
    kicker: "09 / 10 · PRÓXIMA ETAPA",
    title: "Ambiguous",
    tag: "CAJA DE LUZ · FASE EN DESARROLLO",
    copy: "La contradicción asumida como materia principal: un umbral abierto hacia el siguiente capítulo sonoro y visual de [SIC].",
    image: "./assets/v17/cover-ambiguous-360.webp",
    trackKey: "uroboros",
    target: [6.4, 2.4, 5.95],
    orbit: { yaw: Math.PI - 0.14, pitch: 0.04, dist: 4.5 },
    walkPos: [6.4, 1.65, 2.8],
  },
  {
    id: "cassettes",
    shortLabel: "10 Cassettes",
    kicker: "10 / 10 · ARCHIVO MAGNÉTICO",
    title: "Banco de Cassettes",
    tag: "SOPORTE FÍSICO · ESCUCHA DIRECTA",
    copy: "Cuatro cintas físicas dispuestas sobre el banco de concreto del andén. Cada cassette enlaza una etapa de la discografía para reproducirla en el espacio 3D.",
    image: "./assets/v17/plate-02-trace-remains.webp",
    trackKey: "desdeSol",
    target: [-6.4, 1.15, 2.1],
    orbit: { yaw: Math.PI + 0.42, pitch: 0.36, dist: 4.5 },
    walkPos: [-4.6, 1.65, 1.5],
  },
];

const ATMOSPHERES = {
  noche: {
    label: "Noche de Andén",
    sky: 0x090808,
    fogDensity: 0.028,
    hemiSky: 0xd6d3cd,
    hemiGround: 0x0a0908,
    hemiInt: 0.58,
    keyColor: 0xffe9cf,
    keyInt: 1.55,
    rimColor: 0xbb0603,
    rimInt: 1.6,
    lampColor: 0xffd7a8,
    lampInt: 14,
  },
  tormenta: {
    label: "Tormenta Roja",
    sky: 0x110505,
    fogDensity: 0.036,
    hemiSky: 0xff9b8f,
    hemiGround: 0x0d0404,
    hemiInt: 0.48,
    keyColor: 0xff6e5e,
    keyInt: 1.35,
    rimColor: 0xe3120c,
    rimInt: 2.8,
    lampColor: 0xff5a4a,
    lampInt: 18,
  },
  alba: {
    label: "Alba Mineral",
    sky: 0x141b24,
    fogDensity: 0.022,
    hemiSky: 0xcfe4ff,
    hemiGround: 0x161412,
    hemiInt: 0.92,
    keyColor: 0xe6f0ff,
    keyInt: 2.0,
    rimColor: 0xbb0603,
    rimInt: 1.25,
    lampColor: 0xfff0d6,
    lampInt: 9,
  },
};

const canvas = document.getElementById("universe-canvas");
const loaderOverlay = document.getElementById("uni-loader");
const loaderPct = document.getElementById("uni-loader-pct");
const loaderMsg = document.getElementById("uni-loader-msg");
const statusEl = document.getElementById("uni-status");
const nodeRail = document.getElementById("uni-node-rail");
const nodeKicker = document.getElementById("uni-node-kicker");
const nodeTitle = document.getElementById("uni-node-title");
const nodeImg = document.getElementById("uni-node-img");
const nodeTag = document.getElementById("uni-node-tag");
const nodeCopy = document.getElementById("uni-node-copy");
const nodePlayBtn = document.getElementById("uni-node-play");
const nodeWalkBtn = document.getElementById("uni-node-walk");
const prevBtn = document.getElementById("uni-prev-btn");
const nextBtn = document.getElementById("uni-next-btn");
const resetCamBtn = document.getElementById("uni-reset-cam");
const audioToggleBtn = document.getElementById("uni-audio-toggle");
const audioLabel = document.getElementById("uni-audio-label");
const toggleDossierBtn = document.getElementById("uni-toggle-dossier");
const toggleHudBtn = document.getElementById("uni-toggle-hud");
const hudFab = document.getElementById("uni-hud-fab");
const camModeBtns = Array.from(document.querySelectorAll("[data-cam-mode]"));
const atmoBtns = Array.from(document.querySelectorAll("[data-atmosphere-btn]"));
const padBase = document.getElementById("uni-pad-base");
const padKnob = document.getElementById("uni-pad-knob");

const isCoarse = window.matchMedia("(pointer: coarse)").matches;
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Audio real de la estacion + SFX opt-in
const stationAudio = new Audio();
stationAudio.preload = "none";
stationAudio.loop = true;
const analyzer = createThreeBandAnalyzer(stationAudio, TRACK_ENVELOPES);
const sfx = createSicSfx();
let currentTrackKey = "mssWhite";
let audioPlaying = false;

function setStatus(msg) {
  if (statusEl && msg) statusEl.textContent = msg;
}

function playStationTrack(trackKey, forcePlay = true) {
  const tr = TRACKS[trackKey] || TRACKS.mssWhite;
  currentTrackKey = trackKey;
  if (stationAudio.src !== tr.url) {
    stationAudio.src = tr.url;
    analyzer.setTrack(tr.url);
  }
  if (forcePlay) {
    analyzer.resumeIfNeeded();
    stationAudio.play().catch(() => {});
    audioPlaying = true;
  } else {
    stationAudio.pause();
    audioPlaying = false;
  }
  sfx.setEnabled(audioPlaying);
  document.documentElement.dataset.signal = audioPlaying ? "active" : "silence";
  if (audioToggleBtn) audioToggleBtn.setAttribute("aria-pressed", String(audioPlaying));
  if (audioLabel) {
    audioLabel.textContent = audioPlaying ? `Sonando · ${tr.title}` : "Sonido Estación";
  }
  updateDossierPlayButton();
}

function updateDossierPlayButton() {
  const node = STATION_NODES[activeNodeIdx];
  const tr = TRACKS[node.trackKey] || TRACKS.mssWhite;
  if (!nodePlayBtn) return;
  const samePlaying = audioPlaying && currentTrackKey === node.trackKey;
  nodePlayBtn.textContent = samePlaying ? `Pausar · ${tr.title}` : `Escuchar · ${tr.title}`;
}

/* ==========================================================================
   TEXTURAS PROCEDURALES ARQUITECTONICAS (CONCRETO, SENALETICA, BALASTO)
   ========================================================================== */
function makeConcreteTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const g = c.getContext("2d");
  g.fillStyle = "#262321";
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4200; i += 1) {
    const x = (i * 73) % 512;
    const y = (i * 151) % 512;
    const shade = 26 + (i % 24);
    g.fillStyle = `rgb(${shade},${shade - 2},${shade - 3})`;
    g.fillRect(x, y, 2 + (i % 3), 2 + (i % 3));
  }
  g.strokeStyle = "rgba(10, 9, 8, 0.55)";
  g.lineWidth = 3;
  for (let x = 0; x <= 512; x += 128) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, 512);
    g.stroke();
  }
  for (let y = 0; y <= 512; y += 128) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(512, y);
    g.stroke();
  }
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.wrapS = RepeatWrapping;
  tex.wrapT = RepeatWrapping;
  tex.repeat.set(6, 3);
  return tex;
}

function makeStationSignTexture() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 256;
  const g = c.getContext("2d");
  g.fillStyle = "#0d0b0a";
  g.fillRect(0, 0, 1024, 256);
  g.fillStyle = "#bb0603";
  g.fillRect(0, 0, 1024, 18);
  g.fillRect(0, 238, 1024, 18);
  g.fillStyle = "#f3f1eb";
  g.font = '700 84px "Anton", Impact, sans-serif';
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText("PLATAFORMA 03  //  [ S I C ]", 512, 114);
  g.fillStyle = "#bb0603";
  g.font = '700 28px "IBM Plex Mono", monospace';
  g.fillText("SENTENCE IN CONFLICT · PEREIRA · ROCK ALTERNATIVO", 512, 194);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

/* ==========================================================================
   MOTOR 3D DE LA ESTACION PLATAFORMA 03
   ========================================================================== */
const renderer = new WebGLRenderer({
  canvas,
  antialias: !isCoarse,
  alpha: false,
  powerPreference: "high-performance",
});
renderer.outputColorSpace = SRGBColorSpace;
renderer.toneMapping = ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

let isSoftwareGpu = false;
try {
  const gl = renderer.getContext();
  const dbg = gl.getExtension("WEBGL_debug_renderer_info");
  const rName = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || "") : "";
  isSoftwareGpu = /swiftshader|llvmpipe|software/i.test(rName);
} catch {
  isSoftwareGpu = false;
}

renderer.shadowMap.enabled = !isCoarse && !isSoftwareGpu;
renderer.shadowMap.type = PCFSoftShadowMap;

const scene = new Scene();
scene.background = new Color(ATMOSPHERES.noche.sky);
scene.fog = new FogExp2(ATMOSPHERES.noche.sky, ATMOSPHERES.noche.fogDensity);

const camera = new PerspectiveCamera(42, 1, 0.1, 140);

// Iluminacion principal
const hemiLight = new HemisphereLight(0xd6d3cd, 0x0a0908, 0.58);
scene.add(hemiLight);
scene.add(new AmbientLight(0x282320, 0.35));

const keyLight = new DirectionalLight(0xffe9cf, 1.55);
keyLight.position.set(-10, 14, 9);
keyLight.castShadow = !isCoarse && !isSoftwareGpu;
keyLight.shadow.mapSize.set(1024, 1024);
keyLight.shadow.camera.near = 1;
keyLight.shadow.camera.far = 48;
keyLight.shadow.camera.left = -18;
keyLight.shadow.camera.right = 18;
keyLight.shadow.camera.top = 14;
keyLight.shadow.camera.bottom = -14;
scene.add(keyLight);

const rimDir = new DirectionalLight(0xbb0603, 1.6);
rimDir.position.set(11, 8, -11);
scene.add(rimDir);

const stormFlashLight = new DirectionalLight(0xffcfc9, 0);
stormFlashLight.position.set(4, 18, -12);
scene.add(stormFlashLight);

// Grupos interactivos
const pickableObjects = [];
const registerPickable = (obj, nodeId) => {
  obj.traverse((child) => {
    if (child.isMesh) {
      child.userData.nodeId = nodeId;
      pickableObjects.push(child);
    }
  });
};

// 1. Anden brutalista + foso de vias + marquesina de acero
const concreteTex = makeConcreteTexture();
const concreteMat = new MeshStandardMaterial({
  map: concreteTex,
  roughness: 0.86,
  metalness: 0.08,
});
const steelMat = new MeshStandardMaterial({
  color: 0x1a1817,
  roughness: 0.44,
  metalness: 0.68,
});
const crimsonMat = new MeshStandardMaterial({
  color: 0xbb0603,
  emissive: 0x3b0201,
  emissiveIntensity: 0.45,
  roughness: 0.42,
  metalness: 0.2,
});

// Suelo principal del anden
const platformMesh = new Mesh(new BoxGeometry(34, 1.2, 10.6), concreteMat);
platformMesh.position.set(0, -0.6, 1.9);
platformMesh.receiveShadow = true;
scene.add(platformMesh);

// Linea de seguridad bermellon al borde del anden
const safetyStrip = new Mesh(new BoxGeometry(33.8, 0.03, 0.22), crimsonMat);
safetyStrip.position.set(0, 0.016, -3.22);
scene.add(safetyStrip);

// Foso ferroviario + balasto + durmientes + rieles paralelos
const railBed = new Mesh(
  new BoxGeometry(64, 0.4, 12),
  new MeshStandardMaterial({ color: 0x11100f, roughness: 0.96, metalness: 0.05 })
);
railBed.position.set(0, -1.25, -6.2);
railBed.receiveShadow = true;
scene.add(railBed);

const railGeo = new BoxGeometry(62, 0.12, 0.1);
const railMat = new MeshStandardMaterial({ color: 0x7c7874, roughness: 0.28, metalness: 0.88 });
const railNear = new Mesh(railGeo, railMat);
railNear.position.set(0, -0.98, -4.85);
const railFar = new Mesh(railGeo, railMat);
railFar.position.set(0, -0.98, -6.65);
scene.add(railNear, railFar);

const sleeperGeo = new BoxGeometry(0.24, 0.1, 2.55);
const sleeperMat = new MeshStandardMaterial({ color: 0x201c1a, roughness: 0.92 });
for (let x = -28; x <= 28; x += 1.15) {
  const sl = new Mesh(sleeperGeo, sleeperMat);
  sl.position.set(x, -1.04, -5.75);
  scene.add(sl);
}

// Muro brutalista posterior de la galeria
const backWall = new Mesh(new BoxGeometry(30, 5.6, 0.5), concreteMat);
backWall.position.set(0, 2.8, 6.45);
backWall.receiveShadow = true;
scene.add(backWall);

// Marquesina industrial (pilares + vigas + techo)
const canopyRoof = new Mesh(new BoxGeometry(31, 0.28, 7.6), steelMat);
canopyRoof.position.set(0, 5.65, 3.0);
scene.add(canopyRoof);

const canopyTrim = new Mesh(new BoxGeometry(31.1, 0.12, 0.16), crimsonMat);
canopyTrim.position.set(0, 5.56, -0.78);
scene.add(canopyTrim);

const pillarPositions = [-12.5, -5.0, 5.0, 12.5];
pillarPositions.forEach((px) => {
  const col = new Mesh(new BoxGeometry(0.38, 5.6, 0.38), steelMat);
  col.position.set(px, 2.8, 1.2);
  col.castShadow = true;
  scene.add(col);
  const beam = new Mesh(new BoxGeometry(0.24, 0.32, 6.4), steelMat);
  beam.position.set(px, 5.45, 3.3);
  scene.add(beam);
});

// Cartel aereo retroiluminado PLATAFORMA 03 // [SIC]
const signBoard = new Mesh(
  new BoxGeometry(6.8, 1.45, 0.16),
  new MeshStandardMaterial({
    map: makeStationSignTexture(),
    emissive: 0xffffff,
    emissiveMap: makeStationSignTexture(),
    emissiveIntensity: 0.35,
    roughness: 0.35,
  })
);
signBoard.position.set(-8.6, 4.4, -0.4);
signBoard.rotation.y = Math.PI;
scene.add(signBoard);
registerPickable(signBoard, "estacion");

// 5 luminarias industriales colgantes (conos volumetricos de luz + 2 PointLights eficientes)
const stationLamps = [];
const lampXs = [-11, -5.5, 0, 5.5, 11];
const coneGeo = new ConeGeometry(2.3, 4.4, 16, 1, true);
lampXs.forEach((lx) => {
  const shade = new Mesh(new CylinderGeometry(0.18, 0.45, 0.28, 16), steelMat);
  shade.position.set(lx, 5.05, 0.6);
  scene.add(shade);

  const bulbMat = new MeshBasicMaterial({ color: 0xffe4bc });
  const bulb = new Mesh(new CylinderGeometry(0.12, 0.12, 0.1, 12), bulbMat);
  bulb.position.set(lx, 4.88, 0.6);
  scene.add(bulb);

  const coneMat = new MeshBasicMaterial({
    color: 0xffd7a8,
    transparent: true,
    opacity: 0.055,
    side: DoubleSide,
    depthWrite: false,
  });
  const cone = new Mesh(coneGeo, coneMat);
  cone.position.set(lx, 2.7, 0.6);
  scene.add(cone);
  stationLamps.push({ bulbMat, coneMat });
});

const platformLightL = new PointLight(0xffd7a8, 22, 24, 1.6);
platformLightL.position.set(-6.5, 4.6, 1.2);
const platformLightR = new PointLight(0xffd7a8, 22, 24, 1.6);
platformLightR.position.set(6.5, 4.6, 1.2);
scene.add(platformLightL, platformLightR);

// 2. Fortaleza de Cristal central (audio-reactiva)
const crystalGroup = new Group();
crystalGroup.position.set(0, 0, 0.35);
scene.add(crystalGroup);

const crater = new Mesh(
  new CylinderGeometry(1.75, 2.25, 0.32, 9),
  new MeshStandardMaterial({ color: 0x141210, roughness: 0.9, metalness: 0.12 })
);
crater.position.y = 0.16;
crystalGroup.add(crater);

const crystalSpireMaterials = [];
const crystalSpecs = [
  { h: 4.3, r: 0.42, x: 0, z: 0, rx: 0.04, rz: -0.05, col: 0xdbeafe, em: 0x60a5fa, int: 0.42 },
  { h: 3.4, r: 0.32, x: 0.72, z: 0.38, rx: 0.18, rz: -0.24, col: 0xf3f1eb, em: 0xbb0603, int: 0.5 },
  { h: 3.0, r: 0.28, x: -0.68, z: 0.56, rx: -0.14, rz: 0.22, col: 0xe2e8f0, em: 0x38bdf8, int: 0.36 },
  { h: 2.7, r: 0.26, x: 0.34, z: -0.78, rx: 0.22, rz: 0.12, col: 0xffd5cf, em: 0xe3120c, int: 0.48 },
  { h: 2.3, r: 0.22, x: -0.95, z: -0.35, rx: -0.2, rz: -0.16, col: 0xbfdbfe, em: 0x60a5fa, int: 0.34 },
  { h: 1.9, r: 0.2, x: 1.12, z: -0.45, rx: 0.12, rz: 0.28, col: 0x6b0b09, em: 0xbb0603, int: 0.56 },
  { h: 2.5, r: 0.24, x: -0.22, z: -1.05, rx: -0.1, rz: -0.22, col: 0xe0f2fe, em: 0x93c5fd, int: 0.38 },
  { h: 1.7, r: 0.18, x: 0.86, z: 0.96, rx: 0.24, rz: -0.1, col: 0xf3f1eb, em: 0xbb0603, int: 0.42 },
  { h: 2.1, r: 0.22, x: -1.12, z: 0.46, rx: -0.18, rz: 0.16, col: 0xdbeafe, em: 0x60a5fa, int: 0.36 },
  { h: 1.5, r: 0.16, x: 0.45, z: 1.15, rx: 0.1, rz: 0.32, col: 0x8a0907, em: 0xe3120c, int: 0.52 },
];

crystalSpecs.forEach((cfg) => {
  const geo = new ConeGeometry(cfg.r, cfg.h, 6);
  const mat = new MeshStandardMaterial({
    color: cfg.col,
    emissive: cfg.em,
    emissiveIntensity: cfg.int,
    roughness: 0.14,
    metalness: 0.32,
    transparent: true,
    opacity: 0.88,
  });
  mat.userData.baseEmissive = cfg.int;
  crystalSpireMaterials.push(mat);
  const spire = new Mesh(geo, mat);
  spire.position.set(cfg.x, cfg.h * 0.5 + 0.1, cfg.z);
  spire.rotation.set(cfg.rx, Math.random() * Math.PI, cfg.rz);
  crystalGroup.add(spire);
});

const crystalCoreLight = new PointLight(0x88bbff, 14, 13, 1.75);
crystalCoreLight.position.set(0, 2.8, 0);
crystalGroup.add(crystalCoreLight);
registerPickable(crystalGroup, "cristal");

// 3. Monolito escultorico Meshy (pedestal + gesture-signal.glb + impacto fisico)
const totemPedestal = new Group();
totemPedestal.position.set(7.6, 0, 0.4);
scene.add(totemPedestal);

const plinth = new Mesh(new BoxGeometry(2.1, 0.9, 2.1), concreteMat);
plinth.position.y = 0.45;
plinth.receiveShadow = true;
totemPedestal.add(plinth);
const plinthTrim = new Mesh(new BoxGeometry(2.16, 0.08, 2.16), crimsonMat);
plinthTrim.position.y = 0.9;
totemPedestal.add(plinthTrim);

const totemPivot = new Group();
totemPivot.position.set(0, 2.25, 0);
totemPedestal.add(totemPivot);

// Volumen invisible de colision para seleccion precisa al clic sobre el Totem
const totemHitMesh = new Mesh(
  new IcosahedronGeometry(1.55, 1),
  new MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
);
totemPivot.add(totemHitMesh);

const totemFallback = new Mesh(
  new IcosahedronGeometry(0.85, 2),
  new MeshStandardMaterial({ color: 0x1c1917, roughness: 0.45, metalness: 0.25, flatShading: true })
);
totemPivot.add(totemFallback);

const totemSpot = new PointLight(0xbb0603, 18, 11, 1.7);
totemSpot.position.set(7.6, 3.8, 1.9);
scene.add(totemSpot);

// Estallido de 36 particulas al impactar el Totem
const SPARK_COUNT = 36;
const sparkPos = new Float32Array(SPARK_COUNT * 3);
const sparkVel = new Float32Array(SPARK_COUNT * 3);
const sparkGeo = new BufferGeometry();
sparkGeo.setAttribute("position", new BufferAttribute(sparkPos, 3));
const sparkMat = new PointsMaterial({ color: 0xe3120c, size: 0.09, transparent: true, opacity: 0, depthWrite: false });
const sparkPoints = new Points(sparkGeo, sparkMat);
sparkPoints.visible = false;
totemPivot.add(sparkPoints);
let sparkLife = 0;
let totemYawVel = 0;
const totemRecoil = new Vector3();
const totemRecoilVel = new Vector3();

function triggerTotemImpact() {
  totemRecoilVel.set((Math.random() - 0.5) * 2.2, 1.2, -2.5);
  totemYawVel += 4.2;
  for (let i = 0; i < SPARK_COUNT; i += 1) {
    sparkPos[i * 3] = 0;
    sparkPos[i * 3 + 1] = 0;
    sparkPos[i * 3 + 2] = 0;
    const a = Math.random() * Math.PI * 2;
    const p = (Math.random() - 0.3) * Math.PI;
    const spd = 1.8 + Math.random() * 2.8;
    sparkVel[i * 3] = Math.cos(a) * Math.cos(p) * spd;
    sparkVel[i * 3 + 1] = Math.sin(p) * spd + 1.0;
    sparkVel[i * 3 + 2] = Math.sin(a) * Math.cos(p) * spd;
  }
  sparkGeo.attributes.position.needsUpdate = true;
  sparkLife = 1.0;
  sparkPoints.visible = true;
  sparkMat.opacity = 0.95;
  sfx.playImpact(1.0);
  setStatus("Impacto 3D sobre Monolito de Señal · retroceso elástico y chispa bermellón");
}
registerPickable(totemPedestal, "totem");

// 4. Galeria retroiluminada en el muro trasero (discos + mural de los 3 integrantes)
const texLoader = new TextureLoader();
const galleryConfigs = [
  { id: "poster-mss-white", x: -6.4, y: 2.4, w: 2.35, h: 2.35, src: "./assets/v17/cover-mss-white-360.webp" },
  { id: "poster-sol", x: -3.2, y: 2.4, w: 2.35, h: 2.35, src: "./assets/v17/cover-desde-sol-360.webp" },
  { id: "mural-banda", x: 0.0, y: 2.45, w: 3.3, h: 2.25, src: "./assets/v17/banda-shuffle-stage.webp" },
  { id: "poster-al-reves", x: 3.2, y: 2.4, w: 2.35, h: 2.35, src: "./assets/v17/cover-al-reves-360.webp" },
  { id: "poster-ambiguous", x: 6.4, y: 2.4, w: 2.35, h: 2.35, src: "./assets/v17/cover-ambiguous-360.webp" },
];

galleryConfigs.forEach((cfg) => {
  const frameGroup = new Group();
  frameGroup.position.set(cfg.x, cfg.y, 6.12);

  const housing = new Mesh(new BoxGeometry(cfg.w + 0.22, cfg.h + 0.22, 0.16), steelMat);
  frameGroup.add(housing);

  const trim = new Mesh(new BoxGeometry(cfg.w + 0.26, 0.07, 0.18), crimsonMat);
  trim.position.y = -(cfg.h * 0.5 + 0.12);
  frameGroup.add(trim);

  const artTex = texLoader.load(cfg.src);
  artTex.colorSpace = SRGBColorSpace;
  artTex.wrapS = ClampToEdgeWrapping;
  artTex.wrapT = ClampToEdgeWrapping;

  const artPlane = new Mesh(
    new PlaneGeometry(cfg.w, cfg.h),
    new MeshBasicMaterial({ map: artTex })
  );
  artPlane.position.z = -0.09;
  artPlane.rotation.y = Math.PI;
  frameGroup.add(artPlane);

  scene.add(frameGroup);
  registerPickable(frameGroup, cfg.id);
});

// 5. Banco de Cassettes sobre concreto
const cassetteBench = new Group();
cassetteBench.position.set(-6.4, 0, 2.1);
scene.add(cassetteBench);

const benchTop = new Mesh(new BoxGeometry(3.2, 0.22, 1.15), concreteMat);
benchTop.position.y = 0.72;
const legL = new Mesh(new BoxGeometry(0.32, 0.72, 0.95), steelMat);
legL.position.set(-1.2, 0.36, 0);
const legR = new Mesh(new BoxGeometry(0.32, 0.72, 0.95), steelMat);
legR.position.set(1.2, 0.36, 0);
cassetteBench.add(benchTop, legL, legR);

const cassetteColors = [0xf3f1eb, 0xbb0603, 0x262220, 0xd4d0c8];
cassetteColors.forEach((col, i) => {
  const cas = new Mesh(
    new BoxGeometry(0.46, 0.08, 0.3),
    new MeshStandardMaterial({ color: col, roughness: 0.4, metalness: 0.2 })
  );
  cas.position.set(-0.95 + i * 0.64, 0.87, i % 2 === 0 ? -0.1 : 0.12);
  cas.rotation.y = (i - 1.5) * 0.22;
  cassetteBench.add(cas);
});
registerPickable(cassetteBench, "cassettes");

// 6. El Tren 3D real (./assets/sic_rodin_train.glb) + haz volumetrico de faros
const trainAnchor = new Group();
trainAnchor.position.set(-1.4, -0.92, -5.75);
scene.add(trainAnchor);

const trainHeadlight = new PointLight(0xffe7ba, 22, 18, 1.65);
trainHeadlight.position.set(4.8, 1.4, 0.0);
const beamGeo = new ConeGeometry(1.4, 5.2, 14, 1, true);
const beamMat = new MeshBasicMaterial({
  color: 0xffe4b8,
  transparent: true,
  opacity: 0.08,
  side: DoubleSide,
  depthWrite: false,
});
const trainBeam = new Mesh(beamGeo, beamMat);
trainBeam.position.set(6.8, 1.2, 0);
trainBeam.rotation.z = Math.PI * 0.5;
trainAnchor.add(trainHeadlight, trainBeam);

// 7. Baliza diegetica sutil que marca el nodo activo
const beaconGroup = new Group();
const beaconRing = new Mesh(
  new TorusGeometry(0.42, 0.025, 10, 42),
  new MeshBasicMaterial({ color: 0xbb0603, transparent: true, opacity: 0.85 })
);
beaconRing.rotation.x = Math.PI * 0.5;
const beaconOuter = new Mesh(
  new RingGeometry(0.52, 0.56, 36),
  new MeshBasicMaterial({ color: 0xf3f1eb, transparent: true, opacity: 0.35, side: DoubleSide })
);
beaconOuter.rotation.x = Math.PI * 0.5;
beaconGroup.add(beaconRing, beaconOuter);
scene.add(beaconGroup);

// 8. Polvo atmosferico + vapor de locomotora
const dustCount = isSoftwareGpu ? 160 : isCoarse ? 220 : 420;
const dustPos = new Float32Array(dustCount * 3);
const dustCol = new Float32Array(dustCount * 3);
for (let i = 0; i < dustCount; i += 1) {
  dustPos[i * 3] = (Math.random() - 0.5) * 32;
  dustPos[i * 3 + 1] = 0.2 + Math.random() * 5.2;
  dustPos[i * 3 + 2] = -7.5 + Math.random() * 14.5;
  const isRed = Math.random() < 0.25;
  dustCol[i * 3] = isRed ? 0.85 : 0.94;
  dustCol[i * 3 + 1] = isRed ? 0.08 : 0.92;
  dustCol[i * 3 + 2] = isRed ? 0.06 : 0.88;
}
const dustGeo = new BufferGeometry();
dustGeo.setAttribute("position", new BufferAttribute(dustPos, 3));
dustGeo.setAttribute("color", new BufferAttribute(dustCol, 3));
const dustMat = new PointsMaterial({
  size: 0.065,
  vertexColors: true,
  transparent: true,
  opacity: 0.52,
  depthWrite: false,
});
const dustPoints = new Points(dustGeo, dustMat);
scene.add(dustPoints);

// Carga de los dos activos GLB locales (cero CORS, <10 MiB cada uno)
const gltfLoader = new GLTFLoader();
let loadedAssets = 0;
const markAssetReady = () => {
  loadedAssets += 1;
  if (loaderPct) loaderPct.textContent = loadedAssets >= 2 ? "100%" : "60%";
  if (loadedAssets >= 1) {
    loaderOverlay?.classList.add("is-hidden");
    document.body.dataset.universeReady = "true";
  }
};

gltfLoader.load(
  "./assets/sic_rodin_train.glb",
  (gltf) => {
    const trainModel = gltf.scene;
    trainModel.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = !isCoarse && !isSoftwareGpu;
        child.receiveShadow = true;
      }
    });
    const box = new Box3().setFromObject(trainModel);
    const size = new Vector3();
    const center = new Vector3();
    box.getSize(size);
    box.getCenter(center);
    // Escalar tren para ocupar ~8.8m sobre las vias
    const scale = 8.8 / Math.max(size.x, size.z, 0.001);
    trainModel.scale.multiplyScalar(scale);
    trainModel.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
    // Alinear eje mas largo paralelo a las vias (eje X)
    if (size.z > size.x) {
      trainModel.rotation.y = Math.PI * 0.5;
    }
    trainAnchor.add(trainModel);
    registerPickable(trainAnchor, "tren");
    markAssetReady();
  },
  undefined,
  () => {
    // Respaldo geometrico limpio si el archivo no estuviera disponible
    const fallbackCar = new Mesh(new BoxGeometry(8.6, 2.6, 2.3), steelMat);
    fallbackCar.position.y = 1.4;
    trainAnchor.add(fallbackCar);
    registerPickable(trainAnchor, "tren");
    markAssetReady();
  }
);

gltfLoader.load(
  "./assets/gesture/gesture-signal.glb",
  (gltf) => {
    const sc = gltf.scene;
    sc.traverse((child) => {
      if (child.isMesh) {
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach((m) => {
          if (!m) return;
          if (typeof m.metalness === "number") m.metalness = Math.min(m.metalness, 0.24);
          if (typeof m.roughness === "number") m.roughness = MathUtils.clamp(m.roughness, 0.28, 0.78);
        });
      }
    });
    const box = new Box3().setFromObject(sc);
    const size = new Vector3();
    const center = new Vector3();
    box.getSize(size);
    box.getCenter(center);
    const scale = 2.35 / Math.max(size.x, size.y, size.z, 0.001);
    sc.scale.multiplyScalar(scale);
    sc.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
    totemFallback.visible = false;
    totemPivot.add(sc);
    registerPickable(totemPedestal, "totem");
    markAssetReady();
  },
  undefined,
  () => {
    markAssetReady();
  }
);

// Seguridad: ocultar pantalla de carga aunque la red tarde
window.setTimeout(() => {
  if (loaderOverlay && !loaderOverlay.classList.contains("is-hidden")) {
    loaderOverlay.classList.add("is-hidden");
    document.body.dataset.universeReady = "true";
  }
}, 2400);

/* ==========================================================================
   ESTADO DE CAMARA (ORBITA LIBRE / RECORRER ANDEN / TOUR CINEMATICO)
   ========================================================================== */
let camMode = "orbit"; // "orbit" | "walk" | "tour"
let activeAtmosphere = "noche";
let activeNodeIdx = 0;
let tourTimer = 0;
let dossierOpen = !isCoarse;
let hudHidden = false;

const orbitState = {
  target: new Vector3(...STATION_NODES[0].target),
  desiredTarget: new Vector3(...STATION_NODES[0].target),
  yaw: STATION_NODES[0].orbit.yaw,
  desiredYaw: STATION_NODES[0].orbit.yaw,
  pitch: STATION_NODES[0].orbit.pitch,
  desiredPitch: STATION_NODES[0].orbit.pitch,
  dist: STATION_NODES[0].orbit.dist,
  desiredDist: STATION_NODES[0].orbit.dist,
};

const walkState = {
  pos: new Vector3(-9.2, 1.65, 1.8),
  yaw: Math.PI * 0.32,
  pitch: -0.04,
  keys: { w: false, a: false, s: false, d: false, shift: false },
  joyX: 0,
  joyY: 0,
};

// Construir botones del rail inferior
const railButtons = [];
STATION_NODES.forEach((node, idx) => {
  if (!nodeRail) return;
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "uni-node-btn";
  btn.textContent = node.shortLabel;
  btn.dataset.nodeId = node.id;
  btn.addEventListener("click", () => {
    if (camMode === "tour") setCameraMode("orbit");
    selectNode(idx, true);
  });
  nodeRail.appendChild(btn);
  railButtons.push(btn);
});

function selectNode(index, animateCamera = true) {
  activeNodeIdx = ((index % STATION_NODES.length) + STATION_NODES.length) % STATION_NODES.length;
  const node = STATION_NODES[activeNodeIdx];

  if (nodeKicker) nodeKicker.textContent = node.kicker;
  if (nodeTitle) nodeTitle.textContent = node.title;
  if (nodeImg) {
    nodeImg.src = node.image;
    nodeImg.alt = node.title;
  }
  if (nodeTag) nodeTag.textContent = node.tag;
  if (nodeCopy) nodeCopy.textContent = node.copy;

  railButtons.forEach((b, i) => b.classList.toggle("is-active", i === activeNodeIdx));
  railButtons[activeNodeIdx]?.scrollIntoView?.({ behavior: "smooth", inline: "center", block: "nearest" });

  beaconGroup.position.set(node.target[0], node.target[1] + 1.45, node.target[2]);

  if (animateCamera && camMode !== "walk") {
    orbitState.desiredTarget.set(...node.target);
    orbitState.desiredYaw = node.orbit.yaw;
    orbitState.desiredPitch = node.orbit.pitch;
    orbitState.desiredDist = node.orbit.dist;
  }

  updateDossierPlayButton();
  sfx.playModeShift();
  setStatus(`Enfocando ${node.title}`);
}

function setCameraMode(mode) {
  camMode = mode;
  document.body.classList.toggle("mode-walk", camMode === "walk");
  camModeBtns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.camMode === camMode)));

  if (camMode === "walk") {
    const node = STATION_NODES[activeNodeIdx];
    walkState.pos.set(...node.walkPos);
    const look = new Vector3(...node.target).sub(walkState.pos).normalize();
    walkState.yaw = Math.atan2(look.x, look.z);
    walkState.pitch = MathUtils.clamp(Math.asin(look.y), -0.45, 0.32);
    setStatus("Modo Recorrer Andén — usa WASD o flechas para caminar y arrastra para mirar");
  } else if (camMode === "tour") {
    tourTimer = 0;
    setStatus("Tour Cinemático activo — recorriendo los 10 nodos de Plataforma 03");
  } else {
    setStatus("Órbita Libre — arrastra para rotar, rueda para acercar, clic en cualquier objeto 3D");
  }
}

function setAtmosphere(key) {
  const cfg = ATMOSPHERES[key] || ATMOSPHERES.noche;
  activeAtmosphere = key;
  document.documentElement.dataset.atmosphere = key;
  atmoBtns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.atmosphereBtn === key)));

  scene.background.setHex(cfg.sky);
  scene.fog.color.setHex(cfg.sky);
  scene.fog.density = cfg.fogDensity;
  hemiLight.color.setHex(cfg.hemiSky);
  hemiLight.groundColor.setHex(cfg.hemiGround);
  hemiLight.intensity = cfg.hemiInt;
  keyLight.color.setHex(cfg.keyColor);
  keyLight.intensity = cfg.keyInt;
  rimDir.color.setHex(cfg.rimColor);
  rimDir.intensity = cfg.rimInt;
  stationLamps.forEach((l) => {
    l.bulbMat.color.setHex(cfg.lampColor);
    l.coneMat.color.setHex(cfg.lampColor);
  });
  platformLightL.color.setHex(cfg.lampColor);
  platformLightL.intensity = cfg.lampInt * 1.45;
  platformLightR.color.setHex(cfg.lampColor);
  platformLightR.intensity = cfg.lampInt * 1.45;
  setStatus(`Atmósfera de estación: ${cfg.label}`);
}

function setDossierOpen(open) {
  dossierOpen = Boolean(open);
  document.body.classList.toggle("dossier-collapsed", !dossierOpen);
  toggleDossierBtn?.setAttribute("aria-pressed", String(dossierOpen));
}

function setHudHidden(hidden) {
  hudHidden = Boolean(hidden);
  document.body.classList.toggle("hud-hidden", hudHidden);
  toggleHudBtn?.setAttribute("aria-pressed", String(hudHidden));
  if (hudFab) hudFab.hidden = !hudHidden;
}

// Eventos UI
camModeBtns.forEach((btn) => {
  btn.addEventListener("click", () => setCameraMode(btn.dataset.camMode || "orbit"));
});

atmoBtns.forEach((btn) => {
  btn.addEventListener("click", () => setAtmosphere(btn.dataset.atmosphereBtn || "noche"));
});

prevBtn?.addEventListener("click", () => {
  if (camMode === "tour") setCameraMode("orbit");
  selectNode(activeNodeIdx - 1, true);
});

nextBtn?.addEventListener("click", () => {
  if (camMode === "tour") setCameraMode("orbit");
  selectNode(activeNodeIdx + 1, true);
});

resetCamBtn?.addEventListener("click", () => {
  setCameraMode("orbit");
  selectNode(0, true);
});

audioToggleBtn?.addEventListener("click", () => {
  const node = STATION_NODES[activeNodeIdx];
  playStationTrack(audioPlaying ? currentTrackKey : node.trackKey, !audioPlaying);
});

nodePlayBtn?.addEventListener("click", () => {
  const node = STATION_NODES[activeNodeIdx];
  const samePlaying = audioPlaying && currentTrackKey === node.trackKey;
  playStationTrack(node.trackKey, !samePlaying);
});

nodeWalkBtn?.addEventListener("click", () => {
  setCameraMode("walk");
  if (isCoarse) setDossierOpen(false);
});

toggleDossierBtn?.addEventListener("click", () => setDossierOpen(!dossierOpen));
toggleHudBtn?.addEventListener("click", () => setHudHidden(!hudHidden));
hudFab?.addEventListener("click", () => setHudHidden(false));

// Interaccion directa con puntero sobre el canvas 3D (orbitar, mirar y raycast 3D)
const raycaster = new Raycaster();
const ndc = new Vector2();
let pointerDown = false;
let downX = 0;
let downY = 0;
let lastX = 0;
let lastY = 0;
let movedDist = 0;

canvas.addEventListener("pointerdown", (e) => {
  pointerDown = true;
  downX = e.clientX;
  downY = e.clientY;
  lastX = e.clientX;
  lastY = e.clientY;
  movedDist = 0;
  canvas.setPointerCapture?.(e.pointerId);
});

canvas.addEventListener("pointermove", (e) => {
  if (!pointerDown) return;
  const dx = e.clientX - lastX;
  const dy = e.clientY - lastY;
  movedDist += Math.hypot(dx, dy);
  lastX = e.clientX;
  lastY = e.clientY;

  if (camMode === "walk") {
    walkState.yaw -= dx * 0.0042;
    walkState.pitch = MathUtils.clamp(walkState.pitch - dy * 0.0034, -0.7, 0.55);
  } else {
    if (camMode === "tour") setCameraMode("orbit");
    orbitState.desiredYaw -= dx * 0.0065;
    orbitState.desiredPitch = MathUtils.clamp(orbitState.desiredPitch + dy * 0.0045, 0.04, 1.15);
  }
});

const handlePointerUp = (e) => {
  if (!pointerDown) return;
  pointerDown = false;
  if (movedDist < 10) {
    // Clic directo sobre el mundo 3D -> Raycast de objetos interactivos
    const rect = canvas.getBoundingClientRect();
    ndc.x = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
    ndc.y = -((e.clientY - rect.top) / Math.max(rect.height, 1)) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(pickableObjects, false);
    if (hits.length > 0) {
      const hitId = hits[0].object.userData.nodeId;
      const idx = STATION_NODES.findIndex((n) => n.id === hitId);
      if (idx >= 0) {
        if (camMode === "tour") setCameraMode("orbit");
        selectNode(idx, true);
      }
      if (hitId === "totem") {
        triggerTotemImpact();
      }
    }
  }
};
canvas.addEventListener("pointerup", handlePointerUp);
canvas.addEventListener("pointercancel", () => {
  pointerDown = false;
});

canvas.addEventListener(
  "wheel",
  (e) => {
    if (camMode === "walk") return;
    e.preventDefault();
    if (camMode === "tour") setCameraMode("orbit");
    orbitState.desiredDist = MathUtils.clamp(orbitState.desiredDist + Math.sign(e.deltaY) * 0.95, 3.6, 24);
  },
  { passive: false }
);

// Teclado (WASD, Q/E, Tab, T, H, G, Esc)
window.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.target?.closest?.("input, textarea")) return;
  const code = e.code;
  if (code === "KeyW" || code === "ArrowUp") walkState.keys.w = true;
  if (code === "KeyS" || code === "ArrowDown") walkState.keys.s = true;
  if (code === "KeyA" || code === "ArrowLeft") walkState.keys.a = true;
  if (code === "KeyD" || code === "ArrowRight") walkState.keys.d = true;
  if (code === "ShiftLeft" || code === "ShiftRight") walkState.keys.shift = true;
  if (code === "KeyQ") {
    e.preventDefault();
    selectNode(activeNodeIdx - 1, true);
  }
  if (code === "KeyE") {
    e.preventDefault();
    selectNode(activeNodeIdx + 1, true);
  }
  if (code === "KeyT") {
    e.preventDefault();
    setCameraMode(camMode === "tour" ? "orbit" : "tour");
  }
  if (code === "KeyH") {
    e.preventDefault();
    setHudHidden(!hudHidden);
  }
  if (code === "KeyG") {
    e.preventDefault();
    setDossierOpen(!dossierOpen);
  }
  if (code === "Escape") {
    if (hudHidden) setHudHidden(false);
    else if (camMode === "walk") setCameraMode("orbit");
  }
});

window.addEventListener("keyup", (e) => {
  const code = e.code;
  if (code === "KeyW" || code === "ArrowUp") walkState.keys.w = false;
  if (code === "KeyS" || code === "ArrowDown") walkState.keys.s = false;
  if (code === "KeyA" || code === "ArrowLeft") walkState.keys.a = false;
  if (code === "KeyD" || code === "ArrowRight") walkState.keys.d = false;
  if (code === "ShiftLeft" || code === "ShiftRight") walkState.keys.shift = false;
});

// Joystick movil en modo Recorrer Anden
if (padBase && padKnob) {
  let padActive = false;
  const updatePad = (e) => {
    const r = padBase.getBoundingClientRect();
    const cx = r.left + r.width * 0.5;
    const cy = r.top + r.height * 0.5;
    const maxR = r.width * 0.36;
    const dx = MathUtils.clamp(e.clientX - cx, -maxR, maxR);
    const dy = MathUtils.clamp(e.clientY - cy, -maxR, maxR);
    walkState.joyX = dx / maxR;
    walkState.joyY = -dy / maxR;
    padKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  };
  padBase.addEventListener("pointerdown", (e) => {
    padActive = true;
    padBase.setPointerCapture?.(e.pointerId);
    updatePad(e);
  });
  padBase.addEventListener("pointermove", (e) => {
    if (padActive) updatePad(e);
  });
  const endPad = () => {
    padActive = false;
    walkState.joyX = 0;
    walkState.joyY = 0;
    padKnob.style.transform = "translate(-50%, -50%)";
  };
  padBase.addEventListener("pointerup", endPad);
  padBase.addEventListener("pointercancel", endPad);
}

// Bucle principal de renderizado
function resize() {
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  const pr = isSoftwareGpu ? 0.72 : Math.min(window.devicePixelRatio || 1, isCoarse ? 1.25 : 1.6);
  renderer.setPixelRatio(pr);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}

let lastT = performance.now();
let stormCooldown = 3.2;
let stormFlash = 0;
let raf = 0;
let softTimer = 0;

function render(now) {
  raf = 0;
  if (document.hidden) return;
  const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
  lastT = now;

  const bands = audioPlaying ? analyzer.sample(dt) : { playing: false, low: 0, mid: 0, high: 0, transient: 0, level: 0 };

  // Tour cinematico automatico
  if (camMode === "tour") {
    orbitState.desiredYaw += dt * 0.22;
    tourTimer += dt;
    if (tourTimer >= 5.2) {
      tourTimer = 0;
      selectNode(activeNodeIdx + 1, true);
    }
  }

  // Actualizacion de camara
  if (camMode === "walk") {
    const moveFwd = (Number(walkState.keys.w) - Number(walkState.keys.s)) + walkState.joyY;
    const moveSide = (Number(walkState.keys.d) - Number(walkState.keys.a)) + walkState.joyX;
    const spd = walkState.keys.shift ? 6.2 : 3.8;
    const fwd = new Vector3(Math.sin(walkState.yaw), 0, Math.cos(walkState.yaw));
    const right = new Vector3(-fwd.z, 0, fwd.x);
    walkState.pos.addScaledVector(fwd, moveFwd * spd * dt);
    walkState.pos.addScaledVector(right, moveSide * spd * dt);
    walkState.pos.x = MathUtils.clamp(walkState.pos.x, -14.5, 14.5);
    walkState.pos.z = MathUtils.clamp(walkState.pos.z, -2.5, 5.2);

    camera.position.lerp(walkState.pos, Math.min(1, dt * 12));
    const lookTarget = walkState.pos
      .clone()
      .add(
        new Vector3(
          Math.sin(walkState.yaw) * Math.cos(walkState.pitch),
          Math.sin(walkState.pitch),
          Math.cos(walkState.yaw) * Math.cos(walkState.pitch)
        )
      );
    camera.lookAt(lookTarget);
  } else {
    const smooth = Math.min(1, dt * 6.5);
    orbitState.target.lerp(orbitState.desiredTarget, smooth);
    orbitState.yaw += (orbitState.desiredYaw - orbitState.yaw) * smooth;
    orbitState.pitch += (orbitState.desiredPitch - orbitState.pitch) * smooth;
    orbitState.dist += (orbitState.desiredDist - orbitState.dist) * smooth;

    const rHoriz = orbitState.dist * Math.cos(orbitState.pitch);
    camera.position.set(
      orbitState.target.x + Math.sin(orbitState.yaw) * rHoriz,
      Math.max(0.75, orbitState.target.y + Math.sin(orbitState.pitch) * orbitState.dist),
      orbitState.target.z + Math.cos(orbitState.yaw) * rHoriz
    );
    camera.lookAt(orbitState.target);
  }

  // Animacion del Tren (ralenti sutil + faros reactivos)
  if (!reduced) {
    trainAnchor.position.y = -0.92 + Math.sin(now * 0.014) * (0.008 + bands.low * 0.014);
  }
  trainHeadlight.intensity = 20 + bands.low * 16 + bands.transient * 10;
  beamMat.opacity = 0.07 + bands.low * 0.08;

  // Fortaleza de Cristal audio-reactiva
  crystalSpireMaterials.forEach((mat, i) => {
    const wave = Math.sin(now * 0.002 + i * 0.9) * 0.08;
    mat.emissiveIntensity = mat.userData.baseEmissive + wave + bands.low * 0.85 + bands.transient * 0.65;
  });
  crystalCoreLight.intensity = 13 + bands.mid * 18 + bands.transient * 12;

  // Totem Meshy (giro + fisica de retroceso elastico + chispas)
  const springK = 34;
  const damp = Math.exp(-dt * 7.8);
  totemRecoilVel.x = (totemRecoilVel.x - totemRecoil.x * springK * dt) * damp;
  totemRecoilVel.y = (totemRecoilVel.y - totemRecoil.y * springK * dt) * damp;
  totemRecoilVel.z = (totemRecoilVel.z - totemRecoil.z * springK * dt) * damp;
  totemRecoil.addScaledVector(totemRecoilVel, dt);
  totemYawVel *= Math.exp(-dt * 4.5);

  totemPivot.rotation.y += (0.28 + totemYawVel + bands.mid * 0.7) * dt;
  totemPivot.position.set(
    totemRecoil.x,
    2.25 + Math.sin(now * 0.0018) * 0.08 + totemRecoil.y,
    totemRecoil.z
  );
  totemSpot.intensity = 17 + bands.low * 18 + sparkLife * 22;

  if (sparkLife > 0) {
    sparkLife = Math.max(0, sparkLife - dt * 1.5);
    for (let i = 0; i < SPARK_COUNT; i += 1) {
      sparkVel[i * 3 + 1] -= dt * 3.2;
      sparkPos[i * 3] += sparkVel[i * 3] * dt;
      sparkPos[i * 3 + 1] += sparkVel[i * 3 + 1] * dt;
      sparkPos[i * 3 + 2] += sparkVel[i * 3 + 2] * dt;
    }
    sparkGeo.attributes.position.needsUpdate = true;
    sparkMat.opacity = sparkLife;
    if (sparkLife <= 0.01) sparkPoints.visible = false;
  }

  // Baliza diegetica y polvo suspendido
  beaconRing.rotation.z += dt * (1.2 + bands.mid * 1.4);
  beaconOuter.rotation.z -= dt * 0.7;
  const bScale = 1 + Math.sin(now * 0.004) * 0.08 + bands.low * 0.16;
  beaconGroup.scale.setScalar(bScale);

  dustPoints.rotation.y += dt * (0.018 + bands.high * 0.04);

  // Relampagos en atmosfera Tormenta Roja
  if (activeAtmosphere === "tormenta") {
    stormCooldown -= dt;
    if (stormCooldown <= 0) {
      stormCooldown = 2.6 + Math.random() * 4.2;
      stormFlash = 3.8;
    }
  }
  stormFlash = Math.max(0, stormFlash - dt * 11);
  stormFlashLight.intensity = stormFlash;

  const renderStart = performance.now();
  renderer.render(scene, camera);
  const renderMs = performance.now() - renderStart;

  if (renderMs > 24 && !isSoftwareGpu) {
    isSoftwareGpu = true;
    renderer.shadowMap.enabled = false;
    renderer.setPixelRatio(0.72);
    renderer.setSize(Math.max(1, window.innerWidth), Math.max(1, window.innerHeight), false);
  }

  if (isSoftwareGpu || renderMs > 24) {
    const yieldMs = Math.max(95, Math.min(220, Math.round(renderMs * 1.6)));
    if (!softTimer) {
      softTimer = window.setTimeout(() => {
        softTimer = 0;
        if (!document.hidden && !raf) raf = requestAnimationFrame(render);
      }, yieldMs);
    }
  } else {
    raf = requestAnimationFrame(render);
  }
}

document.addEventListener("visibilitychange", () => {
  if (!document.hidden && !raf) {
    lastT = performance.now();
    raf = requestAnimationFrame(render);
  }
});

window.addEventListener("resize", resize, { passive: true });
setDossierOpen(dossierOpen);
setAtmosphere("noche");
selectNode(0, true);
resize();
raf = requestAnimationFrame(render);
