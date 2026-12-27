"use client";

import { Component, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { useLoader } from "@react-three/fiber";

const RED = "#C41E3A";

const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Studio reflections for the paint and chrome, generated in code (no file to download).
function Studio() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pm = new THREE.PMREMGenerator(gl);
    const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    scene.environmentIntensity = 0.55;
    return () => {
      scene.environment = null;
      env.dispose();
      pm.dispose();
    };
  }, [gl, scene]);
  return null;
}

// Drag to turn the car, slow turn on its own; no zoom so the page still scrolls.
function Controls({ still }) {
  const { camera, gl } = useThree();
  const ref = useRef(null);
  useEffect(() => {
    const c = new OrbitControls(camera, gl.domElement);
    c.enableZoom = false;
    c.enablePan = false;
    c.enableDamping = true;
    c.dampingFactor = 0.08;
    c.autoRotate = !still;
    c.autoRotateSpeed = 1.1;
    c.minPolarAngle = 0.9;
    c.maxPolarAngle = 1.45;
    c.target.set(0, 0.55, 0);
    ref.current = c;
    return () => c.dispose();
  }, [camera, gl, still]);
  useFrame(() => ref.current?.update());
  return null;
}

// Car side profile (length along x, height along y), extruded to the car's width.
const BODY = [
  [-2.2, 0.32], [-2.2, 0.8], [-1.85, 0.88], [-1.32, 0.92], [-0.72, 1.28], [0.28, 1.3],
  [1.02, 0.93], [1.95, 0.8], [2.2, 0.62], [2.2, 0.32],
];
const GLASS = [[-1.2, 0.95], [-0.7, 1.2], [0.24, 1.22], [0.88, 0.95]];
const WIDTH = 1.85;
const BEVEL = 0.12;

function extrude(points, depth, bevel) {
  const shape = new THREE.Shape();
  points.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 5,
    curveSegments: 8,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

function Wheel({ position, spin }) {
  const ref = useRef(null);
  useFrame((_, dt) => {
    if (ref.current && spin.current) ref.current.rotation.z -= dt * spin.current;
  });
  return (
    <group position={position}>
      <group ref={ref}>
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.37, 0.37, 0.3, 40]} />
          <meshStandardMaterial color="#111" roughness={0.85} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.24, 0.24, 0.32, 6]} />
          <meshStandardMaterial color="#d9dce0" metalness={1} roughness={0.22} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.08, 0.08, 0.34, 16]} />
          <meshStandardMaterial color={RED} metalness={0.6} roughness={0.3} />
        </mesh>
      </group>
    </group>
  );
}

