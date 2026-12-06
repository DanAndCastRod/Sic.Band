// Motor interactivo publico de [SIC] (Sentence In Conflict).
// Coordina la escena 3D/WebGL, el tocadiscos con visualizador de ondas,
// el taller de pintura en vivo, la vista de integrantes y el carrete de 35 mm.

function formatTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return "00:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function setupMenu() {
  const btn = document.querySelector(".sic-menu-btn");
  const drawer = document.getElementById("sic-mobile-drawer");
  if (!btn || !drawer) return;

  const setOpen = (open) => {
    drawer.classList.toggle("is-open", open);
    btn.setAttribute("aria-expanded", String(open));
    btn.textContent = open ? "Cerrar" : "Indice";
  };

  btn.addEventListener("click", () => setOpen(!drawer.classList.contains("is-open")));
  drawer.querySelectorAll("a").forEach((link) => link.addEventListener("click", () => setOpen(false)));
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && drawer.classList.contains("is-open")) {
      setOpen(false);
      btn.focus();
    }
  });
}

function setupArtModal() {
  const modal = document.getElementById("sic-art-modal");
  const modalImg = document.getElementById("sic-art-modal-img");
  const modalTitle = document.getElementById("sic-art-modal-title");
  const modalDesc = document.getElementById("sic-art-modal-desc");
  const closeBtn = document.getElementById("sic-art-close-btn");
  if (!modal || !modalImg || !modalTitle || !modalDesc) return;

  const closeModal = () => {
    modal.dataset.open = "false";
    modal.hidden = true;
    document.body.style.overflow = "";
  };

  document.querySelectorAll("[data-art-zoom]").forEach((btn) => {
    btn.addEventListener("click", () => {
      modalImg.src = btn.dataset.artZoom || "";
      modalImg.width = Number(btn.dataset.artW || 400);
      modalImg.height = Number(btn.dataset.artH || 600);
      modalImg.alt = btn.dataset.artTitle || "Arte grafico de [SIC]";
      modalTitle.textContent = btn.dataset.artTitle || "ARTE VISUAL DE [SIC]";
      modalDesc.textContent = btn.dataset.artDesc || "";
      modal.hidden = false;
      modal.dataset.open = "true";
      document.body.style.overflow = "hidden";
      closeBtn?.focus();
    });
  });

  modal.querySelectorAll("[data-art-close]").forEach((el) => el.addEventListener("click", closeModal));
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modal.dataset.open === "true") closeModal();
  });
}

