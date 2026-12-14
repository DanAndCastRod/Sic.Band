// Motor integral de El Laboratorio de [SIC] — Instalacion Conectada en 4 Estaciones (V08).
// Conecta con sic-session.js para continuidad sonora y transferencia de obras:
//   01 (SILENCE) · Campo Neural de Colision con sintesis de Sentencias en Conflicto
//   02 (SIGNAL)  · Receptor Analogico de Tambor Vernier + Lissajous X-Y + 107.7 MHz Ambiguous
//   03 (SILENCE) · Oraculo con censura [CLASIFICADO] interactiva + Prensa de Collage V08 arrastrable (1200x1600 PNG)
//   04 (SIGNAL)  · Camara de Revelado con Dithering Atkinson, Serigrafia y trazado directo transferible a Prensa

import { TRACK_ENVELOPES } from "./audio-envelopes.js";
import { createThreeBandAnalyzer } from "./audio-reactive.js";
import {
  formatSicTime,
  initSicEcosystem,
  peekLabTransfer,
  saveLabTransfer,
} from "./sic-session.js";

const qs = (sel, scope = document) => scope.querySelector(sel);
const qsa = (sel, scope = document) => Array.from(scope.querySelectorAll(sel));
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

const session = initSicEcosystem({ page: "laboratorio" });

function emitLabPulse(power = 0.85, label = "") {
  window.dispatchEvent(new CustomEvent("sic:lab-pulse", { detail: { power, label } }));
}

