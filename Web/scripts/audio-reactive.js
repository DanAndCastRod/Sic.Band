// Motor de reactividad de audio en 3 bandas (graves, medios, agudos + transientes)
// y sintetizador SFX industrial opt-in para [SIC] (Sentence In Conflict).
// Detecta CORS de forma segura sin romper la reproduccion del elemento <audio>
// y usa los envolventes reales de TRACK_ENVELOPES como respaldo sincronizado.

export function createThreeBandAnalyzer(audioEl, envelopes = {}) {
  let activeUrl = "";
  let audioCtx = null;
  let analyser = null;
  let sourceAttached = false;
  let freqData = null;
  let corsStatus = "unknown"; // "unknown" | "checking" | "allowed" | "blocked"

  let smoothLow = 0;
  let smoothMid = 0;
  let smoothHigh = 0;
  let prevEnergy = 0;
  let transient = 0;
  let lastEnvIdx = -1;

  async function probeCorsAndAttach(url) {
    if (!url || sourceAttached || corsStatus === "checking" || corsStatus === "blocked") {
      return;
    }
    let sameOrigin = false;
    try {
      sameOrigin = new URL(url, window.location.href).origin === window.location.origin;
    } catch {
      sameOrigin = false;
    }
    if (!sameOrigin && !window.SIC_FORCE_CORS_PROBE) {
      corsStatus = "blocked";
      return;
    }
    corsStatus = "checking";
    try {
      const res = await fetch(url, { method: "HEAD", mode: "cors" });
      if (!res.ok) {
        corsStatus = "blocked";
        return;
      }
      corsStatus = "allowed";
      // Solo enlazar Web Audio si el servidor autoriza CORS explicitamente
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC || !audioEl) return;
      audioEl.crossOrigin = "anonymous";
      audioCtx = new AC();
      const src = audioCtx.createMediaElementSource(audioEl);
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.72;
      src.connect(analyser);
      analyser.connect(audioCtx.destination);
      freqData = new Uint8Array(analyser.frequencyBinCount);
      sourceAttached = true;
    } catch {
      // Sin CORS en el host multimedia: mantener <audio> sin crossOrigin y usar envolventes reales
      corsStatus = "blocked";
    }
  }

  function setTrack(url) {
    activeUrl = url || "";
    lastEnvIdx = -1;
    if (corsStatus === "unknown" && activeUrl) {
      // Sonda pasiva sin bloquear ni alterar la reproduccion actual
      probeCorsAndAttach(activeUrl);
    }
  }

  function resumeIfNeeded() {
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
  }

  function sampleFromAnalyser(dt) {
    analyser.getByteFrequencyData(freqData);
    let lowSum = 0;
    for (let i = 0; i < 10; i++) lowSum += freqData[i];
    let midSum = 0;
    for (let i = 10; i < 42; i++) midSum += freqData[i];
    let highSum = 0;
    for (let i = 42; i < 96; i++) highSum += freqData[i];

    const rawLow = lowSum / (10 * 255);
    const rawMid = midSum / (32 * 255);
    const rawHigh = highSum / (54 * 255);

    const k = Math.min(1, dt * 15);
    smoothLow += (rawLow - smoothLow) * k;
    smoothMid += (rawMid - smoothMid) * k;
    smoothHigh += (rawHigh - smoothHigh) * k;

    const energy = rawLow * 0.55 + rawMid * 0.3 + rawHigh * 0.15;
    const rise = Math.max(0, energy - prevEnergy);
    prevEnergy = energy;
    transient = Math.max(transient * Math.exp(-dt * 8.5), Math.min(1, rise * 5.2));

    return {
      playing: true,
      mode: "fft",
      low: smoothLow,
      mid: smoothMid,
      high: smoothHigh,
      transient,
      level: Math.min(1, smoothLow * 0.5 + smoothMid * 0.35 + smoothHigh * 0.15),
    };
  }

  function sampleFromEnvelope(dt) {
    const now = performance.now() * 0.001;
    const env = envelopes[activeUrl];
    const dur =
      audioEl && Number.isFinite(audioEl.duration) && audioEl.duration > 0
        ? audioEl.duration
        : 220;
    const cur = audioEl ? audioEl.currentTime || 0 : 0;

    let base = 0.54;
    let envJump = 0;
    if (env && env.length > 2) {
      const progress = Math.max(0, Math.min(0.999, cur / dur));
      const exact = progress * (env.length - 1);
      const i0 = Math.floor(exact);
      const i1 = Math.min(env.length - 1, i0 + 1);
      const frac = exact - i0;
      base = env[i0] * (1 - frac) + env[i1] * frac;
      const iPrev = Math.max(0, i0 - 1);
      const delta = Math.max(0, env[i0] - env[iPrev]);
      if (i0 !== lastEnvIdx && delta > 0.06) {
        envJump = Math.min(1, delta * 3.8);
      }
      lastEnvIdx = i0;
    }

    // Separacion organica en 3 bandas sincronizada al tiempo real de la pista
    const beatPhase = cur * 2.15 * Math.PI * 2;
    const kickPulse = Math.pow(Math.max(0, Math.sin(beatPhase)), 4);
    const snarePulse = Math.pow(Math.max(0, Math.sin(beatPhase * 0.5 + Math.PI * 0.5)), 6);

    const rawLow = Math.max(0.08, Math.min(1, base * 0.84 + kickPulse * 0.34 * base));
    const rawMid = Math.max(
      0.08,
      Math.min(1, base * 0.92 + Math.sin(now * 6.4) * 0.08 + snarePulse * 0.18)
    );
    const rawHigh = Math.max(
      0.05,
      Math.min(1, base * 0.68 + Math.abs(Math.sin(now * 14.2)) * 0.22 * base + snarePulse * 0.25)
    );

    const k = Math.min(1, dt * 14);
    smoothLow += (rawLow - smoothLow) * k;
    smoothMid += (rawMid - smoothMid) * k;
    smoothHigh += (rawHigh - smoothHigh) * k;

    const energy = rawLow * 0.55 + rawMid * 0.3 + rawHigh * 0.15;
    const rise = Math.max(0, energy - prevEnergy);
    prevEnergy = energy;
    const peak = Math.min(1, rise * 6.5 + envJump * 0.72 + (kickPulse > 0.92 && base > 0.52 ? 0.62 : 0));
    transient = Math.max(transient * Math.exp(-dt * 8.2), peak);

    return {
      playing: true,
      mode: "envelope",
      low: smoothLow,
      mid: smoothMid,
      high: smoothHigh,
      transient,
      level: Math.max(0.14, Math.min(1, smoothLow * 0.48 + smoothMid * 0.36 + smoothHigh * 0.16)),
    };
  }

  function sample(dt = 0.016) {
    const safeDt = Math.min(0.05, Math.max(0.004, dt));
    const isPlaying = Boolean(audioEl && audioEl.src && !audioEl.paused);
    if (!isPlaying) {
      const decay = Math.exp(-safeDt * 8);
      smoothLow *= decay;
      smoothMid *= decay;
      smoothHigh *= decay;
      transient *= decay;
      prevEnergy *= decay;
      return {
        playing: false,
        mode: sourceAttached ? "fft" : "envelope",
        low: smoothLow,
        mid: smoothMid,
        high: smoothHigh,
        transient,
        level: 0,
      };
    }

    if (sourceAttached && analyser && freqData) {
      return sampleFromAnalyser(safeDt);
    }
    return sampleFromEnvelope(safeDt);
  }

  return {
    setTrack,
    resumeIfNeeded,
    sample,
    getMode() {
      return sourceAttached ? "fft" : "envelope";
    },
  };
}

