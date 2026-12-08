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

  let physicsMode = "zero"; // "zero" | "gravity" | "vortex"
  let bodies = [];
  let flashes = [];
  let dragged = null;
  let dragDX = 0;
  let dragDY = 0;
  let lastPtrX = 0;
  let lastPtrY = 0;
  let lastFusionAt = 0;
  let currentPair = ["SILENCIO", "MATERIA"];
  let currentSentence = "UNA IDEA NO PESA HASTA QUE ROMPE EL SILENCIO DE LA MATERIA.";
  let inView = true;

  const makeNode = (text, role = "ink", x = null, y = null) => {
    const clean = text.toUpperCase().slice(0, 20);
    ctx.font = '700 21px "Anton", Impact, sans-serif';
    const tw = ctx.measureText(clean).width;
    const w = clamp(tw + 38, 108, 250);
    const h = 44;
    return {
      text: clean,
      role,
      w,
      h,
      x: x ?? 120 + Math.random() * (W - 240),
      y: y ?? 90 + Math.random() * (H - 180),
      vx: (Math.random() - 0.5) * 3.4,
      vy: (Math.random() - 0.5) * 2.8,
      hot: 0,
    };
  };

  const seedNodes = () => {
    bodies = CONCEPTS.map((item, idx) => {
      const col = idx % 4;
      const row = Math.floor(idx / 4);
      return makeNode(
        item.text,
        item.role,
        170 + col * 270 + (Math.random() - 0.5) * 44,
        105 + row * 140 + (Math.random() - 0.5) * 28
      );
    });
  };

  const registerFusion = (a, b, fx, fy) => {
    const now = performance.now();
    if (now - lastFusionAt < 320 || a.text === b.text) return;
    lastFusionAt = now;

    currentPair = [a.text, b.text];
    currentSentence = synthesizeConflictSentence(a.text, b.text);
    a.hot = 1;
    b.hot = 1;
    flashes.push({ x: fx, y: fy, r: 12, alpha: 1 });

    if (pairTag) pairTag.textContent = `ÚLTIMA FUSIÓN: ${a.text} × ${b.text}`;
    if (synthTextEl) synthTextEl.textContent = `"${currentSentence}"`;
    evidenceBus.sentence = currentSentence;
    syncEvidenceRibbon();

    session.sfx.playImpact(0.75);
    emitLabPulse(0.95, `Fusión semántica: ${a.text} × ${b.text}`);
  };

  const canvasCoords = (e) => {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / Math.max(1, r.width)) * W,
      y: ((e.clientY - r.top) / Math.max(1, r.height)) * H,
    };
  };

  canvas.addEventListener("pointerdown", (e) => {
    session.enableSfxNow();
    const pt = canvasCoords(e);
    lastPtrX = pt.x;
    lastPtrY = pt.y;
    let hit = null;
    for (let i = bodies.length - 1; i >= 0; i -= 1) {
      const b = bodies[i];
      if (Math.abs(pt.x - b.x) <= b.w * 0.52 && Math.abs(pt.y - b.y) <= b.h * 0.56) {
        hit = b;
        break;
      }
    }
    if (hit) {
      dragged = hit;
      dragDX = hit.x - pt.x;
      dragDY = hit.y - pt.y;
      hit.hot = 1;
      canvas.setPointerCapture?.(e.pointerId);
      session.sfx.playBrushLoad(0.6);
    } else {
      flashes.push({ x: pt.x, y: pt.y, r: 14, alpha: 0.9 });
      bodies.forEach((b) => {
        const dx = b.x - pt.x;
        const dy = b.y - pt.y;
        const d = Math.max(28, Math.hypot(dx, dy));
        const f = clamp(1 - d / 380, 0.12, 1) * 11;
        b.vx += (dx / d) * f;
        b.vy += (dy / d) * f;
      });
      session.sfx.playImpact(0.7);
    }
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!dragged) return;
    const pt = canvasCoords(e);
    dragged.x = clamp(pt.x + dragDX, dragged.w * 0.5, W - dragged.w * 0.5);
    dragged.y = clamp(pt.y + dragDY, dragged.h * 0.5, H - dragged.h * 0.5);
    dragged.vx = clamp((pt.x - lastPtrX) * 0.85, -24, 24);
    dragged.vy = clamp((pt.y - lastPtrY) * 0.85, -24, 24);
    dragged.hot = 1;
    lastPtrX = pt.x;
    lastPtrY = pt.y;
  });

  const releaseDrag = (e) => {
    dragged = null;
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
    const node = makeNode(raw, "crimson", W * 0.5, H * 0.25);
    node.vx = (Math.random() - 0.5) * 14;
    node.vy = 7;
    node.hot = 1;
    bodies.push(node);
    if (wordInput) wordInput.value = "";
    session.enableSfxNow();
    session.sfx.playImpact(0.8);
  });

  collideNowBtn?.addEventListener("click", () => {
    session.enableSfxNow();
    if (bodies.length >= 2) {
      const iA = Math.floor(Math.random() * bodies.length);
      let iB = (iA + 1 + Math.floor(Math.random() * (bodies.length - 1))) % bodies.length;
      const a = bodies[iA];
      const b = bodies[iB];
      const mx = W * 0.5 + (Math.random() - 0.5) * 140;
      const my = H * 0.5 + (Math.random() - 0.5) * 80;
      a.x = mx - a.w * 0.45;
      a.y = my;
      b.x = mx + b.w * 0.45;
      b.y = my;
      a.vx = -6;
      b.vx = 6;
      lastFusionAt = 0;
      registerFusion(a, b, mx, my);
    }
  });

  resetBtn?.addEventListener("click", () => {
    seedNodes();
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

  function step() {
    if (inView && !document.hidden) {
      ctx.fillStyle = "#F6F4EE";
      ctx.fillRect(0, 0, W, H);

      // Reticula constructivista fina de 1px sobre papel algodon (SILENCE)
      ctx.strokeStyle = "rgba(9, 9, 9, 0.065)";
      ctx.lineWidth = 1;
      for (let gx = 96; gx < W; gx += 96) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, H);
        ctx.stroke();
      }
      for (let gy = 84; gy < H; gy += 84) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(W, gy);
        ctx.stroke();
      }

      // Marcas tecnicas en esquinas estilo neural mapping V08
      ctx.fillStyle = "rgba(9, 9, 9, 0.42)";
      ctx.font = '500 10px "IBM Plex Mono", monospace';
      ctx.textAlign = "left";
      ctx.fillText("CAMPO NEURAL // [ S I C ] · SÍNTESIS POR IMPACTO", 18, 22);
      ctx.textAlign = "right";
      ctx.fillText(`NODOS ACTIVOS: ${bodies.length}`, W - 18, 22);

      // Integracion fisica
      for (let i = 0; i < bodies.length; i += 1) {
        const b = bodies[i];
        if (b === dragged) continue;

        if (physicsMode === "gravity") {
          b.vy += 0.3;
          b.vx *= 0.99;
          b.vy *= 0.99;
        } else if (physicsMode === "zero") {
          b.vx += Math.sin(performance.now() * 0.0011 + i) * 0.022;
          b.vy += Math.cos(performance.now() * 0.0013 + i * 1.4) * 0.022;
          b.vx *= 0.992;
          b.vy *= 0.992;
        } else {
          const dx = W * 0.5 - b.x;
          const dy = H * 0.5 - b.y;
          const d = Math.max(40, Math.hypot(dx, dy));
          b.vx += (dx / d) * 0.28 - (dy / d) * 0.22;
          b.vy += (dy / d) * 0.28 + (dx / d) * 0.22;
          b.vx *= 0.975;
          b.vy *= 0.975;
        }

        b.x += b.vx;
        b.y += b.vy;
        b.hot = Math.max(0, b.hot - 0.018);

        const hw = b.w * 0.5;
        const hh = b.h * 0.5;
        if (b.x < hw + 10) {
          b.x = hw + 10;
          b.vx = Math.abs(b.vx) * 0.8;
        } else if (b.x > W - hw - 10) {
          b.x = W - hw - 10;
          b.vx = -Math.abs(b.vx) * 0.8;
        }
        if (b.y < hh + 32) {
          b.y = hh + 32;
          b.vy = Math.abs(b.vy) * 0.8;
        } else if (b.y > H - hh - 12) {
          b.y = H - hh - 12;
          b.vy = -Math.abs(b.vy) * (physicsMode === "gravity" ? 0.62 : 0.8);
        }
      }

      // Colisiones par-a-par + filamentos Bezier + Sintesis de Sentencia
      for (let i = 0; i < bodies.length; i += 1) {
        for (let j = i + 1; j < bodies.length; j += 1) {
          const a = bodies[i];
          const b = bodies[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy);

          if (dist < 265) {
            const alpha = (1 - dist / 265) * 0.45;
            const hot = a.hot > 0.2 || b.hot > 0.2;
            ctx.strokeStyle = hot
              ? `rgba(210, 31, 43, ${Math.min(0.85, alpha * 1.8)})`
              : `rgba(9, 9, 9, ${alpha})`;
            ctx.lineWidth = hot ? 1.6 : 1;
            const cx = (a.x + b.x) * 0.5;
            const cy = (a.y + b.y) * 0.5 - 22;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.quadraticCurveTo(cx, cy, b.x, b.y);
            ctx.stroke();
          }

          const ox = (a.w + b.w) * 0.48 - Math.abs(dx);
          const oy = (a.h + b.h) * 0.5 - Math.abs(dy);
          if (ox > 0 && oy > 0) {
            const relSpeed = Math.hypot(b.vx - a.vx, b.vy - a.vy);
            if (ox < oy) {
              const s = dx >= 0 ? 1 : -1;
              if (a !== dragged) a.x -= s * ox * 0.5;
              if (b !== dragged) b.x += s * ox * 0.5;
              const tmp = a.vx;
              a.vx = b.vx * 0.85;
              b.vx = tmp * 0.85;
            } else {
              const s = dy >= 0 ? 1 : -1;
              if (a !== dragged) a.y -= s * oy * 0.5;
              if (b !== dragged) b.y += s * oy * 0.5;
              const tmp = a.vy;
              a.vy = b.vy * 0.85;
              b.vy = tmp * 0.85;
            }

            if (relSpeed > 2.9 || a === dragged || b === dragged) {
              registerFusion(a, b, (a.x + b.x) * 0.5, (a.y + b.y) * 0.5);
            }
          }
        }
      }

      // Ondas de fusion
      for (let i = flashes.length - 1; i >= 0; i -= 1) {
        const f = flashes[i];
        f.r += 9;
        f.alpha *= 0.9;
        ctx.strokeStyle = `rgba(210, 31, 43, ${f.alpha})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.stroke();
        if (f.alpha < 0.04) flashes.splice(i, 1);
      }

      // Dibujo editorial de cada bloque
      bodies.forEach((b) => {
        ctx.save();
        ctx.translate(b.x, b.y);
        const isCrimson = b.role === "crimson" || b.hot > 0.35;
        const isPaper = b.role === "paper" && !isCrimson;

        ctx.fillStyle = isCrimson ? "#D21F2B" : isPaper ? "#FFFFFF" : "#090909";
        ctx.fillRect(-b.w * 0.5, -b.h * 0.5, b.w, b.h);

        ctx.lineWidth = 1.5;
        ctx.strokeStyle = "#090909";
        ctx.strokeRect(-b.w * 0.5, -b.h * 0.5, b.w, b.h);

        ctx.fillStyle = isPaper ? "#090909" : "#F3F1EB";
        ctx.font = '700 21px "Anton", Impact, sans-serif';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(b.text, 0, 1);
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

      drumCtx.strokeStyle = isMajor ? "rgba(243, 241, 235, 0.72)" : "rgba(243, 241, 235, 0.24)";
      drumCtx.lineWidth = isMajor ? 1.5 : 1;
      drumCtx.beginPath();
      drumCtx.moveTo(x, H - tickH);
      drumCtx.lineTo(x, H);
      drumCtx.stroke();

      if (isMajor) {
        drumCtx.fillStyle = "rgba(243, 241, 235, 0.78)";
        drumCtx.fillText(mhz.toFixed(0), x, 24);
      }
    }

    // Marcas rojas de las 6 frecuencias registradas en el tambor
    RADIO_STATIONS.forEach((st) => {
      const sx = centerX + (st.freq - currentFreq) * pxPerMhz;
      if (sx < 0 || sx > W) return;
      drumCtx.fillStyle = st.ghost ? "#F3F1EB" : "#D21F2B";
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
    scopeCtx.strokeStyle = "rgba(243, 241, 235, 0.06)";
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
        powered && lockStrength > 0.55 ? "#D21F2B" : "rgba(243, 241, 235, 0.55)";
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

      scopeCtx.strokeStyle = powered && lockStrength > 0.55 ? "#F3F1EB" : "#D21F2B";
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
  const tapeBtn = qs("#poster-tape-toggle");
  const censorBtn = qs("#poster-censor-btn");
  const randomBtn = qs("#poster-random-btn");
  const downloadBtn = qs("#poster-download-btn");
  const statusEl = qs("#poster-status");
  if (!canvas) return;

  const ctx = canvas.getContext("2d");

  let theme = "chalk"; // "chalk" | "obsidian" | "crimson"
  let activeCutoutKey = "trio";
  let showSlash = true;
  let showTape = true;
  let showCensor = false;
  let sentenceIdx = 0;

  const loadedImages = {};
  let customImageObj = null;

  // Posiciones normalizadas (600x800 base) de las capas arrastrables en la mesa de collage
  const layers = {
    photo: { x: 250, y: 128, w: 304, h: 360 },
    slash: { x: 310, y: 315, angle: -0.34 },
    text: { x: 46, y: 515 },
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

  function renderArtboard(g, W, H) {
    const scale = W / 600;
    g.save();
    g.scale(scale, scale);

    const palettes = {
      chalk: { bg: "#F3F1EB", ink: "#090909", accent: "#D21F2B", sub: "#3F3B36", frameBg: "#090909" },
      obsidian: { bg: "#090909", ink: "#F3F1EB", accent: "#D21F2B", sub: "#B8B2A8", frameBg: "#1A1816" },
      crimson: { bg: "#B8141E", ink: "#F3F1EB", accent: "#090909", sub: "#F3F1EB", frameBg: "#090909" },
    };
    const pal = palettes[theme] || palettes.chalk;

    // 1. Fondo de papel con micro-textura editorial V08
    g.fillStyle = pal.bg;
    g.fillRect(0, 0, 600, 800);

    g.fillStyle = theme === "chalk" ? "rgba(9,9,9,0.055)" : "rgba(243,241,235,0.05)";
    for (let i = 0; i < 420; i += 1) {
      const px = (i * 97) % 600;
      const py = (i * 151) % 800;
      g.fillRect(px, py, (i % 2) + 1, 1);
    }

    // Marco fino 1px
    g.strokeStyle = theme === "chalk" ? "rgba(9,9,9,0.22)" : "rgba(243,241,235,0.24)";
    g.lineWidth = 1;
    g.strokeRect(22, 22, 556, 756);

    // 2. Emblema superior V08 [ S I C ] con I roja
    g.font = '700 26px "IBM Plex Mono", monospace';
    g.textBaseline = "top";
    g.textAlign = "left";
    g.fillStyle = pal.ink;
    g.fillText("[ S", 44, 44);
    g.fillStyle = theme === "crimson" ? "#090909" : "#D21F2B";
    g.fillText("I", 107, 44);
    g.fillStyle = pal.ink;
    g.fillText("C ]", 132, 44);

    g.font = '600 10px "IBM Plex Mono", monospace';
    g.fillStyle = pal.sub;
    g.textAlign = "right";
    g.fillText("SERIE ARCHIVO // PEREIRA", 556, 52);

    // 3. Recorte fotografico B/N en marco de plata/gelatina (arrastrable)
    const activeImg =
      activeCutoutKey === "custom" && customImageObj
        ? customImageObj
        : loadedImages[activeCutoutKey] || loadedImages.trio;

    const ph = layers.photo;
    if (activeImg) {
      g.save();
      g.fillStyle = pal.frameBg;
      g.fillRect(ph.x - 6, ph.y - 6, ph.w + 12, ph.h + 12);
      drawCoverPhoto(g, activeImg, ph.x, ph.y, ph.w, ph.h);

      // Borde de desgaste de cuarto oscuro
      g.strokeStyle = theme === "chalk" ? "#090909" : "rgba(243,241,235,0.55)";
      g.lineWidth = 1.5;
      g.strokeRect(ph.x, ph.y, ph.w, ph.h);
      g.restore();
    }

    // 4. Tiras de cinta de enmascarar (masking tape V08)
    if (showTape) {
      const drawTape = (tx, ty, rot) => {
        g.save();
        g.translate(tx, ty);
        g.rotate(rot);
        g.fillStyle = "rgba(232, 225, 208, 0.86)";
        g.fillRect(-46, -12, 92, 24);
        g.strokeStyle = "rgba(9, 9, 9, 0.22)";
        g.lineWidth = 1;
        g.strokeRect(-46, -12, 92, 24);
        g.restore();
      };
      drawTape(ph.x + 48, ph.y - 4, -0.09);
      drawTape(ph.x + ph.w - 36, ph.y + ph.h + 2, 0.11);
    }

    // 5. Trazo escultorico impasto rojo diagonal (arrastrable)
    if (showSlash) {
      g.save();
      g.translate(layers.slash.x, layers.slash.y);
      g.rotate(layers.slash.angle);
      const slashCol = theme === "crimson" ? "#090909" : "#D21F2B";
      g.fillStyle = slashCol;
      g.beginPath();
      g.moveTo(-195, -20);
      g.quadraticCurveTo(-20, -32, 195, -10);
      g.lineTo(182, 24);
      g.quadraticCurveTo(10, 14, -204, 18);
      g.closePath();
      g.fill();

      // Crestas secas de cerda
      g.strokeStyle = theme === "crimson" ? "rgba(243,241,235,0.25)" : "rgba(255,190,185,0.32)";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(-170, -8);
      g.lineTo(168, 2);
      g.moveTo(-140, 6);
      g.lineTo(145, 13);
      g.stroke();
      g.restore();
    }

    // 6. Bloque tipografico condensado V08 (arrastrable)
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

    // Barra de eje V08 bajo el titular
    g.fillStyle = pal.accent;
    g.fillRect(layers.text.x, layers.text.y + lines.length * lineH + 10, 44, 4);

    // 7. Barra de censura tactica opcional (arrastrable)
    if (showCensor) {
      g.fillStyle = "#090909";
      g.fillRect(layers.censor.x, layers.censor.y, layers.censor.w, layers.censor.h);
      g.fillStyle = "#F3F1EB";
      g.font = '700 11px "IBM Plex Mono", monospace';
      g.fillText("[ EVIDENCIA INTERVENIDA ]", layers.censor.x + 12, layers.censor.y + 11);
    }

    // 8. Colofon inferior
    g.strokeStyle = pal.ink;
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(44, 732);
    g.lineTo(556, 732);
    g.stroke();

    const subText = (subInput?.value || "PEREIRA · SENTENCE IN CONFLICT").trim().toUpperCase();
    g.fillStyle = pal.ink;
    g.font = '700 11px "IBM Plex Mono", monospace';
    g.textAlign = "left";
    g.fillText(subText, 44, 746);
    g.textAlign = "right";
    g.fillText("[ S I C ] · 2026", 556, 746);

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
    } else if (showSlash && Math.hypot(pt.x - layers.slash.x, pt.y - layers.slash.y) < 120) {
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
  let markupTool = "fault"; // "fault" | "censor"
  let threshold = 52;
  let marks = []; // { type: "fault"|"censor", x0, y0, x1, y1 }
  let drawingMark = null;
  let camRaf = 0;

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
            d[o] = 243;
            d[o + 1] = 241;
            d[o + 2] = 235;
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
      ctx.fillStyle = "#F3F1EB";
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
            hd[i] = 243;
            hd[i + 1] = 241;
            hd[i + 2] = 235;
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

    // Dibujar marcas de intervencion trazadas directamente por el usuario
    const allMarks = drawingMark ? [...marks, drawingMark] : marks;
    allMarks.forEach((mk) => {
      if (mk.type === "fault") {
        ctx.strokeStyle = "#D21F2B";
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(mk.x0, mk.y0);
        ctx.lineTo(mk.x1, mk.y1);
        ctx.stroke();
      } else {
        const rx = Math.min(mk.x0, mk.x1);
        const ry = Math.min(mk.y0, mk.y1);
        const rw = Math.max(24, Math.abs(mk.x1 - mk.x0));
        const rh = Math.max(22, Math.abs(mk.y1 - mk.y0));
        ctx.fillStyle = "#090909";
        ctx.fillRect(rx, ry, rw, rh);
        ctx.strokeStyle = "#F3F1EB";
        ctx.lineWidth = 1;
        ctx.strokeRect(rx, ry, rw, rh);
      }
    });

    // Sello tecnico discreto
    ctx.fillStyle = "rgba(9, 9, 9, 0.82)";
    ctx.fillRect(16, H - 36, 290, 22);
    ctx.fillStyle = "#F3F1EB";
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
    drawingMark = { type: markupTool, x0: pt.x, y0: pt.y, x1: pt.x + 8, y1: pt.y + 8 };
    canvas.setPointerCapture?.(e.pointerId);
    renderDevelopedFrame();
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!drawingMark) return;
    const pt = getCanvasPt(e);
    drawingMark.x1 = pt.x;
    drawingMark.y1 = pt.y;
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
