// Motor editorial, audio real R2 sincronizado con envolventes acusticas y visor 35mm para [SIC] V17.
// Bajo prefers-reduced-motion: reduce mantiene estado estatico legible (gl-off) sin montar WebGL.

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

  btn.addEventListener("click", () => {
    setOpen(!drawer.classList.contains("is-open"));
  });

  drawer.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => setOpen(false));
  });

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && drawer.classList.contains("is-open")) {
      setOpen(false);
      btn.focus();
    }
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
      const src = btn.dataset.photo || "";
      const w = Number(btn.dataset.w || 960);
      const h = Number(btn.dataset.h || 640);
      const file = btn.dataset.file || "ARCHIVO VERIFICADO";
      const desc = btn.dataset.desc || "";
      const alt = btn.dataset.alt || file;

      frames.forEach((other) => other.setAttribute("aria-pressed", String(other === btn)));
      imgEl.width = w;
      imgEl.height = h;
      imgEl.alt = alt;
      imgEl.src = src;
      fileEl.textContent = file;
      descEl.textContent = desc;
    });
  });
}

async function initSystem() {
  const root = document.documentElement;
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let fisura = null;
  let envelopes = {};

  try {
    const mod = await import("./audio-envelopes.js");
    envelopes = mod.TRACK_ENVELOPES || {};
  } catch {
    envelopes = {};
  }

  // Consola de escucha conectada directamente a los masters WAV en R2 (media.releven.cc)
  const buttons = Array.from(document.querySelectorAll(".sic-track-btn[data-audio]"));
  const heroTrigger = document.getElementById("sic-hero-signal");
  const navPill = document.getElementById("sic-nav-state");
  const navStateLabel = document.getElementById("sic-nav-state-label");
  const barPlay = document.getElementById("sic-bar-play");
  const barTitle = document.getElementById("sic-bar-title");
  const barMeta = document.getElementById("sic-bar-meta");
  const barTime = document.getElementById("sic-bar-time");
  const barRail = document.getElementById("sic-bar-rail");
  const barFill = document.getElementById("sic-bar-fill");

  const audio = new Audio();
  audio.preload = "none";
  let activeBtn = buttons[0] || null;
  let activeUrl = activeBtn?.dataset.audio || "";
  let audioRaf = 0;

  const sampleEnvelope = () => {
    const env = envelopes[activeUrl];
    if (!env || !env.length) return 0.55;
    const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 220;
    const progress = Math.max(0, Math.min(0.999, (audio.currentTime || 0) / dur));
    const exact = progress * (env.length - 1);
    const i0 = Math.floor(exact);
    const i1 = Math.min(env.length - 1, i0 + 1);
    const frac = exact - i0;
    const base = env[i0] * (1 - frac) + env[i1] * frac;
    const pulse = 0.08 * Math.sin(performance.now() * 0.025);
    return Math.max(0.12, Math.min(1, base + pulse));
  };

  const syncVisualSignal = (isActive) => {
    root.dataset.signal = isActive ? "active" : "silence";
    if (barPlay) barPlay.textContent = isActive ? "PAUSAR" : "REPRODUCIR";
    if (navStateLabel) {
      navStateLabel.textContent = isActive
        ? `SIGNAL · ${(activeBtn?.dataset.title || "ACTIVA").toUpperCase()}`
        : "STATE // SILENCE";
    }
    buttons.forEach((b) => {
      const pressed = isActive && b === activeBtn;
      b.setAttribute("aria-pressed", String(pressed));
      const tag = b.querySelector(".sic-track-btn__tag");
      if (tag) tag.textContent = pressed ? "SONANDO" : "ESCUCHAR";
    });
    if (heroTrigger && activeBtn === buttons[0]) {
      heroTrigger.textContent = isActive ? "Pausar señal · Mss White" : "Activar señal · Mss White";
    }
  };

  const tickAudio = () => {
    const active = root.dataset.signal === "active" && !audio.ended;
    if (!active) {
      cancelAnimationFrame(audioRaf);
      audioRaf = 0;
      fisura?.setAudio(false, 0);
      return;
    }
    fisura?.setAudio(true, sampleEnvelope());
    audioRaf = requestAnimationFrame(tickAudio);
  };

  const loadTrack = (btn, shouldPlay) => {
    if (!btn) return;
    const src = btn.dataset.audio || "";
    const title = btn.dataset.title || "Señal [SIC]";
    const release = btn.dataset.release || "Archivo";
    const dur = btn.dataset.duration || "00:00";

    activeBtn = btn;
    activeUrl = src;
    if (barTitle) barTitle.textContent = title;
    if (barMeta) barMeta.textContent = `${release} · Master WAV`;

    if (audio.src !== src) {
      audio.src = src;
      if (barFill) barFill.style.width = "0%";
      if (barTime) barTime.textContent = `00:00 / ${dur}`;
    }

    if (shouldPlay) {
      fisura?.burst(1.1);
      syncVisualSignal(true);
      fisura?.setAudio(true, sampleEnvelope());
      if (!audioRaf) tickAudio();
      audio.play()
        .then(() => {
          syncVisualSignal(true);
          if (!audioRaf) tickAudio();
        })
        .catch(() => {
          if (barMeta) barMeta.textContent = `${release} · Audio pausado o bloqueado`;
          syncVisualSignal(false);
          fisura?.setAudio(false, 0);
        });
    } else {
      syncVisualSignal(false);
    }
  };

  buttons.forEach((btn) => {
    btn.addEventListener("click", () => {
      if (btn === activeBtn && audio.src && !audio.paused) {
        audio.pause();
        syncVisualSignal(false);
        fisura?.setAudio(false, 0);
      } else {
        loadTrack(btn, true);
      }
    });
  });

  if (heroTrigger && buttons[0]) {
    heroTrigger.addEventListener("click", () => {
      if (activeBtn === buttons[0] && audio.src && !audio.paused) {
        audio.pause();
        syncVisualSignal(false);
        fisura?.setAudio(false, 0);
      } else {
        loadTrack(buttons[0], true);
      }
    });
  }

  const toggleCurrent = () => {
    if (!activeBtn) return;
    if (!audio.src) {
      loadTrack(activeBtn, true);
      return;
    }
    if (audio.paused) {
      fisura?.burst(0.95);
      syncVisualSignal(true);
      fisura?.setAudio(true, sampleEnvelope());
      if (!audioRaf) tickAudio();
      audio.play().catch(() => syncVisualSignal(false));
    } else {
      audio.pause();
      syncVisualSignal(false);
      fisura?.setAudio(false, 0);
    }
  };

  barPlay?.addEventListener("click", toggleCurrent);
  navPill?.addEventListener("click", toggleCurrent);

  audio.addEventListener("timeupdate", () => {
    const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
    const pct = dur ? Math.min(100, (audio.currentTime / dur) * 100) : 0;
    if (barFill) barFill.style.width = `${pct.toFixed(1)}%`;
    const totalLabel = dur ? formatTime(dur) : (activeBtn?.dataset.duration || "00:00");
    if (barTime) barTime.textContent = `${formatTime(audio.currentTime)} / ${totalLabel}`;
  });

  audio.addEventListener("ended", () => {
    const idx = buttons.indexOf(activeBtn);
    const next = buttons[(idx + 1) % buttons.length];
    if (next && next !== activeBtn) loadTrack(next, true);
    else {
      syncVisualSignal(false);
      fisura?.setAudio(false, 0);
    }
  });

  barRail?.addEventListener("click", (e) => {
    if (!audio.duration || !Number.isFinite(audio.duration)) return;
    const r = barRail.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - r.left) / Math.max(1, r.width)));
    audio.currentTime = ratio * audio.duration;
  });

  if (reduced) {
    root.classList.remove("mov", "gl-on");
    root.classList.add("gl-off");
    return;
  }

  // Desplazamiento suave con Lenis + anclas limpias
  try {
    const { default: Lenis } = await import("./vendor/lenis.mjs");
    const lenis = new Lenis({
      duration: 0.95,
      easing: (t) => 1 - Math.pow(1 - t, 3),
      smoothWheel: true,
    });
    const loop = (time) => {
      lenis.raf(time);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);

    document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
      anchor.addEventListener("click", (e) => {
        const id = anchor.getAttribute("href");
        if (!id || id.length < 2) return;
        const target = document.querySelector(id);
        if (!target) return;
        e.preventDefault();
        lenis.scrollTo(target, { offset: -54 });
      });
    });
  } catch {
    /* scroll nativo */
  }

  // Arranque diferido del lienzo WebGL La Grieta
  const fail = () => {
    root.classList.remove("gl-on");
    root.classList.add("gl-off");
    fisura?.destroy();
    fisura = null;
  };

  const bootGl = async () => {
    const host = document.querySelector(".sic-gl");
    if (!host) return;
    try {
      const { createFisuraSic } = await import("./fisura-sic.js");
      fisura = await createFisuraSic({
        host,
        finePointer: fine,
        onLost: fail,
      });
      root.classList.add("gl-on");
      if (!audio.paused && audio.src) fisura.setAudio(true, sampleEnvelope());
    } catch {
      fail();
    }
  };

  if ("requestIdleCallback" in window) {
    window.requestIdleCallback(bootGl, { timeout: 1200 });
  } else {
    window.setTimeout(bootGl, 180);
  }
}

setupMenu();
setupLightbox();
initSystem();
