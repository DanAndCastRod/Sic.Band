// Motor interactivo [SIC] V17: lienzo impasto reactivo, audio R2 con envolventes RMS,
// lupa de diseccion de materia, selector TRIAD en vivo y muro de cuarto oscuro.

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
      modalImg.alt = btn.dataset.artTitle || "Lámina KVS V17";
      modalTitle.textContent = btn.dataset.artTitle || "LÁMINA KVS V17";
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

function setupMateriaBench() {
  const stage = document.getElementById("sic-matter-stage");
  const loupe = document.getElementById("sic-matter-loupe");
  const tagEl = document.getElementById("sic-matter-tag");
  const titleEl = document.getElementById("sic-matter-title");
  const copyEl = document.getElementById("sic-matter-copy");
  const nodes = Array.from(document.querySelectorAll(".sic-crosshair[data-matter-node]"));
  const swatches = Array.from(document.querySelectorAll(".sic-swatch[data-swatch]"));
  const rules = Array.from(document.querySelectorAll("#sic-matter-rules li[data-rule]"));

  const moveLoupe = (pxPct, pyPct) => {
    if (!loupe) return;
    const x = Math.max(8, Math.min(92, pxPct));
    const y = Math.max(8, Math.min(92, pyPct));
    loupe.style.left = `${x}%`;
    loupe.style.top = `${y}%`;
    loupe.style.backgroundPosition = `${x}% ${y}%`;
    loupe.classList.add("is-visible");
  };

  if (stage && loupe) {
    stage.addEventListener("pointermove", (e) => {
      const r = stage.getBoundingClientRect();
      if (!r.width || !r.height) return;
      moveLoupe(((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100);
    });
    stage.addEventListener("pointerleave", () => loupe.classList.remove("is-visible"));
  }

  nodes.forEach((btn) => {
    btn.addEventListener("click", () => {
      nodes.forEach((other) => other.setAttribute("aria-pressed", String(other === btn)));
      if (tagEl) tagEl.textContent = btn.dataset.mtag || "MIRA";
      if (titleEl) titleEl.textContent = btn.dataset.mtitle || "";
      if (copyEl) copyEl.textContent = btn.dataset.mcopy || "";
      const nx = Number(btn.dataset.nx || 50);
      const ny = Number(btn.dataset.ny || 50);
      moveLoupe(nx, ny);
    });
  });

  swatches.forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.swatch || "carbon";
      swatches.forEach((s) => s.setAttribute("aria-pressed", String(s === btn)));
      rules.forEach((li) => li.classList.toggle("is-lit", li.dataset.rule === key));
    });
  });
}

function setupTriadStage() {
  const stage = document.getElementById("sic-triad-stage");
  const marker = document.getElementById("sic-triad-marker");
  const img = document.getElementById("sic-triad-closeup-img");
  const nameEl = document.getElementById("sic-triad-name");
  const roleEl = document.getElementById("sic-triad-role");
  const fileEl = document.getElementById("sic-triad-file");
  const tabs = Array.from(document.querySelectorAll(".sic-triad-tab[data-triad-member]"));
  if (!stage || !tabs.length) return;

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      tabs.forEach((t) => t.setAttribute("aria-pressed", String(t === tab)));
      stage.dataset.focus = tab.dataset.triadMember || "daniel";
      if (marker) {
        marker.style.left = `${tab.dataset.posX || 25}%`;
        marker.style.top = `${tab.dataset.posY || 40}%`;
      }
      if (img && tab.dataset.photo) {
        img.width = Number(tab.dataset.w || 760);
        img.height = Number(tab.dataset.h || 507);
        img.src = tab.dataset.photo;
        img.alt = `${tab.dataset.name || "TRIAD"} en vivo — ${tab.dataset.file || ""}`;
      }
      if (nameEl) nameEl.textContent = tab.dataset.name || "";
      if (roleEl) roleEl.textContent = tab.dataset.role || "";
      if (fileEl) fileEl.textContent = tab.dataset.file || "";
    });
  });
}

