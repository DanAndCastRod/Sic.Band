// Lienzo WebGL unico para [SIC] (KVS V17 vigente):
// 1. Campo de portada SILENCE + GESTURE: sobre Chalk (#F3F1EB), trazo diagonal en Carbon (#0A0908) y Rojo Senal
//    (#BB0603) con grano fino de papel tiza y cortes FAULT segun la velocidad del scroll.
// 2. Fotos (img[data-gl]): entrada en 6 bloques duros (uReveal), alto contraste analogico B&N con grano Bayer y
//    separacion RGB tactica al mover o hacer scroll, revelando el detalle original bajo el puntero (uHover).
// 3. Pulso de senal ([data-bars]): InstancedMesh que reacciona al scroll, puntero y audio activo.

import {
  ACESFilmicToneMapping,
  ClampToEdgeWrapping,
  InstancedBufferAttribute,
  InstancedMesh,
  LinearFilter,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  TextureLoader,
  Vector2,
  Vector4,
  WebGLRenderer,
} from "./vendor/three.module.min.js";

const NOISE = /* glsl */ `
float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) {
  float a = 0.5;
  float s = 0.0;
  for (int i = 0; i < 4; i++) {
    s += a * vnoise(p);
    p = p * 2.03 + vec2(17.1, 9.2);
    a *= 0.5;
  }
  return s;
}`;

const VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const FIELD_FRAG = /* glsl */ `
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform float uVel;
uniform float uBurst;
uniform vec2 uPointer;
varying vec2 vUv;
${NOISE}
void main() {
  float asp = uRes.x / max(1.0, uRes.y);
  vec2 p = vec2(vUv.x * asp, vUv.y);

  // Cortes FAULT horizontales al acelerar el scroll
  float band = floor(vUv.y * 34.0);
  float on = step(0.76, hash(vec2(band * 1.9, floor(uTime * 10.0))));
  p.x += (hash(vec2(band, floor(uTime * 15.0))) - 0.5) * (abs(uVel) * 0.42 + uBurst * 0.55) * on;

  // Zona izquierda despejada (SILENCE / Chalk), flanco derecho con friccion Carbon + Signal
  float diag = (vUv.x * 1.18 + (1.0 - vUv.y) * 0.24) - 0.72;
  float grain = fbm(vec2(p.x * 2.1, p.y * 3.4) + vec2(uTime * 0.06, -uTime * 0.04));
  float heat = smoothstep(0.45, 0.0, distance(vec2(vUv.x * asp, vUv.y), vec2(uPointer.x * asp, uPointer.y)));

  float maskCarbon = smoothstep(0.02, 0.36, diag + (grain - 0.5) * 0.38 + abs(uVel) * 0.14);
  float redAxis = smoothstep(0.08, 0.0, abs(diag - 0.24 - (grain - 0.5) * 0.22 - heat * 0.08));

  vec3 chalk = vec3(0.953, 0.945, 0.922);
  vec3 carbon = vec3(0.039, 0.035, 0.031);
  vec3 signal = vec3(0.733, 0.024, 0.012);

  vec3 c = mix(chalk, carbon, step(0.48, maskCarbon));
  c = mix(c, signal, step(0.45, redAxis + uBurst * 0.28 * step(0.55, grain)));
  c += (hash(gl_FragCoord.xy + fract(uTime * 18.0) * 97.0) - 0.5) * 0.055;
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;

const PHOTO_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uTex;
uniform vec2 uSize;
uniform vec2 uMouse;
uniform float uHover;
uniform float uReveal;
uniform float uTime;
uniform float uVel;
uniform float uBurst;
varying vec2 vUv;
${NOISE}
float bayer2(vec2 a) {
  a = floor(a);
  return fract(a.x / 2.0 + a.y * a.y * 0.75);
}
float bayer(vec2 a) {
  return bayer2(0.5 * a) * 0.25 + bayer2(a);
}
void main() {
  vec2 uv = vUv;
  float gate = step(hash(vec2(floor(uv.y * 8.0), floor(uv.x * 3.0) + 2.7)), uReveal * 1.02 - 0.01);
  if (gate < 0.5) discard;

  float amt = abs(uVel) + uBurst;
  float sl = floor(uv.y * 30.0);
  float on = step(0.56, hash(vec2(sl * 0.8, floor(uTime * 8.0))));
  uv.x += (hash(vec2(sl, floor(uTime * 14.0))) - 0.5) * amt * 0.08 * on;

  vec2 d = uv - uMouse;
  float r = length(d * vec2(uSize.x / max(1.0, uSize.y), 1.0));
  uv -= d * smoothstep(0.45, 0.0, r) * 0.1 * uHover;

  float off = amt * 0.032 + uHover * 0.005 + 0.002;
  vec3 src = texture2D(uTex, uv).rgb;
  float rChan = texture2D(uTex, uv + vec2(off, 0.0)).r;
  float bChan = texture2D(uTex, uv - vec2(off, 0.0)).b;

  float l = dot(src, vec3(0.299, 0.587, 0.114));
  float dither = clamp(floor((l * 1.35 + (bayer(gl_FragCoord.xy) - 0.5) * 0.22) * 5.0) / 4.0, 0.0, 1.0);

  vec3 carbon = vec3(0.039, 0.035, 0.031);
  vec3 chalk = vec3(0.953, 0.945, 0.922);
  vec3 signal = vec3(0.733, 0.024, 0.012);

  // Conserva los rojos reales presentes en el arte KVS y tramado bitonal en grises
  float redness = clamp((src.r - max(src.g, src.b)) * 2.2, 0.0, 1.0);
  vec3 kvsLook = mix(mix(carbon, chalk, dither), signal, redness);
  kvsLook.r = max(kvsLook.r, rChan * 0.72 * step(0.12, amt));
  kvsLook = mix(kvsLook, src, uHover);

  kvsLook += (hash(gl_FragCoord.xy + fract(uTime * 20.0) * 67.0) - 0.5) * 0.05;
  gl_FragColor = vec4(clamp(kvsLook, 0.0, 1.0), 1.0);
}`;