function normalizeText(str) {
  return String(str || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[¿?¡!.,;:()[\]"']/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/* ==========================================================================
   BUS COMPARTIDO DE EVIDENCIA ENTRE LAS 4 ESTACIONES
   ========================================================================== */
const evidenceBus = {
  sentence: "UNA IDEA NO PESA HASTA QUE TOCA ALGO.",
  specimenLabel: "TRÍO EN SHUFFLE",
  setPosterSentence: null,
  setPosterCustomImage: null,
  askOracle: null,
};

function syncEvidenceRibbon() {
  const sentEl = qs("#lab-evidence-sentence");
  const specEl = qs("#lab-evidence-specimen");
  if (sentEl) sentEl.textContent = `SENTENCIA: "${evidenceBus.sentence}"`;
  if (specEl) specEl.textContent = `ESPÉCIMEN VISUAL: ${evidenceBus.specimenLabel}`;
}

function pushSentenceToPress(sentence, scrollToPress = true) {
  const clean = String(sentence || "").trim().toUpperCase();
  if (!clean) return;
  evidenceBus.sentence = clean;
  syncEvidenceRibbon();
  saveLabTransfer({ headline: clean });
  evidenceBus.setPosterSentence?.(clean);
  session.enableSfxNow();
  session.sfx.playShutterCut();
  if (scrollToPress) {
    qs("#prensa")?.scrollIntoView({ behavior: "smooth" });
  }
}

function pushImageToPress(dataUrl, label = "REVELADO CUARTO OSCURO", scrollToPress = true) {
  if (!dataUrl) return;
  evidenceBus.specimenLabel = label.toUpperCase();
  syncEvidenceRibbon();
  saveLabTransfer({ collageImage: dataUrl, source: label });
  evidenceBus.setPosterCustomImage?.(dataUrl, label);
  session.enableSfxNow();
  session.sfx.playShutterCut();
  if (scrollToPress) {
    qs("#prensa")?.scrollIntoView({ behavior: "smooth" });
  }
}

/* ==========================================================================
   SINCRONIZACION DE CAPITULOS (SILENCE / SIGNAL / TRACE + TONO DE CABECERA)
   ========================================================================== */
function initStationObserver() {
  const stations = qsa("[data-lab-tone]");
  const navLinks = qsa("[data-nav-target]");
  if (!stations.length) return;

  const io = new IntersectionObserver(
    (entries) => {
      const top = entries
        .filter((e) => e.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (!top) return;
      const tone = top.target.getAttribute("data-lab-tone") || "paper";
      const kvs = top.target.getAttribute("data-lab-kvs") || "silence";
      const id = top.target.getAttribute("data-lab-id") || "materia";

      session.setKvsState(kvs, tone);
      document.body.dataset.labSection = id;
      navLinks.forEach((a) => a.classList.toggle("is-active", a.dataset.navTarget === id));
      window.dispatchEvent(new CustomEvent("sic:lab-section", { detail: { id } }));
    },
    { threshold: [0.18, 0.42, 0.65], rootMargin: "-14% 0px -36% 0px" }
  );

  stations.forEach((s) => io.observe(s));
  session.setKvsState("silence", "paper");
}

/* ==========================================================================
   ESTACION 01 (SILENCE): CAMPO NEURAL DE COLISION Y SINTESIS SEMANTICA
   ========================================================================== */
const SYNTHESIS_PAIRS = {
  "AMBIGUOUS|SILENCIO": "LO AMBIGUO NO ES DUDA: ES DOS VERDADES HABITANDO EL MISMO SILENCIO.",
  "HERIDA|SILENCIO": "LO QUE CALLA EN EL ENSAYO ABRE LA HERIDA SOBRE LA TARIMA.",
  "PEREIRA|TARIMA": "DESDE EL CONCRETO HÚMEDO DE PEREIRA LA DISTORSIÓN RECLAMA SU ESPACIO.",
  "RASTRO|SEÑAL": "TODA SEÑAL QUE GOLPEA DEJA UN RASTRO QUE EL ARCHIVO NO PUEDE BORRAR.",
  "AL REVÉS|VERDAD": "A VECES HAY QUE MIRAR EL MUNDO AL REVÉS PARA QUE LA VERDAD PESE.",
  "MATERIA|SILENCIO": "UNA IDEA NO PESA HASTA QUE ROMPE EL SILENCIO DE LA MATERIA.",
  "CARNE|SEÑAL": "EL AMPLIFICADOR NO DECORA: CONVIERTE LA CONTRADICCIÓN EN PULSO FÍSICO.",
  "RUPTURA|SOL": "DESDE QUE EL SOL BRILLA NO HAY SOMBRA DONDE ESCONDER LA RUPTURA.",
};

const SYNTHESIS_TEMPLATES = [
  (a, b) => `ENTRE ${a} Y ${b} NO HAY PUNTO MEDIO: SOLO TENSIÓN EN DIRECTO.`,
  (a, b) => `${a} CONTRA ${b}: ASÍ SE ESCRIBE UNA SENTENCIA SIN FILTRO.`,
  (a, b) => `CUANDO ${a} GOLPEA ${b}, EL SILENCIO SE VUELVE EVIDENCIA.`,
  (a, b) => `NI ${a} CEDE NI ${b} EXPLICA: EL CONFLICTO PERMANECE ABIERTO.`,
  (a, b) => `${a} ES LA LATENCIA; ${b} ES EL CORTE QUE ENCIENDE LA SEÑAL.`,
];

let synthTemplateIdx = 0;

function synthesizeConflictSentence(wordA, wordB) {
  const sorted = [wordA, wordB].map((w) => w.toUpperCase()).sort();
  const key = `${sorted[0]}|${sorted[1]}`;
  if (SYNTHESIS_PAIRS[key]) return SYNTHESIS_PAIRS[key];
  const fn = SYNTHESIS_TEMPLATES[synthTemplateIdx % SYNTHESIS_TEMPLATES.length];
  synthTemplateIdx += 1;
  return fn(wordA.toUpperCase(), wordB.toUpperCase());
}

function initCollider() {
  const canvas = qs("#collider-canvas");
  const pairTag = qs("#collider-pair-tag");
  const synthTextEl = qs("#collider-synthesis-text");
  const toPressBtn = qs("#collider-to-press");
  const toOracleBtn = qs("#collider-to-oracle");
  const modeBtns = qsa("[data-physics-mode]");
  const injectForm = qs("#collider-inject-form");
  const wordInput = qs("#collider-word-input");
  const collideNowBtn = qs("#collider-collide-now");
  const resetBtn = qs("#collider-reset");
  if (!canvas) return;

  const ctx = canvas.getContext("2d");
  const W = canvas.width;
  const H = canvas.height;

  const CONCEPTS = [
    { text: "SILENCIO", role: "paper" },
    { text: "SEÑAL", role: "crimson" },
    { text: "RASTRO", role: "ink" },
    { text: "MATERIA", role: "ink" },
    { text: "AMBIGUOUS", role: "crimson" },
    { text: "PEREIRA", role: "paper" },
    { text: "TARIMA", role: "ink" },
    { text: "HERIDA", role: "crimson" },
    { text: "AL REVÉS", role: "paper" },
    { text: "VERDAD", role: "ink" },
    { text: "SOL", role: "paper" },
    { text: "RUPTURA", role: "crimson" },
  ];

  // Texturas reales de salpicadura y espatula sutiles en los margenes del plano espacial
  const marginBleedImg = new Image();
  marginBleedImg.src = "./assets/v17/gesture-scrape-horiz.webp";

  const FOV = 700;
  const BOUNDS_X = 420;
  const BOUNDS_Y = 162;
  const BOUNDS_Z = 255;

  let physicsMode = "zero"; // "zero" (Constelacion 3D) | "gravity" (Orbita Axial) | "vortex" (Vortice Sismico)
  let bodies = [];
  let splatters3D = [];
  let shockRings3D = [];

  // Camara 3D interactiva con inercia rotacional suave
  let camYaw = -0.34;
  let camPitch = 0.22;
  let camVelYaw = 0;
  let camVelPitch = 0;

  let dragged = null;
  let orbitingSpace = false;
  let downPt = { x: 0, y: 0 };
  let lastPtrX = 0;
  let lastPtrY = 0;
  let pointerTravel = 0;
  let hoveredNode = null;
  let lastFusionAt = 0;
  let currentPair = ["SILENCIO", "MATERIA"];
  let currentSentence = "UNA IDEA NO PESA HASTA QUE ROMPE EL SILENCIO DE LA MATERIA.";
  let inView = true;
  let nodeSerial = 1;

  const formatCoord = (val) => {
    const n = Math.round(val);
    const abs = String(Math.abs(n)).padStart(3, "0");
    return `${n >= 0 ? "+" : "-"}${abs}`;
  };

  const makeNode = (text, role = "ink", x = null, y = null, z = null) => {
    const clean = text.toUpperCase().slice(0, 20);
    const id = nodeSerial;
    nodeSerial += 1;
    // Silueta organica de gota/pigmento determinista por nodo (cero cuadros)
    const lobes = [];
    for (let k = 0; k < 10; k += 1) {
      const ang = (k / 10) * Math.PI * 2;
      const rFactor = 0.78 + 0.34 * Math.sin(k * 2.7 + id * 1.9) + 0.16 * Math.cos(k * 4.1 - id);
      lobes.push({ ang, rFactor });
    }
    const satellites = [];
    for (let s = 0; s < 4; s += 1) {
      satellites.push({
        ang: id * 1.3 + s * 1.62,
        dist: 13 + ((id * 7 + s * 11) % 11),
        r: 1.3 + ((id + s) % 3) * 0.75,
      });
    }
    return {
      id,
      text: clean,
      role,
      r: 9.5 + (clean.length % 4) * 1.1,
      x: x ?? (Math.random() - 0.5) * BOUNDS_X * 1.75,
      y: y ?? (Math.random() - 0.5) * BOUNDS_Y * 1.7,
      z: z ?? (Math.random() - 0.5) * BOUNDS_Z * 1.75,
      vx: (Math.random() - 0.5) * 2.1,
      vy: (Math.random() - 0.5) * 1.5,
      vz: (Math.random() - 0.5) * 2.1,
      hot: 0,
      crossAngle: -0.18 + ((id * 17) % 10) * 0.036,
      lobes,
      satellites,
      // Cache de proyeccion del frame actual para hit-testing preciso
      sx: W * 0.5,
      sy: H * 0.5,
      zCam: 0,
      scale: 1,
      labelBox: null,
    };
  };

  const seedNodes = () => {
    const total = CONCEPTS.length;
    bodies = CONCEPTS.map((item, idx) => {
      // Distribucion esferica/helicoidal Fibonacci en (x, y, z) para volumen real sin filas cuadradas
      const phi = Math.acos(1 - (2 * (idx + 0.5)) / total);
      const theta = Math.PI * (1 + Math.sqrt(5)) * idx;
      const radX = 335 + (idx % 3) * 32;
      const radY = 132 + ((idx + 1) % 3) * 16;
      const radZ = 215 + ((idx + 2) % 3) * 22;
      return makeNode(
        item.text,
        item.role,
        Math.cos(theta) * Math.sin(phi) * radX,
        Math.cos(phi) * radY,
        Math.sin(theta) * Math.sin(phi) * radZ
      );
    });
    camYaw = -0.34;
    camPitch = 0.22;
    camVelYaw = 0;
    camVelPitch = 0;
  };

  const projectPoint3D = (px, py, pz, yaw, pitch) => {
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);

    const x1 = px * cy - pz * sy;
    const z1 = px * sy + pz * cy;
    const y2 = py * cp - z1 * sp;
    const z2 = py * sp + z1 * cp;

    const scale = FOV / Math.max(185, FOV + z2);
    return {
      sx: W * 0.5 + x1 * scale,
      sy: H * 0.52 + y2 * scale,
      xCam: x1,
      yCam: y2,
      zCam: z2,
      scale,
    };
  };

  const cameraBasis = (yaw, pitch) => {
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    return {
      right: [cy, 0, -sy],
      up: [-sy * sp, cp, -cy * sp],
    };
  };

  const spawnChaoticSplatter3D = (mx, my, mz, intensity = 1) => {
    shockRings3D.push({ x: mx, y: my, z: mz, r: 10, alpha: 0.95 });
    const count = Math.round(20 * intensity);
    for (let i = 0; i < count; i += 1) {
      const th = Math.random() * Math.PI * 2;
      const ph = (Math.random() - 0.5) * Math.PI;
      const spd = (2.4 + Math.random() * 8.5) * intensity;
      splatters3D.push({
        x: mx + (Math.random() - 0.5) * 12,
        y: my + (Math.random() - 0.5) * 12,
        z: mz + (Math.random() - 0.5) * 12,
        vx: Math.cos(th) * Math.cos(ph) * spd,
        vy: Math.sin(ph) * spd * 0.85,
        vz: Math.sin(th) * Math.cos(ph) * spd,
        size: 1.8 + Math.random() * 5.6,
        streak: Math.random() > 0.38,
        angle: th,
        crimson: Math.random() > 0.24,
        life: 1.0,
        decay: 0.014 + Math.random() * 0.018,
      });
    }
    if (splatters3D.length > 160) {
      splatters3D.splice(0, splatters3D.length - 160);
    }
  };

  const registerFusion = (a, b, mx, my, mz) => {
    const now = performance.now();
    if (now - lastFusionAt < 320 || a.text === b.text) return;
    lastFusionAt = now;

    currentPair = [a.text, b.text];
    currentSentence = synthesizeConflictSentence(a.text, b.text);
    a.hot = 1;
    b.hot = 1;
    spawnChaoticSplatter3D(mx, my, mz, 1.15);

    if (pairTag) pairTag.textContent = `ÚLTIMA FUSIÓN EN (X,Y,Z): ${a.text} × ${b.text}`;
    if (synthTextEl) synthTextEl.textContent = `"${currentSentence}"`;
    evidenceBus.sentence = currentSentence;
    syncEvidenceRibbon();

    session.sfx.playImpact(0.78);
    emitLabPulse(0.95, `Fusión 3D: ${a.text} × ${b.text}`);
  };

  const canvasCoords = (e) => {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / Math.max(1, r.width)) * W,
      y: ((e.clientY - r.top) / Math.max(1, r.height)) * H,
    };
  };

  const findHitNode = (pt) => {
    // Evaluar desde los nodos mas cercanos a camara (menor zCam) hacia el fondo
    const frontFirst = [...bodies].sort((a, b) => a.zCam - b.zCam);
    for (const b of frontFirst) {
      const coreHitR = Math.max(20, b.r * b.scale * 2.1);
      if (Math.hypot(pt.x - b.sx, pt.y - b.sy) <= coreHitR) {
        return b;
      }
      if (
        b.labelBox &&
        pt.x >= b.labelBox.x &&
        pt.x <= b.labelBox.x + b.labelBox.w &&
        pt.y >= b.labelBox.y &&
        pt.y <= b.labelBox.y + b.labelBox.h
      ) {
        return b;
      }
    }
    return null;
  };

  canvas.addEventListener("pointerdown", (e) => {
    session.enableSfxNow();
    const pt = canvasCoords(e);
    downPt = { x: pt.x, y: pt.y };
    lastPtrX = pt.x;
    lastPtrY = pt.y;
    pointerTravel = 0;

    const hit = findHitNode(pt);
    if (hit) {
      dragged = hit;
      orbitingSpace = false;
      hit.hot = 1;
      canvas.setPointerCapture?.(e.pointerId);
      session.sfx.playBrushLoad(0.6);
    } else {
      dragged = null;
      orbitingSpace = true;
      canvas.setPointerCapture?.(e.pointerId);
    }
  });

  canvas.addEventListener("pointermove", (e) => {
    const pt = canvasCoords(e);
    const dx = pt.x - lastPtrX;
    const dy = pt.y - lastPtrY;
    pointerTravel += Math.hypot(dx, dy);

    if (dragged) {
      const effYaw = camYaw;
      const effPitch = camPitch;
      const { right, up } = cameraBasis(effYaw, effPitch);
      const invScale = 1 / Math.max(0.45, dragged.scale);
      const wx = (dx * right[0] + dy * up[0]) * invScale;
      const wy = (dx * right[1] + dy * up[1]) * invScale;
      const wz = (dx * right[2] + dy * up[2]) * invScale;

      dragged.x = clamp(dragged.x + wx, -BOUNDS_X, BOUNDS_X);
      dragged.y = clamp(dragged.y + wy, -BOUNDS_Y, BOUNDS_Y);
      dragged.z = clamp(dragged.z + wz, -BOUNDS_Z, BOUNDS_Z);

      // Asistencia magnetica de profundidad Z cuando se apunta visualmente hacia otro nodo
      for (const other of bodies) {
        if (other === dragged) continue;
        const screenDist = Math.hypot(other.sx - pt.x, other.sy - pt.y);
        if (screenDist < 92) {
          dragged.z += (other.z - dragged.z) * 0.22;
        }
      }

      dragged.vx = clamp(wx * 0.78, -18, 18);
      dragged.vy = clamp(wy * 0.78, -18, 18);
      dragged.vz = clamp(wz * 0.78, -18, 18);
      dragged.hot = 1;
    } else if (orbitingSpace) {
      camYaw += dx * 0.0055;
      camPitch = clamp(camPitch + dy * 0.0042, -0.78, 0.78);
      camVelYaw = dx * 0.0024;
      camVelPitch = dy * 0.0018;
    } else {
      hoveredNode = findHitNode(pt);
    }

    lastPtrX = pt.x;
    lastPtrY = pt.y;
  });

  const releaseDrag = (e) => {
    if (orbitingSpace && pointerTravel < 7) {
      // Toque rapido en el espacio: pulso expansivo 3D desde el plano focal
      const { right, up } = cameraBasis(camYaw, camPitch);
      const nx = (downPt.x - W * 0.5) * 0.9;
      const ny = (downPt.y - H * 0.52) * 0.9;
      const wx = nx * right[0] + ny * up[0];
      const wy = nx * right[1] + ny * up[1];
      const wz = nx * right[2] + ny * up[2];
      spawnChaoticSplatter3D(wx, wy, wz, 0.72);
      bodies.forEach((b) => {
        const rx = b.x - wx;
        const ry = b.y - wy;
        const rz = b.z - wz;
        const d = Math.max(36, Math.hypot(rx, ry, rz));
        const f = clamp(1 - d / 460, 0.14, 1) * 9.5;
        b.vx += (rx / d) * f;
        b.vy += (ry / d) * f;
        b.vz += (rz / d) * f;
      });
      session.sfx.playImpact(0.65);
    }
    dragged = null;
    orbitingSpace = false;
    try {
      if (e?.pointerId !== undefined) canvas.releasePointerCapture?.(e.pointerId);
    } catch {
      // Ignorar si ya fue liberado
    }
  };
  canvas.addEventListener("pointerup", releaseDrag);
  canvas.addEventListener("pointercancel", releaseDrag);

  modeBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      physicsMode = btn.dataset.physicsMode || "zero";
      modeBtns.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      session.enableSfxNow();
      session.sfx.playAnalogDetent(0.5);
    });
  });

  injectForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    const raw = (wordInput?.value || "").trim();
    if (!raw) return;
    if (bodies.length >= 20) bodies.shift();
    const node = makeNode(raw, "crimson", 0, -40, -140);
    node.vx = (Math.random() - 0.5) * 11;
    node.vy = (Math.random() - 0.5) * 7;
    node.vz = 5 + Math.random() * 5;
    node.hot = 1;
    bodies.push(node);
    spawnChaoticSplatter3D(node.x, node.y, node.z, 0.85);
    if (wordInput) wordInput.value = "";
    session.enableSfxNow();
    session.sfx.playImpact(0.8);
  });

  collideNowBtn?.addEventListener("click", () => {
    session.enableSfxNow();
    if (bodies.length >= 2) {
      const iA = Math.floor(Math.random() * bodies.length);
      const iB = (iA + 1 + Math.floor(Math.random() * (bodies.length - 1))) % bodies.length;
      const a = bodies[iA];
      const b = bodies[iB];
      const mx = (Math.random() - 0.5) * 150;
      const my = (Math.random() - 0.5) * 70;
      const mz = -40 + (Math.random() - 0.5) * 90;
      a.x = mx - 26;
      a.y = my - 6;
      a.z = mz - 14;
      b.x = mx + 26;
      b.y = my + 6;
      b.z = mz + 14;
      a.vx = -5.2;
      a.vz = -3.1;
      b.vx = 5.2;
      b.vz = 3.1;
      lastFusionAt = 0;
      registerFusion(a, b, mx, my, mz);
    }
  });

  resetBtn?.addEventListener("click", () => {
    seedNodes();
    splatters3D = [];
    shockRings3D = [];
    session.sfx.playShutterCut();
  });

  toPressBtn?.addEventListener("click", () => {
    pushSentenceToPress(currentSentence, true);
  });

  toOracleBtn?.addEventListener("click", () => {
    evidenceBus.askOracle?.(`${currentPair[0]} y ${currentPair[1]}`);
    qs("#prensa")?.scrollIntoView({ behavior: "smooth" });
  });

  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(
      (entries) => {
        inView = Boolean(entries[0]?.isIntersecting);
      },
      { threshold: 0.04 }
    );
    io.observe(canvas);
  }

  const draw3DRing = (radiusX, radiusZ, plane, yaw, pitch, strokeStyle) => {
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = 1;
    ctx.beginPath();
    const steps = 64;
    for (let s = 0; s <= steps; s += 1) {
      const a = (s / steps) * Math.PI * 2;
      let px = 0;
      let py = 0;
      let pz = 0;
      if (plane === "xz") {
        px = Math.cos(a) * radiusX;
        pz = Math.sin(a) * radiusZ;
      } else if (plane === "yz") {
        py = Math.cos(a) * radiusX;
        pz = Math.sin(a) * radiusZ;
      } else {
        px = Math.cos(a) * radiusX;
        py = Math.sin(a) * radiusZ;
      }
      const p = projectPoint3D(px, py, pz, yaw, pitch);
      if (s === 0) ctx.moveTo(p.sx, p.sy);
      else ctx.lineTo(p.sx, p.sy);
    }
    ctx.stroke();
  };

  const drawKvsCrosshair = (cx, cy, size, angle, color, alpha = 0.45) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-size * 1.35, 0);
    ctx.lineTo(size * 1.15, 0);
    ctx.moveTo(0, -size * 0.95);
    ctx.lineTo(0, size * 1.25);
    ctx.stroke();
    ctx.restore();
  };

  function step() {
    if (inView && !document.hidden) {
      const tNow = performance.now() * 0.001;

      if (!orbitingSpace) {
        camYaw += camVelYaw + Math.sin(tNow * 0.31) * 0.00055;
        camPitch = clamp(camPitch + camVelPitch + Math.cos(tNow * 0.27) * 0.00025, -0.78, 0.78);
        camVelYaw *= 0.93;
        camVelPitch *= 0.93;
      }

      // 1. Papel mineral tecnico frio abierto (sin cuadricula cuadrada)
      ctx.fillStyle = "#F1F3F6";
      ctx.fillRect(0, 0, W, H);

      if (marginBleedImg.complete && marginBleedImg.naturalWidth > 0) {
        ctx.save();
        ctx.globalAlpha = 0.14;
        ctx.drawImage(marginBleedImg, W - 265, -18, 280, 136);
        ctx.restore();
      }

      // 2. Planos meridianos 3D y ejes arquitectonicos (X, Y, Z) proyectados en perspectiva
      draw3DRing(350, 235, "xz", camYaw, camPitch, "rgba(9, 9, 9, 0.09)");
      draw3DRing(155, 225, "yz", camYaw, camPitch, "rgba(210, 31, 43, 0.11)");

      const axisPairs = [
        [[-390, 0, 0], [390, 0, 0], "rgba(210, 31, 43, 0.16)", "+X"],
        [[0, -165, 0], [0, 165, 0], "rgba(9, 9, 9, 0.12)", "+Y"],
        [[0, 0, -250], [0, 0, 250], "rgba(9, 9, 9, 0.12)", "+Z"],
      ];
      ctx.font = '500 9px "IBM Plex Mono", monospace';
      axisPairs.forEach(([p0, p1, col, tag]) => {
        const a0 = projectPoint3D(p0[0], p0[1], p0[2], camYaw, camPitch);
        const a1 = projectPoint3D(p1[0], p1[1], p1[2], camYaw, camPitch);
        ctx.strokeStyle = col;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(a0.sx, a0.sy);
        ctx.lineTo(a1.sx, a1.sy);
        ctx.stroke();
        ctx.fillStyle = "rgba(9, 9, 9, 0.34)";
        ctx.textAlign = "center";
        ctx.fillText(tag, a1.sx, a1.sy - 5);
      });

      // Cruces arquitectonicas asimetricas (+) estilo KVS V11_2
      drawKvsCrosshair(42, 56, 12, -0.14, "#090909", 0.32);
      drawKvsCrosshair(W - 46, H - 48, 13, 0.16, "#D21F2B", 0.42);

      // Cabecera espacial minimalista
      ctx.fillStyle = "rgba(9, 9, 9, 0.48)";
      ctx.font = '500 10px "IBM Plex Mono", monospace';
      ctx.textAlign = "left";
      ctx.fillText("ESPACIO (X, Y, Z) // ARRASTRA EL VACÍO PARA ORBITAR · LANZA UN NODO CONTRA OTRO", 18, 22);
      ctx.textAlign = "right";
      ctx.fillText(
        `NODOS: ${bodies.length} · YAW ${(camYaw * 57.3).toFixed(0)}° / PITCH ${(camPitch * 57.3).toFixed(0)}°`,
        W - 18,
        22
      );

      // Gizmo vivo de ejes 3D (X, Y, Z) abajo a la izquierda
      const gx = 46;
      const gy = H - 38;
      const gizmoAxes = [
        { vec: [24, 0, 0], col: "#D21F2B", lbl: "X" },
        { vec: [0, -24, 0], col: "#090909", lbl: "Y" },
        { vec: [0, 0, 24], col: "#6E685F", lbl: "Z" },
      ];
      const gOrigin = projectPoint3D(0, 0, 0, camYaw, camPitch);
      gizmoAxes.forEach((ax) => {
        const gp = projectPoint3D(ax.vec[0] * 6, ax.vec[1] * 6, ax.vec[2] * 6, camYaw, camPitch);
        const vx = clamp((gp.sx - gOrigin.sx) * 0.18, -26, 26);
        const vy = clamp((gp.sy - gOrigin.sy) * 0.18, -26, 26);
        ctx.strokeStyle = ax.col;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.lineTo(gx + vx, gy + vy);
        ctx.stroke();
        ctx.fillStyle = ax.col;
        ctx.font = '700 9px "IBM Plex Mono", monospace';
        ctx.textAlign = "center";
        ctx.fillText(ax.lbl, gx + vx * 1.32, gy + vy * 1.32 + 3);
      });

      // 3. Integracion fisica en 3 ejes (x, y, z)
      for (let i = 0; i < bodies.length; i += 1) {
        const b = bodies[i];
        if (b !== dragged) {
          if (physicsMode === "zero") {
            b.vx += Math.sin(tNow * 1.05 + i * 1.3) * 0.026;
            b.vy += Math.cos(tNow * 1.22 + i * 1.7) * 0.021;
            b.vz += Math.sin(tNow * 0.94 + i * 2.1) * 0.026;
            b.vx *= 0.991;
            b.vy *= 0.991;
            b.vz *= 0.991;
          } else if (physicsMode === "gravity") {
            // Orbita axial Kepleriana en (x, z) con oscilacion armonica vertical en y
            const rXZ = Math.max(45, Math.hypot(b.x, b.z));
            b.vx += (-b.z / rXZ) * 0.18 - (b.x / rXZ) * 0.04;
            b.vz += (b.x / rXZ) * 0.18 - (b.z / rXZ) * 0.04;
            b.vy += (-b.y * 0.0022) + Math.cos(tNow * 1.6 + i) * 0.025;
            b.vx *= 0.978;
            b.vy *= 0.985;
            b.vz *= 0.978;
          } else {
            // Vortice sismico 3D hacia el nucleo (0, 0, 0)
            const d3 = Math.max(38, Math.hypot(b.x, b.y, b.z));
            b.vx += (-b.x / d3) * 0.34 - (b.z / d3) * 0.24;
            b.vy += (-b.y / d3) * 0.28;
            b.vz += (-b.z / d3) * 0.34 + (b.x / d3) * 0.24;
            b.vx *= 0.972;
            b.vy *= 0.972;
            b.vz *= 0.972;
          }

          b.x += b.vx;
          b.y += b.vy;
          b.z += b.vz;

          if (b.x < -BOUNDS_X) {
            b.x = -BOUNDS_X;
            b.vx = Math.abs(b.vx) * 0.84;
          } else if (b.x > BOUNDS_X) {
            b.x = BOUNDS_X;
            b.vx = -Math.abs(b.vx) * 0.84;
          }
          if (b.y < -BOUNDS_Y) {
            b.y = -BOUNDS_Y;
            b.vy = Math.abs(b.vy) * 0.84;
          } else if (b.y > BOUNDS_Y) {
            b.y = BOUNDS_Y;
            b.vy = -Math.abs(b.vy) * 0.84;
          }
          if (b.z < -BOUNDS_Z) {
            b.z = -BOUNDS_Z;
            b.vz = Math.abs(b.vz) * 0.84;
          } else if (b.z > BOUNDS_Z) {
            b.z = BOUNDS_Z;
            b.vz = -Math.abs(b.vz) * 0.84;
          }
        }

        b.hot = Math.max(0, b.hot - 0.016);
        const proj = projectPoint3D(b.x, b.y, b.z, camYaw, camPitch);
        b.sx = proj.sx;
        b.sy = proj.sy;
        b.zCam = proj.zCam;
        b.scale = proj.scale;
      }

      // 4. Colisiones 3D reales en (x, y, z) + filamentos curvos de tension espacial
      for (let i = 0; i < bodies.length; i += 1) {
        for (let j = i + 1; j < bodies.length; j += 1) {
          const a = bodies[i];
          const b = bodies[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dz = b.z - a.z;
          const dist3D = Math.hypot(dx, dy, dz);

          if (dist3D < 285) {
            const avgZ = (a.zCam + b.zCam) * 0.5;
            const depthFade = clamp((310 - avgZ) / 560, 0.22, 1);
            const prox = 1 - dist3D / 285;
            const hot = a.hot > 0.2 || b.hot > 0.2;
            const alpha = prox * 0.52 * depthFade;
            ctx.strokeStyle = hot
              ? `rgba(210, 31, 43, ${Math.min(0.88, alpha * 1.9)})`
              : `rgba(9, 9, 9, ${alpha})`;
            ctx.lineWidth = hot ? 1.5 : 0.95;
            const mid = projectPoint3D(
              (a.x + b.x) * 0.5,
              (a.y + b.y) * 0.5 - 18,
              (a.z + b.z) * 0.5,
              camYaw,
              camPitch
            );
            ctx.beginPath();
            ctx.moveTo(a.sx, a.sy);
            ctx.quadraticCurveTo(mid.sx, mid.sy, b.sx, b.sy);
            ctx.stroke();
          }

          const minDist = 56;
          if (dist3D < minDist && dist3D > 0.001) {
            const nx = dx / dist3D;
            const ny = dy / dist3D;
            const nz = dz / dist3D;
            const overlap = minDist - dist3D;
            if (a !== dragged) {
              a.x -= nx * overlap * 0.5;
              a.y -= ny * overlap * 0.5;
              a.z -= nz * overlap * 0.5;
            }
            if (b !== dragged) {
              b.x += nx * overlap * 0.5;
              b.y += ny * overlap * 0.5;
              b.z += nz * overlap * 0.5;
            }
            const relVx = b.vx - a.vx;
            const relVy = b.vy - a.vy;
            const relVz = b.vz - a.vz;
            const relSpeed = Math.hypot(relVx, relVy, relVz);
            const sepVel = relVx * nx + relVy * ny + relVz * nz;
            if (sepVel < 0) {
              const imp = -sepVel * 0.88;
              if (a !== dragged) {
                a.vx -= nx * imp;
                a.vy -= ny * imp;
                a.vz -= nz * imp;
              }
              if (b !== dragged) {
                b.vx += nx * imp;
                b.vy += ny * imp;
                b.vz += nz * imp;
              }
            }
            if (relSpeed > 2.2 || a === dragged || b === dragged) {
              registerFusion(a, b, (a.x + b.x) * 0.5, (a.y + b.y) * 0.5, (a.z + b.z) * 0.5);
            }
          }
        }
      }

      // 5. Ondas y salpicaduras caoticas de pintura ancladas en (x, y, z)
      for (let i = shockRings3D.length - 1; i >= 0; i -= 1) {
        const sr = shockRings3D[i];
        sr.r += 7.5;
        sr.alpha *= 0.89;
        const p = projectPoint3D(sr.x, sr.y, sr.z, camYaw, camPitch);
        ctx.strokeStyle = `rgba(210, 31, 43, ${sr.alpha})`;
        ctx.lineWidth = 1.6 * p.scale;
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, sr.r * p.scale, 0, Math.PI * 2);
        ctx.stroke();
        if (sr.alpha < 0.04) shockRings3D.splice(i, 1);
      }

      for (let i = splatters3D.length - 1; i >= 0; i -= 1) {
        const sp = splatters3D[i];
        sp.x += sp.vx;
        sp.y += sp.vy;
        sp.z += sp.vz;
        sp.vx *= 0.91;
        sp.vy *= 0.91;
        sp.vz *= 0.91;
        sp.life -= sp.decay;
        if (sp.life <= 0.02) {
          splatters3D.splice(i, 1);
          continue;
        }
        const p = projectPoint3D(sp.x, sp.y, sp.z, camYaw, camPitch);
        const col = sp.crimson
          ? `rgba(210, 31, 43, ${Math.min(0.92, sp.life * 1.1)})`
          : `rgba(15, 14, 14, ${Math.min(0.85, sp.life)})`;
        ctx.save();
        ctx.translate(p.sx, p.sy);
        ctx.rotate(sp.angle);
        if (sp.streak) {
          ctx.strokeStyle = col;
          ctx.lineWidth = Math.max(1, sp.size * 0.42 * p.scale);
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(-sp.size * 1.8 * p.scale, 0);
          ctx.lineTo(sp.size * 1.8 * p.scale, 0);
          ctx.stroke();
        } else {
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(0, 0, Math.max(0.9, sp.size * 0.55 * p.scale), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 6. Dibujo back-to-front (mayor zCam al fondo -> menor zCam al frente) de Nodos + Texto Flotante
      const depthSorted = [...bodies].sort((a, b) => b.zCam - a.zCam);
      depthSorted.forEach((b) => {
        const sc = b.scale;
        const depthAlpha = clamp((340 - b.zCam) / 560, 0.36, 1.0);
        const isCrimson = b.role === "crimson" || b.hot > 0.32;
        const isHollow = b.role === "paper" && !isCrimson;
        const isFocus = b === dragged || b === hoveredNode;
        const mainColor = isCrimson ? "#D21F2B" : "#090909";

        ctx.save();
        ctx.globalAlpha = isFocus ? 1 : depthAlpha;

        // A. Cruz arquitectonica (+) de registro KVS detras del nucleo
        drawKvsCrosshair(
          b.sx,
          b.sy,
          (14 + b.hot * 6) * sc,
          b.crossAngle + b.hot * 0.25,
          isCrimson ? "#D21F2B" : "#090909",
          (isFocus ? 0.65 : 0.34) * depthAlpha
        );

        // B. Anillo orbital fino cuando el nodo esta activo, hueco o en primer plano
        if (isFocus || isHollow || b.hot > 0.1) {
          ctx.strokeStyle = isCrimson ? "#D21F2B" : "rgba(9, 9, 9, 0.55)";
          ctx.lineWidth = (isFocus ? 1.5 : 1) * Math.max(0.75, sc);
          ctx.beginPath();
          ctx.arc(b.sx, b.sy, (b.r + 5.5 + b.hot * 4) * sc, 0, Math.PI * 2);
          ctx.stroke();
        }

        // C. Nucleo escultorico organico de pigmento/tinta + micro-gotas satelite (cero rectangulos)
        const coreR = b.r * sc * (1 + b.hot * 0.22);
        ctx.fillStyle = isHollow ? "#F8FAFC" : mainColor;
        ctx.strokeStyle = mainColor;
        ctx.lineWidth = Math.max(1.2, 1.6 * sc);
        ctx.beginPath();
        b.lobes.forEach((lb, idx) => {
          const rr = coreR * lb.rFactor;
          const lx = b.sx + Math.cos(lb.ang) * rr;
          const ly = b.sy + Math.sin(lb.ang) * rr;
          if (idx === 0) ctx.moveTo(lx, ly);
          else ctx.lineTo(lx, ly);
        });
        ctx.closePath();
        ctx.fill();
        if (isHollow) ctx.stroke();

        // Punto central vivo en nodos huecos
        if (isHollow) {
          ctx.fillStyle = "#090909";
          ctx.beginPath();
          ctx.arc(b.sx, b.sy, Math.max(2, 2.8 * sc), 0, Math.PI * 2);
          ctx.fill();
        }

        // Micro-gotas de salpicadura alrededor del nodo
        ctx.fillStyle = mainColor;
        b.satellites.forEach((sat) => {
          const sxDot = b.sx + Math.cos(sat.ang) * sat.dist * sc;
          const syDot = b.sy + Math.sin(sat.ang) * sat.dist * sc;
          ctx.beginPath();
          ctx.arc(sxDot, syDot, Math.max(0.8, sat.r * sc), 0, Math.PI * 2);
          ctx.fill();
        });

        // D. Tipografia flotante libre al lado del nodo + coordenadas reales (x, y, z)
        const flipLeft = b.sx > W - 185;
        const dir = flipLeft ? -1 : 1;
        const armX = b.sx + dir * (coreR + 6 * sc);
        const labelX = b.sx + dir * (coreR + 18 * sc);
        const labelY = b.sy - 5 * sc;

        ctx.strokeStyle = isCrimson ? "rgba(210, 31, 43, 0.62)" : "rgba(9, 9, 9, 0.42)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(armX, b.sy);
        ctx.lineTo(labelX - dir * 4 * sc, labelY);
        ctx.stroke();

        const fontPx = clamp(Math.round(22 * sc), 13, 33);
        ctx.font = `700 ${fontPx}px "Anton", Impact, sans-serif`;
        ctx.textAlign = flipLeft ? "right" : "left";
        ctx.textBaseline = "middle";

        // Halo sutil de papel detras de las letras para legibilidad limpia en cruces 3D sin cajas
        ctx.lineJoin = "round";
        ctx.lineWidth = Math.max(2.5, 3.6 * sc);
        ctx.strokeStyle = "rgba(243, 240, 232, 0.88)";
        ctx.strokeText(b.text, labelX, labelY);

        ctx.fillStyle = isCrimson ? "#D21F2B" : "#090909";
        ctx.fillText(b.text, labelX, labelY);

        const textW = ctx.measureText(b.text).width;
        const coordFontPx = clamp(Math.round(8.8 * sc), 7, 11);
        ctx.font = `500 ${coordFontPx}px "IBM Plex Mono", monospace`;
        ctx.fillStyle = isCrimson ? "rgba(180, 22, 32, 0.82)" : "rgba(9, 9, 9, 0.52)";
        const coordStr = `${formatCoord(b.x)} · ${formatCoord(b.y)} · ${formatCoord(b.z)}`;
        ctx.fillText(coordStr, labelX, labelY + fontPx * 0.64);

        // Trazo corto de subrayado editorial KVS bajo la coordenada
        const tickLen = Math.min(textW, 24 * sc);
        ctx.fillStyle = isCrimson ? "#D21F2B" : "rgba(9, 9, 9, 0.35)";
        ctx.fillRect(
          flipLeft ? labelX - tickLen : labelX,
          labelY + fontPx * 0.64 + coordFontPx * 0.72,
          tickLen,
          Math.max(1, 1.4 * sc)
        );

        b.labelBox = {
          x: flipLeft ? labelX - textW - 6 : labelX - 4,
          y: labelY - fontPx * 0.58,
          w: textW + 10,
          h: fontPx * 1.35 + coordFontPx,
        };

        ctx.restore();
      });
    }
    requestAnimationFrame(step);
  }

  seedNodes();
  requestAnimationFrame(step);
}

/* ==========================================================================
   ESTACION 02 (SIGNAL): RECEPTOR DE TAMBOR VERNIER + LISSAJOUS + 107.7 AMBIGUOUS
   ========================================================================== */
const RADIO_STATIONS = [
  {
    freq: 90.4,
    code: "90.4 MHz · EP DEBUT 2018",
    title: "Al revés",
    copy: "Primera inversión del orden establecido desde Pereira: riffs ásperos y pulso grunge.",
    cover: "./assets/v17/cover-al-reves-360.webp",
    quote: "MIRAR EL MUNDO AL REVÉS PARA QUE LA VERDAD PESE.",
    url: "https://media.releven.cc/bands/sic/audio/2026/10/f5861271d3ae05b0fe652758f5f0866b.wav",
  },
  {
    freq: 94.8,
    code: "94.8 MHz · LP 2024",
    title: "Desde que el sol brilla",
    copy: "Claridad cruda expuesta sin anestesia: seis cortes sobre razón, luz y contradicción.",
    cover: "./assets/v17/cover-desde-sol-360.webp",
    quote: "DESDE QUE EL SOL BRILLA NO QUEDA SOMBRA DONDE MENTIR.",
    url: "https://media.releven.cc/bands/sic/audio/2026/10/69e1f89d1eb2dbc236866450723243a3.wav",
  },
  {
    freq: 98.2,
    code: "98.2 MHz · ATAQUE RÍTMICO",
    title: "Animal",
    copy: "Quiebres de batería de Juan Pablo Hurtado y masa grave de cinco cuerdas al frente.",
    cover: "./assets/v17/live-juan-ataque-760.webp",
    quote: "EL PULSO ANIMAL NO PIDE PERMISO ANTES DEL ESTALLIDO.",
    url: "https://media.releven.cc/bands/sic/audio/2026/10/3e4bcbf49346fba93a08144a5b50729a.wav",
  },
  {
    freq: 102.6,
    code: "102.6 MHz · SEÑAL PRINCIPAL",
    title: "Mss White",
    copy: "Verdad, deseo y sombra: el single reciente de [SIC] interceptado en cinta maestra.",
    cover: "./assets/v17/cover-mss-white-360.webp",
    quote: "LA SOMBRA TAMBIÉN DICE LA VERDAD CUANDO CRUZA LA TARIMA.",
    url: "https://media.releven.cc/bands/sic/audio/2026/10/d59f1567730375188b8f497875b6c5b6.wav",
  },
  {
    freq: 106.0,
    code: "106.0 MHz · CIERRE CÍCLICO",
    title: "Uroboros",
    copy: "El ciclo que se muerde la cola: graves sísmicos de Francisco Valencia y tensión abierta.",
    cover: "./assets/v17/live-francisco-bajo-960.webp",
    quote: "TODO FINAL REGRESA AL PRIMER ACORDE EN CONFLICTO.",
    url: "https://media.releven.cc/bands/sic/audio/2026/10/8e8cfe02bba540d6fc35ed88c6e782a6.wav",
  },
  {
    freq: 107.7,
    ghost: true,
    code: "107.7 MHz · [CLASIFICADO] SEÑAL EN DESARROLLO",
    title: "AMBIGUOUS // FANTASMA",
    copy: "Transmisión espectral no cerrada: portadora subarmónica de ensayo entre Desnudos al aire, Where is my love y La herida.",
    cover: "./assets/v17/cover-ambiguous-360.webp",
    quote: "DECIR ALGO CIERTO Y FALSO AL MISMO TIEMPO: AHÍ EMPIEZA AMBIGUOUS.",
    url: "",
  },
];

function initShortwaveReceiver() {
  const dial = qs("#radio-dial");
  const drumCanvas = qs("#radio-drum-canvas");
  const freqValueEl = qs("#radio-freq-value");
  const powerBtn = qs("#radio-power-btn");
  const staticBtn = qs("#radio-static-btn");
  const scopeCanvas = qs("#radio-scope-canvas");
  const scopeModeBtns = qsa("[data-scope-mode]");
  const toneSlider = qs("#radio-tone-slider");
  const lockBadge = qs("#radio-lock-badge");
  const strengthLabel = qs("#radio-strength-label");
  const timeEl = qs("#radio-time");
  const coverEl = qs("#radio-cover");
  const metaEl = qs("#radio-station-meta");
  const titleEl = qs("#radio-station-title");
  const copyEl = qs("#radio-station-copy");
  const sendToPressBtn = qs("#radio-send-to-press");
  const cardsHost = qs("#radio-station-cards");
  if (!drumCanvas || !scopeCanvas) return;

  const drumCtx = drumCanvas.getContext("2d");
  const scopeCtx = scopeCanvas.getContext("2d");

  const audio = new Audio();
  audio.preload = "none";
  audio.loop = true;
  const analyzer = createThreeBandAnalyzer(audio, TRACK_ENVELOPES);

  let powered = false;
  let staticEnabled = true;
  let scopeMode = "lissajous"; // "lissajous" | "spectrum"
  let currentFreq = 102.6;
  let drumVelocity = 0;
  let isDraggingDrum = false;
  let lastDrumX = 0;
  let lastDetentStep = Math.round(currentFreq * 2);
  let tapeSpeed = 1.0;
  let toneRatio = 0.84;
  let activeStation = RADIO_STATIONS[3];
  let lockStrength = 1;
  let radioInView = false;

  // Sintetizador Web Audio para estatica analogica + portadora fantasma 107.7 Ambiguous
  let noiseCtx = null;
  let staticGain = null;
  let staticFilter = null;
  let ghostGain = null;
  let ghostFilter = null;

  const ensureAnalogEngine = () => {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!noiseCtx) {
      noiseCtx = new AC();
      const len = noiseCtx.sampleRate * 2;
      const buf = noiseCtx.createBuffer(1, len, noiseCtx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) ch[i] = (Math.random() * 2 - 1) * 0.5;

      const noiseSrc = noiseCtx.createBufferSource();
      noiseSrc.buffer = buf;
      noiseSrc.loop = true;

      staticFilter = noiseCtx.createBiquadFilter();
      staticFilter.type = "bandpass";
      staticFilter.frequency.value = 1250;
      staticFilter.Q.value = 1.1;

      staticGain = noiseCtx.createGain();
      staticGain.gain.value = 0;

      noiseSrc.connect(staticFilter);
      staticFilter.connect(staticGain);
      staticGain.connect(noiseCtx.destination);
      noiseSrc.start();

      // Dron espectral en Re menor novena (D2 + A2 + F3 + E4) para 107.7 MHz Ambiguous
      ghostFilter = noiseCtx.createBiquadFilter();
      ghostFilter.type = "lowpass";
      ghostFilter.frequency.value = 620;
      ghostFilter.Q.value = 3.2;

      ghostGain = noiseCtx.createGain();
      ghostGain.gain.value = 0;

      [73.42, 110.0, 174.61, 329.63].forEach((hz, idx) => {
        const osc = noiseCtx.createOscillator();
        osc.type = idx % 2 === 0 ? "sawtooth" : "triangle";
        osc.frequency.value = hz * (1 + (idx - 1.5) * 0.0025);
        const og = noiseCtx.createGain();
        og.gain.value = idx === 0 ? 0.34 : 0.18;
        osc.connect(og);
        og.connect(ghostFilter);
        osc.start();
      });

      ghostFilter.connect(ghostGain);
      ghostGain.connect(noiseCtx.destination);
    }
    if (noiseCtx.state === "suspended") noiseCtx.resume().catch(() => {});
    return noiseCtx;
  };

  if (cardsHost) {
    cardsHost.innerHTML = RADIO_STATIONS.map(
      (st, idx) => `
      <button type="button" class="lab-freq-card" data-station-idx="${idx}">
        <span class="lab-freq-card__mhz">${st.freq.toFixed(1)}</span>
        <span class="lab-freq-card__info">
          <strong>${st.title}</strong>
          <small>${st.ghost ? "Señal fantasma en ensayo" : st.code.split("·")[1]?.trim() || "Estudio"}</small>
        </span>
      </button>`
    ).join("");

    qsa(".lab-freq-card", cardsHost).forEach((btn) => {
      btn.addEventListener("click", () => {
        const st = RADIO_STATIONS[Number(btn.dataset.stationIdx || 0)];
        if (!st) return;
        drumVelocity = 0;
        tuneFrequency(st.freq);
        if (!powered) setPower(true);
      });
    });
  }

  const computeNearest = (freq) => {
    let best = RADIO_STATIONS[0];
    let minD = Math.abs(freq - best.freq);
    for (const st of RADIO_STATIONS) {
      const d = Math.abs(freq - st.freq);
      if (d < minD) {
        minD = d;
        best = st;
      }
    }
    return { station: best, lock: clamp(1 - minD / 0.85, 0, 1) };
  };

  const applyGainMix = () => {
    const isGhost = Boolean(activeStation?.ghost && lockStrength > 0.2);
    audio.volume = powered && !isGhost ? clamp(0.1 + lockStrength * 0.9, 0, 1) : 0;
    audio.playbackRate = tapeSpeed;

    if (noiseCtx && staticGain && ghostGain) {
      const now = noiseCtx.currentTime;
      const noiseTarget =
        powered && staticEnabled ? (1 - lockStrength * 0.86) * 0.06 + (isGhost ? 0.022 : 0.005) : 0;
      const ghostTarget = powered && isGhost ? lockStrength * 0.11 : 0;

      staticGain.gain.setTargetAtTime(noiseTarget, now, 0.05);
      ghostGain.gain.setTargetAtTime(ghostTarget, now, 0.07);
      if (staticFilter) {
        staticFilter.frequency.setTargetAtTime(500 + toneRatio * 2200, now, 0.06);
      }
      if (ghostFilter) {
        ghostFilter.frequency.setTargetAtTime(240 + toneRatio * 1150, now, 0.06);
      }
    }
  };

  const drawDrum = () => {
    const W = drumCanvas.width;
    const H = drumCanvas.height;
    drumCtx.fillStyle = "#0E0D0C";
    drumCtx.fillRect(0, 0, W, H);

    // Escala vernier milimetrada desplazada alrededor de currentFreq
    const pxPerMhz = 78;
    const centerX = W * 0.5;

    drumCtx.font = '600 11px "IBM Plex Mono", monospace';
    drumCtx.textAlign = "center";

    for (let m = 875; m <= 1090; m += 1) {
      const mhz = m / 10;
      const x = centerX + (mhz - currentFreq) * pxPerMhz;
      if (x < -20 || x > W + 20) continue;

      const isMajor = m % 10 === 0;
      const isHalf = m % 5 === 0;
      const tickH = isMajor ? 28 : isHalf ? 18 : 10;

      drumCtx.strokeStyle = isMajor ? "rgba(241, 243, 246, 0.72)" : "rgba(241, 243, 246, 0.24)";
      drumCtx.lineWidth = isMajor ? 1.5 : 1;
      drumCtx.beginPath();
      drumCtx.moveTo(x, H - tickH);
      drumCtx.lineTo(x, H);
      drumCtx.stroke();

      if (isMajor) {
        drumCtx.fillStyle = "rgba(241, 243, 246, 0.78)";
        drumCtx.fillText(mhz.toFixed(0), x, 24);
      }
    }

    // Marcas rojas de las 6 frecuencias registradas en el tambor
    RADIO_STATIONS.forEach((st) => {
      const sx = centerX + (st.freq - currentFreq) * pxPerMhz;
      if (sx < 0 || sx > W) return;
      drumCtx.fillStyle = st.ghost ? "#F1F3F6" : "#D21F2B";
      drumCtx.fillRect(sx - 2, 34, 4, 12);
    });

    // Aguja central fija en bermellon
    drumCtx.strokeStyle = "#D21F2B";
    drumCtx.lineWidth = 2.5;
    drumCtx.beginPath();
    drumCtx.moveTo(centerX, 0);
    drumCtx.lineTo(centerX, H);
    drumCtx.stroke();
  };

  const tuneFrequency = (rawFreq) => {
    currentFreq = Number(clamp(rawFreq, 88.0, 108.5).toFixed(1));
    if (dial) dial.value = currentFreq.toFixed(1);
    drumCanvas.setAttribute("aria-valuenow", currentFreq.toFixed(1));
    if (freqValueEl) freqValueEl.textContent = currentFreq.toFixed(1);

    const detent = Math.round(currentFreq * 2);
    if (detent !== lastDetentStep) {
      lastDetentStep = detent;
      session.sfx.playAnalogDetent((currentFreq - 88) / 20.5);
    }

    const { station, lock } = computeNearest(currentFreq);
    const changed = station !== activeStation;
    activeStation = station;
    lockStrength = lock;

    if (changed && !station.ghost) {
      const shouldResume = powered;
      audio.src = station.url;
      audio.playbackRate = tapeSpeed;
      analyzer.setTrack(station.url);
      if (shouldResume) audio.play().catch(() => {});
    } else if (changed && station.ghost) {
      audio.pause();
    }

    applyGainMix();
    drawDrum();

    const pct = Math.round(lockStrength * 100);
    if (strengthLabel) strengthLabel.textContent = `SINTONÍA: ${pct}%`;
    if (lockBadge) {
      if (!powered) {
        lockBadge.textContent = "RECEPTOR EN ESPERA";
        lockBadge.classList.remove("is-locked");
      } else if (station.ghost && lockStrength > 0.52) {
        lockBadge.textContent = `107.7 FANTASMA · AMBIGUOUS`;
        lockBadge.classList.add("is-locked");
      } else if (lockStrength > 0.62) {
        lockBadge.textContent = `ENCLAVADA · ${station.title.toUpperCase()}`;
        lockBadge.classList.add("is-locked");
      } else {
        lockBadge.textContent = "RUIDO DE BANDA";
        lockBadge.classList.remove("is-locked");
      }
    }

    if (lockStrength > 0.26) {
      if (coverEl) coverEl.src = station.cover;
      if (metaEl) metaEl.textContent = station.code;
      if (titleEl) titleEl.textContent = station.title.toUpperCase();
      if (copyEl) copyEl.textContent = station.copy;
    } else {
      if (metaEl) metaEl.textContent = `${currentFreq.toFixed(1)} MHz · ZONA DE INTERFERENCIA`;
      if (titleEl) titleEl.textContent = "PORTADORA ENTRE ESTACIONES";
      if (copyEl) copyEl.textContent = "Gira el tambor vernier hasta enganchar una de las 6 señales del espectro.";
    }

    if (cardsHost) {
      qsa(".lab-freq-card", cardsHost).forEach((card) => {
        const idx = Number(card.dataset.stationIdx || 0);
        card.classList.toggle("is-active", RADIO_STATIONS[idx] === station && lockStrength > 0.5);
      });
    }
  };

  const setPower = (next) => {
    powered = Boolean(next);
    session.enableSfxNow();
    if (powerBtn) {
      powerBtn.setAttribute("aria-pressed", String(powered));
      powerBtn.textContent = powered ? "Apagar Receptor" : "Encender Receptor";
    }
    if (powered) {
      // Ceder el transporte global para evitar dos pistas simultaneas
      session.pauseCurrent();
      ensureAnalogEngine();
      if (!activeStation.ghost) {
        if (!audio.src) {
          audio.src = activeStation.url;
          analyzer.setTrack(activeStation.url);
        }
        audio.playbackRate = tapeSpeed;
        analyzer.resumeIfNeeded();
        audio.play().catch(() => {});
      }
      applyGainMix();
      tuneFrequency(currentFreq);
      emitLabPulse(1.0, `Receptor de onda corta activo en ${currentFreq.toFixed(1)} MHz`);
    } else {
      audio.pause();
      applyGainMix();
      tuneFrequency(currentFreq);
      window.dispatchEvent(new CustomEvent("sic:lab-audio", { detail: { level: 0, low: 0 } }));
    }
  };

  // Arrastre tactil con inercia del tambor vernier
  drumCanvas.addEventListener("pointerdown", (e) => {
    session.enableSfxNow();
    isDraggingDrum = true;
    lastDrumX = e.clientX;
    drumVelocity = 0;
    drumCanvas.setPointerCapture?.(e.pointerId);
  });

  drumCanvas.addEventListener("pointermove", (e) => {
    if (!isDraggingDrum) return;
    const dx = e.clientX - lastDrumX;
    lastDrumX = e.clientX;
    const deltaMhz = -dx / 68;
    drumVelocity = clamp(deltaMhz, -0.45, 0.45);
    tuneFrequency(currentFreq + deltaMhz);
  });

  const stopDrumDrag = (e) => {
    isDraggingDrum = false;
    try {
      if (e?.pointerId !== undefined) drumCanvas.releasePointerCapture?.(e.pointerId);
    } catch {
      // Ignorar si ya fue liberado
    }
  };
  drumCanvas.addEventListener("pointerup", stopDrumDrag);
  drumCanvas.addEventListener("pointercancel", stopDrumDrag);

  drumCanvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      tuneFrequency(currentFreq + Math.sign(e.deltaY) * 0.1);
    },
    { passive: false }
  );

  drumCanvas.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      tuneFrequency(currentFreq + 0.1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      tuneFrequency(currentFreq - 0.1);
    }
  });

  powerBtn?.addEventListener("click", () => setPower(!powered));

  staticBtn?.addEventListener("click", () => {
    staticEnabled = !staticEnabled;
    staticBtn.setAttribute("aria-pressed", String(staticEnabled));
    staticBtn.textContent = staticEnabled ? "Portadora: ON" : "Portadora: OFF";
    if (powered) ensureAnalogEngine();
    applyGainMix();
  });

  scopeModeBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      scopeMode = btn.dataset.scopeMode || "lissajous";
      scopeModeBtns.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      session.sfx.playAnalogDetent(0.6);
    });
  });

  toneSlider?.addEventListener("input", () => {
    toneRatio = Number(toneSlider.value || 84) / 100;
    applyGainMix();
  });

  qsa("[data-tape-speed]").forEach((btn) => {
    btn.addEventListener("click", () => {
      tapeSpeed = Number(btn.dataset.tapeSpeed || 1);
      audio.playbackRate = tapeSpeed;
      qsa("[data-tape-speed]").forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
    });
  });

  sendToPressBtn?.addEventListener("click", () => {
    pushSentenceToPress(activeStation?.quote || "LA SEÑAL EMERGE DESDE LA ESTÁTICA.", true);
  });

  audio.addEventListener("timeupdate", () => {
    if (timeEl) {
      timeEl.textContent = `${formatSicTime(audio.currentTime)} / ${formatSicTime(audio.duration)}`;
    }
  });

  let lastScopeT = performance.now();
  let scopeRaf = 0;

  function renderScope(now) {
    scopeRaf = 0;
    const dt = clamp((now - lastScopeT) / 1000, 0.005, 0.05);
    lastScopeT = now;

    // Inercia suave del tambor vernier tras soltarlo
    if (!isDraggingDrum && Math.abs(drumVelocity) > 0.003) {
      tuneFrequency(currentFreq + drumVelocity);
      drumVelocity *= 0.91;
      if (Math.abs(drumVelocity) <= 0.003) {
        // Imantacion sutil si quedo muy cerca de una estacion
        const near = computeNearest(currentFreq);
        if (Math.abs(near.station.freq - currentFreq) <= 0.15) {
          tuneFrequency(near.station.freq);
        }
        drumVelocity = 0;
      }
    }

    const bands = powered
      ? activeStation?.ghost
        ? {
            level: 0.48 + Math.sin(now * 0.004) * 0.22,
            low: 0.56 + Math.sin(now * 0.0031) * 0.25,
            mid: 0.42 + Math.cos(now * 0.0053) * 0.2,
            high: 0.36 + Math.abs(Math.sin(now * 0.011)) * 0.28,
          }
        : analyzer.sample(dt)
      : { level: 0, low: 0, mid: 0, high: 0 };

    if (powered) {
      window.dispatchEvent(
        new CustomEvent("sic:lab-audio", {
          detail: { level: bands.level * lockStrength, low: bands.low * lockStrength },
        })
      );
      if (activeStation?.ghost && timeEl) {
        timeEl.textContent = "107.7 · EN BUCLE ABIERTO";
      }
    }

    const W = scopeCanvas.width;
    const H = scopeCanvas.height;
    scopeCtx.fillStyle = "rgba(5, 5, 5, 0.34)";
    scopeCtx.fillRect(0, 0, W, H);

    // Reticula CRT
    scopeCtx.strokeStyle = "rgba(241, 243, 246, 0.06)";
    scopeCtx.lineWidth = 1;
    scopeCtx.beginPath();
    scopeCtx.moveTo(W * 0.5, 0);
    scopeCtx.lineTo(W * 0.5, H);
    scopeCtx.moveTo(0, H * 0.5);
    scopeCtx.lineTo(W, H * 0.5);
    scopeCtx.stroke();

    const t = now * 0.0035;
    const noiseAmp = powered ? (1 - lockStrength) * 28 + (staticEnabled ? 3 : 0.8) : 2.2;

    if (scopeMode === "lissajous") {
      // Vectorscopio Lissajous X-Y + traza lateral
      const cx = W * 0.5;
      const cy = H * 0.52;
      const rx = 68 + bands.low * 68 * lockStrength;
      const ry = 48 + bands.mid * 46 * lockStrength;
      const ratioA = activeStation?.ghost ? 3 : 2;
      const ratioB = activeStation?.ghost ? 4 : 3;
      const delta = t * (0.7 + tapeSpeed * 0.4) + bands.high * 2.2;

      scopeCtx.strokeStyle =
        powered && lockStrength > 0.55 ? "#D21F2B" : "rgba(241, 243, 246, 0.55)";
      scopeCtx.lineWidth = 2;
      scopeCtx.beginPath();
      for (let i = 0; i <= 180; i += 1) {
        const u = (i / 180) * Math.PI * 2;
        const jitterX = (Math.random() - 0.5) * noiseAmp * 0.65;
        const jitterY = (Math.random() - 0.5) * noiseAmp * 0.65;
        const px = cx + Math.sin(ratioA * u + delta) * rx + jitterX;
        const py = cy + Math.sin(ratioB * u) * ry + jitterY;
        if (i === 0) scopeCtx.moveTo(px, py);
        else scopeCtx.lineTo(px, py);
      }
      scopeCtx.stroke();
    } else {
      const barCount = 32;
      const slot = W / barCount;
      for (let i = 0; i < barCount; i += 1) {
        const bandVal = i < 10 ? bands.low : i < 22 ? bands.mid : bands.high;
        const h = powered
          ? clamp((bandVal * lockStrength * 0.88 + Math.random() * (1 - lockStrength) * 0.35) * H * 0.72, 3, H * 0.78)
          : 3;
        scopeCtx.fillStyle = "rgba(210, 31, 43, 0.35)";
        scopeCtx.fillRect(i * slot + 2, H - h, slot - 4, h);
      }

      scopeCtx.strokeStyle = powered && lockStrength > 0.55 ? "#F1F3F6" : "#D21F2B";
      scopeCtx.lineWidth = 2;
      scopeCtx.beginPath();
      const sigAmp = powered ? (12 + bands.level * 52) * lockStrength : 3;
      for (let x = 0; x <= W; x += 6) {
        const u = x / W;
        const y =
          H * 0.48 +
          Math.sin(u * 18 + t * 2.4) * sigAmp +
          Math.cos(u * 39 - t * 3.1) * sigAmp * 0.38 +
          (Math.random() - 0.5) * noiseAmp;
        if (x === 0) scopeCtx.moveTo(x, y);
        else scopeCtx.lineTo(x, y);
      }
      scopeCtx.stroke();
    }

    if (radioInView && !document.hidden) {
      scopeRaf = requestAnimationFrame(renderScope);
    }
  }

  const wakeScope = () => {
    if (!scopeRaf && radioInView && !document.hidden) {
      lastScopeT = performance.now();
      scopeRaf = requestAnimationFrame(renderScope);
    }
  };

  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(
      (entries) => {
        radioInView = Boolean(entries[0]?.isIntersecting);
        if (radioInView) wakeScope();
      },
      { threshold: 0.02 }
    );
    io.observe(scopeCanvas);
  } else {
    radioInView = true;
    wakeScope();
  }

  // Sincronizar con parametro ?track=... si viene desde otra pagina
  const urlTrack = new URLSearchParams(window.location.search).get("track");
  if (urlTrack) {
    const matched = RADIO_STATIONS.find((s) => normalizeText(s.title).includes(normalizeText(urlTrack)));
    if (matched) currentFreq = matched.freq;
  }

  tuneFrequency(currentFreq);
}

