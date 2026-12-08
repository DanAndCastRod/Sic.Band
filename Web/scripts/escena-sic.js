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
  MeshBasicMaterial,
  MeshStandardMaterial,
  OrthographicCamera,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  Points,
  PointsMaterial,
  Raycaster,
  RingGeometry,
  Scene,
  ShaderMaterial,
  Shape,
  Sphere,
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
  const { host, finePointer, onLost, onImpact, onModeChange } = opts;

  let dead = false;
  let raf = 0;
  let lastT = performance.now();
  let modeTarget = 0.0;
  let slashBoost = 0.0;
  let playingTarget = 0;
  let audioLevelTarget = 0;
  let smoothLevel = 0;
  let prevLevel = 0;
  let bandLow = 0;
  let bandMid = 0;
  let bandHigh = 0;
  let bandTransient = 0;
  let pointerTargetX = 0.68;
  let pointerTargetY = 0.48;
  let pointerLiveTarget = 0;
  let lastStampX = -1;
  let lastStampY = -1;

  // Estado de interaccion 3D, retroceso fisico e inspeccion
  let yaw = -0.35;
  let pitch = 0.12;
  let yawVel = 0;
  let pitchVel = 0;
  let dragging = false;
  let downX = 0;
  let downY = 0;
  let downMoved = 0;
  let downHitPoint = null;
  let lastDragX = 0;
  let lastDragY = 0;
  let hoverSculpture = false;
  let inspectMode = false;
  let inspectZoom = 6.2;
  let lightPreset = "basalto";
  let activeSlot = "silence";
  let activeModeName = "pintura";
  let gltfMixer = null;
  let transitionPhase = 0;
  let impactFlash = 0;
  let cameraShake = 0;
  let lastTransientSlash = 0;

  const recoilPos = new Vector3();
  const recoilVel = new Vector3();
  const anchorTargetPos = new Vector3(1.48, 0.1, 0);
  let anchorTargetScale = 1.0;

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

  let isSoftwareGpu = false;
  let softTimer = 0;
  try {
    const gl = renderer.getContext();
    const dbg = gl.getExtension("WEBGL_debug_renderer_info");
    const rName = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || "") : "";
    isSoftwareGpu = /swiftshader|llvmpipe|software/i.test(rName);
  } catch {
    isSoftwareGpu = false;
  }
  if (isSoftwareGpu) {
    renderer.setPixelRatio(0.68);
  }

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

  const hemiLight = new HemisphereLight(0xf3f1eb, 0x0a0908, 0.72);
  scene3D.add(hemiLight);
  const keyLight = new DirectionalLight(0xf3f1eb, 2.35);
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

  // Senales diegeticas sutiles: anillo orbital fino que responde a hover, impacto e inspeccion
  const haloGeo = new RingGeometry(1.52, 1.565, 64);
  const haloMat = new MeshBasicMaterial({
    color: 0xbb0603,
    transparent: true,
    opacity: 0.14,
    side: DoubleSide,
    depthWrite: false,
  });
  const haloRing = new Mesh(haloGeo, haloMat);
  haloRing.position.z = -0.35;
  sculptureAnchor.add(haloRing);
  disposables3D.push(haloGeo, haloMat);

  const outerRingGeo = new RingGeometry(1.66, 1.678, 48);
  const outerRingMat = new MeshBasicMaterial({
    color: 0xf3f1eb,
    transparent: true,
    opacity: 0.08,
    side: DoubleSide,
    depthWrite: false,
  });
  const outerRing = new Mesh(outerRingGeo, outerRingMat);
  outerRing.position.z = -0.4;
  sculptureAnchor.add(outerRing);
  disposables3D.push(outerRingGeo, outerRingMat);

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

  // Pool de estallido de particulas 3D de pigmento bermellon y tiza en el punto de impacto
  const BURST_COUNT = 48;
  const burstPos = new Float32Array(BURST_COUNT * 3);
  const burstCol = new Float32Array(BURST_COUNT * 3);
  const burstVel = new Float32Array(BURST_COUNT * 3);
  for (let i = 0; i < BURST_COUNT; i++) {
    const c = i % 3 === 0 ? colorChalk : colorRed;
    burstCol[i * 3] = c.r;
    burstCol[i * 3 + 1] = c.g;
    burstCol[i * 3 + 2] = c.b;
  }
  const burstGeo = new BufferGeometry();
  burstGeo.setAttribute("position", new BufferAttribute(burstPos, 3));
  burstGeo.setAttribute("color", new BufferAttribute(burstCol, 3));
  const burstMat = new PointsMaterial({
    size: 0.075,
    vertexColors: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const burstPoints = new Points(burstGeo, burstMat);
  burstPoints.visible = false;
  sculptureAnchor.add(burstPoints);
  disposables3D.push(burstGeo, burstMat);

  let burstLife = 0;

  const spawnPigmentBurst = (localOrigin, power = 1.0) => {
    const ox = localOrigin ? localOrigin.x : 0;
    const oy = localOrigin ? localOrigin.y : 0;
    const oz = localOrigin ? localOrigin.z : 0.35;
    for (let i = 0; i < BURST_COUNT; i++) {
      burstPos[i * 3] = ox + (Math.random() - 0.5) * 0.2;
      burstPos[i * 3 + 1] = oy + (Math.random() - 0.5) * 0.2;
      burstPos[i * 3 + 2] = oz + (Math.random() - 0.5) * 0.2;
      const theta = Math.random() * Math.PI * 2;
      const phi = (Math.random() - 0.5) * Math.PI;
      const spd = (1.6 + Math.random() * 2.9) * power;
      burstVel[i * 3] = Math.cos(theta) * Math.cos(phi) * spd;
      burstVel[i * 3 + 1] = Math.sin(phi) * spd + 0.5;
      burstVel[i * 3 + 2] = Math.sin(theta) * Math.cos(phi) * spd + 0.4;
    }
    burstGeo.attributes.position.needsUpdate = true;
    burstLife = 1.0;
    burstPoints.visible = true;
    burstMat.opacity = 0.95;
  };

  // Presets de iluminacion dramatica para la escultura 3D
  const LIGHT_PRESETS = {
    basalto: {
      keyColor: 0xf3f1eb,
      keyInt: 2.35,
      rimColor: 0xbb0603,
      rimBase: 20,
      fillColor: 0xd6d3cd,
      fillInt: 11,
      haloColor: 0xbb0603,
    },
    bermellon: {
      keyColor: 0xffd5ca,
      keyInt: 2.05,
      rimColor: 0xe3120c,
      rimBase: 34,
      fillColor: 0xf59e0b,
      fillInt: 14,
      haloColor: 0xe3120c,
    },
    tarima: {
      keyColor: 0xfff5e4,
      keyInt: 2.65,
      rimColor: 0xbb0603,
      rimBase: 24,
      fillColor: 0x60a5fa,
      fillInt: 16,
      haloColor: 0xf3f1eb,
    },
  };

  let rimBaseIntensity = LIGHT_PRESETS.basalto.rimBase;

  const applyLightPreset = (presetKey) => {
    const key = LIGHT_PRESETS[presetKey] ? presetKey : "basalto";
    lightPreset = key;
    const cfg = LIGHT_PRESETS[key];
    keyLight.color.setHex(cfg.keyColor);
    keyLight.intensity = cfg.keyInt;
    rimCrimson.color.setHex(cfg.rimColor);
    rimBaseIntensity = cfg.rimBase;
    fillChalk.color.setHex(cfg.fillColor);
    fillChalk.intensity = cfg.fillInt;
    haloMat.color.setHex(cfg.haloColor);
    wake();
  };

  // Carga condicional de modelos Meshy desde assets/gesture/manifest.json
  const glbCache = new Map();
  let manifestData = null;

  async function tryLoadManifestModels(slotKey = "signal") {
    activeSlot = slotKey;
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
  tryLoadManifestModels("silence");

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

  const stampDiagonalSlash = (boostSpin = true) => {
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
    if (boostSpin) yawVel += 1.45;
    wake();
  };

  // Raycaster real contra la escultura 3D + esfera de respaldo para respuesta tactil exacta
  const raycaster = new Raycaster();
  const ndc = new Vector2();
  const hitSphere = new Sphere(new Vector3(), 1.55);
  const sphereHitVec = new Vector3();

  const raycastSculpture = (clientX, clientY) => {
    const rect = host.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    if (clientY < rect.top || clientY > rect.bottom || clientX < rect.left || clientX > rect.right) {
      return null;
    }
    ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ndc, cam3D);
    const hits = raycaster.intersectObject(totemGroup, true);
    if (hits.length > 0) {
      return hits[0].point.clone();
    }
    hitSphere.center.copy(sculptureAnchor.position);
    hitSphere.radius = 1.48 * sculptureAnchor.scale.x;
    if (raycaster.ray.intersectSphere(hitSphere, sphereHitVec)) {
      return sphereHitVec.clone();
    }
    return null;
  };

  const triggerSculptureImpact = (worldHitPoint = null) => {
    const localHit = worldHitPoint
      ? sculptureAnchor.worldToLocal(worldHitPoint.clone())
      : new Vector3((Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.35, 0.55);

    // Impulso elastico en direccion contraria al toque
    const pushDir = localHit.clone().normalize().multiplyScalar(-1);
    recoilVel.x += pushDir.x * 2.6;
    recoilVel.y += pushDir.y * 2.1;
    recoilVel.z -= 3.2;
    yawVel += (localHit.x >= 0 ? -1 : 1) * (2.6 + Math.random() * 1.1);
    pitchVel += (localHit.y >= 0 ? 1 : -1) * 1.4;

    cameraShake = 0.085;
    impactFlash = 1.0;
    spawnPigmentBurst(localHit, 1.18);
    stampDiagonalSlash(false);
    onImpact?.({ slot: activeSlot, mode: activeModeName, inspectMode, lightPreset });
    wake();
  };

  let inView = true;

  function wake() {
    if (!dead && !raf && inView && !document.hidden) {
      lastT = performance.now();
      raf = requestAnimationFrame(render);
    }
  }

  function updateAnchorTargets() {
    const rect = host.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width || window.innerWidth));
    const h = Math.max(1, Math.round(rect.height || window.innerHeight));
    const asp = w / h;
    if (inspectMode) {
      anchorTargetPos.set(0, 0.06, 0.35);
      anchorTargetScale = asp > 1.08 ? 1.2 : 0.96;
    } else if (asp > 1.08) {
      anchorTargetPos.set(1.48, 0.1, 0);
      anchorTargetScale = 1.0;
    } else {
      anchorTargetPos.set(0.32, 0.62, -0.5);
      anchorTargetScale = 0.76;
    }
  }

  function resize() {
    const rect = host.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width || window.innerWidth));
    const h = Math.max(1, Math.round(rect.height || window.innerHeight));
    renderer.setSize(w, h, false);
    uniforms.uRes.value.set(w, h);
    cam3D.aspect = w / h;
    cam3D.updateProjectionMatrix();
    updateAnchorTargets();
    sculptureAnchor.position.copy(anchorTargetPos);
    sculptureAnchor.scale.setScalar(anchorTargetScale);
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

    const beatOsc = playingTarget > 0.5 ? 0.1 * Math.sin(now * 0.015) : 0;
    const rawTarget = Math.max(0, Math.min(1, audioLevelTarget + beatOsc));
    smoothLevel += (rawTarget - smoothLevel) * Math.min(1, dt * 13);
    const rise = Math.max(0, smoothLevel - prevLevel);
    prevLevel = smoothLevel;

    const effectiveLow = playingTarget > 0.2 ? Math.max(bandLow, smoothLevel * 0.85) : 0;
    const effectiveMid = playingTarget > 0.2 ? Math.max(bandMid, smoothLevel * 0.78) : 0;
    const effectiveHigh = playingTarget > 0.2 ? Math.max(bandHigh, smoothLevel * 0.65) : 0;
    const effectiveTrans = Math.max(bandTransient, Math.min(1, rise * 8.5));

    if (playingTarget > 0.5 && effectiveTrans > 0.78 && now - lastTransientSlash > 650) {
      lastTransientSlash = now;
      slashBoost = Math.max(slashBoost, 0.52);
    }

    uniforms.uLevel.value = smoothLevel;
    uniforms.uTransient.value = Math.max(uniforms.uTransient.value * Math.exp(-dt * 7), effectiveTrans);
    slashBoost = Math.max(0, slashBoost - dt * 1.45);
    uniforms.uSlash.value = slashBoost;

    uniforms.uPointer.value.x += (pointerTargetX - uniforms.uPointer.value.x) * Math.min(1, dt * 10);
    uniforms.uPointer.value.y += (pointerTargetY - uniforms.uPointer.value.y) * Math.min(1, dt * 10);
    uniforms.uPointerLive.value += (pointerLiveTarget - uniforms.uPointerLive.value) * Math.min(1, dt * 6);

    // Transicion suave de posicion/escala del ancla (normal <-> inspeccion 3D)
    sculptureAnchor.position.lerp(anchorTargetPos, Math.min(1, dt * 7));
    const curScale = sculptureAnchor.scale.x;
    sculptureAnchor.scale.setScalar(curScale + (anchorTargetScale - curScale) * Math.min(1, dt * 7));

    // Camara 3D con zoom en modo inspeccion y sacudida sutil de impacto
    const targetCamZ = inspectMode ? inspectZoom : 6.2;
    cam3D.position.z += (targetCamZ - cam3D.position.z) * Math.min(1, dt * 8);
    cameraShake = Math.max(0, cameraShake - dt * 0.42);
    cam3D.position.x = cameraShake > 0.001 ? (Math.random() - 0.5) * cameraShake : 0;
    cam3D.position.y = 0.1 + (cameraShake > 0.001 ? (Math.random() - 0.5) * cameraShake : 0);

    // Fisica de retroceso con resorte amortiguado tras impacto
    const springK = 36;
    const damp = Math.exp(-dt * 8.2);
    recoilVel.x = (recoilVel.x - recoilPos.x * springK * dt) * damp;
    recoilVel.y = (recoilVel.y - recoilPos.y * springK * dt) * damp;
    recoilVel.z = (recoilVel.z - recoilPos.z * springK * dt) * damp;
    recoilPos.addScaledVector(recoilVel, dt);

    // Transicion explosiva entre esculturas/modos (320ms)
    if (transitionPhase > 0) {
      transitionPhase = Math.max(0, transitionPhase - dt * 3.1);
    }
    const transitionScale = 1 - Math.sin(transitionPhase * Math.PI) * 0.24;
    impactFlash = Math.max(0, impactFlash - dt * 2.6);

    // Dinamica 3D de la escultura y luces
    if (!dragging) {
      const idleSpin = inspectMode ? 0.12 : 0.22;
      yaw += (idleSpin + yawVel + effectiveMid * 0.58) * dt;
      yawVel *= Math.exp(-dt * 4.2);
      pitch += pitchVel * dt;
      pitchVel *= Math.exp(-dt * 5.2);
      const targetPitch = inspectMode ? pitch : 0.12 + (uniforms.uPointer.value.y - 0.5) * 0.35;
      pitch += (targetPitch - pitch) * Math.min(1, dt * 4);
    }
    pitch = MathUtils.clamp(pitch, -0.82, 0.82);

    totemGroup.rotation.y += (yaw - totemGroup.rotation.y) * Math.min(1, dt * 9);
    totemGroup.rotation.x += (pitch - totemGroup.rotation.x) * Math.min(1, dt * 9);
    totemGroup.position.set(
      recoilPos.x,
      Math.sin(uniforms.uTime.value * 1.15) * 0.08 + recoilPos.y,
      recoilPos.z
    );

    const audioPulse = (1 + effectiveLow * 0.15 + slashBoost * 0.07 + impactFlash * 0.06) * transitionScale;
    totemGroup.scale.setScalar(audioPulse);
    rimCrimson.intensity =
      rimBaseIntensity + effectiveLow * 30 + effectiveTrans * 18 + slashBoost * 20 + impactFlash * 26;

    // Anillo orbital diegetico sutil que brilla en hover, impacto o inspeccion
    const targetHaloOp = inspectMode
      ? 0.5
      : hoverSculpture
        ? 0.56
        : 0.13 + effectiveLow * 0.18 + impactFlash * 0.42;
    haloMat.opacity += (targetHaloOp - haloMat.opacity) * Math.min(1, dt * 10);
    outerRingMat.opacity +=
      ((inspectMode || hoverSculpture ? 0.28 : 0.08 + effectiveHigh * 0.14) - outerRingMat.opacity) *
      Math.min(1, dt * 10);
    haloRing.rotation.z += dt * (0.28 + effectiveMid * 0.65 + impactFlash * 1.8);
    haloRing.rotation.x = 0.22 + Math.sin(uniforms.uTime.value * 0.7) * 0.08;
    outerRing.rotation.z -= dt * (0.18 + effectiveHigh * 0.5);
    const haloScale = 1 + effectiveLow * 0.08 + impactFlash * 0.14;
    haloRing.scale.setScalar(haloScale);

    if (procedural.root.visible) {
      const expand = effectiveMid * 0.26 + slashBoost * 0.3 + impactFlash * 0.36;
      for (const s of procedural.shards) {
        const bp = s.userData.basePos;
        const dir = s.userData.dir;
        s.position.set(
          bp.x + dir.x * expand,
          bp.y + dir.y * expand,
          bp.z + dir.z * expand
        );
      }
      procedural.crimsonMat.emissiveIntensity = 0.45 + effectiveLow * 0.95 + impactFlash * 0.85;
    }

    // Actualizacion de estallido de particulas 3D de pigmento
    if (burstLife > 0) {
      burstLife = Math.max(0, burstLife - dt * 1.45);
      const drag = Math.exp(-dt * 3.1);
      for (let i = 0; i < BURST_COUNT; i++) {
        burstVel[i * 3] *= drag;
        burstVel[i * 3 + 1] = burstVel[i * 3 + 1] * drag - dt * 1.8;
        burstVel[i * 3 + 2] *= drag;
        burstPos[i * 3] += burstVel[i * 3] * dt;
        burstPos[i * 3 + 1] += burstVel[i * 3 + 1] * dt;
        burstPos[i * 3 + 2] += burstVel[i * 3 + 2] * dt;
      }
      burstGeo.attributes.position.needsUpdate = true;
      burstMat.opacity = Math.min(0.95, burstLife * 1.15);
      if (burstLife <= 0.01) burstPoints.visible = false;
    }

    dustPoints.rotation.y += dt * (0.14 + effectiveHigh * 0.55 + effectiveLow * 0.2);
    dustPoints.rotation.z = Math.sin(uniforms.uTime.value * 0.35) * 0.08;
    dustMat.opacity = 0.54 + effectiveHigh * 0.34;
    if (gltfMixer) gltfMixer.update(dt);

    renderer.clear();
    renderer.render(sceneBg, camBg);
    renderer.clearDepth();
    renderer.render(scene3D, cam3D);

    if (
      inView &&
      (uniforms.uLoaded.value > 0.5 ||
        playingTarget > 0.05 ||
        slashBoost > 0.02 ||
        burstLife > 0.01 ||
        impactFlash > 0.01 ||
        transitionPhase > 0.01 ||
        inspectMode)
    ) {
      if (isSoftwareGpu) {
        const activeMotion =
          dragging ||
          playingTarget > 0.05 ||
          slashBoost > 0.02 ||
          burstLife > 0.01 ||
          impactFlash > 0.01 ||
          transitionPhase > 0.01;
        const waitMs = activeMotion ? 80 : 190;
        if (!softTimer) {
          softTimer = window.setTimeout(() => {
            softTimer = 0;
            if (!dead && inView && !document.hidden && !raf) {
              raf = requestAnimationFrame(render);
            }
          }, waitMs);
        }
      } else {
        raf = requestAnimationFrame(render);
      }
    }
  }

  const onPointerMove = (e) => {
    const rect = host.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    if (dragging) {
      const dx = e.clientX - lastDragX;
      const dy = e.clientY - lastDragY;
      downMoved += Math.hypot(dx, dy);
      yaw += dx * (inspectMode ? 0.011 : 0.0085);
      pitch = MathUtils.clamp(pitch + dy * (inspectMode ? 0.008 : 0.005), -0.78, 0.78);
      lastDragX = e.clientX;
      lastDragY = e.clientY;
    }
    if (e.clientY < rect.top || e.clientY > rect.bottom) {
      hoverSculpture = false;
      return;
    }
    const overInteractiveUi = Boolean(e.target?.closest?.("button, a, input, aside"));
    hoverSculpture = !overInteractiveUi && Boolean(raycastSculpture(e.clientX, e.clientY));
    host.style.cursor = dragging ? "grabbing" : hoverSculpture ? "pointer" : "";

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
    if (e.target.closest?.("button, a, input, aside")) return;
    dragging = true;
    downX = e.clientX;
    downY = e.clientY;
    downMoved = 0;
    lastDragX = e.clientX;
    lastDragY = e.clientY;
    downHitPoint = raycastSculpture(e.clientX, e.clientY);

    const ux = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const uy = Math.max(0, Math.min(1, 1 - (e.clientY - rect.top) / rect.height));
    stampBrush(ux, uy, 0.95);
    slashBoost = Math.max(slashBoost, 0.45);
    wake();
  };

  const onPointerUp = (e) => {
    if (dragging) {
      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (downMoved < 14 && dist < 14 && downHitPoint) {
        triggerSculptureImpact(downHitPoint);
      }
    }
    dragging = false;
    downHitPoint = null;
    host.style.cursor = hoverSculpture ? "pointer" : "";
  };

  const onPointerLeave = () => {
    dragging = false;
    downHitPoint = null;
    hoverSculpture = false;
    pointerLiveTarget = 0;
    lastStampX = -1;
    lastStampY = -1;
    host.style.cursor = "";
  };

  const onWheel = (e) => {
    if (!inspectMode || dead || !inView) return;
    const rect = host.getBoundingClientRect();
    if (e.clientY < rect.top || e.clientY > rect.bottom) return;
    e.preventDefault();
    inspectZoom = MathUtils.clamp(inspectZoom + Math.sign(e.deltaY) * 0.42, 3.7, 7.6);
    wake();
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
  window.addEventListener("wheel", onWheel, { passive: false });
  window.addEventListener("sic:gyro-change", onGyroToggle);
  document.addEventListener("visibilitychange", onVisibility);
  glCanvas.addEventListener("webglcontextlost", onContextLost);

  resize();

  return {
    setAudio(playing, level = 0) {
      playingTarget = playing ? 1 : 0;
      audioLevelTarget = playing ? Math.max(0.15, Math.min(1, level)) : 0;
      if (!playing) {
        bandLow = 0;
        bandMid = 0;
        bandHigh = 0;
        bandTransient = 0;
      }
      if (playing) wake();
    },
    setAudioBands(bands) {
      const playing = Boolean(bands?.playing);
      playingTarget = playing ? 1 : 0;
      bandLow = playing ? MathUtils.clamp(bands.low || 0, 0, 1) : 0;
      bandMid = playing ? MathUtils.clamp(bands.mid || 0, 0, 1) : 0;
      bandHigh = playing ? MathUtils.clamp(bands.high || 0, 0, 1) : 0;
      bandTransient = playing ? MathUtils.clamp(bands.transient || 0, 0, 1) : 0;
      audioLevelTarget = playing ? MathUtils.clamp(bands.level || bandLow, 0.14, 1) : 0;
      if (playing) wake();
    },
    setMode(mode) {
      activeModeName = mode || "pintura";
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
      transitionPhase = 1.0;
      impactFlash = 0.85;
      spawnPigmentBurst(new Vector3(0, 0, 0.25), 0.95);
      stampDiagonalSlash(true);
      onModeChange?.(activeModeName);
      wake();
    },
    setInspect(on) {
      inspectMode = Boolean(on);
      if (inspectMode) inspectZoom = 5.1;
      updateAnchorTargets();
      wake();
      return inspectMode;
    },
    isInspecting() {
      return inspectMode;
    },
    setLightPreset(preset) {
      applyLightPreset(preset);
    },
    triggerSlash() {
      stampDiagonalSlash(true);
      spawnPigmentBurst(new Vector3(0, 0, 0.4), 0.9);
      impactFlash = 0.72;
    },
    triggerImpact() {
      triggerSculptureImpact(null);
    },
    focusSculpture(angleIdx = 0) {
      yaw += 0.65 + (angleIdx % 3) * 0.25;
      slashBoost = 0.55;
      wake();
    },
    destroy() {
      dead = true;
      if (softTimer) window.clearTimeout(softTimer);
      if (raf) cancelAnimationFrame(raf);
      io?.disconnect();
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("mouseleave", onPointerLeave);
      window.removeEventListener("wheel", onWheel);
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
