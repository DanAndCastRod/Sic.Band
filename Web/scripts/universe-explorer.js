// Estacion 3D · Plataforma 03 de [SIC] — Propuesta C Pura (Galeria Ferroviaria Chiaroscuro).
// 100% Three.js y GLTFLoader vendoreados locales + continuidad sonora sic-session.js:
// - Nave museografica simetrica tipo Turbine Hall / Chiaroscuro en perspectiva central:
//   anden continuo de concreto mineral con juntas arquitectonicas, dos trincheras ferroviarias
//   laterales con rieles de acero brillante y andenes exteriores perimetrales en penumbra.
// - Iluminacion chiaroscuro real con SpotLights focalizados + luminarias visibles en altura
//   con haces volumetricos suaves sin bordes poligonales duros y neblina profunda.
// - Cuatro focos escultoricos e interactivos:
//     [01] Tren metropolitano industrial de 3 vagones en carbon mate sobre los rieles izquierdos.
//     [02] Crater central en primer plano de 36 cristales facetados de obsidiana con refraccion
//          interna bermellon reactiva en tiempo real a las 3 bandas del audio.
//     [03] Cuatro bastidores monumentales en plata/gelatina B/N suspendidos por cables de acero
//          sobre la via derecha, intervenidos por trazos impasto bermellon 3D con cerdas reales
//          y fisica pendular al paso del puntero.
//     [04] Escultura central Meshy en el punto de fuga bajo haz cenital dedicado (intercambiable
//          en el pedestal entre Gesto: Signal, Gesto: Silence y Gesto: Trace, con expansion 3D).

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
  InstancedMesh,
  LinearFilter,
  MathUtils,
  Matrix4,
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
  SpotLight,
  SRGBColorSpace,
  TextureLoader,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "./vendor/three.module.min.js";
import { GLTFLoader } from "./vendor/GLTFLoader.js";
import { TRACK_ENVELOPES } from "./audio-envelopes.js";
import { initSicEcosystem, saveLabTransfer } from "./sic-session.js";

// Vista panoramica inaugural calibrada 1:1 con la composicion de Propuesta C
const OVERVIEW_CAMERA = {
  target: [0.0, 1.34, -2.1],
  orbit: { yaw: 0.0, pitch: 0.056, dist: 10.75 },
  walkPos: [0.0, 1.72, 8.8],
};

const GALLERY_CANVAS_SPECS = [
  {
    key: "francisco",
    label: "01 · Francisco",
    title: "BASTIDOR I · FRANCISCO VALENCIA",
    tag: "BAJO DE 5 CUERDAS · PLATA GELATINA E IMPASTO",
    copy: "Fotografía monumental en haluro de plata suspendida sobre la vía derecha, atravesada por una carga diagonal de acrílico bermellón húmedo con marca estarcida S | C.",
    photo: "./assets/v17/live-francisco-bajo-960.webp",
    trackKey: "uroboros",
    z: 2.25,
    w: 2.16,
    h: 2.8,
    slashAngle: 0.62,
    slashScale: 1.0,
    withSicStencil: true,
    target: [3.25, 2.06, 2.25],
    orbit: { yaw: -1.16, pitch: 0.04, dist: 4.05 },
  },
  {
    key: "juan",
    label: "02 · Juan Pablo",
    title: "BASTIDOR II · JUAN PABLO HURTADO",
    tag: "ATAQUE DE BATERÍA · PLATA GELATINA E IMPASTO",
    copy: "Segundo gran lienzo suspendido por cables tensores de acero. El relieve tridimensional de espátula roja responde a la luz rasante cenital y oscila físicamente.",
    photo: "./assets/v17/live-juan-ataque-760.webp",
    trackKey: "animal",
    z: -0.55,
    w: 2.12,
    h: 2.76,
    slashAngle: -0.44,
    slashScale: 0.96,
    withSicStencil: false,
    target: [3.25, 2.06, -0.55],
    orbit: { yaw: -1.18, pitch: 0.04, dist: 4.05 },
  },
  {
    key: "daniel",
    label: "03 · Daniel",
    title: "BASTIDOR III · DANIEL CASTAÑEDA",
    tag: "VOZ Y GUITARRA · PLATA GELATINA E IMPASTO",
    copy: "Tercer bastidor en suspensión sobre el foso ferroviario derecho. Contraste de cuarto oscuro cortado por crestas húmedas de bermellón en relieve.",
    photo: "./assets/v17/live-daniel-4750-760.webp",
    trackKey: "mssWhite",
    z: -3.32,
    w: 2.08,
    h: 2.72,
    slashAngle: 0.56,
    slashScale: 0.94,
    withSicStencil: false,
    target: [3.25, 2.06, -3.32],
    orbit: { yaw: -1.18, pitch: 0.04, dist: 4.05 },
  },
  {
    key: "trio",
    label: "04 · Trío",
    title: "BASTIDOR IV · TRÍO EN DIRECTO",
    tag: "FORMACIÓN PEREIRA · PLATA GELATINA E IMPASTO",
    copy: "Cuarto lienzo al fondo de la galería suspendida: Daniel, Juan Pablo y Francisco en tarima antes de disolverse en la bruma chiaroscuro.",
    photo: "./assets/v17/banda-shuffle-stage.webp",
    trackKey: "desdeSol",
    z: -5.98,
    w: 2.04,
    h: 2.68,
    slashAngle: -0.52,
    slashScale: 0.92,
    withSicStencil: false,
    target: [3.25, 2.06, -5.98],
    orbit: { yaw: -1.16, pitch: 0.05, dist: 4.1 },
  },
];

const PLINTH_SCULPTURE_SPECS = {
  signal: {
    key: "signal",
    chipLabel: "Signal",
    title: "GESTO: SIGNAL",
    tag: "ESCULTURA EN PIGMENTO ROJO HÚMEDO · EXPANDIBLE",
    copy: "Pieza escultórica central bajo el haz cenital de fuga. Toca la escultura para separar radialmente sus fragmentos en el espacio o cambia la obra expuesta en el pedestal.",
    image: "./assets/v17/plate-03-signal-static.webp",
    glbUrl: "./assets/gesture/gesture-signal.glb",
    trackKey: "mssWhite",
    labHeadline: "CUANDO LA INTENCIÓN TOCA MATERIA APARECE LA SEÑAL.",
  },
  silence: {
    key: "silence",
    chipLabel: "Silence",
    title: "GESTO: SILENCE",
    tag: "ESCULTURA EN YESO MINERAL POROSO · EXPANDIBLE",
    copy: "Anillo escultórico en yeso hueso crudo bajo luz cenital dura. Representa la latencia física y el silencio cargado que precede al impacto sonoro.",
    image: "./assets/v17/plate-01-silence-speaks.webp",
    glbUrl: "./assets/gesture/gesture-silence.glb",
    trackKey: "desdeSol",
    labHeadline: "EL VACÍO CONTIENE TODAS LAS POSIBILIDADES ANTES DEL RUIDO.",
  },
  trace: {
    key: "trace",
    chipLabel: "Trace",
    title: "GESTO: TRACE",
    tag: "ESCULTURA EN BASALTO EROSIONADO · EXPANDIBLE",
    copy: "Materia mineral fracturada que conserva la memoria del corte. Al expandirla, deja flotando esquirlas de basalto y bermellón bajo el cono de luz.",
    image: "./assets/v17/trace-dmp06423-960.webp",
    glbUrl: "./assets/gesture/gesture-trace.glb",
    trackKey: "alReves",
    labHeadline: "TODA SEÑAL QUE GOLPEA DEJA UN RASTRO EN LA MATERIA.",
  },
};

const STATION_WORKS = [
  {
    id: "tren",
    code: "01",
    calloutTitle: "TREN EN TRÁNSITO",
    armSide: "right",
    featuredInOverview: false,
    kicker: "01 / 04 · VÍA FERROVIARIA IZQUIERDA",
    title: "TREN EN TRÁNSITO",
    tag: "ACERO CARBÓN MATE · PENUMBRA INDUSTRIAL",
    copy: "Convoy ferroviario de tres vagones detenido sobre los rieles izquierdos emergiendo de la neblina bajo dos haces cenitales. Toca su carrocería para activar resonancia de vía y desplazamiento.",
    image: "./assets/v17/live-stage-red-960.webp",
    trackKey: "animal",
    actionLabel: "Impulsar en Vía",
    actionType: "train",
    labHeadline: "EL TREN CRUZA EN SILENCIO ENTRE LA BRUMA Y EL ACERO.",
    markerPos: [-2.55, 1.82, -0.75],
    target: [-3.35, 1.12, -2.4],
    orbit: { yaw: 0.62, pitch: 0.11, dist: 6.4 },
    walkPos: [-1.75, 1.72, 2.6],
  },
  {
    id: "cristal",
    code: "02",
    calloutTitle: "CRÁTER DE CRISTAL",
    armSide: "left",
    featuredInOverview: false,
    kicker: "02 / 04 · EJE CENTRAL EN PRIMER PLANO",
    title: "CRÁTER DE CRISTAL",
    tag: "OBSIDIANA FACETADA Y REFRACCIÓN ROJA · 3 BANDAS",
    copy: "Treinta y seis agujas facetadas de obsidiana irrumpen desde la losa fracturada. Reflejan la luz cenital por fuera y laten en rojo profundo desde el núcleo con cada golpe de batería y bajo.",
    image: "./assets/v17/kvs17-altb-impasto.webp",
    trackKey: "uroboros",
    actionLabel: "Detonar Pulso Sísmico",
    actionType: "crater",
    labHeadline: "FRECUENCIAS CONGELADAS EN OBSIDIANA Y LUZ CENITAL.",
    markerPos: [-0.54, 0.92, 2.05],
    target: [0.0, 0.56, 2.05],
    orbit: { yaw: -0.34, pitch: 0.22, dist: 4.1 },
    walkPos: [-1.25, 1.72, 5.2],
  },
  {
    id: "lienzos",
    code: "03",
    calloutTitle: "BASTIDORES EN VUELO",
    armSide: "left",
    featuredInOverview: false,
    kicker: "03 / 04 · GALERÍA SUSPENDIDA DERECHA",
    title: "BASTIDORES EN VUELO",
    tag: "4 LIENZOS EN PLATA GELATINA E IMPASTO 3D",
    copy: "Cuatro fotografías monumentales del trío suspendidas por cables de acero sobre la vía derecha. Pasa el cursor para hacerlas oscilar o inspecciona cada bastidor de cerca.",
    image: "./assets/v17/live-francisco-bajo-960.webp",
    trackKey: "uroboros",
    actionLabel: "Oscilar Bastidores",
    actionType: "sway",
    labHeadline: "LA FOTOGRAFÍA EN PLATA CORTADA POR MATERIA ROJA EN SUSPENSIÓN.",
    markerPos: [3.22, 2.74, 1.35],
    target: [3.25, 2.06, 2.25],
    orbit: { yaw: -1.16, pitch: 0.04, dist: 4.05 },
    walkPos: [1.55, 1.72, 2.8],
  },
  {
    id: "signal",
    code: "04",
    calloutTitle: "GESTO: SIGNAL",
    armSide: "left",
    featuredInOverview: true,
    kicker: "04 / 04 · PEDESTAL EN PUNTO DE FUGA",
    title: "GESTO: SIGNAL",
    tag: "ESCULTURA EN PIGMENTO HÚMEDO · EXPANDIBLE",
    copy: "Pieza escultórica central bajo el haz cenital de fuga. Toca la escultura para expandir radialmente sus fragmentos en 3D o alterna Signal, Silence y Trace sobre el pedestal.",
    image: "./assets/v17/plate-03-signal-static.webp",
    trackKey: "mssWhite",
    actionLabel: "Expandir Fragmentos",
    actionType: "expand-plinth",
    labHeadline: "CUANDO LA INTENCIÓN TOCA MATERIA APARECE LA SEÑAL.",
    markerPos: [-0.22, 1.72, -5.65],
    target: [0.0, 1.28, -5.65],
    orbit: { yaw: 0.14, pitch: 0.09, dist: 4.25 },
    walkPos: [0.0, 1.72, -1.8],
  },
];