/* ==========================================================================
   ESTACION 03A (SILENCE): ORACULO CON CENSURA [CLASIFICADO] INTERACTIVA
   ========================================================================== */
const ORACLE_DOSSIERS = [
  {
    keys: ["ambiguous", "desnudos", "where is my love", "herida", "proxima", "desarrollo", "futuro"],
    quote: "DECIR ALGO CIERTO Y FALSO AL MISMO TIEMPO: AHÍ EMPIEZA AMBIGUOUS.",
    html: `<strong>AMBIGUOUS</strong> permanece abierto como señal en desarrollo. Gira alrededor de tres cortes en gestación: [[Desnudos al aire, Where is my love y La herida]], explorando cómo una misma frase sostiene dos verdades opuestas sin cerrarse en consigna.`,
  },
  {
    keys: ["integrantes", "triada", "banda", "quienes", "miembros", "formacion", "trio"],
    quote: "TRES FUNCIONES. UN MISMO PULSO.",
    html: `La formación actual de <strong>[SIC]</strong> es una tríada exacta: <strong>Daniel Castañeda</strong> (guitarra y voz), <strong>Juan Pablo Hurtado</strong> (batería) y <strong>Francisco Valencia</strong> (bajo de cinco cuerdas). Registro documental confirmado en [[sesión DMP06423 · Pereira]].`,
  },
  {
    keys: ["daniel", "voz", "guitarra", "letras"],
    quote: "LA VOZ ARTICULA EL CONFLICTO AL FILO DEL ACOPLE.",
    html: `<strong>Daniel Castañeda</strong> sostiene guitarra eléctrica y voz principal. Sus estructuras alternan [[pasajes limpios en tensión con muros de distorsión seca]], citando la contradicción literal como nota al margen.`,
  },
  {
    keys: ["juan", "pablo", "hurtado", "bateria", "ritmo", "pulso"],
    quote: "EL GOLPE DE TAROLA CORTA EL SILENCIO EN DOS.",
    html: `<strong>Juan Pablo Hurtado</strong> conduce el motor dinámico desde el centro de la tarima. Su firma está en [[los quiebres métricos de Animal y el pulso retenido de Mss White]].`,
  },
  {
    keys: ["francisco", "valencia", "bajo", "cinco cuerdas", "grave"],
    quote: "EL CIMIENTO GRAVE ABRE ESPACIO CUANDO LA GUITARRA SE FRACTURA.",
    html: `<strong>Francisco Valencia</strong> ejecuta el bajo de cinco cuerdas. Su registro aporta [[masa subarmónica saturada y contramelodías oscuras en Uroboros y Al revés]].`,
  },
  {
    keys: ["pereira", "origen", "historia", "cuanzas", "shuffle", "telecafe", "risaralda"],
    quote: "NACIDOS EN EL GRIS INDUSTRIAL DE PEREIRA EN 2017.",
    html: `<strong>[SIC]</strong> nació en Pereira en 2017. De los primeros toques con <em>Al Revés</em> (2018) pasaron por [[Área 53 en Telecafé (2021), Festival Eje Rock, Festival Cuanzas y salas como Shuffle]].`,
  },
  {
    keys: ["silencio", "senal", "rastro", "verdad", "ruido", "conflicto", "sic"],
    quote: "SI TODO ES RUIDO, NADA IRRUMPE. EL SILENCIO HACE PESAR LA SEÑAL.",
    html: `Del latín <em>sic erat scriptum</em> ("así fue escrito"): los corchetes <strong>[SIC]</strong> señalan una anomalía real sin maquillarla. El sistema respira entre [[60% SILENCE, 25% SIGNAL y 15% TRACE]].`,
  },
  {
    keys: ["mss white", "desde que el sol", "sol", "al reves", "asi", "disco", "cancion", "album", "uroboros", "animal"],
    quote: "DESDE QUE EL SOL BRILLA HASTA MSS WHITE: CADA PLACA ES UN CORTE.",
    html: `Cronología oficial en escucha: <em>Al Revés</em> (EP 2018), <em>Desde que el sol brilla</em> (LP de 6 cortes, 2024) y las señales recientes <em>Mss White</em> y <em>Así</em> (2025), antesala directa de [[la frecuencia 107.7 MHz · Ambiguous]].`,
  },
];