// Sintetizador SFX industrial opt-in (solo suena si el audio de [SIC] fue activado por el usuario)
export function createSicSfx() {
  let ctx = null;
  let enabled = false;
  let noiseBuf = null;
  let lastPlayAt = 0;

  function ensureContext() {
    if (!enabled) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      const len = Math.floor(ctx.sampleRate * 0.3);
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const ch = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.09));
      }
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  return {
    setEnabled(on) {
      enabled = Boolean(on);
    },
    isEnabled() {
      return enabled;
    },
    playImpact(intensity = 1) {
      const nowMs = performance.now();
      if (!enabled || nowMs - lastPlayAt < 110) return;
      const ac = ensureContext();
      if (!ac) return;
      lastPlayAt = nowMs;

      const t = ac.currentTime;
      const gainScale = Math.max(0.35, Math.min(1.2, intensity));

      // Golpe mineral seco (basalto/ceramica)
      const osc = ac.createOscillator();
      const oscGain = ac.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(118, t);
      osc.frequency.exponentialRampToValueAtTime(42, t + 0.14);
      oscGain.gain.setValueAtTime(0.08 * gainScale, t);
      oscGain.gain.exponentialRampToValueAtTime(0.0008, t + 0.18);
      osc.connect(oscGain);
      oscGain.connect(ac.destination);
      osc.start(t);
      osc.stop(t + 0.19);

      if (noiseBuf) {
        const src = ac.createBufferSource();
        src.buffer = noiseBuf;
        const bp = ac.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.setValueAtTime(780, t);
        bp.Q.value = 1.6;
        const nGain = ac.createGain();
        nGain.gain.setValueAtTime(0.055 * gainScale, t);
        nGain.gain.exponentialRampToValueAtTime(0.0008, t + 0.12);
        src.connect(bp);
        bp.connect(nGain);
        nGain.connect(ac.destination);
        src.start(t);
        src.stop(t + 0.13);
      }
    },
    playScrape(intensity = 0.8) {
      const nowMs = performance.now();
      if (!enabled || nowMs - lastPlayAt < 140) return;
      const ac = ensureContext();
      if (!ac || !noiseBuf) return;
      lastPlayAt = nowMs;

      const t = ac.currentTime;
      const src = ac.createBufferSource();
      src.buffer = noiseBuf;
      const hp = ac.createBiquadFilter();
      hp.type = "bandpass";
      hp.frequency.setValueAtTime(1450, t);
      hp.frequency.exponentialRampToValueAtTime(2400, t + 0.08);
      hp.Q.value = 2.4;

      const gain = ac.createGain();
      gain.gain.setValueAtTime(0.042 * Math.max(0.4, Math.min(1, intensity)), t);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.095);

      src.connect(hp);
      hp.connect(gain);
      gain.connect(ac.destination);
      src.start(t);
      src.stop(t + 0.1);
    },
    playModeShift() {
      const nowMs = performance.now();
      if (!enabled || nowMs - lastPlayAt < 120) return;
      const ac = ensureContext();
      if (!ac) return;
      lastPlayAt = nowMs;

      const t = ac.currentTime;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(240, t);
      osc.frequency.exponentialRampToValueAtTime(98, t + 0.12);

      const lp = ac.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(920, t);

      gain.gain.setValueAtTime(0.045, t);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.13);

      osc.connect(lp);
      lp.connect(gain);
      gain.connect(ac.destination);
      osc.start(t);
      osc.stop(t + 0.14);
    },
    playNeedleDrop() {
      const nowMs = performance.now();
      if (!enabled || nowMs - lastPlayAt < 90) return;
      const ac = ensureContext();
      if (!ac) return;
      lastPlayAt = nowMs;

      const t = ac.currentTime;
      const thump = ac.createOscillator();
      const thumpGain = ac.createGain();
      thump.type = "sine";
      thump.frequency.setValueAtTime(92, t);
      thump.frequency.exponentialRampToValueAtTime(34, t + 0.085);
      thumpGain.gain.setValueAtTime(0.055, t);
      thumpGain.gain.exponentialRampToValueAtTime(0.0008, t + 0.095);
      thump.connect(thumpGain);
      thumpGain.connect(ac.destination);
      thump.start(t);
      thump.stop(t + 0.1);

      if (noiseBuf) {
        const crackle = ac.createBufferSource();
        crackle.buffer = noiseBuf;
        const hp = ac.createBiquadFilter();
        hp.type = "highpass";
        hp.frequency.setValueAtTime(2100, t);
        const cg = ac.createGain();
        cg.gain.setValueAtTime(0.022, t);
        cg.gain.exponentialRampToValueAtTime(0.0008, t + 0.06);
        crackle.connect(hp);
        hp.connect(cg);
        cg.connect(ac.destination);
        crackle.start(t);
        crackle.stop(t + 0.065);
      }
    },
    playAnalogDetent(ratio = 0.5) {
      const nowMs = performance.now();
      if (!enabled || nowMs - lastPlayAt < 45) return;
      const ac = ensureContext();
      if (!ac) return;
      lastPlayAt = nowMs;

      const t = ac.currentTime;
      const osc = ac.createOscillator();
      const g = ac.createGain();
      const clamped = Math.max(0, Math.min(1, ratio));
      osc.type = "triangle";
      osc.frequency.setValueAtTime(1480 + clamped * 680, t);
      osc.frequency.exponentialRampToValueAtTime(520, t + 0.024);
      g.gain.setValueAtTime(0.032, t);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.028);
      osc.connect(g);
      g.connect(ac.destination);
      osc.start(t);
      osc.stop(t + 0.03);
    },
    playBrushLoad(intensity = 0.7) {
      const nowMs = performance.now();
      if (!enabled || nowMs - lastPlayAt < 110) return;
      const ac = ensureContext();
      if (!ac || !noiseBuf) return;
      lastPlayAt = nowMs;

      const t = ac.currentTime;
      const src = ac.createBufferSource();
      src.buffer = noiseBuf;
      const bp = ac.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(940, t);
      bp.frequency.linearRampToValueAtTime(1380, t + 0.075);
      bp.Q.value = 1.9;
      const g = ac.createGain();
      g.gain.setValueAtTime(0.028 * Math.max(0.35, Math.min(1, intensity)), t);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.085);
      src.connect(bp);
      bp.connect(g);
      g.connect(ac.destination);
      src.start(t);
      src.stop(t + 0.09);
    },
    playShutterCut() {
      const nowMs = performance.now();
      if (!enabled || nowMs - lastPlayAt < 80) return;
      const ac = ensureContext();
      if (!ac) return;
      lastPlayAt = nowMs;

      const t = ac.currentTime;
      if (noiseBuf) {
        const snap = ac.createBufferSource();
        snap.buffer = noiseBuf;
        const bp = ac.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.setValueAtTime(1850, t);
        bp.Q.value = 2.8;
        const g = ac.createGain();
        g.gain.setValueAtTime(0.038, t);
        g.gain.exponentialRampToValueAtTime(0.0008, t + 0.045);
        snap.connect(bp);
        bp.connect(g);
        g.connect(ac.destination);
        snap.start(t);
        snap.stop(t + 0.05);
      }
    },
    playCablePluck(cableIndex = 0, intensity = 0.85) {
      const nowMs = performance.now();
      if (!enabled || nowMs - lastPlayAt < 55) return;
      const ac = ensureContext();
      if (!ac) return;
      lastPlayAt = nowMs;

      // Acorde Drop-D menor de [SIC]: D2, A2, D3, F3, A3, E4
      const notes = [73.42, 110.0, 146.83, 174.61, 220.0, 329.63];
      const freq = notes[Math.abs(Math.round(cableIndex)) % notes.length];
      const t = ac.currentTime;
      const amp = Math.max(0.35, Math.min(1.0, intensity));

      const oscA = ac.createOscillator();
      const oscB = ac.createOscillator();
      oscA.type = "sawtooth";
      oscB.type = "triangle";
      oscA.frequency.setValueAtTime(freq, t);
      oscB.frequency.setValueAtTime(freq * 1.003, t);

      const filter = ac.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(freq * 7.5, t);
      filter.frequency.exponentialRampToValueAtTime(freq * 1.8, t + 0.52);
      filter.Q.value = 2.2;

      const gain = ac.createGain();
      gain.gain.setValueAtTime(0.068 * amp, t);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.58);

      oscA.connect(filter);
      oscB.connect(filter);
      filter.connect(gain);
      gain.connect(ac.destination);
      oscA.start(t);
      oscB.start(t);
      oscA.stop(t + 0.6);
      oscB.stop(t + 0.6);
    },
  };
}
