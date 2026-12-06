// Lienzo WebGL propio para [SIC] V17: Pintura matérica viva (ALT B impasto + ALT A cruz en vivo).
// Relieve con luz rasante reactiva al puntero, brocha seca interactiva y rasgadura al pulso RMS del audio.

import {
  ClampToEdgeWrapping,
  CanvasTexture,
  LinearFilter,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  TextureLoader,
  Vector2,
  WebGLRenderer,
} from "./vendor/three.module.min.js";

const VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uTexMatter;
uniform sampler2D uTexLive;
uniform sampler2D uTrail;
uniform vec2 uRes;
uniform vec2 uMatterAsp;
uniform vec2 uLiveAsp;
uniform float uTime;
uniform float uModeMix;
uniform float uPlaying;
uniform float uLevel;
uniform float uTransient;
uniform float uSlash;
uniform float uLoaded;
uniform vec2 uPointer;
uniform float uPointerLive;
varying vec2 vUv;

float hash(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 41.23);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * vnoise(p);
    p = p * 2.04 + vec2(11.3, 5.7);
    a *= 0.5;
  }
  return v;
}

vec2 coverUv(vec2 uv, float screenAsp, float texAsp, float shiftX, float shiftY) {
  vec2 s = uv;
  if (screenAsp > texAsp) {
    float scale = texAsp / screenAsp;
    s.y = (uv.y - 0.5) * scale + 0.5;
  } else {
    float scale = screenAsp / texAsp;
    s.x = (uv.x - 0.5) * scale + 0.5;
  }
  s.x = clamp(s.x + shiftX, 0.002, 0.998);
  s.y = clamp(s.y + shiftY, 0.002, 0.998);
  return s;
}

float luma(vec3 c) {
  return dot(c, vec3(0.299, 0.587, 0.114));
}