function setupAtelierCanvas(getPlayingLevel) {
  const canvas = document.getElementById("sic-atelier-canvas");
  if (!canvas) return null;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const paintLayer = document.createElement("canvas");
  paintLayer.width = canvas.width;
  paintLayer.height = canvas.height;
  const paintCtx = paintLayer.getContext("2d");

  const toolBtns = Array.from(document.querySelectorAll("[data-brush-tool]"));
  const bgBtns = Array.from(document.querySelectorAll("[data-atelier-bg]"));
  const burstBtn = document.getElementById("sic-atelier-burst");
  const clearBtn = document.getElementById("sic-atelier-clear");
  const saveBtn = document.getElementById("sic-atelier-save");
  const statusEl = document.getElementById("sic-atelier-status");

  let activeTool = "espatula";
  let drawing = false;
  let lastX = 0;
  let lastY = 0;

  const bgImage = new Image();
  let bgLoaded = false;

  const compose = () => {
    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = "#0a0908";
    ctx.fillRect(0, 0, w, h);

    if (bgLoaded && bgImage.naturalWidth > 0) {
      const imgAsp = bgImage.naturalWidth / bgImage.naturalHeight;
      const canAsp = w / h;
      let dw = w;
      let dh = h;
      let dx = 0;
      let dy = 0;
      if (imgAsp > canAsp) {
        dh = h;
        dw = h * imgAsp;
        dx = (w - dw) * 0.5;
      } else {
        dw = w;
        dh = w / imgAsp;
        dy = (h - dh) * 0.5;
      }
      ctx.save();
      ctx.filter = "contrast(1.12) saturate(1.05)";
      ctx.drawImage(bgImage, dx, dy, dw, dh);
      ctx.restore();
    }

    ctx.drawImage(paintLayer, 0, 0);
  };

  const setBackdrop = (src) => {
    bgLoaded = false;
    bgImage.onload = () => {
      bgLoaded = true;
      compose();
    };
    bgImage.src = src;
  };

  const paintStroke = (x1, y1, x2, y2, tool, skipCompose = false) => {
    if (!paintCtx) return;
    paintCtx.save();
    if (tool === "rasgar") {
      paintCtx.globalCompositeOperation = "destination-out";
    }
    const dist = Math.hypot(x2 - x1, y2 - y1);
    const steps = Math.max(1, Math.ceil(dist / 6));
    const ang = Math.atan2(y2 - y1, x2 - x1);

    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const cx = x1 + (x2 - x1) * t;
      const cy = y1 + (y2 - y1) * t;

      paintCtx.save();
      paintCtx.translate(cx, cy);
      paintCtx.rotate(ang);

      const bristles = tool === "rasgar" ? 7 : 10;
      for (let b = 0; b < bristles; b++) {
        const off = (b - bristles * 0.5) * (tool === "carbon" ? 5.2 : 4.6);
        const len = 14 + Math.random() * 28;
        if (tool === "espatula") {
          paintCtx.strokeStyle = b % 4 === 0 ? "rgba(243,241,235,0.6)" : "rgba(187,6,3,0.78)";
        } else if (tool === "carbon") {
          paintCtx.strokeStyle = b % 3 === 0 ? "rgba(243,241,235,0.68)" : "rgba(10,9,8,0.9)";
        } else {
          paintCtx.strokeStyle = "rgba(0,0,0,0.88)";
        }
        paintCtx.lineWidth = 1.8 + Math.random() * 4.8;
        paintCtx.beginPath();
        paintCtx.moveTo(-len * 0.5, off);
        paintCtx.lineTo(len * 0.5, off + (Math.random() - 0.5) * 5);
        paintCtx.stroke();
      }
      paintCtx.restore();
    }
    paintCtx.restore();
    if (!skipCompose) compose();
  };

  const seedCanvas = () => {
    if (!paintCtx) return;
    const w = paintLayer.width;
    const h = paintLayer.height;
    paintCtx.clearRect(0, 0, w, h);

    // Base opaca ligera sobre la fotografia de directo
    paintCtx.fillStyle = "rgba(10, 9, 8, 0.42)";
    paintCtx.fillRect(0, 0, w, h);

    // Trazos asimetricos organicos con textura de cerdas reales
    paintStroke(w * 0.08, h * 0.86, w * 0.78, h * 0.14, "carbon", true);
    paintStroke(w * 0.18, h * 0.92, w * 0.9, h * 0.28, "espatula", true);
    paintStroke(w * 0.05, h * 0.34, w * 0.58, h * 0.72, "espatula", true);
    paintStroke(w * 0.62, h * 0.08, w * 0.92, h * 0.64, "carbon", true);
    paintStroke(w * 0.24, h * 0.56, w * 0.76, h * 0.32, "rasgar", true);
    paintStroke(w * 0.36, h * 0.22, w * 0.68, h * 0.74, "rasgar", true);
    compose();
  };

  const toCanvasCoords = (e) => {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / Math.max(1, r.width)) * canvas.width,
      y: ((e.clientY - r.top) / Math.max(1, r.height)) * canvas.height,
    };
  };

  canvas.addEventListener("pointerdown", (e) => {
    drawing = true;
    const pt = toCanvasCoords(e);
    lastX = pt.x;
    lastY = pt.y;
    paintStroke(pt.x - 10, pt.y - 6, pt.x + 10, pt.y + 6, activeTool);
    if (statusEl) statusEl.textContent = `Herramienta activa: ${activeTool.toUpperCase()} · Trazo aplicado`;
  });

  window.addEventListener("pointermove", (e) => {
    if (!drawing) return;
    const pt = toCanvasCoords(e);
    paintStroke(lastX, lastY, pt.x, pt.y, activeTool);
    lastX = pt.x;
    lastY = pt.y;
  });

  window.addEventListener("pointerup", () => {
    drawing = false;
  });

  toolBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      activeTool = btn.dataset.brushTool || "espatula";
      toolBtns.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      if (statusEl) {
        const labels = {
          espatula: "Espatula roja de alto contraste",
          carbon: "Brocha seca en carbon y tiza",
          rasgar: "Raspado directo sobre fotografia",
        };
        statusEl.textContent = `Herramienta: ${labels[activeTool] || activeTool}`;
      }
    });
  });

  bgBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      bgBtns.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      setBackdrop(btn.dataset.atelierBg || "./assets/v17/live-stage-red-960.webp");
      if (statusEl) statusEl.textContent = `Escena cargada: ${btn.textContent?.trim() || "Directo"}`;
    });
  });

  const triggerBurst = () => {
    const level = typeof getPlayingLevel === "function" ? getPlayingLevel() : 0.72;
    const w = paintLayer.width;
    const h = paintLayer.height;
    const ox = w * (0.2 + Math.random() * 0.6);
    const oy = h * (0.2 + Math.random() * 0.6);
    const angle = (Math.random() - 0.5) * 1.4;
    const span = 140 + level * 220;
    paintStroke(
      ox - Math.cos(angle) * span * 0.5,
      oy - Math.sin(angle) * span * 0.5,
      ox + Math.cos(angle) * span * 0.5,
      oy + Math.sin(angle) * span * 0.5,
      Math.random() > 0.35 ? "espatula" : "rasgar"
    );
    if (statusEl) statusEl.textContent = "Descarga sonora aplicada sobre el lienzo";
  };

  burstBtn?.addEventListener("click", triggerBurst);
  clearBtn?.addEventListener("click", () => {
    seedCanvas();
    if (statusEl) statusEl.textContent = "Lienzo reiniciado";
  });

  saveBtn?.addEventListener("click", () => {
    try {
      const link = document.createElement("a");
      link.download = "sic-arte-en-vivo.png";
      link.href = canvas.toDataURL("image/png");
      link.click();
      if (statusEl) statusEl.textContent = "Archivo PNG generado";
    } catch {
      if (statusEl) statusEl.textContent = "Listo para capturar desde el lienzo";
    }
  });

  setBackdrop("./assets/v17/live-stage-red-960.webp");
  seedCanvas();

  return { triggerBurst };
}