const BARS_VERT = /* glsl */ `
attribute float aI;
uniform vec4 uRect;
uniform float uCount;
uniform float uTime;
uniform float uVel;
uniform float uAudio;
uniform float uPx;
varying vec2 vB;
varying float vAccent;
float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
void main() {
  float tq = floor(uTime * 10.0);
  float f = fract(uTime * 10.0);
  float lvl = mix(hash(vec2(aI * 91.7, tq)), hash(vec2(aI * 91.7, tq + 1.0)), f * f);
  float env = 0.25 + 0.75 * pow(sin(aI * 3.14159), 0.7);
  float near = smoothstep(0.18, 0.0, abs(aI - uPx));
  float hgt = clamp((0.08 + 0.44 * lvl + uAudio * 0.48 * lvl) * env + near * 0.42 + abs(uVel) * 0.65 * lvl, 0.05, 1.0);
  float bw = uRect.z / uCount;
  float x = uRect.x - uRect.z * 0.5 + (aI * (uCount - 1.0) + 0.5) * bw + position.x * bw * 0.58;
  float y = uRect.y - uRect.w * 0.5 + (position.y + 0.5) * uRect.w * hgt;
  vB = vec2(position.x + 0.5, (position.y + 0.5) * hgt);
  vAccent = step(0.68, hgt);
  gl_Position = projectionMatrix * viewMatrix * vec4(x, y, 0.0, 1.0);
}`;

const BARS_FRAG = /* glsl */ `
precision mediump float;
uniform float uSegs;
varying vec2 vB;
varying float vAccent;
void main() {
  float seg = step(0.32, fract(vB.y * uSegs));
  if (seg < 0.5) discard;
  vec3 carbon = vec3(0.039, 0.035, 0.031);
  vec3 signal = vec3(0.733, 0.024, 0.012);
  gl_FragColor = vec4(mix(carbon, signal, vAccent), 1.0);
}`;

function rest() {
  return new Promise((resolve) => {
    if ("requestIdleCallback" in window) {
      window.requestIdleCallback(() => resolve(), { timeout: 600 });
    } else {
      window.setTimeout(resolve, 60);
    }
  });
}

