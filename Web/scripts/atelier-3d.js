// Taller 3D de Pintura e Impasto para [SIC] (Sentence In Conflict).
// Renderiza un bastidor 3D en Three.js con desplazamiento real de vertices (relieve fisico),
// iluminacion rasante de oleo/acrilico humedo, trazos escultoricos flotantes en 3D
// y brochas organicas de espatula/carbon sin lineas paralelas artificiales.

import {
  AmbientLight,
  BoxGeometry,
  CanvasTexture,
  ClampToEdgeWrapping,
  DirectionalLight,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  IcosahedronGeometry,
  LinearFilter,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  PointLight,
  Raycaster,
  RepeatWrapping,
  RingGeometry,
  Scene,
  ShaderMaterial,
  Shape,
  SRGBColorSpace,
  TextureLoader,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "./vendor/three.module.min.js";

const SLAB_W = 4.8;
const SLAB_H = 3.1;
const MAP_W = 768;
const MAP_H = 496;

const ATELIER_VERT = /* glsl */ `
uniform sampler2D uHeightMap;
uniform sampler2D uBristleTex;
uniform float uAudioLevel;
uniform float uBassLevel;
uniform float uTime;
varying vec2 vUv;
varying vec3 vWorldPos;
varying vec3 vViewDir;
varying float vHeight;

void main() {
  vUv = uv;
  vec4 hSample = texture2D(uHeightMap, uv);
  float grain = texture2D(uBristleTex, uv * 2.2).r;

  // Relieve fisico real extruido en Z segun carga de pigmento y grano de espatula
  float paintMask = hSample.b;
  float ridge = hSample.r * (0.76 + 0.36 * grain);
  float bassWave = sin(uv.x * 11.0 + uTime * 3.8) * cos(uv.y * 7.0 - uTime * 2.4) * 0.032 * uBassLevel;
  float zDisp = ridge * (0.30 + uBassLevel * 0.08) * paintMask + (sin(uv.x * 9.0 + uTime * 3.0) * 0.018 * uAudioLevel + bassWave) * paintMask;
  vHeight = ridge * paintMask;

  vec3 displaced = position + vec3(0.0, 0.0, zDisp);
  vec4 worldPos = modelMatrix * vec4(displaced, 1.0);
  vWorldPos = worldPos.xyz;
  vViewDir = normalize(cameraPosition - worldPos.xyz);
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}`;

const ATELIER_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uPhotoTex;
uniform sampler2D uPaintMap;
uniform sampler2D uHeightMap;
uniform sampler2D uBristleTex;
uniform vec2 uPhotoAsp;
uniform vec2 uLightXY;
uniform float uAudioLevel;
varying vec2 vUv;
varying vec3 vWorldPos;
varying vec3 vViewDir;
varying float vHeight;

vec2 coverUv(vec2 uv, float targetAsp, float texAsp) {
  vec2 s = uv;
  if (targetAsp > texAsp) {
    float sc = texAsp / targetAsp;
    s.y = (uv.y - 0.5) * sc + 0.5;
  } else {
    float sc = targetAsp / texAsp;
    s.x = (uv.x - 0.5) * sc + 0.5;
  }
  return clamp(s, 0.002, 0.998);
}

void main() {
  float slabAsp = 4.8 / 3.1;
  float pAsp = uPhotoAsp.x / max(1.0, uPhotoAsp.y);
  vec2 pUv = coverUv(vUv, slabAsp, pAsp);

  // Fotografia en vivo de la banda con contraste de cuarto oscuro
  vec3 photo = texture2D(uPhotoTex, pUv).rgb;
  photo = clamp((photo - 0.5) * 1.16 + 0.5, 0.0, 1.0);

  vec4 paint = texture2D(uPaintMap, vUv);
  vec4 hC = texture2D(uHeightMap, vUv);
  float bristle = texture2D(uBristleTex, vUv * 2.4).r;

  // Cobertura cremosa y opaca en el cuerpo del trazo; desgarro de cerda seca solo en los bordes
  float rawAlpha = paint.a;
  float edgeBreak = mix(0.45 + 0.75 * bristle, 1.0, smoothstep(0.26, 0.58, rawAlpha));
  float organicAlpha = smoothstep(0.08, 0.42, rawAlpha * edgeBreak);

  // Derivadas suaves de altura para brillo liquido de espatula sobre las crestas 3D
  vec2 texel = vec2(2.4 / 768.0, 2.4 / 496.0);
  float hL = texture2D(uHeightMap, vUv - vec2(texel.x, 0.0)).r * texture2D(uPaintMap, vUv - vec2(texel.x, 0.0)).a;
  float hR = texture2D(uHeightMap, vUv + vec2(texel.x, 0.0)).r * texture2D(uPaintMap, vUv + vec2(texel.x, 0.0)).a;
  float hD = texture2D(uHeightMap, vUv - vec2(0.0, texel.y)).r * texture2D(uPaintMap, vUv - vec2(0.0, texel.y)).a;
  float hU = texture2D(uHeightMap, vUv + vec2(0.0, texel.y)).r * texture2D(uPaintMap, vUv + vec2(0.0, texel.y)).a;

  // Textura sutil de lienzo y espatula sin ruido granular excesivo
  float canvasWeave = (bristle - 0.5) * 0.16;
  float dx = (hL - hR) * 5.6 + canvasWeave * organicAlpha;
  float dy = (hD - hU) * 5.6 + canvasWeave * organicAlpha;
  vec3 normal = normalize(vec3(dx, dy, 1.0));

  vec3 lightDir = normalize(vec3(uLightXY.x - (vUv.x - 0.5) * 1.8, uLightXY.y - (vUv.y - 0.5) * 1.8, 0.92));
  vec3 halfVec = normalize(lightDir + vViewDir);

  float diff = clamp(dot(normal, lightDir) * 0.44 + 0.76, 0.58, 1.24);
  float gloss = hC.g; // 1.0 en acrilico rojo humedo, menor en carbon/tiza mate
  float specPower = mix(9.0, 22.0, gloss);
  float spec = pow(max(dot(normal, halfVec), 0.0), specPower) * mix(0.08, 0.38, gloss) * organicAlpha;

  // Sombra fisica proyectada por el grosor de la pintura sobre la fotografia inferior
  float edgeShadow = smoothstep(0.02, 0.34, rawAlpha) * (1.0 - organicAlpha) * 0.62;
  vec3 shadowedPhoto = photo * (1.0 - edgeShadow);

  // Pigmento denso y cremoso con ligera variacion natural de carga pictorica
  vec3 pigment = paint.rgb * (0.94 + 0.12 * bristle) * diff + vec3(1.0, 0.95, 0.92) * spec;

  // Pulso sutil de incandescencia roja en las crestas cuando suena la banda
  pigment += vec3(0.20, 0.01, 0.01) * uAudioLevel * gloss * organicAlpha;

  vec3 finalCol = mix(shadowedPhoto, pigment, organicAlpha);
  gl_FragColor = vec4(clamp(finalCol, 0.0, 1.0), 1.0);
}`;

/**
 * Construye tampones cremosos de espatula y brocha de cerda (sin rayas paralelas ni ruido poroso).
 * Centro denso y continuo de pasta acrilica con cola rasgada natural hacia los extremos.
 */
function createOrganicBrushStamps() {
  const stamps = [];
  for (let variant = 0; variant < 4; variant++) {
    const size = 128;
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    const g = c.getContext("2d");
    if (!g) continue;

    // Cuerpo central solido y cremoso de carga de espatula (forma de almendra irregular)
    g.save();
    g.translate(64, 64);
    g.rotate((variant - 1.5) * 0.06);
    const coreGrad = g.createRadialGradient(0, 0, 10, 0, 0, 52);
    coreGrad.addColorStop(0, "rgba(255,255,255,1.0)");
    coreGrad.addColorStop(0.58, "rgba(255,255,255,0.96)");
    coreGrad.addColorStop(0.84, "rgba(255,255,255,0.52)");
    coreGrad.addColorStop(1, "rgba(255,255,255,0)");
    g.scale(1.18, 0.68);
    g.fillStyle = coreGrad;
    g.beginPath();
    g.arc(0, 0, 50, 0, Math.PI * 2);
    g.fill();
    g.restore();

    // Lobulos asimetricos que rompen cualquier contorno digital perfecto
    for (let blob = 0; blob < 12; blob++) {
      const ang = (blob / 12) * Math.PI * 2 + variant * 0.85;
      const rad = 14 + ((blob * 13 + variant * 9) % 16);
      const bx = 64 + Math.cos(ang) * rad * 1.25;
      const by = 64 + Math.sin(ang) * rad * 0.68;
      const r = 14 + (blob % 4) * 4;
      const bGrad = g.createRadialGradient(bx, by, 2, bx, by, r);
      bGrad.addColorStop(0, "rgba(255,255,255,0.95)");
      bGrad.addColorStop(0.7, "rgba(255,255,255,0.45)");
      bGrad.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = bGrad;
      g.beginPath();
      g.arc(bx, by, r, 0, Math.PI * 2);
      g.fill();
    }

    // Colas secas de arrastre de espatula en los bordes exteriores
    for (let tail = 0; tail < 28; tail++) {
      const side = tail % 2 === 0 ? 1 : -1;
      const tx = 64 + side * (26 + ((tail * 11 + variant * 7) % 26));
      const ty = 64 + (((tail * 19 + variant * 13) % 44) - 22);
      const len = 10 + (tail % 5) * 4;
      const thick = 2.2 + (tail % 3) * 1.4;
      g.save();
      g.translate(tx, ty);
      g.rotate(((tail % 5) - 2) * 0.05);
      g.fillStyle = `rgba(255,255,255,${0.35 + (tail % 4) * 0.14})`;
      g.beginPath();
      g.ellipse(0, 0, len * 0.5, thick * 0.5, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }

    stamps.push(c);
  }
  return stamps;
}

/**
 * Crea un sello suave de cresta de relieve (sin escalones bruscos) para que la luz 3D
 * resbale como sobre pintura acrilica espesa recien aplicada con espatula.
 */
function createSmoothRidgeStamp() {
  const size = 128;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const g = c.getContext("2d");
  if (g) {
    // Domo base suave
    const base = g.createRadialGradient(64, 64, 4, 64, 64, 52);
    base.addColorStop(0, "rgba(185, 240, 255, 0.82)");
    base.addColorStop(0.65, "rgba(210, 240, 255, 0.72)");
    base.addColorStop(1, "rgba(0, 240, 255, 0)");
    g.save();
    g.translate(64, 64);
    g.scale(1.15, 0.66);
    g.fillStyle = base;
    g.beginPath();
    g.arc(0, 0, 50, 0, Math.PI * 2);
    g.fill();
    g.restore();

    // Labio superior elevado tipico del borde de una espatula cargada
    const lip = g.createRadialGradient(64, 44, 2, 64, 44, 34);
    lip.addColorStop(0, "rgba(255, 250, 255, 0.92)");
    lip.addColorStop(0.55, "rgba(235, 245, 255, 0.55)");
    lip.addColorStop(1, "rgba(255, 245, 255, 0)");
    g.save();
    g.translate(64, 44);
    g.scale(1.35, 0.38);
    g.fillStyle = lip;
    g.beginPath();
    g.arc(0, 0, 32, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  return c;
}

function tintStamp(stampCanvas, r, g, b, alpha = 1.0) {
  const c = document.createElement("canvas");
  c.width = stampCanvas.width;
  c.height = stampCanvas.height;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.drawImage(stampCanvas, 0, 0);
    ctx.globalCompositeOperation = "source-in";
    ctx.fillStyle = `rgba(${r},${g},${b},${alpha})`;
    ctx.fillRect(0, 0, c.width, c.height);
  }
  return c;
}

function buildGalleryStretcherEdge(disposables) {
  const track = (obj) => {
    disposables.push(obj);
    return obj;
  };
  const group = new Group();

  const linenMat = track(
    new MeshStandardMaterial({
      color: 0xdad5ca,
      roughness: 0.88,
      metalness: 0.02,
    })
  );
  const linenEdgeGeo = track(new BoxGeometry(SLAB_W + 0.05, SLAB_H + 0.05, 0.14));
  const linenEdge = new Mesh(linenEdgeGeo, linenMat);
  linenEdge.position.z = -0.072;
  group.add(linenEdge);

  return { group };
}

export function initAtelier3D(opts = {}) {
  const host = document.getElementById("sic-atelier-stage");
  const canvas = document.getElementById("sic-atelier-canvas");
  if (!host || !canvas) return null;

  const { onStroke, onMusicPaintToggle } = opts;

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const frameEl = host.closest(".sic-atelier-frame");
  const statusEl = document.getElementById("sic-atelier-status");
  const toolBtns = Array.from(document.querySelectorAll("[data-brush-tool]"));
  const loadBtns = Array.from(document.querySelectorAll("[data-brush-load]"));
  const viewBtns = Array.from(document.querySelectorAll("[data-atelier-view]"));
  const bgBtns = Array.from(document.querySelectorAll("[data-atelier-bg]"));
  const orbitToggleBtn = document.getElementById("sic-atelier-orbit-toggle");
  const burstBtn = document.getElementById("sic-atelier-burst");
  const resetViewBtn = document.getElementById("sic-atelier-center");
  const undoBtn = document.getElementById("sic-atelier-undo");
  const musicPaintBtn = document.getElementById("sic-atelier-music-paint");
  const expandBtn = document.getElementById("sic-atelier-expand");
  const clearBtn = document.getElementById("sic-atelier-clear");
  const saveBtn = document.getElementById("sic-atelier-save");
  const gyroBtn = document.getElementById("sic-atelier-gyro");

  // Capas de pintura y relieve fisico
  const paintCanvas = document.createElement("canvas");
  paintCanvas.width = MAP_W;
  paintCanvas.height = MAP_H;
  const paintCtx = paintCanvas.getContext("2d", { willReadFrequently: true });

  const heightCanvas = document.createElement("canvas");
  heightCanvas.width = MAP_W;
  heightCanvas.height = MAP_H;
  const heightCtx = heightCanvas.getContext("2d", { willReadFrequently: true });

  const rawStamps = createOrganicBrushStamps();
  const smoothRidge = createSmoothRidgeStamp();
  const crimsonStamps = rawStamps.map((s) => tintStamp(s, 204, 20, 26, 0.96));
  const vermilionStamps = rawStamps.map((s) => tintStamp(s, 224, 32, 38, 0.88));
  const oxbloodStamps = rawStamps.map((s) => tintStamp(s, 122, 7, 10, 0.92));
  const chalkStamps = rawStamps.map((s) => tintStamp(s, 243, 241, 235, 0.97));
  const plasterStamps = rawStamps.map((s) => tintStamp(s, 228, 224, 214, 0.94));
  const carbonStamps = rawStamps.map((s) => tintStamp(s, 16, 15, 14, 0.96));

  // Sellos suaves de relieve 3D (R = altura con labio de espatula, G = brillo humedo/mate, B = mascara)
  const heightWetRidge = tintStamp(smoothRidge, 250, 242, 255, 0.82);
  const heightMatteRidge = tintStamp(smoothRidge, 226, 58, 255, 0.8);

  const LOAD_SCALES = {
    fino: { size: 0.64, ridgeAlpha: 0.72, label: "Carga fina" },
    medio: { size: 1.04, ridgeAlpha: 0.96, label: "Carga media" },
    espeso: { size: 1.48, ridgeAlpha: 1.0, label: "Empaste espeso" },
  };

  let activeTool = "espatula";
  let brushLoad = "medio";
  let interactionMode = "pintar"; // "pintar" | "orbitar" | "luz"
  let audioLevel = 0;
  let audioBass = 0;
  let audioMid = 0;
  let audioTransient = 0;
  let audioPlaying = false;
  let musicPaintEnabled = false;
  let lastMusicPaintAt = 0;
  let strokeCounter = 0;
  let expanded = false;
  let currentBackdropUrl = "./assets/v17/banda-shuffle-stage.webp";

  // Historial Undo (hasta 12 pasos)
  const MAX_UNDO = 12;
  const undoStack = [];

  const syncUndoButton = () => {
    if (!undoBtn) return;
    undoBtn.disabled = undoStack.length === 0;
    undoBtn.setAttribute("aria-disabled", String(undoStack.length === 0));
  };

  const pushUndoSnapshot = () => {
    if (!paintCtx || !heightCtx) return;
    try {
      undoStack.push({
        paint: paintCtx.getImageData(0, 0, MAP_W, MAP_H),
        height: heightCtx.getImageData(0, 0, MAP_W, MAP_H),
      });
      if (undoStack.length > MAX_UNDO) {
        undoStack.shift();
      }
      syncUndoButton();
    } catch {
      // Ignorar si la memoria del lienzo no permite captura
    }
  };

  let paintTex = null;
  let heightTex = null;
  let markDirty = () => {};

  const undo = () => {
    if (!paintCtx || !heightCtx || undoStack.length === 0) return false;
    const snap = undoStack.pop();
    if (!snap) return false;
    paintCtx.putImageData(snap.paint, 0, 0);
    heightCtx.putImageData(snap.height, 0, 0);
    if (paintTex) paintTex.needsUpdate = true;
    if (heightTex) heightTex.needsUpdate = true;
    syncUndoButton();
    if (statusEl) {
      statusEl.textContent = `Último trazo deshecho (${undoStack.length} paso${undoStack.length === 1 ? "" : "s"} en historial)`;
    }
    markDirty();
    return true;
  };

  const stampImpastoDab = (mx, my, angle, widthScale, tool) => {
    if (!paintCtx || !heightCtx) return;
    strokeCounter += 1;
    const loadCfg = LOAD_SCALES[brushLoad] || LOAD_SCALES.medio;
    const idx = strokeCounter % rawStamps.length;
    const jitterAng = angle + Math.sin(strokeCounter * 1.3) * 0.14;
    const sizeX = (72 + (strokeCounter % 4) * 10) * widthScale * loadCfg.size;
    const sizeY = (42 + (strokeCounter % 3) * 8) * widthScale * loadCfg.size;

    if (tool === "rasgar") {
      paintCtx.save();
      paintCtx.globalCompositeOperation = "destination-out";
      paintCtx.translate(mx, my);
      paintCtx.rotate(jitterAng);
      paintCtx.drawImage(rawStamps[idx], -sizeX * 0.58, -sizeY * 0.56, sizeX * 1.16, sizeY * 1.12);
      paintCtx.restore();

      heightCtx.save();
      heightCtx.globalCompositeOperation = "destination-out";
      heightCtx.translate(mx, my);
      heightCtx.rotate(jitterAng);
      heightCtx.drawImage(rawStamps[idx], -sizeX * 0.55, -sizeY * 0.54, sizeX * 1.1, sizeY * 1.08);
      heightCtx.restore();
      return;
    }

    paintCtx.save();
    paintCtx.translate(mx, my);
    paintCtx.rotate(jitterAng);

    if (tool === "espatula") {
      const baseStamp = strokeCounter % 4 === 0 ? oxbloodStamps[idx] : crimsonStamps[idx];
      paintCtx.drawImage(baseStamp, -sizeX * 0.5, -sizeY * 0.5, sizeX, sizeY);
      paintCtx.globalAlpha = 0.78;
      paintCtx.drawImage(
        vermilionStamps[(idx + 1) % 4],
        -sizeX * 0.42,
        -sizeY * 0.38,
        sizeX * 0.84,
        sizeY * 0.52
      );
      if (strokeCounter % 7 === 0) {
        paintCtx.globalAlpha = 0.34;
        paintCtx.drawImage(
          chalkStamps[(idx + 2) % 4],
          -sizeX * 0.24,
          -sizeY * 0.16,
          sizeX * 0.48,
          sizeY * 0.26
        );
      }
    } else if (tool === "yeso") {
      paintCtx.drawImage(chalkStamps[idx], -sizeX * 0.54, -sizeY * 0.52, sizeX * 1.08, sizeY * 1.04);
      paintCtx.globalAlpha = 0.65;
      paintCtx.drawImage(plasterStamps[(idx + 1) % 4], -sizeX * 0.4, -sizeY * 0.36, sizeX * 0.8, sizeY * 0.72);
    } else {
      // Yeso hueso y carbon seco (estetica V08 SILENCE / MATTER)
      paintCtx.drawImage(chalkStamps[idx], -sizeX * 0.52, -sizeY * 0.5, sizeX * 1.04, sizeY);
      paintCtx.globalAlpha = 0.72;
      paintCtx.drawImage(
        plasterStamps[(idx + 1) % 4],
        -sizeX * 0.44,
        -sizeY * 0.38,
        sizeX * 0.88,
        sizeY * 0.72
      );
      if (strokeCounter % 2 === 0) {
        paintCtx.globalAlpha = 0.68;
        paintCtx.drawImage(
          carbonStamps[(idx + 2) % 4],
          -sizeX * 0.34,
          -sizeY * 0.24,
          sizeX * 0.68,
          sizeY * 0.42
        );
      }
    }
    paintCtx.restore();

    heightCtx.save();
    heightCtx.translate(mx, my);
    heightCtx.rotate(jitterAng);
    heightCtx.globalAlpha = loadCfg.ridgeAlpha;
    const hStamp = tool === "espatula" ? heightWetRidge : heightMatteRidge;
    heightCtx.drawImage(hStamp, -sizeX * 0.5, -sizeY * 0.5, sizeX, sizeY);
    if (brushLoad === "espeso") {
      heightCtx.globalAlpha = 0.65;
      heightCtx.drawImage(hStamp, -sizeX * 0.42, -sizeY * 0.42, sizeX * 0.84, sizeY * 0.84);
    }
    heightCtx.restore();
  };

  const paintOrganicStroke = (u0, v0, u1, v1, tool, pressure = 1.0) => {
    const x0 = u0 * MAP_W;
    const y0 = (1 - v0) * MAP_H;
    const x1 = u1 * MAP_W;
    const y1 = (1 - v1) * MAP_H;

    const dx = x1 - x0;
    const dy = y1 - y0;
    const dist = Math.hypot(dx, dy);
    const steps = Math.max(1, Math.ceil(dist / 6.5));
    const baseAngle = Math.atan2(dy, dx);
    const speedFactor = MathUtils.clamp(1.22 - dist / 190, 0.74, 1.26) * pressure;

    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const wobble = Math.sin(t * Math.PI) * (Math.random() - 0.5) * 3.0;
      const px = x0 + dx * t - Math.sin(baseAngle) * wobble;
      const py = y0 + dy * t + Math.cos(baseAngle) * wobble;
      const taper = 1 - Math.pow(Math.abs(t - 0.35), 2.2) * 0.2;
      stampImpastoDab(px, py, baseAngle, speedFactor * taper, tool);
    }

    if (paintTex) paintTex.needsUpdate = true;
    if (heightTex) heightTex.needsUpdate = true;
    markDirty();
  };

  const seedInitialArtwork = () => {
    if (!paintCtx || !heightCtx) return;
    paintCtx.clearRect(0, 0, MAP_W, MAP_H);
    heightCtx.clearRect(0, 0, MAP_W, MAP_H);

    const prevLoad = brushLoad;
    brushLoad = "espeso";
    paintOrganicStroke(0.0, 0.96, 0.44, 0.79, "yeso", 1.32);
    paintOrganicStroke(0.58, 0.97, 1.0, 0.73, "yeso", 1.3);
    paintOrganicStroke(0.0, 0.22, 0.4, 0.02, "yeso", 1.3);
    paintOrganicStroke(0.66, 0.03, 1.0, 0.26, "carbon", 1.2);
    brushLoad = "medio";
    paintOrganicStroke(0.07, 0.14, 0.39, 0.42, "espatula", 1.25);
    paintOrganicStroke(0.69, 0.87, 0.96, 0.59, "espatula", 1.22);
    paintOrganicStroke(0.18, 0.54, 0.84, 0.48, "rasgar", 1.45);
    paintOrganicStroke(0.24, 0.64, 0.76, 0.38, "rasgar", 1.35);
    brushLoad = prevLoad;
  };

  // Botones de herramientas y grosor de pasta (activos incluso si WebGL se libera o falla)
  const activateToolBtn = (btn) => {
    activeTool = btn.dataset.brushTool || "espatula";
    interactionMode = "pintar";
    toolBtns.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
    viewBtns.forEach((v) => v.setAttribute("aria-pressed", String(v.dataset.atelierView === "pintar")));
    orbitToggleBtn?.setAttribute("aria-pressed", "false");
    canvas.style.cursor = "crosshair";
    if (statusEl) {
      const labels = {
        espatula: "Acrílico bermellón húmedo en relieve 3D",
        carbon: "Yeso hueso y carbón seco en relieve",
        rasgar: "Raspado físico hasta la toma en plata/gelatina",
      };
      statusEl.textContent = `${labels[activeTool] || activeTool}`;
    }
    markDirty();
  };

  toolBtns.forEach((btn) => {
    btn.addEventListener("pointerdown", (e) => {
      if (e.button === 0 || e.pointerType === "touch") {
        activateToolBtn(btn);
      }
    });
    btn.addEventListener("click", () => activateToolBtn(btn));
  });

  loadBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextLoad = btn.dataset.brushLoad || "medio";
      if (!LOAD_SCALES[nextLoad]) return;
      brushLoad = nextLoad;
      loadBtns.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      if (statusEl) {
        statusEl.textContent = `Grosor de pasta: ${LOAD_SCALES[brushLoad].label}`;
      }
    });
  });

  // ---------- Inicializacion WebGL / Three.js 3D ----------
  let renderer = null;
  try {
    renderer = new WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
      powerPreference: "high-performance",
    });
  } catch {
    renderer = null;
  }

  if (!renderer) {
    return null;
  }

  window.addEventListener("pagehide", () => {
    try {
      renderer.dispose();
    } catch {
      // Ignorar al descargar
    }
  });

  let isSoftwareGpu = false;
  try {
    const gl = renderer.getContext();
    const dbg = gl.getExtension("WEBGL_debug_renderer_info");
    const rName = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || "") : "";
    isSoftwareGpu = /swiftshader|llvmpipe|software/i.test(rName);
  } catch {
    isSoftwareGpu = false;
  }

  renderer.setPixelRatio(isSoftwareGpu ? 0.85 : Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setClearColor(0x0b0a09, 1);
  renderer.outputColorSpace = SRGBColorSpace;

  const scene = new Scene();
  const camera = new PerspectiveCamera(35, MAP_W / MAP_H, 0.1, 30);
  camera.position.set(0, 0, 5.75);

  scene.add(new AmbientLight(0xf3f1eb, 0.82));
  const dirLight = new DirectionalLight(0xf3f1eb, 2.45);
  dirLight.position.set(2.5, 2.9, 4.3);
  scene.add(dirLight);

  const redRim = new PointLight(0xd21f2b, 12, 13, 1.7);
  redRim.position.set(-2.7, 1.45, 2.7);
  scene.add(redRim);

  paintTex = new CanvasTexture(paintCanvas);
  paintTex.minFilter = LinearFilter;
  paintTex.magFilter = LinearFilter;
  paintTex.wrapS = ClampToEdgeWrapping;
  paintTex.wrapT = ClampToEdgeWrapping;
  paintTex.colorSpace = SRGBColorSpace;

  heightTex = new CanvasTexture(heightCanvas);
  heightTex.minFilter = LinearFilter;
  heightTex.magFilter = LinearFilter;
  heightTex.wrapS = ClampToEdgeWrapping;
  heightTex.wrapT = ClampToEdgeWrapping;

  const texLoader = new TextureLoader();
  const bristleTex = texLoader.load("./assets/v17/brushstrokes-impasto-768.webp", () => {
    markDirty();
  });
  bristleTex.wrapS = RepeatWrapping;
  bristleTex.wrapT = RepeatWrapping;

  const uniforms = {
    uPhotoTex: { value: null },
    uPaintMap: { value: paintTex },
    uHeightMap: { value: heightTex },
    uBristleTex: { value: bristleTex },
    uPhotoAsp: { value: new Vector2(1048, 692) },
    uLightXY: { value: new Vector2(0.55, 0.62) },
    uAudioLevel: { value: 0 },
    uBassLevel: { value: 0 },
    uTime: { value: 0 },
  };

  const rig = new Group();
  let targetRotY = -0.1;
  let targetRotX = 0.06;
  rig.rotation.set(targetRotX, targetRotY, 0);
  scene.add(rig);

  // Bastidor trasero de madera oscura de galeria (sin bordes neon ni poligonos sueltos)
  const frameGeo = new BoxGeometry(SLAB_W + 0.14, SLAB_H + 0.14, 0.22);
  const frameMat = new MeshStandardMaterial({
    color: 0x151311,
    roughness: 0.82,
    metalness: 0.12,
  });
  const frameMesh = new Mesh(frameGeo, frameMat);
  frameMesh.position.z = -0.14;
  rig.add(frameMesh);

  // Superficie subdividida de alta densidad adaptativa (196x128 GPU nativa / 88x58 software WebGL)
  const slabGeo = new PlaneGeometry(SLAB_W, SLAB_H, isSoftwareGpu ? 88 : 196, isSoftwareGpu ? 58 : 128);
  const slabMat = new ShaderMaterial({
    vertexShader: ATELIER_VERT,
    fragmentShader: ATELIER_FRAG,
    uniforms,
    side: DoubleSide,
  });
  const slabMesh = new Mesh(slabGeo, slabMat);
  rig.add(slabMesh);

  const hitPlaneMesh = new Mesh(
    new PlaneGeometry(SLAB_W, SLAB_H),
    new MeshStandardMaterial({ visible: false, side: DoubleSide })
  );
  rig.add(hitPlaneMesh);

  const disposables = [
    frameGeo,
    frameMat,
    slabGeo,
    slabMat,
    hitPlaneMesh.geometry,
    hitPlaneMesh.material,
  ];
  const stretcher = buildGalleryStretcherEdge(disposables);
  rig.add(stretcher.group);

  let currentPhotoTex = null;
  const loadPhotoBackdrop = (src) => {
    currentBackdropUrl = src;
    texLoader.load(src, (tex) => {
      tex.colorSpace = SRGBColorSpace;
      tex.wrapS = ClampToEdgeWrapping;
      tex.wrapT = ClampToEdgeWrapping;
      if (tex.image?.width && tex.image?.height) {
        uniforms.uPhotoAsp.value.set(tex.image.width, tex.image.height);
      }
      const old = currentPhotoTex;
      currentPhotoTex = tex;
      uniforms.uPhotoTex.value = tex;
      if (old && old !== tex) old.dispose();
      markDirty();
    });
  };

  loadPhotoBackdrop("./assets/v17/banda-shuffle-stage.webp");
  seedInitialArtwork();
  syncUndoButton();

  const raycaster = new Raycaster();
  const pointerNdc = new Vector2();
  let pointerDown = false;
  let orbiting = false;
  let lightingModeDrag = false;
  let lastUv = null;
  let lastClientX = 0;
  let lastClientY = 0;
  let burstImpulse = 0;
  let raf = 0;
  let lastTime = performance.now();

  const projectToSlabUv = (clientX, clientY) => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObject(hitPlaneMesh, false);
    if (hits.length > 0 && hits[0].uv) {
      return hits[0].uv.clone();
    }
    const worldPlane = new Plane(new Vector3(0, 0, 1).applyEuler(rig.rotation), 0);
    const pt = new Vector3();
    if (raycaster.ray.intersectPlane(worldPlane, pt)) {
      rig.worldToLocal(pt);
      const u = MathUtils.clamp(pt.x / SLAB_W + 0.5, 0, 1);
      const v = MathUtils.clamp(pt.y / SLAB_H + 0.5, 0, 1);
      return new Vector2(u, v);
    }
    return null;
  };

  const applyRakingLightFromPointer = (clientX, clientY) => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = MathUtils.clamp(((clientX - rect.left) / rect.width) * 2 - 1, -1.35, 1.35);
    const ny = MathUtils.clamp(-((clientY - rect.top) / rect.height) * 2 + 1, -1.35, 1.35);
    uniforms.uLightXY.value.set(nx * 1.45, ny * 1.45);
    dirLight.position.set(nx * 3.6, ny * 3.1, 3.8);
    redRim.position.set(-nx * 2.8, -ny * 2.0, 2.7);
    markDirty();
  };

  const paintMusicReactiveStroke = () => {
    const u0 = 0.08 + Math.random() * 0.84;
    const v0 = 0.08 + Math.random() * 0.84;
    const ang = (Math.random() - 0.5) * Math.PI;
    const span = 0.14 + audioBass * 0.26;
    const u1 = MathUtils.clamp(u0 + Math.cos(ang) * span, 0.04, 0.96);
    const v1 = MathUtils.clamp(v0 + Math.sin(ang) * span, 0.04, 0.96);
    const roll = Math.random();
    const chosen = roll < 0.54 ? "espatula" : roll < 0.84 ? "carbon" : "rasgar";
    paintOrganicStroke(u0, v0, u1, v1, chosen, 0.9 + audioTransient * 0.55);
    burstImpulse = Math.max(burstImpulse, 0.55 + audioTransient * 0.35);
  };

  const resize = () => {
    const rect = host.getBoundingClientRect();
    const w = Math.max(280, Math.round(rect.width || MAP_W));
    const h = expanded
      ? Math.max(320, Math.round(rect.height || window.innerHeight * 0.74))
      : Math.max(240, Math.round(w * (MAP_H / MAP_W)));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.position.z = w < 540 ? 6.2 : expanded ? 5.15 : 5.65;
    camera.updateProjectionMatrix();
    markDirty();
  };

  const renderFrame = (now) => {
    raf = 0;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    if (!reduced) {
      uniforms.uTime.value += dt;
    }
    const targetAudio = audioPlaying ? audioLevel : 0;
    const targetBass = audioPlaying ? audioBass : 0;
    uniforms.uAudioLevel.value += (targetAudio - uniforms.uAudioLevel.value) * Math.min(1, dt * 10);
    uniforms.uBassLevel.value += (targetBass - uniforms.uBassLevel.value) * Math.min(1, dt * 11);

    if (musicPaintEnabled && audioPlaying && audioTransient > 0.56 && now - lastMusicPaintAt > 310) {
      lastMusicPaintAt = now;
      paintMusicReactiveStroke();
    }

    burstImpulse = Math.max(0, burstImpulse - dt * 1.8);

    const dxRot = targetRotX - rig.rotation.x;
    const dyRot = targetRotY - rig.rotation.y;
    rig.rotation.x += dxRot * Math.min(1, dt * 9);
    rig.rotation.y += dyRot * Math.min(1, dt * 9);

    redRim.intensity = 10 + uniforms.uBassLevel.value * 18 + burstImpulse * 14;

    renderer.render(scene, camera);

    const stillMoving =
      Math.abs(dxRot) > 0.001 ||
      Math.abs(dyRot) > 0.001 ||
      burstImpulse > 0.01 ||
      (audioPlaying && !reduced);

    if (stillMoving) {
      raf = requestAnimationFrame(renderFrame);
    }
  };

  markDirty = () => {
    if (!raf) {
      lastTime = performance.now();
      raf = requestAnimationFrame(renderFrame);
    }
  };

  canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  canvas.addEventListener("pointerdown", (e) => {
    canvas.setPointerCapture?.(e.pointerId);
    pointerDown = true;
    lastClientX = e.clientX;
    lastClientY = e.clientY;
    orbiting = interactionMode === "orbitar" || e.button === 2 || e.shiftKey;
    lightingModeDrag = !orbiting && interactionMode === "luz";

    if (orbiting) {
      canvas.style.cursor = "grabbing";
      if (statusEl) statusEl.textContent = "Inclinando bastidor 3D — observa la sombra física del empaste";
      markDirty();
      return;
    }

    if (lightingModeDrag) {
      canvas.style.cursor = "move";
      applyRakingLightFromPointer(e.clientX, e.clientY);
      return;
    }

    applyRakingLightFromPointer(e.clientX, e.clientY);
    const uv = projectToSlabUv(e.clientX, e.clientY);
    if (uv) {
      pushUndoSnapshot();
      lastUv = uv;
      paintOrganicStroke(
        MathUtils.clamp(uv.x - 0.014, 0, 1),
        MathUtils.clamp(uv.y - 0.01, 0, 1),
        MathUtils.clamp(uv.x + 0.014, 0, 1),
        MathUtils.clamp(uv.y + 0.01, 0, 1),
        activeTool,
        1.12
      );
      onStroke?.(activeTool);
      if (statusEl) {
        const msg = {
          espatula: "Acrílico bermellón en relieve depositado sobre el bastidor",
          carbon: "Yeso hueso y carbón seco aplicados sobre el bastidor",
          rasgar: "Materia rasgada revelando la toma en plata/gelatina",
        };
        statusEl.textContent = msg[activeTool] || "Trazo en relieve aplicado";
      }
    }
  });

  canvas.addEventListener("pointermove", (e) => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width && rect.height) {
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      // Luz rasante continua guiada por el cursor para esculpir brillos humedos al instante
      applyRakingLightFromPointer(e.clientX, e.clientY);
      if (!orbiting && interactionMode === "pintar" && !reduced) {
        targetRotY = MathUtils.clamp(-0.08 + nx * 0.18, -0.32, 0.32);
        targetRotX = MathUtils.clamp(0.05 - ny * 0.14, -0.24, 0.24);
      }
      markDirty();
    }

    if (!pointerDown) return;

    if (orbiting) {
      const dx = e.clientX - lastClientX;
      const dy = e.clientY - lastClientY;
      lastClientX = e.clientX;
      lastClientY = e.clientY;
      targetRotY = MathUtils.clamp(targetRotY + dx * 0.0075, -0.82, 0.82);
      targetRotX = MathUtils.clamp(targetRotX + dy * 0.0065, -0.58, 0.58);
      markDirty();
      return;
    }

    if (lightingModeDrag) {
      applyRakingLightFromPointer(e.clientX, e.clientY);
      return;
    }

    const uv = projectToSlabUv(e.clientX, e.clientY);
    if (uv && lastUv) {
      paintOrganicStroke(lastUv.x, lastUv.y, uv.x, uv.y, activeTool, 1.0);
      lastUv = uv;
    } else if (uv) {
      lastUv = uv;
    }
  });

  const endPointer = (e) => {
    pointerDown = false;
    orbiting = false;
    lightingModeDrag = false;
    lastUv = null;
    try {
      if (e?.pointerId !== undefined) canvas.releasePointerCapture?.(e.pointerId);
    } catch {
      // Ignorar si ya fue liberado
    }
    canvas.style.cursor =
      interactionMode === "orbitar" ? "grab" : interactionMode === "luz" ? "move" : "crosshair";
  };

  canvas.addEventListener("pointerup", endPointer);
  canvas.addEventListener("pointercancel", endPointer);

  // Conmutador unico de Orbita 3D para paleta minimalista de taller
  orbitToggleBtn?.addEventListener("click", () => {
    const nextOrbit = interactionMode !== "orbitar";
    interactionMode = nextOrbit ? "orbitar" : "pintar";
    orbitToggleBtn.setAttribute("aria-pressed", String(nextOrbit));
    canvas.style.cursor = nextOrbit ? "grab" : "crosshair";
    targetRotY = nextOrbit ? -0.34 : -0.1;
    targetRotX = nextOrbit ? 0.2 : 0.06;
    if (statusEl) {
      statusEl.textContent = nextOrbit
        ? "Órbita 3D activa — arrastra el bastidor para explorar las sombras del empaste"
        : "Modo pintura activo — traza directamente o usa clic derecho para inclinar";
    }
    markDirty();
  });

  // Selector heredado entre Pintar, Girar 3D y Luz Rasante Libre
  viewBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      interactionMode = btn.dataset.atelierView || "pintar";
      viewBtns.forEach((v) => v.setAttribute("aria-pressed", String(v === btn)));
      orbitToggleBtn?.setAttribute("aria-pressed", String(interactionMode === "orbitar"));
      canvas.style.cursor =
        interactionMode === "orbitar" ? "grab" : interactionMode === "luz" ? "move" : "crosshair";
      if (interactionMode === "orbitar") {
        targetRotY = -0.38;
        targetRotX = 0.22;
      } else if (interactionMode === "luz") {
        targetRotY = -0.22;
        targetRotX = 0.14;
      } else {
        targetRotY = -0.1;
        targetRotX = 0.06;
      }
      markDirty();
    });
  });

  // Escenas en vivo con protagonismo para cada integrante y el trio
  bgBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      bgBtns.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      loadPhotoBackdrop(btn.dataset.atelierBg || "./assets/v17/banda-shuffle-stage.webp");
      if (statusEl) {
        statusEl.textContent = `Fotografía en bastidor: ${btn.textContent?.trim() || "Trío en vivo"}`;
      }
    });
  });

  const triggerBurst = () => {
    pushUndoSnapshot();
    const u0 = 0.14 + Math.random() * 0.28;
    const v0 = 0.15 + Math.random() * 0.7;
    const u1 = 0.58 + Math.random() * 0.3;
    const v1 = 0.15 + Math.random() * 0.7;
    const chosen = Math.random() > 0.35 ? "espatula" : "carbon";
    paintOrganicStroke(u0, v0, u1, v1, chosen, 1.25);
    burstImpulse = 1.0;
    targetRotY = (Math.random() - 0.5) * 0.54;
    targetRotX = (Math.random() - 0.5) * 0.34;
    onStroke?.(chosen);
    if (statusEl) statusEl.textContent = "Impacto 3D de espátula y relieve aplicado";
    markDirty();
  };

  // Pintar con la Musica (trazos automaticos sincronizados a transientes de bateria)
  musicPaintBtn?.addEventListener("click", () => {
    musicPaintEnabled = !musicPaintEnabled;
    musicPaintBtn.setAttribute("aria-pressed", String(musicPaintEnabled));
    onMusicPaintToggle?.(musicPaintEnabled);
    if (musicPaintEnabled) {
      pushUndoSnapshot();
      if (audioPlaying) {
        paintMusicReactiveStroke();
        if (statusEl) statusEl.textContent = "Pintar con la Música activo — el bastidor responde a cada golpe de batería";
      } else {
        if (statusEl) statusEl.textContent = "Pintar con la Música armado — iniciando pista o esperando pulso de audio";
      }
    } else if (statusEl) {
      statusEl.textContent = "Pintar con la Música desactivado";
    }
    markDirty();
  });

  // Pantalla completa del Atelier
  const setExpanded = (next) => {
    if (!frameEl) return;
    expanded = Boolean(next);
    frameEl.classList.toggle("is-expanded", expanded);
    document.body.classList.toggle("sic-atelier-expanded", expanded);
    if (expandBtn) {
      expandBtn.setAttribute("aria-pressed", String(expanded));
      expandBtn.textContent = expanded ? "Salir Pantalla" : "Pantalla Completa";
    }
    if (statusEl) {
      statusEl.textContent = expanded
        ? "Bastidor 3D ampliado — pulsa ESC o Salir Pantalla para volver"
        : "Vista estándar del bastidor 3D restaurada";
    }
    requestAnimationFrame(() => resize());
  };

  expandBtn?.addEventListener("click", () => setExpanded(!expanded));

  undoBtn?.addEventListener("click", () => {
    undo();
  });

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && expanded) {
      setExpanded(false);
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !e.shiftKey) {
      const rect = host.getBoundingClientRect();
      const visible = expanded || (rect.bottom > 0 && rect.top < window.innerHeight);
      if (visible && undoStack.length > 0) {
        e.preventDefault();
        undo();
      }
    }
  });

  // ---------- Acelerometro / Giroscopio Movil (DeviceOrientationEvent) ----------
  let gyroEnabled = false;
  let gyroCalibrated = false;
  let gyroBaseBeta = 45;
  let gyroBaseGamma = 0;
  let gyroReceivedSample = false;
  let gyroProbeTimer = 0;

  const onDeviceOrientation = (ev) => {
    if (!gyroEnabled || reduced) return;
    if (ev.beta === null && ev.gamma === null) return;
    const beta = Number(ev.beta);
    const gamma = Number(ev.gamma);
    if (!Number.isFinite(beta) || !Number.isFinite(gamma)) return;

    gyroReceivedSample = true;
    if (!gyroCalibrated) {
      gyroBaseBeta = beta;
      gyroBaseGamma = gamma;
      gyroCalibrated = true;
    }

    const rawDeltaBeta = beta - gyroBaseBeta;
    const rawDeltaGamma = gamma - gyroBaseGamma;
    const screenAngle = Number(window.screen?.orientation?.angle || window.orientation || 0);

    let tiltX = rawDeltaGamma;
    let tiltY = rawDeltaBeta;
    if (screenAngle === 90) {
      tiltX = rawDeltaBeta;
      tiltY = -rawDeltaGamma;
    } else if (screenAngle === -90 || screenAngle === 270) {
      tiltX = -rawDeltaBeta;
      tiltY = rawDeltaGamma;
    }

    const nx = MathUtils.clamp(tiltX / 28, -1.25, 1.25);
    const ny = MathUtils.clamp(-tiltY / 24, -1.25, 1.25);

    uniforms.uLightXY.value.set(nx * 1.35, ny * 1.35);
    dirLight.position.set(2.5 + nx * 2.1, 2.9 + ny * 1.8, 4.3);

    if (!orbiting) {
      targetRotY = MathUtils.clamp(-0.12 + nx * 0.46, -0.74, 0.74);
      targetRotX = MathUtils.clamp(0.08 - ny * 0.36, -0.52, 0.52);
    }
    markDirty();
  };

  const disableGyro = (msg) => {
    gyroEnabled = false;
    gyroCalibrated = false;
    if (gyroProbeTimer) {
      window.clearTimeout(gyroProbeTimer);
      gyroProbeTimer = 0;
    }
    window.removeEventListener("deviceorientation", onDeviceOrientation);
    gyroBtn?.setAttribute("aria-pressed", "false");
    dirLight.position.set(2.5, 2.9, 4.3);
    window.dispatchEvent(new CustomEvent("sic:gyro-change", { detail: { enabled: false } }));
    if (statusEl && msg) statusEl.textContent = msg;
    markDirty();
  };

  gyroBtn?.addEventListener("click", async () => {
    if (gyroEnabled) {
      disableGyro("Sensor móvil 3D desactivado");
      return;
    }

    if (typeof window.DeviceOrientationEvent === "undefined") {
      if (statusEl) {
        statusEl.textContent = "Este navegador no expone giroscopio — usa Girar 3D con el dedo o ratón";
      }
      return;
    }

    let permissionDenied = false;
    if (typeof window.DeviceOrientationEvent.requestPermission === "function") {
      try {
        const perm = await window.DeviceOrientationEvent.requestPermission();
        if (perm !== "granted") {
          permissionDenied = true;
        }
      } catch {
        permissionDenied = true;
      }
    }

    gyroEnabled = true;
    gyroCalibrated = false;
    gyroReceivedSample = false;
    gyroBtn.setAttribute("aria-pressed", "true");
    window.addEventListener("deviceorientation", onDeviceOrientation, { passive: true });
    window.dispatchEvent(new CustomEvent("sic:gyro-change", { detail: { enabled: true } }));

    if (statusEl) {
      statusEl.textContent = "Sensor móvil 3D activo — inclina tu celular para mover la luz y el relieve";
    }

    gyroProbeTimer = window.setTimeout(() => {
      if (gyroEnabled && !gyroReceivedSample) {
        disableGyro(
          permissionDenied
            ? "Sensor físico o permiso no disponible aquí — en celular concede acceso o usa Girar 3D"
            : "Sensor físico disponible en celular o tableta — en escritorio usa Girar 3D"
        );
      }
    }, 950);
  });

  burstBtn?.addEventListener("click", triggerBurst);

  resetViewBtn?.addEventListener("click", () => {
    gyroCalibrated = false;
    targetRotY = -0.12;
    targetRotX = 0.08;
    uniforms.uLightXY.value.set(0.55, 0.62);
    dirLight.position.set(2.5, 2.9, 4.3);
    redRim.position.set(-2.7, 1.45, 2.7);
    if (statusEl) {
      statusEl.textContent = gyroEnabled
        ? "Bastidor y ángulo del sensor móvil recalibrados"
        : "Bastidor 3D y luz rasante centrados";
    }
    markDirty();
  });

  clearBtn?.addEventListener("click", () => {
    pushUndoSnapshot();
    seedInitialArtwork();
    gyroCalibrated = false;
    targetRotY = -0.14;
    targetRotX = 0.08;
    if (statusEl) statusEl.textContent = "Bastidor reiniciado con relieve limpio";
    markDirty();
  });

  saveBtn?.addEventListener("click", () => {
    try {
      renderer.render(scene, camera);
      const link = document.createElement("a");
      link.download = "sic-relieve-3d.png";
      link.href = canvas.toDataURL("image/png");
      link.click();
      if (statusEl) statusEl.textContent = "Captura PNG del relieve 3D descargada";
    } catch {
      if (statusEl) statusEl.textContent = "Arte listo en el bastidor 3D";
    }
  });

  window.addEventListener("resize", resize, { passive: true });
  resize();

  return {
    triggerBurst,
    undo,
    setExpanded,
    exportDataUrl() {
      try {
        renderer.render(scene, camera);
        return canvas.toDataURL("image/png");
      } catch {
        return "";
      }
    },
    getCurrentBackdrop() {
      return currentBackdropUrl;
    },
    isGyroEnabled() {
      return gyroEnabled;
    },
    setAudio(isPlaying, level = 0) {
      audioPlaying = Boolean(isPlaying);
      audioLevel = isPlaying ? MathUtils.clamp(level, 0.12, 1) : 0;
      if (!isPlaying) {
        audioBass = 0;
        audioMid = 0;
        audioTransient = 0;
      }
      if (isPlaying) markDirty();
    },
    setAudioBands(bands) {
      audioPlaying = Boolean(bands?.playing);
      audioLevel = audioPlaying ? MathUtils.clamp(bands.level || 0, 0.12, 1) : 0;
      audioBass = audioPlaying ? MathUtils.clamp(bands.low || 0, 0, 1) : 0;
      audioMid = audioPlaying ? MathUtils.clamp(bands.mid || 0, 0, 1) : 0;
      audioTransient = audioPlaying ? MathUtils.clamp(bands.transient || 0, 0, 1) : 0;
      if (audioPlaying) markDirty();
    },
    setBackdrop(url) {
      if (url) loadPhotoBackdrop(url);
    },
    applySignaturePreset(preset = {}) {
      if (preset.backdrop) {
        loadPhotoBackdrop(preset.backdrop);
        bgBtns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.atelierBg === preset.backdrop)));
      }
      if (typeof preset.rotY === "number") targetRotY = preset.rotY;
      if (typeof preset.rotX === "number") targetRotX = preset.rotX;
      if (Array.isArray(preset.lightXY) && preset.lightXY.length === 2) {
        uniforms.uLightXY.value.set(preset.lightXY[0], preset.lightXY[1]);
        dirLight.position.set(preset.lightXY[0] * 3.1, preset.lightXY[1] * 2.8, 4.1);
      }
      if (typeof preset.rimColor === "number") {
        redRim.color.setHex(preset.rimColor);
      }
      if (preset.tool && ["espatula", "carbon", "rasgar"].includes(preset.tool)) {
        activeTool = preset.tool;
        toolBtns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.brushTool === activeTool)));
      }
      burstImpulse = 0.65;
      if (statusEl && preset.label) {
        statusEl.textContent = preset.label;
      }
      markDirty();
    },
  };
}
