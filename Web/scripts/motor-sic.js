// Motor interactivo editorial V08 de [SIC] — 01 Manifiesto (index.html).
// Conecta con sic-session.js para transporte sonoro persistente entre paginas,
// coreografia 3D SILENCE / SIGNAL / TRACE en scroll, tocadiscos tactil con
// scrubbing angular y brazo fonocaptor, Bastidor Impasto 3D de 3 medios y
// transferencia directa de obras hacia la Prensa de Collage de El Laboratorio.

import { TRACK_ENVELOPES } from "./audio-envelopes.js";
import { initSicEcosystem, saveLabTransfer } from "./sic-session.js";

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
      modalImg.alt = btn.dataset.artTitle || "Lámina editorial de [SIC]";
      modalTitle.textContent = btn.dataset.artTitle || "LÁMINA EDITORIAL DE [SIC]";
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

    const photoToggle = card.querySelector("[data-photo-alt]");
    const cardImg = card.querySelector(".sic-member-card__img");
    if (photoToggle && cardImg) {
      const defaultText = photoToggle.textContent || "Otra Toma";
      photoToggle.addEventListener("click", () => {
        const primary = cardImg.dataset.primarySrc || cardImg.getAttribute("src") || "";
        const secondary = photoToggle.dataset.photoAlt || "";
        if (!secondary) return;
        const showingAlt = cardImg.dataset.showingAlt === "true";
        cardImg.src = showingAlt ? primary : secondary;
        cardImg.dataset.showingAlt = String(!showingAlt);
        photoToggle.textContent = showingAlt ? defaultText : "Retrato 01";
        activateMember(memberKey);
      });
    }

    const playBtn = card.querySelector("[data-member-track]");
    if (playBtn) {
      playBtn.addEventListener("click", () => {
        activateMember(memberKey);
        callbacks.onPlayTitle?.(playBtn.dataset.memberTrack || "");
      });
    }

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
      imgEl.alt = btn.dataset.alt || btn.dataset.moment || "Fotografía en vivo de [SIC]";
      imgEl.src = btn.dataset.photo || "";
      titleEl.textContent = btn.dataset.moment || "";
      descEl.textContent = btn.dataset.desc || "";
    });
  });
}

function setupCensorBars(onToggle = null) {
  document.querySelectorAll(".sic-censor-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = btn.getAttribute("aria-pressed") !== "true";
      btn.setAttribute("aria-pressed", String(next));
      onToggle?.(next);
    });
  });
}

const MEMBER_ATELIER_PRESETS = {
  juan: {
    backdrop: "./assets/v17/live-juan-ataque-760.webp",
    lightXY: [0.95, 0.72],
    rimColor: 0xd21f2b,
    rotY: -0.22,
    rotX: 0.12,
    tool: "espatula",
    label: "Juan Pablo Hurtado · batería y ataque de espátula bermellón",
  },
  francisco: {
    backdrop: "./assets/v17/live-francisco-bajo-960.webp",
    lightXY: [-0.88, 0.55],
    rimColor: 0x991b1b,
    rotY: 0.2,
    rotX: 0.1,
    tool: "carbon",
    label: "Francisco Valencia · bajo y materia de yeso y carbón",
  },
  daniel: {
    backdrop: "./assets/v17/live-daniel-4750-760.webp",
    lightXY: [0.32, 0.92],
    rimColor: 0xbb0603,
    rotY: -0.14,
    rotX: 0.14,
    tool: "rasgar",
    label: "Daniel Castañeda · guitarra, voz y rasgado a plata",
  },
};

