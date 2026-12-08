// Estacion 3D · Plataforma 03 de [SIC] — Instalacion Escultorica (Fusion C + B + A).
// 100% Three.js y GLTFLoader vendoreados locales + sic-session.js transversal:
// - (C) Nave museografica chiaroscuro con piso mineral claro PBR (Concrete032),
//       5 haces cenitales volumetricos, crater central de cristales audio-reactivos
//       y 4 grandes lienzos B/N suspendidos por cables con trazos impasto 3D.
// - (B) Falla tectonica roja incandescente cruzada por 6 cables tensores en Re menor
//       (Drop-D) que vibran fisicamente en 3D y suenan al rozarlos o tocarlos,
//       mas tipografia constructivista grabada en la losa y estados SILENCE / SIGNAL / TRACE.
// - (A) Tren en acero carbon mate (sic_rodin_train.glb + PaintedMetal004) cruzado por
//       trazo impasto 3D, las 3 esculturas Meshy (Silence, Signal, Trace) con fragmentos
//       que se expanden al clic, marcadores 3D proyectados [01]-[07] y ficha en papel V08.

import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  Box3,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  ClampToEdgeWrapping,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  ExtrudeGeometry,
  FogExp2,
  Group,
  HemisphereLight,
  IcosahedronGeometry,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  Points,
  PointsMaterial,
  Raycaster,
  RepeatWrapping,
  Scene,
  Shape,
  SRGBColorSpace,
  TextureLoader,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "./vendor/three.module.min.js";
import { GLTFLoader } from "./vendor/GLTFLoader.js";
import { initSicEcosystem, saveLabTransfer } from "./sic-session.js";

const STATION_NODES = [
  {
    id: "plataforma",
    code: "01",
    shortName: "Plataforma 03",
    kicker: "01 / 07 · NAVE MUSEOGRÁFICA",
    title: "PLATAFORMA 03",
    tag: "CONCRETO MINERAL Y LUZ CENITAL · PEREIRA",
    copy: "Andén brutalista en concreto claro suspendido bajo cinco haces teatrales, partido por una falla roja con cables tensores sonoros y flanqueado por el tren y lienzos colgantes.",
    image: "./assets/v17/banda-shuffle-stage.webp",
    trackKey: "mssWhite",
    actionLabel: "Rasguear 6 Cuerdas",
    actionType: "strum",
    labHeadline: "LA IDEA SE VUELVE MATERIA EN LA PLATAFORMA 03.",
    markerPos: [-3.35, 0.28, 2.75],
    target: [1.35, 1.7, -1.9],
    orbit: { yaw: -0.12, pitch: 0.16, dist: 16.2 },
    walkPos: [-0.6, 1.7, 8.6],
  },
  {
    id: "tren",
    code: "02",
    shortName: "Tren e Impasto",
    kicker: "02 / 07 · VÍA IZQUIERDA",
    title: "TREN EN TRÁNSITO",
    tag: "ACERO CARBÓN MATE · CORTE BERMELLÓN",
    copy: "Locomotora brutalista detenida en la trinchera ferroviaria izquierda, atravesada por un golpe escultórico de acrílico rojo espeso que rompe la simetría industrial.",
    image: "./assets/v17/live-stage-red-960.webp",
    trackKey: "animal",
    actionLabel: "Impulsar Locomotora",
    actionType: "train",
    labHeadline: "EL TREN NO SE DETIENE: CRUZA ENTRE EL SILENCIO Y EL IMPACTO.",
    markerPos: [-5.6, 2.25, -1.6],
    target: [-5.7, 1.15, -1.8],
    orbit: { yaw: 0.64, pitch: 0.17, dist: 8.2 },
    walkPos: [-3.6, 1.7, 1.4],
  },
  {
    id: "cristal",
    code: "03",
    shortName: "Cráter de Cristal",
    kicker: "03 / 07 · NÚCLEO AUDIO-REACTIVO",
    title: "CRÁTER DE CRISTAL",
    tag: "OBSIDIANA Y FILO ROJO · 3 BANDAS",
    copy: "Dieciocho agujas minerales emergen del concreto fracturado en primer plano. Al reproducir cualquier canción de [SIC], refractan el bombo, el bajo y la tarola en tiempo real.",
    image: "./assets/v17/kvs17-altb-impasto.webp",
    trackKey: "uroboros",
    actionLabel: "Detonar Pulso",
    actionType: "crater",
    labHeadline: "FRECUENCIAS CONGELADAS EN OBSIDIANA Y BERMELLÓN.",
    markerPos: [-0.25, 1.48, 3.25],
    target: [-0.35, 1.1, 3.1],
    orbit: { yaw: -0.32, pitch: 0.22, dist: 6.1 },
    walkPos: [-1.8, 1.7, 6.6],
  },
  {
    id: "signal",
    code: "04",
    shortName: "Gesto: Signal",
    kicker: "04 / 07 · FOCO CENTRAL",
    title: "GESTO: SIGNAL",
    tag: "ESCULTURA EN PIGMENTO ROJO · EXPANDIBLE",
    copy: "Pieza escultórica central bajo el haz cenital de fuga. Toca la escultura o el botón inferior para separar radialmente sus fragmentos orbitales en el espacio.",
    image: "./assets/v17/plate-03-signal-static.webp",
    trackKey: "mssWhite",
    actionLabel: "Expandir Fragmentos",
    actionType: "expand-signal",
    labHeadline: "CUANDO LA INTENCIÓN TOCA MATERIA APARECE LA SEÑAL.",
    markerPos: [-0.2, 3.1, -5.6],
    target: [-0.2, 1.85, -5.6],
    orbit: { yaw: 0.16, pitch: 0.12, dist: 5.6 },
    walkPos: [-0.4, 1.7, -1.8],
  },
  {
    id: "falla",
    code: "05",
    shortName: "Falla y Cuerdas",
    kicker: "05 / 07 · TENSIÓN TECTÓNICA",
    title: "FALLA Y 6 CUERDAS",
    tag: "ACORDE DROP-D INTERACTIVO",
    copy: "Una grieta roja parte el andén en dos placas. Seis cables de acero tensados sobre el abismo vibran físicamente y disparan notas en Re menor al rozarlos con el puntero.",
    image: "./assets/v17/live-francisco-bajo-960.webp",
    trackKey: "sabesBien",
    actionLabel: "Rasguear 6 Cuerdas",
    actionType: "strum",
    labHeadline: "SEIS CABLES TENSADOS SOBRE LA FALLA ABIERTA.",
    markerPos: [2.5, 2.6, -1.1],
    target: [2.3, 1.45, -1.2],
    orbit: { yaw: -0.48, pitch: 0.16, dist: 6.6 },
    walkPos: [0.4, 1.7, 2.2],
  },
  {
    id: "lienzos",
    code: "06",
    shortName: "Lienzos Colgados",
    kicker: "06 / 07 · GALERÍA SUSPENDIDA",
    title: "BASTIDORES EN VUELO",
    tag: "PLATA GELATINA E IMPASTO 3D",
    copy: "Cuatro lienzos monumentales colgados de cables de acero muestran a Francisco, Juan Pablo, Daniel y el trío en directo, intervenidos por trazos tridimensionales de pintura roja.",
    image: "./assets/v17/trace-dmp06423-960.webp",
    trackKey: "desdeSol",
    actionLabel: "Oscilar Bastidores",
    actionType: "sway",
    labHeadline: "TRES FUNCIONES. UN MISMO PULSO COLGADO EN EL VACÍO.",
    markerPos: [4.6, 3.7, -1.4],
    target: [4.5, 2.35, -1.5],
    orbit: { yaw: -1.02, pitch: 0.07, dist: 6.4 },
    walkPos: [2.8, 1.7, 1.6],
  },
  {
    id: "silence",
    code: "07",
    shortName: "Silence y Trace",
    kicker: "07 / 07 · TERRAZA DE YESO Y ARCHIVO",
    title: "SILENCE & TRACE",
    tag: "YESO POROSO, BASALTO Y CASSETTES",
    copy: "Las esculturas de latencia en yeso hueso y memoria erosionada en basalto dialogan con el banco de cassettes magnéticos de Al Revés y Ambiguous.",
    image: "./assets/v17/plate-01-silence-speaks.webp",
    trackKey: "alReves",
    actionLabel: "Expandir Materia",
    actionType: "expand-all",
    labHeadline: "EL VACÍO CONTIENE TODAS LAS POSIBILIDADES ANTES DEL RUIDO.",
    markerPos: [-3.1, 2.75, -2.4],
    target: [-2.95, 1.65, -2.8],
    orbit: { yaw: 0.56, pitch: 0.15, dist: 6.0 },
    walkPos: [-2.2, 1.7, 0.8],
  },
];