const canvas = document.getElementById("universe-canvas");
const loaderOverlay = document.getElementById("uni-loader");
const loaderPct = document.getElementById("uni-loader-pct");
const loaderMsg = document.getElementById("uni-loader-msg");
const markersLayer = document.getElementById("uni-markers-layer");
const monographEl = document.getElementById("uni-monograph");
const subselectorEl = document.getElementById("uni-subselector");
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
const mobileOverviewBtn = document.getElementById("uni-mobile-overview-btn");
const toggleHudBtn = document.getElementById("uni-toggle-hud");
const hudFabBtn = document.getElementById("uni-hud-fab");
const resetCamBtn = document.getElementById("uni-reset-cam");

const camModeBtns = Array.from(document.querySelectorAll("[data-cam-mode]"));
const padBase = document.getElementById("uni-pad-base");
const padKnob = document.getElementById("uni-pad-knob");
const pillWaveCanvas = document.getElementById("uni-pill-wave");
const pillWaveWrap = document.getElementById("uni-pill-wave-wrap");

let activeWorkIndex = 3; // [04] Gesto: Signal por defecto al abrir ficha
let isOverviewMode = true;
let activePlinthKey = "signal";
let activeCanvasIndex = 0;
let pillPlayRatio = 0;
let wakeStationLoop = () => {};

const session = initSicEcosystem({
  page: "estacion",
  onTrackChange(track) {
    pillPlayRatio = 0;
    syncMonographPlayLabel();
    drawPillWaveform(track.url, 0, Boolean(session?.audio && !session.audio.paused), 0);
    wakeStationLoop(4);
  },
  onPlayStateChange(isPlaying, track) {
    syncMonographPlayLabel();
    drawPillWaveform(track.url, pillPlayRatio, isPlaying, 0);
    wakeStationLoop(isPlaying ? 12 : 3);
  },
  onTimeUpdate(_cur, _dur, ratio) {
    pillPlayRatio = ratio;
  },
});

function getCurrentWorkEffectiveMeta() {
  const work = STATION_WORKS[activeWorkIndex] || STATION_WORKS[3];
  if (work.id === "signal") {
    const sc = PLINTH_SCULPTURE_SPECS[activePlinthKey] || PLINTH_SCULPTURE_SPECS.signal;
    return {
      ...work,
      title: sc.title,
      tag: sc.tag,
      copy: sc.copy,
      image: sc.image,
      trackKey: sc.trackKey,
      labHeadline: sc.labHeadline,
    };
  }
  if (work.id === "lienzos") {
    const cv = GALLERY_CANVAS_SPECS[activeCanvasIndex] || GALLERY_CANVAS_SPECS[0];
    return {
      ...work,
      title: cv.title,
      tag: cv.tag,
      copy: cv.copy,
      image: cv.photo,
      trackKey: cv.trackKey,
    };
  }
  return work;
}

function syncMonographPlayLabel() {
  if (!nodePlayBtn || !session) return;
  const meta = getCurrentWorkEffectiveMeta();
  const activeTrack = session.getActiveTrack();
  const isThisPlaying = !session.audio.paused && activeTrack.key === meta.trackKey;
  const targetTrack = session.catalog.find((t) => t.key === meta.trackKey) || activeTrack;
  nodePlayBtn.textContent = isThisPlaying
    ? `Pausar · ${targetTrack.title}`
    : `Escuchar · ${targetTrack.title}`;
}

/* ==========================================================================
   ONDA VERTICAL SIMETRICA EN CAPSULA FLOTANTE INFERIOR (FIEL A PROPUESTA C)
   ========================================================================== */
function drawPillWaveform(trackUrl, progressRatio = 0, isPlaying = false, liveEnergy = 0) {
  if (!pillWaveCanvas) return;
  const ctx = pillWaveCanvas.getContext("2d");
  if (!ctx) return;
  const W = pillWaveCanvas.width;
  const H = pillWaveCanvas.height;
  ctx.clearRect(0, 0, W, H);

  const env = TRACK_ENVELOPES[trackUrl];
  const barCount = 39;
  const step = W / barCount;
  const now = performance.now() * 0.014;

  for (let i = 0; i < barCount; i += 1) {
    const u = i / (barCount - 1);
    const envIdx = env && env.length ? Math.min(env.length - 1, Math.floor(u * env.length)) : -1;
    const rawEnv = envIdx >= 0 ? env[envIdx] : 0.72;
    // Silueta acustica modulada con picos y valles naturales como en Propuesta C
    const taper = Math.pow(Math.sin(u * Math.PI), 0.55);
    const packets =
      0.24 +
      0.76 * Math.abs(Math.sin(i * 0.78 + 0.4) * Math.cos(i * 0.31 - 0.2));
    const baseAmp = 0.1 + Math.pow(rawEnv, 1.6) * taper * packets * 0.88;
    const anim = isPlaying ? Math.sin(now + i * 0.85) * (0.12 + liveEnergy * 0.24) : 0;
    const amp = MathUtils.clamp(baseAmp + anim, 0.09, 0.96);
    const bh = Math.max(2, Math.round(amp * (H - 3)));
    const x = Math.round(i * step + step * 0.4);
    const y = Math.round((H - bh) * 0.5);

    if (u <= progressRatio && progressRatio > 0.005) {
      ctx.fillStyle = "#D21F2B";
    } else {
      ctx.fillStyle = isPlaying ? "rgba(243, 241, 235, 0.95)" : "rgba(243, 241, 235, 0.78)";
    }
    ctx.fillRect(x, y, 1.5, bh);
  }
}

/* ==========================================================================
   TEXTURAS Y GEOMETRIAS PROCEDURALES DE ALTA FIDELIDAD (PROPUESTA C)
   ========================================================================== */

function createArchitecturalConcreteAlbedo() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 2048;
  const g = c.getContext("2d");
  if (g) {
    g.fillStyle = "#c9c5bc";
    g.fillRect(0, 0, c.width, c.height);

    for (let i = 0; i < 1800; i += 1) {
      const x = (i * 173) % c.width;
      const y = (i * 311) % c.height;
      const r = 14 + (i % 58);
      g.fillStyle = i % 2 === 0 ? "rgba(24, 22, 20, 0.032)" : "rgba(255, 253, 248, 0.034)";
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }

    for (let i = 0; i < 10000; i += 1) {
      const x = (i * 97 + (i % 7) * 13) % c.width;
      const y = (i * 193 + (i % 11) * 17) % c.height;
      g.fillStyle = i % 3 === 0 ? "rgba(18, 17, 16, 0.085)" : "rgba(250, 248, 242, 0.07)";
      g.fillRect(x, y, 2, 2);
    }

    const edgeL = g.createLinearGradient(0, 0, 140, 0);
    edgeL.addColorStop(0, "rgba(16, 15, 14, 0.46)");
    edgeL.addColorStop(0.32, "rgba(16, 15, 14, 0.14)");
    edgeL.addColorStop(1, "rgba(16, 15, 14, 0)");
    g.fillStyle = edgeL;
    g.fillRect(0, 0, 140, c.height);

    const edgeR = g.createLinearGradient(c.width, 0, c.width - 140, 0);
    edgeR.addColorStop(0, "rgba(16, 15, 14, 0.46)");
    edgeR.addColorStop(0.32, "rgba(16, 15, 14, 0.14)");
    edgeR.addColorStop(1, "rgba(16, 15, 14, 0)");
    g.fillStyle = edgeR;
    g.fillRect(c.width - 140, 0, 140, c.height);

    // Costura longitudinal central fina
    g.fillStyle = "rgba(26, 24, 22, 0.36)";
    g.fillRect(c.width * 0.5 - 1.5, 0, 3, c.height);
    g.fillStyle = "rgba(255, 255, 255, 0.13)";
    g.fillRect(c.width * 0.5 + 1.5, 0, 1.5, c.height);

    // Juntas transversales de dilatacion
    for (let y = 128; y < c.height; y += 256) {
      g.fillStyle = "rgba(26, 24, 22, 0.38)";
      g.fillRect(0, y, c.width, 3);
      g.fillStyle = "rgba(255, 255, 255, 0.12)";
      g.fillRect(0, y + 3, c.width, 1.5);
    }
  }
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.wrapS = ClampToEdgeWrapping;
  tex.wrapT = RepeatWrapping;
  tex.repeat.set(1, 2);
  return tex;
}

function createSoftVolumetricBeamTexture() {
  const W = 128;
  const H = 256;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d");
  if (g) {
    const img = g.createImageData(W, H);
    const d = img.data;
    for (let y = 0; y < H; y += 1) {
      const v = y / (H - 1);
      const spread = 0.11 + v * 0.85;
      const vertFade = Math.pow(1 - v, 1.18) * MathUtils.smoothstep(v, 0.0, 0.04);
      for (let x = 0; x < W; x += 1) {
        const u = (x / (W - 1)) * 2 - 1;
        const normX = Math.abs(u) / spread;
        const radial = normX >= 1 ? 0 : Math.pow(Math.cos(normX * Math.PI * 0.5), 2.0);
        const alpha = MathUtils.clamp(radial * vertFade, 0, 1);
        const o = (y * W + x) * 4;
        d[o] = 250;
        d[o + 1] = 248;
        d[o + 2] = 243;
        d[o + 3] = Math.round(alpha * 255);
      }
    }
    g.putImageData(img, 0, 0);
  }
  const tex = new CanvasTexture(c);
  tex.minFilter = LinearFilter;
  tex.magFilter = LinearFilter;
  return tex;
}

