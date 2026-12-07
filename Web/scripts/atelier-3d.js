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
  MeshStandardMaterial,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  PointLight,
  Raycaster,
  RepeatWrapping,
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
  float zDisp = ridge * 0.30 * paintMask + sin(uv.x * 9.0 + uTime * 3.0) * 0.018 * uAudioLevel * paintMask;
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

function buildFloatingSculptureStrokes(disposables) {
  const track = (obj) => {
    disposables.push(obj);
    return obj;
  };
  const group = new Group();
  const items = [];

  const crimsonMat = track(
    new MeshStandardMaterial({
      color: 0xc40805,
      emissive: 0x3d0201,
      emissiveIntensity: 0.38,
      roughness: 0.32,
      metalness: 0.12,
    })
  );
  const obsidianMat = track(
    new MeshStandardMaterial({
      color: 0x151311,
      roughness: 0.54,
      metalness: 0.24,
    })
  );
  const chalkMat = track(
    new MeshStandardMaterial({
      color: 0xf3f1eb,
      roughness: 0.58,
      metalness: 0.05,
    })
  );

  // Hoja de espatula roja biselada flotando en 3D sobre la esquina superior derecha
  const knifeCrimsonShape = new Shape();
  knifeCrimsonShape.moveTo(-0.62, -0.06);
  knifeCrimsonShape.quadraticCurveTo(-0.08, 0.16, 0.68, 0.04);
  knifeCrimsonShape.lineTo(0.52, -0.14);
  knifeCrimsonShape.quadraticCurveTo(-0.12, -0.02, -0.62, -0.06);
  const knifeCrimsonGeo = track(
    new ExtrudeGeometry(knifeCrimsonShape, {
      depth: 0.035,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.014,
      bevelSegments: 2,
    })
  );
  const knifeA = new Mesh(knifeCrimsonGeo, crimsonMat);
  knifeA.position.set(1.88, 1.18, 0.34);
  knifeA.rotation.set(0.18, -0.32, -0.36);
  knifeA.userData = { baseZ: 0.34, phase: 0.4 };
  group.add(knifeA);
  items.push(knifeA);

  // Lamina de empaste en tiza cruda flotando en la esquina inferior izquierda
  const bladeShape = new Shape();
  bladeShape.moveTo(-0.52, -0.09);
  bladeShape.lineTo(0.54, 0.07);
  bladeShape.lineTo(0.41, 0.2);
  bladeShape.lineTo(-0.58, 0.03);
  bladeShape.closePath();
  const bladeGeo = track(
    new ExtrudeGeometry(bladeShape, {
      depth: 0.042,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.014,
      bevelSegments: 2,
    })
  );
  const bladeB = new Mesh(bladeGeo, chalkMat);
  bladeB.position.set(-1.92, -1.14, 0.32);
  bladeB.rotation.set(0.22, 0.26, 0.38);
  bladeB.userData = { baseZ: 0.32, phase: 1.9 };
  group.add(bladeB);
  items.push(bladeB);

  // Tres esquirlas minerales flotantes en paralaje 3D alrededor del bastidor
  const shardGeo = track(new IcosahedronGeometry(0.13, 0));
  const shardConfigs = [
    { pos: [-2.22, 1.18, 0.36], scale: [1.35, 0.38, 0.72], mat: crimsonMat, phase: 2.6 },
    { pos: [2.18, -1.16, 0.38], scale: [1.45, 0.42, 0.68], mat: obsidianMat, phase: 3.8 },
    { pos: [-0.32, 1.46, 0.26], scale: [1.15, 0.32, 0.58], mat: chalkMat, phase: 5.1 },
  ];
  for (const cfg of shardConfigs) {
    const s = new Mesh(shardGeo, cfg.mat);
    s.position.set(...cfg.pos);
    s.scale.set(...cfg.scale);
    s.userData = { baseZ: cfg.pos[2], phase: cfg.phase };
    group.add(s);
    items.push(s);
  }

  return { group, items, crimsonMat };
}