void main() {
  if (uLoaded < 0.5) {
    gl_FragColor = vec4(0.039, 0.035, 0.031, 1.0);
    return;
  }

  float screenAsp = uRes.x / max(1.0, uRes.y);
  float mAsp = uMatterAsp.x / max(1.0, uMatterAsp.y);
  float lAsp = uLiveAsp.x / max(1.0, uLiveAsp.y);

  // Micro-desplazamiento por rasgado de cinta de audio y movimiento sutil
  float band = floor(vUv.y * 42.0);
  float jitter = (hash(vec2(band, floor(uTime * 15.0))) - 0.5) * step(0.76, hash(vec2(band * 1.9, floor(uTime * 9.0))));
  float tearOffset = jitter * (uTransient * 0.038 + uSlash * 0.055 + uPlaying * uLevel * 0.014);

  // Desplazamiento hacia la derecha en escritorio para abrir espacio sobre el titulo izquierdo
  float focalShiftM = screenAsp > 1.25 ? -0.06 : 0.0;
  float focalShiftL = screenAsp > 1.25 ? -0.04 : 0.0;

  vec2 uvM = coverUv(vUv, screenAsp, mAsp, focalShiftM + tearOffset, 0.0);
  vec2 uvL = coverUv(vUv, screenAsp, lAsp, focalShiftL - tearOffset * 0.7, 0.0);

  vec3 texM = texture2D(uTexMatter, uvM).rgb;
  vec3 texL = texture2D(uTexLive, uvL).rgb;

  // Rastro de brocha seca interactiva + onda de rasgadura diagonal por audio
  float trail = texture2D(uTrail, vUv).r;
  float grain = fbm(vec2(vUv.x * 16.0, vUv.y * 16.0 + uTime * 0.04));
  float diag = abs((vUv.y - 0.5) * 0.9 - (vUv.x - 0.58) * 1.15 + (grain - 0.5) * 0.22);
  float audioCut = (1.0 - smoothstep(0.06, 0.22 + uLevel * 0.24 + uSlash * 0.35, diag)) * (uPlaying * (0.25 + uLevel * 0.75) + uSlash);

  float brush = clamp(trail * 1.15 + (grain - 0.48) * 0.55 * step(0.06, trail), 0.0, 1.0);
  float revealLive = clamp(uModeMix + brush * (1.0 - uModeMix * 1.65) + audioCut * 0.55 * (1.0 - uModeMix * 1.35), 0.0, 1.0);
  float hardMask = smoothstep(0.32, 0.68, revealLive + (grain - 0.5) * 0.25);

  vec3 base = mix(texM, texL, hardMask);

  // Calculo de relieve por gradiente de luminancia de la propia textura de oleo/acrilico
  vec2 px = vec2(1.6 / max(1.0, uRes.x), 1.6 / max(1.0, uRes.y));
  float hC = luma(base);
  float hX = mix(luma(texture2D(uTexMatter, uvM + vec2(px.x, 0.0)).rgb), luma(texture2D(uTexLive, uvL + vec2(px.x, 0.0)).rgb), hardMask);
  float hY = mix(luma(texture2D(uTexMatter, uvM + vec2(0.0, px.y)).rgb), luma(texture2D(uTexLive, uvL + vec2(0.0, px.y)).rgb), hardMask);
  vec3 normal = normalize(vec3((hC - hX) * 5.2, (hC - hY) * 5.2, 1.0));

  vec2 ptr = mix(vec2(0.68, 0.46), uPointer, uPointerLive);
  vec3 lightDir = normalize(vec3(ptr.x - vUv.x, ptr.y - vUv.y, 0.55));
  float spec = pow(max(dot(normal, lightDir), 0.0), 10.0) * (0.14 + uPlaying * 0.16);
  float diff = clamp(dot(normal, lightDir) * 0.35 + 0.78, 0.65, 1.18);

  // Filo bermellon vivo (#BB0603) justo en la frontera desgarrada entre las capas
  float edgeBand = 4.0 * hardMask * (1.0 - hardMask);
  float edgePigment = edgeBand * step(0.42, grain + trail * 0.4 + audioCut * 0.35);
  vec3 signalRed = vec3(0.733, 0.024, 0.012);

  vec3 lit = base * diff + vec3(0.96, 0.88, 0.85) * spec;
  lit = mix(lit, signalRed, clamp(edgePigment * (0.65 + uTransient * 0.35 + uSlash * 0.4), 0.0, 0.92));

  // Viñeta asimetrica oscura a la izquierda para sostener contraste tipografico sin caja plana
  float leftWash = smoothstep(0.62, 0.06, vUv.x) * (0.36 + 0.24 * uModeMix);
  lit = mix(lit, vec3(0.039, 0.035, 0.031), leftWash);

  // Grano analogico sutil
  float fineGrain = (hash(gl_FragCoord.xy + fract(uTime * 11.0) * 97.0) - 0.5) * 0.035;
  gl_FragColor = vec4(clamp(lit + fineGrain, 0.0, 1.0), 1.0);
}`;

function makeBrushCanvas() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, 256, 256);
    // Trazos iniciales de brocha seca diagonal para arrancar vivo en primer cuadro
    ctx.strokeStyle = "rgba(255,255,255,0.65)";
    ctx.lineCap = "butt";
    for (let i = 0; i < 9; i++) {
      ctx.lineWidth = 2 + (i % 3) * 3;
      ctx.beginPath();
      ctx.moveTo(118 + i * 5, 22 + i * 16);
      ctx.lineTo(222 - i * 4, 152 + i * 9);
      ctx.stroke();
    }
  }
  return c;
}

export async function createLienzoV17(opts) {
  const { host, finePointer, onLost } = opts;

  let dead = false;
  let raf = 0;
  let lastT = performance.now();
  let modeTarget = 0.0;
  let slashBoost = 0.0;
  let playingTarget = 0;
  let audioLevelTarget = 0;
  let smoothLevel = 0;
  let prevLevel = 0;
  let pointerTargetX = 0.66;
  let pointerTargetY = 0.48;
  let pointerLiveTarget = 0;
  let lastStampX = -1;
  let lastStampY = -1;

  const renderer = new WebGLRenderer({
    alpha: false,
    antialias: false,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, finePointer ? 1.5 : 1.25));
  renderer.setClearColor(0x0a0908, 1);
  renderer.outputColorSpace = SRGBColorSpace;

  const glCanvas = renderer.domElement;
  host.appendChild(glCanvas);

  const trailCanvas = makeBrushCanvas();
  const trailCtx = trailCanvas.getContext("2d");
  const trailTex = new CanvasTexture(trailCanvas);
  trailTex.minFilter = LinearFilter;
  trailTex.magFilter = LinearFilter;
  trailTex.wrapS = ClampToEdgeWrapping;
  trailTex.wrapT = ClampToEdgeWrapping;

  const scene = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, -10, 10);
  const geo = new PlaneGeometry(2, 2);

  const uniforms = {
    uTexMatter: { value: null },
    uTexLive: { value: null },
    uTrail: { value: trailTex },
    uRes: { value: new Vector2(1, 1) },
    uMatterAsp: { value: new Vector2(845, 665) },
    uLiveAsp: { value: new Vector2(920, 901) },
    uTime: { value: 0 },
    uModeMix: { value: 0.0 },
    uPlaying: { value: 0 },
    uLevel: { value: 0 },
    uTransient: { value: 0 },
    uSlash: { value: 0 },
    uLoaded: { value: 0 },
    uPointer: { value: new Vector2(0.66, 0.48) },
    uPointerLive: { value: 0 },
  };

  const mat = new ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms,
    depthTest: false,
    depthWrite: false,
  });
  const mesh = new Mesh(geo, mat);
  scene.add(mesh);

  const loader = new TextureLoader();
  let loadedCount = 0;
  const markLoaded = () => {
    loadedCount += 1;
    if (loadedCount >= 2) {
      uniforms.uLoaded.value = 1;
      wake();
    }
  };

  const texMatter = loader.load(
    "./assets/v17/kvs17-altb-impasto.webp",
    (tex) => {
      tex.colorSpace = SRGBColorSpace;
      tex.wrapS = ClampToEdgeWrapping;
      tex.wrapT = ClampToEdgeWrapping;
      uniforms.uTexMatter.value = tex;
      if (tex.image?.width && tex.image?.height) {
        uniforms.uMatterAsp.value.set(tex.image.width, tex.image.height);
      }
      markLoaded();
    },
    undefined,
    markLoaded
  );

  const texLive = loader.load(
    "./assets/v17/kvs17-alta-cross.webp",
    (tex) => {
      tex.colorSpace = SRGBColorSpace;
      tex.wrapS = ClampToEdgeWrapping;
      tex.wrapT = ClampToEdgeWrapping;
      uniforms.uTexLive.value = tex;
      if (tex.image?.width && tex.image?.height) {
        uniforms.uLiveAsp.value.set(tex.image.width, tex.image.height);
      }
      markLoaded();
    },
    undefined,
    markLoaded
  );

  const stampBrush = (uvX, uvY, strength = 0.72) => {
    if (!trailCtx) return;
    const x = uvX * 256;
    const y = (1 - uvY) * 256;
    const dx = lastStampX >= 0 ? x - lastStampX : 12;
    const dy = lastStampY >= 0 ? y - lastStampY : -10;
    const len = Math.max(8, Math.min(48, Math.hypot(dx, dy) + 12));
    const ang = Math.atan2(dy, dx);

    trailCtx.save();
    trailCtx.translate(x, y);
    trailCtx.rotate(ang);
    for (let b = -3; b <= 3; b++) {
      const yOff = b * 4.2 + (Math.random() - 0.5) * 2.5;
      trailCtx.strokeStyle = `rgba(255,255,255,${Math.max(0.18, strength - Math.abs(b) * 0.14)})`;
      trailCtx.lineWidth = 1.5 + Math.random() * 2.4;
      trailCtx.beginPath();
      trailCtx.moveTo(-len * 0.5, yOff);
      trailCtx.lineTo(len * 0.5, yOff + (Math.random() - 0.5) * 3);
      trailCtx.stroke();
    }
    trailCtx.restore();

    lastStampX = x;
    lastStampY = y;
    trailTex.needsUpdate = true;
  };

  const stampDiagonalSlash = () => {
    if (!trailCtx) return;
    trailCtx.save();
    const ox = 85 + Math.random() * 110;
    const oy = 40 + Math.random() * 140;
    const ang = -0.65 + (Math.random() - 0.5) * 0.9;
    trailCtx.translate(ox, oy);
    trailCtx.rotate(ang);
    for (let i = -5; i <= 5; i++) {
      trailCtx.strokeStyle = `rgba(255,255,255,${0.9 - Math.abs(i) * 0.12})`;
      trailCtx.lineWidth = 2 + Math.random() * 4;
      trailCtx.beginPath();
      trailCtx.moveTo(-95, i * 3.8);
      trailCtx.lineTo(95, i * 3.8 + (Math.random() - 0.5) * 6);
      trailCtx.stroke();
    }
    trailCtx.restore();
    trailTex.needsUpdate = true;
    slashBoost = 1.0;
    wake();
  };

  function wake() {
    if (!dead && !raf) {
      lastT = performance.now();
      raf = requestAnimationFrame(render);
    }
  }

  function resize() {
    const rect = host.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width || window.innerWidth));
    const h = Math.max(1, Math.round(rect.height || window.innerHeight));
    renderer.setSize(w, h, false);
    uniforms.uRes.value.set(w, h);
    wake();
  }

  function render(now) {
    raf = 0;
    if (dead) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
    lastT = now;

    if (trailCtx) {
      trailCtx.fillStyle = "rgba(0,0,0,0.014)";
      trailCtx.fillRect(0, 0, 256, 256);
      trailTex.needsUpdate = true;
    }

    uniforms.uTime.value += dt;
    uniforms.uModeMix.value += (modeTarget - uniforms.uModeMix.value) * Math.min(1, dt * 6);
    uniforms.uPlaying.value += (playingTarget - uniforms.uPlaying.value) * Math.min(1, dt * 7);

    const beatOsc = playingTarget > 0.5 ? 0.12 * Math.sin(now * 0.015) : 0;
    const rawTarget = Math.max(0, Math.min(1, audioLevelTarget + beatOsc));
    smoothLevel += (rawTarget - smoothLevel) * Math.min(1, dt * 13);
    const rise = Math.max(0, smoothLevel - prevLevel);
    prevLevel = smoothLevel;

    uniforms.uLevel.value = smoothLevel;
    uniforms.uTransient.value = Math.max(uniforms.uTransient.value * Math.exp(-dt * 7), Math.min(1, rise * 8.5));
    slashBoost = Math.max(0, slashBoost - dt * 1.45);
    uniforms.uSlash.value = slashBoost;

    uniforms.uPointer.value.x += (pointerTargetX - uniforms.uPointer.value.x) * Math.min(1, dt * 10);
    uniforms.uPointer.value.y += (pointerTargetY - uniforms.uPointer.value.y) * Math.min(1, dt * 10);
    uniforms.uPointerLive.value += (pointerLiveTarget - uniforms.uPointerLive.value) * Math.min(1, dt * 6);

    renderer.render(scene, camera);

    if (uniforms.uLoaded.value > 0.5 || playingTarget > 0.05 || slashBoost > 0.02) {
      raf = requestAnimationFrame(render);
    }
  }

  const onPointerMove = (e) => {
    const rect = host.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    if (e.clientY < rect.top || e.clientY > rect.bottom) return;
    const ux = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const uy = Math.max(0, Math.min(1, 1 - (e.clientY - rect.top) / rect.height));
    pointerTargetX = ux;
    pointerTargetY = uy;
    pointerLiveTarget = 1;
    stampBrush(ux, uy, 0.72);
    wake();
  };

  const onPointerDown = (e) => {
    const rect = host.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    if (e.target.closest?.("button, a")) return;
    const ux = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const uy = Math.max(0, Math.min(1, 1 - (e.clientY - rect.top) / rect.height));
    stampBrush(ux, uy, 0.95);
    slashBoost = Math.max(slashBoost, 0.55);
    wake();
  };

  const onPointerLeave = () => {
    pointerLiveTarget = 0;
    lastStampX = -1;
    lastStampY = -1;
  };

  const onVisibility = () => {
    if (document.hidden && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    } else if (!document.hidden) {
      wake();
    }
  };

  const onContextLost = (e) => {
    e.preventDefault();
    dead = true;
    if (raf) cancelAnimationFrame(raf);
    onLost?.();
  };

  window.addEventListener("resize", resize, { passive: true });
  window.addEventListener("pointermove", onPointerMove, { passive: true });
  window.addEventListener("pointerdown", onPointerDown, { passive: true });
  window.addEventListener("mouseleave", onPointerLeave, { passive: true });
  document.addEventListener("visibilitychange", onVisibility);
  glCanvas.addEventListener("webglcontextlost", onContextLost);

  resize();

  return {
    setAudio(playing, level = 0) {
      playingTarget = playing ? 1 : 0;
      audioLevelTarget = playing ? Math.max(0.15, Math.min(1, level)) : 0;
      if (playing) wake();
    },
    setMode(mode) {
      if (mode === "alta") modeTarget = 1.0;
      else if (mode === "altc") modeTarget = 0.48;
      else modeTarget = 0.0;
      stampDiagonalSlash();
      wake();
    },
    triggerSlash() {
      stampDiagonalSlash();
    },
    destroy() {
      dead = true;
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("mouseleave", onPointerLeave);
      document.removeEventListener("visibilitychange", onVisibility);
      glCanvas.removeEventListener("webglcontextlost", onContextLost);
      geo.dispose();
      mat.dispose();
      texMatter.dispose();
      texLive.dispose();
      trailTex.dispose();
      renderer.dispose();
      if (glCanvas.parentNode === host) host.removeChild(glCanvas);
    },
  };
}
