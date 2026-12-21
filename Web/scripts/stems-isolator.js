// [ S I C ] — Mesa de Stems · Aislamiento en Vivo (#stems-sic)
// Secuencia grunge/shoegaze industrial de 4 canales en Web Audio API (Drop-D, 96 BPM).
// Autocontenido: cero peticiones de red, cero CORS, no interfiere con el reproductor global <audio>.
(function () {
  'use strict';

  var consoleEl = document.getElementById('sic-stems-console');
  if (!consoleEl) return;

  var playBtn = document.getElementById('sic-stems-play');
  var playLabel = document.getElementById('sic-stems-play-label');
  var iconPlay = document.getElementById('sic-stems-icon-play');
  var iconStop = document.getElementById('sic-stems-icon-stop');
  var resetBtn = document.getElementById('sic-stems-reset');
  var statusEl = document.getElementById('sic-stems-status');
  var beatsWrap = document.getElementById('sic-stems-beats');
  var canvas = document.getElementById('sic-stems-spectrum');
  var ctx2d = canvas ? canvas.getContext('2d') : null;
  var beatEls = beatsWrap ? Array.prototype.slice.call(beatsWrap.querySelectorAll('.sic-stems-beat')) : [];

  var STEM_IDS = ['drums', 'bass', 'guitar', 'synth'];
  var DEFAULT_GAINS = { drums: 88, bass: 84, guitar: 80, synth: 74 };
  var stems = {};

  STEM_IDS.forEach(function (id) {
    var strip = consoleEl.querySelector('.sic-stem-strip[data-stem="' + id + '"]');
    if (!strip) return;
    var range = strip.querySelector('.sic-stem-range');
    stems[id] = {
      id: id,
      strip: strip,
      soloBtn: strip.querySelector('[data-action="solo"]'),
      muteBtn: strip.querySelector('[data-action="mute"]'),
      range: range,
      out: strip.querySelector('output'),
      meterBar: strip.querySelector('.sic-stem-meter__bar'),
      solo: false,
      mute: false,
      gain: range ? Number(range.value) / 100 : 0.8,
      gainNode: null,
      analyser: null,
      timeData: null,
      meterSmooth: 0,
    };
  });

  var BPM = 96;
  var state = {
    playing: false,
    stepIndex: 0,
    nextStepTime: 0,
    schedulerId: null,
    rafId: null,
    visualQueue: [],
  };

  var audioCtx = null;
  var masterGain = null;
  var masterAnalyser = null;
  var freqData = null;
  var noiseBuffer = null;
  var fuzzCurve = null;

  // Secuencia Drop-D (D2=73.42, F2=87.31, G2=98.00, A2=110.00, Bb2=116.54) en 32 semicorcheas
  var BASS_RIFF = [
    73.42, 0, 73.42, 0, 73.42, 0, 87.31, 0,
    98.0, 0, 0, 98.0, 87.31, 0, 73.42, 0,
    73.42, 0, 73.42, 0, 110.0, 0, 116.54, 0,
    98.0, 0, 87.31, 0, 73.42, 0, 65.41, 0,
  ];
  var GUITAR_RIFF = [
    146.83, 0, 0, 146.83, 0, 0, 174.61, 0,
    196.0, 0, 196.0, 0, 174.61, 0, 0, 0,
    146.83, 0, 0, 146.83, 220.0, 0, 233.08, 0,
    196.0, 0, 174.61, 0, 146.83, 0, 0, 0,
  ];
  var SYNTH_PAD = [
    293.66, 0, 0, 0, 0, 0, 0, 0,
    349.23, 0, 0, 0, 0, 0, 0, 0,
    329.63, 0, 0, 0, 0, 0, 0, 0,
    261.63, 0, 0, 0, 0, 0, 0, 0,
  ];

  function makeDistortionCurve(amount) {
    var samples = 1024;
    var curve = new Float32Array(samples);
    for (var i = 0; i < samples; i++) {
      var x = (i * 2) / samples - 1;
      curve[i] = ((3 + amount) * x * 20 * (Math.PI / 180)) / (Math.PI + amount * Math.abs(x));
    }
    return curve;
  }

  function ensureAudio() {
    if (!audioCtx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      audioCtx = new AC();
      masterGain = audioCtx.createGain();
      masterGain.gain.value = 0.82;

      masterAnalyser = audioCtx.createAnalyser();
      masterAnalyser.fftSize = 256;
      masterAnalyser.smoothingTimeConstant = 0.78;
      freqData = new Uint8Array(masterAnalyser.frequencyBinCount);

      masterGain.connect(masterAnalyser);
      masterAnalyser.connect(audioCtx.destination);

      var len = Math.floor(audioCtx.sampleRate * 0.35);
      noiseBuffer = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
      var chData = noiseBuffer.getChannelData(0);
      for (var i = 0; i < len; i++) {
        chData[i] = Math.random() * 2 - 1;
      }
      fuzzCurve = makeDistortionCurve(36);

      STEM_IDS.forEach(function (id) {
        var s = stems[id];
        if (!s) return;
        s.gainNode = audioCtx.createGain();
        s.analyser = audioCtx.createAnalyser();
        s.analyser.fftSize = 256;
        s.timeData = new Uint8Array(s.analyser.fftSize);
        s.gainNode.connect(s.analyser);
        s.analyser.connect(masterGain);
      });
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
    applyMix();
    return true;
  }

  function hasAnySolo() {
    return STEM_IDS.some(function (id) {
      return stems[id] && stems[id].solo;
    });
  }

  function isStemAudible(s) {
    if (s.mute) return false;
    if (hasAnySolo()) return s.solo;
    return true;
  }

  function applyMix() {
    var anySolo = hasAnySolo();
    var activeNames = [];
    STEM_IDS.forEach(function (id) {
      var s = stems[id];
      if (!s) return;
      var audible = isStemAudible(s);
      if (audible) activeNames.push(id.toUpperCase());
      var target = audible ? s.gain : 0;
      if (s.gainNode && audioCtx) {
        s.gainNode.gain.setTargetAtTime(target, audioCtx.currentTime, 0.018);
      }
      s.strip.classList.toggle('is-solo', s.solo);
      s.strip.classList.toggle('is-muted', s.mute);
      s.strip.classList.toggle('is-dimmed', s.mute || (anySolo && !s.solo));
      if (s.soloBtn) s.soloBtn.setAttribute('aria-pressed', s.solo ? 'true' : 'false');
      if (s.muteBtn) s.muteBtn.setAttribute('aria-pressed', s.mute ? 'true' : 'false');
    });
    if (statusEl && state.playing) {
      statusEl.textContent = activeNames.length
        ? 'SEÑAL ACTIVA · CANALES: ' + activeNames.join(' / ')
        : 'SEÑAL EN SILENCIO · TODOS LOS CANALES APAGADOS';
    }
  }

  // ---- Sintesis Grunge / Shoegaze Industrial ----
  function playKick(time, dest) {
    var osc = audioCtx.createOscillator();
    var gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(132, time);
    osc.frequency.exponentialRampToValueAtTime(38, time + 0.14);
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(0.92, time + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.28);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(time);
    osc.stop(time + 0.3);
  }

  function playSnare(time, dest) {
    var src = audioCtx.createBufferSource();
    src.buffer = noiseBuffer;
    var bp = audioCtx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1550, time);
    bp.Q.value = 0.9;
    var nGain = audioCtx.createGain();
    nGain.gain.setValueAtTime(0.56, time);
    nGain.gain.exponentialRampToValueAtTime(0.001, time + 0.22);
    src.connect(bp);
    bp.connect(nGain);
    nGain.connect(dest);
    src.start(time);
    src.stop(time + 0.24);

    var body = audioCtx.createOscillator();
    var bGain = audioCtx.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(195, time);
    body.frequency.exponentialRampToValueAtTime(92, time + 0.09);
    bGain.gain.setValueAtTime(0.36, time);
    bGain.gain.exponentialRampToValueAtTime(0.001, time + 0.13);
    body.connect(bGain);
    bGain.connect(dest);
    body.start(time);
    body.stop(time + 0.14);
  }

  function playHat(time, dest, open) {
    var src = audioCtx.createBufferSource();
    src.buffer = noiseBuffer;
    var hp = audioCtx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(6400, time);
    var gain = audioCtx.createGain();
    gain.gain.setValueAtTime(open ? 0.2 : 0.11, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + (open ? 0.18 : 0.06));
    src.connect(hp);
    hp.connect(gain);
    gain.connect(dest);
    src.start(time);
    src.stop(time + (open ? 0.2 : 0.07));
  }

  function playBass(time, freq, stepDur, dest) {
    var osc = audioCtx.createOscillator();
    var sub = audioCtx.createOscillator();
    var lp = audioCtx.createBiquadFilter();
    var gain = audioCtx.createGain();
    osc.type = 'sawtooth';
    sub.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);
    sub.frequency.setValueAtTime(freq * 0.5, time);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(480, time);
    lp.frequency.exponentialRampToValueAtTime(150, time + stepDur * 2.2);
    lp.Q.value = 3.0;

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(0.46, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, time + stepDur * 2.3);

    osc.connect(lp);
    sub.connect(lp);
    lp.connect(gain);
    gain.connect(dest);
    osc.start(time);
    sub.start(time);
    osc.stop(time + stepDur * 2.4);
    sub.stop(time + stepDur * 2.4);
  }

  function playGuitar(time, freq, stepDur, dest) {
    var o1 = audioCtx.createOscillator();
    var o2 = audioCtx.createOscillator();
    var shaper = audioCtx.createWaveShaper();
    var bp = audioCtx.createBiquadFilter();
    var gain = audioCtx.createGain();

    o1.type = 'sawtooth';
    o2.type = 'sawtooth';
    o1.frequency.setValueAtTime(freq, time);
    o2.frequency.setValueAtTime(freq * 1.498, time);
    shaper.curve = fuzzCurve;
    shaper.oversample = '2x';

    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1080, time);
    bp.Q.value = 1.05;

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(0.26, time + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, time + stepDur * 2.8);

    o1.connect(shaper);
    o2.connect(shaper);
    shaper.connect(bp);
    bp.connect(gain);
    gain.connect(dest);

    o1.start(time);
    o2.start(time);
    o1.stop(time + stepDur * 3.0);
    o2.stop(time + stepDur * 3.0);
  }

  function playSynthPad(time, freq, stepDur, dest) {
    var o1 = audioCtx.createOscillator();
    var o2 = audioCtx.createOscillator();
    var lp = audioCtx.createBiquadFilter();
    var gain = audioCtx.createGain();
    var dur = stepDur * 8;

    o1.type = 'sawtooth';
    o2.type = 'triangle';
    o1.frequency.setValueAtTime(freq, time);
    o2.frequency.setValueAtTime(freq * 1.007, time);

    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(520, time);
    lp.frequency.linearRampToValueAtTime(1650, time + dur * 0.45);
    lp.frequency.exponentialRampToValueAtTime(420, time + dur);
    lp.Q.value = 4.2;

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(0.22, time + dur * 0.25);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    o1.connect(lp);
    o2.connect(lp);
    lp.connect(gain);
    gain.connect(dest);

    o1.start(time);
    o2.start(time);
    o1.stop(time + dur + 0.05);
    o2.stop(time + dur + 0.05);
  }

  function scheduleStep(step, time) {
    var stepDur = 60 / BPM / 4;
    var inBar = step % 16;
    var inPattern = step % 32;

    if (stems.drums && stems.drums.gainNode) {
      var dDest = stems.drums.gainNode;
      if (inBar === 0 || inBar === 6 || inBar === 10 || inBar === 14) {
        playKick(time, dDest);
      }
      if (inBar === 4 || inBar === 12) {
        playSnare(time, dDest);
      }
      if (inBar % 2 === 0) {
        playHat(time, dDest, inBar === 14);
      }
    }

    if (stems.bass && stems.bass.gainNode && BASS_RIFF[inPattern] > 0) {
      playBass(time, BASS_RIFF[inPattern], stepDur, stems.bass.gainNode);
    }

    if (stems.guitar && stems.guitar.gainNode && GUITAR_RIFF[inPattern] > 0) {
      playGuitar(time, GUITAR_RIFF[inPattern], stepDur, stems.guitar.gainNode);
    }

    if (stems.synth && stems.synth.gainNode && SYNTH_PAD[inPattern] > 0) {
      playSynthPad(time, SYNTH_PAD[inPattern], stepDur, stems.synth.gainNode);
    }

    if (inBar % 4 === 0) {
      state.visualQueue.push({ time: time, beat: Math.floor(inBar / 4) + 1 });
    }
  }

  function schedulerTick() {
    if (!state.playing || !audioCtx) return;
    var horizon = audioCtx.currentTime + 0.12;
    while (state.nextStepTime < horizon) {
      scheduleStep(state.stepIndex, state.nextStepTime);
      state.nextStepTime += 60 / BPM / 4;
      state.stepIndex += 1;
    }
  }

  function drawSpectrum() {
    if (!ctx2d || !canvas) return;
    var w = canvas.width;
    var h = canvas.height;
    ctx2d.fillStyle = '#0B0D11';
    ctx2d.fillRect(0, 0, w, h);

    // Reticula mineral de referencia
    ctx2d.strokeStyle = 'rgba(241, 243, 246, 0.12)';
    ctx2d.lineWidth = 1;
    for (var gy = 1; gy <= 3; gy++) {
      var yPos = Math.round((h / 4) * gy) + 0.5;
      ctx2d.beginPath();
      ctx2d.moveTo(0, yPos);
      ctx2d.lineTo(w, yPos);
      ctx2d.stroke();
    }

    var bars = 48;
    var gap = 4;
    var barW = Math.max(4, (w - gap * (bars + 1)) / bars);

    if (state.playing && masterAnalyser && freqData) {
      masterAnalyser.getByteFrequencyData(freqData);
      for (var i = 0; i < bars; i++) {
        var bin = Math.min(freqData.length - 1, Math.floor((i / bars) * (freqData.length * 0.72)));
        var mag = freqData[bin] / 255;
        var barH = Math.max(3, mag * (h - 18));
        var x = gap + i * (barW + gap);
        var y = h - barH;
        ctx2d.fillStyle = mag > 0.58 ? '#D21F3C' : mag > 0.28 ? '#A83232' : '#F1F3F6';
        ctx2d.fillRect(x, y, barW, barH);
      }
    } else {
      // Linea base calibrada en reposo
      ctx2d.fillStyle = 'rgba(241, 243, 246, 0.24)';
      for (var j = 0; j < bars; j++) {
        var bx = gap + j * (barW + gap);
        ctx2d.fillRect(bx, h - 4, barW, 3);
      }
    }
  }

  function renderLoop() {
    if (audioCtx && state.playing) {
      var now = audioCtx.currentTime;
      while (state.visualQueue.length > 0 && state.visualQueue[0].time <= now + 0.015) {
        var evt = state.visualQueue.shift();
        beatEls.forEach(function (el, idx) {
          el.classList.toggle('is-active', idx + 1 === evt.beat);
          el.classList.toggle('is-downbeat', idx === 0);
        });
      }
    }

    var keepRunning = state.playing;
    STEM_IDS.forEach(function (id) {
      var s = stems[id];
      if (!s || !s.meterBar) return;
      var target = 0;
      if (state.playing && s.analyser && s.timeData && isStemAudible(s)) {
        s.analyser.getByteTimeDomainData(s.timeData);
        var sq = 0;
        for (var i = 0; i < s.timeData.length; i++) {
          var norm = (s.timeData[i] - 128) / 128;
          sq += norm * norm;
        }
        target = Math.min(100, Math.round(Math.sqrt(sq / s.timeData.length) * 340));
      }
      s.meterSmooth = s.meterSmooth * 0.7 + target * 0.3;
      if (s.meterSmooth < 0.5) s.meterSmooth = 0;
      s.meterBar.style.width = s.meterSmooth.toFixed(1) + '%';
      if (s.meterSmooth > 0) keepRunning = true;
    });

    drawSpectrum();

    if (keepRunning) {
      state.rafId = requestAnimationFrame(renderLoop);
    } else {
      state.rafId = null;
    }
  }

  function start() {
    if (!ensureAudio()) {
      if (statusEl) statusEl.textContent = 'WEB AUDIO API NO DISPONIBLE';
      return;
    }
    state.playing = true;
    state.stepIndex = 0;
    state.visualQueue = [];
    state.nextStepTime = audioCtx.currentTime + 0.05;
    if (state.schedulerId) clearInterval(state.schedulerId);
    state.schedulerId = setInterval(schedulerTick, 25);

    playBtn.setAttribute('aria-pressed', 'true');
    if (playLabel) playLabel.textContent = 'DETENER SECUENCIA';
    if (iconPlay) iconPlay.style.display = 'none';
    if (iconStop) iconStop.style.display = '';
    applyMix();
    if (!state.rafId) state.rafId = requestAnimationFrame(renderLoop);
  }

  function stop() {
    state.playing = false;
    if (state.schedulerId) {
      clearInterval(state.schedulerId);
      state.schedulerId = null;
    }
    state.visualQueue = [];
    beatEls.forEach(function (el) {
      el.classList.remove('is-active');
    });
    playBtn.setAttribute('aria-pressed', 'false');
    if (playLabel) playLabel.textContent = 'ACTIVAR SECUENCIA';
    if (iconPlay) iconPlay.style.display = '';
    if (iconStop) iconStop.style.display = 'none';
    if (statusEl) statusEl.textContent = 'EN ESPERA · 4 CANALES LISTOS';
    drawSpectrum();
  }

  playBtn.addEventListener('click', function () {
    if (state.playing) stop();
    else start();
  });

  if (resetBtn) {
    resetBtn.addEventListener('click', function () {
      STEM_IDS.forEach(function (id) {
        var s = stems[id];
        if (!s) return;
        s.solo = false;
        s.mute = false;
        var def = DEFAULT_GAINS[id] || 80;
        s.gain = def / 100;
        if (s.range) s.range.value = String(def);
        if (s.out) s.out.textContent = def + '%';
      });
      applyMix();
    });
  }

  STEM_IDS.forEach(function (id) {
    var s = stems[id];
    if (!s) return;
    if (s.soloBtn) {
      s.soloBtn.addEventListener('click', function () {
        s.solo = !s.solo;
        if (s.solo) s.mute = false;
        applyMix();
      });
    }
    if (s.muteBtn) {
      s.muteBtn.addEventListener('click', function () {
        s.mute = !s.mute;
        if (s.mute) s.solo = false;
        applyMix();
      });
    }
    if (s.range) {
      s.range.addEventListener('input', function () {
        var val = Number(s.range.value);
        s.gain = val / 100;
        if (s.out) s.out.textContent = val + '%';
        applyMix();
      });
    }
  });

  applyMix();
  drawSpectrum();
})();