export function initAtelier3D(opts = {}) {
  const host = document.getElementById("sic-atelier-stage");
  const canvas = document.getElementById("sic-atelier-canvas");
  if (!host || !canvas) return null;

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const statusEl = document.getElementById("sic-atelier-status");
  const toolBtns = Array.from(document.querySelectorAll("[data-brush-tool]"));
  const viewBtns = Array.from(document.querySelectorAll("[data-atelier-view]"));
  const bgBtns = Array.from(document.querySelectorAll("[data-atelier-bg]"));
  const burstBtn = document.getElementById("sic-atelier-burst");
  const resetViewBtn = document.getElementById("sic-atelier-center");
  const clearBtn = document.getElementById("sic-atelier-clear");
  const saveBtn = document.getElementById("sic-atelier-save");
  const gyroBtn = document.getElementById("sic-atelier-gyro");

  // Capas de pintura y relieve fisico
  const paintCanvas = document.createElement("canvas");
  paintCanvas.width = MAP_W;
  paintCanvas.height = MAP_H;
  const paintCtx = paintCanvas.getContext("2d");

  const heightCanvas = document.createElement("canvas");
  heightCanvas.width = MAP_W;
  heightCanvas.height = MAP_H;
  const heightCtx = heightCanvas.getContext("2d");

  const rawStamps = createOrganicBrushStamps();
  const smoothRidge = createSmoothRidgeStamp();
  const crimsonStamps = rawStamps.map((s) => tintStamp(s, 198, 10, 6, 0.96));
  const vermilionStamps = rawStamps.map((s) => tintStamp(s, 226, 26, 18, 0.88));
  const oxbloodStamps = rawStamps.map((s) => tintStamp(s, 128, 5, 4, 0.92));
  const chalkStamps = rawStamps.map((s) => tintStamp(s, 243, 241, 235, 0.94));
  const carbonStamps = rawStamps.map((s) => tintStamp(s, 18, 16, 15, 0.96));

  // Sellos suaves de relieve 3D (R = altura con labio de espatula, G = brillo humedo/mate, B = mascara)
  const heightWetRidge = tintStamp(smoothRidge, 248, 245, 255, 0.78);
  const heightMatteRidge = tintStamp(smoothRidge, 218, 65, 255, 0.76);

  let activeTool = "espatula";
  let interactionMode = "pintar"; // "pintar" | "orbitar"
  let audioLevel = 0;
  let audioPlaying = false;
  let strokeCounter = 0;

  let paintTex = null;
  let heightTex = null;
  let markDirty = () => {};

  const stampImpastoDab = (mx, my, angle, widthScale, tool) => {
    if (!paintCtx || !heightCtx) return;
    strokeCounter += 1;
    const idx = strokeCounter % rawStamps.length;
    const jitterAng = angle + (Math.sin(strokeCounter * 1.3) * 0.14);
    const sizeX = (68 + (strokeCounter % 4) * 9) * widthScale;
    const sizeY = (40 + (strokeCounter % 3) * 7) * widthScale;

    if (tool === "rasgar") {
      // Rasga y levanta la pintura exponiendo la fotografia en vivo debajo
      paintCtx.save();
      paintCtx.globalCompositeOperation = "destination-out";
      paintCtx.translate(mx, my);
      paintCtx.rotate(jitterAng);
      paintCtx.drawImage(rawStamps[idx], -sizeX * 0.56, -sizeY * 0.54, sizeX * 1.12, sizeY * 1.08);
      paintCtx.restore();

      heightCtx.save();
      heightCtx.globalCompositeOperation = "destination-out";
      heightCtx.translate(mx, my);
      heightCtx.rotate(jitterAng);
      heightCtx.drawImage(rawStamps[idx], -sizeX * 0.54, -sizeY * 0.52, sizeX * 1.08, sizeY * 1.04);
      heightCtx.restore();
      return;
    }

    // 1. Pasta acrilica densa, cremosa y marmoleada como oleo real sobre lienzo
    paintCtx.save();
    paintCtx.translate(mx, my);
    paintCtx.rotate(jitterAng);

    if (tool === "espatula") {
      const baseStamp = strokeCounter % 4 === 0 ? oxbloodStamps[idx] : crimsonStamps[idx];
      paintCtx.drawImage(baseStamp, -sizeX * 0.5, -sizeY * 0.5, sizeX, sizeY);
      // Veta luminosa bermellon en la cresta de la espatula
      paintCtx.globalAlpha = 0.76;
      paintCtx.drawImage(
        vermilionStamps[(idx + 1) % 4],
        -sizeX * 0.42,
        -sizeY * 0.38,
        sizeX * 0.84,
        sizeY * 0.52
      );
      // Rastro ocasional de tiza arrastrada en la mezcla humeda
      if (strokeCounter % 6 === 0) {
        paintCtx.globalAlpha = 0.48;
        paintCtx.drawImage(
          chalkStamps[(idx + 2) % 4],
          -sizeX * 0.28,
          -sizeY * 0.18,
          sizeX * 0.56,
          sizeY * 0.3
        );
      }
    } else {
      // Empaste espeso de carbon negro y pasta de tiza cruda
      paintCtx.drawImage(carbonStamps[idx], -sizeX * 0.52, -sizeY * 0.5, sizeX * 1.04, sizeY);
      if (strokeCounter % 2 === 0) {
        paintCtx.globalAlpha = 0.78;
        paintCtx.drawImage(
          chalkStamps[(idx + 2) % 4],
          -sizeX * 0.38,
          -sizeY * 0.3,
          sizeX * 0.76,
          sizeY * 0.54
        );
      }
    }
    paintCtx.restore();

    // 2. Cresta suave 3D con labio elevado de espatula para brillo especular realista
    heightCtx.save();
    heightCtx.translate(mx, my);
    heightCtx.rotate(jitterAng);
    const hStamp = tool === "espatula" ? heightWetRidge : heightMatteRidge;
    heightCtx.drawImage(hStamp, -sizeX * 0.5, -sizeY * 0.5, sizeX, sizeY);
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
    const steps = Math.max(1, Math.ceil(dist / 7));
    const baseAngle = Math.atan2(dy, dx);
    // La velocidad modula el grosor como una espatula real cargada de oleo
    const speedFactor = MathUtils.clamp(1.22 - dist / 190, 0.72, 1.24) * pressure;

    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      // Leve curvatura organica para evitar rigidez geometrica
      const wobble = Math.sin(t * Math.PI) * (Math.random() - 0.5) * 3.2;
      const px = x0 + dx * t - Math.sin(baseAngle) * wobble;
      const py = y0 + dy * t + Math.cos(baseAngle) * wobble;
      const taper = 1 - Math.pow(Math.abs(t - 0.35), 2.2) * 0.22;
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

    // Marco expresionista de carbon, tiza y espatula roja en los bordes,
    // dejando el centro rasgado y despejado sobre los tres integrantes de [SIC]
    paintOrganicStroke(0.02, 0.94, 0.38, 0.68, "carbon", 1.25);
    paintOrganicStroke(0.66, 0.96, 0.98, 0.58, "espatula", 1.28);
    paintOrganicStroke(0.03, 0.28, 0.34, 0.04, "espatula", 1.18);
    paintOrganicStroke(0.68, 0.06, 0.97, 0.36, "carbon", 1.2);
    paintOrganicStroke(0.12, 0.88, 0.44, 0.78, "espatula", 0.95);
    // Rasgado central amplio para que la fotografia del trio respire con nitidez
    paintOrganicStroke(0.22, 0.52, 0.78, 0.48, "rasgar", 1.35);
  };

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

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setClearColor(0x090807, 1);
  renderer.outputColorSpace = SRGBColorSpace;

  const scene = new Scene();
  const camera = new PerspectiveCamera(36, MAP_W / MAP_H, 0.1, 30);
  camera.position.set(0, 0, 5.85);

  scene.add(new AmbientLight(0xf3f1eb, 0.78));
  const dirLight = new DirectionalLight(0xf3f1eb, 2.35);
  dirLight.position.set(2.5, 2.9, 4.3);
  scene.add(dirLight);

  const redRim = new PointLight(0xbb0603, 15, 13, 1.65);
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
    uTime: { value: 0 },
  };

  const rig = new Group();
  // Inclinacion inicial 3D visible para evidenciar el bastidor fisico y el relieve del oleo
  let targetRotY = -0.19;
  let targetRotX = 0.11;
  rig.rotation.set(targetRotX, targetRotY, 0);
  scene.add(rig);

  // Bastidor trasero 3D de madera carbonizada y bisel metalico bermellon
  const frameGeo = new BoxGeometry(SLAB_W + 0.18, SLAB_H + 0.18, 0.24);
  const frameMat = new MeshStandardMaterial({
    color: 0x1a1715,
    roughness: 0.72,
    metalness: 0.24,
  });
  const frameMesh = new Mesh(frameGeo, frameMat);
  frameMesh.position.z = -0.13;
  rig.add(frameMesh);

  const rimGeo = new BoxGeometry(SLAB_W + 0.22, SLAB_H + 0.22, 0.04);
  const rimMat = new MeshStandardMaterial({
    color: 0xbb0603,
    emissive: 0x3b0201,
    emissiveIntensity: 0.5,
    roughness: 0.42,
    metalness: 0.3,
  });
  const rimMesh = new Mesh(rimGeo, rimMat);
  rimMesh.position.z = -0.035;
  rig.add(rimMesh);

  // Superficie subdividida 3D donde el empaste extruye fisicamente los vertices
  const slabGeo = new PlaneGeometry(SLAB_W, SLAB_H, 160, 104);
  const slabMat = new ShaderMaterial({
    vertexShader: ATELIER_VERT,
    fragmentShader: ATELIER_FRAG,
    uniforms,
    side: DoubleSide,
  });
  const slabMesh = new Mesh(slabGeo, slabMat);
  rig.add(slabMesh);

  // Plano invisible exacto para proyectar el puntero sobre el lienzo inclinado en 3D
  const hitPlaneMesh = new Mesh(
    new PlaneGeometry(SLAB_W, SLAB_H),
    new MeshStandardMaterial({ visible: false, side: DoubleSide })
  );
  rig.add(hitPlaneMesh);

  // Trazos y esquirlas escultoricas 3D flotando en paralaje alrededor del bastidor
  const disposables = [frameGeo, frameMat, rimGeo, rimMat, slabGeo, slabMat, hitPlaneMesh.geometry, hitPlaneMesh.material];
  const sculptures = buildFloatingSculptureStrokes(disposables);
  rig.add(sculptures.group);

  let currentPhotoTex = null;
  const loadPhotoBackdrop = (src) => {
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

  // Arranca con el trio completo en escenario para dar protagonismo compartido
  loadPhotoBackdrop("./assets/v17/banda-shuffle-stage.webp");
  seedInitialArtwork();

  const raycaster = new Raycaster();
  const pointerNdc = new Vector2();
  let pointerDown = false;
  let orbiting = false;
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
    // Respaldo si el usuario toca ligeramente fuera del borde inclinado en 3D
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

  const resize = () => {
    const rect = host.getBoundingClientRect();
    const w = Math.max(280, Math.round(rect.width || MAP_W));
    const h = Math.max(240, Math.round(w * (MAP_H / MAP_W)));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.position.z = w < 540 ? 6.35 : 5.85;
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
    uniforms.uAudioLevel.value += (targetAudio - uniforms.uAudioLevel.value) * Math.min(1, dt * 10);

    burstImpulse = Math.max(0, burstImpulse - dt * 1.8);

    const dxRot = targetRotX - rig.rotation.x;
    const dyRot = targetRotY - rig.rotation.y;
    rig.rotation.x += dxRot * Math.min(1, dt * 9);
    rig.rotation.y += dyRot * Math.min(1, dt * 9);

    sculptures.items.forEach((mesh, idx) => {
      const ph = mesh.userData.phase + uniforms.uTime.value * 1.3;
      const pulse = uniforms.uAudioLevel.value * 0.22 + burstImpulse * 0.34;
      if (!reduced) {
        mesh.position.z = (mesh.userData.baseZ || 0.3) + Math.sin(ph) * 0.04 + pulse;
        mesh.rotation.z += (burstImpulse * 1.8 + uniforms.uAudioLevel.value * 0.4) * dt * (idx % 2 === 0 ? 1 : -1);
      }
    });
    sculptures.crimsonMat.emissiveIntensity = 0.4 + uniforms.uAudioLevel.value * 0.85 + burstImpulse * 0.7;
    redRim.intensity = 13 + uniforms.uAudioLevel.value * 18 + burstImpulse * 16;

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

    if (orbiting) {
      canvas.style.cursor = "grabbing";
      if (statusEl) statusEl.textContent = "Inclinando bastidor 3D — observa el volumen real de la pintura";
      markDirty();
      return;
    }

    const uv = projectToSlabUv(e.clientX, e.clientY);
    if (uv) {
      lastUv = uv;
      paintOrganicStroke(
        MathUtils.clamp(uv.x - 0.014, 0, 1),
        MathUtils.clamp(uv.y - 0.01, 0, 1),
        MathUtils.clamp(uv.x + 0.014, 0, 1),
        MathUtils.clamp(uv.y + 0.01, 0, 1),
        activeTool,
        1.12
      );
      if (statusEl) {
        const msg = {
          espatula: "Espátula roja en relieve 3D aplicada",
          carbon: "Empaste de carbón y tiza aplicado",
          rasgar: "Pintura rasgada sobre fotografía en vivo",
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
      uniforms.uLightXY.value.set(nx * 1.15, ny * 1.15);

      // En modo pintura la mesa responde con paralaje 3D sutil para revelar el brillo del relieve
      if (!orbiting && interactionMode === "pintar" && !reduced) {
        targetRotY = MathUtils.clamp(-0.1 + nx * 0.2, -0.34, 0.34);
        targetRotX = MathUtils.clamp(0.06 - ny * 0.15, -0.26, 0.26);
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

    const uv = projectToSlabUv(e.clientX, e.clientY);
    if (uv && lastUv) {
      paintOrganicStroke(lastUv.x, lastUv.y, uv.x, uv.y, activeTool, 1.0);
      lastUv = uv;
    } else if (uv) {
      lastUv = uv;
    }
  });

  const endPointer = () => {
    pointerDown = false;
    orbiting = false;
    lastUv = null;
    canvas.style.cursor = interactionMode === "orbitar" ? "grab" : "crosshair";
  };

  canvas.addEventListener("pointerup", endPointer);
  canvas.addEventListener("pointercancel", endPointer);

  // Botones de herramientas de pintura
  toolBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      activeTool = btn.dataset.brushTool || "espatula";
      interactionMode = "pintar";
      toolBtns.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      viewBtns.forEach((v) => v.setAttribute("aria-pressed", String(v.dataset.atelierView === "pintar")));
      canvas.style.cursor = "crosshair";
      if (statusEl) {
        const labels = {
          espatula: "Espátula roja húmeda en relieve 3D",
          carbon: "Pasta mate de carbón y tiza",
          rasgar: "Raspado físico hasta la toma en vivo",
        };
        statusEl.textContent = `Herramienta activa: ${labels[activeTool] || activeTool}`;
      }
    });
  });

  // Selector entre Pintar sobre el relieve 3D y Orbitar / Inclinar el bastidor 3D libremente
  viewBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      interactionMode = btn.dataset.atelierView || "pintar";
      viewBtns.forEach((v) => v.setAttribute("aria-pressed", String(v === btn)));
      canvas.style.cursor = interactionMode === "orbitar" ? "grab" : "crosshair";
      if (interactionMode === "orbitar") {
        targetRotY = -0.38;
        targetRotX = 0.22;
        if (statusEl) {
          statusEl.textContent = "Modo 3D activo — arrastra con un dedo o ratón para girar el relieve";
        }
      } else {
        targetRotY = -0.12;
        targetRotX = 0.08;
        if (statusEl) {
          statusEl.textContent = "Modo pintura en relieve 3D activo — traza directamente sobre el bastidor";
        }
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
    const u0 = 0.14 + Math.random() * 0.28;
    const v0 = 0.15 + Math.random() * 0.7;
    const u1 = 0.58 + Math.random() * 0.3;
    const v1 = 0.15 + Math.random() * 0.7;
    const chosen = Math.random() > 0.35 ? "espatula" : "carbon";
    paintOrganicStroke(u0, v0, u1, v1, chosen, 1.25);
    burstImpulse = 1.0;
    targetRotY = (Math.random() - 0.5) * 0.54;
    targetRotX = (Math.random() - 0.5) * 0.34;
    if (statusEl) statusEl.textContent = "Impacto 3D de espátula y relieve aplicado";
    markDirty();
  };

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

    // Mueve en tiempo real la luz rasante sobre el relieve de acrilico y el foco 3D del taller
    uniforms.uLightXY.value.set(nx * 1.35, ny * 1.35);
    dirLight.position.set(2.5 + nx * 2.1, 2.9 + ny * 1.8, 4.3);

    // Permite inclinar fisicamente el bastidor 3D con la mano incluso mientras el dedo pinta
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
    // iOS 13+ Safari y Chromium movil: solicitar permiso dentro del gesto del usuario,
    // pero mantener la sonda de 950ms activa por si un WebView Android entrega eventos directamente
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
    dirLight.position.set(2.5, 2.9, 4.3);
    if (statusEl) {
      statusEl.textContent = gyroEnabled
        ? "Bastidor y ángulo del sensor móvil recalibrados"
        : "Bastidor 3D centrado";
    }
    markDirty();
  });

  clearBtn?.addEventListener("click", () => {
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
    isGyroEnabled() {
      return gyroEnabled;
    },
    setAudio(isPlaying, level = 0) {
      audioPlaying = Boolean(isPlaying);
      audioLevel = isPlaying ? MathUtils.clamp(level, 0.12, 1) : 0;
      if (isPlaying) markDirty();
    },
    setBackdrop(url) {
      if (url) loadPhotoBackdrop(url);
    },
  };
}