function renderRedactedHtml(templateHtml) {
  return templateHtml.replace(/\[\[(.+?)\]\]/g, (_m, secret) => {
    return `<span class="lab-redact-token" role="button" tabindex="0" title="Tocar para desclasificar">${secret}</span>`;
  });
}

function initOracle() {
  const logEl = qs("#oracle-log");
  const form = qs("#oracle-form");
  const input = qs("#oracle-input");
  const chips = qsa("[data-oracle-prompt]");
  if (!logEl) return;

  const wireRedactions = (container) => {
    qsa(".lab-redact-token", container).forEach((tok) => {
      const reveal = () => {
        if (tok.classList.contains("is-revealed")) return;
        tok.classList.add("is-revealed");
        session.enableSfxNow();
        session.sfx.playShutterCut();
      };
      tok.addEventListener("click", reveal);
      tok.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          reveal();
        }
      });
    });
  };

  const appendEntry = (role, htmlContent, quoteForPress = "") => {
    const item = document.createElement("div");
    item.className = `lab-oracle-entry ${role === "bot" ? "lab-oracle-entry--bot" : ""}`;
    item.innerHTML = `
      <span class="lab-oracle-entry__role">${role === "bot" ? "ORÁCULO [SIC]" : "CONSULTA"}</span>
      <div class="lab-oracle-entry__body">${htmlContent}</div>
      ${
        quoteForPress
          ? `<button type="button" class="lab-oracle-use-btn">Estampar cita en Prensa</button>`
          : ""
      }
    `;
    if (quoteForPress) {
      qs(".lab-oracle-use-btn", item)?.addEventListener("click", () => {
        pushSentenceToPress(quoteForPress, false);
      });
    }
    wireRedactions(item);
    logEl.appendChild(item);
    logEl.scrollTop = logEl.scrollHeight;
  };

  const answerQuery = (raw) => {
    const clean = raw.trim();
    if (!clean) return;
    appendEntry("user", clean.replace(/</g, "&lt;"));

    const norm = normalizeText(clean);
    const hit = ORACLE_DOSSIERS.find((entry) =>
      entry.keys.some((k) => norm.includes(normalizeText(k)))
    );

    const html = hit
      ? renderRedactedHtml(hit.html)
      : renderRedactedHtml(
          `Registro abierto para <strong>${clean.replace(/</g, "&lt;")}</strong>: en [SIC] ninguna idea pesa hasta que choca con materia real. Revisa [[la frecuencia oculta 107.7 MHz o las notas de Ambiguous]].`
        );
    const quote = hit
      ? hit.quote
      : `NINGUNA RESPUESTA SOBRE ${clean.slice(0, 22).toUpperCase()} SALE LIMPIA DEL CONFLICTO.`;

    window.setTimeout(() => {
      appendEntry("bot", html, quote);
      emitLabPulse(0.65, "Expediente desclasificado en el Oráculo");
    }, 140);
  };

  evidenceBus.askOracle = answerQuery;

  appendEntry(
    "bot",
    renderRedactedHtml(
      `Archivo semántico conectado en Pereira. Formula una consulta o toca cualquier barra [[notas internas desclasificables en un clic]] para abrir la evidencia.`
    ),
    "UNA IDEA NO PESA HASTA QUE TOCA ALGO."
  );

  form?.addEventListener("submit", (e) => {
    e.preventDefault();
    const val = input?.value || "";
    if (!val.trim()) return;
    if (input) input.value = "";
    answerQuery(val);
  });

  chips.forEach((chip) => {
    chip.addEventListener("click", () => {
      answerQuery(chip.dataset.oraclePrompt || chip.textContent || "");
    });
  });
}

