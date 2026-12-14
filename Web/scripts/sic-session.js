// Nucleo transversal de sesion, audio persistente, transiciones editoriales
// y transferencia de evidencia entre las 3 superficies de [SIC]:
//   01 Manifiesto (index.html)
//   02 El Laboratorio (laboratory.html)
//   03 Estacion 3D (universe.html)

import { TRACK_ENVELOPES } from "./audio-envelopes.js";
import { createThreeBandAnalyzer, createSicSfx } from "./audio-reactive.js";

const AUDIO_STORAGE_KEY = "sic_ecosystem_audio_v2";
const TRANSFER_STORAGE_KEY = "sic_ecosystem_transfer_v2";

export const SIC_TRACK_CATALOG = [
  {
    key: "mssWhite",
    title: "Mss White",
    release: "Mss White · Single 2025",
    year: "2025",
    duration: "03:46",
    durationSec: 226,
    cover: "./assets/v17/cover-mss-white-360.webp",
    stationNode: "signal",
    freqMhz: 102.6,
    url: "https://media.releven.cc/bands/sic/audio/2026/10/d59f1567730375188b8f497875b6c5b6.wav",
  },
  {
    key: "desdeSol",
    title: "Desde que el sol brilla",
    release: "Desde que el sol brilla · LP 2024",
    year: "2024",
    duration: "05:42",
    durationSec: 342,
    cover: "./assets/v17/cover-desde-sol-360.webp",
    stationNode: "silence",
    freqMhz: 94.8,
    url: "https://media.releven.cc/bands/sic/audio/2026/10/69e1f89d1eb2dbc236866450723243a3.wav",
  },
  {
    key: "animal",
    title: "Animal",
    release: "Desde que el sol brilla · LP 2024",
    year: "2024",
    duration: "04:08",
    durationSec: 248,
    cover: "./assets/v17/cover-desde-sol-360.webp",
    stationNode: "tren",
    freqMhz: 98.2,
    url: "https://media.releven.cc/bands/sic/audio/2026/10/3e4bcbf49346fba93a08144a5b50729a.wav",
  },
  {
    key: "laIndicada",
    title: "La indicada",
    release: "Desde que el sol brilla · LP 2024",
    year: "2024",
    duration: "02:49",
    durationSec: 169,
    cover: "./assets/v17/cover-desde-sol-360.webp",
    stationNode: "lienzos",
    freqMhz: 95.6,
    url: "https://media.releven.cc/bands/sic/audio/2026/10/054fd2b1eee36e7b89503333799e5a91.wav",
  },
  {
    key: "irreal",
    title: "Irreal",
    release: "Desde que el sol brilla · LP 2024",
    year: "2024",
    duration: "04:28",
    durationSec: 268,
    cover: "./assets/v17/cover-desde-sol-360.webp",
    stationNode: "cristal",
    freqMhz: 99.8,
    url: "https://media.releven.cc/bands/sic/audio/2026/10/163f37f62531b1c22f0c6e636d6e0245.wav",
  },
  {
    key: "sabesBien",
    title: "Sabes Bien!",
    release: "Desde que el sol brilla · LP 2024",
    year: "2024",
    duration: "04:17",
    durationSec: 257,
    cover: "./assets/v17/cover-desde-sol-360.webp",
    stationNode: "falla",
    freqMhz: 101.1,
    url: "https://media.releven.cc/bands/sic/audio/2026/10/19dc7c526da578d978e26c4d5ca0c137.wav",
  },
  {
    key: "uroboros",
    title: "Uroboros",
    release: "Desde que el sol brilla · LP 2024",
    year: "2024",
    duration: "04:10",
    durationSec: 250,
    cover: "./assets/v17/cover-desde-sol-360.webp",
    stationNode: "cristal",
    freqMhz: 106.0,
    url: "https://media.releven.cc/bands/sic/audio/2026/10/8e8cfe02bba540d6fc35ed88c6e782a6.wav",
  },
  {
    key: "alReves",
    title: "Al revés",
    release: "Al revés · EP 2018",
    year: "2018",
    duration: "04:27",
    durationSec: 267,
    cover: "./assets/v17/cover-al-reves-360.webp",
    stationNode: "trace",
    freqMhz: 90.4,
    url: "https://media.releven.cc/bands/sic/audio/2026/10/f5861271d3ae05b0fe652758f5f0866b.wav",
  },
  {
    key: "nuevoCorazon",
    title: "Nuevo Corazón",
    release: "Al revés · EP 2018",
    year: "2018",
    duration: "04:56",
    durationSec: 296,
    cover: "./assets/v17/cover-al-reves-360.webp",
    stationNode: "trace",
    freqMhz: 91.9,
    url: "https://media.releven.cc/bands/sic/audio/2026/10/48f91f541bc8b245c330d41992985de1.wav",
  },
  {
    key: "elJuego",
    title: "El juego",
    release: "Al revés · EP 2018",
    year: "2018",
    duration: "04:13",
    durationSec: 253,
    cover: "./assets/v17/cover-al-reves-360.webp",
    stationNode: "trace",
    freqMhz: 93.1,
    url: "https://media.releven.cc/bands/sic/audio/2026/10/d6c3fecf34e78d46038d462dfef4a50b.wav",
  },
];