function setupBandStage() {
  const stage = document.getElementById("sic-band-stage");
  const marker = document.getElementById("sic-band-marker");
  const img = document.getElementById("sic-band-closeup-img");
  const nameEl = document.getElementById("sic-band-name");
  const roleEl = document.getElementById("sic-band-role");
  const bioEl = document.getElementById("sic-band-bio");
  const locEl = document.getElementById("sic-band-location");
  const tabs = Array.from(document.querySelectorAll(".sic-triad-tab[data-band-member]"));
  if (!stage || !tabs.length) return;

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      tabs.forEach((t) => t.setAttribute("aria-pressed", String(t === tab)));
      stage.dataset.focus = tab.dataset.bandMember || "daniel";
      if (marker) {
        marker.style.left = `${tab.dataset.posX || 25}%`;
        marker.style.top = `${tab.dataset.posY || 44}%`;
      }
      if (img && tab.dataset.photo) {
        img.width = Number(tab.dataset.w || 760);
        img.height = Number(tab.dataset.h || 507);
        img.src = tab.dataset.photo;
        img.alt = `${tab.dataset.name || "Integrante de [SIC]"} en vivo`;
      }
      if (nameEl) nameEl.textContent = tab.dataset.name || "";
      if (roleEl) roleEl.textContent = tab.dataset.role || "";
      if (bioEl) bioEl.textContent = tab.dataset.bio || "";
      if (locEl) locEl.textContent = tab.dataset.location || "";
    });
  });
}

function setupLiveReel() {
  const frames = Array.from(document.querySelectorAll(".sic-film-frame[data-photo]"));
  const imgEl = document.getElementById("sic-lightbox-img");
  const titleEl = document.getElementById("sic-lightbox-title");
  const descEl = document.getElementById("sic-lightbox-desc");
  if (!frames.length || !imgEl || !titleEl || !descEl) return;

  frames.forEach((btn) => {
    btn.addEventListener("click", () => {
      frames.forEach((other) => other.setAttribute("aria-pressed", String(other === btn)));
      imgEl.width = Number(btn.dataset.w || 960);
      imgEl.height = Number(btn.dataset.h || 640);
      imgEl.alt = btn.dataset.alt || btn.dataset.moment || "Fotografia en vivo de [SIC]";
      imgEl.src = btn.dataset.photo || "";
      titleEl.textContent = btn.dataset.moment || "";
      descEl.textContent = btn.dataset.desc || "";
    });
  });
}

function setupCensorBars() {
  document.querySelectorAll(".sic-censor-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = btn.getAttribute("aria-pressed") !== "true";
      btn.setAttribute("aria-pressed", String(next));
    });
  });
}