export async function createSalaSic(opts) {
  const { host, field, bars, images, finePointer, onLost, onPhoto } = opts;

  const renderer = new WebGLRenderer({
    alpha: true,
    antialias: false,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, finePointer ? 1.5 : 1.25));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  const canvas = renderer.domElement;
  host.appendChild(canvas);

  const scene = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, -10, 10);
  const geo = new PlaneGeometry(1, 1);

  const shared = {
    uTime: { value: 0 },
    uVel: { value: 0 },
    uBurst: { value: 0 },
  };

  let fieldMesh = null;
  let fieldMat = null;
  if (field) {
    fieldMat = new ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FIELD_FRAG,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        ...shared,
        uRes: { value: new Vector2(1, 1) },
        uPointer: { value: new Vector2(0.78, 0.48) },
      },
    });
    fieldMesh = new Mesh(geo, fieldMat);
    fieldMesh.frustumCulled = false;
    fieldMesh.renderOrder = 0;
    scene.add(fieldMesh);
  }

  let barsMesh = null;
  let barsMat = null;
  let barsGeo = null;
  if (bars) {
    const count = finePointer ? 64 : 40;
    barsGeo = new PlaneGeometry(1, 1);
    const ids = new Float32Array(count);
    for (let i = 0; i < count; i++) ids[i] = i / (count - 1);
    barsGeo.setAttribute("aI", new InstancedBufferAttribute(ids, 1));
    barsMat = new ShaderMaterial({
      vertexShader: BARS_VERT,
      fragmentShader: BARS_FRAG,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        ...shared,
        uRect: { value: new Vector4(0, 0, 100, 40) },
        uCount: { value: count },
        uAudio: { value: 0 },
        uPx: { value: -1 },
        uSegs: { value: 8 },
      },
    });
    barsMesh = new InstancedMesh(barsGeo, barsMat, count);
    barsMesh.frustumCulled = false;
    barsMesh.renderOrder = 1;
    scene.add(barsMesh);
  }

  const loader = new TextureLoader();
  const photos = images.map((img) => {
    const mat = new ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: PHOTO_FRAG,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        ...shared,
        uTex: { value: null },
        uSize: { value: new Vector2(1, 1) },
        uMouse: { value: new Vector2(0.5, 0.5) },
        uHover: { value: 0 },
        uReveal: { value: 0 },
      },
    });
    const mesh = new Mesh(geo, mat);
    mesh.visible = false;
    mesh.renderOrder = 2;
    mesh.frustumCulled = false;
    scene.add(mesh);
    return {
      img,
      mesh,
      mat,
      tex: null,
      visible: false,
      hover: 0,
      reveal: 0,
      seenAt: -1,
      revealAt: -1,
      rot: Number(img.dataset.rot || 0),
    };
  });

  let dead = false;
  const loadPhoto = (p) => {
    if (p.tex || p.seenAt === -2) return;
    p.seenAt = -2;
    const go = () =>
      loader.load(p.img.currentSrc || p.img.src, (t) => {
        if (dead) {
          t.dispose();
          return;
        }
        t.colorSpace = SRGBColorSpace;
        t.minFilter = LinearFilter;
        t.magFilter = LinearFilter;
        t.generateMipmaps = false;
        t.wrapS = t.wrapT = ClampToEdgeWrapping;
        p.tex = t;
        p.mat.uniforms.uTex.value = t;
        p.seenAt = performance.now();
        onPhoto(p.img);
      });
    if (p.img.complete && p.img.naturalWidth) go();
    else p.img.addEventListener("load", go, { once: true });
  };

  let w = 1;
  let h = 1;
  const resize = () => {
    w = window.innerWidth;
    h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.left = -w / 2;
    camera.right = w / 2;
    camera.top = h / 2;
    camera.bottom = -h / 2;
    camera.updateProjectionMatrix();
  };
  resize();
  window.addEventListener("resize", resize);

  const ptr = { x: -1e4, y: -1e4, at: -1e9 };
  const onMove = (e) => {
    if (e.pointerType === "touch") return;
    ptr.x = e.clientX;
    ptr.y = e.clientY;
    ptr.at = performance.now();
  };
  window.addEventListener("pointermove", onMove, { passive: true });

  const byEl = new Map();
  photos.forEach((p) => byEl.set(p.img, p));
  let fieldSeen = !!field;
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.target === field) {
          fieldSeen = e.isIntersecting;
          continue;
        }
        const p = byEl.get(e.target);
        if (!p) continue;
        p.visible = e.isIntersecting;
        if (e.isIntersecting) loadPhoto(p);
        else p.mesh.visible = false;
      }
      wake();
    },
    { rootMargin: "25% 0px 25% 0px" }
  );
  photos.forEach((p) => io.observe(p.img));
  if (field) io.observe(field);

  let raf = 0;
  let last = performance.now();
  let time = 0;
  let vel = 0;
  let burst = 0;
  let lastY = window.scrollY;
  let cleared = false;

  const wake = () => {
    if (!raf && !document.hidden) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  };
  const onVis = () => wake();
  document.addEventListener("visibilitychange", onVis);
  window.addEventListener("scroll", wake, { passive: true });

  function frame(now) {
    raf = 0;
    if (document.hidden) return;
    const fieldRect = field ? field.getBoundingClientRect() : null;
    const fieldInView = !!fieldRect && fieldRect.bottom > 0 && fieldRect.top < h;
    const photoInView = photos.some((p) => {
      if (!p.visible && !p.tex) return false;
      const r = p.img.getBoundingClientRect();
      return r.width > 0 && r.bottom > -40 && r.top < h + 40;
    });
    const any = fieldSeen || fieldInView || photoInView;
    if (!any) {
      if (!cleared) {
        renderer.clear();
        cleared = true;
      }
      return;
    }
    cleared = false;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    time += dt;

    const y = window.scrollY;
    const raw = (y - lastY) / Math.max(dt, 0.001) / 2600;
    lastY = y;
    vel += (Math.max(-1.6, Math.min(1.6, raw)) - vel) * (1 - Math.exp(-dt * 9));
    burst *= Math.exp(-dt * 5.5);
    shared.uTime.value = time;
    shared.uVel.value = vel;
    shared.uBurst.value = burst;
    const live = now - ptr.at < 4000;

    if (fieldMesh && fieldMat && fieldRect) {
      fieldMesh.visible = fieldInView;
      if (fieldMesh.visible) {
        fieldMesh.position.set(fieldRect.left + fieldRect.width / 2 - w / 2, h / 2 - (fieldRect.top + fieldRect.height / 2), 0);
        fieldMesh.scale.set(fieldRect.width, fieldRect.height, 1);
        fieldMat.uniforms.uRes.value.set(fieldRect.width, fieldRect.height);
        const fp = fieldMat.uniforms.uPointer.value;
        const tx = live ? (ptr.x - fieldRect.left) / Math.max(1, fieldRect.width) : 0.78 + Math.sin(time * 0.25) * 0.12;
        const ty = live ? 1 - (ptr.y - fieldRect.top) / Math.max(1, fieldRect.height) : 0.48 + Math.cos(time * 0.21) * 0.14;
        const k = 1 - Math.exp(-dt * 4);
        fp.x += (tx - fp.x) * k;
        fp.y += (ty - fp.y) * k;
      }
    }

    if (barsMesh && barsMat && bars) {
      const r = bars.getBoundingClientRect();
      barsMesh.visible = r.bottom > 0 && r.top < h && r.width > 0;
      if (barsMesh.visible) {
        barsMat.uniforms.uRect.value.set(r.left + r.width / 2 - w / 2, h / 2 - (r.top + r.height / 2), r.width, r.height);
        barsMat.uniforms.uPx.value = live && ptr.y > r.top - 260 ? (ptr.x - r.left) / r.width : -1;
        barsMat.uniforms.uSegs.value = Math.max(6, Math.round(r.height / 9));
        barsMat.uniforms.uAudio.value = Number(window.__sicAudioLevel || 0);
      }
    }

    for (const p of photos) {
      if (!p.tex) continue;
      const r = p.img.getBoundingClientRect();
      const on = r.width > 0 && r.bottom > -40 && r.top < h + 40;
      p.mesh.visible = on;
      if (!on) continue;
      const pw = p.img.offsetWidth;
      const ph = p.img.offsetHeight;
      p.mesh.position.set(r.left + r.width / 2 - w / 2, h / 2 - (r.top + r.height / 2), 0);
      p.mesh.scale.set(pw, ph, 1);
      p.mesh.rotation.z = (-p.rot * Math.PI) / 180;
      p.mat.uniforms.uSize.value.set(pw, ph);
      const inside = live && ptr.x >= r.left && ptr.x <= r.right && ptr.y >= r.top && ptr.y <= r.bottom;
      p.hover += ((inside ? 1 : 0) - p.hover) * (1 - Math.exp(-dt * (inside ? 14 : 6)));
      p.mat.uniforms.uHover.value = p.hover;
      if (inside) {
        p.mat.uniforms.uMouse.value.set((ptr.x - r.left) / Math.max(1, r.width), 1 - (ptr.y - r.top) / Math.max(1, r.height));
      }
      if (p.reveal < 1 && r.top < h * 0.94) {
        if (p.revealAt < 0) p.revealAt = now;
        p.reveal = Math.min(1, Math.floor(((now - p.revealAt) / 420) * 6) / 6 + 1 / 6);
        p.mat.uniforms.uReveal.value = p.reveal;
      }
    }

    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  }

  const handleContextLost = (e) => {
    e.preventDefault();
    onLost();
  };
  canvas.addEventListener("webglcontextlost", handleContextLost);

  await rest();
  photos.forEach((p) => (p.mesh.visible = true));
  try {
    await renderer.compileAsync(scene, camera);
  } catch {
    /* compila al primer render si compileAsync no esta disponible */
  }
  photos.forEach((p) => (p.mesh.visible = false));
  wake();

  return {
    burst(v = 1) {
      burst = Math.max(burst, v);
      wake();
    },
    destroy() {
      dead = true;
      cancelAnimationFrame(raf);
      raf = 0;
      io.disconnect();
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("scroll", wake);
      canvas.removeEventListener("webglcontextlost", handleContextLost);
      for (const p of photos) {
        scene.remove(p.mesh);
        p.mat.dispose();
        p.tex?.dispose();
      }
      if (fieldMesh) scene.remove(fieldMesh);
      fieldMat?.dispose();
      if (barsMesh) {
        scene.remove(barsMesh);
        barsMesh.dispose();
      }
      barsMat?.dispose();
      barsGeo?.dispose();
      geo.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