// Red LED strip glow under the car, drawn as a soft gradient on the floor.
function useGlowTexture() {
  return useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d");
    const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    grd.addColorStop(0, "rgba(255,60,80,0.95)");
    grd.addColorStop(0.45, "rgba(196,30,58,0.45)");
    grd.addColorStop(1, "rgba(196,30,58,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
}

function Car({ spin }) {
  const body = useMemo(() => extrude(BODY, WIDTH - 2 * BEVEL, BEVEL), []);
  const glass = useMemo(() => extrude(GLASS, WIDTH - 0.08, 0.06), []);
  const glow = useGlowTexture();
  const glowRef = useRef(null);
  useEffect(() => () => [body, glass, glow].forEach((x) => x.dispose()), [body, glass, glow]);

  useFrame(({ clock }) => {
    if (glowRef.current) glowRef.current.opacity = 0.75 + Math.sin(clock.elapsedTime * 2.2) * 0.15;
  });

  const z = WIDTH / 2 - 0.06;
  return (
    <group position={[0, 0.06, 0]}>
      <mesh geometry={body} castShadow receiveShadow>
        <meshPhysicalMaterial color={RED} metalness={0.5} roughness={0.28} clearcoat={1} clearcoatRoughness={0.06} />
      </mesh>
      <mesh geometry={glass}>
        <meshPhysicalMaterial color="#0d1117" metalness={0.3} roughness={0.04} clearcoat={1} />
      </mesh>
      {/* black sills and a rear spoiler */}
      <mesh position={[0, 0.36, 0]}>
        <boxGeometry args={[3, 0.1, WIDTH + 0.02]} />
        <meshStandardMaterial color="#141414" roughness={0.6} />
      </mesh>
      <mesh position={[-2.02, 1.02, 0]}>
        <boxGeometry args={[0.34, 0.05, WIDTH - 0.1]} />
        <meshStandardMaterial color="#141414" roughness={0.5} />
      </mesh>
      {[-0.6, 0.6].map((s) => (
        <mesh key={s} position={[-1.95, 0.94, s]}>
          <boxGeometry args={[0.06, 0.14, 0.06]} />
          <meshStandardMaterial color="#141414" />
        </mesh>
      ))}
      {/* headlights and the full-width rear light bar */}
      {[1, -1].map((s) => (
        <mesh key={s} position={[2.3, 0.62, s * 0.6]}>
          <boxGeometry args={[0.06, 0.09, 0.42]} />
          <meshStandardMaterial color="#fff" emissive="#f4f6ff" emissiveIntensity={2.4} />
        </mesh>
      ))}
      <mesh position={[-2.3, 0.74, 0]}>
        <boxGeometry args={[0.05, 0.06, WIDTH - 0.3]} />
        <meshStandardMaterial color="#5a0010" emissive="#ff1f3d" emissiveIntensity={2.6} />
      </mesh>
      <Wheel position={[1.38, 0.37, z]} spin={spin} />
      <Wheel position={[1.38, 0.37, -z]} spin={spin} />
      <Wheel position={[-1.38, 0.37, z]} spin={spin} />
      <Wheel position={[-1.38, 0.37, -z]} spin={spin} />
      {/* LED underglow */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} scale={[5.6, 2.9, 1]}>
        <planeGeometry />
        <meshBasicMaterial
          ref={glowRef}
          map={glow}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
      <pointLight position={[0, 0.15, 0]} color="#ff2a46" intensity={6} distance={4} decay={2} />
    </group>
  );
}

// The real car model (public/models/car.glb): a concept car, CC BY 4.0, cleaned
// of logos and compressed. It is scaled to the turntable and set on the floor.
const CAR_URL = "/models/car.glb";
const CAR_LENGTH = 4.6;

function RealCar({ onReady }) {
  const gltf = useLoader(GLTFLoader, CAR_URL, (loader) => loader.setMeshoptDecoder(MeshoptDecoder));
  const glow = useGlowTexture();
  const glowRef = useRef(null);

  const model = useMemo(() => {
    const scene = gltf.scene;
    scene.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    // Point the car's length along x, scale it to the turntable, sit it on y = 0.
    const box = new THREE.Box3().setFromObject(scene);
    const size = box.getSize(new THREE.Vector3());
    const wrap = new THREE.Group();
    const inner = new THREE.Group();
    inner.add(scene);
    if (size.z > size.x) inner.rotation.y = Math.PI / 2;
    wrap.add(inner);
    const s = CAR_LENGTH / Math.max(size.x, size.z);
    wrap.scale.setScalar(s);
    const b2 = new THREE.Box3().setFromObject(wrap);
    const c = b2.getCenter(new THREE.Vector3());
    wrap.position.set(-c.x, -b2.min.y, -c.z);
    return wrap;
  }, [gltf]);

  useEffect(() => {
    onReady?.();
  }, [onReady]);
  useEffect(() => () => glow.dispose(), [glow]);
  useFrame(({ clock }) => {
    if (glowRef.current) glowRef.current.opacity = 0.75 + Math.sin(clock.elapsedTime * 2.2) * 0.15;
  });

  return (
    <group position={[0, 0.02, 0]}>
      <primitive object={model} />
      {/* LED underglow */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]} scale={[5.8, 2.9, 1]}>
        <planeGeometry />
        <meshBasicMaterial ref={glowRef} map={glow} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
      <pointLight position={[0, 0.2, 0]} color="#ff2a46" intensity={6} distance={4} decay={2} />
    </group>
  );
}