async function initSystem() {
  const root = document.documentElement;
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let escena = null;
  let atelier = null;
  let lenis = null;
  let audioRaf = 0;
  let lastAudioTick = performance.now();
  let currentProgressRatio = 0;
  let manualDiscAngle = 0;
  let isScrubbingVinyl = false;

  const trackButtons = Array.from(document.querySelectorAll(".sic-track-btn[data-audio]"));
  const modeBtns = Array.from(document.querySelectorAll(".sic-mode-btn[data-scene-mode]"));
  const inspectBtn = document.getElementById("sic-inspect-btn");
  const dockStatus = document.getElementById("sic-dock-status");
  const heroEl = document.getElementById("hero");
  const scrapeBtn = document.getElementById("sic-scrape-btn");
  const heroTrigger = document.getElementById("sic-hero-signal");
  const fallbackImg = document.getElementById("sic-hero-fallback-img");
  const atelierToLabBtn = document.getElementById("sic-atelier-to-lab");

  const vinylStage = document.getElementById("sic-vinyl-stage");
  const vinylDisc = document.getElementById("sic-vinyl-disc");
  const tonearm = document.getElementById("sic-tonearm");
  const vinylCover = document.getElementById("sic-vinyl-cover");
  const vinylYear = document.getElementById("sic-vinyl-year");
  const vinylTitle = document.getElementById("sic-vinyl-title");
  const vinylTrack = document.getElementById("sic-vinyl-track");
  const vinylDesc = document.getElementById("sic-vinyl-desc");
  const vinylSpotify = document.getElementById("sic-vinyl-spotify");
  const vinylStationLink = document.getElementById("sic-vinyl-station-link");
  const vinylPlayBtn = document.getElementById("sic-vinyl-play");
  const waveCanvas = document.getElementById("sic-wave-canvas");
  const waveCtx = waveCanvas ? waveCanvas.getContext("2d") : null;
  const releaseCards = Array.from(document.querySelectorAll(".sic-artifact[data-release-card]"));

  const setDockStatus = (msg) => {
    if (dockStatus && msg) dockStatus.textContent = msg;
  };

  const drawWaveform = (activeUrl, progressRatio = 0, isPlaying = false) => {
    if (!waveCanvas || !waveCtx) return;
    const w = waveCanvas.width;
    const h = waveCanvas.height;
    waveCtx.clearRect(0, 0, w, h);

    const env = TRACK_ENVELOPES[activeUrl];
    const bars =
      env && env.length
        ? env
        : Array.from({ length: 64 }, (_, i) => 0.32 + Math.abs(Math.sin(i * 0.35)) * 0.52);
    const count = bars.length;
    const slotW = w / count;
    const barW = Math.max(2, slotW - 2);
    const livePulse = isPlaying ? Math.sin(performance.now() * 0.018) * 0.11 : 0;

    for (let i = 0; i < count; i++) {
      const ratio = i / count;
      const amp = Math.max(
        0.12,
        Math.min(1, bars[i] + (isPlaying && Math.abs(ratio - progressRatio) < 0.06 ? livePulse : 0))
      );
      const bh = amp * (h - 8);
      const bx = i * slotW + 1;
      const by = (h - bh) * 0.5;
      if (ratio <= progressRatio && progressRatio > 0) {
        waveCtx.fillStyle = "#d21f2b";
      } else if (isPlaying && Math.abs(ratio - progressRatio) < 0.03) {
        waveCtx.fillStyle = "#f3f1eb";
      } else {
        waveCtx.fillStyle = "#4b4742";
      }
      waveCtx.fillRect(bx, by, barW, bh);
    }
  };

  const updateTonearmAndDisc = (ratio, isPlaying) => {
    currentProgressRatio = ratio;
    if (tonearm) {
      const deg = (isPlaying || ratio > 0.005 ? 5 : 0) + ratio * 22;
      tonearm.style.transform = `rotate(${deg.toFixed(2)}deg)`;
    }
    if (vinylDisc) {
      vinylDisc.setAttribute("aria-valuenow", String(Math.round(ratio * 100)));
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
    if (vinylStationLink) {
      const node = card.dataset.releaseNode || "signal";
      const trKey = card.dataset.releaseTrack || "mssWhite";
      vinylStationLink.href = `universe.html?node=${encodeURIComponent(node)}&track=${encodeURIComponent(trKey)}`;
    }
    const cardKey = card.dataset.releaseCard || "";
    const angleMap = { "mss-white": 0, sol: 1, asi: 2, "al-reves": 3 };
    escena?.focusSculpture(angleMap[cardKey] ?? 0);
  };

  function syncTrackButtons(track, isPlaying) {
    let matchedBtn = null;
    trackButtons.forEach((btn) => {
      const same =
        btn.dataset.trackKey === track.key ||
        btn.dataset.audio === track.url ||
        (btn.dataset.title || "").toLowerCase() === track.title.toLowerCase();
      if (same) matchedBtn = btn;
      const pressed = Boolean(same && isPlaying);
      btn.setAttribute("aria-pressed", String(pressed));
      const tag = btn.querySelector(".sic-track-btn__tag");
      if (tag) tag.textContent = pressed ? "SONANDO" : "ESCUCHAR";
    });

    if (matchedBtn) {
      const card = matchedBtn.closest(".sic-artifact[data-release-card]");
      if (card) syncTurntableFromCard(card);
    }

    releaseCards.forEach((card) => {
      const hasActive = matchedBtn ? card.contains(matchedBtn) && isPlaying : false;
      card.classList.toggle("is-sounding", hasActive);
    });

    if (vinylStage) vinylStage.classList.toggle("is-spinning", Boolean(isPlaying && !isScrubbingVinyl));
    if (vinylPlayBtn) vinylPlayBtn.textContent = isPlaying ? "Pausar canción" : "Escuchar ahora";
    if (vinylTrack) {
      vinylTrack.textContent = isPlaying ? `Sonando: ${track.title}` : `Pista montada: ${track.title}`;
    }
  }

  // Inicializacion del ecosistema transversal (audio persistente + cortina + reticula)
  const session = initSicEcosystem({
    page: "manifiesto",
    onTrackChange(track) {
      const isPlaying = Boolean(session?.audio && !session.audio.paused);
      syncTrackButtons(track, isPlaying);
      drawWaveform(track.url, 0, isPlaying);
      updateTonearmAndDisc(0, isPlaying);
    },
    onPlayStateChange(isPlaying, track) {
      syncTrackButtons(track, isPlaying);
      if (isPlaying) {
        escena?.triggerSlash();
        lastAudioTick = performance.now();
        if (!audioRaf) audioRaf = requestAnimationFrame(loopAudioVisual);
      } else {
        escena?.setAudio(false, 0);
        atelier?.setAudio(false, 0);
        if (audioRaf) {
          cancelAnimationFrame(audioRaf);
          audioRaf = 0;
        }
        drawWaveform(track.url, currentProgressRatio, false);
        updateTonearmAndDisc(currentProgressRatio, false);
      }
    },
    onTimeUpdate(_cur, _dur, ratio) {
      const tr = session.getActiveTrack();
      const playing = !session.audio.paused;
      drawWaveform(tr.url, ratio, playing);
      updateTonearmAndDisc(ratio, playing);
    },
  });

  syncTrackButtons(session.getActiveTrack(), !session.audio.paused);
  drawWaveform(session.getActiveTrack().url, 0, !session.audio.paused);

  function loopAudioVisual(now) {
    audioRaf = 0;
    if (session.audio.paused) return;
    const dt = Math.min(0.05, Math.max(0.004, ((now || performance.now()) - lastAudioTick) / 1000));
    lastAudioTick = now || performance.now();
    const bands = session.analyzer.sample(dt);
    escena?.setAudioBands(bands);
    atelier?.setAudioBands(bands);
    audioRaf = requestAnimationFrame(loopAudioVisual);
  }

  if (!session.audio.paused) {
    audioRaf = requestAnimationFrame(loopAudioVisual);
  }

  setupCensorBars(() => {
    session.sfx.playShutterCut();
  });

  // Observador de secciones para alternar estado SILENCE / SIGNAL / TRACE y tono de cabecera
  const kvsSections = Array.from(document.querySelectorAll("[data-kvs-section]"));
  if ("IntersectionObserver" in window && kvsSections.length) {
    const kvsObserver = new IntersectionObserver(
      (entries) => {
        const top = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (!top) return;
        const kvsState = top.target.getAttribute("data-kvs-section") || "silence";
        const navTone = top.target.getAttribute("data-nav-section-tone") || "dark";
        session.setKvsState(kvsState, navTone);
      },
      { threshold: [0.18, 0.42, 0.65], rootMargin: "-12% 0px -38% 0px" }
    );
    kvsSections.forEach((sec) => kvsObserver.observe(sec));
  }

  // Hero: Inspeccion 3D y estados escultoricos
  const setHeroInspect = (on) => {
    const active = Boolean(on);
    escena?.setInspect(active);
    heroEl?.classList.toggle("is-inspecting", active);
    if (inspectBtn) {
      inspectBtn.setAttribute("aria-pressed", String(active));
      inspectBtn.textContent = active ? "Cerrar 3D [ESC]" : "Inspección Libre";
    }
    setDockStatus(
      active
        ? "Inspección 3D activa — arrastra para orbitar, rueda para acercar, ESC para salir."
        : "Toca la escultura 3D para fracturar o arrastra para orbitar."
    );
  };

  inspectBtn?.addEventListener("click", () => {
    setHeroInspect(!escena?.isInspecting());
  });

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && escena?.isInspecting()) {
      setHeroInspect(false);
    }
  });

  modeBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const mode = btn.dataset.sceneMode || "pintura";
      const linkedLight = btn.dataset.lightLink || "basalto";
      modeBtns.forEach((m) => m.setAttribute("aria-pressed", String(m === btn)));
      root.dataset.sceneMode = mode;
      escena?.setMode(mode);
      escena?.setLightPreset(linkedLight);
      const labels = {
        pintura: "01 SILENCE · latencia en yeso crudo y espacio contenido.",
        tarima: "02 SIGNAL · corte bermellón y energía directa de escenario.",
        colision: "03 TRACE · fractura mineral y huella persistente.",
      };
      setDockStatus(labels[mode] || "Estado escultórico actualizado.");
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
    session.sfx.playImpact(0.92);
    setDockStatus("Corte bermellón aplicado sobre la escultura y el plano pictórico.");
  });

  heroTrigger?.addEventListener("click", () => {
    session.playTrack("mssWhite");
  });

  vinylPlayBtn?.addEventListener("click", () => {
    session.togglePlay();
  });

  // Scrubbing angular tactil sobre el disco de vinilo (arrastre horario / antihorario)
  if (vinylDisc) {
    let lastAngle = 0;
    const angleFromEvent = (ev) => {
      const rect = vinylDisc.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      return Math.atan2(ev.clientY - cy, ev.clientX - cx);
    };

    vinylDisc.addEventListener("pointerdown", (e) => {
      isScrubbingVinyl = true;
      vinylDisc.classList.add("is-scrubbing");
      vinylStage?.classList.remove("is-spinning");
      vinylDisc.setPointerCapture?.(e.pointerId);
      lastAngle = angleFromEvent(e);
      session.enableSfxNow();
      session.sfx.playNeedleDrop();
    });

    vinylDisc.addEventListener("pointermove", (e) => {
      if (!isScrubbingVinyl) return;
      const curAngle = angleFromEvent(e);
      let delta = curAngle - lastAngle;
      if (delta > Math.PI) delta -= Math.PI * 2;
      if (delta < -Math.PI) delta += Math.PI * 2;
      lastAngle = curAngle;

      manualDiscAngle += (delta * 180) / Math.PI;
      vinylDisc.style.transform = `translateY(-50%) rotate(${manualDiscAngle.toFixed(1)}deg)`;

      // Una vuelta completa (2*PI) avanza o retrocede 22% de la pista
      const nextRatio = Math.max(0, Math.min(1, currentProgressRatio + (delta / (Math.PI * 2)) * 0.22));
      session.seekRatio(nextRatio);
    });

    const endScrub = () => {
      if (!isScrubbingVinyl) return;
      isScrubbingVinyl = false;
      vinylDisc.classList.remove("is-scrubbing");
      vinylDisc.style.transform = "";
      if (!session.audio.paused) {
        vinylStage?.classList.add("is-spinning");
      }
    };

    vinylDisc.addEventListener("pointerup", endScrub);
    vinylDisc.addEventListener("pointercancel", endScrub);

    vinylDisc.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") {
        e.preventDefault();
        session.seekRatio(Math.min(1, currentProgressRatio + 0.04));
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        session.seekRatio(Math.max(0, currentProgressRatio - 0.04));
      }
    });
  }

  waveCanvas?.addEventListener("click", (e) => {
    const rect = waveCanvas.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
    session.seekRatio(ratio);
    if (session.audio.paused) {
      session.togglePlay();
    }
  });

  // Botones de pistas y tarjetas de albumes
  trackButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.trackKey || btn.dataset.title || "mssWhite";
      session.playTrack(key);
    });
  });

  releaseCards.forEach((card) => {
    card.querySelector(".sic-artifact__focus")?.addEventListener("click", () => {
      syncTurntableFromCard(card);
      const firstTrackBtn = card.querySelector(".sic-track-btn[data-track-key]");
      if (firstTrackBtn?.dataset.trackKey) {
        session.selectTrack(firstTrackBtn.dataset.trackKey, false);
      }
    });
  });

  // Bastidor Impasto 3D + envio directo a la Prensa de Collage de El Laboratorio
  try {
    const { initAtelier3D } = await import("./atelier-3d.js");
    atelier = initAtelier3D({
      onStroke() {
        session.sfx.playBrushLoad(0.8);
      },
      onMusicPaintToggle(enabled) {
        if (enabled && session.audio.paused) {
          session.togglePlay();
        }
      },
    });
  } catch {
    atelier = null;
  }

  atelierToLabBtn?.addEventListener("click", () => {
    const dataUrl = atelier?.exportDataUrl?.() || "";
    saveLabTransfer({
      collageImage: dataUrl,
      backdropUrl: atelier?.getCurrentBackdrop?.() || "./assets/v17/banda-shuffle-stage.webp",
      headline: "LA PINTURA SE VUELVE MATERIA.",
      source: "Bastidor Impasto 3D",
    });
    session.navigateWithShutter("laboratory.html?from=atelier#prensa");
  });

  setupBandStage({
    onPlayTitle(trackTitle) {
      session.playTrack(trackTitle);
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
      }
      document.querySelectorAll("[data-atelier-bg]").forEach((b) => {
        b.setAttribute("aria-pressed", String(b.dataset.atelierBg === photoUrl));
      });
      const target = document.getElementById("lienzo");
      if (target) {
        if (lenis) lenis.scrollTo(target, { offset: -58 });
        else target.scrollIntoView({ behavior: "smooth" });
      }
    },
  });

  if (!reduced) {
    try {
      const mod = await import("./vendor/lenis.mjs");
      const Lenis = mod.default;
      lenis = new Lenis({
        duration: 1.02,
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
          session.sfx.playImpact(1.0);
          setDockStatus("Impacto 3D registrado · pigmento y retroceso elástico.");
        },
        onModeChange: () => {
          session.sfx.playModeShift();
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
        lenis.scrollTo(target, { offset: -58 });
      });
    });
  }
}

setupArtModal();
setupLiveReel();
initSystem();
