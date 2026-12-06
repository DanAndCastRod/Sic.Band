// Motor cinetico, consola de audio real y navegacion para [SIC] V17.
// Patron de degradacion limpia: sin .mov (prefers-reduced-motion: reduce),
// todo el contenido queda estatico, legible y sin cargar WebGL.

function formatTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return "00:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function setupMenu() {
  const nav = document.querySelector(".s-nav");
  const btn = document.querySelector(".s-menu-btn");
  const drawer = document.getElementById("s-mobile-drawer");
  if (!nav || !btn || !drawer) return;

  const setOpen = (open) => {
    drawer.classList.toggle("is-open", open);
    nav.classList.toggle("is-menu-open", open);
    btn.setAttribute("aria-expanded", String(open));
    btn.textContent = open ? "CERRAR" : "MENU";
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

function setupAudioPlayer() {
  const buttons = Array.from(document.querySelectorAll(".s-track-btn[data-audio]"));
  const toggleBtn = document.getElementById("s-player-toggle");
  const titleEl = document.getElementById("s-player-title");
  const metaEl = document.getElementById("s-player-meta");
  const timeEl = document.getElementById("s-player-time");
  const progressBar = document.getElementById("s-player-progress");
  const fillEl = document.getElementById("s-player-fill");

  if (!buttons.length || !toggleBtn || !titleEl || !metaEl || !timeEl || !fillEl) return;

  const audio = new Audio();
  audio.preload = "none";
  let activeBtn = buttons[0];
  let levelRaf = 0;

  const syncButtons = () => {
    for (const b of buttons) {
      const isCurrent = b === activeBtn && !audio.paused;
      b.setAttribute("aria-pressed", String(isCurrent));
    }
    toggleBtn.textContent = audio.paused ? "REPRODUCIR" : "PAUSAR";
  };

  const stopMeter = () => {
    cancelAnimationFrame(levelRaf);
    window.__sicAudioLevel = 0;
  };

  const tickMeter = () => {
    if (audio.paused || audio.ended) {
      stopMeter();
      return;
    }
    const t = performance.now() * 0.008;
    window.__sicAudioLevel = 0.45 + 0.45 * Math.abs(Math.sin(t) * Math.cos(t * 0.63));
    levelRaf = requestAnimationFrame(tickMeter);
  };

  const loadTrack = (btn, shouldPlay) => {
    const src = btn.dataset.audio || "";
    const title = btn.dataset.title || "Señal [SIC]";
    const release = btn.dataset.release || "Archivo";
    const dur = btn.dataset.duration || "--:--";

    activeBtn = btn;
    titleEl.textContent = title;
    metaEl.textContent = release;

    if (audio.src !== src) {
      audio.src = src;
      fillEl.style.width = "0%";
      timeEl.textContent = `00:00 / ${dur}`;
    }

    if (shouldPlay) {
      audio.play().then(() => {
        syncButtons();
        tickMeter();
      }).catch(() => {
        metaEl.textContent = `${release} · Error al reproducir audio`;
        syncButtons();
        stopMeter();
      });
    } else {
      syncButtons();
    }
  };

  buttons.forEach((btn) => {
    btn.addEventListener("click", () => {
      if (btn === activeBtn && audio.src && !audio.paused) {
        audio.pause();
        syncButtons();
        stopMeter();
      } else {
        loadTrack(btn, true);
      }
    });
  });

  toggleBtn.addEventListener("click", () => {
    if (!audio.src) {
      loadTrack(activeBtn, true);
      return;
    }
    if (audio.paused) {
      audio.play().then(() => {
        syncButtons();
        tickMeter();
      }).catch(() => {
        syncButtons();
      });
    } else {
      audio.pause();
      syncButtons();
      stopMeter();
    }
  });

  audio.addEventListener("timeupdate", () => {
    const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
    const pct = dur ? Math.min(100, (audio.currentTime / dur) * 100) : 0;
    fillEl.style.width = `${pct.toFixed(1)}%`;
    const totalLabel = dur ? formatTime(dur) : (activeBtn?.dataset.duration || "00:00");
    timeEl.textContent = `${formatTime(audio.currentTime)} / ${totalLabel}`;
  });

  audio.addEventListener("ended", () => {
    const idx = buttons.indexOf(activeBtn);
    const next = buttons[(idx + 1) % buttons.length];
    if (next && next !== activeBtn) {
      loadTrack(next, true);
    } else {
      syncButtons();
      stopMeter();
    }
  });

  if (progressBar) {
    progressBar.addEventListener("click", (e) => {
      if (!audio.duration || !Number.isFinite(audio.duration)) return;
      const rect = progressBar.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
      audio.currentTime = ratio * audio.duration;
    });
  }
}

function setupStates(onBurst) {
  const pin = document.querySelector(".s-cuts__pin");
  const cuts = Array.from(document.querySelectorAll(".s-cut"));
  const tabs = Array.from(document.querySelectorAll(".s-cuts__tab[data-cut-btn]"));
  if (!pin || !cuts.length) return null;

  let current = 0;
  const applyState = (index, flash = true) => {
    const idx = Math.max(0, Math.min(cuts.length - 1, index));
    if (idx === current && flash) return;
    current = idx;
    pin.dataset.state = String(idx);
    cuts.forEach((el, k) => el.classList.toggle("is-on", k === idx));
    tabs.forEach((btn, k) => {
      const active = k === idx;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
    if (flash) {
      pin.classList.remove("is-flash");
      void pin.offsetWidth;
      pin.classList.add("is-flash");
      onBurst?.(1.2);
    }
  };

  tabs.forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.cutBtn || 0);
      applyState(idx, true);
      if (!document.documentElement.classList.contains("mov")) {
        cuts[idx]?.scrollIntoView({ behavior: "auto", block: "start" });
      }
    });
  });

  applyState(0, false);
  return { applyState, getCurrent: () => current, cuts, pin };
}