/* ==========================================================================
   ESTACION 03B (SILENCE): PRENSA DE COLLAGE V08 ARRASTRABLE (EXPORT 1200x1600)
   ========================================================================== */
const COLLAGE_CUTOUTS = {
  trio: { label: "TRÍO EN SHUFFLE", src: "./assets/v17/banda-shuffle-stage.webp" },
  francisco: { label: "FRANCISCO · BAJO 5C", src: "./assets/v17/live-francisco-bajo-960.webp" },
  juan: { label: "JUAN PABLO · BATERÍA", src: "./assets/v17/live-juan-ataque-760.webp" },
  daniel: { label: "DANIEL · VOZ Y GUITARRA", src: "./assets/v17/kvs17-silence-portrait.webp" },
  impasto: { label: "PIGMENTO MACRO", src: "./assets/v17/kvs17-matter-macro.webp" },
};

const POSTER_SENTENCES = [
  "UNA IDEA NO PESA HASTA QUE TOCA ALGO.",
  "LA PINTURA DEJA DE SER IMAGEN. SE VUELVE MATERIA.",
  "TRES FUNCIONES. UN MISMO PULSO.",
  "NO BUSQUES UNA RESPUESTA. ENTRA EN EL CONFLICTO.",
  "EL SILENCIO HACE QUE LA SEÑAL IRRUMPA.",
];