const KVS_SPATIAL_STATES = {
  signal: {
    sky: 0x070707,
    fogDensity: 0.026,
    hemiSky: 0xf3f1eb,
    hemiGround: 0x161412,
    hemiInt: 0.72,
    keyColor: 0xfffaf2,
    keyInt: 2.15,
    faultInt: 26,
    coneOpacity: 0.15,
    slabLeftColor: 0xe6e2d8,
    slabRightColor: 0xc5c0b6,
    navTone: "dark",
    autoSpread: 0,
  },
  silence: {
    sky: 0xe9e5dc,
    fogDensity: 0.019,
    hemiSky: 0xffffff,
    hemiGround: 0xd8d3c8,
    hemiInt: 1.75,
    keyColor: 0xffffff,
    keyInt: 2.35,
    faultInt: 14,
    coneOpacity: 0.05,
    slabLeftColor: 0xf4f2ec,
    slabRightColor: 0xeae6dd,
    navTone: "paper",
    autoSpread: 0.12,
  },
  trace: {
    sky: 0x0b0d10,
    fogDensity: 0.029,
    hemiSky: 0xd9e2ec,
    hemiGround: 0x101214,
    hemiInt: 0.88,
    keyColor: 0xe4ecf5,
    keyInt: 1.85,
    faultInt: 20,
    coneOpacity: 0.12,
    slabLeftColor: 0xd8d5ce,
    slabRightColor: 0x9e9b95,
    navTone: "dark",
    autoSpread: 0.52,
  },
};

const canvas = document.getElementById("universe-canvas");
const loaderOverlay = document.getElementById("uni-loader");
const loaderPct = document.getElementById("uni-loader-pct");
const loaderMsg = document.getElementById("uni-loader-msg");
const markersLayer = document.getElementById("uni-markers-layer");
const monographEl = document.getElementById("uni-monograph");
const compassHost = document.getElementById("uni-compact-compass");
const statusEl = document.getElementById("uni-status");

const nodeKickerEl = document.getElementById("uni-node-kicker");
const nodeTitleEl = document.getElementById("uni-node-title");
const nodeImgEl = document.getElementById("uni-node-img");
const nodeTagEl = document.getElementById("uni-node-tag");
const nodeCopyEl = document.getElementById("uni-node-copy");
const nodePlayBtn = document.getElementById("uni-node-play");
const nodeInteractBtn = document.getElementById("uni-node-interact");
const nodeLabLink = document.getElementById("uni-node-lab-link");

const prevBtn = document.getElementById("uni-prev-btn");
const nextBtn = document.getElementById("uni-next-btn");
const closeMonographBtn = document.getElementById("uni-close-monograph");
const toggleMonographBtn = document.getElementById("uni-toggle-monograph");
const mobileFichaBtn = document.getElementById("uni-mobile-ficha-btn");
const toggleHudBtn = document.getElementById("uni-toggle-hud");
const hudFabBtn = document.getElementById("uni-hud-fab");
const resetCamBtn = document.getElementById("uni-reset-cam");

const camModeBtns = Array.from(document.querySelectorAll("[data-cam-mode]"));
const kvsStateBtns = Array.from(document.querySelectorAll("[data-station-kvs]"));

const padBase = document.getElementById("uni-pad-base");
const padKnob = document.getElementById("uni-pad-knob");

const session = initSicEcosystem({
  page: "estacion",
  onTrackChange() {
    syncMonographPlayLabel();
  },
  onPlayStateChange() {
    syncMonographPlayLabel();
  },
});

let activeNodeIndex = 0;

function syncMonographPlayLabel() {
  const node = STATION_NODES[activeNodeIndex] || STATION_NODES[0];
  if (!nodePlayBtn) return;
  const activeTrack = session.getActiveTrack();
  const isThisPlaying = !session.audio.paused && activeTrack.key === node.trackKey;
  const nodeTrackObj = session.catalog.find((t) => t.key === node.trackKey) || activeTrack;
  nodePlayBtn.textContent = isThisPlaying
    ? `Pausar · ${nodeTrackObj.title}`
    : `Escuchar Señal · ${nodeTrackObj.title}`;
}

function createFloorTypographyTexture() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 512;
  const g = c.getContext("2d");
  if (g) {
    g.clearRect(0, 0, c.width, c.height);
    g.fillStyle = "rgba(9, 9, 9, 0.86)";
    g.font = '700 132px "Anton", Impact, sans-serif';
    g.textAlign = "left";
    g.textBaseline = "top";
    g.fillText("LA IDEA", 36, 36);
    g.fillText("SE VUELVE", 36, 174);
    g.fillText("MATERIA.", 36, 312);
    g.fillStyle = "#D21F2B";
    g.fillRect(545, 412, 68, 16);
  }
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

function createSpotlightConeTexture() {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 256;
  const g = c.getContext("2d");
  if (g) {
    const grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, "rgba(255, 255, 255, 0.85)");
    grad.addColorStop(0.35, "rgba(248, 246, 240, 0.36)");
    grad.addColorStop(0.85, "rgba(243, 241, 235, 0.08)");
    grad.addColorStop(1, "rgba(243, 241, 235, 0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 256);
  }
  return new CanvasTexture(c);
}

