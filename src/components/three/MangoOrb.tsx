import { useEffect, useRef } from 'react';
import {
  BufferAttribute,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  NeutralToneMapping,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  WebGLRenderer,
  type Material,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/*
 * The dashboard's 3D mango. Raw three.js (no React renderer) to keep the
 * lazy chunk small. This file is only ever loaded through <HeroMango>,
 * which decides whether the device should get 3D at all.
 *
 * Budget: one mesh group, DPR capped at 1.75, a single rAF loop that stops
 * while the canvas is off-screen or the tab is hidden, everything disposed
 * on unmount. A fresh <canvas> is made per mount, so React StrictMode's
 * mount → unmount → mount never reuses a lost WebGL context.
 */

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Sphere → mango: elongated, flattened, gently curved, tapering to a beak, with a blushed skin. */
function mangoGeometry() {
  const geo = new SphereGeometry(1, 112, 84);
  const pos = geo.attributes.position as BufferAttribute;
  const colors = new Float32Array(pos.count * 3);

  const leafGreen = new Color('#9FB531');
  const gold = new Color('#F4A000');
  const saffron = new Color('#F27A0C');
  const blush = new Color('#C4321A');
  const c = new Color();

  for (let i = 0; i < pos.count; i++) {
    const sx = pos.getX(i);
    const sy = pos.getY(i);
    const sz = pos.getZ(i);

    // broad shoulders, tapering towards the beak at the bottom
    let r = 1 + 0.07 * sy;
    r *= 1 - 0.2 * smooth(-0.3, -1, sy);
    let x = sx * r * 0.98;
    const y = sy * 1.26;
    const z = sz * r * 0.8;
    // a gentle kidney curve, and the beak flicking to one side
    x += 0.2 * sy * sy - 0.08 + 0.11 * smooth(-0.55, -1, sy);
    pos.setXYZ(i, x, y, z);

    // skin: green-gold at the stem → gold → saffron, with a red blush on the sunny side
    const h = (sy + 1) / 2; // 0 bottom … 1 top
    c.copy(saffron).lerp(gold, smooth(0.0, 0.62, h)).lerp(leafGreen, smooth(0.7, 1, h) * 0.8);
    const sun = smooth(-0.2, 0.9, sx * 0.8 + sz * 0.45) * smooth(-0.7, 0.5, sy);
    c.lerp(blush, sun * 0.72);
    colors.set([c.r, c.g, c.b], i * 3);
  }

  geo.setAttribute('color', new BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

function leafGeometry() {
  const s = new Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(0.28, 0.2, 0.78, 0.22, 1.18, 0);
  s.bezierCurveTo(0.78, -0.17, 0.28, -0.16, 0, 0);
  const geo = new ShapeGeometry(s, 28);
  // curl the leaf a little along its length
  const pos = geo.attributes.position as BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    pos.setZ(i, 0.16 * Math.sin((Math.PI * x) / 1.18) + 0.05 * pos.getY(i));
  }
  geo.computeVertexNormals();
  return geo;
}

export default function MangoOrb({ onReady, onError }: { onReady?: () => void; onError?: () => void }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const cb = useRef({ onReady, onError });
  cb.current = { onReady, onError };

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const canvas = document.createElement('canvas');
    canvas.className = 'block size-full';
    canvas.setAttribute('aria-hidden', 'true');
    host.appendChild(canvas);

    let renderer: WebGLRenderer;
    try {
      renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
    } catch {
      canvas.remove();
      cb.current.onError?.();
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    // Neutral keeps the skin's hue and saturation (ACES bleaches bright yellows to cream)
    renderer.toneMapping = NeutralToneMapping;
    renderer.toneMappingExposure = 1;

    const scene = new Scene();
    const pmrem = new PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    const env = pmrem.fromScene(room, 0.04).texture;
    scene.environment = env;
    scene.environmentIntensity = 0.5;

    const camera = new PerspectiveCamera(26, 1, 0.1, 50);
    camera.position.set(0, 0.1, 7.9);

    const key = new DirectionalLight('#FFF1D6', 1.7);
    key.position.set(-3, 4, 5);
    const rim = new DirectionalLight('#FFB347', 1.5);
    rim.position.set(4, 1.5, -3);
    scene.add(key, rim);

    const skin = new MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.5,
      metalness: 0,
      clearcoat: 0.35,
      clearcoatRoughness: 0.32,
      sheen: 0.35,
      sheenColor: new Color('#FFD27A'),
      sheenRoughness: 0.55,
    });
    const stemMat = new MeshStandardMaterial({ color: '#5B3A22', roughness: 0.8 });
    const leafMat = new MeshStandardMaterial({ color: '#2F6B3A', roughness: 0.5, side: DoubleSide });

    const mango = new Mesh(mangoGeometry(), skin);
    const stem = new Mesh(new CylinderGeometry(0.035, 0.055, 0.3, 14), stemMat);
    stem.position.set(0.12, 1.36, 0);
    stem.rotation.z = -0.18;
    const leaf = new Mesh(leafGeometry(), leafMat);
    leaf.position.set(0.14, 1.42, 0.02);
    leaf.rotation.set(0.35, -0.5, 0.38);

    const fruit = new Group();
    fruit.add(mango, stem, leaf);
    fruit.rotation.z = -0.2;
    const rig = new Group(); // pointer gaze + float live on the rig
    rig.add(fruit);
    scene.add(rig);

    // ── size ─────────────────────────────────────────────────────────
    const resize = () => {
      const w = host.clientWidth || 1;
      const h = host.clientHeight || 1;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(host);

    // ── pointer gaze (viewport-normalised: no layout reads) ──────────
    const target = { x: 0, y: 0 };
    const gaze = { x: 0, y: 0 };
    const onPointer = (e: PointerEvent) => {
      target.x = (e.clientX / window.innerWidth) * 2 - 1;
      target.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener('pointermove', onPointer, { passive: true });

    // ── loop: runs only while on screen and the tab is visible ───────
    let raf = 0;
    let onScreen = true;
    let first = true;
    const t0 = performance.now();
    const frame = (now: number) => {
      const t = (now - t0) / 1000;
      gaze.x += (target.x - gaze.x) * 0.05;
      gaze.y += (target.y - gaze.y) * 0.05;
      rig.rotation.y = Math.sin(t * 0.38) * 0.42 + gaze.x * 0.55;
      rig.rotation.x = gaze.y * 0.22;
      rig.position.y = Math.sin(t * 1.15) * 0.07;
      fruit.rotation.z = -0.2 + Math.sin(t * 0.7) * 0.035;
      renderer.render(scene, camera);
      if (first) {
        first = false;
        cb.current.onReady?.();
      }
      raf = requestAnimationFrame(frame);
    };
    const start = () => {
      if (!raf && onScreen && !document.hidden) raf = requestAnimationFrame(frame);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };
    const io = new IntersectionObserver(([entry]) => {
      onScreen = !!entry?.isIntersecting;
      if (onScreen) start();
      else stop();
    });
    io.observe(host);
    const onVisibility = () => (document.hidden ? stop() : start());
    document.addEventListener('visibilitychange', onVisibility);
    start();

    return () => {
      stop();
      io.disconnect();
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pointermove', onPointer);
      scene.traverse((o) => {
        if (o instanceof Mesh) {
          o.geometry.dispose();
          (o.material as Material).dispose();
        }
      });
      room.traverse((o) => {
        if (o instanceof Mesh) {
          o.geometry.dispose();
          (o.material as Material).dispose();
        }
      });
      env.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    };
  }, []);

  return <div ref={hostRef} className="relative size-full" />;
}