function setupLightbox() {
  const frames = Array.from(document.querySelectorAll(".sic-film-frame[data-photo]"));
  const imgEl = document.getElementById("sic-lightbox-img");
  const fileEl = document.getElementById("sic-lightbox-file");
  const descEl = document.getElementById("sic-lightbox-desc");
  if (!frames.length || !imgEl || !fileEl || !descEl) return;

  frames.forEach((btn) => {
    btn.addEventListener("click", () => {
      frames.forEach((other) => other.setAttribute("aria-pressed", String(other === btn)));
      imgEl.width = Number(btn.dataset.w || 960);
      imgEl.height = Number(btn.dataset.h || 640);
      imgEl.alt = btn.dataset.alt || btn.dataset.file || "Fotograma TRACE";
      imgEl.src = btn.dataset.photo || "";
      fileEl.textContent = btn.dataset.file || "";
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

  let lienzo = null;
  let envelopes = {};

  try {
    const mod = await import("./audio-envelopes.js");
    envelopes = mod.TRACK_ENVELOPES || {};
  } catch {
    envelopes = {};
  }

  const buttons = Array.from(document.querySelectorAll(".sic-track-btn[data-audio]"));
  const modeBtns = Array.from(document.querySelectorAll(".sic-mode-btn[data-kvs-mode]"));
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

  modeBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const mode = btn.dataset.kvsMode || "altb";
      modeBtns.forEach((m) => m.setAttribute("aria-pressed", String(m === btn)));
      root.dataset.kvsActive = mode;
      lienzo?.setMode(mode);
      if (fallbackImg) {
        fallbackImg.src =
          mode === "alta"
            ? "./assets/v17/kvs17-alta-cross.webp"
            : "./assets/v17/kvs17-altb-impasto.webp";
      }
    });
  });

  scrapeBtn?.addEventListener("click", () => {
    lienzo?.triggerSlash();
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

  const syncVisualSignal = (isActive) => {
    root.dataset.signal = isActive ? "active" : "silence";
    if (barPlay) barPlay.textContent = isActive ? "PAUSAR" : "REPRODUCIR";
    if (navStateLabel) {
      navStateLabel.textContent = isActive
        ? `SIGNAL · ${(activeBtn?.dataset.title || "ACTIVA").toUpperCase()}`
        : "STATE // SIGNAL READY";
    }
    document.querySelectorAll(".sic-artifact[data-release-card]").forEach((card) => {
      const hasActiveTrack = activeBtn ? card.contains(activeBtn) && isActive : false;
      card.classList.toggle("is-sounding", hasActiveTrack);
    });
    buttons.forEach((b) => {
      const pressed = isActive && b === activeBtn;
      b.setAttribute("aria-pressed", String(pressed));
      const tag = b.querySelector(".sic-track-btn__tag");
      if (tag) tag.textContent = pressed ? "SONANDO" : "SONAR";
    });
  };

  const updateProgress = () => {
    const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
    const cur = audio.currentTime || 0;
    if (barFill && dur > 0) {
      barFill.style.width = `${Math.min(100, (cur / dur) * 100).toFixed(2)}%`;
    }
    if (barTime) {
      const totalStr = dur > 0 ? formatTime(dur) : activeBtn?.dataset.duration || "00:00";
      barTime.textContent = `${formatTime(cur)} / ${totalStr}`;
    }
  };

  const loopAudioVisual = () => {
    audioRaf = 0;
    if (audio.paused) return;
    lienzo?.setAudio(true, sampleEnvelope());
    updateProgress();
    audioRaf = requestAnimationFrame(loopAudioVisual);
  };

  const loadTrack = (btn, shouldPlay) => {
    activeBtn = btn;
    activeUrl = btn.dataset.audio || "";
    if (barTitle) barTitle.textContent = btn.dataset.title || "[SIC]";
    if (barMeta) barMeta.textContent = `${btn.dataset.release || "R2"} · Master WAV`;
    if (barTime) barTime.textContent = `00:00 / ${btn.dataset.duration || "00:00"}`;
    if (barFill) barFill.style.width = "0%";
    if (audio.src !== activeUrl) audio.src = activeUrl;

    if (shouldPlay) {
      syncVisualSignal(true);
      lienzo?.setAudio(true, sampleEnvelope());
      lienzo?.triggerSlash();
      audio.play().then(() => {
        if (!audioRaf) audioRaf = requestAnimationFrame(loopAudioVisual);
      }).catch(() => {});
    } else {
      syncVisualSignal(false);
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
      lienzo?.setAudio(true, sampleEnvelope());
      lienzo?.triggerSlash();
      audio.play().then(() => {
        if (!audioRaf) audioRaf = requestAnimationFrame(loopAudioVisual);
      }).catch(() => {});
    } else {
      audio.pause();
      syncVisualSignal(false);
      lienzo?.setAudio(false, 0);
      if (audioRaf) {
        cancelAnimationFrame(audioRaf);
        audioRaf = 0;
      }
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

  barPlay?.addEventListener("click", toggleCurrent);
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

  audio.addEventListener("ended", () => {
    const idx = buttons.indexOf(activeBtn);
    if (idx >= 0 && idx + 1 < buttons.length) {
      loadTrack(buttons[idx + 1], true);
    } else {
      syncVisualSignal(false);
      lienzo?.setAudio(false, 0);
    }
  });

  audio.addEventListener("timeupdate", updateProgress);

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
      const { createLienzoV17 } = await import("./lienzo-v17.js");
      lienzo = await createLienzoV17({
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
setupMateriaBench();
setupTriadStage();
setupLightbox();
setupCensorBars();
initSystem();