function initCollagePress() {
  const canvas = qs("#poster-canvas");
  const textInput = qs("#poster-text-input");
  const subInput = qs("#poster-sub-input");
  const themeBtns = qsa("[data-poster-theme]");
  const cutoutBtns = qsa("[data-poster-cutout]");
  const customCutoutBtn = qs("#poster-custom-cutout-btn");
  const slashBtn = qs("#poster-slash-toggle");
  const gestureCycleBtn = qs("#poster-gesture-cycle");
  const tapeBtn = qs("#poster-tape-toggle");
  const censorBtn = qs("#poster-censor-btn");
  const randomBtn = qs("#poster-random-btn");
  const downloadBtn = qs("#poster-download-btn");
  const statusEl = qs("#poster-status");
  if (!canvas) return;

  const ctx = canvas.getContext("2d");

  const GESTURE_VARIANTS = [
    { roman: "I", src: "./assets/v17/gesture-slash-01.webp", w: 430, h: 538, angle: -0.04 },
    { roman: "II", src: "./assets/v17/gesture-slash-02.webp", w: 416, h: 520, angle: 0.02 },
    { roman: "III", src: "./assets/v17/gesture-slash-03.webp", w: 436, h: 545, angle: -0.03 },
    { roman: "IV", src: "./assets/v17/gesture-slash-04.webp", w: 418, h: 522, angle: 0.04 },
  ];

  let theme = "chalk"; // "chalk" | "obsidian" | "crimson"
  let activeCutoutKey = "trio";
  let showSlash = true;
  let gestureIdx = 1; // Cruz abrupta X / Espatula real por defecto para contraste inmediato con el retrato
  let showTape = true;
  let showCensor = false;
  let sentenceIdx = 0;

  const loadedImages = {};
  const gestureImages = [];
  const cornerBleedImg = new Image();
  let customImageObj = null;

  // Posiciones normalizadas (600x800 base) de las capas arrastrables en la mesa de collage
  const layers = {
    photo: { x: 244, y: 126, w: 308, h: 364 },
    slash: { x: 325, y: 318 },
    text: { x: 46, y: 518 },
    censor: { x: 48, y: 468, w: 280, h: 34 },
  };

  let draggingLayer = null;
  let dragOffsetX = 0;
  let dragOffsetY = 0;

  const loadCutoutImage = (key, url) => {
    const img = new Image();
    img.onload = () => {
      loadedImages[key] = img;
      renderArtboard(ctx, canvas.width, canvas.height);
    };
    img.src = url;
  };

  Object.entries(COLLAGE_CUTOUTS).forEach(([k, cfg]) => loadCutoutImage(k, cfg.src));

  GESTURE_VARIANTS.forEach((gv, idx) => {
    const gImg = new Image();
    gImg.onload = () => {
      gestureImages[idx] = gImg;
      renderArtboard(ctx, canvas.width, canvas.height);
    };
    gImg.src = gv.src;
  });

  cornerBleedImg.onload = () => renderArtboard(ctx, canvas.width, canvas.height);
  cornerBleedImg.src = "./assets/v17/gesture-bleed-corner.webp";

  if (gestureCycleBtn) {
    gestureCycleBtn.textContent = `Gesto [${GESTURE_VARIANTS[gestureIdx].roman}/IV]`;
  }

  function drawCoverPhoto(g, img, x, y, w, h) {
    const iw = img.naturalWidth || img.width || 1;
    const ih = img.naturalHeight || img.height || 1;
    const targetAsp = w / h;
    const imgAsp = iw / ih;
    let sx = 0;
    let sy = 0;
    let sw = iw;
    let sh = ih;
    if (imgAsp > targetAsp) {
      sw = ih * targetAsp;
      sx = (iw - sw) * 0.5;
    } else {
      sh = iw / targetAsp;
      sy = (ih - sh) * 0.35;
    }
    g.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  }

  function wrapLines(g, text, maxW) {
    const words = text.split(/\s+/).filter(Boolean);
    const lines = [];
    let cur = "";
    for (const w of words) {
      const test = cur ? `${cur} ${w}` : w;
      if (g.measureText(test).width > maxW && cur) {
        lines.push(cur);
        cur = w;
      } else {
        cur = test;
      }
    }
    if (cur) lines.push(cur);
    return lines.slice(0, 5);
  }

  function drawTornArchivalTape(g, tx, ty, rot, halfW = 50, halfH = 13) {
    g.save();
    g.translate(tx, ty);
    g.rotate(rot);
    g.beginPath();
    g.moveTo(-halfW, -halfH);
    g.lineTo(halfW, -halfH);
    // Borde derecho rasgado con dientes irregulares de papel
    for (let y = -halfH; y <= halfH; y += 4.2) {
      const jag = Math.sin(y * 1.9) * 3.2 + Math.cos(y * 3.1) * 1.6;
      g.lineTo(halfW + jag, y);
    }
    g.lineTo(-halfW, halfH);
    // Borde izquierdo rasgado
    for (let y = halfH; y >= -halfH; y -= 4.2) {
      const jag = Math.cos(y * 2.1) * 3.2 - Math.sin(y * 2.9) * 1.5;
      g.lineTo(-halfW + jag, y);
    }
    g.closePath();
    g.fillStyle = "rgba(226, 230, 236, 0.84)";
    g.fill();
    g.strokeStyle = "rgba(9, 9, 9, 0.16)";
    g.lineWidth = 0.8;
    g.stroke();

    // Pliegues internos sutiles de cinta adhesiva envejecida
    g.strokeStyle = "rgba(255, 255, 255, 0.35)";
    g.beginPath();
    g.moveTo(-halfW + 8, -3);
    g.lineTo(halfW - 10, 2);
    g.stroke();
    g.restore();
  }

  function drawPosterCrosshair(g, cx, cy, len, angle, col) {
    g.save();
    g.translate(cx, cy);
    g.rotate(angle);
    g.strokeStyle = col;
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(-len * 1.3, 0);
    g.lineTo(len, 0);
    g.moveTo(0, -len);
    g.lineTo(0, len * 1.25);
    g.stroke();
    g.restore();
  }

  function renderArtboard(g, W, H) {
    const scale = W / 600;
    g.save();
    g.scale(scale, scale);

    const palettes = {
      chalk: { bg: "#F1F3F6", ink: "#090909", accent: "#D21F2B", sub: "#475569", hairline: "rgba(9,9,9,0.24)" },
      obsidian: { bg: "#090909", ink: "#F1F3F6", accent: "#D21F2B", sub: "#94A3B8", hairline: "rgba(241,243,246,0.22)" },
      crimson: { bg: "#B3131D", ink: "#F1F3F6", accent: "#090909", sub: "#F1F3F6", hairline: "rgba(9,9,9,0.34)" },
    };
    const pal = palettes[theme] || palettes.chalk;

    // 1. Soporte de papel mineral crudo con grano organico
    g.fillStyle = pal.bg;
    g.fillRect(0, 0, 600, 800);

    g.fillStyle = theme === "chalk" ? "rgba(9,9,9,0.05)" : "rgba(241,243,246,0.048)";
    for (let i = 0; i < 480; i += 1) {
      const px = (i * 97) % 600;
      const py = (i * 151) % 800;
      g.fillRect(px, py, (i % 2) + 1, 1);
    }

    // Sangrado real de pintura seca en el margen superior derecho (estilo KVS V11_2 p05/p08)
    if (cornerBleedImg.complete && cornerBleedImg.naturalWidth > 0 && theme !== "crimson") {
      g.save();
      g.globalAlpha = theme === "obsidian" ? 0.72 : 0.86;
      g.drawImage(cornerBleedImg, 408, 0, 192, 149);
      g.restore();
    }

    // Ejes arquitectonicos abiertos de 1px + cruces (+) de registro (sin caja cerrada de 4 lados)
    g.strokeStyle = pal.hairline;
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(44, 86);
    g.lineTo(556, 86);
    g.moveTo(36, 118);
    g.lineTo(36, 488);
    g.stroke();

    drawPosterCrosshair(g, 36, 86, 8, -0.1, pal.accent);
    drawPosterCrosshair(g, 556, 496, 9, 0.14, pal.hairline);

    // 2. Emblema superior [ S I C ] con I roja
    g.font = '700 25px "IBM Plex Mono", monospace';
    g.textBaseline = "top";
    g.textAlign = "left";
    g.fillStyle = pal.ink;
    g.fillText("[ S", 44, 42);
    g.fillStyle = theme === "crimson" ? "#090909" : "#D21F2B";
    g.fillText("I", 105, 42);
    g.fillStyle = pal.ink;
    g.fillText("C ]", 129, 42);

    g.font = '600 10px "IBM Plex Mono", monospace';
    g.fillStyle = pal.sub;
    g.textAlign = "right";
    g.fillText("TRACE / ARCHIVE // PEREIRA", 556, 50);

    // 3. Recorte fotografico B/N en plata gelatina (sin marco pesado cuadrado)
    const activeImg =
      activeCutoutKey === "custom" && customImageObj
        ? customImageObj
        : loadedImages[activeCutoutKey] || loadedImages.trio;

    const ph = layers.photo;
    if (activeImg) {
      g.save();
      g.fillStyle = "rgba(9, 9, 9, 0.16)";
      g.fillRect(ph.x + 7, ph.y + 9, ph.w, ph.h);
      drawCoverPhoto(g, activeImg, ph.x, ph.y, ph.w, ph.h);
      g.restore();
    }

    // 4. Cinta de archivo con bordes rasgados reales
    if (showTape) {
      drawTornArchivalTape(g, ph.x + 52, ph.y - 3, -0.08, 50, 12);
      drawTornArchivalTape(g, ph.x + ph.w - 42, ph.y + ph.h + 1, 0.1, 46, 11);
    }

    // 5. Gesto real fotografiado de espatula, brocha seca y salpicadura KVS V11_2 (arrastrable)
    if (showSlash) {
      const gv = GESTURE_VARIANTS[gestureIdx] || GESTURE_VARIANTS[0];
      const gImg = gestureImages[gestureIdx] || gestureImages[0];
      if (gImg && gImg.complete && gImg.naturalWidth > 0) {
        g.save();
        g.translate(layers.slash.x, layers.slash.y);
        g.rotate(gv.angle);
        if (theme === "crimson") {
          g.globalCompositeOperation = "multiply";
          g.globalAlpha = 0.92;
        }
        g.drawImage(gImg, -gv.w * 0.5, -gv.h * 0.5, gv.w, gv.h);
        g.restore();
      }
    }

    // 6. Bloque tipografico condensado abierto (arrastrable)
    const rawHeadline = (textInput?.value || "UNA IDEA NO PESA HASTA QUE TOCA ALGO.").trim().toUpperCase();
    g.font = '700 54px "Anton", Impact, sans-serif';
    g.textAlign = "left";
    g.textBaseline = "top";
    const lines = wrapLines(g, rawHeadline, 496);
    const lineH = 56;
    lines.forEach((ln, idx) => {
      g.fillStyle = idx === lines.length - 1 && theme !== "crimson" ? "#D21F2B" : pal.ink;
      g.fillText(ln, layers.text.x, layers.text.y + idx * lineH);
    });

    // Barra de eje KVS bajo el titular
    g.fillStyle = pal.accent;
    g.fillRect(layers.text.x, layers.text.y + lines.length * lineH + 10, 42, 3.5);

    // 7. Barra de censura tactica opcional (arrastrable)
    if (showCensor) {
      g.fillStyle = "#090909";
      g.fillRect(layers.censor.x, layers.censor.y, layers.censor.w, layers.censor.h);
      g.fillStyle = "#F1F3F6";
      g.font = '700 11px "IBM Plex Mono", monospace';
      g.fillText("[ EVIDENCIA INTERVENIDA ]", layers.censor.x + 12, layers.censor.y + 11);
    }

    // 8. Colofon inferior con hilo arquitectonico de 1px
    g.strokeStyle = pal.hairline;
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(44, 734);
    g.lineTo(556, 734);
    g.stroke();

    const subText = (subInput?.value || "PEREIRA · SENTENCE IN CONFLICT").trim().toUpperCase();
    g.fillStyle = pal.ink;
    g.font = '700 10.5px "IBM Plex Mono", monospace';
    g.textAlign = "left";
    g.fillText(subText, 44, 748);
    g.textAlign = "right";
    g.fillText("[ S I C ] · 2026", 556, 748);

    g.restore();
  }

  const refreshPreview = () => renderArtboard(ctx, canvas.width, canvas.height);

  // Arrastre directo de capas sobre el afiche
  const toArtboardCoords = (e) => {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / Math.max(1, r.width)) * 600,
      y: ((e.clientY - r.top) / Math.max(1, r.height)) * 800,
    };
  };

  canvas.addEventListener("pointerdown", (e) => {
    const pt = toArtboardCoords(e);
    if (
      showCensor &&
      pt.x >= layers.censor.x &&
      pt.x <= layers.censor.x + layers.censor.w &&
      pt.y >= layers.censor.y &&
      pt.y <= layers.censor.y + layers.censor.h
    ) {
      draggingLayer = "censor";
      dragOffsetX = layers.censor.x - pt.x;
      dragOffsetY = layers.censor.y - pt.y;
    } else if (showSlash && Math.hypot(pt.x - layers.slash.x, pt.y - layers.slash.y) < 132) {
      draggingLayer = "slash";
      dragOffsetX = layers.slash.x - pt.x;
      dragOffsetY = layers.slash.y - pt.y;
    } else if (pt.y >= layers.text.y - 10 && pt.y <= layers.text.y + 190 && pt.x <= 540) {
      draggingLayer = "text";
      dragOffsetX = layers.text.x - pt.x;
      dragOffsetY = layers.text.y - pt.y;
    } else if (
      pt.x >= layers.photo.x &&
      pt.x <= layers.photo.x + layers.photo.w &&
      pt.y >= layers.photo.y &&
      pt.y <= layers.photo.y + layers.photo.h
    ) {
      draggingLayer = "photo";
      dragOffsetX = layers.photo.x - pt.x;
      dragOffsetY = layers.photo.y - pt.y;
    }

    if (draggingLayer) {
      canvas.setPointerCapture?.(e.pointerId);
      if (statusEl) statusEl.textContent = `MOVIENDO CAPA: ${draggingLayer.toUpperCase()}`;
    }
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!draggingLayer) return;
    const pt = toArtboardCoords(e);
    const target = layers[draggingLayer];
    target.x = clamp(pt.x + dragOffsetX, 24, 560);
    target.y = clamp(pt.y + dragOffsetY, 48, 700);
    refreshPreview();
  });

  const endLayerDrag = (e) => {
    if (draggingLayer && statusEl) statusEl.textContent = "COMPOSICIÓN LISTA · 1200×1600 PNG";
    draggingLayer = null;
    try {
      if (e?.pointerId !== undefined) canvas.releasePointerCapture?.(e.pointerId);
    } catch {
      // Ignorar si ya fue liberado
    }
  };
  canvas.addEventListener("pointerup", endLayerDrag);
  canvas.addEventListener("pointercancel", endLayerDrag);

  textInput?.addEventListener("input", () => {
    evidenceBus.sentence = (textInput.value || "").trim().toUpperCase() || evidenceBus.sentence;
    syncEvidenceRibbon();
    refreshPreview();
  });
  subInput?.addEventListener("input", refreshPreview);

  themeBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      theme = btn.dataset.posterTheme || "chalk";
      themeBtns.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      refreshPreview();
    });
  });

  cutoutBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      activeCutoutKey = btn.dataset.posterCutout || "trio";
      cutoutBtns.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      if (COLLAGE_CUTOUTS[activeCutoutKey]) {
        evidenceBus.specimenLabel = COLLAGE_CUTOUTS[activeCutoutKey].label;
        syncEvidenceRibbon();
      }
      refreshPreview();
    });
  });

  slashBtn?.addEventListener("click", () => {
    showSlash = !showSlash;
    slashBtn.setAttribute("aria-pressed", String(showSlash));
    refreshPreview();
  });

  gestureCycleBtn?.addEventListener("click", () => {
    gestureIdx = (gestureIdx + 1) % GESTURE_VARIANTS.length;
    showSlash = true;
    slashBtn?.setAttribute("aria-pressed", "true");
    gestureCycleBtn.textContent = `Gesto [${GESTURE_VARIANTS[gestureIdx].roman}/IV]`;
    session.enableSfxNow();
    session.sfx.playBrushLoad(0.72);
    refreshPreview();
  });

  tapeBtn?.addEventListener("click", () => {
    showTape = !showTape;
    tapeBtn.setAttribute("aria-pressed", String(showTape));
    refreshPreview();
  });

  censorBtn?.addEventListener("click", () => {
    showCensor = !showCensor;
    censorBtn.setAttribute("aria-pressed", String(showCensor));
    refreshPreview();
  });

  randomBtn?.addEventListener("click", () => {
    sentenceIdx = (sentenceIdx + 1) % POSTER_SENTENCES.length;
    const next = POSTER_SENTENCES[sentenceIdx];
    if (textInput) textInput.value = next;
    evidenceBus.sentence = next;
    syncEvidenceRibbon();
    refreshPreview();
  });

  downloadBtn?.addEventListener("click", () => {
    const hiCanvas = document.createElement("canvas");
    hiCanvas.width = 1200;
    hiCanvas.height = 1600;
    const hiCtx = hiCanvas.getContext("2d");
    if (!hiCtx) return;
    renderArtboard(hiCtx, 1200, 1600);
    const link = document.createElement("a");
    link.download = "sic-afiche-editorial-1200x1600.png";
    link.href = hiCanvas.toDataURL("image/png");
    link.click();
    if (statusEl) statusEl.textContent = "AFICHE 1200×1600 PNG DESCARGADO";
    session.enableSfxNow();
    session.sfx.playShutterCut();
  });

  // Hooks expuestos al Bus de Evidencia (recibe sentencias de Colision y fotos de Atelier / Cuarto Oscuro)
  evidenceBus.setPosterSentence = (txt) => {
    if (textInput) textInput.value = txt;
    refreshPreview();
  };

  evidenceBus.setPosterCustomImage = (dataUrl, label = "OBRA TRANSFERIDA") => {
    const img = new Image();
    img.onload = () => {
      customImageObj = img;
      activeCutoutKey = "custom";
      if (customCutoutBtn) {
        customCutoutBtn.hidden = false;
        customCutoutBtn.textContent = label.slice(0, 18);
      }
      cutoutBtns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.posterCutout === "custom")));
      refreshPreview();
    };
    img.src = dataUrl;
  };

  refreshPreview();
}

