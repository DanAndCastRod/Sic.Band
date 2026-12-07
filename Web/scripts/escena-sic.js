// Escena hibrida 3D + pintura impasto para [SIC] (Sentence In Conflict).
// Combina un lienzo WebGL interactivo (brocha seca y rastrillo sobre foto en vivo)
// con escultura 3D manipulable y carga automatica de modelos GLB desde assets/gesture/manifest.json.

import {
  AnimationMixer,
  Box3,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  ClampToEdgeWrapping,
  DirectionalLight,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  HemisphereLight,
  IcosahedronGeometry,
  LinearFilter,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  OrthographicCamera,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  Points,
  PointsMaterial,
  Scene,
  ShaderMaterial,
  Shape,
  SRGBColorSpace,
  TextureLoader,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "./vendor/three.module.min.js";
import { GLTFLoader } from "./vendor/GLTFLoader.js";

const BG_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const BG_FRAG = /* glsl */ `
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

  float band = floor(vUv.y * 44.0);
  float jitter = (hash(vec2(band, floor(uTime * 15.0))) - 0.5) * step(0.76, hash(vec2(band * 1.9, floor(uTime * 9.0))));
  float tearOffset = jitter * (uTransient * 0.042 + uSlash * 0.058 + uPlaying * uLevel * 0.015);

  float focalShiftM = screenAsp > 1.2 ? -0.06 : 0.0;
  float focalShiftL = screenAsp > 1.2 ? -0.04 : 0.0;

  vec2 uvM = coverUv(vUv, screenAsp, mAsp, focalShiftM + tearOffset, 0.0);
  vec2 uvL = coverUv(vUv, screenAsp, lAsp, focalShiftL - tearOffset * 0.7, 0.0);

  vec3 texM = texture2D(uTexMatter, uvM).rgb;
  vec3 texL = texture2D(uTexLive, uvL).rgb;

  float trail = texture2D(uTrail, vUv).r;
  float grain = fbm(vec2(vUv.x * 16.0, vUv.y * 16.0 + uTime * 0.04));
  float diag = abs((vUv.y - 0.5) * 0.9 - (vUv.x - 0.58) * 1.15 + (grain - 0.5) * 0.22);
  float audioCut = (1.0 - smoothstep(0.06, 0.22 + uLevel * 0.24 + uSlash * 0.35, diag)) * (uPlaying * (0.25 + uLevel * 0.75) + uSlash);

  float brush = clamp(trail * 1.15 + (grain - 0.48) * 0.55 * step(0.06, trail), 0.0, 1.0);
  float revealLive = clamp(uModeMix + brush * (1.0 - uModeMix * 1.45) + audioCut * 0.55 * (1.0 - uModeMix * 1.25), 0.0, 1.0);
  float hardMask = smoothstep(0.32, 0.68, revealLive + (grain - 0.5) * 0.25);

  vec3 base = mix(texM, texL, hardMask);

  vec2 px = vec2(1.6 / max(1.0, uRes.x), 1.6 / max(1.0, uRes.y));
  float hC = luma(base);
  float hX = mix(luma(texture2D(uTexMatter, uvM + vec2(px.x, 0.0)).rgb), luma(texture2D(uTexLive, uvL + vec2(px.x, 0.0)).rgb), hardMask);
  float hY = mix(luma(texture2D(uTexMatter, uvM + vec2(0.0, px.y)).rgb), luma(texture2D(uTexLive, uvL + vec2(0.0, px.y)).rgb), hardMask);
  vec3 normal = normalize(vec3((hC - hX) * 5.2, (hC - hY) * 5.2, 1.0));

  vec2 ptr = mix(vec2(0.68, 0.46), uPointer, uPointerLive);
  vec3 lightDir = normalize(vec3(ptr.x - vUv.x, ptr.y - vUv.y, 0.55));
  float spec = pow(max(dot(normal, lightDir), 0.0), 10.0) * (0.14 + uPlaying * 0.16);
  float diff = clamp(dot(normal, lightDir) * 0.35 + 0.76, 0.62, 1.15);

  float edgeBand = 4.0 * hardMask * (1.0 - hardMask);
  float edgePigment = edgeBand * step(0.42, grain + trail * 0.4 + audioCut * 0.35);
  vec3 signalRed = vec3(0.733, 0.024, 0.012);

  vec3 lit = base * diff + vec3(0.96, 0.88, 0.85) * spec;
  lit = mix(lit, signalRed, clamp(edgePigment * (0.65 + uTransient * 0.35 + uSlash * 0.4), 0.0, 0.92));

  float leftWash = smoothstep(0.64, 0.05, vUv.x) * (0.42 + 0.24 * uModeMix);
  lit = mix(lit, vec3(0.039, 0.035, 0.031), leftWash);

  float fineGrain = (hash(gl_FragCoord.xy + fract(uTime * 11.0) * 97.0) - 0.5) * 0.032;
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
    ctx.strokeStyle = "rgba(255,255,255,0.68)";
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

function buildSculpturalMonolith(disposables) {
  const track = (item) => {
    disposables.push(item);
    return item;
  };

  const root = new Group();
  const shards = [];

  // Nucleo mineral obsidiana esculpido con ruido organico
  const coreGeo = track(new IcosahedronGeometry(0.92, 4));
  const pos = coreGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const disp =
      1 +
      0.16 * Math.sin(x * 4.2 + y * 3.1) +
      0.11 * Math.cos(y * 6.4 - z * 4.7) +
      0.07 * Math.sin(z * 8.1 + x * 5.2);
    pos.setXYZ(i, x * disp * 0.88, y * disp * 1.24, z * disp * 0.84);
  }
  coreGeo.computeVertexNormals();

  const obsidianMat = track(
    new MeshStandardMaterial({
      color: 0x161412,
      roughness: 0.44,
      metalness: 0.3,
      flatShading: false,
    })
  );
  const coreMesh = new Mesh(coreGeo, obsidianMat);
  coreMesh.userData.basePos = new Vector3(0, 0, 0);
  coreMesh.userData.dir = new Vector3(0, 0, 0);
  root.add(coreMesh);

  // Hoja diagonal bermellon de empaste intersectando el monolito
  const bladeShape = new Shape();
  bladeShape.moveTo(-0.22, -1.65);
  bladeShape.lineTo(0.28, -1.48);
  bladeShape.lineTo(0.36, 0.2);
  bladeShape.lineTo(0.18, 1.72);
  bladeShape.lineTo(-0.34, 1.46);
  bladeShape.lineTo(-0.28, -0.15);
  bladeShape.closePath();

  const bladeGeo = track(
    new ExtrudeGeometry(bladeShape, {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.03,
      bevelSegments: 4,
    })
  );
  bladeGeo.center();

  const crimsonMat = track(
    new MeshStandardMaterial({
      color: 0xbb0603,
      emissive: 0x4e0302,
      emissiveIntensity: 0.55,
      roughness: 0.34,
      metalness: 0.18,
      flatShading: false,
    })
  );
  const blade = new Mesh(bladeGeo, crimsonMat);
  blade.rotation.set(0.18, 0.26, -0.58);
  blade.position.set(0.06, 0.04, 0.22);
  blade.userData.basePos = blade.position.clone();
  blade.userData.dir = new Vector3(0.25, 0.15, 0.45).normalize();
  root.add(blade);
  shards.push(blade);

  // Esquirlas tiza y bermellon en orbita tensionada
  const chalkMat = track(
    new MeshStandardMaterial({
      color: 0xf3f1eb,
      roughness: 0.55,
      metalness: 0.08,
      flatShading: true,
    })
  );
  const shardGeo = track(new IcosahedronGeometry(0.26, 0));
  const shardSpecs = [
    { pos: [-1.05, 0.65, 0.35], rot: [0.6, 0.9, 0.2], scale: [1.1, 0.35, 0.85], mat: chalkMat },
    { pos: [1.08, -0.55, 0.25], rot: [1.1, 0.4, -0.5], scale: [1.25, 0.32, 0.72], mat: crimsonMat },
    { pos: [-0.72, -0.95, 0.48], rot: [0.3, 1.2, 0.8], scale: [0.95, 0.4, 0.68], mat: obsidianMat },
    { pos: [0.85, 0.88, -0.25], rot: [-0.4, 0.7, 1.1], scale: [1.0, 0.3, 0.8], mat: chalkMat },
    { pos: [0.15, 1.48, 0.18], rot: [0.5, -0.6, 0.4], scale: [0.75, 0.45, 0.55], mat: crimsonMat },
  ];

  for (const spec of shardSpecs) {
    const m = new Mesh(shardGeo, spec.mat);
    m.position.set(...spec.pos);
    m.rotation.set(...spec.rot);
    m.scale.set(...spec.scale);
    m.userData.basePos = m.position.clone();
    m.userData.dir = m.position.clone().normalize();
    root.add(m);
    shards.push(m);
  }

  return { root, shards, crimsonMat };
}

function normalizeAndCenterModel(obj, targetSize = 2.65, disposables = null) {
  obj.traverse((child) => {
    if (child.isMesh) {
      if (disposables && child.geometry) disposables.push(child.geometry);
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (const m of mats) {
        if (!m) continue;
        if (disposables) disposables.push(m);
        if (typeof m.metalness === "number") m.metalness = Math.min(m.metalness, 0.24);
        if (typeof m.roughness === "number") m.roughness = MathUtils.clamp(m.roughness, 0.28, 0.78);
        m.needsUpdate = true;
      }
    }
  });
  const box = new Box3().setFromObject(obj);
  const size = new Vector3();
  const center = new Vector3();
  box.getSize(size);
  box.getCenter(center);
  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  const scale = targetSize / maxDim;
  obj.scale.multiplyScalar(scale);
  obj.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
}

export async function createEscenaSic(opts) {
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
  let pointerTargetX = 0.68;
  let pointerTargetY = 0.48;
  let pointerLiveTarget = 0;
  let lastStampX = -1;
  let lastStampY = -1;

  // Rotacion interactiva 3D del monolito
  let yaw = -0.35;
  let pitch = 0.12;
  let yawVel = 0;
  let dragging = false;
  let lastDragX = 0;
  let lastDragY = 0;
  let gltfMixer = null;

  const renderer = new WebGLRenderer({
    alpha: false,
    antialias: finePointer,
    powerPreference: "high-performance",
  });
  renderer.autoClear = false;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, finePointer ? 1.5 : 1.25));
  renderer.setClearColor(0x0a0908, 1);
  renderer.outputColorSpace = SRGBColorSpace;

  const glCanvas = renderer.domElement;
  host.appendChild(glCanvas);

  // ---------- Pass 1: Fondo pictorico reactivo ----------
  const trailCanvas = makeBrushCanvas();
  const trailCtx = trailCanvas.getContext("2d");
  const trailTex = new CanvasTexture(trailCanvas);
  trailTex.minFilter = LinearFilter;
  trailTex.magFilter = LinearFilter;
  trailTex.wrapS = ClampToEdgeWrapping;
  trailTex.wrapT = ClampToEdgeWrapping;

  const sceneBg = new Scene();
  const camBg = new OrthographicCamera(-1, 1, 1, -1, -10, 10);
  const bgGeo = new PlaneGeometry(2, 2);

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
    uPointer: { value: new Vector2(0.68, 0.48) },
    uPointerLive: { value: 0 },
  };

  const bgMat = new ShaderMaterial({
    vertexShader: BG_VERT,
    fragmentShader: BG_FRAG,
    uniforms,
    depthTest: false,
    depthWrite: false,
  });
  sceneBg.add(new Mesh(bgGeo, bgMat));

  // ---------- Pass 2: Escultura 3D interactiva ----------
  const scene3D = new Scene();
  const cam3D = new PerspectiveCamera(38, 1, 0.1, 40);
  cam3D.position.set(0, 0.1, 6.2);

  scene3D.add(new HemisphereLight(0xf3f1eb, 0x0a0908, 0.72));
  const keyLight = new DirectionalLight(0xf3f1eb, 2.3);
  keyLight.position.set(3.2, 4.5, 4.8);
  scene3D.add(keyLight);

  const rimCrimson = new PointLight(0xbb0603, 20, 14, 1.8);
  rimCrimson.position.set(-2.2, 1.6, 2.8);
  scene3D.add(rimCrimson);

  const fillChalk = new PointLight(0xf3f1eb, 11, 14, 1.8);
  fillChalk.position.set(2.8, -1.5, 2.4);
  scene3D.add(fillChalk);

  const sculptureAnchor = new Group();
  const totemGroup = new Group();
  sculptureAnchor.add(totemGroup);
  scene3D.add(sculptureAnchor);

  const disposables3D = [];
  const procedural = buildSculpturalMonolith(disposables3D);
  totemGroup.add(procedural.root);

  // Polvo de ceniza y pigmento bermellon orbital
  const dustCount = finePointer ? 180 : 90;
  const dustPos = new Float32Array(dustCount * 3);
  const dustCol = new Float32Array(dustCount * 3);
  const colorRed = { r: 0.733, g: 0.024, b: 0.012 };
  const colorChalk = { r: 0.953, g: 0.945, b: 0.922 };
  for (let i = 0; i < dustCount; i++) {
    const a = Math.random() * Math.PI * 2;
    const rad = 1.55 + Math.random() * 1.9;
    dustPos[i * 3] = Math.cos(a) * rad;
    dustPos[i * 3 + 1] = (Math.random() - 0.5) * 3.0;
    dustPos[i * 3 + 2] = Math.sin(a) * rad * 0.7;
    const c = Math.random() < 0.34 ? colorRed : colorChalk;
    dustCol[i * 3] = c.r;
    dustCol[i * 3 + 1] = c.g;
    dustCol[i * 3 + 2] = c.b;
  }
  const dustGeo = new BufferGeometry();
  dustGeo.setAttribute("position", new BufferAttribute(dustPos, 3));
  dustGeo.setAttribute("color", new BufferAttribute(dustCol, 3));
  const dustMat = new PointsMaterial({
    size: 0.036,
    vertexColors: true,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  });
  const dustPoints = new Points(dustGeo, dustMat);
  sculptureAnchor.add(dustPoints);

  // Carga condicional de modelos Meshy desde assets/gesture/manifest.json (cero 404 si son null)
  const glbCache = new Map();
  let manifestData = null;

  async function tryLoadManifestModels(slotKey = "signal") {
    try {
      if (!manifestData) {
        const res = await fetch("./assets/gesture/manifest.json", { cache: "no-store" });
        if (!res.ok) return;
        manifestData = await res.json();
      }
      if (dead) return;
      const url = manifestData?.[slotKey] || manifestData?.signal || manifestData?.silence || manifestData?.trace;
      if (!url || typeof url !== "string") return;

      if (glbCache.has(url)) {
        const prev = totemGroup.getObjectByName("sic-meshy-active");
        if (prev) totemGroup.remove(prev);
        procedural.root.visible = false;
        totemGroup.add(glbCache.get(url));
        return;
      }

      const gltfLoader = new GLTFLoader();
      gltfLoader.load(
        url,
        (gltf) => {
          if (dead) return;
          const wrap = new Group();
          wrap.name = "sic-meshy-active";
          normalizeAndCenterModel(gltf.scene, 2.75, disposables3D);
          wrap.add(gltf.scene);
          glbCache.set(url, wrap);

          const prev = totemGroup.getObjectByName("sic-meshy-active");
          if (prev) totemGroup.remove(prev);
          procedural.root.visible = false;
          totemGroup.add(wrap);

          if (gltf.animations && gltf.animations.length > 0) {
            gltfMixer = new AnimationMixer(gltf.scene);
            gltfMixer.clipAction(gltf.animations[0]).play();
          }
          wake();
        },
        undefined,
        () => {}
      );
    } catch {
      // Mantiene la escultura procedural en ausencia de GLB externos
    }
  }
  tryLoadManifestModels("signal");

  // ---------- Carga de texturas del lienzo ----------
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
    yawVel += 1.45;
    wake();
  };

  let inView = true;

  function wake() {
    if (!dead && !raf && inView && !document.hidden) {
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
    const asp = w / h;
    cam3D.aspect = asp;
    cam3D.updateProjectionMatrix();

    if (asp > 1.08) {
      sculptureAnchor.position.set(1.48, 0.1, 0);
      sculptureAnchor.scale.setScalar(1.0);
    } else {
      sculptureAnchor.position.set(0.32, 0.62, -0.5);
      sculptureAnchor.scale.setScalar(0.76);
    }
    wake();
  }

  function render(now) {
    raf = 0;
    if (dead || !inView) return;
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

    // Dinamica 3D de la escultura y luces
    if (!dragging) {
      yaw += (0.22 + yawVel + smoothLevel * 0.48) * dt;
      yawVel *= Math.exp(-dt * 4.5);
    }
    const targetPitch = 0.12 + (uniforms.uPointer.value.y - 0.5) * 0.35;
    pitch += (targetPitch - pitch) * Math.min(1, dt * 4);
    totemGroup.rotation.y += (yaw - totemGroup.rotation.y) * Math.min(1, dt * 8);
    totemGroup.rotation.x += (pitch - totemGroup.rotation.x) * Math.min(1, dt * 8);
    totemGroup.position.y = Math.sin(uniforms.uTime.value * 1.15) * 0.09;

    const audioPulse = 1 + smoothLevel * 0.12 + slashBoost * 0.08;
    totemGroup.scale.setScalar(audioPulse);
    rimCrimson.intensity = 18 + smoothLevel * 28 + slashBoost * 22;

    if (procedural.root.visible) {
      const expand = smoothLevel * 0.24 + slashBoost * 0.32;
      for (const s of procedural.shards) {
        const bp = s.userData.basePos;
        const dir = s.userData.dir;
        s.position.set(
          bp.x + dir.x * expand,
          bp.y + dir.y * expand,
          bp.z + dir.z * expand
        );
      }
      procedural.crimsonMat.emissiveIntensity = 0.45 + smoothLevel * 0.9 + slashBoost * 0.65;
    }

    dustPoints.rotation.y += dt * (0.14 + smoothLevel * 0.35);
    dustPoints.rotation.z = Math.sin(uniforms.uTime.value * 0.35) * 0.08;
    if (gltfMixer) gltfMixer.update(dt);

    renderer.clear();
    renderer.render(sceneBg, camBg);
    renderer.clearDepth();
    renderer.render(scene3D, cam3D);

    if (inView && (uniforms.uLoaded.value > 0.5 || playingTarget > 0.05 || slashBoost > 0.02)) {
      raf = requestAnimationFrame(render);
    }
  }

  const onPointerMove = (e) => {
    const rect = host.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    if (dragging) {
      const dx = e.clientX - lastDragX;
      const dy = e.clientY - lastDragY;
      yaw += dx * 0.0085;
      pitch = MathUtils.clamp(pitch + dy * 0.005, -0.55, 0.55);
      lastDragX = e.clientX;
      lastDragY = e.clientY;
    }
    if (e.clientY < rect.top || e.clientY > rect.bottom) return;
    const ux = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const uy = Math.max(0, Math.min(1, 1 - (e.clientY - rect.top) / rect.height));
    pointerTargetX = ux;
    pointerTargetY = uy;
    pointerLiveTarget = 1;
    stampBrush(ux, uy, dragging ? 0.92 : 0.7);
    wake();
  };

  const onPointerDown = (e) => {
    const rect = host.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    if (e.clientY < rect.top || e.clientY > rect.bottom) return;
    if (e.target.closest?.("button, a, input")) return;
    dragging = true;
    lastDragX = e.clientX;
    lastDragY = e.clientY;
    const ux = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const uy = Math.max(0, Math.min(1, 1 - (e.clientY - rect.top) / rect.height));
    stampBrush(ux, uy, 0.95);
    slashBoost = Math.max(slashBoost, 0.45);
    wake();
  };

  const onPointerUp = () => {
    dragging = false;
  };

  const onPointerLeave = () => {
    dragging = false;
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

  let io = null;
  if ("IntersectionObserver" in window) {
    io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          inView = entry.isIntersecting;
          if (!inView && raf) {
            cancelAnimationFrame(raf);
            raf = 0;
          } else if (inView) {
            wake();
          }
        }
      },
      { threshold: 0.01 }
    );
    io.observe(host);
  }

  let gyroHeroEnabled = false;
  let gyroHeroBaseBeta = null;
  let gyroHeroBaseGamma = null;

  const onHeroDeviceOrientation = (ev) => {
    if (!gyroHeroEnabled || dead || !inView || dragging) return;
    if (ev.beta === null || ev.gamma === null) return;
    const beta = Number(ev.beta);
    const gamma = Number(ev.gamma);
    if (!Number.isFinite(beta) || !Number.isFinite(gamma)) return;

    if (gyroHeroBaseBeta === null || gyroHeroBaseGamma === null) {
      gyroHeroBaseBeta = beta;
      gyroHeroBaseGamma = gamma;
    }

    const dGamma = MathUtils.clamp(gamma - gyroHeroBaseGamma, -34, 34);
    const dBeta = MathUtils.clamp(beta - gyroHeroBaseBeta, -28, 28);
    pointerTargetX = MathUtils.clamp(0.5 + dGamma / 68, 0.05, 0.95);
    pointerTargetY = MathUtils.clamp(0.5 - dBeta / 56, 0.05, 0.95);
    pointerLiveTarget = 0.85;
    yawVel = (dGamma / 34) * 0.55;
    wake();
  };

  const onGyroToggle = (ev) => {
    const active = Boolean(ev.detail?.enabled);
    gyroHeroEnabled = active;
    gyroHeroBaseBeta = null;
    gyroHeroBaseGamma = null;
    if (active) {
      window.addEventListener("deviceorientation", onHeroDeviceOrientation, { passive: true });
    } else {
      window.removeEventListener("deviceorientation", onHeroDeviceOrientation);
      pointerLiveTarget = 0;
    }
  };

  window.addEventListener("resize", resize, { passive: true });
  window.addEventListener("pointermove", onPointerMove, { passive: true });
  window.addEventListener("pointerdown", onPointerDown, { passive: true });
  window.addEventListener("pointerup", onPointerUp, { passive: true });
  window.addEventListener("mouseleave", onPointerLeave, { passive: true });
  window.addEventListener("sic:gyro-change", onGyroToggle);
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
      if (mode === "tarima") {
        modeTarget = 0.92;
        tryLoadManifestModels("signal");
      } else if (mode === "colision") {
        modeTarget = 0.46;
        tryLoadManifestModels("trace");
      } else {
        modeTarget = 0.0;
        tryLoadManifestModels("silence");
      }
      stampDiagonalSlash();
      wake();
    },
    triggerSlash() {
      stampDiagonalSlash();
    },
    focusSculpture(angleIdx = 0) {
      yaw += 0.65 + (angleIdx % 3) * 0.25;
      slashBoost = 0.55;
      wake();
    },
    destroy() {
      dead = true;
      if (raf) cancelAnimationFrame(raf);
      io?.disconnect();
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("mouseleave", onPointerLeave);
      window.removeEventListener("sic:gyro-change", onGyroToggle);
      window.removeEventListener("deviceorientation", onHeroDeviceOrientation);
      document.removeEventListener("visibilitychange", onVisibility);
      glCanvas.removeEventListener("webglcontextlost", onContextLost);
      bgGeo.dispose();
      bgMat.dispose();
      dustGeo.dispose();
      dustMat.dispose();
      disposables3D.forEach((d) => d.dispose());
      texMatter.dispose();
      texLive.dispose();
      trailTex.dispose();
      renderer.dispose();
      if (glCanvas.parentNode === host) host.removeChild(glCanvas);
    },
  };
}
