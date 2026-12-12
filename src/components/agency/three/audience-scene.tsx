"use client";
/**
 * P4 · <AudienceScene> (DESIGN.md v2 §5). three.js + react-three-fiber.
 * Each creator's audience is a glossy metaball. Naive mix: they huddle and melt into one blob (shared fans).
 * Optimised mix: they spring apart into separate drops. Pointer pushes them; studio light from Lightformers only
 * (no remote HDR). Always load through next/dynamic({ ssr: false }).
 */
import { Environment, Lightformer } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { MarchingCubes } from "three/examples/jsm/objects/MarchingCubes.js";

type Tone = "brand" | "chrome" | "ink";
const BODIES: { r: number; tone: Tone; home: [number, number, number] }[] = [
  { r: 0.3, tone: "brand", home: [-0.42, 0.36, 0.05] },
  { r: 0.24, tone: "chrome", home: [0.46, 0.42, -0.05] },
  { r: 0.21, tone: "ink", home: [-0.4, -0.44, 0.0] },
  { r: 0.18, tone: "brand", home: [0.48, -0.4, 0.08] },
  { r: 0.13, tone: "chrome", home: [0.02, -0.02, 0.15] },
  { r: 0.1, tone: "ink", home: [0.08, 0.72, -0.1] },
  { r: 0.08, tone: "chrome", home: [-0.78, -0.02, 0.05] },
];

const ISO = 80;
const SUB = 12;
// three's MarchingCubes works in 0..1 cube space; our world is -1..1, so radius r (world) = 2·r_cube
const strengthFor = (rWorld: number) => Math.pow(rWorld / 2, 2) * (ISO + SUB);

function Blobs({ brand, optimised }: { brand: string; optimised: boolean }) {
  const { pointer, viewport } = useThree();
  const optRef = useRef(optimised);
  useEffect(() => {
    optRef.current = optimised;
  }, [optimised]);

  const colors = useMemo(() => {
    const b = new THREE.Color(brand);
    return { brand: b, chrome: new THREE.Color("#E9EBF3"), ink: new THREE.Color("#0E0F14") } as Record<Tone, THREE.Color>;
  }, [brand]);

  const mc = useMemo(() => {
    const material = new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.08,
      metalness: 0.2,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
      envMapIntensity: 1.4,
    });
    const m = new MarchingCubes(64, material, false, true, 60000);
    m.isolation = ISO;
    m.frustumCulled = false;
    return m;
  }, []);
  useEffect(() => () => mc.geometry.dispose(), [mc]);

  const state = useRef(
    BODIES.map((b, i) => ({ x: (i % 2 ? 0.1 : -0.1) * (i + 1) * 0.3, y: 1.6 + i * 0.25, z: 0, vx: 0, vy: 0, vz: 0 })),
  );
  const group = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    const dt = Math.min(2, delta * 60);
    const opt = optRef.current;
    const bodies = state.current;
    // pointer in world space (the cube spans -1..1, viewport is a bit wider)
    const px = (pointer.x * viewport.width) / 2;
    const py = (pointer.y * viewport.height) / 2;

    bodies.forEach((b, i) => {
      const def = BODIES[i];
      const squeeze = opt ? 1 : 0.24;
      const tx = def.home[0] * squeeze;
      const ty = def.home[1] * squeeze;
      const tz = def.home[2] * squeeze;
      b.vx += (tx - b.x) * 0.012 * dt;
      b.vy += (ty - b.y) * 0.012 * dt;
      b.vz += (tz - b.z) * 0.012 * dt;
      const dx = b.x - px;
      const dy = b.y - py;
      const d = Math.hypot(dx, dy) || 1;
      const reach = def.r + 0.35;
      if (d < reach) {
        const f = (1 - d / reach) * 0.02 * dt;
        b.vx += (dx / d) * f;
        b.vy += (dy / d) * f;
      }
      b.vx *= Math.pow(0.92, dt);
      b.vy *= Math.pow(0.92, dt);
      b.vz *= Math.pow(0.92, dt);
    });
    // collisions: soft while naive (audiences overlap), firm once optimised, with a gap so drops never touch
    const solid = opt ? 0.9 : 0.06;
    const gap = opt ? 0.16 : 0;
    for (let i = 0; i < bodies.length; i++) {
      for (let j = i + 1; j < bodies.length; j++) {
        const a = bodies[i];
        const c = bodies[j];
        const dx = c.x - a.x;
        const dy = c.y - a.y;
        const dz = c.z - a.z;
        const d = Math.hypot(dx, dy, dz) || 0.001;
        const min = BODIES[i].r + BODIES[j].r + gap;
        if (d < min) {
          const push = ((min - d) * solid * 0.5) / d;
          const wa = BODIES[j].r / (BODIES[i].r + BODIES[j].r);
          const wc = 1 - wa;
          a.x -= dx * push * wa;
          a.y -= dy * push * wa;
          a.z -= dz * push * wa;
          c.x += dx * push * wc;
          c.y += dy * push * wc;
          c.z += dz * push * wc;
        }
      }
    }
    mc.reset();
    bodies.forEach((b, i) => {
      b.x = THREE.MathUtils.clamp(b.x + b.vx * dt, -0.82, 0.82);
      b.y = THREE.MathUtils.clamp(b.y + b.vy * dt, -0.82, 1.9);
      b.z = THREE.MathUtils.clamp(b.z + b.vz * dt, -0.4, 0.4);
      const def = BODIES[i];
      mc.addBall(0.5 + b.x / 2, 0.5 + b.y / 2, 0.5 + b.z / 2, strengthFor(def.r), SUB, colors[def.tone]);
    });
    mc.update();

    // gentle parallax tilt toward the pointer
    if (group.current) {
      group.current.rotation.y += (pointer.x * 0.25 - group.current.rotation.y) * 0.05 * dt;
      group.current.rotation.x += (-pointer.y * 0.18 - group.current.rotation.x) * 0.05 * dt;
    }
  });

  return (
    <group ref={group}>
      <primitive object={mc} />
    </group>
  );
}

function Studio() {
  // softboxes only: no network fetch for an HDR
  return (
    <Environment resolution={256} frames={1}>
      <color attach="background" args={["#050507"]} />
      <Lightformer form="rect" intensity={4} position={[0, 4, 2]} rotation-x={Math.PI / 2} scale={[8, 3, 1]} />
      <Lightformer form="rect" intensity={2.5} position={[-5, 1, 1]} rotation-y={Math.PI / 2} scale={[6, 2, 1]} />
      <Lightformer form="rect" intensity={1.5} position={[5, -1, 1]} rotation-y={-Math.PI / 2} scale={[6, 1.2, 1]} color="#AFC4FF" />
      <Lightformer form="ring" intensity={2} position={[0, 0, 6]} scale={3} />
    </Environment>
  );
}

export default function AudienceScene({ brand, optimised }: { brand: string; optimised: boolean }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [frameloop, setFrameloop] = useState<"always" | "never">("always");

  // pause rendering while the hero is scrolled out of view
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setFrameloop(e.isIntersecting ? "always" : "never"));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={wrap} className="absolute inset-0">
      <Canvas
        frameloop={frameloop}
        dpr={[1, 1.5]}
        camera={{ position: [0, 0, 3.3], fov: 32 }}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.setClearColor(0x000000, 0);
        }}
      >
        <ambientLight intensity={0.15} />
        <directionalLight position={[-3, 4, 3]} intensity={1.2} />
        <Blobs brand={brand} optimised={optimised} />
        <Studio />
      </Canvas>
    </div>
  );
}
