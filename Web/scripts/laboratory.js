// Motor interactivo de El Laboratorio de [SIC] (Sentence In Conflict).
// 01. Colisionador de Materia (fisica 2D, hilos de tension, arrastrar/lanzar e inyeccion)
// 02. Radio de Onda Corta con pistas reales de media.releven.cc + estatica analogica Web Audio + osciloscopio
// 03. Prensa de Conflicto (Oraculo semantico de [SIC] + Generador de Afiche PNG 900x1200)
// 04. Cuarto Oscuro (4 filtros litograficos en vivo sobre camara local o fotografia de tarima + captura PNG)

import { TRACK_ENVELOPES } from "./audio-envelopes.js";
import { createThreeBandAnalyzer, createSicSfx } from "./audio-reactive.js";

const qs = (sel, scope = document) => scope.querySelector(sel);
const qsa = (sel, scope = document) => Array.from(scope.querySelectorAll(sel));
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

const sfx = createSicSfx();

function emitLabPulse(power = 0.85, label = "") {
  window.dispatchEvent(new CustomEvent("sic:lab-pulse", { detail: { power, label } }));
}

function formatTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return "00:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/* ==========================================================================
   NAVEGACION POR SECCION (sincroniza barra superior y camara 3D)
   ========================================================================== */
function initSectionSync() {
  const sections = ["materia", "radio", "prensa", "espejo"]
    .map((id) => qs(`#${id}`))
    .filter(Boolean);
  const navLinks = qsa("[data-nav-target]");
  if (!sections.length) return;

  const setSection = (id) => {
    document.body.dataset.labSection = id;
    navLinks.forEach((a) => a.classList.toggle("is-active", a.dataset.navTarget === id));
    window.dispatchEvent(new CustomEvent("sic:lab-section", { detail: { id } }));
  };

  const io = new IntersectionObserver(
    (entries) => {
      const top = entries
        .filter((e) => e.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (top?.target?.id) setSection(top.target.id);
    },
    { threshold: [0.22, 0.45, 0.65], rootMargin: "-14% 0px -36% 0px" }
  );
  sections.forEach((s) => io.observe(s));
  setSection("materia");
}

/* ==========================================================================
   01. COLISIONADOR DE MATERIA (FISICA REAL EN CANVAS + HILOS DE TENSION)
   ========================================================================== */
function initCollider() {
  const canvas = qs("#collider-canvas");
  const statusEl = qs("#collider-status");
  const countEl = qs("#collider-count");
  const modeBtns = qsa("[data-physics-mode]");
  const injectForm = qs("#collider-inject-form");
  const wordInput = qs("#collider-word-input");
  const shakeBtn = qs("#collider-shake");
  const resetBtn = qs("#collider-reset");
  if (!canvas) return;

  const ctx = canvas.getContext("2d");
  const W = canvas.width;
  const H = canvas.height;

  const BASE_WORDS = [
    { text: "CONFLICTO", accent: true },
    { text: "TENSIÓN", accent: false },
    { text: "BERMELLÓN", accent: true },
    { text: "RUIDO", accent: false },
    { text: "SILENCIO", accent: false },
    { text: "AL REVÉS", accent: false },
    { text: "AMBIGUOUS", accent: true },
    { text: "PEREIRA", accent: false },
    { text: "FRACTURA", accent: false },
    { text: "IMPACTO", accent: true },
    { text: "CENIZA", accent: false },
    { text: "PULSO", accent: false },
    { text: "VERDAD", accent: false },
    { text: "SIN FILTRO", accent: true },
  ];

  let physicsMode = "gravity"; // "gravity" | "zero" | "vortex"
  let bodies = [];
  let shockwaves = [];
  let draggedBody = null;
  let dragOffsetX = 0;
  let dragOffsetY = 0;
  let lastPtrX = 0;
  let lastPtrY = 0;
  let ptrX = -999;
  let ptrY = -999;
  let ptrInside = false;
  let inView = true;

  const makeBody = (text, accent = false, spawnX = null, spawnY = null) => {
    const clean = text.toUpperCase().slice(0, 22);
    ctx.font = '700 22px "Anton", Impact, sans-serif';
    const textW = ctx.measureText(clean).width;
    const bw = clamp(textW + 38, 108, 260);
    const bh = 46;
    return {
      text: clean,
      accent,
      w: bw,
      h: bh,
      x: spawnX ?? (90 + Math.random() * (W - 180)),
      y: spawnY ?? (64 + Math.random() * (H * 0.45)),
      vx: (Math.random() - 0.5) * 4.5,
      vy: (Math.random() - 0.5) * 2.5,
      angle: (Math.random() - 0.5) * 0.16,
      angVel: (Math.random() - 0.5) * 0.014,
      hot: 0,
    };
  };

  const syncCount = () => {
    if (countEl) {
      const modeLabel =
        physicsMode === "gravity"
          ? "GRAVEDAD"
          : physicsMode === "zero"
            ? "ÓRBITA CERO"
            : "VÓRTICE";
      countEl.textContent = `${bodies.length} BLOQUES · ${modeLabel}`;
    }
  };

  const seedBodies = () => {
    bodies = BASE_WORDS.map((item, i) => {
      const col = i % 5;
      const row = Math.floor(i / 5);
      return makeBody(
        item.text,
        item.accent,
        140 + col * 210 + (Math.random() - 0.5) * 35,
        85 + row * 95 + (Math.random() - 0.5) * 20
      );
    });
    syncCount();
  };

  const triggerShockwave = (cx, cy, power = 13) => {
    shockwaves.push({ x: cx, y: cy, r: 16, maxR: 340, alpha: 0.95 });
    bodies.forEach((b) => {
      const dx = b.x - cx;
      const dy = b.y - cy;
      const d = Math.max(24, Math.hypot(dx, dy));
      const f = clamp(1 - d / 380, 0.15, 1) * power;
      b.vx += (dx / d) * f;
      b.vy += (dy / d) * f - (physicsMode === "gravity" ? 3.5 : 0);
      b.angVel += (Math.random() - 0.5) * 0.09;
      b.hot = 1;
    });
    sfx.playImpact(0.85);
    emitLabPulse(0.9, "Onda de choque registrada en el colisionador");
  };

  const getCanvasPoint = (e) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / Math.max(rect.width, 1)) * W,
      y: ((e.clientY - rect.top) / Math.max(rect.height, 1)) * H,
    };
  };

  const findBodyAt = (x, y) => {
    for (let i = bodies.length - 1; i >= 0; i -= 1) {
      const b = bodies[i];
      if (Math.abs(x - b.x) <= b.w * 0.52 && Math.abs(y - b.y) <= b.h * 0.56) {
        return b;
      }
    }
    return null;
  };

  canvas.addEventListener("pointerdown", (e) => {
    const pt = getCanvasPoint(e);
    ptrX = pt.x;
    ptrY = pt.y;
    lastPtrX = pt.x;
    lastPtrY = pt.y;
    const hit = findBodyAt(pt.x, pt.y);
    if (hit) {
      draggedBody = hit;
      dragOffsetX = hit.x - pt.x;
      dragOffsetY = hit.y - pt.y;
      hit.hot = 1;
      canvas.setPointerCapture?.(e.pointerId);
      if (statusEl) statusEl.textContent = `Bloque capturado: ${hit.text} — arrastra y suelta para lanzar`;
      sfx.playScrape(0.6);
    } else {
      triggerShockwave(pt.x, pt.y, 14);
      if (statusEl) statusEl.textContent = "Onda expansiva detonada sobre el campo de tensión";
    }
  });

  canvas.addEventListener("pointermove", (e) => {
    const pt = getCanvasPoint(e);
    ptrInside = true;
    if (draggedBody) {
      draggedBody.x = clamp(pt.x + dragOffsetX, draggedBody.w * 0.5, W - draggedBody.w * 0.5);
      draggedBody.y = clamp(pt.y + dragOffsetY, draggedBody.h * 0.5, H - draggedBody.h * 0.5);
      draggedBody.vx = clamp((pt.x - lastPtrX) * 0.72, -24, 24);
      draggedBody.vy = clamp((pt.y - lastPtrY) * 0.72, -24, 24);
      draggedBody.hot = 1;
    }
    lastPtrX = pt.x;
    lastPtrY = pt.y;
    ptrX = pt.x;
    ptrY = pt.y;
  });

  const releaseDrag = () => {
    if (draggedBody) {
      if (statusEl) statusEl.textContent = `Bloque lanzado: ${draggedBody.text}`;
      emitLabPulse(0.65);
      draggedBody = null;
    }
  };
  canvas.addEventListener("pointerup", releaseDrag);
  canvas.addEventListener("pointercancel", releaseDrag);
  canvas.addEventListener("pointerleave", () => {
    ptrInside = false;
    releaseDrag();
  });

  modeBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      physicsMode = btn.dataset.physicsMode || "gravity";
      modeBtns.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      syncCount();
      if (statusEl) {
        const msg = {
          gravity: "Gravedad activa — los bloques caen y rebotan en el bastidor",
          zero: "Órbita cero — flotación libre con hilos de tensión bermellón",
          vortex: "Vórtice central — atracción orbital de alta fricción",
        };
        statusEl.textContent = msg[physicsMode] || "Modo físico actualizado";
      }
      emitLabPulse(0.7);
    });
  });

  injectForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    const raw = (wordInput?.value || "").trim();
    if (!raw) return;
    if (bodies.length >= 26) bodies.shift();
    const nb = makeBody(raw, true, W * 0.5 + (Math.random() - 0.5) * 140, 56);
    nb.vy = 4.5;
    nb.hot = 1;
    bodies.push(nb);
    if (wordInput) wordInput.value = "";
    syncCount();
    triggerShockwave(nb.x, nb.y + 20, 8);
    if (statusEl) statusEl.textContent = `Palabra inyectada en el campo: ${nb.text}`;
  });

  shakeBtn?.addEventListener("click", () => {
    triggerShockwave(W * 0.5, H * 0.52, 16);
    if (statusEl) statusEl.textContent = "Onda de choque central aplicada";
  });

  resetBtn?.addEventListener("click", () => {
    seedBodies();
    if (statusEl) statusEl.textContent = "Colisionador restablecido con los 14 conceptos base";
  });

  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(
      (entries) => {
        inView = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.05 }
    );
    io.observe(canvas);
  }

  const stepAndDraw = () => {
    requestAnimationFrame(stepAndDraw);
    if (!inView || document.hidden) return;

    // Fisica de cuerpos
    for (let i = 0; i < bodies.length; i += 1) {
      const b = bodies[i];
      b.hot = Math.max(0, b.hot - 0.025);
      if (b === draggedBody) continue;

      if (physicsMode === "gravity") {
        b.vy += 0.36;
      } else if (physicsMode === "vortex") {
        const dx = W * 0.5 - b.x;
        const dy = H * 0.5 - b.y;
        const dist = Math.max(30, Math.hypot(dx, dy));
        b.vx += (dx / dist) * 0.32 - (dy / dist) * 0.24;
        b.vy += (dy / dist) * 0.32 + (dx / dist) * 0.24;
      } else {
        b.vx += Math.sin(performance.now() * 0.0008 + i) * 0.03;
        b.vy += Math.cos(performance.now() * 0.0007 + i * 1.3) * 0.03;
      }

      if (ptrInside && !draggedBody) {
        const dx = b.x - ptrX;
        const dy = b.y - ptrY;
        const dist = Math.hypot(dx, dy);
        if (dist > 4 && dist < 175) {
          const push = (1 - dist / 175) * 0.85;
          b.vx += (dx / dist) * push;
          b.vy += (dy / dist) * push;
          b.hot = Math.max(b.hot, push * 0.9);
        }
      }

      b.vx *= physicsMode === "zero" ? 0.988 : 0.982;
      b.vy *= physicsMode === "zero" ? 0.988 : 0.986;
      b.angVel *= 0.96;

      b.x += b.vx;
      b.y += b.vy;
      b.angle = clamp(b.angle + b.angVel, -0.42, 0.42);
      b.angle *= 0.992;

      const hw = b.w * 0.5;
      const hh = b.h * 0.5;
      if (b.x < hw + 10) {
        b.x = hw + 10;
        b.vx = Math.abs(b.vx) * 0.72;
      } else if (b.x > W - hw - 10) {
        b.x = W - hw - 10;
        b.vx = -Math.abs(b.vx) * 0.72;
      }
      if (b.y < hh + 10) {
        b.y = hh + 10;
        b.vy = Math.abs(b.vy) * 0.65;
      } else if (b.y > H - hh - 10) {
        b.y = H - hh - 10;
        b.vy = -Math.abs(b.vy) * 0.52;
        b.vx *= 0.92;
      }
    }

    // Colisiones elastico-rigidas AABB suaves entre bloques
    for (let i = 0; i < bodies.length; i += 1) {
      const a = bodies[i];
      for (let j = i + 1; j < bodies.length; j += 1) {
        const b = bodies[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const overlapX = (a.w + b.w) * 0.5 - Math.abs(dx);
        const overlapY = (a.h + b.h) * 0.5 - Math.abs(dy);
        if (overlapX > 0 && overlapY > 0) {
          if (overlapX < overlapY) {
            const sign = dx >= 0 ? 1 : -1;
            const shift = overlapX * 0.52;
            if (a !== draggedBody) a.x -= sign * shift;
            if (b !== draggedBody) b.x += sign * shift;
            const avg = (a.vx + b.vx) * 0.5;
            a.vx = avg - sign * 0.9;
            b.vx = avg + sign * 0.9;
          } else {
            const sign = dy >= 0 ? 1 : -1;
            const shift = overlapY * 0.52;
            if (a !== draggedBody) a.y -= sign * shift;
            if (b !== draggedBody) b.y += sign * shift;
            const avg = (a.vy + b.vy) * 0.5;
            a.vy = avg - sign * 0.85;
            b.vy = avg + sign * 0.85;
          }
        }
      }
    }

    // Renderizado brutalista de alta nitidez
    ctx.fillStyle = "#090807";
    ctx.fillRect(0, 0, W, H);

    // Reticula tecnica de taller
    ctx.strokeStyle = "rgba(243, 241, 235, 0.05)";
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 0; y < H; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    // Hilos rojos de tension entre bloques cercanos
    for (let i = 0; i < bodies.length; i += 1) {
      for (let j = i + 1; j < bodies.length; j += 1) {
        const d = Math.hypot(bodies[i].x - bodies[j].x, bodies[i].y - bodies[j].y);
        if (d < 210) {
          const alpha = (1 - d / 210) * 0.42;
          ctx.strokeStyle = `rgba(187, 6, 3, ${alpha.toFixed(3)})`;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(bodies[i].x, bodies[i].y);
          ctx.lineTo(bodies[j].x, bodies[j].y);
          ctx.stroke();
        }
      }
    }

    // Ondas expansivas
    shockwaves = shockwaves.filter((sw) => sw.alpha > 0.03);
    shockwaves.forEach((sw) => {
      sw.r += 11;
      sw.alpha *= 0.91;
      ctx.strokeStyle = `rgba(187, 6, 3, ${sw.alpha.toFixed(3)})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Bloques tipograficos
    bodies.forEach((b) => {
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);

      const isHot = b.hot > 0.25 || b === draggedBody;
      ctx.fillStyle = b.accent ? "#bb0603" : isHot ? "#f3f1eb" : "#181513";
      ctx.strokeStyle = isHot ? "#f3f1eb" : b.accent ? "#f3f1eb" : "#49443e";
      ctx.lineWidth = isHot ? 2 : 1.25;
      ctx.fillRect(-b.w * 0.5, -b.h * 0.5, b.w, b.h);
      ctx.strokeRect(-b.w * 0.5, -b.h * 0.5, b.w, b.h);

      ctx.fillStyle = b.accent ? "#f3f1eb" : isHot ? "#0a0908" : "#f3f1eb";
      ctx.font = '700 22px "Anton", Impact, sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(b.text, 0, 1);
      ctx.restore();
    });
  };

  seedBodies();
  requestAnimationFrame(stepAndDraw);
}

/* ==========================================================================
   02. RADIO DE ONDA CORTA CON PISTAS REALES DE [SIC] + OSCILOSCOPIO
   ========================================================================== */
function initShortwaveRadio() {
  const dial = qs("#radio-dial");
  const freqEl = qs("#radio-freq-value");
  const powerBtn = qs("#radio-power-btn");
  const staticBtn = qs("#radio-static-btn");
  const scopeCanvas = qs("#radio-scope-canvas");
  const lockBadge = qs("#radio-lock-badge");
  const strengthEl = qs("#radio-strength-label");
  const markersEl = qs("#radio-markers");
  const cardsEl = qs("#radio-station-cards");
  const coverEl = qs("#radio-cover");
  const metaEl = qs("#radio-station-meta");
  const titleEl = qs("#radio-station-title");
  const copyEl = qs("#radio-station-copy");
  const timeEl = qs("#radio-time");
  const speedBtns = qsa("[data-tape-speed]");
  if (!dial || !scopeCanvas) return;

  const STATIONS = [
    {
      freq: 90.4,
      tolerance: 1.1,
      code: "90.4 MHz · EP 2018",
      title: "AL REVÉS — CINTA DE ORIGEN",
      copy: "Primera placa grabada en Risaralda: distorsión grunge cruda e inversión de sentido.",
      cover: "./assets/v17/cover-al-reves-360.webp",
      audioUrl: "https://media.releven.cc/bands/sic/audio/2026/10/f5861271d3ae05b0fe652758f5f0866b.wav",
      pitch: 146,
    },
    {
      freq: 94.2,
      tolerance: 1.1,
      code: "94.2 MHz · LP 2024",
      title: "DESDE QUE EL SOL BRILLA",
      copy: "Obra central del trío: dinámicas de silencio a estallido y claridad expuesta.",
      cover: "./assets/v17/cover-desde-sol-360.webp",
      audioUrl: "https://media.releven.cc/bands/sic/audio/2026/10/69e1f89d1eb2dbc236866450723243a3.wav",
      pitch: 174,
    },
    {
      freq: 98.8,
      tolerance: 1.1,
      code: "98.8 MHz · MOTOR DE BATERÍA",
      title: "ANIMAL — ATAQUE FRONTAL",
      copy: "Tarola seca de Juan Pablo Hurtado y contrapunto sísmico sobre la mezcla.",
      cover: "./assets/v17/live-juan-ataque-760.webp",
      audioUrl: "https://media.releven.cc/bands/sic/audio/2026/10/3e4bcbf49346fba93a08144a5b50729a.wav",
      pitch: 204,
    },
    {
      freq: 102.6,
      tolerance: 1.2,
      code: "102.6 MHz · SEÑAL PRINCIPAL 2025",
      title: "MSS WHITE — CINTA DE ESTUDIO",
      copy: "Verdad cruda, sombra y pulso contenido llevado del estudio a la tarima sin artificios.",
      cover: "./assets/v17/cover-mss-white-360.webp",
      audioUrl: "https://media.releven.cc/bands/sic/audio/2026/10/d59f1567730375188b8f497875b6c5b6.wav",
      pitch: 232,
    },
    {
      freq: 106.6,
      tolerance: 1.0,
      code: "106.6 MHz · FRECUENCIA OCULTA",
      title: "CANAL ROJO · UROBOROS / AMBIGUOUS",
      copy: "Transmisión interceptada rumbo a la nueva etapa Ambiguous: ciclo cerrado y bajo denso.",
      cover: "./assets/v17/cover-ambiguous-360.webp",
      audioUrl: "https://media.releven.cc/bands/sic/audio/2026/10/8e8cfe02bba540d6fc35ed88c6e782a6.wav",
      pitch: 278,
    },
  ];

  const audio = new Audio();
  audio.preload = "none";
  audio.loop = true;
  const analyzer = createThreeBandAnalyzer(audio, TRACK_ENVELOPES);

  let radioOn = false;
  let staticEnabled = true;
  let tapeSpeed = 1.0;
  let activeStation = STATIONS[3];
  let currentCloseness = 1;

  // Sintetizador analogico Web Audio para el colchon de estatica y portadora de onda corta
  let synthCtx = null;
  let noiseGain = null;
  let humGain = null;
  let carrierOsc = null;
  let carrierGain = null;

  const initRadioSynth = () => {
    if (synthCtx) {
      if (synthCtx.state === "suspended") synthCtx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    synthCtx = new AC();

    const noiseBuf = synthCtx.createBuffer(1, synthCtx.sampleRate * 2, synthCtx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * 0.65;
    }
    const noiseSrc = synthCtx.createBufferSource();
    noiseSrc.buffer = noiseBuf;
    noiseSrc.loop = true;

    const bp = synthCtx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 1450;
    bp.Q.value = 0.9;

    noiseGain = synthCtx.createGain();
    noiseGain.gain.value = 0.001;

    const humOsc = synthCtx.createOscillator();
    humOsc.type = "sine";
    humOsc.frequency.value = 58;
    humGain = synthCtx.createGain();
    humGain.gain.value = 0.001;

    carrierOsc = synthCtx.createOscillator();
    carrierOsc.type = "triangle";
    carrierOsc.frequency.value = 232;
    carrierGain = synthCtx.createGain();
    carrierGain.gain.value = 0.001;

    noiseSrc.connect(bp);
    bp.connect(noiseGain);
    noiseGain.connect(synthCtx.destination);
    humOsc.connect(humGain);
    humGain.connect(synthCtx.destination);
    carrierOsc.connect(carrierGain);
    carrierGain.connect(synthCtx.destination);

    noiseSrc.start();
    humOsc.start();
    carrierOsc.start();
  };

  // Construir marcadores y tarjetas de estaciones
  const markerNodes = [];
  const cardNodes = [];
  STATIONS.forEach((st) => {
    if (markersEl) {
      const m = document.createElement("span");
      m.className = "lab-dial-marker";
      m.style.left = `${((st.freq - 88) / 20) * 100}%`;
      m.textContent = st.freq.toFixed(1);
      m.dataset.freq = String(st.freq);
      markersEl.appendChild(m);
      markerNodes.push(m);
    }
    if (cardsEl) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "lab-station-btn";
      btn.dataset.freq = String(st.freq);
      btn.innerHTML = `<span>${st.code}</span><strong>${st.title}</strong><small>${st.copy}</small>`;
      btn.addEventListener("click", () => {
        dial.value = st.freq.toFixed(1);
        updateTuning(true);
      });
      cardsEl.appendChild(btn);
      cardNodes.push(btn);
    }
  });

  const findNearest = (freq) => {
    let best = STATIONS[0];
    let minD = Infinity;
    STATIONS.forEach((s) => {
      const d = Math.abs(s.freq - freq);
      if (d < minD) {
        minD = d;
        best = s;
      }
    });
    const closeness = clamp(1 - minD / best.tolerance, 0, 1);
    return { station: best, closeness };
  };

  const syncAudioMix = () => {
    if (!radioOn) {
      if (synthCtx && noiseGain && humGain && carrierGain) {
        const t = synthCtx.currentTime;
        noiseGain.gain.setTargetAtTime(0.0001, t, 0.06);
        humGain.gain.setTargetAtTime(0.0001, t, 0.06);
        carrierGain.gain.setTargetAtTime(0.0001, t, 0.06);
      }
      audio.volume = 0;
      return;
    }

    audio.playbackRate = tapeSpeed;
    const trackVol = currentCloseness > 0.18 ? clamp(currentCloseness * 0.92, 0.05, 0.92) : 0.02;
    audio.volume = trackVol;

    if (synthCtx && noiseGain && humGain && carrierGain && carrierOsc) {
      const t = synthCtx.currentTime;
      const staticLvl = staticEnabled ? (0.14 - currentCloseness * 0.12) : 0.0001;
      noiseGain.gain.setTargetAtTime(Math.max(0.0001, staticLvl), t, 0.07);
      humGain.gain.setTargetAtTime(staticEnabled ? 0.028 : 0.0001, t, 0.09);
      const whistle = staticEnabled && currentCloseness > 0.1 && currentCloseness < 0.78 ? 0.024 * (1 - currentCloseness) : 0.0001;
      carrierOsc.frequency.setTargetAtTime(activeStation.pitch + (1 - currentCloseness) * 180, t, 0.08);
      carrierGain.gain.setTargetAtTime(whistle, t, 0.08);
    }
  };

  const updateTuning = (fromStationClick = false) => {
    const freq = Number(dial.value);
    if (freqEl) freqEl.textContent = freq.toFixed(1);
    const { station, closeness } = findNearest(freq);
    currentCloseness = closeness;

    const locked = closeness >= 0.28;
    if (lockBadge) {
      lockBadge.textContent = !radioOn
        ? "RADIO EN ESPERA"
        : locked
          ? `SEÑAL FIJADA · ${station.freq.toFixed(1)} MHz`
          : "INTERFERENCIA / ESTÁTICA";
      lockBadge.classList.toggle("is-locked", radioOn && locked);
    }
    if (strengthEl) {
      strengthEl.textContent = `BLOQUEO: ${Math.round(closeness * 100)}%`;
    }

    markerNodes.forEach((m) => m.classList.toggle("is-active", locked && Number(m.dataset.freq) === station.freq));
    cardNodes.forEach((c) => c.classList.toggle("is-active", locked && Number(c.dataset.freq) === station.freq));

    if (locked || fromStationClick) {
      const changedTrack = activeStation.audioUrl !== station.audioUrl;
      activeStation = station;
      if (coverEl) coverEl.src = station.cover;
      if (metaEl) metaEl.textContent = station.code;
      if (titleEl) titleEl.textContent = station.title;
      if (copyEl) copyEl.textContent = station.copy;
      if (changedTrack || audio.src !== station.audioUrl) {
        audio.src = station.audioUrl;
        analyzer.setTrack(station.audioUrl);
        if (radioOn) {
          audio.play().catch(() => {});
        }
      }
      if (fromStationClick) {
        emitLabPulse(0.75, `Sintonía fijada: ${station.title}`);
      }
    } else {
      if (metaEl) metaEl.textContent = `${freq.toFixed(1)} MHz · SIN BLOQUEO`;
      if (titleEl) titleEl.textContent = "ESTÁTICA ANALÓGICA DOMINANTE";
      if (copyEl) copyEl.textContent = "Desliza el dial hacia una de las cinco marcas rojas para interceptar la señal de [SIC].";
    }

    syncAudioMix();
  };

  powerBtn?.addEventListener("click", () => {
    radioOn = !radioOn;
    powerBtn.setAttribute("aria-pressed", String(radioOn));
    powerBtn.textContent = radioOn ? "Apagar Radio" : "Encender Radio";
    document.documentElement.dataset.signal = radioOn ? "active" : "silence";
    sfx.setEnabled(radioOn);

    if (radioOn) {
      initRadioSynth();
      analyzer.resumeIfNeeded();
      if (audio.src !== activeStation.audioUrl) {
        audio.src = activeStation.audioUrl;
        analyzer.setTrack(activeStation.audioUrl);
      }
      audio.play().catch(() => {});
      emitLabPulse(1.0, `Radio activa en ${Number(dial.value).toFixed(1)} MHz`);
    } else {
      audio.pause();
      window.dispatchEvent(new CustomEvent("sic:lab-audio", { detail: { playing: false, level: 0, low: 0 } }));
    }
    updateTuning(false);
  });

  staticBtn?.addEventListener("click", () => {
    staticEnabled = !staticEnabled;
    staticBtn.setAttribute("aria-pressed", String(staticEnabled));
    staticBtn.textContent = staticEnabled ? "Estática: Activa" : "Estática: Limpia";
    syncAudioMix();
  });

  speedBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      tapeSpeed = Number(btn.dataset.tapeSpeed || 1);
      speedBtns.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      audio.playbackRate = tapeSpeed;
      emitLabPulse(0.6);
    });
  });

  dial.addEventListener("input", () => updateTuning(false));

  // Osciloscopio + barras espectrales en vivo (pausado fuera de viewport)
  const scopeCtx = scopeCanvas.getContext("2d");
  const SW = scopeCanvas.width;
  const SH = scopeCanvas.height;
  let lastScopeT = performance.now();
  let scopeInView = false;

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(
      (entries) => {
        scopeInView = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.05 }
    ).observe(scopeCanvas);
  } else {
    scopeInView = true;
  }

  const drawScope = (now) => {
    requestAnimationFrame(drawScope);
    if (document.hidden || (!scopeInView && !radioOn)) return;
    const dt = Math.min(0.05, Math.max(0.008, (now - lastScopeT) / 1000));
    lastScopeT = now;

    const bands = radioOn ? analyzer.sample(dt) : { playing: false, low: 0, mid: 0, high: 0, transient: 0, level: 0 };
    if (radioOn) {
      window.dispatchEvent(new CustomEvent("sic:lab-audio", { detail: bands }));
      if (timeEl) {
        const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
        timeEl.textContent = `${formatTime(audio.currentTime || 0)} / ${dur ? formatTime(dur) : "LIVE"}`;
      }
    }
    if (!scopeInView) return;

    scopeCtx.fillStyle = "#080706";
    scopeCtx.fillRect(0, 0, SW, SH);

    // Lineas de referencia
    scopeCtx.strokeStyle = "rgba(243, 241, 235, 0.08)";
    scopeCtx.lineWidth = 1;
    scopeCtx.beginPath();
    scopeCtx.moveTo(0, SH * 0.5);
    scopeCtx.lineTo(SW, SH * 0.5);
    scopeCtx.stroke();

    // 32 barras espectrales al fondo
    const barCount = 32;
    const slot = SW / barCount;
    for (let i = 0; i < barCount; i += 1) {
      const ratio = i / barCount;
      const bandVal = ratio < 0.33 ? bands.low : ratio < 0.68 ? bands.mid : bands.high;
      const noiseJitter = radioOn && staticEnabled ? (1 - currentCloseness) * (0.12 + Math.random() * 0.25) : 0;
      const idleWave = 0.06 + Math.abs(Math.sin(now * 0.002 + i * 0.4)) * 0.08;
      const hNorm = radioOn
        ? clamp(bandVal * (0.65 + Math.sin(now * 0.012 + i * 0.7) * 0.28) + noiseJitter, 0.05, 0.95)
        : idleWave;
      const bh = hNorm * (SH - 24);
      scopeCtx.fillStyle = currentCloseness > 0.28 && radioOn ? "rgba(187, 6, 3, 0.42)" : "rgba(243, 241, 235, 0.16)";
      scopeCtx.fillRect(i * slot + 3, SH - bh, slot - 6, bh);
    }

    // Trazo principal del osciloscopio
    scopeCtx.beginPath();
    scopeCtx.lineWidth = 2.2;
    scopeCtx.strokeStyle = radioOn && currentCloseness > 0.28 ? "#f3f1eb" : "#bb0603";
    const amp = radioOn ? 18 + bands.level * 48 : 8;
    const staticAmp = radioOn && staticEnabled ? (1 - currentCloseness) * 28 : 2;
    for (let x = 0; x <= SW; x += 6) {
      const t = x / SW;
      const sine =
        Math.sin(t * 18 + now * 0.008 * tapeSpeed) * amp * 0.6 +
        Math.sin(t * 42 - now * 0.014) * amp * 0.28 * (0.4 + bands.mid);
      const jitter = (Math.random() - 0.5) * staticAmp;
      const y = SH * 0.5 + sine + jitter;
      if (x === 0) scopeCtx.moveTo(x, y);
      else scopeCtx.lineTo(x, y);
    }
    scopeCtx.stroke();
  };

  updateTuning(false);
  requestAnimationFrame(drawScope);
}

/* ==========================================================================
   03. PRENSA DE CONFLICTO (ORACULO + GENERADOR DE AFICHE PNG 900x1200)
   ========================================================================== */
function initConflictPress() {
  // --- Oraculo ---
  const oracleForm = qs("#oracle-form");
  const oracleInput = qs("#oracle-input");
  const oracleLog = qs("#oracle-log");
  const chips = qsa("[data-oracle-prompt]");

  const ORACLE_RULES = [
    {
      keys: ["ambiguous", "etapa", "nuevo", "futuro", "proximo", "siguiente"],
      replies: [
        "AMBIGUOUS NO CIERRA LA PREGUNTA: LA DEJA ABIERTA EN TARIMA CON GUITARRAS MÁS DENSAS Y SILENCIOS CORTANTES.",
        "LA PRÓXIMA ETAPA DE [SIC] NACE EN EL BORDE DONDE UNA MISMA FRASE DICE DOS VERDADES OPUESTAS.",
      ],
    },
    {
      keys: ["integrante", "integrantes", "miembro", "juan", "francisco", "daniel", "trio", "banda"],
      replies: [
        "TRES FUERZAS CON EL MISMO PESO: JUAN PABLO HURTADO EN BATERÍA, FRANCISCO VALENCIA EN BAJO DE CINCO CUERDAS Y DANIEL CASTAÑEDA EN VOZ Y GUITARRA.",
        "EN [SIC] NO HAY ACOMPAÑAMIENTO: BATERÍA FRONTAL, BAJO SÍSMICO Y GUITARRA AL FILO DEL ACOPLE SOSTIENEN EL MISMO CONFLICTO.",
      ],
    },
    {
      keys: ["pereira", "origen", "risaralda", "historia", "al reves", "2018"],
      replies: [
        "NACIDA EN PEREIRA CON EL EP 'AL REVÉS' (2018), LA BANDA CONVIRTIÓ LA CRUDEZA GRUNGE EN UN ARCHIVO SONORO VIVO.",
        "DESDE RISARALDA HASTA 'DESDE QUE EL SOL BRILLA' (2024) Y 'MSS WHITE' (2025): ROCK ALTERNATIVO SIN MAQUILLAJE.",
      ],
    },
    {
      keys: ["verdad", "ruido", "silencio", "conflicto", "herida", "mss", "sol"],
      replies: [
        "UNA IDEA NO PESA HASTA QUE TOCA ALGO. EL RUIDO NO TAPA LA VERDAD: LA OBLIGA A MOSTRAR SU GRIETA.",
        "ENTRE 'ASÍ' Y 'MSS WHITE' EL SILENCIO NO ES PAUSA; ES TENSIÓN ACUMULADA ANTES DEL GOLPE DE TAROLA.",
      ],
    },
  ];

  const appendOracle = (who, text, isOracle = true) => {
    if (!oracleLog) return;
    const item = document.createElement("div");
    item.className = `lab-oracle-entry ${isOracle ? "is-oracle" : "is-user"}`;
    const strong = document.createElement("strong");
    strong.textContent = who;
    const p = document.createElement("p");
    p.textContent = text;
    item.appendChild(strong);
    item.appendChild(p);
    oracleLog.appendChild(item);
    oracleLog.scrollTop = oracleLog.scrollHeight;
  };

  const askOracle = (prompt) => {
    const clean = prompt.trim();
    if (!clean) return;
    appendOracle("VISITANTE", clean.toUpperCase(), false);
    const lower = clean.toLowerCase();
    let pool = [
      "LA SENTENCIA SIGUE EN CONFLICTO. PREGUNTA POR AMBIGUOUS, PEREIRA, LOS INTEGRANTES O LA VERDAD.",
      "[SIC] CITA LA CONTRADICCIÓN AL PIE DE LA LETRA: NINGUNA RESPUESTA SALE LIMPIA DEL CUARTO OSCURO.",
    ];
    ORACLE_RULES.forEach((rule) => {
      if (rule.keys.some((k) => lower.includes(k))) {
        pool = pool.concat(rule.replies);
      }
    });
    const answer = pool[Math.floor(Math.random() * pool.length)];
    appendOracle("ORÁCULO [SIC]", answer, true);
    sfx.playScrape(0.65);
    emitLabPulse(0.75, "Respuesta emitida por el Oráculo de [SIC]");
  };

  if (oracleLog) {
    appendOracle("SISTEMA [SIC]", "ARCHIVO SEMÁNTICO CONECTADO · PEREIRA. FORMULA UNA CONSULTA O PULSA UN ATALAYA.", true);
  }

  oracleForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!oracleInput) return;
    askOracle(oracleInput.value);
    oracleInput.value = "";
  });

  chips.forEach((chip) => {
    chip.addEventListener("click", () => {
      askOracle(chip.dataset.oraclePrompt || chip.textContent || "");
    });
  });

  // --- Prensa Tipografica (Afiche PNG 900x1200) ---
  const posterCanvas = qs("#poster-canvas");
  const textInput = qs("#poster-text-input");
  const subInput = qs("#poster-sub-input");
  const styleBtns = qsa("[data-poster-style]");
  const redactBtn = qs("#poster-redact-toggle");
  const sampleBtn = qs("#poster-sample-btn");
  const downloadBtn = qs("#poster-download-btn");
  const posterStatus = qs("#poster-status");
  if (!posterCanvas) return;

  const pCtx = posterCanvas.getContext("2d");
  const SAMPLES = [
    "UNA IDEA NO PESA HASTA QUE ROMPE EL SILENCIO.",
    "ROCK EN TENSIÓN. SIN FILTRO. PEREIRA EN VIVO.",
    "LO QUE NO SE CORRIGE SE CITA AL PIE DE LA LETRA [SIC].",
    "ENTRE EL RUIDO Y LA GRIETA PERMANECE LA VERDAD.",
    "TRES FUERZAS EN ESCENA. UN MISMO CONFLICTO.",
  ];

  let posterStyle = "crudo"; // "crudo" | "expediente" | "bermellon"
  let redactActive = false;
  let sampleIdx = 0;

  const wrapLines = (ctx, text, maxWidth) => {
    const words = text.split(/\s+/).filter(Boolean);
    const lines = [];
    let current = "";
    words.forEach((word) => {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = word;
      } else {
        current = test;
      }
    });
    if (current) lines.push(current);
    return lines.slice(0, 6);
  };

  const renderPosterTo = (ctx, W, H) => {
    const palettes = {
      crudo: { bg: "#f3f1eb", ink: "#0a0908", accent: "#bb0603", bar: "#0a0908", sub: "#4d4843" },
      expediente: { bg: "#0a0908", ink: "#f3f1eb", accent: "#bb0603", bar: "#bb0603", sub: "#b6b0a6" },
      bermellon: { bg: "#bb0603", ink: "#f3f1eb", accent: "#0a0908", bar: "#0a0908", sub: "#f3f1eb" },
    };
    const pal = palettes[posterStyle] || palettes.crudo;

    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, W, H);

    // Grano analogico sutil y marco editorial
    for (let i = 0; i < 650; i += 1) {
      const gx = (i * 97) % W;
      const gy = (i * 173) % H;
      ctx.fillStyle = i % 2 === 0 ? "rgba(10,9,8,0.08)" : "rgba(243,241,235,0.07)";
      ctx.fillRect(gx, gy, 2, 2);
    }

    // Trazo diagonal expresionista de espatula
    ctx.save();
    ctx.translate(W * 0.52, H * 0.48);
    ctx.rotate(-0.46);
    ctx.fillStyle = pal.accent;
    ctx.globalAlpha = posterStyle === "bermellon" ? 0.25 : 0.16;
    ctx.fillRect(-W * 0.65, -42, W * 1.3, 84);
    ctx.restore();

    // Borde perimetral
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = Math.round(W * 0.012);
    ctx.strokeRect(W * 0.05, H * 0.04, W * 0.9, H * 0.92);

    // Cabecera de expediente
    ctx.fillStyle = pal.accent;
    ctx.fillRect(W * 0.085, H * 0.08, W * 0.83, H * 0.045);
    ctx.fillStyle = "#f3f1eb";
    ctx.font = `700 ${Math.round(W * 0.028)}px "IBM Plex Mono", monospace`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("[ S I C ] · PRENSA DE CONFLICTO", W * 0.11, H * 0.102);

    // Frase principal en Anton
    const rawPhrase = ((textInput?.value || "").trim() || SAMPLES[0]).toUpperCase();
    const fontSize = Math.round(W * 0.105);
    ctx.font = `700 ${fontSize}px "Anton", Impact, sans-serif`;
    const lines = wrapLines(ctx, rawPhrase, W * 0.78);
    const lineH = fontSize * 1.06;
    let y = H * 0.24;

    lines.forEach((line, idx) => {
      ctx.fillStyle = idx === lines.length - 1 ? pal.accent : pal.ink;
      if (idx === lines.length - 1 && posterStyle === "bermellon") {
        ctx.fillStyle = "#0a0908";
      }
      ctx.fillText(line, W * 0.095, y);

      if (redactActive && idx === 1) {
        const lw = Math.min(W * 0.72, ctx.measureText(line).width);
        ctx.fillStyle = pal.bar;
        ctx.fillRect(W * 0.09, y - fontSize * 0.34, lw * 0.56, fontSize * 0.66);
      }
      y += lineH;
    });

    // Barra divisoria y pie firmado
    ctx.fillStyle = pal.ink;
    ctx.fillRect(W * 0.09, H * 0.82, W * 0.82, 4);

    const subText = ((subInput?.value || "").trim() || "PEREIRA · SENTENCE IN CONFLICT").toUpperCase();
    ctx.fillStyle = pal.sub;
    ctx.font = `700 ${Math.round(W * 0.027)}px "IBM Plex Mono", monospace`;
    ctx.fillText(subText, W * 0.09, H * 0.865);

    ctx.fillStyle = pal.ink;
    ctx.textAlign = "right";
    ctx.font = `700 ${Math.round(W * 0.048)}px "Anton", Impact, sans-serif`;
    ctx.fillText("[SIC]", W * 0.91, H * 0.868);
    ctx.textAlign = "left";
  };

  const redrawPoster = () => {
    renderPosterTo(pCtx, posterCanvas.width, posterCanvas.height);
  };

  textInput?.addEventListener("input", redrawPoster);
  subInput?.addEventListener("input", redrawPoster);

  styleBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      posterStyle = btn.dataset.posterStyle || "crudo";
      styleBtns.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      redrawPoster();
      if (posterStatus) posterStatus.textContent = `ESTILO: ${btn.textContent?.trim().toUpperCase()}`;
      emitLabPulse(0.6);
    });
  });

  redactBtn?.addEventListener("click", () => {
    redactActive = !redactActive;
    redactBtn.setAttribute("aria-pressed", String(redactActive));
    redrawPoster();
  });

  sampleBtn?.addEventListener("click", () => {
    sampleIdx = (sampleIdx + 1) % SAMPLES.length;
    if (textInput) textInput.value = SAMPLES[sampleIdx];
    redrawPoster();
    if (posterStatus) posterStatus.textContent = "FRASE DE ARCHIVO CARGADA";
  });

  downloadBtn?.addEventListener("click", () => {
    const hiCanvas = document.createElement("canvas");
    hiCanvas.width = 900;
    hiCanvas.height = 1200;
    const hiCtx = hiCanvas.getContext("2d");
    if (!hiCtx) return;
    renderPosterTo(hiCtx, 900, 1200);
    const a = document.createElement("a");
    a.download = `sic-afiche-${posterStyle}.png`;
    a.href = hiCanvas.toDataURL("image/png");
    a.click();
    if (posterStatus) posterStatus.textContent = "AFICHE 900x1200 PNG DESCARGADO";
    sfx.playImpact(0.7);
    emitLabPulse(0.95, "Afiche impreso y descargado en alta resolucion");
  });

  if (document.fonts?.ready) {
    document.fonts.ready.then(redrawPoster);
  }
  redrawPoster();
}

/* ==========================================================================
   04. CUARTO OSCURO · ESPEJO LITOGRÁFICO (CÁMARA LOCAL O TOMA EN VIVO)
   ========================================================================== */
function initDarkroomMirror() {
  const canvas = qs("#mirror-canvas");
  const video = qs("#mirror-video");
  const camBtn = qs("#mirror-cam-btn");
  const demoBtn = qs("#mirror-demo-btn");
  const stopBtn = qs("#mirror-stop-btn");
  const captureBtn = qs("#mirror-capture-btn");
  const thresholdSlider = qs("#mirror-threshold");
  const thresholdVal = qs("#mirror-threshold-val");
  const censorBtn = qs("#mirror-censor-btn");
  const filterBtns = qsa("[data-mirror-filter]");
  const statusEl = qs("#mirror-status");
  const sourceLabel = qs("#mirror-source-label");
  const filterLabel = qs("#mirror-filter-label");
  if (!canvas || !video) return;

  const ctx = canvas.getContext("2d");
  const W = canvas.width;
  const H = canvas.height;

  const workCanvas = document.createElement("canvas");
  workCanvas.width = 360;
  workCanvas.height = 250;
  const workCtx = workCanvas.getContext("2d", { willReadFrequently: true });

  const ghostCanvas = document.createElement("canvas");
  ghostCanvas.width = 360;
  ghostCanvas.height = 250;
  const ghostCtx = ghostCanvas.getContext("2d");

  const FILTER_NAMES = {
    litografia: "LITOGRAFÍA BERMELLÓN",
    carbon: "CARBÓN Y TIZA",
    fantasma: "DOBLE EXPOSICIÓN",
    trama: "TRAMA 35MM",
  };

  let activeFilter = "litografia";
  let threshold = 128;
  let censorOn = true;
  let mode = "idle"; // "idle" | "camera" | "demo"
  let stream = null;
  let rafId = 0;
  let frameTick = 0;

  const demoImg = new Image();
  demoImg.src = "./assets/v17/banda-shuffle-stage.webp";

  const drawStandby = () => {
    ctx.fillStyle = "#080706";
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "rgba(187, 6, 3, 0.55)";
    ctx.lineWidth = 2;
    ctx.strokeRect(24, 24, W - 48, H - 48);

    ctx.fillStyle = "#bb0603";
    ctx.font = '700 13px "IBM Plex Mono", monospace';
    ctx.fillText("CUARTO OSCURO [SIC] // PROCESO LOCAL EN CLIENTE", 42, 56);

    ctx.fillStyle = "#f3f1eb";
    ctx.font = '700 38px "Anton", Impact, sans-serif';
    ctx.fillText("REVELADO EN ESPERA", 42, H * 0.48);

    ctx.fillStyle = "#b6b0a6";
    ctx.font = '500 14px "IBM Plex Mono", monospace';
    ctx.fillText("Pulsa 'Activar Cámara Local' o 'Probar con Toma en Vivo'", 42, H * 0.48 + 38);
  };

  const processFrame = (sourceEl, sw, sh) => {
    if (!workCtx || !ghostCtx) return;
    const ww = workCanvas.width;
    const wh = workCanvas.height;

    // Cover crop
    const srcAsp = sw / Math.max(1, sh);
    const dstAsp = ww / wh;
    let sx = 0;
    let sy = 0;
    let cw = sw;
    let ch = sh;
    if (srcAsp > dstAsp) {
      cw = sh * dstAsp;
      sx = (sw - cw) * 0.5;
    } else {
      ch = sw / dstAsp;
      sy = (sh - ch) * 0.5;
    }

    workCtx.save();
    if (mode === "camera") {
      workCtx.translate(ww, 0);
      workCtx.scale(-1, 1);
    }
    workCtx.drawImage(sourceEl, sx, sy, cw, ch, 0, 0, ww, wh);
    workCtx.restore();

    const img = workCtx.getImageData(0, 0, ww, wh);
    const d = img.data;
    const hi = threshold;
    const mid = Math.max(24, threshold - 52);

    for (let y = 0; y < wh; y += 1) {
      for (let x = 0; x < ww; x += 1) {
        const i = (y * ww + x) * 4;
        const lum = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];

        if (activeFilter === "litografia") {
          if (lum > hi) {
            d[i] = 243; d[i + 1] = 241; d[i + 2] = 235;
          } else if (lum > mid) {
            d[i] = 187; d[i + 1] = 6; d[i + 2] = 3;
          } else {
            d[i] = 10; d[i + 1] = 9; d[i + 2] = 8;
          }
        } else if (activeFilter === "carbon") {
          const val = lum > hi ? 243 : lum > mid ? 72 : 10;
          d[i] = val; d[i + 1] = val; d[i + 2] = Math.max(8, val - 4);
        } else if (activeFilter === "fantasma") {
          if (lum > hi) {
            d[i] = 245; d[i + 1] = 240; d[i + 2] = 235;
          } else if (lum > mid) {
            d[i] = 215; d[i + 1] = 22; d[i + 2] = 18;
          } else {
            d[i] = 14; d[i + 1] = 11; d[i + 2] = 11;
          }
        } else {
          // Trama 35mm halftone ordenado
          const bayer = ((x & 3) * 4 + (y & 3)) * 12 - 90;
          const v = lum + bayer;
          if (v > hi) {
            d[i] = 243; d[i + 1] = 241; d[i + 2] = 235;
          } else if (v > mid + 14) {
            d[i] = 187; d[i + 1] = 6; d[i + 2] = 3;
          } else {
            d[i] = 10; d[i + 1] = 9; d[i + 2] = 8;
          }
        }
        d[i + 3] = 255;
      }
    }
    workCtx.putImageData(img, 0, 0);

    ctx.fillStyle = "#080706";
    ctx.fillRect(0, 0, W, H);
    ctx.imageSmoothingEnabled = activeFilter !== "trama";
    ctx.drawImage(workCanvas, 0, 0, W, H);

    if (activeFilter === "fantasma") {
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      ctx.globalAlpha = 0.42;
      const shift = Math.sin(frameTick * 0.06) * 18;
      ctx.drawImage(ghostCanvas, shift, -6, W, H);
      ctx.restore();
    }

    if (frameTick % 6 === 0) {
      ghostCtx.drawImage(workCanvas, 0, 0);
    }

    // Linea de barrido roja y barras de censura tactica
    const scanY = (frameTick * 3) % H;
    ctx.fillStyle = "rgba(187, 6, 3, 0.35)";
    ctx.fillRect(0, scanY, W, 2);

    if (censorOn) {
      ctx.fillStyle = "#0a0908";
      ctx.fillRect(W * 0.14, H * 0.33 + Math.sin(frameTick * 0.05) * 6, W * 0.72, 26);
      ctx.fillStyle = "#bb0603";
      ctx.font = '700 12px "IBM Plex Mono", monospace';
      ctx.fillText("[SIC] // SUJETO EN CONFLICTO", W * 0.17, H * 0.33 + 17 + Math.sin(frameTick * 0.05) * 6);
    }

    // Sello de margen
    ctx.fillStyle = "rgba(10, 9, 8, 0.78)";
    ctx.fillRect(0, H - 30, W, 30);
    ctx.fillStyle = "#f3f1eb";
    ctx.font = '700 11px "IBM Plex Mono", monospace';
    ctx.fillText(`[SIC] · CUARTO OSCURO · ${FILTER_NAMES[activeFilter]}`, 16, H - 11);
    ctx.fillStyle = "#bb0603";
    ctx.fillText(`UMBRAL ${threshold}`, W - 108, H - 11);

    frameTick += 1;
  };

  const loop = () => {
    rafId = 0;
    if (mode === "idle") return;
    if (mode === "camera" && video.readyState >= 2) {
      processFrame(video, video.videoWidth || 640, video.videoHeight || 480);
    } else if (mode === "demo" && demoImg.complete && demoImg.naturalWidth > 0) {
      processFrame(demoImg, demoImg.naturalWidth, demoImg.naturalHeight);
    }
    rafId = requestAnimationFrame(loop);
  };

  const stopFeed = () => {
    mode = "idle";
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
      stream = null;
    }
    if (stopBtn) stopBtn.disabled = true;
    if (sourceLabel) sourceLabel.textContent = "EN ESPERA";
    if (statusEl) statusEl.textContent = "Señal cortada · cuarto oscuro en espera";
    drawStandby();
  };

  camBtn?.addEventListener("click", async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      if (statusEl) statusEl.textContent = "Tu navegador no expone cámara — usa 'Probar con Toma en Vivo'";
      return;
    }
    try {
      stopFeed();
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false });
      video.srcObject = stream;
      await video.play();
      mode = "camera";
      if (stopBtn) stopBtn.disabled = false;
      if (sourceLabel) sourceLabel.textContent = "CÁMARA LOCAL ACTIVA";
      if (statusEl) statusEl.textContent = "Cámara local activa · revelado en tiempo real sin salir del dispositivo";
      emitLabPulse(0.85, "Cuarto oscuro en vivo con camara local");
      loop();
    } catch {
      if (statusEl) statusEl.textContent = "Permiso de cámara denegado — puedes usar 'Probar con Toma en Vivo'";
    }
  });

  demoBtn?.addEventListener("click", () => {
    stopFeed();
    mode = "demo";
    if (stopBtn) stopBtn.disabled = false;
    if (sourceLabel) sourceLabel.textContent = "TOMA EN VIVO [SIC]";
    if (statusEl) statusEl.textContent = "Revelado activo sobre fotografía en vivo — ajusta filtro y umbral";
    emitLabPulse(0.8, "Revelado litografico activo sobre toma en vivo");
    if (demoImg.complete) {
      loop();
    } else {
      demoImg.onload = () => {
        if (mode === "demo") loop();
      };
    }
  });

  stopBtn?.addEventListener("click", stopFeed);

  filterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      activeFilter = btn.dataset.mirrorFilter || "litografia";
      filterBtns.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      if (filterLabel) filterLabel.textContent = FILTER_NAMES[activeFilter] || activeFilter.toUpperCase();
      if (mode === "idle") {
        // Inicia automaticamente el revelado sobre toma en vivo si estaba en standby
        demoBtn?.click();
      }
    });
  });

  censorBtn?.addEventListener("click", () => {
    censorOn = !censorOn;
    censorBtn.setAttribute("aria-pressed", String(censorOn));
  });

  thresholdSlider?.addEventListener("input", () => {
    threshold = Number(thresholdSlider.value);
    if (thresholdVal) thresholdVal.textContent = String(threshold);
  });

  captureBtn?.addEventListener("click", () => {
    if (mode === "idle") {
      demoBtn?.click();
      return;
    }
    const a = document.createElement("a");
    a.download = `sic-cuarto-oscuro-${activeFilter}.png`;
    a.href = canvas.toDataURL("image/png");
    a.click();
    if (statusEl) statusEl.textContent = "Retrato revelado descargado en PNG";
    sfx.playImpact(0.7);
    emitLabPulse(0.95);
  });

  drawStandby();
}

initSectionSync();
initCollider();
initShortwaveRadio();
initConflictPress();
initDarkroomMirror();