// If the model cannot be loaded, the simple car drawn in code is shown instead.
class ModelBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(err) {
    console.warn("Modèle 3D de la voiture indisponible :", err);
    this.props.onFail?.();
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

// Dark turntable with a grid and a red neon edge.
function Stage() {
  const grid = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 512;
    const g = c.getContext("2d");
    const grd = g.createRadialGradient(256, 256, 40, 256, 256, 256);
    grd.addColorStop(0, "#262626");
    grd.addColorStop(1, "#141414");
    g.fillStyle = grd;
    g.fillRect(0, 0, 512, 512);
    g.strokeStyle = "rgba(255,255,255,0.06)";
    g.lineWidth = 2;
    for (let i = 0; i <= 512; i += 32) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i, 512);
      g.moveTo(0, i);
      g.lineTo(512, i);
      g.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  useEffect(() => () => grid.dispose(), [grid]);
  return (
    <group>
      <mesh position={[0, -0.04, 0]} receiveShadow>
        <cylinderGeometry args={[3.4, 3.5, 0.1, 96]} />
        <meshStandardMaterial map={grid} roughness={0.55} metalness={0.2} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <torusGeometry args={[3.42, 0.03, 8, 160]} />
        <meshStandardMaterial color={RED} emissive={RED} emissiveIntensity={2.2} />
      </mesh>
    </group>
  );
}

// Sparks of light drifting up around the stage.
function Sparks({ count = 160 }) {
  const ref = useRef(null);
  const positions = useMemo(() => {
    const a = new Float32Array(count * 3);
    let seed = 11;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let i = 0; i < count; i++) {
      const r = 2 + rand() * 4;
      const t = rand() * Math.PI * 2;
      a[i * 3] = Math.cos(t) * r;
      a[i * 3 + 1] = rand() * 4;
      a[i * 3 + 2] = Math.sin(t) * r;
    }
    return a;
  }, [count]);
  useFrame((_, dt) => {
    const geo = ref.current?.geometry;
    if (!geo) return;
    const arr = geo.attributes.position.array;
    for (let i = 1; i < arr.length; i += 3) {
      arr[i] += dt * 0.25;
      if (arr[i] > 4) arr[i] = 0;
    }
    geo.attributes.position.needsUpdate = true;
  });
  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial color="#ff5468" size={0.04} transparent opacity={0.7} depthWrite={false} />
    </points>
  );
}

// Frames the car for the canvas's shape: farther back on narrow screens.
function Framing() {
  const { camera, size } = useThree();
  useEffect(() => {
    const aspect = size.width / Math.max(1, size.height);
    const dist = 11 / Math.min(1, aspect / 1.15);
    const dir = new THREE.Vector3(6.4, 2.6, 7.2).normalize();
    camera.position.copy(dir.multiplyScalar(dist));
    camera.lookAt(0, 0.55, 0);
  }, [camera, size]);
  return null;
}

export default function CarScene() {
  const wrap = useRef(null);
  const [inView, setInView] = useState(true);
  const [still] = useState(reducedMotion);
  const spin = useRef(still ? 0 : 3);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div
      ref={wrap}
      className="absolute inset-0 cursor-grab active:cursor-grabbing"
      role="img"
      aria-label="Voiture de sport rouge en 3D sur un plateau tournant. Faites-la tourner avec la souris ou le doigt."
      style={{ touchAction: "pan-y" }}
    >
      <Canvas
        shadows
        dpr={[1, 1.75]}
        camera={{ fov: 32, near: 0.1, far: 100 }}
        gl={{ antialias: true, alpha: true, toneMapping: THREE.ACESFilmicToneMapping }}
        frameloop={inView ? "always" : "never"}
      >
        <Studio />
        <Framing />
        <Controls still={still} />
        <hemisphereLight args={["#dfe7ff", "#1a0a0c", 0.35]} />
        <directionalLight
          position={[5, 9, 4]}
          intensity={2}
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-camera-left={-5}
          shadow-camera-right={5}
          shadow-camera-top={5}
          shadow-camera-bottom={-5}
        />
        <spotLight position={[-6, 5, -4]} angle={0.5} penumbra={0.8} intensity={40} color="#ff3a55" />
        <Stage />
        <ModelBoundary fallback={<Car spin={spin} />} onFail={() => setLoaded(true)}>
          <Suspense fallback={null}>
            <RealCar onReady={() => setLoaded(true)} />
          </Suspense>
        </ModelBoundary>
        {!still && <Sparks />}
      </Canvas>
      {!loaded && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="text-[10px] font-bold uppercase tracking-widest text-[#F4F4F5]/60 animate-pulse">
            Chargement de la voiture 3D…
          </span>
        </div>
      )}
    </div>
  );
}
