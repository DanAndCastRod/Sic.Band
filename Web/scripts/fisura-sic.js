// Lienzo WebGL propio para [SIC] (KVS V17 vigente): Pliego en Tension / La Grieta (AXIS + FAULT).
// En SILENCE mantiene una fisura capilar roja (#BB0603) viva sobre el papel tiza.
// Al reproducir audio real (SIGNAL focalizado), la herida se desgarra en materia carbon (#0A0908)
// y espatula roja reaccionando a la envolvente RMS y transientes de la pista activa.

import {
  ClampToEdgeWrapping,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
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
uniform vec2 uRes;
uniform float uTime;
uniform float uScroll;
uniform float uVel;
uniform float uPlaying;
uniform float uLevel;
uniform float uTransient;
uniform float uBurst;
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
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * vnoise(p);
    p = p * 2.07 + vec2(13.4, 7.8);
    a *= 0.5;
  }
  return v;
}

void main() {
  float asp = uRes.x / max(1.0, uRes.y);
  float px = vUv.x * uRes.x;
  float py = (1.0 - vUv.y) * uRes.y + uScroll;
  float wy = py * 0.0042;

  // Eje vertical centrado en el canal entre columnas para convivir con la lectura editorial
  float baseAxis = uRes.x < 720.0 ? uRes.x * 0.945 : uRes.x * 0.535;

  // Curva geologica continua vinculada al scroll + vibracion por audio y puntero
  float geoWander = (fbm(vec2(wy * 0.7, 2.4)) - 0.5) * (uRes.x < 720.0 ? 22.0 : 38.0);
  float fineJagged = (fbm(vec2(wy * 3.8, uTime * 0.14)) - 0.5) * 11.0;

  // Cortes FAULT escalonados al acelerar scroll o recibir golpe transitorio
  float slice = floor(py / 28.0);
  float sliceSeed = hash(vec2(slice, floor(uTime * 12.0)));
  float faultGate = step(0.68, sliceSeed);
  float faultAmp = abs(uVel) * 28.0 + uTransient * 36.0 + uBurst * 48.0;
  float faultShift = (hash(vec2(slice * 3.1, floor(uTime * 16.0))) - 0.5) * faultAmp * faultGate;

  // Tension tactica hacia el puntero cercano
  float dyPtr = (vUv.y - uPointer.y) * uRes.y;
  float ptrNear = exp(-abs(dyPtr) / 150.0) * uPointerLive;
  float ptrPull = clamp((uPointer.x * uRes.x - baseAxis) * 0.16, -24.0, 24.0) * ptrNear;
  float stringVib = sin(py * 0.065 - uTime * 18.0) * (uLevel * 8.0 + uTransient * 12.0 + ptrNear * 3.5);

  float axis = baseAxis + geoWander + fineJagged + faultShift + ptrPull + stringVib;
  float dist = abs(px - axis);

  // Ancho de la fisura: capilar en SILENCE (1.6px) -> herida focalizada en SIGNAL (~14px a ~110px)
  float matterTex = fbm(vec2(px * 0.018, wy * 3.1 - uTime * 0.35));
  float ridgeNoise = fbm(vec2(wy * 6.5, floor(px / 8.0) * 0.2));
  float openRadius = mix(
    1.6 + ptrNear * 1.4,
    13.0 + uLevel * 44.0 + uTransient * 32.0 + uBurst * 22.0,
    uPlaying
  );
  float tearEdge = dist - (openRadius * (0.45 + matterTex * 0.85) + ridgeNoise * uPlaying * 12.0);

  // Micro-ramificaciones secundarias esporadicas cuando la grieta abre
  float veinMask = 1.0 - smoothstep(0.0, 2.4, abs(dist - openRadius * 1.32 - (matterTex - 0.5) * 42.0));
  float showVein = step(0.74, fbm(vec2(wy * 4.4, 9.1))) * uPlaying * 0.72;

  float fillMask = 1.0 - smoothstep(-1.4, 1.4, tearEdge);
  float borderMask = (1.0 - smoothstep(0.0, 2.2 + ptrNear * 1.1, abs(tearEdge))) * (1.0 - fillMask * 0.35);

  // Interior de la fisura: Carbon #0A0908 con trazos de espatula roja #BB0603 y #8C0604
  vec3 carbon = vec3(0.039, 0.035, 0.031);
  vec3 signalRed = vec3(0.733, 0.024, 0.012);
  vec3 deepRed = vec3(0.549, 0.024, 0.016);
  float stroke = step(0.56, fbm(vec2(px * 0.024 - uTime * 0.15, wy * 2.6 + faultShift * 0.02)));
  float hotCore = 1.0 - smoothstep(0.0, max(2.2, openRadius * 0.22), dist);

  vec3 inner = mix(carbon, deepRed, stroke * (0.35 + uLevel * 0.45));
  inner = mix(inner, signalRed, clamp(hotCore * (0.42 + uTransient * 0.75) + (1.0 - fillMask) * 0.5, 0.0, 1.0));
  inner += (hash(gl_FragCoord.xy + fract(uTime * 19.0) * 89.0) - 0.5) * 0.04;

  // En reposo (SILENCE), el hilo es puro rojo senal #BB0603; al abrir, bordes y venas en #BB0603
  vec3 borderColor = signalRed;
  vec3 finalRgb = mix(borderColor, inner, fillMask * step(0.08, uPlaying + hotCore * 0.1));
  float finalAlpha = clamp(max(fillMask, max(borderMask, veinMask * showVein)), 0.0, 1.0);

  if (finalAlpha < 0.01) discard;
  gl_FragColor = vec4(clamp(finalRgb, 0.0, 1.0), finalAlpha);
}`;

export async function createFisuraSic(opts) {
  const { host, finePointer, onLost } = opts;

  const renderer = new WebGLRenderer({
    alpha: true,
    antialias: false,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, finePointer ? 1.5 : 1.25));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = SRGBColorSpace;

  const canvas = renderer.domElement;
  host.appendChild(canvas);

  const scene = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, -10, 10);
  const geo = new PlaneGeometry(2, 2);

  const uniforms = {
    uRes: { value: new Vector2(1, 1) },
    uTime: { value: 0 },
    uScroll: { value: window.scrollY },
    uVel: { value: 0 },
    uPlaying: { value: 0 },
    uLevel: { value: 0 },
    uTransient: { value: 0 },
    uBurst: { value: 0 },
    uPointer: { value: new Vector2(0.61, 0.5) },
    uPointerLive: { value: 0 },
  };

  const mat = new ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    uniforms,
  });

  const quad = new Mesh(geo, mat);
  quad.frustumCulled = false;
  scene.add(quad);

  let w = 1;
  let h = 1;
  let dead = false;
  let raf = 0;
  let last = performance.now();
  let lastY = window.scrollY;
  let time = 0;
  let vel = 0;
  let burst = 0;
  let playingTarget = 0;
  let playingSmooth = 0;
  let levelTarget = 0;
  let levelSmooth = 0;
  let transient = 0;
  let prevLevel = 0;

  const wake = () => {
    if (!dead && !raf && !document.hidden) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  };

  const resize = () => {
    w = Math.max(1, window.innerWidth);
    h = Math.max(1, window.innerHeight);
    renderer.setSize(w, h, false);
    uniforms.uRes.value.set(w, h);
    wake();
  };
  resize();
  window.addEventListener("resize", resize);

  const ptr = { x: 0.61, y: 0.5, live: 0, at: -1e9 };
  const onMove = (e) => {
    if (e.pointerType === "touch") return;
    ptr.x = e.clientX / w;
    ptr.y = 1 - e.clientY / h;
    ptr.at = performance.now();
    ptr.live = 1;
    wake();
  };
  window.addEventListener("pointermove", onMove, { passive: true });

  const onVis = () => wake();
  document.addEventListener("visibilitychange", onVis);
  window.addEventListener("scroll", wake, { passive: true });

  function frame(now) {
    raf = 0;
    if (dead || document.hidden) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    time += dt;

    const y = window.scrollY;
    const rawVel = (y - lastY) / dt / 2400;
    lastY = y;
    vel += (Math.max(-1.6, Math.min(1.6, rawVel)) - vel) * (1 - Math.exp(-dt * 10));
    burst *= Math.exp(-dt * 5.2);

    const live = now - ptr.at < 3500 ? 1 : 0;
    uniforms.uPointerLive.value += (live - uniforms.uPointerLive.value) * (1 - Math.exp(-dt * 6));
    uniforms.uPointer.value.x += (ptr.x - uniforms.uPointer.value.x) * (1 - Math.exp(-dt * 8));
    uniforms.uPointer.value.y += (ptr.y - uniforms.uPointer.value.y) * (1 - Math.exp(-dt * 8));

    playingSmooth += (playingTarget - playingSmooth) * (1 - Math.exp(-dt * (playingTarget > 0.5 ? 7 : 5)));
    levelSmooth += (levelTarget - levelSmooth) * (1 - Math.exp(-dt * 14));
    const deltaLvl = Math.max(0, levelTarget - prevLevel);
    prevLevel = levelTarget;
    if (deltaLvl > 0.08) transient = Math.min(1, transient + deltaLvl * 1.9);
    transient *= Math.exp(-dt * 6.5);

    uniforms.uTime.value = time;
    uniforms.uScroll.value = y;
    uniforms.uVel.value = vel;
    uniforms.uPlaying.value = playingSmooth;
    uniforms.uLevel.value = levelSmooth;
    uniforms.uTransient.value = transient;
    uniforms.uBurst.value = burst;

    renderer.render(scene, camera);

    const activeMotion =
      playingTarget > 0.01 ||
      playingSmooth > 0.01 ||
      Math.abs(vel) > 0.015 ||
      burst > 0.02 ||
      transient > 0.02 ||
      uniforms.uPointerLive.value > 0.02;

    if (activeMotion) {
      raf = requestAnimationFrame(frame);
    }
  }

  const handleContextLost = (e) => {
    e.preventDefault();
    onLost?.();
  };
  canvas.addEventListener("webglcontextlost", handleContextLost);

  try {
    await renderer.compileAsync(scene, camera);
  } catch {
    /* compila al primer cuadro */
  }
  renderer.render(scene, camera);
  wake();

  return {
    setAudio(playing, level = 0) {
      playingTarget = playing ? 1 : 0;
      levelTarget = playing ? Math.max(0, Math.min(1, level)) : 0;
      wake();
    },
    burst(v = 0.8) {
      burst = Math.min(1.4, Math.max(burst, v));
      wake();
    },
    destroy() {
      dead = true;
      cancelAnimationFrame(raf);
      raf = 0;
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("scroll", wake);
      canvas.removeEventListener("webglcontextlost", handleContextLost);
      scene.remove(quad);
      mat.dispose();
      geo.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
