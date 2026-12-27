"use client";

import { useEffect, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RED, canvasTexture, drawContain, loadImage, reducedMotion, wrapLines } from "./shared";

const W = 2.3;
const H = 2.3;
const D = 1.05;

// Front and back of the box: the product photo on white, with a red MEDLOUT band.
function faceCanvas(img, title) {
  const c = document.createElement("canvas");
  c.width = c.height = 1024;
  const g = c.getContext("2d");
  g.fillStyle = "#F4F4F5";
  g.fillRect(0, 0, 1024, 1024);
  if (img) drawContain(g, img, 90, 70, 844, 744);
  g.fillStyle = RED;
  g.fillRect(0, 850, 1024, 174);
  g.fillStyle = "#fff";
  g.font = "700 64px Rajdhani, Inter, system-ui, sans-serif";
  g.fillText("MEDLOUT", 60, 935);
  g.font = "600 30px Inter, system-ui, sans-serif";
  g.fillStyle = "rgba(255,255,255,0.85)";
  g.fillText("AUTO", 64, 980);
  g.textAlign = "right";
  g.font = "600 30px Inter, system-ui, sans-serif";
  const [line] = wrapLines(g, title, 560, 1);
  g.fillText(line || "", 964, 950);
  return c;
}

// Sides, top and bottom: dark card with the brand name and a red stripe.
function sideCanvas(vertical) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 1024;
  const g = c.getContext("2d");
  g.fillStyle = "#1A1A1A";
  g.fillRect(0, 0, 512, 1024);
  g.fillStyle = RED;
  g.fillRect(0, 0, 512, 40);
  g.fillRect(0, 984, 512, 40);
  g.save();
  g.translate(256, 512);
  if (vertical) g.rotate(-Math.PI / 2);
  g.textAlign = "center";
  g.fillStyle = "#F4F4F5";
  g.font = "700 120px Rajdhani, Inter, system-ui, sans-serif";
  g.fillText("MEDLOUT", 0, 10);
  g.fillStyle = RED;
  g.font = "700 54px Rajdhani, Inter, system-ui, sans-serif";
  g.fillText("AUTO", 0, 75);
  g.restore();
  return c;
}

function Studio() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pm = new THREE.PMREMGenerator(gl);
    const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    scene.environmentIntensity = 0.5;
    return () => {
      scene.environment = null;
      env.dispose();
      pm.dispose();
    };
  }, [gl, scene]);
  return null;
}

function Controls({ still }) {
  const { camera, gl } = useThree();
  const ref = useRef(null);
  useEffect(() => {
    const c = new OrbitControls(camera, gl.domElement);
    Object.assign(c, { enableZoom: false, enablePan: false, enableDamping: true, dampingFactor: 0.08 });
    c.autoRotate = !still;
    c.autoRotateSpeed = 1.6;
    ref.current = c;
    return () => c.dispose();
  }, [camera, gl, still]);
  useFrame(() => ref.current?.update());
  return null;
}

function Box({ imageUrl, title, onReady }) {
  const ref = useRef(null);
  const [mats, setMats] = useState(null);
  // Kept in a ref so a new onReady from the parent does not reload the box.
  const readyRef = useRef(onReady);
  useEffect(() => {
    readyRef.current = onReady;
  }, [onReady]);

  useEffect(() => {
    let alive = true;
    let made = [];
    loadImage(imageUrl).then((img) => {
      if (!alive) return;
      const front = canvasTexture(faceCanvas(img, title));
      const side = canvasTexture(sideCanvas(true));
      const top = canvasTexture(sideCanvas(false));
      made = [front, side, top];
      const paper = (map) => new THREE.MeshPhysicalMaterial({ map, roughness: 0.45, clearcoat: 0.6, clearcoatRoughness: 0.25 });
      // Box faces in order: right, left, top, bottom, front, back.
      setMats([paper(side), paper(side), paper(top), paper(top), paper(front), paper(front)]);
      readyRef.current?.(!!img);
    });
    return () => {
      alive = false;
      made.forEach((t) => t.dispose());
    };
  }, [imageUrl, title]);

  useEffect(() => () => mats?.forEach((m) => m.dispose()), [mats]);

  useFrame(({ clock }) => {
    if (ref.current) ref.current.position.y = Math.sin(clock.elapsedTime * 1.4) * 0.08;
  });

  if (!mats) return null;
  return (
    <mesh ref={ref} material={mats} castShadow>
      <primitive object={new RoundedBoxGeometry(W, H, D, 4, 0.08)} attach="geometry" />
    </mesh>
  );
}

// A soft round shadow under the floating box.
function Shadow() {
  const [tex] = useState(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d");
    const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, "rgba(0,0,0,0.55)");
    grd.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  });
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.55, 0]} scale={[3.6, 3.6, 1]}>
      <planeGeometry />
      <meshBasicMaterial map={tex} transparent depthWrite={false} />
    </mesh>
  );
}

export default function ProductBoxScene({ imageUrl, title }) {
  const [still] = useState(reducedMotion);
  const [state, setState] = useState("loading");
  return (
    <div
      className="absolute inset-0 cursor-grab active:cursor-grabbing"
      role="img"
      data-state={state}
      aria-label={`Vue 3D : ${title}, sur une boîte Medlout. Faites-la tourner avec la souris ou le doigt.`}
      style={{ touchAction: "pan-y" }}
    >
      <Canvas
        dpr={[1, 2]}
        camera={{ position: [3.4, 1.6, 4.6], fov: 38 }}
        gl={{ antialias: true, alpha: true, toneMapping: THREE.ACESFilmicToneMapping }}
      >
        <Studio />
        <Controls still={still} />
        <ambientLight intensity={0.5} />
        <directionalLight position={[4, 6, 5]} intensity={1.6} />
        <pointLight position={[-4, -1, -3]} color="#ff3a55" intensity={14} distance={12} />
        <Box imageUrl={imageUrl} title={title} onReady={(ok) => setState(ok ? "ready" : "noimage")} />
        <Shadow />
      </Canvas>
      {state === "loading" && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-[10px] font-bold uppercase tracking-widest text-[#F4F4F5]/60 animate-pulse">
          Chargement de la vue 3D…
        </div>
      )}
    </div>
  );
}