/* ==========================================================================
   ESTACION 04 (SIGNAL): REVELADO ATKINSON BITONAL, SERIGRAFIA Y TRAZADO DIRECTO
   ========================================================================== */
const DARKROOM_SOURCES = {
  trio: { label: "TRÍO EN SHUFFLE", src: "./assets/v17/banda-shuffle-stage.webp" },
  daniel: { label: "DANIEL · VOZ Y GUITARRA", src: "./assets/v17/live-daniel-4750-760.webp" },
  juan: { label: "JUAN PABLO · BATERÍA", src: "./assets/v17/live-juan-ataque-760.webp" },
  francisco: { label: "FRANCISCO · BAJO 5C", src: "./assets/v17/live-francisco-bajo-960.webp" },
};

function initDarkroom() {
  const video = qs("#mirror-video");
  const canvas = qs("#mirror-canvas");
  const photoBtns = qsa("[data-darkroom-photo]");
  const fileInput = qs("#mirror-file-input");
  const camBtn = qs("#mirror-cam-btn");
  const modeBtns = qsa("[data-mirror-mode]");
  const markupBtns = qsa("[data-markup-tool]");
  const clearMarksBtn = qs("#mirror-clear-marks");
  const thresholdSlider = qs("#mirror-threshold");
  const toPressBtn = qs("#mirror-to-press-btn");
  const captureBtn = qs("#mirror-capture-btn");
  const statusEl = qs("#mirror-status");
  if (!canvas) return;

  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const W = canvas.width; // 960
  const H = canvas.height; // 540

  // Buffer de baja resolucion (320x180) para dithering Atkinson genuino estilo fanzine a 60 FPS
  const DW = 320;
  const DH = 180;
  const workCanvas = document.createElement("canvas");
  workCanvas.width = DW;
  workCanvas.height = DH;
  const workCtx = workCanvas.getContext("2d", { willReadFrequently: true });

  let sourceType = "image"; // "image" | "camera"
  let activeImage = new Image();
  let activeLabel = "TRÍO EN SHUFFLE";
  let stream = null;
  let filterMode = "atkinson"; // "atkinson" | "halftone" | "duotone" | "noir"
  let markupTool = "fault"; // "fault" (Brocha Caotica) | "stamp" (Gesto Espatula) | "censor"
  let threshold = 52;
  let marks = [];
  let drawingMark = null;
  let camRaf = 0;
  let markSeedCounter = 1;
  let nextStampIdx = 0;

  const darkroomStamps = [
    "./assets/v17/gesture-slash-01.webp",
    "./assets/v17/gesture-slash-02.webp",
    "./assets/v17/gesture-slash-03.webp",
    "./assets/v17/gesture-slash-04.webp",
  ].map((url) => {
    const im = new Image();
    im.onload = () => {
      if (marks.length > 0) renderDevelopedFrame();
    };
    im.src = url;
    return im;
  });

  function drawChaoticDryBrushStroke(g, mk) {
    const pts = mk.points && mk.points.length >= 2 ? mk.points : [{ x: mk.x0, y: mk.y0 }, { x: mk.x1, y: mk.y1 }];
    const seed = mk.seed || 1;
    const bristleCount = 22;

    g.save();
    g.lineCap = "round";
    g.lineJoin = "round";

    // 22 filamentos de cerda seca con presion variable, saltos de abrasion y mezcla sangre-de-toro / bermellon / carbon
    for (let b = 0; b < bristleCount; b += 1) {
      const spreadNorm = (b / (bristleCount - 1)) * 2 - 1;
      const spreadPx = spreadNorm * 16 + Math.sin(b * 3.1 + seed) * 3.2;
      const toneMod = (b * 7 + seed * 3) % 12;
      g.strokeStyle =
        toneMod === 0
          ? "rgba(9, 9, 9, 0.84)"
          : toneMod < 4
            ? "rgba(92, 6, 11, 0.9)"
            : toneMod < 10
              ? "rgba(210, 31, 43, 0.92)"
              : "rgba(235, 42, 50, 0.85)";
      const baseW = (1 - Math.abs(spreadNorm) * 0.55) * (1.4 + ((b * 11 + seed) % 5) * 0.72);
      g.lineWidth = Math.max(0.9, baseW);

      let pathOpen = false;
      g.beginPath();
      for (let i = 0; i < pts.length; i += 1) {
        const p = pts[i];
        const prev = pts[Math.max(0, i - 1)];
        const next = pts[Math.min(pts.length - 1, i + 1)];
        const tx = next.x - prev.x;
        const ty = next.y - prev.y;
        const len = Math.max(0.001, Math.hypot(tx, ty));
        const nx = -ty / len;
        const ny = tx / len;

        const progress = i / Math.max(1, pts.length - 1);
        // Abrasion de brocha seca hacia la cola y en cerdas exteriores
        const drySkip =
          progress > 0.62 &&
          Math.abs(spreadNorm) > 0.35 &&
          Math.sin(i * 1.9 + b * 2.7 + seed) > 0.25;

        const wobble = Math.sin(i * 0.85 + b * 1.4 + seed) * 2.4;
        const bx = p.x + nx * (spreadPx * (1 - progress * 0.28) + wobble);
        const by = p.y + ny * (spreadPx * (1 - progress * 0.28) + wobble);

        if (drySkip) {
          pathOpen = false;
        } else if (!pathOpen) {
          g.moveTo(bx, by);
          pathOpen = true;
        } else {
          g.lineTo(bx, by);
        }
      }
      g.stroke();
    }

    // Salpicaduras cineticas deterministas a lo largo de la trayectoria
    for (let i = 0; i < pts.length; i += 2) {
      const p = pts[i];
      const prev = pts[Math.max(0, i - 1)];
      const spd = Math.hypot(p.x - prev.x, p.y - prev.y);
      const hash = Math.abs(Math.sin(i * 12.9898 + seed * 78.233));
      if (hash > 0.34) {
        const ang = hash * Math.PI * 2 + i * 0.7;
        const dist = 10 + (hash * 34) + Math.min(28, spd * 0.65);
        const sx = p.x + Math.cos(ang) * dist;
        const sy = p.y + Math.sin(ang) * dist;
        const rad = 1.1 + ((i * 5 + seed) % 5) * 0.85;
        g.fillStyle = (i + seed) % 5 === 0 ? "rgba(9, 9, 9, 0.86)" : "rgba(210, 31, 43, 0.9)";
        g.beginPath();
        g.arc(sx, sy, rad, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.restore();
  }

  const stopCamera = () => {
    if (camRaf) cancelAnimationFrame(camRaf);
    camRaf = 0;
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
      stream = null;
    }
    if (camBtn) {
      camBtn.setAttribute("aria-pressed", "false");
      camBtn.textContent = "Usar Cámara";
    }
  };

  function drawCoverSource(g, srcEl, sw, sh, dw, dh, mirrorX = false) {
    const targetAsp = dw / dh;
    const srcAsp = sw / Math.max(1, sh);
    let sx = 0;
    let sy = 0;
    let cw = sw;
    let ch = sh;
    if (srcAsp > targetAsp) {
      cw = sh * targetAsp;
      sx = (sw - cw) * 0.5;
    } else {
      ch = sw / targetAsp;
      sy = (sh - ch) * 0.28;
    }
    g.save();
    if (mirrorX) {
      g.translate(dw, 0);
      g.scale(-1, 1);
    }
    g.drawImage(srcEl, sx, sy, cw, ch, 0, 0, dw, dh);
    g.restore();
  }

  function renderDevelopedFrame() {
    if (!workCtx) return;
    let srcEl = activeImage;
    let sw = activeImage.naturalWidth || 960;
    let sh = activeImage.naturalHeight || 540;
    let mirror = false;

    if (sourceType === "camera" && video && video.readyState >= 2) {
      srcEl = video;
      sw = video.videoWidth || 640;
      sh = video.videoHeight || 480;
      mirror = true;
    } else if (!activeImage.complete || !activeImage.naturalWidth) {
      return;
    }

    drawCoverSource(workCtx, srcEl, sw, sh, DW, DH, mirror);
    const frame = workCtx.getImageData(0, 0, DW, DH);
    const d = frame.data;
    const cut = (threshold / 100) * 255;

    if (filterMode === "atkinson") {
      const lum = new Float32Array(DW * DH);
      for (let i = 0, p = 0; i < d.length; i += 4, p += 1) {
        const raw = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        lum[p] = clamp((raw - 128) * 1.28 + 128, 0, 255);
      }
      for (let y = 0; y < DH; y += 1) {
        for (let x = 0; x < DW; x += 1) {
          const idx = y * DW + x;
          const oldVal = lum[idx];
          const newVal = oldVal >= cut ? 255 : 0;
          lum[idx] = newVal;
          const err = (oldVal - newVal) / 8;
          if (x + 1 < DW) lum[idx + 1] += err;
          if (x + 2 < DW) lum[idx + 2] += err;
          if (y + 1 < DH) {
            if (x > 0) lum[idx + DW - 1] += err;
            lum[idx + DW] += err;
            if (x + 1 < DW) lum[idx + DW + 1] += err;
          }
          if (y + 2 < DH) lum[idx + DW * 2] += err;

          const o = idx * 4;
          if (newVal > 128) {
            d[o] = 241;
            d[o + 1] = 243;
            d[o + 2] = 246;
          } else {
            d[o] = 9;
            d[o + 1] = 9;
            d[o + 2] = 9;
          }
          d[o + 3] = 255;
        }
      }
      workCtx.putImageData(frame, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(workCanvas, 0, 0, W, H);
    } else if (filterMode === "halftone") {
      ctx.fillStyle = "#F1F3F6";
      ctx.fillRect(0, 0, W, H);
      const cell = 4;
      const scaleX = W / DW;
      const scaleY = H / DH;
      for (let y = 0; y < DH; y += cell) {
        for (let x = 0; x < DW; x += cell) {
          const o = (y * DW + x) * 4;
          const luma = (0.299 * d[o] + 0.587 * d[o + 1] + 0.114 * d[o + 2]) / 255;
          const darkness = clamp(1 - luma + (threshold - 50) * 0.008, 0, 1);
          const radius = darkness * cell * scaleX * 0.58;
          if (radius > 0.6) {
            ctx.fillStyle = darkness > 0.82 ? "#090909" : darkness > 0.62 ? "#D21F2B" : "#090909";
            ctx.beginPath();
            ctx.arc((x + cell * 0.5) * scaleX, (y + cell * 0.5) * scaleY, radius, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    } else {
      // Procesamiento directo en alta resolucion para Duotono Plata+Bermellon y Carbon Crudo
      drawCoverSource(ctx, srcEl, sw, sh, W, H, mirror);
      const hi = ctx.getImageData(0, 0, W, H);
      const hd = hi.data;
      for (let i = 0; i < hd.length; i += 4) {
        const luma = 0.299 * hd[i] + 0.587 * hd[i + 1] + 0.114 * hd[i + 2];
        if (filterMode === "duotone") {
          if (luma < cut * 0.82) {
            hd[i] = 9;
            hd[i + 1] = 9;
            hd[i + 2] = 9;
          } else if (luma < cut * 1.38) {
            hd[i] = 210;
            hd[i + 1] = 31;
            hd[i + 2] = 43;
          } else {
            hd[i] = 241;
            hd[i + 1] = 243;
            hd[i + 2] = 246;
          }
        } else {
          const v = luma > cut ? Math.min(244, luma * 1.24) : luma * 0.3;
          hd[i] = v;
          hd[i + 1] = v * 0.99;
          hd[i + 2] = v * 0.96;
        }
      }
      ctx.putImageData(hi, 0, 0);
    }

    // Dibujar marcas caoticas de intervencion trazadas directamente por el usuario
    const allMarks = drawingMark ? [...marks, drawingMark] : marks;
    allMarks.forEach((mk) => {
      if (mk.type === "fault") {
        ctx.imageSmoothingEnabled = true;
        drawChaoticDryBrushStroke(ctx, mk);
      } else if (mk.type === "stamp") {
        const stampImg = darkroomStamps[mk.stampIdx % darkroomStamps.length];
        if (stampImg && stampImg.complete && stampImg.naturalWidth > 0) {
          ctx.save();
          ctx.imageSmoothingEnabled = true;
          const cx = (mk.x0 + mk.x1) * 0.5;
          const cy = (mk.y0 + mk.y1) * 0.5;
          const dragDist = Math.hypot(mk.x1 - mk.x0, mk.y1 - mk.y0);
          const span = clamp(180 + dragDist * 1.15, 210, 480);
          const rot = dragDist > 18 ? Math.atan2(mk.y1 - mk.y0, mk.x1 - mk.x0) + 0.45 : 0;
          ctx.translate(cx, cy);
          ctx.rotate(rot);
          ctx.drawImage(stampImg, -span * 0.4, -span * 0.5, span * 0.8, span);
          ctx.restore();
        }
      } else {
        const rx = Math.min(mk.x0, mk.x1);
        const ry = Math.min(mk.y0, mk.y1);
        const rw = Math.max(24, Math.abs(mk.x1 - mk.x0));
        const rh = Math.max(22, Math.abs(mk.y1 - mk.y0));
        ctx.fillStyle = "#090909";
        ctx.fillRect(rx, ry, rw, rh);
        ctx.strokeStyle = "#F1F3F6";
        ctx.lineWidth = 1;
        ctx.strokeRect(rx, ry, rw, rh);
      }
    });

    // Sello tecnico discreto
    ctx.fillStyle = "rgba(9, 9, 9, 0.82)";
    ctx.fillRect(16, H - 36, 290, 22);
    ctx.fillStyle = "#F1F3F6";
    ctx.font = '700 11px "IBM Plex Mono", monospace';
    ctx.fillText(`[ S I C ] · ${filterMode.toUpperCase()} // ${activeLabel}`, 24, H - 21);
  }

  const loadPresetPhoto = (key) => {
    const cfg = DARKROOM_SOURCES[key] || DARKROOM_SOURCES.trio;
    stopCamera();
    sourceType = "image";
    activeLabel = cfg.label;
    photoBtns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.darkroomPhoto === key)));
    const img = new Image();
    img.onload = () => {
      activeImage = img;
      renderDevelopedFrame();
    };
    img.src = cfg.src;
  };

  // Trazado directo con el puntero sobre el fotograma revelado
  const getCanvasPt = (e) => {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / Math.max(1, r.width)) * W,
      y: ((e.clientY - r.top) / Math.max(1, r.height)) * H,
    };
  };

  canvas.addEventListener("pointerdown", (e) => {
    session.enableSfxNow();
    const pt = getCanvasPt(e);
    markSeedCounter += 1;
    const stampIdx = nextStampIdx;
    if (markupTool === "stamp") {
      nextStampIdx = (nextStampIdx + 1) % darkroomStamps.length;
    }
    drawingMark = {
      type: markupTool,
      seed: markSeedCounter,
      stampIdx,
      x0: pt.x,
      y0: pt.y,
      x1: pt.x + 12,
      y1: pt.y + 8,
      points: [{ x: pt.x, y: pt.y }],
    };
    canvas.setPointerCapture?.(e.pointerId);
    renderDevelopedFrame();
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!drawingMark) return;
    const pt = getCanvasPt(e);
    drawingMark.x1 = pt.x;
    drawingMark.y1 = pt.y;
    const last = drawingMark.points[drawingMark.points.length - 1];
    if (!last || Math.hypot(pt.x - last.x, pt.y - last.y) >= 4) {
      drawingMark.points.push({ x: pt.x, y: pt.y });
    }
    renderDevelopedFrame();
  });

  const finishMark = (e) => {
    try {
      if (e?.pointerId !== undefined) canvas.releasePointerCapture?.(e.pointerId);
    } catch {
      // Ignorar si ya fue liberado
    }
    if (!drawingMark) return;
    marks.push(drawingMark);
    drawingMark = null;
    session.sfx.playBrushLoad(0.75);
    renderDevelopedFrame();
  };
  canvas.addEventListener("pointerup", finishMark);
  canvas.addEventListener("pointercancel", finishMark);

  photoBtns.forEach((btn) => {
    btn.addEventListener("click", () => loadPresetPhoto(btn.dataset.darkroomPhoto || "trio"));
  });

  fileInput?.addEventListener("change", () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    stopCamera();
    sourceType = "image";
    activeLabel = "ARCHIVO LOCAL";
    photoBtns.forEach((b) => b.setAttribute("aria-pressed", "false"));
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        activeImage = img;
        renderDevelopedFrame();
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  });

  camBtn?.addEventListener("click", async () => {
    if (sourceType === "camera" && stream) {
      loadPresetPhoto("trio");
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      if (statusEl) statusEl.textContent = "Cámara no disponible en este navegador · revelando toma de tarima.";
      return;
    }
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 960 }, height: { ideal: 540 }, facingMode: "user" },
        audio: false,
      });
      if (video) {
        video.srcObject = stream;
        await video.play();
      }
      sourceType = "camera";
      activeLabel = "CÁMARA EN VIVO";
      photoBtns.forEach((b) => b.setAttribute("aria-pressed", "false"));
      camBtn.setAttribute("aria-pressed", "true");
      camBtn.textContent = "Detener Cámara";
      const loopCam = () => {
        if (sourceType !== "camera") return;
        renderDevelopedFrame();
        camRaf = requestAnimationFrame(loopCam);
      };
      camRaf = requestAnimationFrame(loopCam);
    } catch {
      if (statusEl) statusEl.textContent = "Permiso de cámara denegado · continúa revelando con las tomas del trío.";
      loadPresetPhoto("trio");
    }
  });

  modeBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      filterMode = btn.dataset.mirrorMode || "atkinson";
      modeBtns.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      renderDevelopedFrame();
    });
  });

  markupBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      markupTool = btn.dataset.markupTool || "fault";
      markupBtns.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
    });
  });

  clearMarksBtn?.addEventListener("click", () => {
    marks = [];
    renderDevelopedFrame();
  });

  thresholdSlider?.addEventListener("input", () => {
    threshold = Number(thresholdSlider.value || 52);
    renderDevelopedFrame();
  });

  toPressBtn?.addEventListener("click", () => {
    renderDevelopedFrame();
    const dataUrl = canvas.toDataURL("image/png");
    pushImageToPress(dataUrl, `REVELADO ${filterMode.toUpperCase()}`, true);
    if (statusEl) statusEl.textContent = "Revelado transferido a la Prensa de Collage (Estación 03).";
  });

  captureBtn?.addEventListener("click", () => {
    renderDevelopedFrame();
    const link = document.createElement("a");
    link.download = `sic-revelado-${filterMode}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
    session.enableSfxNow();
    session.sfx.playShutterCut();
  });

  // Preseleccionar integrante si viene desde index.html?photo=daniel|juan|francisco
  const urlPhoto = new URLSearchParams(window.location.search).get("photo");
  if (urlPhoto && DARKROOM_SOURCES[urlPhoto]) {
    loadPresetPhoto(urlPhoto);
  } else {
    loadPresetPhoto("trio");
  }
}

/* ==========================================================================
   ARRANQUE E HIDRATACION DE TRANSFERENCIAS DESDE MANIFIESTO / ESTACION 3D
   ========================================================================== */
initStationObserver();
initCollider();
initShortwaveReceiver();
initOracle();
initCollagePress();
initDarkroom();

const incoming = peekLabTransfer();
if (incoming) {
  if (incoming.headline) {
    evidenceBus.sentence = String(incoming.headline).toUpperCase();
    evidenceBus.setPosterSentence?.(evidenceBus.sentence);
  }
  if (incoming.collageImage) {
    const srcLabel = (incoming.source || "BASTIDOR 3D").toUpperCase();
    evidenceBus.specimenLabel = srcLabel;
    evidenceBus.setPosterCustomImage?.(incoming.collageImage, srcLabel);
  }
}
syncEvidenceRibbon();
