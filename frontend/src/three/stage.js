// Shared three.js plumbing: renderer, lights, shadow floor, painted blocks,
// and a render loop that stops when nothing on screen is changing.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export const PAINT = {
  butter: '#f6c63c',
  chalk: '#eef3ee',
  lilac: '#b9a5ee',
  sky: '#86bdf0',
  rose: '#f3a0bd',
  brick: '#d9452c',
  ink: '#0b2620',
};

/** Where the light stands, relative to what it is pointed at. */
export const SUN = new THREE.Vector3(-9, 12, 7);

const LABEL_FONT = '"Anybody Variable", system-ui, sans-serif';

export const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);
export const easeOut = (t) => 1 - Math.pow(1 - t, 3);
export const easeInOut = (t) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

export const prefersReducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export async function loadLabelFont() {
  try {
    await document.fonts.load(`800 64px ${LABEL_FONT}`, 'Claim 0123');
  } catch {
    // Labels fall back to the system font.
  }
}

function wrapLines(ctx, text, maxWidth) {
  const lines = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** Paint `text` into `canvas`, as large as fits, wrapped and centred. */
function paintLabel(canvas, text, maxSize) {
  const ctx = canvas.getContext('2d');
  const { width, height } = canvas;
  const pad = Math.min(width, height) * 0.12;
  const maxWidth = width - Math.max(pad * 2, width * 0.24);
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = PAINT.ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  let size = height * maxSize;
  let lines = [text];
  const minSize = height * 0.13;
  for (; size > minSize; size *= 0.93) {
    ctx.font = `800 ${size}px ${LABEL_FONT}`;
    lines = wrapLines(ctx, text, maxWidth);
    const widest = Math.max(...lines.map((l) => ctx.measureText(l).width));
    if (widest <= maxWidth && lines.length * size * 1.08 <= height - pad * 2) break;
  }
  const maxLines = Math.max(1, Math.floor((height - pad) / (size * 1.08)));
  if (lines.length > maxLines) {
    lines = lines.slice(0, maxLines);
    lines[maxLines - 1] = `${lines[maxLines - 1].slice(0, -1)}…`;
  }
  const top = height / 2 - ((lines.length - 1) * size * 1.08) / 2;
  lines.forEach((l, i) => ctx.fillText(l, width / 2, top + i * size * 1.08, maxWidth));
}

/** A painted block: rounded body plus lettering on its front and back faces. */
export class Block extends THREE.Group {
  constructor({ size, color, label = '', labelSize = 0.42 }) {
    super();
    const [w, h, d] = size;
    this.size = size;
    this.labelSize = labelSize;
    this.baseColor = new THREE.Color(color);
    this.targetColor = this.baseColor.clone();

    this.material = new THREE.MeshStandardMaterial({
      color: this.baseColor,
      roughness: 0.62,
      metalness: 0,
    });
    this.body = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, 0.09), this.material);
    this.body.castShadow = true;
    this.body.receiveShadow = true;
    this.body.userData.block = this;
    this.add(this.body);

    this.canvas = document.createElement('canvas');
    this.canvas.width = Math.round(w * 220);
    this.canvas.height = Math.round(h * 220);
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 8;
    const faceMaterial = new THREE.MeshStandardMaterial({
      map: this.texture,
      transparent: true,
      roughness: 0.7,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const faceGeometry = new THREE.PlaneGeometry(w, h);
    for (const side of [1, -1]) {
      const face = new THREE.Mesh(faceGeometry, faceMaterial);
      face.position.z = side * (d / 2 + 0.004);
      if (side < 0) face.rotation.y = Math.PI;
      face.receiveShadow = true;
      this.add(face);
    }
    this.setLabel(label);
  }

  setLabel(text) {
    if (text === this.label) return;
    this.label = text;
    paintLabel(this.canvas, text, this.labelSize);
    this.texture.needsUpdate = true;
  }

  paint(color) {
    this.targetColor.set(color ?? this.baseColor);
  }

  /** Ease towards the target colour. Returns true while still changing. */
  tickColor(dt) {
    const c = this.material.color;
    const gap =
      Math.abs(c.r - this.targetColor.r) +
      Math.abs(c.g - this.targetColor.g) +
      Math.abs(c.b - this.targetColor.b);
    if (gap < 0.004) return false;
    c.lerp(this.targetColor, 1 - Math.exp(-9 * dt));
    return true;
  }
}

/**
 * Base scene. Subclasses implement `tick(dt)` (return true if something moved,
 * or 'camera' if only the view did)
 * and `frame(width, height)` to place the camera.
 */
export class Stage {
  constructor(container, { fov = 28 } = {}) {
    this.container = container;
    this.reduced = prefersReducedMotion();
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 120);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer = renderer;
    const el = renderer.domElement;
    el.style.cssText = 'display:block;width:100%;height:100%;touch-action:pan-y';
    el.setAttribute('aria-hidden', 'true');
    container.appendChild(el);

    const pmrem = new THREE.PMREMGenerator(renderer);
    this.envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envTarget.texture;
    this.scene.environmentIntensity = 0.55;
    pmrem.dispose();

    // Low and from the side, so shadows fall on open floor and ground the blocks.
    const sun = new THREE.DirectionalLight('#fff4dc', 2.9);
    sun.position.copy(SUN);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = sun.shadow.camera.bottom = -11;
    sun.shadow.camera.right = sun.shadow.camera.top = 11;
    sun.shadow.camera.far = 40;
    sun.shadow.radius = 5;
    sun.shadow.normalBias = 0.03;
    this.sun = sun;
    this.scene.add(sun, sun.target);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(120, 120),
      new THREE.ShadowMaterial({ color: '#03231a', opacity: 0.42 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.dirty = true;
    this.visible = true;
    this.running = false;
    this.quality = 2;
    this.slow = 0;

    this.abort = new AbortController();
    const { signal } = this.abort;
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.viewObserver = new IntersectionObserver(([entry]) => {
      this.visible = entry.isIntersecting;
      this.syncLoop();
    });
    this.viewObserver.observe(container);
    document.addEventListener('visibilitychange', () => this.syncLoop(), { signal });
    el.addEventListener('webglcontextrestored', () => (this.dirty = true), { signal });
  }

  /**
   * Compile shaders in the background, then start. Without this the first
   * frame blocks the whole page while the GPU driver compiles.
   */
  async start() {
    await this.renderer.compileAsync(this.scene, this.camera);
    if (this.abort.signal.aborted) return;
    this.started = true;
    this.resize();
    this.syncLoop();
  }

  syncLoop() {
    const shouldRun = Boolean(this.started) && this.visible && !document.hidden;
    if (shouldRun === this.running) return;
    this.running = shouldRun;
    if (shouldRun) this.last = performance.now();
    this.renderer.setAnimationLoop(shouldRun ? (now) => this.loop(now) : null);
  }

  loop(now) {
    const elapsed = (now - this.last) / 1000;
    this.last = now;
    // Slow frames still cover real time, so a weak GPU gets fewer frames of
    // the same animation rather than a slow-motion one.
    const moved = this.tick(Math.min(elapsed, 0.2));
    this.watchSpeed(moved, elapsed);
    if (moved || this.dirty) {
      // Shadows only change when a block does, not when the view drifts.
      if (this.dirty || moved !== 'camera') this.renderer.shadowMap.needsUpdate = true;
      this.dirty = false;
      this.renderer.render(this.scene, this.camera);
    }
  }

  /** Trade sharpness for speed when the device cannot keep up. */
  watchSpeed(moved, elapsed) {
    if (!moved || this.quality === 0) {
      this.slow = 0;
      return;
    }
    this.slow = elapsed > 0.034 ? this.slow + 1 : Math.max(0, this.slow - 1);
    if (this.slow < 12) return;
    this.slow = 0;
    this.quality -= 1;
    const ratio = this.quality === 1 ? 1 : 0.75;
    this.renderer.setPixelRatio(Math.min(this.renderer.getPixelRatio(), ratio));
    const { shadow } = this.sun;
    shadow.mapSize.setScalar(this.quality === 1 ? 1024 : 512);
    shadow.map?.dispose();
    shadow.map = null;
    this.resize();
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.container;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.frame(w, h);
    this.camera.updateProjectionMatrix();
    this.dirty = true;
  }

  /** Block under a pointer event, with the hit point, or null. */
  pick(event, root = this.scene) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hit = this.raycaster
      .intersectObject(root, true)
      .find((h) => h.object.userData.block);
    return hit ? { block: hit.object.userData.block, point: hit.point } : null;
  }

  on(type, handler, target = this.renderer.domElement) {
    target.addEventListener(type, handler, { signal: this.abort.signal });
  }

  static release(root) {
    root.traverse((o) => {
      o.geometry?.dispose();
      const materials = Array.isArray(o.material) ? o.material : [o.material];
      materials.forEach((m) => {
        m?.map?.dispose();
        m?.dispose();
      });
    });
  }

  dispose() {
    this.abort.abort();
    this.resizeObserver.disconnect();
    this.viewObserver.disconnect();
    this.renderer.setAnimationLoop(null);
    Stage.release(this.scene);
    this.envTarget.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}