async function initSystem() {
  const root = document.documentElement;
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let escena = null;
  let envelopes = {};

  try {
    const mod = await import("./audio-envelopes.js");
    envelopes = mod.TRACK_ENVELOPES || {};
  } catch {
    envelopes = {};
  }

  const buttons = Array.from(document.querySelectorAll(".sic-track-btn[data-audio]"));
  const modeBtns = Array.from(document.querySelectorAll(".sic-mode-btn[data-scene-mode]"));
  const scrapeBtn = document.getElementById("sic-scrape-btn");
  const heroTrigger = document.getElementById("sic-hero-signal");
  const fallbackImg = document.getElementById("sic-hero-fallback-img");
  const navPill = document.getElementById("sic-nav-state");
  const navStateLabel = document.getElementById("sic-nav-state-label");
  const barPlay = document.getElementById("sic-bar-play");
  const barTitle = document.getElementById("sic-bar-title");
  const barMeta = document.getElementById("sic-bar-meta");
  const barTime = document.getElementById("sic-bar-time");
  const barRail = document.getElementById("sic-bar-rail");
  const barFill = document.getElementById("sic-bar-fill");

  // Elementos del tocadiscos y visualizador
  const vinylStage = document.getElementById("sic-vinyl-stage");
  const vinylCover = document.getElementById("sic-vinyl-cover");
  const vinylYear = document.getElementById("sic-vinyl-year");
  const vinylTitle = document.getElementById("sic-vinyl-title");
  const vinylTrack = document.getElementById("sic-vinyl-track");
  const vinylDesc = document.getElementById("sic-vinyl-desc");
  const vinylSpotify = document.getElementById("sic-vinyl-spotify");
  const vinylPlayBtn = document.getElementById("sic-vinyl-play");
  const waveCanvas = document.getElementById("sic-wave-canvas");
  const waveCtx = waveCanvas ? waveCanvas.getContext("2d") : null;
  const releaseCards = Array.from(document.querySelectorAll(".sic-artifact[data-release-card]"));

  modeBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const mode = btn.dataset.sceneMode || "pintura";
      modeBtns.forEach((m) => m.setAttribute("aria-pressed", String(m === btn)));
      root.dataset.sceneMode = mode;
      escena?.setMode(mode);
      if (fallbackImg) {
        fallbackImg.src =
          mode === "tarima"
            ? "./assets/v17/kvs17-alta-cross.webp"
            : "./assets/v17/kvs17-altb-impasto.webp";
      }
    });
  });

  scrapeBtn?.addEventListener("click", () => {
    escena?.triggerSlash();
  });

  const audio = new Audio();
  audio.preload = "none";
  let activeBtn = buttons[0] || null;
  let activeUrl = activeBtn?.dataset.audio || "";
  let audioRaf = 0;

  const sampleEnvelope = () => {
    const env = envelopes[activeUrl];
    if (!env || !env.length) return 0.58;
    const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 220;
    const progress = Math.max(0, Math.min(0.999, (audio.currentTime || 0) / dur));
    const exact = progress * (env.length - 1);
    const i0 = Math.floor(exact);
    const i1 = Math.min(env.length - 1, i0 + 1);
    const frac = exact - i0;
    const base = env[i0] * (1 - frac) + env[i1] * frac;
    const pulse = 0.09 * Math.sin(performance.now() * 0.024);
    return Math.max(0.15, Math.min(1, base + pulse));
  };

  const atelier = setupAtelierCanvas(() => (audio.paused ? 0.65 : sampleEnvelope()));

  const drawWaveform = (progressRatio = 0, isPlaying = false) => {
    if (!waveCanvas || !waveCtx) return;
    const w = waveCanvas.width;
    const h = waveCanvas.height;
    waveCtx.clearRect(0, 0, w, h);

    const env = envelopes[activeUrl];
    const bars = env && env.length ? env : Array.from({ length: 64 }, (_, i) => 0.32 + Math.abs(Math.sin(i * 0.35)) * 0.52);
    const count = bars.length;
    const slotW = w / count;
    const barW = Math.max(2, slotW - 2);
    const livePulse = isPlaying ? Math.sin(performance.now() * 0.018) * 0.12 : 0;

    for (let i = 0; i < count; i++) {
      const ratio = i / count;
      const amp = Math.max(0.14, Math.min(1, bars[i] + (isPlaying && Math.abs(ratio - progressRatio) < 0.06 ? livePulse : 0)));
      const bh = amp * (h - 6);
      const bx = i * slotW + 1;
      const by = (h - bh) * 0.5;
      if (ratio <= progressRatio && progressRatio > 0) {
        waveCtx.fillStyle = "#bb0603";
      } else if (isPlaying && Math.abs(ratio - progressRatio) < 0.03) {
        waveCtx.fillStyle = "#f3f1eb";
      } else {
        waveCtx.fillStyle = "#534e49";
      }
      waveCtx.fillRect(bx, by, barW, bh);
    }
  };

  const syncTurntableFromCard = (card) => {
    if (!card) return;
    releaseCards.forEach((c) => c.classList.toggle("is-selected", c === card));
    if (vinylCover && card.dataset.releaseCover) {
      vinylCover.src = card.dataset.releaseCover;
      vinylCover.alt = `Portada de ${card.dataset.releaseTitle || "[SIC]"}`;
    }
    if (vinylYear) vinylYear.textContent = card.dataset.releaseMeta || "DISCOGRAFÍA OFICIAL";
    if (vinylTitle) vinylTitle.textContent = card.dataset.releaseTitle || "Mss White";
    if (vinylDesc) vinylDesc.textContent = card.dataset.releaseDesc || "";
    if (vinylSpotify && card.dataset.releaseSpotify) {
      vinylSpotify.href = card.dataset.releaseSpotify;
    }
  };

  const syncVisualSignal = (isActive) => {
    root.dataset.signal = isActive ? "active" : "silence";
    if (vinylStage) vinylStage.classList.toggle("is-spinning", isActive);
    if (vinylPlayBtn) vinylPlayBtn.textContent = isActive ? "Pausar canción" : "Escuchar ahora";
    if (barPlay) barPlay.textContent = isActive ? "PAUSAR" : "REPRODUCIR";
    if (navStateLabel) {
      navStateLabel.textContent = isActive
        ? `Sonando · ${(activeBtn?.dataset.title || "[SIC]")}`
        : "Escuchar [SIC]";
    }
    if (vinylTrack && activeBtn?.dataset.title) {
      vinylTrack.textContent = isActive
        ? `Sonando: ${activeBtn.dataset.title}`
        : `Pista lista: ${activeBtn.dataset.title}`;
    }

    releaseCards.forEach((card) => {
      const hasActiveTrack = activeBtn ? card.contains(activeBtn) && isActive : false;
      card.classList.toggle("is-sounding", hasActiveTrack);
    });
    buttons.forEach((b) => {
      const pressed = isActive && b === activeBtn;
      b.setAttribute("aria-pressed", String(pressed));
      const tag = b.querySelector(".sic-track-btn__tag");
      if (tag) tag.textContent = pressed ? "SONANDO" : "ESCUCHAR";
    });
  };

  const updateProgress = () => {
    const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
    const cur = audio.currentTime || 0;
    const ratio = dur > 0 ? Math.min(1, cur / dur) : 0;
    if (barFill) {
      barFill.style.width = `${(ratio * 100).toFixed(2)}%`;
    }
    if (barTime) {
      const totalStr = dur > 0 ? formatTime(dur) : activeBtn?.dataset.duration || "00:00";
      barTime.textContent = `${formatTime(cur)} / ${totalStr}`;
    }
    drawWaveform(ratio, !audio.paused);
  };

  const loopAudioVisual = () => {
    audioRaf = 0;
    if (audio.paused) return;
    escena?.setAudio(true, sampleEnvelope());
    updateProgress();
    audioRaf = requestAnimationFrame(loopAudioVisual);
  };

  const loadTrack = (btn, shouldPlay) => {
    activeBtn = btn;
    activeUrl = btn.dataset.audio || "";
    const parentCard = btn.closest(".sic-artifact[data-release-card]");
    if (parentCard) syncTurntableFromCard(parentCard);

    if (barTitle) barTitle.textContent = btn.dataset.title || "[SIC]";
    if (barMeta) barMeta.textContent = btn.dataset.release || "[SIC] · Pereira";
    if (barTime) barTime.textContent = `00:00 / ${btn.dataset.duration || "00:00"}`;
    if (barFill) barFill.style.width = "0%";
    if (audio.src !== activeUrl) audio.src = activeUrl;

    if (shouldPlay) {
      syncVisualSignal(true);
      escena?.setAudio(true, sampleEnvelope());
      escena?.triggerSlash();
      atelier?.triggerBurst();
      drawWaveform(0.02, true);
      audio.play().then(() => {
        if (!audioRaf) audioRaf = requestAnimationFrame(loopAudioVisual);
      }).catch(() => {});
    } else {
      syncVisualSignal(false);
      drawWaveform(0, false);
    }
  };

  const toggleCurrent = () => {
    if (!activeBtn && buttons.length) activeBtn = buttons[0];
    if (!activeBtn) return;
    if (!audio.src) {
      loadTrack(activeBtn, true);
      return;
    }
    if (audio.paused) {
      syncVisualSignal(true);
      escena?.setAudio(true, sampleEnvelope());
      escena?.triggerSlash();
      audio.play().then(() => {
        if (!audioRaf) audioRaf = requestAnimationFrame(loopAudioVisual);
      }).catch(() => {});
    } else {
      audio.pause();
      syncVisualSignal(false);
      escena?.setAudio(false, 0);
      if (audioRaf) {
        cancelAnimationFrame(audioRaf);
        audioRaf = 0;
      }
      updateProgress();
    }
  };

  buttons.forEach((btn) => {
    btn.addEventListener("click", () => {
      if (btn === activeBtn && audio.src && !audio.paused) {
        toggleCurrent();
      } else {
        loadTrack(btn, true);
      }
    });
  });

  releaseCards.forEach((card) => {
    card.querySelector(".sic-artifact__focus")?.addEventListener("click", () => {
      syncTurntableFromCard(card);
      const firstTrack = card.querySelector(".sic-track-btn[data-audio]");
      if (firstTrack) {
        loadTrack(firstTrack, false);
      }
    });
  });

  barPlay?.addEventListener("click", toggleCurrent);
  vinylPlayBtn?.addEventListener("click", toggleCurrent);
  heroTrigger?.addEventListener("click", () => {
    if (buttons[0]) loadTrack(buttons[0], true);
  });
  navPill?.addEventListener("click", toggleCurrent);

  barRail?.addEventListener("click", (e) => {
    const rect = barRail.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
    if (Number.isFinite(audio.duration) && audio.duration > 0) {
      audio.currentTime = ratio * audio.duration;
      updateProgress();
    }
  });

  waveCanvas?.addEventListener("click", (e) => {
    const rect = waveCanvas.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
    if (!audio.src && activeBtn) {
      loadTrack(activeBtn, true);
    } else if (Number.isFinite(audio.duration) && audio.duration > 0) {
      audio.currentTime = ratio * audio.duration;
      updateProgress();
    }
  });

  audio.addEventListener("ended", () => {
    const idx = buttons.indexOf(activeBtn);
    if (idx >= 0 && idx + 1 < buttons.length) {
      loadTrack(buttons[idx + 1], true);
    } else {
      syncVisualSignal(false);
      escena?.setAudio(false, 0);
      drawWaveform(0, false);
    }
  });

  audio.addEventListener("timeupdate", updateProgress);

  drawWaveform(0, false);

  let lenis = null;
  if (!reduced) {
    try {
      const mod = await import("./vendor/lenis.mjs");
      const Lenis = mod.default;
      lenis = new Lenis({
        duration: 1.05,
        smoothWheel: true,
        touchMultiplier: 1.0,
      });
      const tick = (t) => {
        lenis.raf(t);
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    } catch {
      lenis = null;
    }
  }

  const host = document.getElementById("sic-canvas-stage");
  if (!reduced && host) {
    try {
      const { createEscenaSic } = await import("./escena-sic.js");
      escena = await createEscenaSic({
        host,
        finePointer: fine,
        onLost: () => {
          root.classList.remove("gl-on");
          root.classList.add("gl-off");
        },
      });
      root.classList.add("gl-on");
    } catch {
      root.classList.add("gl-off");
    }
  } else {
    root.classList.add("gl-off");
  }

  if (lenis) {
    document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
      anchor.addEventListener("click", (e) => {
        const href = anchor.getAttribute("href");
        if (!href || href.length < 2) return;
        const target = document.querySelector(href);
        if (!target) return;
        e.preventDefault();
        lenis.scrollTo(target, { offset: -60 });
      });
    });
  }
}

setupMenu();
setupArtModal();
setupBandStage();
setupLiveReel();
setupCensorBars();
initSystem();