export function formatSicTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return "00:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function findSicTrack(query) {
  if (!query) return SIC_TRACK_CATALOG[0];
  const norm = String(query)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
  return (
    SIC_TRACK_CATALOG.find(
      (t) =>
        t.key.toLowerCase() === norm ||
        t.url === query ||
        t.title
          .toLowerCase()
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "") === norm
    ) || SIC_TRACK_CATALOG[0]
  );
}

export function saveLabTransfer(payload) {
  try {
    const existing = peekLabTransfer() || {};
    const merged = {
      ...existing,
      ...payload,
      updatedAt: Date.now(),
    };
    sessionStorage.setItem(TRANSFER_STORAGE_KEY, JSON.stringify(merged));
    return merged;
  } catch {
    return payload;
  }
}

export function peekLabTransfer() {
  try {
    const raw = sessionStorage.getItem(TRANSFER_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearLabTransferField(field) {
  try {
    const cur = peekLabTransfer();
    if (!cur) return;
    delete cur[field];
    sessionStorage.setItem(TRANSFER_STORAGE_KEY, JSON.stringify(cur));
  } catch {
    // Sin persistencia en modos privados estrictos
  }
}

function readStoredAudioState() {
  try {
    const raw = sessionStorage.getItem(AUDIO_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function writeStoredAudioState(state) {
  try {
    sessionStorage.setItem(
      AUDIO_STORAGE_KEY,
      JSON.stringify({
        ...state,
        savedAt: Date.now(),
      })
    );
  } catch {
    // Ignorar errores de cuota
  }
}

/**
 * Inicializa la capa transversal V08 (cabecera movil, cortina de transicion,
 * reticula contextual y transporte sonoro persistente) en cualquier pagina.
 */
export function initSicEcosystem(options = {}) {
  const {
    page = "manifiesto", // "manifiesto" | "laboratorio" | "estacion"
    onTrackChange = null,
    onPlayStateChange = null,
    onTimeUpdate = null,
  } = options;

  const root = document.documentElement;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  const audio = new Audio();
  audio.preload = "metadata";
  const analyzer = createThreeBandAnalyzer(audio, TRACK_ENVELOPES);
  const sfx = createSicSfx();

  // Elementos UI globales presentes en las 3 paginas
  const menuBtn = document.getElementById("sic-global-menu-btn");
  const drawer = document.getElementById("sic-global-drawer");
  const navListenBtn = document.getElementById("sic-global-listen-btn");
  const navListenLabel = document.getElementById("sic-global-listen-label");
  const kvsLabel = document.getElementById("sic-kvs-state-label");

  const gpPlay = document.getElementById("sic-gp-play");
  const gpPrev = document.getElementById("sic-gp-prev");
  const gpNext = document.getElementById("sic-gp-next");
  const gpTitle = document.getElementById("sic-gp-title");
  const gpAlbum = document.getElementById("sic-gp-album");
  const gpRail = document.getElementById("sic-gp-rail");
  const gpFill = document.getElementById("sic-gp-fill");
  const gpTime = document.getElementById("sic-gp-time");
  const gpSfx = document.getElementById("sic-gp-sfx");
  const gpJump = document.getElementById("sic-gp-jump");

  // Cortina editorial de ruta
  let shutter = document.querySelector(".sic-route-shutter");
  if (!shutter && !reducedMotion) {
    shutter = document.createElement("div");
    shutter.className = "sic-route-shutter is-closing";
    shutter.setAttribute("aria-hidden", "true");
    shutter.innerHTML = `<span class="sic-route-shutter__stamp">[ S I C ] · TRANSICIÓN DE SEÑAL</span>`;
    document.body.appendChild(shutter);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        shutter.classList.remove("is-closing");
        shutter.classList.add("is-opening");
      });
    });
  }

  // Reticula contextual para lienzos y superficies 3D
  let reticle = document.querySelector(".sic-cursor-reticle");
  let reticleTag = null;
  if (finePointer && !reticle) {
    reticle = document.createElement("div");
    reticle.className = "sic-cursor-reticle";
    reticle.setAttribute("aria-hidden", "true");
    reticle.innerHTML = `<span class="sic-cursor-reticle__cross"></span><span class="sic-cursor-reticle__tag">INTERACTUAR</span>`;
    document.body.appendChild(reticle);
    reticleTag = reticle.querySelector(".sic-cursor-reticle__tag");

    window.addEventListener(
      "pointermove",
      (e) => {
        const overUi = e.target?.closest?.(
          "button, a, input, textarea, select, label, header, aside, .sic-global-player, .uni-state-bar, .uni-marker"
        );
        if (overUi) {
          reticle.classList.remove("is-visible");
          return;
        }
        const target = e.target?.closest?.("[data-cursor]");
        if (!target) {
          reticle.classList.remove("is-visible");
          return;
        }
        const label = target.getAttribute("data-cursor") || "";
        if (reticleTag && label) reticleTag.textContent = label;
        reticle.style.transform = `translate3d(${e.clientX + 14}px, ${e.clientY + 14}px, 0)`;
        reticle.classList.add("is-visible");
      },
      { passive: true }
    );
  }

  // Estado inicial de pista + posicion restaurado desde URL o sessionStorage
  const params = new URLSearchParams(window.location.search);
  const stored = readStoredAudioState();
  const initialTrack = params.get("track")
    ? findSicTrack(params.get("track"))
    : stored?.trackKey
      ? findSicTrack(stored.trackKey)
      : SIC_TRACK_CATALOG[0];

  let activeIndex = Math.max(
    0,
    SIC_TRACK_CATALOG.findIndex((t) => t.key === initialTrack.key)
  );
  let pendingSeekTime = Number.isFinite(Number(stored?.currentTime))
    ? Math.max(0, Number(stored.currentTime))
    : 0;
  let resumeArmed = Boolean(stored?.wasPlaying && Date.now() - (stored?.savedAt || 0) < 1000 * 60 * 30);
  let sfxActive = stored?.sfxEnabled !== undefined ? Boolean(stored.sfxEnabled) : true;
  sfx.setEnabled(false); // Solo emite sonido tras gesto o reproduccion activa

  function getActiveTrack() {
    return SIC_TRACK_CATALOG[activeIndex] || SIC_TRACK_CATALOG[0];
  }

  function persistNow(overridePlaying = null) {
    const tr = getActiveTrack();
    const isPlaying = overridePlaying !== null ? overridePlaying : Boolean(audio.src && !audio.paused);
    const cur = Number.isFinite(audio.currentTime) && audio.currentTime > 0 ? audio.currentTime : pendingSeekTime;
    writeStoredAudioState({
      trackKey: tr.key,
      currentTime: cur,
      wasPlaying: isPlaying,
      sfxEnabled: sfxActive,
    });
  }

  function syncUi() {
    const tr = getActiveTrack();
    const isPlaying = Boolean(audio.src && !audio.paused);
    root.dataset.signal = isPlaying ? "active" : "silence";
    sfx.setEnabled(sfxActive && isPlaying);

    if (gpTitle) gpTitle.textContent = tr.title;
    if (gpAlbum) gpAlbum.textContent = tr.release;

    const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : tr.durationSec;
    const cur = Number.isFinite(audio.currentTime) && audio.currentTime > 0 ? audio.currentTime : pendingSeekTime;
    const pct = dur > 0 ? Math.min(100, Math.max(0, (cur / dur) * 100)) : 0;

    if (gpFill) gpFill.style.width = `${pct.toFixed(2)}%`;
    if (gpTime) gpTime.textContent = `${formatSicTime(cur)} / ${formatSicTime(dur)}`;

    if (gpPlay) {
      if (isPlaying) {
        gpPlay.textContent = "PAUSAR";
      } else if (resumeArmed && cur > 1) {
        gpPlay.textContent = `REANUDAR ${formatSicTime(cur)}`;
      } else {
        gpPlay.textContent = "ESCUCHAR";
      }
    }

    if (navListenLabel) {
      navListenLabel.textContent = isPlaying ? `SONANDO · ${tr.title}` : `ESCUCHAR · ${tr.title}`;
    }
    if (navListenBtn) {
      navListenBtn.setAttribute("aria-pressed", String(isPlaying));
    }
    if (gpSfx) {
      gpSfx.setAttribute("aria-pressed", String(sfxActive));
      gpSfx.textContent = sfxActive ? "SFX: ON" : "SFX: OFF";
    }
    if (gpJump) {
      if (page === "estacion") {
        gpJump.href = `laboratory.html?track=${encodeURIComponent(tr.key)}#radio`;
        gpJump.textContent = "Abrir en Radio Lab";
      } else {
        gpJump.href = `universe.html?node=${encodeURIComponent(tr.stationNode)}&track=${encodeURIComponent(tr.key)}`;
        gpJump.textContent = "Ver en Estación 3D";
      }
    }
  }

  function applyPendingSeek() {
    if (pendingSeekTime > 0 && Number.isFinite(audio.duration) && audio.duration > 1) {
      audio.currentTime = Math.min(audio.duration - 0.5, pendingSeekTime);
      pendingSeekTime = 0;
    }
  }

  function loadTrackByIndex(idx, { autoplay = false, preserveTime = false } = {}) {
    activeIndex = ((idx % SIC_TRACK_CATALOG.length) + SIC_TRACK_CATALOG.length) % SIC_TRACK_CATALOG.length;
    const tr = getActiveTrack();
    if (!preserveTime) {
      pendingSeekTime = 0;
      resumeArmed = false;
    }
    if (audio.src !== tr.url) {
      audio.src = tr.url;
      analyzer.setTrack(tr.url);
    }
    syncUi();
    onTrackChange?.(tr, activeIndex);
    persistNow(autoplay);

    if (autoplay) {
      playCurrent();
    }
  }

  async function playCurrent() {
    const tr = getActiveTrack();
    if (!audio.src || audio.src !== tr.url) {
      audio.src = tr.url;
      analyzer.setTrack(tr.url);
    }
    analyzer.resumeIfNeeded();
    try {
      await audio.play();
      applyPendingSeek();
      resumeArmed = false;
      sfx.setEnabled(sfxActive);
      syncUi();
      persistNow(true);
      onPlayStateChange?.(true, tr);
      return true;
    } catch {
      // Autoplay bloqueado sin gesto directo: mantener armada la posicion exacta
      syncUi();
      onPlayStateChange?.(false, tr);
      return false;
    }
  }

  function pauseCurrent() {
    audio.pause();
    resumeArmed = false;
    syncUi();
    persistNow(false);
    onPlayStateChange?.(false, getActiveTrack());
  }

  function togglePlay() {
    if (audio.src && !audio.paused) {
      pauseCurrent();
    } else {
      if (sfxActive) {
        sfx.setEnabled(true);
        sfx.playNeedleDrop();
      }
      playCurrent();
    }
  }

  function playTrack(query) {
    const found = findSicTrack(query);
    const idx = SIC_TRACK_CATALOG.findIndex((t) => t.key === found.key);
    const sameTrack = idx === activeIndex && Boolean(audio.src);
    if (sameTrack && !audio.paused) {
      pauseCurrent();
      return found;
    }
    loadTrackByIndex(idx >= 0 ? idx : 0, { autoplay: true, preserveTime: sameTrack });
    return found;
  }

  function selectTrack(query, autoplay = false) {
    const found = findSicTrack(query);
    const idx = SIC_TRACK_CATALOG.findIndex((t) => t.key === found.key);
    loadTrackByIndex(idx >= 0 ? idx : 0, { autoplay, preserveTime: false });
    return found;
  }

  function seekRatio(ratio) {
    const tr = getActiveTrack();
    const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : tr.durationSec;
    const clamped = Math.max(0, Math.min(1, ratio));
    const targetSec = clamped * dur;
    if (Number.isFinite(audio.duration) && audio.duration > 0) {
      audio.currentTime = targetSec;
      pendingSeekTime = 0;
    } else {
      pendingSeekTime = targetSec;
    }
    syncUi();
    persistNow();
    onTimeUpdate?.(targetSec, dur, clamped);
  }

  function setKvsState(stateKey, tone = null) {
    const clean = String(stateKey || "silence").toLowerCase();
    root.dataset.kvsState = clean;
    if (kvsLabel) kvsLabel.textContent = clean.toUpperCase();
    if (tone) {
      root.dataset.navTone = tone;
    }
  }

  // Eventos del elemento <audio>
  audio.addEventListener("loadedmetadata", () => {
    applyPendingSeek();
    syncUi();
  });

  audio.addEventListener("timeupdate", () => {
    syncUi();
    const tr = getActiveTrack();
    const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : tr.durationSec;
    const cur = audio.currentTime || 0;
    onTimeUpdate?.(cur, dur, dur > 0 ? cur / dur : 0);
    if (Math.floor(cur) % 2 === 0) persistNow();
  });

  audio.addEventListener("play", () => {
    syncUi();
    persistNow(true);
    onPlayStateChange?.(true, getActiveTrack());
  });

  audio.addEventListener("pause", () => {
    syncUi();
    persistNow(false);
    onPlayStateChange?.(false, getActiveTrack());
  });

  audio.addEventListener("ended", () => {
    loadTrackByIndex(activeIndex + 1, { autoplay: true, preserveTime: false });
  });

  window.addEventListener("pagehide", () => persistNow());

  // Controles de la barra global
  gpPlay?.addEventListener("click", togglePlay);
  navListenBtn?.addEventListener("click", togglePlay);
  gpPrev?.addEventListener("click", () => {
    sfx.playAnalogDetent(0.25);
    loadTrackByIndex(activeIndex - 1, { autoplay: !audio.paused, preserveTime: false });
  });
  gpNext?.addEventListener("click", () => {
    sfx.playAnalogDetent(0.75);
    loadTrackByIndex(activeIndex + 1, { autoplay: !audio.paused, preserveTime: false });
  });

  gpSfx?.addEventListener("click", () => {
    sfxActive = !sfxActive;
    sfx.setEnabled(sfxActive);
    if (sfxActive) sfx.playAnalogDetent(0.6);
    syncUi();
    persistNow();
  });

  gpRail?.addEventListener("pointerdown", (e) => {
    const scrub = (ev) => {
      const rect = gpRail.getBoundingClientRect();
      if (!rect.width) return;
      seekRatio((ev.clientX - rect.left) / rect.width);
    };
    scrub(e);
    gpRail.setPointerCapture?.(e.pointerId);
    const onMove = (ev) => scrub(ev);
    const onUp = (ev) => {
      try {
        if (ev?.pointerId !== undefined) gpRail.releasePointerCapture?.(ev.pointerId);
      } catch {
        // Ignorar si ya fue liberado
      }
      gpRail.removeEventListener("pointermove", onMove);
      gpRail.removeEventListener("pointerup", onUp);
      gpRail.removeEventListener("pointercancel", onUp);
    };
    gpRail.addEventListener("pointermove", onMove);
    gpRail.addEventListener("pointerup", onUp);
    gpRail.addEventListener("pointercancel", onUp);
  });

  // Cajon movil unificado
  if (menuBtn && drawer) {
    const setDrawer = (open) => {
      drawer.classList.toggle("is-open", open);
      menuBtn.setAttribute("aria-expanded", String(open));
      menuBtn.textContent = open ? "Cerrar" : "Índice";
    };
    menuBtn.addEventListener("click", () => setDrawer(!drawer.classList.contains("is-open")));
    drawer.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => setDrawer(false)));
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && drawer.classList.contains("is-open")) {
        setDrawer(false);
        menuBtn.focus();
      }
    });
  }

  // Interceptar navegacion interna entre las 3 superficies para guardar audio y correr cortina 210ms
  function navigateWithShutter(href) {
    persistNow();
    if (sfxActive && !audio.paused) sfx.playShutterCut();
    if (reducedMotion || !shutter) {
      window.location.href = href;
      return;
    }
    shutter.classList.remove("is-opening");
    shutter.classList.add("is-closing");
    window.setTimeout(() => {
      window.location.href = href;
    }, 195);
  }

  document.addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const anchor = e.target?.closest?.("a[href]");
    if (!anchor || anchor.target === "_blank" || anchor.hasAttribute("download")) return;
    const rawHref = anchor.getAttribute("href") || "";
    if (!rawHref || rawHref.startsWith("#") || rawHref.startsWith("mailto:") || rawHref.startsWith("tel:")) return;

    let urlObj = null;
    try {
      urlObj = new URL(rawHref, window.location.href);
    } catch {
      return;
    }
    if (urlObj.origin !== window.location.origin) return;
    if (urlObj.pathname === window.location.pathname && urlObj.search === window.location.search) return;

    const isEcosystemPage =
      /(?:index|laboratory|universe)(?:\.html)?$/i.test(urlObj.pathname) || urlObj.pathname === "/" || urlObj.pathname.endsWith("/");
    if (!isEcosystemPage) return;

    e.preventDefault();
    navigateWithShutter(urlObj.href);
  });

  const api = {
    audio,
    analyzer,
    sfx,
    catalog: SIC_TRACK_CATALOG,
    getActiveTrack,
    playTrack,
    selectTrack,
    togglePlay,
    pauseCurrent,
    seekRatio,
    setKvsState,
    navigateWithShutter,
    isSfxEnabled: () => sfxActive,
    enableSfxNow: () => {
      if (sfxActive) sfx.setEnabled(true);
    },
  };

  // Inicializar pista sin disparar TDZ sobre `const session = initSicEcosystem(...)`
  const trInit = getActiveTrack();
  if (audio.src !== trInit.url) {
    audio.src = trInit.url;
    analyzer.setTrack(trInit.url);
  }
  syncUi();

  queueMicrotask(() => {
    onTrackChange?.(getActiveTrack(), activeIndex, api);
    if (resumeArmed) {
      playCurrent();
    }
  });

  return api;
}