async function initMotionAndWebGL() {
  const root = document.documentElement;
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let gl = null;
  const statesCtrl = setupStates((v) => gl?.burst(v));

  if (reduced) {
    root.classList.remove("mov", "gl-on");
    root.classList.add("gl-off");
    return;
  }

  const [{ gsap }, { ScrollTrigger }, { default: Lenis }] = await Promise.all([
    import("./vendor/gsap/index.js"),
    import("./vendor/gsap/ScrollTrigger.js"),
    import("./vendor/lenis.mjs"),
  ]);

  gsap.registerPlugin(ScrollTrigger);

  const lenis = new Lenis({
    duration: 0.9,
    easing: (t) => 1 - Math.pow(1 - t, 3),
    smoothWheel: true,
    wheelMultiplier: 1.05,
  });

  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);

  // Anclas internas suaves sobre Lenis
  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener("click", (e) => {
      const id = anchor.getAttribute("href");
      if (!id || id.length < 2) return;
      const target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      lenis.scrollTo(target, { offset: 0 });
    });
  });

  // Barra: desaparece al bajar y vuelve al subir
  const nav = document.querySelector(".s-nav");
  let navLastY = window.scrollY;
  ScrollTrigger.create({
    start: 0,
    end: "max",
    onUpdate: () => {
      const y = window.scrollY;
      if (nav && y > 130 && y > navLastY + 4) nav.classList.add("is-away");
      else if (nav && (y < navLastY - 4 || y < 80)) nav.classList.remove("is-away");
      navLastY = y;
    },
  });

  // Cintas con resorte propio por fila + velocidad --v para ecos fantasma
  const rows = Array.from(document.querySelectorAll("[data-tape]")).map((el, i) => {
    const run = el.querySelector(".s-tape__run");
    const half = run ? run.scrollWidth / 2 : 0;
    return {
      run,
      dir: Number(el.dataset.tape || 1),
      half,
      x: 0,
      skew: 0,
      sv: 0,
      k: 210 + i * 55,
      base: 58 + i * 24,
    };
  });

  let lastY = window.scrollY;
  let vel = 0;
  let shown = 0;
  gsap.ticker.add((_t, dms) => {
    const dt = Math.min(0.05, dms / 1000);
    const y = window.scrollY;
    const raw = Math.max(-1.6, Math.min(1.6, (y - lastY) / Math.max(dt, 0.001) / 2600));
    lastY = y;
    vel += (raw - vel) * (1 - Math.exp(-dt * 10));
    if (Math.abs(vel - shown) > 0.004) {
      shown = Math.abs(vel) < 0.004 ? 0 : vel;
      root.style.setProperty("--v", shown.toFixed(3));
    }
    for (const r of rows) {
      if (!r.run) continue;
      const target = vel * 15;
      r.sv += ((target - r.skew) * r.k - r.sv * 14) * dt;
      r.skew += r.sv * dt;
      r.x += r.dir * (r.base + Math.abs(vel) * 1400) * dt * (vel < -0.05 ? -1 : 1);
      if (r.half > 0) r.x = ((r.x % r.half) + r.half) % r.half;
      const scaleY = 1 + Math.min(0.32, Math.abs(r.skew) * 0.012);
      r.run.style.transform = `translate3d(${-r.x}px,0,0) skewX(${r.skew.toFixed(2)}deg) scaleY(${scaleY.toFixed(3)})`;
    }
  });

  // Golpes de entrada
  gsap.utils.toArray("[data-hit]").forEach((el) => {
    const kids = el.dataset.hit === "self" ? [el] : Array.from(el.children);
    gsap.from(kids, {
      y: 42,
      opacity: 0,
      duration: 0.34,
      ease: "back.out(2.2)",
      stagger: 0.045,
      scrollTrigger: { trigger: el, start: "top 88%", once: true },
    });
  });

  gsap.utils.toArray(".s-h2").forEach((el) => {
    ScrollTrigger.create({
      trigger: el,
      start: "top 88%",
      once: true,
      onEnter: () => gl?.burst(0.8),
    });
  });

  // Seccion anclada a cortes duros: SILENCE / SIGNAL / TRACE
  if (statesCtrl) {
    const { pin, cuts, applyState } = statesCtrl;
    ScrollTrigger.create({
      trigger: ".s-cuts",
      start: "top top",
      end: "+=220%",
      pin,
      anticipatePin: 1,
      onUpdate: (s) => {
        const idx = Math.min(cuts.length - 1, Math.floor(s.progress * cuts.length * 0.999));
        if (idx !== statesCtrl.getCurrent()) {
          applyState(idx, true);
          const word = cuts[idx]?.querySelector(".s-cut__word");
          if (word) {
            gsap.fromTo(word, { scale: 1.18, xPercent: -2 }, { scale: 1, xPercent: 0, duration: 0.28, ease: "back.out(2.4)" });
          }
        }
      },
    });
  }

  // Tajo horizontal con scrub
  gsap.fromTo(
    ".s-slash__blade",
    { xPercent: -102 },
    {
      xPercent: 0,
      ease: "none",
      scrollTrigger: { trigger: ".s-slash", start: "top 95%", end: "top 38%", scrub: 0.25 },
    }
  );
  gsap.to(".s-slash__txt", {
    xPercent: -28,
    ease: "none",
    scrollTrigger: { trigger: ".s-slash", start: "top bottom", end: "bottom top", scrub: true },
  });

  // Paralaje sutil en portada y fotos
  gsap.to(".s-hero__pic", {
    yPercent: -20,
    ease: "none",
    scrollTrigger: { trigger: ".s-hero", start: "top top", end: "bottom top", scrub: true },
  });
  gsap.to(".s-mega", {
    yPercent: 14,
    ease: "none",
    scrollTrigger: { trigger: ".s-hero", start: "top top", end: "bottom top", scrub: true },
  });
  gsap.fromTo(
    ".s-foot__name span",
    { xPercent: 8 },
    {
      xPercent: 0,
      ease: "none",
      scrollTrigger: { trigger: ".s-foot", start: "top bottom", end: "bottom bottom", scrub: true },
    }
  );

  window.addEventListener("load", () => ScrollTrigger.refresh());

  // Cursor negativo en punteros finos
  if (fine) {
    const cur = document.createElement("i");
    cur.className = "s-cur";
    cur.setAttribute("aria-hidden", "true");
    cur.appendChild(document.createElement("b"));
    document.body.append(cur);
    let x = window.innerWidth / 2;
    let y = window.innerHeight / 2;
    let ax = x;
    let ay = y;
    let on = false;
    window.addEventListener("pointermove", (e) => {
      x = e.clientX;
      y = e.clientY;
      if (!on) {
        on = true;
        ax = x;
        ay = y;
        cur.classList.add("is-on");
      }
      const hit = e.target?.closest?.("a, button, .s-row, .s-pic, .s-release");
      cur.classList.toggle("is-hot", !!hit);
    }, { passive: true });
    window.addEventListener("pointerdown", () => {
      cur.classList.remove("is-pop");
      void cur.offsetWidth;
      cur.classList.add("is-pop");
    }, { passive: true });
    const loop = () => {
      const dx = x - ax;
      const dy = y - ay;
      ax += dx * 0.3;
      ay += dy * 0.3;
      const sp = Math.min(1.0, Math.hypot(dx, dy) / 90);
      cur.style.transform = `translate3d(${ax}px,${ay}px,0) rotate(${Math.atan2(dy, dx)}rad) scale(${1 + sp},${1 - sp * 0.35})`;
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  // WebGL diferido en tiempo libre
  const fail = () => {
    root.classList.remove("gl-on");
    root.classList.add("gl-off");
    document.querySelectorAll("img.is-gl").forEach((img) => img.classList.remove("is-gl"));
    gl?.destroy();
    gl = null;
  };

  const bootGl = async () => {
    const host = document.querySelector(".s-gl");
    if (!host) return;
    try {
      const { createSalaSic } = await import("./sala-sic.js");
      const made = await createSalaSic({
        host,
        field: document.querySelector("[data-field]"),
        bars: document.querySelector("[data-bars]"),
        images: Array.from(document.querySelectorAll("img[data-gl]")),
        finePointer: fine,
        onLost: fail,
        onPhoto: (img) => img.classList.add("is-gl"),
      });
      gl = made;
      root.classList.add("gl-on");
    } catch {
      fail();
    }
  };

  const idle = (fn) => {
    if ("requestIdleCallback" in window) window.requestIdleCallback(fn, { timeout: 1400 });
    else window.setTimeout(fn, 250);
  };
  if (document.readyState === "complete") idle(bootGl);
  else window.addEventListener("load", () => idle(bootGl), { once: true });
}

setupMenu();
setupAudioPlayer();
initMotionAndWebGL();