function createLampHaloTexture() {
  const S = 128;
  const c = document.createElement("canvas");
  c.width = S;
  c.height = S;
  const g = c.getContext("2d");
  if (g) {
    const grad = g.createRadialGradient(S * 0.5, S * 0.5, 2, S * 0.5, S * 0.5, S * 0.5);
    grad.addColorStop(0, "rgba(255, 254, 248, 1.0)");
    grad.addColorStop(0.18, "rgba(255, 252, 244, 0.85)");
    grad.addColorStop(0.45, "rgba(245, 242, 234, 0.22)");
    grad.addColorStop(1, "rgba(245, 242, 234, 0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, S, S);
  }
  return new CanvasTexture(c);
}

function loadSilverGelatinTexture(url, onReady) {
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.onload = () => {
    const W = 768;
    const H = 960;
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const g = c.getContext("2d");
    if (g) {
      g.fillStyle = "#080808";
      g.fillRect(0, 0, W, H);

      const iw = img.naturalWidth || W;
      const ih = img.naturalHeight || H;
      const targetAsp = W / H;
      const srcAsp = iw / ih;
      let sx = 0;
      let sy = 0;
      let sw = iw;
      let sh = ih;
      if (srcAsp > targetAsp) {
        sw = ih * targetAsp;
        sx = (iw - sw) * 0.5;
      } else {
        sh = iw / targetAsp;
        sy = (ih - sh) * 0.25;
      }
      g.drawImage(img, sx, sy, sw, sh, 0, 0, W, H);

      const frame = g.getImageData(0, 0, W, H);
      const d = frame.data;
      for (let i = 0; i < d.length; i += 4) {
        const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        const n = lum / 255;
        const curved = MathUtils.clamp((n - 0.45) * 1.36 + 0.48, 0, 1);
        const v = Math.round(curved * 246);
        d[i] = v;
        d[i + 1] = v;
        d[i + 2] = Math.round(v * 0.985);
      }
      g.putImageData(frame, 0, 0);

      const vig = g.createRadialGradient(W * 0.5, H * 0.46, W * 0.26, W * 0.5, H * 0.5, H * 0.74);
      vig.addColorStop(0, "rgba(0,0,0,0)");
      vig.addColorStop(1, "rgba(0,0,0,0.48)");
      g.fillStyle = vig;
      g.fillRect(0, 0, W, H);
    }
    const tex = new CanvasTexture(c);
    tex.colorSpace = SRGBColorSpace;
    onReady(tex);
  };
  img.src = url;
}

/**
 * Brochazo impasto organico de oleo/acrilico sangre de toro con cabeza redondeada de carga espesa,
 * surcos oscuros chiaroscuro entre cerdas y puntas rasgadas de cerda seca (fiel a Propuesta C).
 */
function createBristleImpastoTextures({ seed = 1 } = {}) {
  const W = 896;
  const H = 320;
  const colCanvas = document.createElement("canvas");
  colCanvas.width = W;
  colCanvas.height = H;
  const cg = colCanvas.getContext("2d");

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = W;
  bumpCanvas.height = H;
  const bg = bumpCanvas.getContext("2d");

  if (cg && bg) {
    bg.fillStyle = "#000000";
    bg.fillRect(0, 0, W, H);

    // 1. Base cremosa ahusada con borde irregular (cabeza gruesa a la izquierda, cola seca a la derecha)
    const drawTaperedCore = (ctx, color, yOff = 0, scaleY = 1) => {
      ctx.save();
      ctx.translate(0, yOff);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(34, H * 0.54);
      ctx.bezierCurveTo(28, H * (0.5 - 0.3 * scaleY), 180, H * (0.41 - 0.3 * scaleY), 440, H * (0.45 - 0.25 * scaleY));
      ctx.bezierCurveTo(640, H * (0.47 - 0.2 * scaleY), 760, H * (0.48 - 0.1 * scaleY), 802, H * 0.49);
      ctx.bezierCurveTo(770, H * (0.52 + 0.12 * scaleY), 635, H * (0.55 + 0.22 * scaleY), 425, H * (0.56 + 0.26 * scaleY));
      ctx.bezierCurveTo(185, H * (0.59 + 0.28 * scaleY), 40, H * (0.57 + 0.26 * scaleY), 34, H * 0.54);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    // Sombra proyectada densa del labio de pintura sobre la gelatina de plata
    drawTaperedCore(cg, "rgba(6, 2, 2, 0.62)", 11, 1.04);
    // Masa principal sangre de toro profunda (evita rojo neon plano)
    drawTaperedCore(cg, "rgba(112, 8, 12, 0.98)", 0, 0.96);
    drawTaperedCore(bg, "rgba(148, 148, 148, 1.0)", 0, 0.96);

    // 2. Surcos longitudinales de cerdas gruesas, valles en sombra y colas rasgadas de cerda seca
    for (let s = 0; s < 96; s += 1) {
      const t = s / 95;
      const envelope = Math.sin(t * Math.PI);
      const yMid = H * (0.24 + t * 0.52) + Math.sin(s * 1.9 + seed) * 4.5;
      const x0 = 36 + (1 - envelope) * 28 + ((s * 13 + seed * 19) % 28);
      // Cerdas individuales que se separan en puntas secas hacia el extremo derecho
      const dryTail = ((s * 37 + seed * 17) % 128);
      const x1 = W - 22 - dryTail * (1 - envelope * 0.42);
      const bend = (t - 0.5) * 24 + Math.cos(s * 0.9) * 7;
      const lw = 1.6 + ((s * 7 + seed * 3) % 7) * (0.48 + envelope * 0.72);

      const tone = (s * 11 + seed * 5) % 14;
      const col =
        tone < 4
          ? "rgba(68, 3, 6, 0.92)"
          : tone < 10
            ? "rgba(146, 12, 17, 0.92)"
            : "rgba(188, 22, 28, 0.88)";

      cg.strokeStyle = col;
      cg.lineWidth = lw;
      cg.lineCap = "round";
      cg.beginPath();
      cg.moveTo(x0, yMid);
      cg.bezierCurveTo(W * 0.33, yMid - 15 + bend * 0.4, W * 0.66, yMid + 11 - bend * 0.3, x1, yMid + bend * 0.28);
      cg.stroke();

      const ridgeB = tone < 4 ? 55 + ((s * 19) % 45) : 145 + ((s * 37) % 110);
      bg.strokeStyle = `rgba(${ridgeB}, ${ridgeB}, ${ridgeB}, 0.94)`;
      bg.lineWidth = Math.max(1.3, lw * 0.65);
      bg.lineCap = "round";
      bg.beginPath();
      cg.moveTo(x0, yMid);
      bg.moveTo(x0, yMid);
      bg.bezierCurveTo(W * 0.33, yMid - 15 + bend * 0.4, W * 0.66, yMid + 11 - bend * 0.3, x1, yMid + bend * 0.28);
      bg.stroke();
    }

    // 3. Cresta humeda de espatula en el borde inferior-izquierdo (acumulacion de carga)
    cg.strokeStyle = "rgba(198, 26, 32, 0.72)";
    cg.lineWidth = 5.5;
    cg.lineCap = "round";
    cg.beginPath();
    cg.moveTo(48, H * 0.64);
    cg.bezierCurveTo(190, H * 0.75, 420, H * 0.72, 610, H * 0.63);
    cg.stroke();
  }

  const colorTex = new CanvasTexture(colCanvas);
  colorTex.colorSpace = SRGBColorSpace;
  const bumpTex = new CanvasTexture(bumpCanvas);
  return { colorTex, bumpTex };
}

/**
 * Estarcido tipografico S | C 100% horizontal y nitido sobre el primer bastidor (fiel a Propuesta C).
 */
function createUprightSicStencilTexture() {
  const W = 512;
  const H = 224;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d");
  if (g) {
    g.clearRect(0, 0, W, H);
    g.font = '600 108px "Oswald", "Helvetica Neue", Arial, sans-serif';
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.shadowColor = "rgba(12, 2, 3, 0.72)";
    g.shadowBlur = 10;
    g.fillStyle = "rgba(244, 241, 234, 0.96)";
    g.fillText("S", W * 0.5 - 92, H * 0.52);
    g.fillText("C", W * 0.5 + 92, H * 0.52);

    g.shadowBlur = 4;
    g.fillStyle = "#C91922";
    g.fillRect(W * 0.5 - 4, H * 0.52 - 46, 8, 92);
  }
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

/**
 * Construye un convoy ferroviario metropolitano / industrial de 3 vagones acoplados
 * en acero carbon mate sentado exactamente sobre los rieles izquierdos (fiel a Propuesta C).
 */
function buildArchitecturalMetroConsist(metalNormal, metalRough, useMaps = true) {
  const group = new Group();

  const bodyMat = new MeshStandardMaterial({
    color: 0x31302e,
    roughness: 0.56,
    metalness: 0.24,
    normalMap: useMaps ? metalNormal : null,
    normalScale: new Vector2(0.36, 0.36),
    roughnessMap: useMaps ? metalRough : null,
  });

  const panelRibMat = new MeshStandardMaterial({
    color: 0x3d3b38,
    roughness: 0.48,
    metalness: 0.28,
  });

  const darkTrimMat = new MeshStandardMaterial({
    color: 0x171615,
    roughness: 0.64,
    metalness: 0.3,
  });

  const glassMat = new MeshStandardMaterial({
    color: 0x0b0c0e,
    roughness: 0.14,
    metalness: 0.78,
  });

  const carW = 1.98;
  const carH = 2.42;
  const hw = carW * 0.5;
  const profile = new Shape();
  profile.moveTo(-hw, 0);
  profile.lineTo(hw, 0);
  profile.lineTo(hw, carH - 0.36);
  profile.quadraticCurveTo(hw, carH, hw - 0.34, carH);
  profile.lineTo(-hw + 0.34, carH);
  profile.quadraticCurveTo(-hw, carH, -hw, carH - 0.36);
  profile.closePath();

  const coachLen = 7.2;
  const hullGeo = new ExtrudeGeometry(profile, {
    depth: coachLen,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  hullGeo.translate(0, 0, -coachLen);

  const beltGeo = new BoxGeometry(0.035, 0.055, coachLen - 0.16);
  const eavesGeo = new BoxGeometry(0.03, 0.05, coachLen - 0.16);
  const underGeo = new BoxGeometry(1.76, 0.24, coachLen - 0.2);
  const bogieGeo = new BoxGeometry(1.52, 0.2, 1.35);
  const ribGeo = new BoxGeometry(0.07, 0.05, coachLen - 0.4);
  const doorOuterGeo = new BoxGeometry(0.045, 1.88, 1.02);
  const doorRecessGeo = new BoxGeometry(0.05, 1.8, 0.92);
  const doorGlassGeo = new BoxGeometry(0.06, 0.84, 0.32);
  const winFrameGeo = new BoxGeometry(0.045, 0.94, 1.06);
  const winGlassGeo = new BoxGeometry(0.055, 0.78, 0.92);

  // Ruedas instanciadas en 1 solo draw call para todo el convoy
  const wheelGeo = new CylinderGeometry(0.19, 0.19, 0.08, 10);
  wheelGeo.rotateZ(Math.PI * 0.5);
  const wheelsInst = new InstancedMesh(wheelGeo, panelRibMat, 16);
  const wm = new Matrix4();
  let wi = 0;

  for (let c = 0; c < 2; c += 1) {
    const cz = -c * (coachLen + 0.42);
    const coach = new Group();
    coach.position.z = cz;

    const hull = new Mesh(hullGeo, bodyMat);
    hull.position.y = 0.38;
    coach.add(hull);

    // Molduras longitudinales en el costado derecho (visible hacia el anden central)
    const beltRail = new Mesh(beltGeo, panelRibMat);
    beltRail.position.set(hw + 0.014, 1.18, -coachLen * 0.5);
    coach.add(beltRail);

    const eavesRail = new Mesh(eavesGeo, panelRibMat);
    eavesRail.position.set(hw + 0.01, 2.34, -coachLen * 0.5);
    coach.add(eavesRail);

    const underFrame = new Mesh(underGeo, darkTrimMat);
    underFrame.position.set(0, 0.26, -coachLen * 0.5);
    coach.add(underFrame);

    [-1.15, -coachLen + 1.15].forEach((bz) => {
      const bogie = new Mesh(bogieGeo, darkTrimMat);
      bogie.position.set(0, 0.18, bz);
      coach.add(bogie);

      [-0.42, 0.42].forEach((wzOff) => {
        [-0.44, 0.44].forEach((wx) => {
          wm.makeTranslation(wx, 0.19, cz + bz + wzOff);
          wheelsInst.setMatrixAt(wi, wm);
          wi += 1;
        });
      });
    });

    [-0.42, 0, 0.42].forEach((rx) => {
      const rib = new Mesh(ribGeo, panelRibMat);
      rib.position.set(rx, 0.38 + carH + 0.02, -coachLen * 0.5);
      coach.add(rib);
    });

    // Puertas dobles corredizas y ventanas en el costado orientado al anden (+X)
    for (let slot = 0; slot < 5; slot += 1) {
      const sz = -0.82 - slot * 1.38;
      const isDoor = slot === 1 || slot === 3;
      if (isDoor) {
        const doorOuter = new Mesh(doorOuterGeo, panelRibMat);
        doorOuter.position.set(hw + 0.01, 1.34, sz);
        coach.add(doorOuter);

        const doorRecess = new Mesh(doorRecessGeo, darkTrimMat);
        doorRecess.position.set(hw + 0.014, 1.34, sz);
        coach.add(doorRecess);

        [-0.23, 0.23].forEach((dw) => {
          const dGlass = new Mesh(doorGlassGeo, glassMat);
          dGlass.position.set(hw + 0.018, 1.68, sz + dw);
          coach.add(dGlass);
        });
      } else {
        const wFrame = new Mesh(winFrameGeo, panelRibMat);
        wFrame.position.set(hw + 0.01, 1.7, sz);
        coach.add(wFrame);

        const wGlass = new Mesh(winGlassGeo, glassMat);
        wGlass.position.set(hw + 0.016, 1.7, sz);
        coach.add(wGlass);
      }
    }

    if (c === 0) {
      [-0.54, 0.54].forEach((fx) => {
        const cabFrame = new Mesh(new BoxGeometry(0.64, 0.88, 0.06), panelRibMat);
        cabFrame.position.set(fx, 1.74, 0.018);
        coach.add(cabFrame);

        const cabWin = new Mesh(new BoxGeometry(0.56, 0.78, 0.08), glassMat);
        cabWin.position.set(fx, 1.74, 0.025);
        coach.add(cabWin);
      });
      const frontDoorFrame = new Mesh(new BoxGeometry(0.44, 1.74, 0.06), panelRibMat);
      frontDoorFrame.position.set(0, 1.32, 0.016);
      coach.add(frontDoorFrame);

      const frontDoor = new Mesh(new BoxGeometry(0.36, 1.66, 0.075), darkTrimMat);
      frontDoor.position.set(0, 1.32, 0.022);
      coach.add(frontDoor);

      const frontDoorWin = new Mesh(new BoxGeometry(0.22, 0.64, 0.085), glassMat);
      frontDoorWin.position.set(0, 1.72, 0.028);
      coach.add(frontDoorWin);

      const destBox = new Mesh(new BoxGeometry(1.18, 0.18, 0.08), glassMat);
      destBox.position.set(0, 2.38, 0.015);
      coach.add(destBox);

      const bumper = new Mesh(new BoxGeometry(1.96, 0.22, 0.16), darkTrimMat);
      bumper.position.set(0, 0.42, 0.08);
      coach.add(bumper);

      const coupler = new Mesh(new BoxGeometry(0.28, 0.18, 0.36), panelRibMat);
      coupler.position.set(0, 0.32, 0.2);
      coach.add(coupler);

      [-0.68, 0.68].forEach((lx) => {
        const lampRing = new Mesh(new CylinderGeometry(0.105, 0.105, 0.08, 12), panelRibMat);
        lampRing.rotation.x = Math.PI * 0.5;
        lampRing.position.set(lx, 0.78, 0.04);
        coach.add(lampRing);
      });
    } else {
      const bellow = new Mesh(new BoxGeometry(1.62, 2.1, 0.44), darkTrimMat);
      bellow.position.set(0, 1.45, 0.22);
      coach.add(bellow);
    }

    group.add(coach);
  }

  wheelsInst.instanceMatrix.needsUpdate = true;
  group.add(wheelsInst);
  return group;
}

function createChiseledCrystalGeometry(radius = 0.18, height = 1.4, sides = 5, shear = 0.28) {
  const geo = new CylinderGeometry(radius * 0.68, radius, height * 0.7, sides, 1, false);
  geo.translate(0, height * 0.35, 0);

  const tipH = height * 0.36;
  const cone = new ConeGeometry(radius * 0.68, tipH, sides, 1, false);
  cone.translate(0, height * 0.7 + tipH * 0.5, 0);

  const g1 = geo.toNonIndexed();
  const g2 = cone.toNonIndexed();
  const p1 = g1.attributes.position.array;
  const p2 = g2.attributes.position.array;
  const merged = new Float32Array(p1.length + p2.length);
  merged.set(p1, 0);
  merged.set(p2, p1.length);

  for (let i = 0; i < merged.length; i += 3) {
    const y = merged[i + 1];
    if (y > height * 0.52) {
      merged[i] += (y - height * 0.52) * shear;
    }
  }

  const out = new BufferGeometry();
  out.setAttribute("position", new BufferAttribute(merged, 3));
  out.computeVertexNormals();
  g1.dispose();
  g2.dispose();
  return out;
}

if (canvas) {
  bootChiaroscuroStation(canvas);
}

function bootChiaroscuroStation(canvasEl) {
  let renderer = null;
  try {
    renderer = new WebGLRenderer({
      canvas: canvasEl,
      antialias: window.innerWidth > 860,
      alpha: false,
      powerPreference: "high-performance",
    });
  } catch {
    if (loaderMsg) loaderMsg.textContent = "WebGL no disponible en este navegador.";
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
  renderer.toneMappingExposure = 1.16;
  renderer.setPixelRatio(softwarePacing ? 0.62 : Math.min(window.devicePixelRatio || 1, 1.65));

  window.addEventListener("pagehide", () => {
    try {
      renderer.dispose();
    } catch {
      // Ignorar al salir
    }
  });

  const scene = new Scene();
  scene.background = new Color(0x070707);
  scene.fog = new FogExp2(0x090909, 0.043);

  const camera = new PerspectiveCamera(42, window.innerWidth / Math.max(1, window.innerHeight), 0.15, 95);

  /* ========================================================================
     1. ILUMINACION CHIAROSCURO REAL (3 SPOTLIGHTS CALIBRADOS + HACES DE BRUMA)
     ======================================================================== */
  const hemiLight = new HemisphereLight(0xdedad2, 0x090909, 0.32);
  scene.add(hemiLight);

  // Luz rasante frontal-superior que esculpe las facetas del crater, el costado del tren y el anden
  const frontFill = new DirectionalLight(0xf3efe6, 0.56);
  frontFill.position.set(-0.9, 5.2, 8.8);
  scene.add(frontFill);

  const beamTex = createSoftVolumetricBeamTexture();
  const haloTex = createLampHaloTexture();

  const makeVolumetricBeam = (
    x,
    topY,
    z,
    targetX,
    targetY,
    targetZ,
    widthBottom,
    opacity,
    showFixture = true
  ) => {
    const start = new Vector3(x, topY, z);
    const end = new Vector3(targetX, targetY, targetZ);
    const dir = end.clone().sub(start);
    const len = dir.length();
    const mid = start.clone().add(end).multiplyScalar(0.5);

    const holder = new Group();
    holder.position.copy(mid);
    holder.quaternion.setFromUnitVectors(new Vector3(0, -1, 0), dir.clone().normalize());

    const mat = new MeshBasicMaterial({
      map: beamTex,
      transparent: true,
      opacity,
      blending: AdditiveBlending,
      side: DoubleSide,
      depthWrite: false,
    });

    const angles = softwarePacing ? [0, Math.PI * 0.5] : [0, Math.PI * 0.5, Math.PI * 0.25];
    angles.forEach((rotY) => {
      const plane = new Mesh(new PlaneGeometry(widthBottom, len), mat);
      plane.rotation.y = rotY;
      holder.add(plane);
    });
    scene.add(holder);

    if (showFixture) {
      const halo = new Mesh(
        new PlaneGeometry(0.56, 0.56),
        new MeshBasicMaterial({
          map: haloTex,
          transparent: true,
          blending: AdditiveBlending,
          side: DoubleSide,
          depthWrite: false,
        })
      );
      halo.position.set(x, topY - 0.03, z);
      halo.lookAt(0, 1.6, 9.5);
      scene.add(halo);
    }
    return mat;
  };

  // SpotLight 1: Anden en primer plano, Crater de Cristal y flanco derecho del Tren
  const spotFore = new SpotLight(0xfffaf0, 108, 25, 0.74, 0.94, 1.18);
  spotFore.position.set(-0.85, 8.2, 4.4);
  spotFore.target.position.set(-0.55, 0.2, 1.4);
  scene.add(spotFore, spotFore.target);

  makeVolumetricBeam(-1.65, 6.9, 0.8, -2.5, 0.0, -0.4, 4.4, 0.125, false);
  makeVolumetricBeam(-0.55, 7.2, 1.2, 0.15, 0.0, 2.3, 4.6, 0.115, false);
  makeVolumetricBeam(-1.28, 4.55, -3.35, -1.85, 0.0, -3.75, 3.0, 0.15, true);

  // SpotLight 2: Luminaria cenital central visible coronando Gesto: Signal con penumbra sedosa
  const spotPlinth = new SpotLight(0xfffcf5, 96, 22, 0.48, 0.96, 1.18);
  spotPlinth.position.set(0.0, 4.55, -5.65);
  spotPlinth.target.position.set(0.0, 0.9, -5.65);
  scene.add(spotPlinth, spotPlinth.target);
  makeVolumetricBeam(0.0, 4.48, -5.65, 0.0, 0.0, -5.65, 2.85, 0.185, true);

  // SpotLight 3: Galeria derecha iluminando los 4 bastidores B/N suspendidos y rieles derechos
  const spotGallery = new SpotLight(0xfffaf2, 102, 26, 0.72, 0.92, 1.18);
  spotGallery.position.set(1.25, 8.0, -0.6);
  spotGallery.target.position.set(3.4, 1.8, -1.5);
  scene.add(spotGallery, spotGallery.target);
  makeVolumetricBeam(1.56, 4.92, -1.75, 3.05, 0.15, -2.05, 3.35, 0.145, true);
  makeVolumetricBeam(2.75, 7.1, 1.9, 3.25, 0.4, 2.15, 3.2, 0.095, false);

  // Luz roja profunda en el nucleo del Crater de Cristal
  const craterCoreLight = new PointLight(0xd21f2b, 18, 3.8, 1.55);
  craterCoreLight.position.set(0.0, 0.34, 2.05);
  scene.add(craterCoreLight);

  /* ========================================================================
     2. ARQUITECTURA SIMETRICA: ANDEN CENTRAL + 2 VIAS + ANDENES EXTERIORES
     ======================================================================== */
  const texLoader = new TextureLoader();
  const concreteAlbedo = createArchitecturalConcreteAlbedo();
  const concreteNormal = texLoader.load(
    "./assets/textures/Concrete032/Concrete032_1K-JPG_NormalGL.jpg",
    () => wakeStationLoop(3)
  );
  const concreteRough = texLoader.load(
    "./assets/textures/Concrete032/Concrete032_1K-JPG_Roughness.jpg",
    () => wakeStationLoop(3)
  );
  [concreteNormal, concreteRough].forEach((t) => {
    t.wrapS = RepeatWrapping;
    t.wrapT = RepeatWrapping;
    t.repeat.set(3, 16);
  });

  const metalNormal = texLoader.load("./assets/textures/PaintedMetal004/PaintedMetal004_1K-JPG_NormalGL.jpg");
  const metalRough = texLoader.load("./assets/textures/PaintedMetal004/PaintedMetal004_1K-JPG_Roughness.jpg");
  [metalNormal, metalRough].forEach((t) => {
    t.wrapS = RepeatWrapping;
    t.wrapT = RepeatWrapping;
    t.repeat.set(2, 2);
  });

  const barkNormal = texLoader.load("./assets/textures/Bark007/Bark007_1K-JPG_NormalGL.jpg");
  const useSecondaryMaps = !softwarePacing;

  const centralSlabMat = new MeshStandardMaterial({
    map: concreteAlbedo,
    normalMap: concreteNormal,
    normalScale: new Vector2(0.42, 0.42),
    roughnessMap: useSecondaryMaps ? concreteRough : null,
    roughness: 0.86,
    metalness: 0.04,
  });

  const outerLedgeMat = new MeshStandardMaterial({
    map: concreteAlbedo,
    normalMap: useSecondaryMaps ? concreteNormal : null,
    normalScale: new Vector2(0.38, 0.38),
    color: 0xa8a49c,
    roughness: 0.88,
    metalness: 0.04,
  });

  const slabWallMat = new MeshStandardMaterial({
    color: 0x45413d,
    normalMap: useSecondaryMaps ? concreteNormal : null,
    roughness: 0.9,
    metalness: 0.05,
  });

  const centralPlatform = new Mesh(
    new BoxGeometry(4.7, 0.76, 36),
    [slabWallMat, slabWallMat, centralSlabMat, slabWallMat, slabWallMat, slabWallMat]
  );
  centralPlatform.position.set(0, -0.38, -5.0);
  scene.add(centralPlatform);

  [-7.15, 7.15].forEach((lx) => {
    const outerPlatform = new Mesh(
      new BoxGeometry(5.2, 0.74, 36),
      [slabWallMat, slabWallMat, outerLedgeMat, slabWallMat, slabWallMat, slabWallMat]
    );
    outerPlatform.position.set(lx, -0.39, -5.0);
    scene.add(outerPlatform);
  });

  const hallWallMat = new MeshStandardMaterial({ color: 0x111111, roughness: 0.94 });
  const pilasterGeo = new BoxGeometry(0.45, 12, 0.32);
  const pilasterInst = new InstancedMesh(pilasterGeo, hallWallMat, 18);
  const instM = new Matrix4();
  let pIdx = 0;
  [-9.6, 9.6].forEach((wx) => {
    const wall = new Mesh(new BoxGeometry(0.3, 12, 36), hallWallMat);
    wall.position.set(wx, 5.2, -5.0);
    scene.add(wall);

    for (let pz = 7; pz >= -21; pz -= 3.5) {
      instM.makeTranslation(wx > 0 ? wx - 0.2 : wx + 0.2, 5.2, pz);
      pilasterInst.setMatrixAt(pIdx, instM);
      pIdx += 1;
    }
  });
  pilasterInst.instanceMatrix.needsUpdate = true;
  scene.add(pilasterInst);

  const railSteelMat = new MeshStandardMaterial({
    color: 0xb8b5ae,
    roughness: 0.26,
    metalness: 0.86,
  });
  const railCrownMat = new MeshStandardMaterial({
    color: 0xf4f2ec,
    emissive: 0x262523,
    emissiveIntensity: 0.24,
    roughness: 0.14,
    metalness: 0.68,
  });
  const sleeperMat = new MeshStandardMaterial({ color: 0x262422, roughness: 0.88 });
  const ballastMat = new MeshStandardMaterial({ color: 0x141312, roughness: 0.95 });
  const sleeperGeo = new BoxGeometry(1.54, 0.06, 0.18);

  const buildRailwayTrack = (centerX) => {
    const bed = new Mesh(new BoxGeometry(2.24, 0.14, 36), ballastMat);
    bed.position.set(centerX, -0.78, -5.0);
    scene.add(bed);

    [-0.44, 0.44].forEach((ro) => {
      const rail = new Mesh(new BoxGeometry(0.068, 0.11, 36), railSteelMat);
      rail.position.set(centerX + ro, -0.66, -5.0);
      scene.add(rail);

      const crown = new Mesh(new BoxGeometry(0.056, 0.018, 36), railCrownMat);
      crown.position.set(centerX + ro, -0.6, -5.0);
      scene.add(crown);
    });

    const sleeperCoords = [];
    for (let sz = 11.5; sz >= -21.5; sz -= 0.6) {
      sleeperCoords.push(sz);
    }
    const sleepersInst = new InstancedMesh(sleeperGeo, sleeperMat, sleeperCoords.length);
    sleeperCoords.forEach((sz, idx) => {
      instM.makeTranslation(centerX, -0.71, sz);
      sleepersInst.setMatrixAt(idx, instM);
    });
    sleepersInst.instanceMatrix.needsUpdate = true;
    scene.add(sleepersInst);
  };

  buildRailwayTrack(-3.45);
  buildRailwayTrack(3.45);

  const interactiveTargets = [];
  const registerHit = (obj, workIdx, extra = {}) => {
    obj.userData = { ...obj.userData, workIdx, ...extra };
    interactiveTargets.push(obj);
  };

  /* ========================================================================
     3. [01] TREN METROPOLITANO EN CARBON MATE SOBRE VIA IZQUIERDA
     ======================================================================== */
  const trainGroup = new Group();
  trainGroup.position.set(-3.45, -0.61, -0.35);
  scene.add(trainGroup);

  const metroConsist = buildArchitecturalMetroConsist(metalNormal, metalRough, useSecondaryMaps);
  trainGroup.add(metroConsist);

  const trainCabGlow = new PointLight(0xd21f2b, 0.35, 3.2, 1.8);
  trainCabGlow.position.set(0.0, 1.65, -0.5);
  trainGroup.add(trainCabGlow);

  const trainHitBox = new Mesh(
    new BoxGeometry(2.1, 2.75, 16.0),
    new MeshBasicMaterial({ visible: false })
  );
  trainHitBox.position.set(0, 1.45, -7.8);
  trainGroup.add(trainHitBox);
  registerHit(trainHitBox, 0, { kind: "train" });

  /* ========================================================================
     4. [02] CRATER CENTRAL DE 36 CRISTALES FACETADOS CON CORONA ABIERTA
     ======================================================================== */
  const craterGroup = new Group();
  craterGroup.position.set(0.0, 0.0, 2.05);
  scene.add(craterGroup);

  const pitDisc = new Mesh(
    new CircleGeometry(0.72, 20),
    new MeshBasicMaterial({ color: 0x050404 })
  );
  pitDisc.rotation.x = -Math.PI * 0.5;
  pitDisc.position.y = 0.008;
  craterGroup.add(pitDisc);

  const rubbleGeo = new IcosahedronGeometry(0.11, 0);
  const rubbleMat = new MeshStandardMaterial({
    color: 0x262422,
    roughness: 0.84,
    flatShading: true,
  });
  for (let r = 0; r < 22; r += 1) {
    const ang = (r / 22) * Math.PI * 2 + (r % 3) * 0.11;
    const rad = 0.64 + (r % 4) * 0.065;
    const chunk = new Mesh(rubbleGeo, rubbleMat);
    chunk.position.set(Math.cos(ang) * rad * 1.15, 0.02, Math.sin(ang) * rad * 0.78);
    chunk.scale.set(1.22, 0.32 + (r % 3) * 0.12, 0.85);
    chunk.rotation.set(r * 0.5, ang, r * 0.3);
    craterGroup.add(chunk);
  }

  const obsidianFacetMat = new MeshStandardMaterial({
    color: 0x2a292d,
    emissive: 0x1c0204,
    emissiveIntensity: 0.18,
    roughness: 0.2,
    metalness: 0.54,
    flatShading: true,
  });

  const deepGarnetFacetMat = new MeshStandardMaterial({
    color: 0x3f0a0f,
    emissive: 0x5c050a,
    emissiveIntensity: 0.34,
    roughness: 0.18,
    metalness: 0.46,
    flatShading: true,
  });

  const crystalShards = [];
  const SHARD_COUNT = 36;

  for (let i = 0; i < SHARD_COUNT; i += 1) {
    const tier = i < 10 ? 0 : i < 24 ? 1 : 2;
    const tierIdx = tier === 0 ? i : tier === 1 ? i - 10 : i - 24;
    const tierTotal = tier === 0 ? 10 : tier === 1 ? 14 : 12;

    const ang = (tierIdx / tierTotal) * Math.PI * 2 + tier * 0.35 + Math.sin(i * 2.1) * 0.1;
    // Corona abierta en V en el centro para enmarcar limpio el pedestal de Gesto: Signal al fondo
    const lateralWeight = Math.abs(Math.cos(ang));
    const radiusPos =
      tier === 0
        ? 0.18 + (i % 3) * 0.055
        : tier === 1
          ? 0.39 + (i % 3) * 0.075
          : 0.62 + (i % 3) * 0.08;
    const rawH =
      tier === 0
        ? 0.72 + lateralWeight * 0.48 + (i % 3) * 0.09
        : tier === 1
          ? 0.6 + lateralWeight * 0.34 + (i % 4) * 0.08
          : 0.32 + (i % 3) * 0.09;
    const thick = tier === 0 ? 0.105 : tier === 1 ? 0.092 : 0.068;
    const tilt =
      tier === 0
        ? 0.24 + lateralWeight * 0.12 + (i % 3) * 0.05
        : tier === 1
          ? 0.5 + (i % 3) * 0.08
          : 0.96 + (i % 3) * 0.12;

    const geo = createChiseledCrystalGeometry(
      thick,
      rawH,
      i % 2 === 0 ? 5 : 6,
      (i % 2 === 0 ? 1 : -1) * 0.22
    );
    const mat = i % 3 === 0 ? deepGarnetFacetMat : obsidianFacetMat;
    const pivot = new Group();
    pivot.position.set(Math.cos(ang) * radiusPos * 1.15, -0.04, Math.sin(ang) * radiusPos * 0.78);
    pivot.rotation.y = -ang;
    pivot.rotation.z = -tilt;

    const crystalMesh = new Mesh(geo, mat);
    crystalMesh.rotation.y = i * 0.8;
    pivot.add(crystalMesh);
    craterGroup.add(pivot);

    const shardEntry = {
      pivot,
      mesh: crystalMesh,
      band: tier,
      baseTilt: -tilt,
      hoverBoost: 0,
      phase: i * 0.65,
    };
    crystalShards.push(shardEntry);
    registerHit(crystalMesh, 1, { kind: "crystal", shardIdx: i });
  }

  /* ========================================================================
     5. [03] CUATRO BASTIDORES MONUMENTALES B/N COLGADOS CON IMPASTO 3D
     ======================================================================== */
  const wireMat = new MeshBasicMaterial({ color: 0x8a8680 });
  const frameBackMat = new MeshStandardMaterial({ color: 0x0b0b0b, roughness: 0.86 });
  const uprightSicTex = createUprightSicStencilTexture();
  const hangingCanvases = [];

  GALLERY_CANVAS_SPECS.forEach((spec, idx) => {
    const ceilingPivot = new Group();
    ceilingPivot.position.set(3.38, 8.9, spec.z);
    scene.add(ceilingPivot);

    const dropDist = 6.76;
    const wireSpread = spec.w * 0.36;
    [-wireSpread, wireSpread].forEach((wz) => {
      const wire = new Mesh(new CylinderGeometry(0.0085, 0.0085, dropDist, 4), wireMat);
      wire.position.set(0, -dropDist * 0.5 + 0.6, wz);
      ceilingPivot.add(wire);
    });

    const board = new Group();
    board.position.set(0, -dropDist, 0);
    board.rotation.y = -Math.PI * 0.5;
    ceilingPivot.add(board);

    const slab = new Mesh(new BoxGeometry(spec.w, spec.h, 0.055), frameBackMat);
    board.add(slab);

    const photoMat = new MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.62,
      metalness: 0.04,
    });
    loadSilverGelatinTexture(spec.photo, (bwTex) => {
      photoMat.map = bwTex;
      photoMat.needsUpdate = true;
      wakeStationLoop(4);
    });

    const photoPlane = new Mesh(new PlaneGeometry(spec.w - 0.03, spec.h - 0.03), photoMat);
    photoPlane.position.z = 0.03;
    board.add(photoPlane);

    const { colorTex, bumpTex } = createBristleImpastoTextures({
      seed: idx + 1,
    });

    const slashGeo = new PlaneGeometry(spec.w * 1.04 * spec.slashScale, 0.8 * spec.slashScale, 32, 10);
    const posAttr = slashGeo.attributes.position;
    for (let v = 0; v < posAttr.count; v += 1) {
      const px = posAttr.getX(v);
      const py = posAttr.getY(v);
      const normX = px / (spec.w * 0.53);
      const normY = py / 0.4;
      const dome = Math.max(0, 1 - normX * normX * 0.65) * Math.max(0, 1 - normY * normY);
      const ridge = Math.sin(py * 24 + idx * 1.7) * 0.012 * dome;
      posAttr.setZ(v, dome * 0.046 + ridge);
    }
    slashGeo.computeVertexNormals();

    const slashMat = new MeshStandardMaterial({
      map: colorTex,
      bumpMap: bumpTex,
      bumpScale: 0.058,
      transparent: true,
      alphaTest: 0.05,
      roughness: 0.3,
      metalness: 0.05,
      emissive: new Color(0x1e0103),
      emissiveIntensity: 0.08,
    });

    const slashMesh = new Mesh(slashGeo, slashMat);
    slashMesh.position.set(0, -0.06, 0.046);
    slashMesh.rotation.z = spec.slashAngle;
    board.add(slashMesh);

    if (spec.withSicStencil) {
      const stencilPlane = new Mesh(
        new PlaneGeometry(0.68, 0.3),
        new MeshBasicMaterial({
          map: uprightSicTex,
          transparent: true,
          depthWrite: false,
        })
      );
      stencilPlane.position.set(-0.04, -0.04, 0.105);
      board.add(stencilPlane);
    }

    const entry = {
      idx,
      spec,
      ceilingPivot,
      slashMat,
      angle: 0,
      vel: 0,
      phase: idx * 1.35,
    };
    hangingCanvases.push(entry);

    registerHit(slab, 2, { kind: "canvas", canvasIdx: idx });
    registerHit(photoPlane, 2, { kind: "canvas", canvasIdx: idx });
    registerHit(slashMesh, 2, { kind: "canvas", canvasIdx: idx });
  });

  /* ========================================================================
     6. [04] ESCULTURA EN PEDESTAL DE FUGA (SIGNAL / SILENCE / TRACE)
     ======================================================================== */
  const gltfLoader = new GLTFLoader();

  const plinthRoot = new Group();
  plinthRoot.position.set(0.0, 0.0, -5.65);
  scene.add(plinthRoot);

  const plinthMat = new MeshStandardMaterial({
    color: 0xe6e2d8,
    roughness: 0.72,
    metalness: 0.04,
    normalMap: useSecondaryMaps ? concreteNormal : null,
  });
  const plinthMesh = new Mesh(new BoxGeometry(1.06, 0.24, 1.06), plinthMat);
  plinthMesh.position.y = 0.12;
  plinthRoot.add(plinthMesh);

  const sculptureStage = new Group();
  sculptureStage.position.y = 1.24;
  plinthRoot.add(sculptureStage);

  const sculptureMaterials = {
    signal: new MeshStandardMaterial({
      color: 0xb61118,
      emissive: 0x260204,
      emissiveIntensity: 0.22,
      roughness: 0.34,
      metalness: 0.06,
      normalMap: useSecondaryMaps ? concreteNormal : null,
      normalScale: new Vector2(0.18, 0.18),
    }),
    silence: new MeshStandardMaterial({
      color: 0xece8df,
      roughness: 0.86,
      metalness: 0.02,
      normalMap: useSecondaryMaps ? concreteNormal : null,
    }),
    trace: new MeshStandardMaterial({
      color: 0x1d1c1b,
      roughness: 0.6,
      metalness: 0.24,
      normalMap: useSecondaryMaps ? barkNormal : null,
    }),
  };

  const fallbackSculpture = new Group();
  [
    { y: -0.45, rx: 0.2, rz: -0.35, sx: 0.36, sy: 0.72, sz: 0.28 },
    { y: 0.12, rx: -0.25, rz: 0.48, sx: 0.52, sy: 0.64, sz: 0.32 },
    { y: 0.62, rx: 0.15, rz: -0.18, sx: 0.28, sy: 0.56, sz: 0.26 },
  ].forEach((seg) => {
    const m = new Mesh(new BoxGeometry(seg.sx, seg.sy, seg.sz), sculptureMaterials.signal);
    m.position.y = seg.y;
    m.rotation.set(seg.rx, 0.3, seg.rz);
    fallbackSculpture.add(m);
  });
  sculptureStage.add(fallbackSculpture);

  const plinthShards = [];
  const shardGeo = new IcosahedronGeometry(0.13, 0);
  for (let s = 0; s < 10; s += 1) {
    const theta = (s / 10) * Math.PI * 2;
    const phi = -0.45 + (s % 4) * 0.34;
    const dir = new Vector3(
      Math.cos(theta) * Math.cos(phi),
      Math.sin(phi) + 0.12,
      Math.sin(theta) * Math.cos(phi)
    ).normalize();
    const sm = new Mesh(shardGeo, s % 2 === 0 ? sculptureMaterials.signal : obsidianFacetMat);
    sm.scale.set(1.15, 0.52, 0.8);
    sm.rotation.set(s * 0.8, s * 1.1, s * 0.5);
    sm.userData = { dir };
    sm.visible = false;
    sculptureStage.add(sm);
    plinthShards.push(sm);
  }

  let plinthExpanded = false;
  let plinthSpread = 0;
  let plinthRecoil = 0;
  let plinthSwapScale = 1;

  const plinthHit = new Mesh(
    new IcosahedronGeometry(1.15, 1),
    new MeshBasicMaterial({ visible: false })
  );
  sculptureStage.add(plinthHit);
  registerHit(plinthHit, 3, { kind: "plinth" });

  const sculptureModels = {};
  const loadingKeys = new Set();

  const finishInitialBoot = () => {
    if (loaderPct) loaderPct.textContent = "GALERÍA 3D LISTA";
    loaderOverlay?.classList.add("is-done");
    document.body.dataset.universeReady = "true";
    wakeStationLoop(6);
  };

  window.setTimeout(finishInitialBoot, 7000);

  function ensurePlinthSculptureLoaded(key, isInitial = false) {
    const spec = PLINTH_SCULPTURE_SPECS[key];
    if (!spec || sculptureModels[key] || loadingKeys.has(key)) return;
    loadingKeys.add(key);

    gltfLoader.load(
      spec.glbUrl,
      (gltf) => {
        loadingKeys.delete(key);
        const model = gltf.scene;
        const mat = sculptureMaterials[key] || sculptureMaterials.signal;
        model.traverse((ch) => {
          if (ch.isMesh) ch.material = mat;
        });
        const box = new Box3().setFromObject(model);
        const size = new Vector3();
        const center = new Vector3();
        box.getSize(size);
        box.getCenter(center);
        const targetH = 1.92;
        const sc = targetH / Math.max(size.x, size.y, size.z, 0.01);
        model.scale.multiplyScalar(sc);
        model.position.set(-center.x * sc, -center.y * sc, -center.z * sc);
        model.visible = activePlinthKey === key;
        sculptureModels[key] = model;
        sculptureStage.add(model);
        if (activePlinthKey === key) fallbackSculpture.visible = false;
        wakeStationLoop(6);
        if (isInitial) finishInitialBoot();
      },
      undefined,
      () => {
        loadingKeys.delete(key);
        if (isInitial) finishInitialBoot();
      }
    );
  }

  ensurePlinthSculptureLoaded("signal", true);

  function setPlinthSculpture(nextKey) {
    if (!PLINTH_SCULPTURE_SPECS[nextKey]) return;
    activePlinthKey = nextKey;
    ensurePlinthSculptureLoaded(nextKey, false);

    Object.entries(sculptureModels).forEach(([k, m]) => {
      m.visible = k === nextKey;
    });
    fallbackSculpture.visible = !sculptureModels[nextKey];
    fallbackSculpture.children.forEach((ch) => {
      ch.material = sculptureMaterials[nextKey];
    });
    plinthSwapScale = 0.74;
    plinthRecoil = 0.85;

    const callout04 = calloutDomItems[3];
    if (callout04?.labelSpan) {
      callout04.labelSpan.innerHTML = `<em>[04]</em> ${PLINTH_SCULPTURE_SPECS[nextKey].title}`;
    }

    session.enableSfxNow();
    session.sfx.playModeShift();
    refreshCuratorSheet();
  }

  // Polvo atmosferico suspendido en los haces de luz
  const dustCount = softwarePacing ? 75 : 190;
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i += 1) {
    dustPos[i * 3] = (Math.random() - 0.5) * 11;
    dustPos[i * 3 + 1] = 0.25 + Math.random() * 6.8;
    dustPos[i * 3 + 2] = -9 + Math.random() * 15;
  }
  const dustGeo = new BufferGeometry();
  dustGeo.setAttribute("position", new BufferAttribute(dustPos, 3));
  const dustMat = new PointsMaterial({
    color: 0xf3f1eb,
    size: 0.026,
    transparent: true,
    opacity: 0.25,
    depthWrite: false,
  });
  const dustPoints = new Points(dustGeo, dustMat);
  scene.add(dustPoints);

  /* ========================================================================
     7. CALLOUTS ARQUITECTONICOS FINOS 1PX ([04] GESTO: SIGNAL · PROPUESTA C)
     ======================================================================== */
  const calloutDomItems = [];

  if (markersLayer) {
    markersLayer.innerHTML = STATION_WORKS.map((w, idx) => {
      const polyPoints =
        w.armSide === "left" ? "196,54 158,20 0,20" : "0,54 38,20 196,20";
      return `
      <button
        type="button"
        class="uni-callout uni-callout--${w.armSide} ${w.featuredInOverview ? "is-featured" : ""}"
        data-callout-idx="${idx}"
        aria-label="Inspeccionar [${w.code}] ${w.calloutTitle}"
      >
        <span class="uni-callout__dot"></span>
        <span class="uni-callout__code">[${w.code}]</span>
        <span class="uni-callout__arm" aria-hidden="true">
          <svg class="uni-callout__svg" viewBox="0 0 196 54">
            <polyline points="${polyPoints}"></polyline>
          </svg>
          <span class="uni-callout__label"><em>[${w.code}]</em> ${w.calloutTitle}</span>
        </span>
      </button>`;
    }).join("");

    Array.from(markersLayer.querySelectorAll(".uni-callout")).forEach((el) => {
      const idx = Number(el.getAttribute("data-callout-idx") || 0);
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        focusWork(idx, { openSheet: true });
      });
      calloutDomItems.push({
        el,
        idx,
        labelSpan: el.querySelector(".uni-callout__label"),
        world: new Vector3(...STATION_WORKS[idx].markerPos),
        lastX: -999,
        lastY: -999,
        lastVis: null,
      });
    });
  }

  /* ========================================================================
     8. CAMARA, FICHA CURATORIAL DISCRETA E INTERACCIONES FISICAS 3D
     ======================================================================== */
  let camMode = "orbit";
  const targetVec = new Vector3(...OVERVIEW_CAMERA.target);
  const currentTarget = targetVec.clone();

  let orbitYaw = OVERVIEW_CAMERA.orbit.yaw;
  let orbitPitch = OVERVIEW_CAMERA.orbit.pitch;
  let orbitDist = OVERVIEW_CAMERA.orbit.dist;
  let curYaw = orbitYaw;
  let curPitch = orbitPitch;
  let curDist = orbitDist;

  const walkPos = new Vector3(...OVERVIEW_CAMERA.walkPos);
  let walkYaw = 0;
  let walkPitch = 0;
  const keys = {};
  let joyX = 0;
  let joyY = 0;

  let tourClock = 0;
  let trainImpulse = 0;
  let craterSeismic = 0;

  const projVec = new Vector3();
  let lastT = performance.now();
  let raf = 0;
  let softTimer = 0;
  let wakeFrames = 10;

  function wakeLoop(frames = 6) {
    wakeFrames = Math.max(wakeFrames, frames);
    if (!raf && !softTimer && !document.hidden) {
      lastT = performance.now();
      raf = requestAnimationFrame(animate);
    }
  }
  wakeStationLoop = wakeLoop;

  function setCuratorSheetOpen(open) {
    if (!monographEl) return;
    monographEl.classList.toggle("is-collapsed", !open);
    toggleMonographBtn?.setAttribute("aria-pressed", String(open));
    wakeLoop(4);
  }

  function syncActionLabel() {
    if (!nodeInteractBtn) return;
    const work = STATION_WORKS[activeWorkIndex];
    if (!work) return;
    if (work.actionType === "expand-plinth") {
      nodeInteractBtn.textContent = plinthExpanded
        ? "Contraer Fragmentos"
        : "Expandir Fragmentos";
    } else {
      nodeInteractBtn.textContent = work.actionLabel;
    }
  }

  if (subselectorEl) {
    const handleSubselectorTrigger = (e) => {
      const btn = e.target?.closest?.("button.uni-subchip");
      if (!btn) return;
      if (btn.hasAttribute("data-plinth-key")) {
        const nextKey = btn.getAttribute("data-plinth-key") || "signal";
        if (nextKey !== activePlinthKey) {
          setPlinthSculpture(nextKey);
        }
      } else if (btn.hasAttribute("data-canvas-idx")) {
        const nextIdx = Number(btn.getAttribute("data-canvas-idx") || 0);
        if (nextIdx !== activeCanvasIndex) {
          activeCanvasIndex = nextIdx;
          const cv = GALLERY_CANVAS_SPECS[activeCanvasIndex];
          targetVec.set(...cv.target);
          orbitYaw = cv.orbit.yaw;
          orbitPitch = cv.orbit.pitch;
          orbitDist = cv.orbit.dist;
          hangingCanvases[activeCanvasIndex].vel += 0.14;
          session.sfx.playAnalogDetent(0.5);
          refreshCuratorSheet();
          wakeLoop(12);
        }
      }
    };
    subselectorEl.addEventListener("pointerdown", handleSubselectorTrigger);
    subselectorEl.addEventListener("click", handleSubselectorTrigger);
  }

  function renderSubselector() {
    if (!subselectorEl) return;
    const work = STATION_WORKS[activeWorkIndex];
    if (work?.id === "signal") {
      subselectorEl.hidden = false;
      if (subselectorEl.dataset.mode !== "signal") {
        subselectorEl.dataset.mode = "signal";
        subselectorEl.innerHTML = Object.values(PLINTH_SCULPTURE_SPECS)
          .map(
            (sc) =>
              `<button type="button" class="uni-subchip" data-plinth-key="${sc.key}" aria-pressed="${sc.key === activePlinthKey}">${sc.chipLabel}</button>`
          )
          .join("");
      } else {
        subselectorEl.querySelectorAll("[data-plinth-key]").forEach((btn) => {
          btn.setAttribute("aria-pressed", String(btn.getAttribute("data-plinth-key") === activePlinthKey));
        });
      }
    } else if (work?.id === "lienzos") {
      subselectorEl.hidden = false;
      if (subselectorEl.dataset.mode !== "lienzos") {
        subselectorEl.dataset.mode = "lienzos";
        subselectorEl.innerHTML = GALLERY_CANVAS_SPECS.map(
          (cv, i) =>
            `<button type="button" class="uni-subchip" data-canvas-idx="${i}" aria-pressed="${i === activeCanvasIndex}">${cv.label}</button>`
        ).join("");
      } else {
        subselectorEl.querySelectorAll("[data-canvas-idx]").forEach((btn) => {
          btn.setAttribute("aria-pressed", String(Number(btn.getAttribute("data-canvas-idx")) === activeCanvasIndex));
        });
      }
    } else {
      subselectorEl.hidden = true;
      subselectorEl.dataset.mode = "";
      subselectorEl.innerHTML = "";
    }
  }

  function refreshCuratorSheet() {
    const meta = getCurrentWorkEffectiveMeta();
    if (nodeKickerEl) nodeKickerEl.textContent = meta.kicker;
    if (nodeTitleEl) nodeTitleEl.textContent = meta.title;
    if (nodeTagEl) nodeTagEl.textContent = meta.tag;
    if (nodeCopyEl) nodeCopyEl.textContent = meta.copy;
    if (nodeImgEl) {
      nodeImgEl.src = meta.image;
      nodeImgEl.alt = meta.title;
    }
    syncActionLabel();
    renderSubselector();
    syncMonographPlayLabel();
    wakeLoop(8);
  }

  function returnToOverview() {
    isOverviewMode = true;
    if (camMode === "tour") setCamMode("orbit");
    targetVec.set(...OVERVIEW_CAMERA.target);
    orbitYaw = OVERVIEW_CAMERA.orbit.yaw;
    orbitPitch = OVERVIEW_CAMERA.orbit.pitch;
    orbitDist = OVERVIEW_CAMERA.orbit.dist;
    if (camMode === "walk") {
      walkPos.set(...OVERVIEW_CAMERA.walkPos);
      walkYaw = 0;
      walkPitch = 0;
    }
    setCuratorSheetOpen(false);
    resetCamBtn?.classList.add("is-active");
    mobileOverviewBtn?.classList.add("is-active");
    calloutDomItems.forEach((c) => {
      c.el.classList.remove("is-active");
      c.el.classList.toggle("is-featured", STATION_WORKS[c.idx].featuredInOverview);
    });
    wakeLoop(14);
  }

  function focusWork(index, { openSheet = true, canvasSubIdx = null } = {}) {
    isOverviewMode = false;
    activeWorkIndex = ((index % STATION_WORKS.length) + STATION_WORKS.length) % STATION_WORKS.length;
    const work = STATION_WORKS[activeWorkIndex];

    if (work.id === "lienzos" && typeof canvasSubIdx === "number") {
      activeCanvasIndex = canvasSubIdx;
    }

    if (camMode === "tour") setCamMode("orbit");

    if (work.id === "lienzos") {
      const cv = GALLERY_CANVAS_SPECS[activeCanvasIndex] || GALLERY_CANVAS_SPECS[0];
      targetVec.set(...cv.target);
      orbitYaw = cv.orbit.yaw;
      orbitPitch = cv.orbit.pitch;
      orbitDist = cv.orbit.dist;
    } else {
      targetVec.set(...work.target);
      orbitYaw = work.orbit.yaw;
      orbitPitch = work.orbit.pitch;
      orbitDist = work.orbit.dist;
    }

    if (camMode === "walk") {
      walkPos.set(...work.walkPos);
      const dir = targetVec.clone().sub(walkPos);
      walkYaw = Math.atan2(-dir.x, -dir.z);
    }

    resetCamBtn?.classList.remove("is-active");
    mobileOverviewBtn?.classList.remove("is-active");

    calloutDomItems.forEach((c) => {
      c.el.classList.toggle("is-active", c.idx === activeWorkIndex);
      c.el.classList.remove("is-featured");
    });

    refreshCuratorSheet();
    if (statusEl) statusEl.textContent = `[${work.code}] ${getCurrentWorkEffectiveMeta().title} en foco.`;
    if (openSheet) setCuratorSheetOpen(true);
    session.sfx.playAnalogDetent(activeWorkIndex / STATION_WORKS.length);
    wakeLoop(14);
  }

  function runWorkAction(actionType) {
    session.enableSfxNow();
    if (actionType === "train") {
      trainImpulse = 1.0;
      session.sfx.playImpact(0.95);
      if (statusEl) statusEl.textContent = "Resonancia ferroviaria activada sobre el convoy izquierdo.";
    } else if (actionType === "crater") {
      craterSeismic = 1.25;
      session.sfx.playImpact(1.0);
      if (statusEl) statusEl.textContent = "Pulso sísmico refractado en las 36 agujas de obsidiana.";
    } else if (actionType === "sway") {
      hangingCanvases.forEach((hc, i) => {
        hc.vel += (i % 2 === 0 ? 1 : -1) * 0.24;
      });
      session.sfx.playBrushLoad(0.85);
      if (statusEl) statusEl.textContent = "Impulso pendular aplicado a los cuatro bastidores suspendidos.";
    } else if (actionType === "expand-plinth") {
      plinthExpanded = !plinthExpanded;
      plinthRecoil = 1.0;
      if (plinthExpanded) {
        plinthShards.forEach((s) => {
          s.visible = true;
        });
      }
      syncActionLabel();
      session.sfx.playImpact(0.9);
      if (statusEl) {
        statusEl.textContent = plinthExpanded
          ? "Fragmentos escultóricos expandidos bajo el haz cenital."
          : "Escultura restituida sobre su núcleo.";
      }
    }
    wakeLoop(14);
  }

  function setCamMode(mode) {
    camMode = mode;
    document.body.classList.toggle("uni-walk-active", mode === "walk");
    camModeBtns.forEach((b) =>
      b.setAttribute("aria-pressed", String(b.getAttribute("data-cam-mode") === mode))
    );
    if (mode === "walk") {
      walkPos.set(...(isOverviewMode ? OVERVIEW_CAMERA.walkPos : STATION_WORKS[activeWorkIndex].walkPos));
      const look = targetVec.clone().sub(walkPos);
      walkYaw = Math.atan2(-look.x, -look.z);
      walkPitch = 0;
      if (statusEl) statusEl.textContent = "Caminando por el andén — usa WASD / Flechas o el pad táctil.";
    } else if (mode === "tour") {
      tourClock = 0;
      setCuratorSheetOpen(false);
    }
    wakeLoop(10);
  }

  resetCamBtn?.addEventListener("click", returnToOverview);
  mobileOverviewBtn?.addEventListener("click", returnToOverview);
  prevBtn?.addEventListener("click", () => focusWork(activeWorkIndex - 1, { openSheet: true }));
  nextBtn?.addEventListener("click", () => focusWork(activeWorkIndex + 1, { openSheet: true }));
  closeMonographBtn?.addEventListener("click", returnToOverview);

  toggleMonographBtn?.addEventListener("click", () => {
    const collapsed = monographEl?.classList.contains("is-collapsed");
    if (collapsed) {
      refreshCuratorSheet();
      setCuratorSheetOpen(true);
    } else {
      setCuratorSheetOpen(false);
    }
  });

  mobileFichaBtn?.addEventListener("click", () => {
    const collapsed = monographEl?.classList.contains("is-collapsed");
    if (collapsed) {
      refreshCuratorSheet();
      setCuratorSheetOpen(true);
    } else {
      setCuratorSheetOpen(false);
    }
  });

  document.querySelectorAll("[data-drawer-node]").forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      focusWork(Number(link.getAttribute("data-drawer-node") || 0), { openSheet: true });
    });
  });

  document.querySelectorAll("[data-drawer-overview]").forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      returnToOverview();
    });
  });

  nodePlayBtn?.addEventListener("click", () => {
    const meta = getCurrentWorkEffectiveMeta();
    session.playTrack(meta.trackKey);
  });

  nodeInteractBtn?.addEventListener("click", () => {
    const work = STATION_WORKS[activeWorkIndex];
    runWorkAction(work.actionType);
  });

  nodeLabLink?.addEventListener("click", (e) => {
    e.preventDefault();
    const meta = getCurrentWorkEffectiveMeta();
    saveLabTransfer({
      headline: meta.labHeadline,
      backdropUrl: meta.image,
      source: `PLATAFORMA 03 · ${meta.title}`,
    });
    session.navigateWithShutter("laboratory.html?from=station#prensa");
  });

  camModeBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      setCamMode(btn.getAttribute("data-cam-mode") || "orbit");
    });
  });

  pillWaveWrap?.addEventListener("click", (e) => {
    const r = pillWaveWrap.getBoundingClientRect();
    if (!r.width) return;
    const ratio = MathUtils.clamp((e.clientX - r.left) / r.width, 0, 1);
    session.seekRatio(ratio);
    if (session.audio.paused) {
      session.togglePlay();
    }
    wakeLoop(6);
  });

  const setHudClean = (clean) => {
    document.body.classList.toggle("uni-hud-clean", clean);
    toggleHudBtn?.setAttribute("aria-pressed", String(clean));
    if (hudFabBtn) hudFabBtn.hidden = !clean;
    wakeLoop(4);
  };
  toggleHudBtn?.addEventListener("click", () =>
    setHudClean(!document.body.classList.contains("uni-hud-clean"))
  );
  hudFabBtn?.addEventListener("click", () => setHudClean(false));

  /* ========================================================================
     9. INTERACCION DIRECTA CON EL ESPACIO 3D (HOVER PENDULAR / CRISTALES + CLIC)
     ======================================================================== */
  const raycaster = new Raycaster();
  const pointerNdc = new Vector2();
  let draggingCanvas = false;
  let lastX = 0;
  let lastY = 0;
  let movedPx = 0;
  let lastHoveredCanvas = -1;

  const updateNdc = (clientX, clientY) => {
    pointerNdc.x = (clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    pointerNdc.y = -(clientY / Math.max(1, window.innerHeight)) * 2 + 1;
  };

  canvasEl.addEventListener("pointerdown", (e) => {
    draggingCanvas = true;
    lastX = e.clientX;
    lastY = e.clientY;
    movedPx = 0;
    canvasEl.setPointerCapture?.(e.pointerId);
    wakeLoop(6);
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
        walkYaw -= dx * 0.0044;
        walkPitch = MathUtils.clamp(walkPitch - dy * 0.0034, -0.52, 0.52);
      } else {
        if (camMode === "tour") setCamMode("orbit");
        orbitYaw = MathUtils.clamp(orbitYaw - dx * 0.0048, -1.65, 1.65);
        orbitPitch = MathUtils.clamp(orbitPitch + dy * 0.0038, -0.02, 0.62);
      }
      wakeLoop(6);
      return;
    }

    raycaster.setFromCamera(pointerNdc, camera);
    const hit = raycaster.intersectObjects(interactiveTargets, false)[0];
    if (hit) {
      const ud = hit.object.userData || {};
      if (ud.kind === "canvas" && typeof ud.canvasIdx === "number") {
        canvasEl.setAttribute("data-cursor", `BASTIDOR 0${ud.canvasIdx + 1}`);
        if (ud.canvasIdx !== lastHoveredCanvas) {
          lastHoveredCanvas = ud.canvasIdx;
          hangingCanvases[ud.canvasIdx].vel += 0.085;
          wakeLoop(10);
        }
      } else if (ud.kind === "crystal" && typeof ud.shardIdx === "number") {
        canvasEl.setAttribute("data-cursor", "CRÁTER AUDIO-REACTIVO");
        crystalShards[ud.shardIdx].hoverBoost = 1.0;
        lastHoveredCanvas = -1;
        wakeLoop(6);
      } else if (ud.kind === "plinth") {
        canvasEl.setAttribute("data-cursor", PLINTH_SCULPTURE_SPECS[activePlinthKey].title);
        lastHoveredCanvas = -1;
      } else if (ud.kind === "train") {
        canvasEl.setAttribute("data-cursor", "TREN EN TRÁNSITO");
        trainCabGlow.intensity = 2.2;
        lastHoveredCanvas = -1;
        wakeLoop(4);
      }
    } else {
      lastHoveredCanvas = -1;
      canvasEl.setAttribute("data-cursor", camMode === "walk" ? "MIRAR NAVE" : "EXPLORAR NAVE");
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
        if (ud.kind === "plinth") {
          runWorkAction("expand-plinth");
          focusWork(3, { openSheet: true });
        } else if (ud.kind === "canvas" && typeof ud.canvasIdx === "number") {
          hangingCanvases[ud.canvasIdx].vel += 0.16;
          focusWork(2, { openSheet: true, canvasSubIdx: ud.canvasIdx });
        } else if (ud.kind === "crystal") {
          runWorkAction("crater");
          focusWork(1, { openSheet: true });
        } else if (ud.kind === "train") {
          runWorkAction("train");
          focusWork(0, { openSheet: true });
        }
      }
    }
    wakeLoop(4);
  };

  canvasEl.addEventListener("pointerup", endCanvasDrag);
  canvasEl.addEventListener("pointercancel", (e) => {
    draggingCanvas = false;
    try {
      if (e?.pointerId !== undefined) canvasEl.releasePointerCapture?.(e.pointerId);
    } catch {
      // Ignorar
    }
  });

  canvasEl.addEventListener(
    "wheel",
    (e) => {
      if (camMode !== "orbit") return;
      e.preventDefault();
      orbitDist = MathUtils.clamp(orbitDist + Math.sign(e.deltaY) * 0.85, 3.4, 17.5);
      wakeLoop(8);
    },
    { passive: false }
  );

  window.addEventListener("keydown", (e) => {
    if (e.target?.matches?.("input, textarea")) return;
    const k = e.key.toLowerCase();
    keys[k] = true;
    if (k === "h") {
      setHudClean(!document.body.classList.contains("uni-hud-clean"));
    } else if (k === "escape") {
      if (document.body.classList.contains("uni-hud-clean")) {
        setHudClean(false);
      } else if (!monographEl?.classList.contains("is-collapsed") || !isOverviewMode) {
        returnToOverview();
      }
    }
    wakeLoop(6);
  });

  window.addEventListener("keyup", (e) => {
    keys[e.key.toLowerCase()] = false;
  });

  if (padBase && padKnob) {
    let padActive = false;
    const updatePad = (ev) => {
      const r = padBase.getBoundingClientRect();
      const cx = r.left + r.width * 0.5;
      const cy = r.top + r.height * 0.5;
      const maxR = r.width * 0.36;
      const dx = ev.clientX - cx;
      const dy = ev.clientY - cy;
      const clampedD = Math.min(maxR, Math.hypot(dx, dy));
      const ang = Math.atan2(dy, dx);
      const px = Math.cos(ang) * clampedD;
      const py = Math.sin(ang) * clampedD;
      padKnob.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)`;
      joyX = px / maxR;
      joyY = py / maxR;
      wakeLoop(6);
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
        // Ignorar
      }
    };
    padBase.addEventListener("pointerup", resetPad);
    padBase.addEventListener("pointercancel", resetPad);
  }

  const rawUrlNode = (new URLSearchParams(window.location.search).get("node") || "").toLowerCase();
  if (rawUrlNode) {
    if (rawUrlNode === "silence" || rawUrlNode === "trace") {
      setPlinthSculpture(rawUrlNode);
      focusWork(3, { openSheet: true });
    } else {
      const found = STATION_WORKS.findIndex((w) => w.id === rawUrlNode);
      if (found >= 0) {
        focusWork(found, { openSheet: true });
      } else {
        returnToOverview();
      }
    }
    curYaw = orbitYaw;
    curPitch = orbitPitch;
    curDist = orbitDist;
    currentTarget.copy(targetVec);
  } else {
    refreshCuratorSheet();
    returnToOverview();
    curYaw = orbitYaw;
    curPitch = orbitPitch;
    curDist = orbitDist;
    currentTarget.copy(targetVec);
  }

  drawPillWaveform(session.getActiveTrack().url, 0, !session.audio.paused, 0);

  const resize = () => {
    const w = Math.max(320, window.innerWidth);
    const h = Math.max(320, window.innerHeight);
    renderer.setPixelRatio(softwarePacing ? 0.62 : Math.min(window.devicePixelRatio || 1, 1.65));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    wakeLoop(4);
  };
  window.addEventListener("resize", resize, { passive: true });
  resize();

  /* ========================================================================
     10. BUCLE PRINCIPAL CON AUDIO 3 BANDAS Y REPOSO DEMAND-DRIVEN EN SOFTWARE
     ======================================================================== */
  function animate(now) {
    raf = 0;
    if (document.hidden) return;
    const frameStart = performance.now();
    const dt = Math.min(0.05, Math.max(0.004, (now - lastT) / 1000));
    lastT = now;
    const tSec = now * 0.001;

    const bands = session.analyzer.sample(dt);
    const bass = bands.playing ? bands.low : 0;
    const mid = bands.playing ? bands.mid : 0;
    const trans = bands.playing ? bands.transient : 0;

    if (bands.playing) {
      drawPillWaveform(session.getActiveTrack().url, pillPlayRatio, true, bands.level || bass);
    }

    if (camMode === "walk") {
      const fwd = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0) - joyY;
      const strafe = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0) + joyX;
      const speed = 4.2 * dt;
      walkPos.x += (-Math.sin(walkYaw) * fwd + Math.cos(walkYaw) * strafe) * speed;
      walkPos.z += (-Math.cos(walkYaw) * fwd - Math.sin(walkYaw) * strafe) * speed;
      walkPos.x = MathUtils.clamp(walkPos.x, -2.05, 2.05);
      walkPos.z = MathUtils.clamp(walkPos.z, -10.5, 9.5);

      camera.position.copy(walkPos);
      camera.lookAt(
        walkPos.x - Math.sin(walkYaw) * Math.cos(walkPitch),
        walkPos.y + Math.sin(walkPitch),
        walkPos.z - Math.cos(walkYaw) * Math.cos(walkPitch)
      );
    } else {
      if (camMode === "tour") {
        tourClock += dt * 0.18;
        orbitYaw = Math.sin(tourClock) * 0.42;
        orbitPitch = 0.05 + Math.cos(tourClock * 0.8) * 0.04;
        orbitDist = 9.8 + Math.sin(tourClock * 0.6) * 2.1;
        targetVec.set(0.15 * Math.sin(tourClock), 1.35, -1.8 + Math.cos(tourClock * 0.5) * 1.8);
      }

      const kLerp = Math.min(1, dt * 6.4);
      if (currentTarget.distanceToSquared(targetVec) < 0.0001) {
        currentTarget.copy(targetVec);
      } else {
        currentTarget.lerp(targetVec, kLerp);
      }
      curYaw = Math.abs(orbitYaw - curYaw) < 0.0008 ? orbitYaw : curYaw + (orbitYaw - curYaw) * kLerp;
      curPitch = Math.abs(orbitPitch - curPitch) < 0.0008 ? orbitPitch : curPitch + (orbitPitch - curPitch) * kLerp;
      curDist = Math.abs(orbitDist - curDist) < 0.003 ? orbitDist : curDist + (orbitDist - curDist) * kLerp;

      camera.position.set(
        currentTarget.x + Math.sin(curYaw) * Math.cos(curPitch) * curDist,
        currentTarget.y + Math.sin(curPitch) * curDist,
        currentTarget.z + Math.cos(curYaw) * Math.cos(curPitch) * curDist
      );
      camera.lookAt(currentTarget);
    }

    // Crater de Cristal facetado audio-reactivo
    craterSeismic = Math.max(0, craterSeismic - dt * 1.65);
    craterCoreLight.intensity = 16 + bass * 26 + craterSeismic * 28;
    obsidianFacetMat.emissiveIntensity = 0.16 + bass * 0.68 + craterSeismic * 0.62;
    deepGarnetFacetMat.emissiveIntensity = 0.32 + mid * 0.85 + craterSeismic * 0.75;

    crystalShards.forEach((sh) => {
      sh.hoverBoost = Math.max(0, sh.hoverBoost - dt * 2.4);
      const bandVal = sh.band === 0 ? bass : sh.band === 1 ? mid : trans;
      const targetScaleY =
        1 + bandVal * 0.42 + craterSeismic * 0.34 + sh.hoverBoost * 0.22 + (softwarePacing ? 0 : Math.sin(tSec * 1.6 + sh.phase) * 0.02);
      sh.mesh.scale.y += (targetScaleY - sh.mesh.scale.y) * Math.min(1, dt * 11);
      sh.pivot.rotation.z = sh.baseTilt - sh.hoverBoost * 0.08 - craterSeismic * 0.06;
    });

    // Fisica pendular amortiguada de los 4 Bastidores B/N suspendidos
    hangingCanvases.forEach((hc) => {
      const spring = -hc.angle * 3.8;
      hc.vel = (hc.vel + spring * dt) * Math.exp(-dt * 1.8);
      hc.angle += hc.vel * dt;
      const ambientBreath = softwarePacing ? 0 : Math.sin(tSec * 0.65 + hc.phase) * 0.008;
      hc.ceilingPivot.rotation.z = hc.angle + ambientBreath;
      hc.slashMat.emissiveIntensity = 0.08 + bass * 0.28 + Math.min(0.28, Math.abs(hc.vel) * 1.1);
    });

    // Tren + Escultura en el punto de fuga
    trainImpulse = Math.max(0, trainImpulse - dt * 1.5);
    trainGroup.position.z = -0.35 + Math.sin(trainImpulse * Math.PI) * 0.65;
    trainGroup.position.x = -3.45 + (trainImpulse > 0.02 ? Math.sin(tSec * 42) * 0.02 * trainImpulse : 0);
    trainCabGlow.intensity += (0.38 + trainImpulse * 4.5 - trainCabGlow.intensity) * Math.min(1, dt * 6);

    plinthRecoil = Math.max(0, plinthRecoil - dt * 2.4);
    plinthSwapScale += (1 - plinthSwapScale) * Math.min(1, dt * 8);
    const targetSpread = plinthExpanded ? 1.0 : 0;
    plinthSpread += (targetSpread - plinthSpread) * Math.min(1, dt * 6.2);

    if (!softwarePacing || bands.playing) {
      sculptureStage.rotation.y += dt * (0.14 + mid * 0.28);
    }
    sculptureStage.scale.setScalar((1 + plinthRecoil * 0.08 + bass * 0.06) * plinthSwapScale);

    plinthShards.forEach((sh, idx) => {
      if (plinthSpread < 0.02 && !plinthExpanded) {
        sh.visible = false;
      } else {
        sh.visible = true;
        const dist = 0.25 + plinthSpread * (0.82 + (idx % 3) * 0.18);
        sh.position.copy(sh.userData.dir).multiplyScalar(dist);
        sh.rotation.x += dt * 0.5;
        sh.rotation.y += dt * 0.4;
      }
    });

    if (!softwarePacing) {
      dustPoints.rotation.y += dt * 0.018;
    }

    renderer.render(scene, camera);

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const sheetOpen =
      monographEl &&
      !monographEl.classList.contains("is-collapsed") &&
      !document.body.classList.contains("uni-hud-clean");
    const sheetRect = sheetOpen ? monographEl.getBoundingClientRect() : null;

    calloutDomItems.forEach((c) => {
      projVec.copy(c.world).project(camera);
      const behind = projVec.z > 1 || projVec.z < -1;
      const sx = Math.round((projVec.x * 0.5 + 0.5) * vw);
      const sy = Math.round((-projVec.y * 0.5 + 0.5) * vh);
      const underSheet =
        sheetRect &&
        sx >= sheetRect.left - 18 &&
        sx <= sheetRect.right + 18 &&
        sy >= sheetRect.top - 18 &&
        sy <= sheetRect.bottom + 18;
      const inBounds = !behind && !underSheet && sx > 36 && sx < vw - 36 && sy > 76 && sy < vh - 72;

      if (c.lastVis !== inBounds) {
        c.lastVis = inBounds;
        c.el.style.opacity = inBounds ? "1" : "0";
        c.el.style.pointerEvents = inBounds ? "auto" : "none";
      }
      if (inBounds && (c.lastX !== sx || c.lastY !== sy)) {
        c.lastX = sx;
        c.lastY = sy;
        c.el.style.transform = `translate3d(${sx}px, ${sy}px, 0)`;
      }
    });

    const renderMs = performance.now() - frameStart;
    if (renderMs > 26 && !softwarePacing) {
      softwarePacing = true;
      renderer.setPixelRatio(0.62);
    }

    if (softwarePacing) {
      if (wakeFrames > 0) wakeFrames -= 1;
      const camMoving =
        currentTarget.distanceToSquared(targetVec) > 0.0002 ||
        Math.abs(curYaw - orbitYaw) > 0.002 ||
        Math.abs(curPitch - orbitPitch) > 0.002 ||
        Math.abs(curDist - orbitDist) > 0.01;
      const plinthAnimating =
        plinthRecoil > 0.02 ||
        Math.abs(plinthSwapScale - 1) > 0.01 ||
        Math.abs(plinthSpread - targetSpread) > 0.015;
      const busy =
        draggingCanvas ||
        camMode === "walk" ||
        camMode === "tour" ||
        bands.playing ||
        trainImpulse > 0.02 ||
        craterSeismic > 0.02 ||
        camMoving ||
        plinthAnimating ||
        hangingCanvases.some((hc) => Math.abs(hc.vel) > 0.014);

      if ((busy || wakeFrames > 0) && !softTimer) {
        softTimer = window.setTimeout(() => {
          softTimer = 0;
          if (!document.hidden && !raf) raf = requestAnimationFrame(animate);
        }, 82);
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
    } else {
      wakeLoop(6);
    }
  });

  raf = requestAnimationFrame(animate);
}