function createImpastoSlashGeometry(length = 2.1, width = 0.42, thickness = 0.085) {
  const sh = new Shape();
  const hl = length * 0.5;
  const hw = width * 0.5;
  sh.moveTo(-hl, -hw * 0.65);
  sh.quadraticCurveTo(-hl * 0.15, hw * 1.15, hl, hw * 0.45);
  sh.lineTo(hl * 0.88, -hw * 0.95);
  sh.quadraticCurveTo(0, -hw * 0.35, -hl, -hw * 0.65);
  sh.closePath();
  const geo = new ExtrudeGeometry(sh, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: thickness * 0.35,
    bevelSize: thickness * 0.3,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

if (canvas) {
  bootStation(canvas);
}

function bootStation(canvasEl) {
  let renderer = null;
  try {
    renderer = new WebGLRenderer({
      canvas: canvasEl,
      antialias: window.innerWidth > 860,
      alpha: false,
      powerPreference: "high-performance",
    });
  } catch {
    if (loaderMsg) loaderMsg.textContent = "WebGL no disponible en este dispositivo.";
    return;
  }

  let softwarePacing = false;
  try {
    const gl = renderer.getContext();
    const dbg = gl.getExtension("WEBGL_debug_renderer_info");
    const rName = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || "") : "";
    softwarePacing = /swiftshader|llvmpipe|software/i.test(rName);
  } catch {
    softwarePacing = false;
  }

  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.setPixelRatio(softwarePacing ? 0.78 : Math.min(window.devicePixelRatio || 1, 1.65));

  const scene = new Scene();
  const initState = KVS_SPATIAL_STATES.signal;
  scene.background = new Color(initState.sky);
  scene.fog = new FogExp2(initState.sky, initState.fogDensity);

  const camera = new PerspectiveCamera(42, window.innerWidth / Math.max(1, window.innerHeight), 0.15, 110);

  // Esquema luminico eficiente de instalacion artistica (3 luces reales + conos volumetricos)
  const hemiLight = new HemisphereLight(initState.hemiSky, initState.hemiGround, initState.hemiInt);
  scene.add(hemiLight);

  const keyLight = new DirectionalLight(initState.keyColor, initState.keyInt);
  keyLight.position.set(-5.5, 12.5, 7.5);
  scene.add(keyLight);

  const faultLight = new PointLight(0xd21f2b, initState.faultInt, 16, 1.5);
  faultLight.position.set(1.75, 0.8, -0.8);
  scene.add(faultLight);

  // Luz rasante lateral fria para esculpir el volumen de la locomotora izquierda contra el vacio
  const trainRimLight = new DirectionalLight(0xe6edf7, 1.45);
  trainRimLight.position.set(-11.5, 6.8, 3.8);
  scene.add(trainRimLight);

  // Texturas PBR locales (Concrete032 + PaintedMetal004 + Bark007)
  const texLoader = new TextureLoader();
  const concreteNormal = texLoader.load("./assets/textures/Concrete032/Concrete032_1K-JPG_NormalGL.jpg");
  const concreteRough = texLoader.load("./assets/textures/Concrete032/Concrete032_1K-JPG_Roughness.jpg");
  [concreteNormal, concreteRough].forEach((t) => {
    t.wrapS = RepeatWrapping;
    t.wrapT = RepeatWrapping;
    t.repeat.set(4, 14);
  });

  const metalNormal = texLoader.load("./assets/textures/PaintedMetal004/PaintedMetal004_1K-JPG_NormalGL.jpg");
  const metalRough = texLoader.load("./assets/textures/PaintedMetal004/PaintedMetal004_1K-JPG_Roughness.jpg");
  [metalNormal, metalRough].forEach((t) => {
    t.wrapS = RepeatWrapping;
    t.wrapT = RepeatWrapping;
    t.repeat.set(2, 2);
  });

  const barkNormal = texLoader.load("./assets/textures/Bark007/Bark007_1K-JPG_NormalGL.jpg");

  // Materiales escultorico-pictoricos principales
  const slabLeftMat = new MeshStandardMaterial({
    color: initState.slabLeftColor,
    roughness: 0.86,
    metalness: 0.04,
    normalMap: concreteNormal,
    normalScale: new Vector2(0.45, 0.45),
    roughnessMap: concreteRough,
  });

  const slabRightMat = new MeshStandardMaterial({
    color: initState.slabRightColor,
    roughness: 0.78,
    metalness: 0.08,
    normalMap: concreteNormal,
    normalScale: new Vector2(0.55, 0.55),
    roughnessMap: concreteRough,
  });

  const darkSteelMat = new MeshStandardMaterial({
    color: 0x1a1918,
    roughness: 0.48,
    metalness: 0.62,
    normalMap: metalNormal,
    roughnessMap: metalRough,
  });

  // Grafito satinado para que el cuerpo de la locomotora refleje la luz cenital y rasante sin envMap HDRI
  const trainGraphiteMat = new MeshStandardMaterial({
    color: 0x45423e,
    roughness: 0.4,
    metalness: 0.16,
    normalMap: metalNormal,
    normalScale: new Vector2(0.65, 0.65),
  });

  const railChromeMat = new MeshStandardMaterial({
    color: 0xb9b6b0,
    roughness: 0.24,
    metalness: 0.88,
  });

  const crimsonImpastoMat = new MeshStandardMaterial({
    color: 0xc91822,
    emissive: 0x3b0306,
    emissiveIntensity: 0.35,
    roughness: 0.32,
    metalness: 0.08,
  });

  const crimsonTrainSlashMat = new MeshStandardMaterial({
    color: 0xd91e2a,
    emissive: 0x6a060c,
    emissiveIntensity: 0.64,
    roughness: 0.28,
    metalness: 0.06,
  });

  const obsidianCrystalMat = new MeshStandardMaterial({
    color: 0x141212,
    emissive: 0x2a0204,
    emissiveIntensity: 0.32,
    roughness: 0.22,
    metalness: 0.58,
    flatShading: true,
  });

  const interactiveTargets = [];
  const registerNodeHit = (obj, nodeIdx, extra = {}) => {
    obj.userData = { ...obj.userData, nodeIdx, ...extra };
    interactiveTargets.push(obj);
  };

  /* ========================================================================
     1. ANDEN TECTONICO DIVIDIDO POR FALLA ROJA + TIPOGRAFIA EN LOSA (B + C)
     ======================================================================== */
  const leftSlab = new Mesh(new BoxGeometry(5.8, 1.35, 28), slabLeftMat);
  leftSlab.position.set(-1.75, -0.675, -2.5);
  scene.add(leftSlab);

  // Bordillo tactil de anden junto a la trinchera ferroviaria izquierda
  const leftCurb = new Mesh(new BoxGeometry(0.34, 0.22, 28), slabLeftMat);
  leftCurb.position.set(-4.48, 0.11, -2.5);
  scene.add(leftCurb);

  const rightSlab = new Mesh(new BoxGeometry(3.2, 1.35, 28), slabRightMat);
  rightSlab.position.set(3.9, -0.675, -2.5);
  scene.add(rightSlab);

  // Bordes quebrados a lo largo de la grieta tectonica (x = 1.15 .. 2.3)
  const faultLipGeo = new BoxGeometry(0.32, 1.38, 1.45);
  for (let i = 0; i < 16; i += 1) {
    const fz = -13.5 + i * 1.55;
    const jagL = new Mesh(faultLipGeo, slabLeftMat);
    jagL.position.set(1.18 + Math.sin(i * 1.7) * 0.14, -0.68, fz);
    jagL.rotation.y = Math.sin(i * 2.3) * 0.28;
    scene.add(jagL);

    const jagR = new Mesh(faultLipGeo, slabRightMat);
    jagR.position.set(2.26 + Math.cos(i * 1.9) * 0.14, -0.68, fz);
    jagR.rotation.y = -Math.cos(i * 2.1) * 0.28;
    scene.add(jagR);
  }

  // Magma / nucleo luminoso bermellon en el fondo de la falla
  const faultCoreMat = new MeshBasicMaterial({ color: 0xd21f2b });
  const faultCore = new Mesh(new PlaneGeometry(1.35, 27.5), faultCoreMat);
  faultCore.rotation.x = -Math.PI * 0.5;
  faultCore.position.set(1.72, -1.24, -2.5);
  scene.add(faultCore);

  // Tipografia constructivista grabada directamente sobre la losa blanca libre de HUD inferior (Propuesta B)
  const floorTypePlane = new Mesh(
    new PlaneGeometry(3.7, 1.85),
    new MeshBasicMaterial({
      map: createFloorTypographyTexture(),
      transparent: true,
      depthWrite: false,
    })
  );
  floorTypePlane.rotation.x = -Math.PI * 0.5;
  floorTypePlane.position.set(-2.15, 0.015, 1.75);
  scene.add(floorTypePlane);

  /* ========================================================================
     2. VIAS FERROVIARIAS PARALELAS + TREN EN ACERO MATE E IMPASTO 3D (C + A)
     ======================================================================== */
  const buildTrackTrench = (centerX) => {
    const bed = new Mesh(
      new BoxGeometry(3.4, 0.2, 32),
      new MeshStandardMaterial({ color: 0x111010, roughness: 0.92 })
    );
    bed.position.set(centerX, -0.96, -2.5);
    scene.add(bed);

    [-0.68, 0.68].forEach((offset) => {
      const rail = new Mesh(new BoxGeometry(0.09, 0.14, 32), railChromeMat);
      rail.position.set(centerX + offset, -0.82, -2.5);
      scene.add(rail);
    });

    const sleeperGeo = new BoxGeometry(2.1, 0.08, 0.24);
    const sleeperMat = new MeshStandardMaterial({ color: 0x22201e, roughness: 0.88 });
    for (let z = -17; z <= 12; z += 0.95) {
      const sl = new Mesh(sleeperGeo, sleeperMat);
      sl.position.set(centerX, -0.87, z);
      scene.add(sl);
    }
  };

  buildTrackTrench(-6.35);
  buildTrackTrench(7.15);

  // Grupo del Tren 3D + Trazo Impasto Rojo Escultorico (Propuestas A y C)
  const trainGroup = new Group();
  trainGroup.position.set(-6.35, -0.8, -1.8);
  scene.add(trainGroup);

  // Silueta base inmediata mientras carga sic_rodin_train.glb
  const trainFallback = new Mesh(new BoxGeometry(2.45, 2.55, 10.2), trainGraphiteMat);
  trainFallback.position.y = 1.32;
  trainGroup.add(trainFallback);

  // Brochazo escultorico 3D de acrilico bermellon cruzando el lomo del tren (Propuesta A)
  const trainSlash = new Mesh(createImpastoSlashGeometry(4.6, 0.96, 0.18), crimsonTrainSlashMat);
  trainSlash.position.set(0.62, 2.36, 0.55);
  trainSlash.rotation.set(0.36, 0.54, -0.42);
  trainGroup.add(trainSlash);
  registerNodeHit(trainSlash, 1);

  const trainHitBox = new Mesh(
    new BoxGeometry(2.9, 3.1, 10.6),
    new MeshBasicMaterial({ visible: false })
  );
  trainHitBox.position.y = 1.5;
  trainGroup.add(trainHitBox);
  registerNodeHit(trainHitBox, 1);

  const gltfLoader = new GLTFLoader();
  let loadedModels = 0;
  const totalModels = 4;
  const markAssetLoaded = (label) => {
    loadedModels += 1;
    if (loaderPct) loaderPct.textContent = `ENSAMBLANDO · ${Math.round((loadedModels / totalModels) * 100)}%`;
    if (loaderMsg && label) loaderMsg.textContent = label;
    if (loadedModels >= totalModels) {
      loaderOverlay?.classList.add("is-done");
      document.body.dataset.universeReady = "true";
    }
  };

  window.setTimeout(() => {
    loaderOverlay?.classList.add("is-done");
    document.body.dataset.universeReady = "true";
  }, 2400);

  gltfLoader.load(
    "./assets/sic_rodin_train.glb",
    (gltf) => {
      const model = gltf.scene;
      model.traverse((ch) => {
        if (ch.isMesh) {
          ch.material = trainGraphiteMat;
        }
      });
      const box = new Box3().setFromObject(model);
      const size = new Vector3();
      const center = new Vector3();
      box.getSize(size);
      box.getCenter(center);

      // Alinear eje mayor del tren con la via Z
      if (size.x > size.z) {
        model.rotation.y = Math.PI * 0.5;
        box.setFromObject(model);
        box.getSize(size);
        box.getCenter(center);
      }
      const scale = 10.8 / Math.max(size.z, size.x, 0.01);
      model.scale.multiplyScalar(scale);
      box.setFromObject(model);
      box.getCenter(center);
      model.position.set(-center.x, -box.min.y, -center.z);
      trainFallback.visible = false;
      trainGroup.add(model);
      markAssetLoaded("Locomotora en acero carbón montada en vía...");
    },
    undefined,
    () => markAssetLoaded()
  );

  /* ========================================================================
     3. CRATER CENTRAL DE CRISTALES OBSIDIANA / BERMELLON AUDIO-REACTIVOS (C)
     ======================================================================== */
  const craterGroup = new Group();
  craterGroup.position.set(-0.35, 0.01, 3.1);
  scene.add(craterGroup);

  const craterBase = new Mesh(
    new CircleGeometry(1.55, 24),
    new MeshStandardMaterial({ color: 0x0c0b0b, roughness: 0.92 })
  );
  craterBase.rotation.x = -Math.PI * 0.5;
  craterGroup.add(craterBase);

  const crystalSpires = [];
  for (let i = 0; i < 18; i += 1) {
    const ring = i < 6 ? 0.34 : 0.82 + (i % 3) * 0.22;
    const ang = (i / 18) * Math.PI * 2 + (i % 2) * 0.18;
    const h = i < 6 ? 1.55 + (i % 3) * 0.32 : 0.95 + (i % 4) * 0.26;
    const r = i < 6 ? 0.21 : 0.15;
    const geo = new ConeGeometry(r, h, 5);
    geo.translate(0, h * 0.46, 0);
    const mat = i % 4 === 0 ? crimsonImpastoMat : obsidianCrystalMat;
    const spire = new Mesh(geo, mat);
    spire.position.set(Math.cos(ang) * ring, -0.06, Math.sin(ang) * ring);
    spire.rotation.z = -Math.cos(ang) * (i < 6 ? 0.18 : 0.44);
    spire.rotation.x = Math.sin(ang) * (i < 6 ? 0.18 : 0.44);
    spire.rotation.y = ang;
    spire.userData = { baseScaleY: 1, band: i % 3 };
    craterGroup.add(spire);
    crystalSpires.push(spire);
    registerNodeHit(spire, 2);
  }

  /* ========================================================================
     4. SEIS CABLES TENSORES INTERACTIVOS SOBRE LA FALLA (DROP-D · PROPUESTA B)
     ======================================================================== */
  const gantryPostMat = darkSteelMat;
  const gantryBeam = new Mesh(new BoxGeometry(0.24, 0.24, 8.2), gantryPostMat);
  gantryBeam.position.set(5.25, 4.75, -1.8);
  scene.add(gantryBeam);

  [-5.6, 2.0].forEach((gz) => {
    const col = new Mesh(new BoxGeometry(0.22, 5.0, 0.22), gantryPostMat);
    col.position.set(5.25, 2.4, gz);
    scene.add(col);
  });

  const SEGMENTS = 20;
  const faultCables = [];
  const cableHitMeshes = [];

  for (let c = 0; c < 6; c += 1) {
    const zPos = 1.4 - c * 1.05;
    const start = new Vector3(1.68, -0.85, zPos);
    const end = new Vector3(5.22, 4.68, zPos - 0.55);

    const positions = new Float32Array((SEGMENTS + 1) * 3);
    const cableGeo = new BufferGeometry();
    cableGeo.setAttribute("position", new BufferAttribute(positions, 3));

    // Malla tubular ligera de 4 caras actualizada por vertices en vibracion
    const ribbonPos = new Float32Array(SEGMENTS * 6 * 3);
    const ribbonGeo = new BufferGeometry();
    ribbonGeo.setAttribute("position", new BufferAttribute(ribbonPos, 3));
    const ribbonMat = new MeshBasicMaterial({
      color: 0xd21f2b,
      side: DoubleSide,
    });
    const ribbonMesh = new Mesh(ribbonGeo, ribbonMat);
    scene.add(ribbonMesh);

    // Cilindro invisible amplio para facilitar raycast de hover/rasgueo
    const mid = start.clone().add(end).multiplyScalar(0.5);
    const len = start.distanceTo(end);
    const hitCyl = new Mesh(
      new CylinderGeometry(0.24, 0.24, len, 6),
      new MeshBasicMaterial({ visible: false })
    );
    hitCyl.position.copy(mid);
    hitCyl.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), end.clone().sub(start).normalize());
    hitCyl.userData = { cableIndex: c, nodeIdx: 4 };
    scene.add(hitCyl);
    cableHitMeshes.push(hitCyl);
    interactiveTargets.push(hitCyl);

    faultCables.push({
      index: c,
      start,
      end,
      ribbonGeo,
      ribbonMat,
      amp: 0,
      phase: c * 0.9,
      lastPluck: 0,
    });
  }

  function updateCableGeometry(cable, timeSec) {
    const arr = cable.ribbonGeo.attributes.position.array;
    const thick = 0.022 + cable.amp * 0.022;
    let ptr = 0;

    const ptAt = (idx) => {
      const u = idx / SEGMENTS;
      const p = new Vector3().lerpVectors(cable.start, cable.end, u);
      if (cable.amp > 0.002) {
        const wave = Math.sin(u * Math.PI) * Math.sin(timeSec * (28 + cable.index * 5) + cable.phase);
        p.x += wave * cable.amp * 0.22;
        p.z += wave * cable.amp * 0.16;
      }
      return p;
    };

    for (let s = 0; s < SEGMENTS; s += 1) {
      const p0 = ptAt(s);
      const p1 = ptAt(s + 1);

      // Dos triangulos formando cinta gruesa visible desde cualquier angulo
      const a0 = [p0.x, p0.y - thick, p0.z];
      const b0 = [p0.x, p0.y + thick, p0.z];
      const a1 = [p1.x, p1.y - thick, p1.z];
      const b1 = [p1.x, p1.y + thick, p1.z];

      const tris = [a0, b0, a1, b0, b1, a1];
      for (const v of tris) {
        arr[ptr++] = v[0];
        arr[ptr++] = v[1];
        arr[ptr++] = v[2];
      }
    }
    cable.ribbonGeo.attributes.position.needsUpdate = true;
  }

  faultCables.forEach((cb) => updateCableGeometry(cb, 0));

  function pluckCable(idx, power = 0.92, reportStatus = false) {
    const cb = faultCables[idx];
    if (!cb) return;
    const now = performance.now();
    if (now - cb.lastPluck < 95) return;
    cb.lastPluck = now;
    cb.amp = Math.max(cb.amp, power);
    cb.ribbonMat.color.setHex(0xff424e);
    session.enableSfxNow();
    session.sfx.playCablePluck(idx, power);
    if (reportStatus && statusEl) {
      statusEl.textContent = `Cuerda 0${idx + 1} en Re menor (Drop-D) pulsada sobre la falla tectónica.`;
    }
  }

  function strumAllCables() {
    faultCables.forEach((_, idx) => {
      window.setTimeout(() => pluckCable(idx, 0.95), idx * 65);
    });
    if (statusEl) statusEl.textContent = "Acorde Drop-D rasgueado sobre los 6 cables de la falla tectónica.";
  }

  /* ========================================================================
     5. CUATRO GRANDES LIENZOS B/N COLGADOS CON TRAZOS IMPASTO 3D (PROPUESTA C)
     ======================================================================== */
  const HANGING_SPECS = [
    { z: 3.4, photo: "./assets/v17/live-francisco-bajo-960.webp", slashRot: -0.58 },
    { z: 0.1, photo: "./assets/v17/live-juan-ataque-760.webp", slashRot: 0.46 },
    { z: -3.2, photo: "./assets/v17/kvs17-silence-portrait.webp", slashRot: -0.52 },
    { z: -6.5, photo: "./assets/v17/banda-shuffle-stage.webp", slashRot: 0.38 },
  ];

  const hangingFrames = [];
  const wireMat = new MeshBasicMaterial({ color: 0x6e6a64 });

  HANGING_SPECS.forEach((spec, idx) => {
    const pivot = new Group();
    pivot.position.set(4.65, 9.8, spec.z);
    scene.add(pivot);

    // Dos cables verticales de acero desde el techo hasta el bastidor
    [-0.85, 0.85].forEach((wz) => {
      const wire = new Mesh(new CylinderGeometry(0.01, 0.01, 5.8, 4), wireMat);
      wire.position.set(0, -2.9, wz);
      pivot.add(wire);
    });

    const boardGroup = new Group();
    boardGroup.position.set(0, -6.95, 0);
    boardGroup.rotation.y = -Math.PI * 0.5 - 0.08;
    pivot.add(boardGroup);

    const backing = new Mesh(
      new BoxGeometry(2.35, 3.05, 0.08),
      new MeshStandardMaterial({ color: 0x111010, roughness: 0.82 })
    );
    boardGroup.add(backing);

    const photoTex = texLoader.load(spec.photo);
    photoTex.colorSpace = SRGBColorSpace;
    const artPlane = new Mesh(
      new PlaneGeometry(2.22, 2.92),
      new MeshStandardMaterial({
        map: photoTex,
        roughness: 0.68,
        metalness: 0.04,
      })
    );
    artPlane.position.z = 0.046;
    boardGroup.add(artPlane);

    // Brochazo impasto rojo 3D en relieve flotando frente al lienzo colgado (Propuesta C)
    const slashMesh = new Mesh(createImpastoSlashGeometry(2.45, 0.44, 0.09), crimsonImpastoMat);
    slashMesh.position.set(0, -0.05, 0.11);
    slashMesh.rotation.z = spec.slashRot;
    boardGroup.add(slashMesh);

    registerNodeHit(backing, 5);
    registerNodeHit(artPlane, 5);
    registerNodeHit(slashMesh, 5);

    hangingFrames.push({
      pivot,
      phase: idx * 1.2,
      swayBoost: 0,
    });
  });

  /* ========================================================================
     6. CINCO HACES CENITALES VOLUMETRICOS TEATRALES (PROPUESTA C)
     ======================================================================== */
  const coneTex = createSpotlightConeTexture();
  const coneMat = new MeshBasicMaterial({
    map: coneTex,
    transparent: true,
    opacity: initState.coneOpacity,
    blending: AdditiveBlending,
    side: DoubleSide,
    depthWrite: false,
  });

  const SPOT_POSITIONS = [
    [-0.35, 3.1, 2.3],   // Sobre el Crater de Cristal
    [-0.2, -5.6, 2.1],   // Sobre Gesto: Signal al fondo
    [-5.4, -1.5, 2.5],   // Sobre el Tren e Impasto
    [4.2, -1.5, 2.4],    // Sobre los Lienzos Colgados
    [-3.0, -2.5, 1.9],   // Sobre Gesto: Silence
  ];

  const poolMat = new MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.09,
    depthWrite: false,
  });

  SPOT_POSITIONS.forEach(([sx, sz, radius]) => {
    const coneH = 10.6;
    const cone = new Mesh(new ConeGeometry(radius, coneH, 20, 1, true), coneMat);
    cone.position.set(sx, coneH * 0.5, sz);
    scene.add(cone);

    const lampDot = new Mesh(
      new CircleGeometry(0.22, 12),
      new MeshBasicMaterial({ color: 0xfffaf0, side: DoubleSide })
    );
    lampDot.rotation.x = Math.PI * 0.5;
    lampDot.position.set(sx, coneH - 0.05, sz);
    scene.add(lampDot);

    const pool = new Mesh(new CircleGeometry(radius * 0.92, 20), poolMat);
    pool.rotation.x = -Math.PI * 0.5;
    pool.position.set(sx, 0.014, sz);
    scene.add(pool);
  });

  /* ========================================================================
     7. TRIADA ESCULTORICA MESHY (SIGNAL · SILENCE · TRACE) CON EXPANSION 3D
     ======================================================================== */
  const plasterMat = new MeshStandardMaterial({
    color: 0xf1eee6,
    roughness: 0.88,
    metalness: 0.02,
    normalMap: concreteNormal,
  });

  const signalPigmentMat = new MeshStandardMaterial({
    color: 0xc61720,
    emissive: 0x3b0205,
    emissiveIntensity: 0.34,
    roughness: 0.36,
    metalness: 0.08,
  });

  const traceBasaltMat = new MeshStandardMaterial({
    color: 0x191817,
    roughness: 0.68,
    metalness: 0.22,
    normalMap: barkNormal,
  });

  const sculptures = {};

  function buildExpandableSculpture({
    key,
    glbUrl,
    pos,
    plinthColor,
    material,
    shardMatA,
    shardMatB,
    nodeIdx,
    targetHeight = 2.35,
  }) {
    const root = new Group();
    root.position.set(...pos);
    scene.add(root);

    // Pedestal museografico limpio
    const plinth = new Mesh(
      new BoxGeometry(1.35, 0.36, 1.35),
      new MeshStandardMaterial({ color: plinthColor, roughness: 0.78 })
    );
    plinth.position.y = 0.18;
    root.add(plinth);

    const bodyPivot = new Group();
    bodyPivot.position.y = 1.55;
    root.add(bodyPivot);

    const fallback = new Mesh(new IcosahedronGeometry(0.75, 1), material);
    bodyPivot.add(fallback);

    // Fragmentos satelite que se separan radialmente al expandir la obra
    const shards = [];
    const shardGeo = new IcosahedronGeometry(0.16, 0);
    for (let i = 0; i < 10; i += 1) {
      const theta = (i / 10) * Math.PI * 2;
      const phi = -0.5 + (i % 4) * 0.36;
      const dir = new Vector3(
        Math.cos(theta) * Math.cos(phi),
        Math.sin(phi) + 0.15,
        Math.sin(theta) * Math.cos(phi)
      ).normalize();

      const sm = new Mesh(shardGeo, i % 3 === 0 ? shardMatB : shardMatA);
      sm.scale.set(1.2, 0.55 + (i % 3) * 0.25, 0.85);
      sm.rotation.set(i * 0.7, i * 1.1, i * 0.4);
      sm.position.copy(dir).multiplyScalar(0.55);
      sm.userData = { dir, baseDist: 0.55 + (i % 3) * 0.12 };
      bodyPivot.add(sm);
      shards.push(sm);
    }

    const hitSphere = new Mesh(
      new IcosahedronGeometry(1.35, 1),
      new MeshBasicMaterial({ visible: false })
    );
    bodyPivot.add(hitSphere);
    registerNodeHit(hitSphere, nodeIdx, { sculptureKey: key });

    const entry = {
      key,
      root,
      bodyPivot,
      shards,
      expanded: false,
      spread: 0,
      recoil: 0,
    };
    sculptures[key] = entry;

    gltfLoader.load(
      glbUrl,
      (gltf) => {
        const model = gltf.scene;
        model.traverse((ch) => {
          if (ch.isMesh) ch.material = material;
        });
        const box = new Box3().setFromObject(model);
        const size = new Vector3();
        const center = new Vector3();
        box.getSize(size);
        box.getCenter(center);
        const sc = targetHeight / Math.max(size.x, size.y, size.z, 0.01);
        model.scale.multiplyScalar(sc);
        model.position.set(-center.x * sc, -center.y * sc, -center.z * sc);
        fallback.visible = false;
        bodyPivot.add(model);
        markAssetLoaded(`Escultura ${key.toUpperCase()} integrada...`);
      },
      undefined,
      () => markAssetLoaded()
    );
  }

  buildExpandableSculpture({
    key: "signal",
    glbUrl: "./assets/gesture/gesture-signal.glb",
    pos: [-0.2, 0, -5.6],
    plinthColor: 0xf1eee6,
    material: signalPigmentMat,
    shardMatA: obsidianCrystalMat,
    shardMatB: crimsonImpastoMat,
    nodeIdx: 3,
    targetHeight: 2.5,
  });

  buildExpandableSculpture({
    key: "silence",
    glbUrl: "./assets/gesture/gesture-silence.glb",
    pos: [-3.1, 0, -2.4],
    plinthColor: 0x151413,
    material: plasterMat,
    shardMatA: plasterMat,
    shardMatB: obsidianCrystalMat,
    nodeIdx: 6,
    targetHeight: 2.2,
  });

  buildExpandableSculpture({
    key: "trace",
    glbUrl: "./assets/gesture/gesture-trace.glb",
    pos: [-2.7, 0, -8.4],
    plinthColor: 0xdad5ca,
    material: traceBasaltMat,
    shardMatA: traceBasaltMat,
    shardMatB: crimsonImpastoMat,
    nodeIdx: 6,
    targetHeight: 2.25,
  });

  // Banco brutalista con 4 cassettes magneticos junto a Silence & Trace
  const bench = new Mesh(new BoxGeometry(1.8, 0.48, 0.72), darkSteelMat);
  bench.position.set(-3.1, 0.24, -4.8);
  scene.add(bench);
  for (let k = 0; k < 4; k += 1) {
    const cas = new Mesh(
      new BoxGeometry(0.28, 0.05, 0.18),
      k % 2 === 0 ? crimsonImpastoMat : plasterMat
    );
    cas.position.set(-3.55 + k * 0.3, 0.51, -4.8);
    cas.rotation.y = (k - 1.5) * 0.18;
    scene.add(cas);
    registerNodeHit(cas, 6);
  }

  // Polvo atmosferico sutil
  const dustCount = softwarePacing ? 90 : 220;
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i += 1) {
    dustPos[i * 3] = (Math.random() - 0.5) * 18;
    dustPos[i * 3 + 1] = 0.3 + Math.random() * 7.5;
    dustPos[i * 3 + 2] = (Math.random() - 0.5) * 24;
  }
  const dustGeo = new BufferGeometry();
  dustGeo.setAttribute("position", new BufferAttribute(dustPos, 3));
  const dustMat = new PointsMaterial({
    color: 0xf3f1eb,
    size: 0.035,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });
  const dustPoints = new Points(dustGeo, dustMat);
  scene.add(dustPoints);

  /* ========================================================================
     8. MARCADORES ESPACIALES PROYECTADOS EN 3D [01]-[07] & BRUJULA COMPACTA
     ======================================================================== */
  const markerDomItems = [];

  if (markersLayer) {
    markersLayer.innerHTML = STATION_NODES.map(
      (n, idx) => `
      <button type="button" class="uni-marker ${idx === 0 ? "is-active" : ""}" data-marker-idx="${idx}" aria-label="Enfocar [${n.code}] ${n.shortName}">
        <span class="uni-marker__dot"></span>
        <span class="uni-marker__line"></span>
        <span class="uni-marker__tag">
          <em>[${n.code}]</em>
          <span class="uni-marker__name">${n.shortName}</span>
        </span>
      </button>`
    ).join("");

    Array.from(markersLayer.querySelectorAll(".uni-marker")).forEach((el) => {
      const idx = Number(el.getAttribute("data-marker-idx") || 0);
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        selectNode(idx, { openCard: true });
      });
      markerDomItems.push({ el, idx, world: new Vector3(...STATION_NODES[idx].markerPos) });
    });
  }

  if (compassHost) {
    compassHost.innerHTML = STATION_NODES.map(
      (n, idx) =>
        `<button type="button" class="uni-compass-dot ${idx === 0 ? "is-active" : ""}" data-compass-idx="${idx}" title="[${n.code}] ${n.shortName}">${n.code}</button>`
    ).join("");

    Array.from(compassHost.querySelectorAll(".uni-compass-dot")).forEach((btn) => {
      btn.addEventListener("click", () => {
        selectNode(Number(btn.getAttribute("data-compass-idx") || 0), { openCard: true });
      });
    });
  }

  document.querySelectorAll("[data-drawer-node]").forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      selectNode(Number(link.getAttribute("data-drawer-node") || 0), { openCard: true });
    });
  });

  /* ========================================================================
     9. CONTROL DE CAMARA (ORBITA / CAMINAR WASD+JOYSTICK / TOUR) & INTERACCION
     ======================================================================== */
  let camMode = "orbit"; // "orbit" | "walk" | "tour"
  let activeKvs = "signal";
  let targetVec = new Vector3(...STATION_NODES[0].target);
  let currentTarget = targetVec.clone();

  let orbitYaw = STATION_NODES[0].orbit.yaw;
  let orbitPitch = STATION_NODES[0].orbit.pitch;
  let orbitDist = STATION_NODES[0].orbit.dist;
  let curYaw = orbitYaw;
  let curPitch = orbitPitch;
  let curDist = orbitDist;

  const walkPos = new Vector3(...STATION_NODES[0].walkPos);
  let walkYaw = 0;
  let walkPitch = 0;
  const keys = {};
  let joyX = 0;
  let joyY = 0;

  let tourClock = 0;
  let trainPulse = 0;
  let craterPulse = 0;

  function setMonographVisible(visible) {
    if (!monographEl) return;
    monographEl.classList.toggle("is-collapsed", !visible);
    toggleMonographBtn?.setAttribute("aria-pressed", String(visible));
  }

  function syncNodeActionLabel(node = STATION_NODES[activeNodeIndex]) {
    if (!nodeInteractBtn || !node) return;
    if (node.actionType === "expand-signal") {
      nodeInteractBtn.textContent = sculptures.signal?.expanded
        ? "Contraer Fragmentos"
        : "Expandir Fragmentos";
    } else if (node.actionType === "expand-all") {
      nodeInteractBtn.textContent = sculptures.silence?.expanded
        ? "Contraer Materia"
        : "Expandir Materia";
    } else {
      nodeInteractBtn.textContent = node.actionLabel;
    }
  }

  function selectNode(index, { openCard = false } = {}) {
    activeNodeIndex = ((index % STATION_NODES.length) + STATION_NODES.length) % STATION_NODES.length;
    const node = STATION_NODES[activeNodeIndex];

    targetVec.set(...node.target);
    orbitYaw = node.orbit.yaw;
    orbitPitch = node.orbit.pitch;
    orbitDist = node.orbit.dist;

    if (camMode === "walk") {
      walkPos.set(...node.walkPos);
      const look = targetVec.clone().sub(walkPos);
      walkYaw = Math.atan2(-look.x, -look.z);
    } else if (camMode === "tour") {
      setCamMode("orbit");
    }

    if (nodeKickerEl) nodeKickerEl.textContent = node.kicker;
    if (nodeTitleEl) nodeTitleEl.textContent = node.title;
    if (nodeImgEl) {
      nodeImgEl.src = node.image;
      nodeImgEl.alt = node.title;
    }
    if (nodeTagEl) nodeTagEl.textContent = node.tag;
    if (nodeCopyEl) nodeCopyEl.textContent = node.copy;
    syncNodeActionLabel(node);
    if (nodeLabLink) {
      nodeLabLink.href = `laboratory.html?from=station#prensa`;
    }
    if (statusEl) statusEl.textContent = `[${node.code}] ${node.title} enfocado.`;

    markerDomItems.forEach((m) => m.el.classList.toggle("is-active", m.idx === activeNodeIndex));
    compassHost?.querySelectorAll(".uni-compass-dot").forEach((b, idx) => {
      b.classList.toggle("is-active", idx === activeNodeIndex);
    });

    syncMonographPlayLabel();
    if (openCard) setMonographVisible(true);
    session.sfx.playAnalogDetent(activeNodeIndex / STATION_NODES.length);
  }

  function executeNodeAction(actionType) {
    session.enableSfxNow();
    if (actionType === "strum") {
      strumAllCables();
    } else if (actionType === "train") {
      trainPulse = 1.0;
      session.sfx.playImpact(1.0);
      if (statusEl) statusEl.textContent = "Vibración ferroviaria activada sobre la locomotora e impasto 3D.";
    } else if (actionType === "crater") {
      craterPulse = 1.2;
      session.sfx.playImpact(0.95);
      if (statusEl) statusEl.textContent = "Descarga sísmica aplicada sobre las 18 agujas de obsidiana.";
    } else if (actionType === "expand-signal") {
      const sc = sculptures.signal;
      if (sc) {
        sc.expanded = !sc.expanded;
        sc.recoil = 1.0;
        session.sfx.playImpact(0.9);
        syncNodeActionLabel();
        if (statusEl) {
          statusEl.textContent = sc.expanded
            ? "Gesto: Signal expandido — fragmentos suspendidos en órbita abierta."
            : "Gesto: Signal compactado sobre su núcleo.";
        }
      }
    } else if (actionType === "sway") {
      hangingFrames.forEach((hf, i) => {
        hf.swayBoost = 0.22 * (i % 2 === 0 ? 1 : -1);
      });
      session.sfx.playBrushLoad(0.9);
      if (statusEl) statusEl.textContent = "Oscilación física aplicada a los cuatro bastidores suspendidos.";
    } else if (actionType === "expand-all") {
      const next = !sculptures.silence?.expanded;
      ["silence", "trace", "signal"].forEach((k) => {
        if (sculptures[k]) {
          sculptures[k].expanded = next;
          sculptures[k].recoil = 0.85;
        }
      });
      session.sfx.playImpact(0.95);
      syncNodeActionLabel();
      if (statusEl) {
        statusEl.textContent = next
          ? "Tríada escultórica expandida en el vacío."
          : "Tríada escultórica restituida.";
      }
    }
  }

  function applySpatialKvsState(stateKey) {
    const cfg = KVS_SPATIAL_STATES[stateKey] || KVS_SPATIAL_STATES.signal;
    activeKvs = stateKey;
    document.body.dataset.stationState = stateKey;
    session.setKvsState(stateKey, cfg.navTone);

    scene.background.setHex(cfg.sky);
    scene.fog.color.setHex(cfg.sky);
    scene.fog.density = cfg.fogDensity;

    hemiLight.color.setHex(cfg.hemiSky);
    hemiLight.groundColor.setHex(cfg.hemiGround);
    hemiLight.intensity = cfg.hemiInt;

    keyLight.color.setHex(cfg.keyColor);
    keyLight.intensity = cfg.keyInt;
    faultLight.intensity = cfg.faultInt;
    coneMat.opacity = cfg.coneOpacity;

    slabLeftMat.color.setHex(cfg.slabLeftColor);
    slabRightMat.color.setHex(cfg.slabRightColor);

    kvsStateBtns.forEach((b) =>
      b.setAttribute("aria-pressed", String(b.getAttribute("data-station-kvs") === stateKey))
    );
    session.sfx.playModeShift();
  }

  function setCamMode(mode) {
    camMode = mode;
    document.body.classList.toggle("uni-walk-active", mode === "walk");
    camModeBtns.forEach((b) =>
      b.setAttribute("aria-pressed", String(b.getAttribute("data-cam-mode") === mode))
    );
    if (mode === "walk") {
      const node = STATION_NODES[activeNodeIndex];
      walkPos.set(...node.walkPos);
      const dir = targetVec.clone().sub(walkPos);
      walkYaw = Math.atan2(-dir.x, -dir.z);
      walkPitch = 0;
      if (statusEl) statusEl.textContent = "Modo Caminar activo — usa WASD / Flechas o el pad táctil.";
    } else if (mode === "tour") {
      tourClock = 0;
      if (statusEl) statusEl.textContent = "Recorrido curado en marcha a través de la Plataforma 03.";
    }
  }

  // Eventos UI
  prevBtn?.addEventListener("click", () => selectNode(activeNodeIndex - 1, { openCard: true }));
  nextBtn?.addEventListener("click", () => selectNode(activeNodeIndex + 1, { openCard: true }));
  closeMonographBtn?.addEventListener("click", () => setMonographVisible(false));
  toggleMonographBtn?.addEventListener("click", () =>
    setMonographVisible(monographEl?.classList.contains("is-collapsed"))
  );
  mobileFichaBtn?.addEventListener("click", () =>
    setMonographVisible(monographEl?.classList.contains("is-collapsed"))
  );

  resetCamBtn?.addEventListener("click", () => {
    setCamMode("orbit");
    selectNode(0, { openCard: false });
  });

  nodePlayBtn?.addEventListener("click", () => {
    const node = STATION_NODES[activeNodeIndex];
    session.playTrack(node.trackKey);
  });

  nodeInteractBtn?.addEventListener("click", () => {
    const node = STATION_NODES[activeNodeIndex];
    executeNodeAction(node.actionType);
  });

  nodeLabLink?.addEventListener("click", (e) => {
    e.preventDefault();
    const node = STATION_NODES[activeNodeIndex];
    saveLabTransfer({
      headline: node.labHeadline,
      backdropUrl: node.image,
      source: `ESTACIÓN 3D · ${node.title}`,
    });
    session.navigateWithShutter("laboratory.html?from=station#prensa");
  });

  kvsStateBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      applySpatialKvsState(btn.getAttribute("data-station-kvs") || "signal");
    });
  });

  camModeBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      setCamMode(btn.getAttribute("data-cam-mode") || "orbit");
    });
  });

  const setHudClean = (clean) => {
    document.body.classList.toggle("uni-hud-clean", clean);
    toggleHudBtn?.setAttribute("aria-pressed", String(clean));
    if (hudFabBtn) hudFabBtn.hidden = !clean;
  };

  toggleHudBtn?.addEventListener("click", () =>
    setHudClean(!document.body.classList.contains("uni-hud-clean"))
  );
  hudFabBtn?.addEventListener("click", () => setHudClean(false));

  // Raycast de puntero sobre cables tensores (hover strumming!) y objetos 3D (click!)
  const raycaster = new Raycaster();
  const pointerNdc = new Vector2();
  let draggingCanvas = false;
  let downX = 0;
  let downY = 0;
  let lastX = 0;
  let lastY = 0;
  let movedPx = 0;
  let lastHoveredCable = -1;

  const updateNdc = (clientX, clientY) => {
    pointerNdc.x = (clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    pointerNdc.y = -(clientY / Math.max(1, window.innerHeight)) * 2 + 1;
  };

  canvasEl.addEventListener("pointerdown", (e) => {
    draggingCanvas = true;
    downX = e.clientX;
    downY = e.clientY;
    lastX = e.clientX;
    lastY = e.clientY;
    movedPx = 0;
    canvasEl.setPointerCapture?.(e.pointerId);
  });

  canvasEl.addEventListener("pointermove", (e) => {
    updateNdc(e.clientX, e.clientY);

    if (draggingCanvas) {
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      movedPx += Math.hypot(dx, dy);
      lastX = e.clientX;
      lastY = e.clientY;

      if (camMode === "walk") {
        walkYaw -= dx * 0.0045;
        walkPitch = MathUtils.clamp(walkPitch - dy * 0.0035, -0.55, 0.55);
      } else {
        if (camMode === "tour") setCamMode("orbit");
        orbitYaw -= dx * 0.0052;
        orbitPitch = MathUtils.clamp(orbitPitch + dy * 0.0042, 0.03, 0.72);
      }
      return;
    }

    // Roce directo sobre cualquiera de los 6 cables tensores de la falla -> vibracion y nota!
    raycaster.setFromCamera(pointerNdc, camera);
    const cableHit = raycaster.intersectObjects(cableHitMeshes, false)[0];
    if (cableHit) {
      const cIdx = cableHit.object.userData.cableIndex;
      canvasEl.setAttribute("data-cursor", `CUERDA 0${cIdx + 1}`);
      if (cIdx !== lastHoveredCable) {
        lastHoveredCable = cIdx;
        pluckCable(cIdx, 0.78, true);
      }
    } else {
      lastHoveredCable = -1;
      canvasEl.setAttribute("data-cursor", camMode === "walk" ? "MIRAR 3D" : "ORBITAR 3D");
    }
  });

  const endCanvasDrag = (e) => {
    try {
      if (e?.pointerId !== undefined) canvasEl.releasePointerCapture?.(e.pointerId);
    } catch {
      // Ignorar si ya fue liberado
    }
    if (!draggingCanvas) return;
    draggingCanvas = false;

    if (movedPx < 10) {
      updateNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(pointerNdc, camera);
      const hit = raycaster.intersectObjects(interactiveTargets, false)[0];
      if (hit) {
        const ud = hit.object.userData || {};
        if (typeof ud.cableIndex === "number") {
          pluckCable(ud.cableIndex, 1.0, true);
        }
        if (ud.sculptureKey && sculptures[ud.sculptureKey]) {
          const sc = sculptures[ud.sculptureKey];
          sc.expanded = !sc.expanded;
          sc.recoil = 1.0;
          session.enableSfxNow();
          session.sfx.playImpact(0.95);
        }
        if (typeof ud.nodeIdx === "number") {
          selectNode(ud.nodeIdx, { openCard: true });
          syncNodeActionLabel();
          if (ud.sculptureKey && statusEl) {
            const sc = sculptures[ud.sculptureKey];
            statusEl.textContent = sc.expanded
              ? `Impacto 3D sobre ${ud.sculptureKey.toUpperCase()} · fragmentos expandidos en órbita.`
              : `Impacto 3D sobre ${ud.sculptureKey.toUpperCase()} · fragmentos compactados.`;
          }
        }
      }
    }
  };

  canvasEl.addEventListener("pointerup", endCanvasDrag);
  canvasEl.addEventListener("pointercancel", (e) => {
    draggingCanvas = false;
    try {
      if (e?.pointerId !== undefined) canvasEl.releasePointerCapture?.(e.pointerId);
    } catch {
      // Ignorar si ya fue liberado
    }
  });

  canvasEl.addEventListener(
    "wheel",
    (e) => {
      if (camMode !== "orbit") return;
      e.preventDefault();
      orbitDist = MathUtils.clamp(orbitDist + Math.sign(e.deltaY) * 0.95, 3.8, 22.0);
    },
    { passive: false }
  );

  // Teclado (WASD / Flechas / H)
  window.addEventListener("keydown", (e) => {
    if (e.target?.matches?.("input, textarea")) return;
    const k = e.key.toLowerCase();
    keys[k] = true;
    if (k === "h") {
      setHudClean(!document.body.classList.contains("uni-hud-clean"));
    }
  });

  window.addEventListener("keyup", (e) => {
    keys[e.key.toLowerCase()] = false;
  });

  // Pad tactil movil para modo Caminar
  if (padBase && padKnob) {
    let padActive = false;
    const updatePad = (ev) => {
      const r = padBase.getBoundingClientRect();
      const cx = r.left + r.width * 0.5;
      const cy = r.top + r.height * 0.5;
      const maxR = r.width * 0.36;
      const dx = ev.clientX - cx;
      const dy = ev.clientY - cy;
      const d = Math.hypot(dx, dy);
      const clampedD = Math.min(maxR, d);
      const ang = Math.atan2(dy, dx);
      const px = Math.cos(ang) * clampedD;
      const py = Math.sin(ang) * clampedD;
      padKnob.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)`;
      joyX = px / maxR;
      joyY = py / maxR;
    };
    padBase.addEventListener("pointerdown", (e) => {
      padActive = true;
      padBase.setPointerCapture?.(e.pointerId);
      updatePad(e);
    });
    padBase.addEventListener("pointermove", (e) => {
      if (padActive) updatePad(e);
    });
    const resetPad = (e) => {
      padActive = false;
      joyX = 0;
      joyY = 0;
      padKnob.style.transform = "translate(0, 0)";
      try {
        if (e?.pointerId !== undefined) padBase.releasePointerCapture?.(e.pointerId);
      } catch {
        // Ignorar si ya fue liberado
      }
    };
    padBase.addEventListener("pointerup", resetPad);
    padBase.addEventListener("pointercancel", resetPad);
  }

  // Enlace profundo ?node=signal|falla|tren|cristal|lienzos|silence
  const urlNode = new URLSearchParams(window.location.search).get("node");
  if (urlNode) {
    const foundIdx = STATION_NODES.findIndex((n) => n.id === urlNode.toLowerCase());
    if (foundIdx >= 0) {
      selectNode(foundIdx, { openCard: true });
      curYaw = orbitYaw;
      curPitch = orbitPitch;
      curDist = orbitDist;
      currentTarget.copy(targetVec);
    }
  } else {
    selectNode(0, { openCard: window.innerWidth > 900 });
    curYaw = orbitYaw;
    curPitch = orbitPitch;
    curDist = orbitDist;
    currentTarget.copy(targetVec);
  }

  const resize = () => {
    const w = Math.max(320, window.innerWidth);
    const h = Math.max(320, window.innerHeight);
    renderer.setPixelRatio(softwarePacing ? 0.76 : Math.min(window.devicePixelRatio || 1, 1.65));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  window.addEventListener("resize", resize, { passive: true });
  resize();

  /* ========================================================================
     10. BUCLE PRINCIPAL CON REGULACION ADAPTATIVA POR TIEMPO REAL DE FRAME
     ======================================================================== */
  const projVec = new Vector3();
  const baseCrimson = new Color(0xd21f2b);
  let lastT = performance.now();
  let raf = 0;
  let softTimer = 0;

  function animate(now) {
    raf = 0;
    if (document.hidden) return;
    const frameStart = performance.now();
    const dt = Math.min(0.05, Math.max(0.004, (now - lastT) / 1000));
    lastT = now;
    const tSec = now * 0.001;

    // Muestra de audio 3 bandas desde sic-session.js
    const bands = session.analyzer.sample(dt);
    const bass = bands.playing ? bands.low : 0;
    const mid = bands.playing ? bands.mid : 0;
    const trans = bands.playing ? bands.transient : 0;

    // 1. Camara
    if (camMode === "walk") {
      const fwd = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0) - joyY;
      const strafe = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0) + joyX;
      const speed = 4.6 * dt;
      walkPos.x += (-Math.sin(walkYaw) * fwd + Math.cos(walkYaw) * strafe) * speed;
      walkPos.z += (-Math.cos(walkYaw) * fwd - Math.sin(walkYaw) * strafe) * speed;
      walkPos.x = MathUtils.clamp(walkPos.x, -4.2, 4.9);
      walkPos.z = MathUtils.clamp(walkPos.z, -12.5, 10.2);

      camera.position.copy(walkPos);
      const lookTarget = new Vector3(
        walkPos.x - Math.sin(walkYaw) * Math.cos(walkPitch),
        walkPos.y + Math.sin(walkPitch),
        walkPos.z - Math.cos(walkYaw) * Math.cos(walkPitch)
      );
      camera.lookAt(lookTarget);
    } else {
      if (camMode === "tour") {
        tourClock += dt * 0.22;
        orbitYaw = Math.sin(tourClock) * 0.62;
        orbitPitch = 0.14 + Math.cos(tourClock * 0.7) * 0.06;
        orbitDist = 13.5 + Math.sin(tourClock * 0.5) * 2.4;
        targetVec.set(0, 1.7, -2.2 + Math.cos(tourClock) * 1.8);
      }

      const kLerp = Math.min(1, dt * 5.8);
      if (currentTarget.distanceToSquared(targetVec) < 0.00004) {
        currentTarget.copy(targetVec);
      } else {
        currentTarget.lerp(targetVec, kLerp);
      }
      curYaw = Math.abs(orbitYaw - curYaw) < 0.0006 ? orbitYaw : curYaw + (orbitYaw - curYaw) * kLerp;
      curPitch = Math.abs(orbitPitch - curPitch) < 0.0006 ? orbitPitch : curPitch + (orbitPitch - curPitch) * kLerp;
      curDist = Math.abs(orbitDist - curDist) < 0.002 ? orbitDist : curDist + (orbitDist - curDist) * kLerp;

      camera.position.set(
        currentTarget.x + Math.sin(curYaw) * Math.cos(curPitch) * curDist,
        currentTarget.y + Math.sin(curPitch) * curDist,
        currentTarget.z + Math.cos(curYaw) * Math.cos(curPitch) * curDist
      );
      camera.lookAt(currentTarget);
    }

    // 2. Crater de Cristal audio-reactivo
    craterPulse = Math.max(0, craterPulse - dt * 1.8);
    crystalSpires.forEach((sp, i) => {
      const bVal = sp.userData.band === 0 ? bass : sp.userData.band === 1 ? mid : trans;
      const targetSy = 1 + bVal * 0.58 + craterPulse * 0.45 + Math.sin(tSec * 1.8 + i) * 0.03;
      sp.scale.y += (targetSy - sp.scale.y) * Math.min(1, dt * 12);
    });
    obsidianCrystalMat.emissiveIntensity = 0.24 + bass * 0.9 + craterPulse * 0.8;

    // 3. Falla tectonica + 6 Cuerdas vibrantes
    const kvsCfg = KVS_SPATIAL_STATES[activeKvs] || KVS_SPATIAL_STATES.signal;
    faultLight.intensity = kvsCfg.faultInt + bass * 22 + trans * 14;

    faultCables.forEach((cb, i) => {
      // Simpatia acustica sutil cuando suena el bajo de la banda
      if (bass > 0.62 && i < 2) {
        cb.amp = Math.max(cb.amp, (bass - 0.55) * 0.35);
      }
      if (cb.amp > 0.002) {
        cb.amp *= Math.exp(-dt * 2.8);
        updateCableGeometry(cb, tSec);
        cb.ribbonMat.color.lerp(baseCrimson, Math.min(1, dt * 5));
        if (cb.amp <= 0.002) {
          cb.amp = 0;
          updateCableGeometry(cb, 0);
        }
      }
    });

    // 4. Tren + Lienzos suspendidos + Esculturas expandibles
    trainPulse = Math.max(0, trainPulse - dt * 2.1);
    trainGroup.position.x =
      -6.35 + (trainPulse > 0.01 ? Math.sin(tSec * 46) * 0.055 * trainPulse : 0);

    hangingFrames.forEach((hf) => {
      hf.swayBoost *= Math.exp(-dt * 1.4);
      hf.pivot.rotation.z = Math.sin(tSec * 0.85 + hf.phase) * 0.016 + Math.sin(tSec * 3.2) * hf.swayBoost;
    });

    Object.values(sculptures).forEach((sc, idx) => {
      sc.bodyPivot.rotation.y += dt * (0.16 + idx * 0.04 + mid * 0.35);
      sc.recoil = Math.max(0, sc.recoil - dt * 2.5);
      const targetSpread = sc.expanded ? 1.05 : kvsCfg.autoSpread + bass * 0.18;
      sc.spread += (targetSpread - sc.spread) * Math.min(1, dt * 6.5);

      const scaleBump = 1 + sc.recoil * 0.1 + bass * 0.08;
      sc.bodyPivot.scale.setScalar(scaleBump);

      sc.shards.forEach((sh, sIdx) => {
        const dist = sh.userData.baseDist + sc.spread * (0.72 + (sIdx % 3) * 0.18);
        sh.position.copy(sh.userData.dir).multiplyScalar(dist);
        sh.rotation.x += dt * (0.3 + sc.spread * 0.8);
        sh.rotation.y += dt * 0.4;
      });
    });

    dustPoints.rotation.y += dt * 0.025;

    // 5. Render y proyeccion de marcadores 3D [01]-[07] (ocultando marcadores detras de la monografia abierta)
    renderer.render(scene, camera);

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const cardOpen =
      monographEl &&
      !monographEl.classList.contains("is-collapsed") &&
      !document.body.classList.contains("uni-hud-clean");
    const cardRect = cardOpen ? monographEl.getBoundingClientRect() : null;

    markerDomItems.forEach((m) => {
      projVec.copy(m.world).project(camera);
      const behind = projVec.z > 1 || projVec.z < -1;
      const sx = Math.round((projVec.x * 0.5 + 0.5) * vw);
      const sy = Math.round((-projVec.y * 0.5 + 0.5) * vh);
      const underCard =
        cardRect &&
        sx + 68 >= cardRect.left - 8 &&
        sx <= cardRect.right + 8 &&
        sy + 18 >= cardRect.top - 8 &&
        sy - 22 <= cardRect.bottom + 8;
      const inBounds = !behind && !underCard && sx > 24 && sx < vw - 52 && sy > 64 && sy < vh - 58;
      if (m.lastVis !== inBounds) {
        m.lastVis = inBounds;
        m.el.style.opacity = inBounds ? "1" : "0";
        m.el.style.pointerEvents = inBounds ? "auto" : "none";
      }
      if (inBounds && (m.lastX !== sx || m.lastY !== sy)) {
        m.lastX = sx;
        m.lastY = sy;
        m.el.style.transform = `translate3d(${sx}px, ${sy}px, 0)`;
      }
    });

    // Regulacion adaptativa para sostener 60 FPS en GPU nativa y ceder hilo en SwiftShader
    const renderMs = performance.now() - frameStart;
    if (renderMs > 25 && !softwarePacing) {
      softwarePacing = true;
      renderer.setPixelRatio(0.75);
    }

    if (softwarePacing) {
      const busy =
        draggingCanvas ||
        camMode === "walk" ||
        camMode === "tour" ||
        bands.playing ||
        trainPulse > 0.02 ||
        craterPulse > 0.02 ||
        faultCables.some((c) => c.amp > 0.01);
      const waitMs = busy ? 85 : 190;
      if (!softTimer) {
        softTimer = window.setTimeout(() => {
          softTimer = 0;
          if (!document.hidden && !raf) raf = requestAnimationFrame(animate);
        }, waitMs);
      }
    } else {
      raf = requestAnimationFrame(animate);
    }
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      if (softTimer) clearTimeout(softTimer);
      softTimer = 0;
    } else if (!raf && !softTimer) {
      lastT = performance.now();
      raf = requestAnimationFrame(animate);
    }
  });

  raf = requestAnimationFrame(animate);
}
