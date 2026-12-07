// Motor interactivo publico de [SIC] (Sentence In Conflict).
// Coordina la escena hero 3D/WebGL, el tocadiscos con visualizador de ondas,
// el taller 3D de relieve e impasto (atelier-3d.js), el protagonismo de los tres
// integrantes y el carrete de 35 mm en directo.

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

function setupBandStage(callbacks = {}) {
  const stage = document.getElementById("sic-band-stage");
  const marker = document.getElementById("sic-band-marker");
  const nameEl = document.getElementById("sic-band-name");
  const roleEl = document.getElementById("sic-band-role");
  const tabs = Array.from(document.querySelectorAll(".sic-triad-tab[data-band-member]"));
  const cards = Array.from(document.querySelectorAll(".sic-member-card[data-member-id]"));

  const activateMember = (memberKey) => {
    const tab = tabs.find((t) => t.dataset.bandMember === memberKey);
    tabs.forEach((t) => t.setAttribute("aria-pressed", String(t.dataset.bandMember === memberKey)));
    cards.forEach((c) => c.classList.toggle("is-active", c.dataset.memberId === memberKey));

    if (stage) stage.dataset.focus = memberKey;
    if (tab && marker) {
      marker.style.left = `${tab.dataset.posX || 53}%`;
      marker.style.top = `${tab.dataset.posY || 48}%`;
    }
    if (tab && nameEl) nameEl.textContent = tab.dataset.name || "";
    if (tab && roleEl) roleEl.textContent = tab.dataset.role || "";
  };

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      activateMember(tab.dataset.bandMember || "juan");
    });
  });

  cards.forEach((card) => {
    const memberKey = card.dataset.memberId || "juan";
    card.addEventListener("pointerenter", () => activateMember(memberKey));
    card.querySelector(".sic-member-card__focus")?.addEventListener("click", () => {
      activateMember(memberKey);
    });

    // Alternar entre dos fotografias en vivo dentro de la tarjeta del integrante
    const photoToggle = card.querySelector("[data-photo-alt]");
    const cardImg = card.querySelector(".sic-member-card__img");
    if (photoToggle && cardImg) {
      photoToggle.addEventListener("click", () => {
        const primary = cardImg.dataset.primarySrc || cardImg.getAttribute("src") || "";
        const secondary = photoToggle.dataset.photoAlt || "";
        if (!secondary) return;
        const showingAlt = cardImg.dataset.showingAlt === "true";
        cardImg.src = showingAlt ? primary : secondary;
        cardImg.dataset.showingAlt = String(!showingAlt);
        photoToggle.textContent = showingAlt ? "Otra toma en vivo" : "Volver a toma 01";
        activateMember(memberKey);
      });
    }

    // Disparar cancion donde destaca el instrumento del integrante
    const playBtn = card.querySelector("[data-member-track]");
    if (playBtn) {
      playBtn.addEventListener("click", () => {
        activateMember(memberKey);
        callbacks.onPlayTitle?.(playBtn.dataset.memberTrack || "");
      });
    }

    // Enviar fotografia del integrante al bastidor 3D interactivo
    const paintBtn = card.querySelector("[data-member-atelier]");
    if (paintBtn) {
      paintBtn.addEventListener("click", () => {
        activateMember(memberKey);
        callbacks.onSendToAtelier?.(
          paintBtn.dataset.memberAtelier || "",
          card.dataset.memberLabel || "",
          memberKey
        );
      });
    }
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

const MEMBER_ATELIER_PRESETS = {
  juan: {
    backdrop: "./assets/v17/live-juan-ataque-760.webp",
    lightXY: [0.95, 0.72],
    rimColor: 0xe3120c,
    rotY: -0.26,
    rotX: 0.14,
    tool: "espatula",
    label: "Juan Pablo Hurtado · batería y ataque de espátula roja",
  },
  francisco: {
    backdrop: "./assets/v17/live-francisco-bajo-960.webp",
    lightXY: [-0.88, 0.55],
    rimColor: 0x991b1b,
    rotY: 0.24,
    rotX: 0.12,
    tool: "carbon",
    label: "Francisco Valencia · bajo y cimiento de carbón y tiza",
  },
  daniel: {
    backdrop: "./assets/v17/live-daniel-4750-760.webp",
    lightXY: [0.32, 0.92],
    rimColor: 0xbb0603,
    rotY: -0.14,
    rotX: 0.16,
    tool: "rasgar",
    label: "Daniel Castañeda · guitarra, voz y rasgado frontal",
  },
};

const LIGHT_PRESET_LABELS = {
  basalto: "Iluminación Basalto · contraste mineral",
  bermellon: "Iluminación Bermellón · pulso rojo de taller",
  tarima: "Iluminación Tarima · contra-luz de escenario",
};

async function initSystem() {
  const root = document.documentElement;
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let escena = null;
  let atelier = null;
  let lenis = null;
  let envelopes = {};
  let analyzer = null;
  let sfx = null;

  try {
    const mod = await import("./audio-envelopes.js");
    envelopes = mod.TRACK_ENVELOPES || {};
  } catch {
    envelopes = {};
  }

  const audio = new Audio();
  audio.preload = "none";

  try {
    const reactiveMod = await import("./audio-reactive.js");
    analyzer = reactiveMod.createThreeBandAnalyzer(audio, envelopes);
    sfx = reactiveMod.createSicSfx();
  } catch {
    analyzer = null;
    sfx = null;
  }

  const buttons = Array.from(document.querySelectorAll(".sic-track-btn[data-audio]"));
  const modeBtns = Array.from(document.querySelectorAll(".sic-mode-btn[data-scene-mode]"));
  const lightBtns = Array.from(document.querySelectorAll(".sic-light-btn[data-light-preset]"));
  const inspectBtn = document.getElementById("sic-inspect-btn");
  const dockStatus = document.getElementById("sic-dock-status");
  const heroEl = document.getElementById("hero");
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

  let activeBtn = buttons[0] || null;
  let activeUrl = activeBtn?.dataset.audio || "";
  let audioRaf = 0;
  let lastAudioTick = performance.now();

  const setDockStatus = (msg) => {
    if (dockStatus && msg) dockStatus.textContent = msg;
  };

  const setHeroInspect = (on) => {
    const active = Boolean(on);
    escena?.setInspect(active);
    heroEl?.classList.toggle("is-inspecting", active);
    if (inspectBtn) {
      inspectBtn.setAttribute("aria-pressed", String(active));
      inspectBtn.textContent = active ? "Salir 3D" : "Inspeccionar 3D";
    }
    setDockStatus(
      active
        ? "Inspección 3D activa — arrastra para rotar, rueda para acercar, ESC para salir."
        : "Toca la escultura 3D para impactar o arrastra para girar."
    );
  };

  inspectBtn?.addEventListener("click", () => {
    const next = !escena?.isInspecting();
    setHeroInspect(next);
  });

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && escena?.isInspecting()) {
      setHeroInspect(false);
    }
  });

  lightBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const preset = btn.dataset.lightPreset || "basalto";
      lightBtns.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      escena?.setLightPreset(preset);
      setDockStatus(LIGHT_PRESET_LABELS[preset] || "Iluminación 3D actualizada.");
    });
  });

  modeBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const mode = btn.dataset.sceneMode || "pintura";
      modeBtns.forEach((m) => m.setAttribute("aria-pressed", String(m === btn)));
      root.dataset.sceneMode = mode;
      escena?.setMode(mode);
      const labels = {
        pintura: "Modo Pintura Cruda · materia y monolito de silencio",
        tarima: "Modo En Vivo · escena de escenario y señal",
        colision: "Modo Colisión · fractura híbrida en tiempo real",
      };
      setDockStatus(labels[mode] || "Modo de escena actualizado.");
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
    sfx?.playImpact(0.9);
    setDockStatus("Rasgado sobre el lienzo y descarga sobre la escultura 3D.");
  });

  const sampleFallbackLevel = () => {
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
    const cardKey = card.dataset.releaseCard || "";
    const angleMap = { "mss-white": 0, sol: 1, asi: 2, "al-reves": 3 };
    escena?.focusSculpture(angleMap[cardKey] ?? 0);
  };

  const syncVisualSignal = (isActive) => {
    root.dataset.signal = isActive ? "active" : "silence";
    // SFX sintetizados estrictamente opt-in: solo activos mientras suena audio de [SIC]
    sfx?.setEnabled(isActive);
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

  const loopAudioVisual = (now) => {
    audioRaf = 0;
    if (audio.paused) return;
    const dt = Math.min(0.05, Math.max(0.004, ((now || performance.now()) - lastAudioTick) / 1000));
    lastAudioTick = now || performance.now();

    if (analyzer) {
      const bands = analyzer.sample(dt);
      escena?.setAudioBands(bands);
      atelier?.setAudioBands(bands);
    } else {
      const lvl = sampleFallbackLevel();
      escena?.setAudio(true, lvl);
      atelier?.setAudio(true, lvl);
    }
    updateProgress();
    audioRaf = requestAnimationFrame(loopAudioVisual);
  };

  const loadTrack = (btn, shouldPlay) => {
    activeBtn = btn;
    activeUrl = btn.dataset.audio || "";
    analyzer?.setTrack(activeUrl);
    const parentCard = btn.closest(".sic-artifact[data-release-card]");
    if (parentCard) syncTurntableFromCard(parentCard);

    if (barTitle) barTitle.textContent = btn.dataset.title || "[SIC]";
    if (barMeta) barMeta.textContent = btn.dataset.release || "[SIC] · Pereira";
    if (barTime) barTime.textContent = `00:00 / ${btn.dataset.duration || "00:00"}`;
    if (barFill) barFill.style.width = "0%";
    if (audio.src !== activeUrl) audio.src = activeUrl;

    if (shouldPlay) {
      const lvl = sampleFallbackLevel();
      analyzer?.resumeIfNeeded();
      syncVisualSignal(true);
      escena?.setAudio(true, lvl);
      escena?.triggerSlash();
      atelier?.setAudio(true, lvl);
      drawWaveform(0.02, true);
      audio.play().then(() => {
        lastAudioTick = performance.now();
        if (!audioRaf) audioRaf = requestAnimationFrame(loopAudioVisual);
      }).catch(() => {});
    } else {
      syncVisualSignal(false);
      atelier?.setAudio(false, 0);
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
      const lvl = sampleFallbackLevel();
      analyzer?.resumeIfNeeded();
      syncVisualSignal(true);
      escena?.setAudio(true, lvl);
      escena?.triggerSlash();
      atelier?.setAudio(true, lvl);
      audio.play().then(() => {
        lastAudioTick = performance.now();
        if (!audioRaf) audioRaf = requestAnimationFrame(loopAudioVisual);
      }).catch(() => {});
    } else {
      audio.pause();
      syncVisualSignal(false);
      escena?.setAudio(false, 0);
      atelier?.setAudio(false, 0);
      if (audioRaf) {
        cancelAnimationFrame(audioRaf);
        audioRaf = 0;
      }
      updateProgress();
    }
  };

  try {
    const { initAtelier3D } = await import("./atelier-3d.js");
    atelier = initAtelier3D({
      onStroke() {
        sfx?.playScrape(0.78);
      },
      onShardTouch() {
        sfx?.playImpact(0.62);
      },
      onMusicPaintToggle(enabled) {
        if (enabled && audio.paused && buttons[0]) {
          loadTrack(activeBtn || buttons[0], true);
        }
      },
    });
  } catch {
    atelier = null;
  }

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

  setupBandStage({
    onPlayTitle(trackTitle) {
      const match = buttons.find(
        (b) => (b.dataset.title || "").toLowerCase() === trackTitle.toLowerCase()
      );
      if (match) loadTrack(match, true);
    },
    onSendToAtelier(photoUrl, label, memberKey) {
      const preset = MEMBER_ATELIER_PRESETS[memberKey];
      if (preset && atelier?.applySignaturePreset) {
        atelier.applySignaturePreset({
          ...preset,
          backdrop: photoUrl || preset.backdrop,
          label: label ? `Bastidor 3D · ${label}` : preset.label,
        });
      } else if (photoUrl) {
        atelier?.setBackdrop(photoUrl);
        document.querySelectorAll("[data-atelier-bg]").forEach((b) => {
          b.setAttribute("aria-pressed", String(b.dataset.atelierBg === photoUrl));
        });
        const st = document.getElementById("sic-atelier-status");
        if (st && label) st.textContent = `Bastidor 3D cargado con ${label}`;
      }
      const target = document.getElementById("lienzo");
      if (target) {
        if (lenis) lenis.scrollTo(target, { offset: -60 });
        else target.scrollIntoView({ behavior: "smooth" });
      }
    },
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
      atelier?.setAudio(false, 0);
      drawWaveform(0, false);
    }
  });

  audio.addEventListener("timeupdate", updateProgress);

  drawWaveform(0, false);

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
        onImpact: () => {
          sfx?.playImpact(1.0);
          setDockStatus("Impacto 3D registrado · pigmento y retroceso elástico.");
        },
        onModeChange: () => {
          sfx?.playModeShift();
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
setupLiveReel();
setupCensorBars();
initSystem();
