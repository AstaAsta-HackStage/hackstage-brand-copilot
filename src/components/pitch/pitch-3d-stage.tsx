"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

export interface StageCreatorCard {
  handle: string;
  fullName: string;
  portraitUrl: string;
  reachLabel: string;
}

interface Pitch3DStageProps {
  variant: "voltz" | "lumina";
  creators: StageCreatorCard[];
  scrollProgressRef: React.MutableRefObject<number>;
  accentColor: string;
}

function createBrandFloorGlowTexture(accentColor: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const col = new THREE.Color(accentColor);
    const r = Math.round(col.r * 255);
    const g = Math.round(col.g * 255);
    const b = Math.round(col.b * 255);
    const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.28)`);
    grad.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, 0.09)`);
    grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createVoltzLabelTexture(accentColor: string, maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.scale(0.5, 0.5);

    const baseGrad = ctx.createLinearGradient(0, 0, 2048, 1024);
    baseGrad.addColorStop(0, "#090C13");
    baseGrad.addColorStop(0.42, "#121722");
    baseGrad.addColorStop(0.5, "#192030");
    baseGrad.addColorStop(0.58, "#101520");
    baseGrad.addColorStop(1, "#090C13");
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, 2048, 1024);

    // Subtle brushed horizontal metal micro-grain
    ctx.fillStyle = "rgba(255,255,255,0.016)";
    for (let y = 0; y < 1024; y += 6) {
      ctx.fillRect(0, y, 2048, 1.5);
    }

    // Tempered cobalt-to-champagne studio aura behind front emblem
    const aura = ctx.createRadialGradient(1024, 410, 30, 1024, 410, 380);
    aura.addColorStop(0, "rgba(37, 99, 235, 0.34)");
    aura.addColorStop(0.48, "rgba(212, 180, 131, 0.14)");
    aura.addColorStop(1, "rgba(11, 14, 22, 0)");
    ctx.fillStyle = aura;
    ctx.fillRect(540, 40, 968, 760);

    // Champagne pinstripes
    ctx.fillStyle = "rgba(212, 180, 131, 0.65)";
    ctx.fillRect(0, 18, 2048, 6);
    ctx.fillRect(0, 1000, 2048, 6);

    // Dual-facet beveled metallic lightning emblem
    ctx.save();
    ctx.translate(1024, 385);

    const leftFacet = ctx.createLinearGradient(-110, -210, 20, 210);
    leftFacet.addColorStop(0, "#F5E8C8");
    leftFacet.addColorStop(0.65, "#D9B97E");
    leftFacet.addColorStop(1, "#B28946");
    ctx.fillStyle = leftFacet;
    ctx.beginPath();
    ctx.moveTo(24, -210);
    ctx.lineTo(-108, 18);
    ctx.lineTo(-8, 18);
    ctx.lineTo(-34, 210);
    ctx.lineTo(12, -14);
    ctx.closePath();
    ctx.fill();

    const rightFacet = ctx.createLinearGradient(0, -180, 110, 210);
    rightFacet.addColorStop(0, "#C49D56");
    rightFacet.addColorStop(0.55, "#946D2E");
    rightFacet.addColorStop(1, accentColor);
    ctx.fillStyle = rightFacet;
    ctx.beginPath();
    ctx.moveTo(24, -210);
    ctx.lineTo(12, -14);
    ctx.lineTo(-34, 210);
    ctx.lineTo(112, -22);
    ctx.lineTo(8, -22);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "rgba(255, 244, 218, 0.42)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(24, -210);
    ctx.lineTo(-108, 18);
    ctx.lineTo(-8, 18);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = accentColor;
    ctx.fillRect(964, 636, 120, 4);

    ctx.textAlign = "center";
    ctx.fillStyle = "#F0EDE6";
    ctx.font = '800 112px "Manrope", "Inter", system-ui, sans-serif';
    ctx.fillText("VOLTZ", 1024, 755);

    const pillW = 166;
    const pillH = 44;
    ctx.strokeStyle = "#D4B483";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(1024 - pillW / 2, 784, pillW, pillH, 22);
    ctx.stroke();

    ctx.fillStyle = "#D4B483";
    ctx.font = '700 24px "Manrope", "Inter", system-ui, sans-serif';
    ctx.fillText("Z E R O", 1024, 815);

    ctx.fillStyle = "rgba(240, 237, 230, 0.56)";
    ctx.font = '500 21px "IBM Plex Mono", ui-monospace, monospace';
    ctx.fillText("0% ZAHĂR · CLEAN FOCUS · 330 ML", 1024, 882);

    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(240,237,230,0.62)";
    ctx.font = '600 22px "IBM Plex Mono", ui-monospace, monospace';
    ctx.fillText("ZERO ZAHĂR · 0 KCAL", 150, 330);
    ctx.fillStyle = "rgba(240,237,230,0.40)";
    ctx.font = '400 19px "IBM Plex Mono", ui-monospace, monospace';
    ctx.fillText("ELECTROLIȚI + B-COMPLEX", 150, 372);
    ctx.fillText("VERIFICAT ANPC #PARTENERIAT", 150, 408);

    ctx.fillStyle = "rgba(240,237,230,0.65)";
    for (let i = 0; i < 24; i++) {
      const w = i % 3 === 0 ? 6 : i % 2 === 0 ? 3 : 4;
      ctx.fillRect(150 + i * 10, 560, w, 108);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(4, maxAniso);
  return tex;
}

function createCondensationBumpTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.scale(0.5, 0.5);
    ctx.fillStyle = "#7F7F7F";
    ctx.fillRect(0, 0, 1024, 1024);

    let seed = 4219;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < 160; i++) {
      const x = rand() * 1024;
      const y = rand() * 1024;
      const r = 4 + rand() * 11;
      const grad = ctx.createRadialGradient(x - r * 0.25, y - r * 0.25, 0.8, x, y, r);
      grad.addColorStop(0, "#FFFFFF");
      grad.addColorStop(0.65, "#C2C2C2");
      grad.addColorStop(1, "#7F7F7F");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createLuminaLabelTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.scale(0.5, 0.5);

    // Smoked charcoal-espresso matte apothecary label (Aesop-style, zero glare)
    ctx.fillStyle = "#191614";
    ctx.fillRect(0, 0, 2048, 1024);

    ctx.strokeStyle = "#D4B483";
    ctx.lineWidth = 5;
    ctx.strokeRect(56, 68, 1936, 888);

    ctx.textAlign = "center";
    ctx.fillStyle = "#F2EDE4";
    ctx.font = '600 118px "Manrope", "Inter", system-ui, sans-serif';
    ctx.fillText("LUMINA", 1024, 420);

    ctx.fillStyle = "#D4B483";
    ctx.font = '600 34px "IBM Plex Mono", ui-monospace, monospace';
    ctx.fillText("GLOW SERUM · SPF 50+", 1024, 515);

    ctx.fillStyle = "#A69682";
    ctx.font = '400 28px "Manrope", "Inter", system-ui, sans-serif';
    ctx.fillText("Niacinamide 10% · Fără parfum · Dermatologic", 1024, 625);

    ctx.fillStyle = "rgba(212, 180, 131, 0.65)";
    ctx.font = '500 24px "IBM Plex Mono", ui-monospace, monospace';
    ctx.fillText("30 ML · CLEAN SKINCARE RO", 1024, 795);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAniso);
  return tex;
}

function drawCreatorCardCanvas(
  canvas: HTMLCanvasElement,
  card: StageCreatorCard,
  accentColor: string,
  img?: HTMLImageElement | null,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.save();
  ctx.scale(canvas.width / 420, canvas.height / 540);
  const W = 420;
  const H = 540;

  ctx.fillStyle = "#0B0C10";
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, W - 4, H - 4);

  const pad = 22;
  const imgW = W - pad * 2;
  const imgH = H - 144;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(pad, pad, imgW, imgH, 16);
  ctx.clip();

  if (img && img.naturalWidth > 0) {
    const scale = Math.max(imgW / img.naturalWidth, imgH / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    const dx = pad + (imgW - dw) * 0.5;
    const dy = pad + (imgH - dh) * 0.12;
    ctx.drawImage(img, dx, dy, dw, dh);
  } else {
    ctx.fillStyle = "#15161C";
    ctx.fillRect(pad, pad, imgW, imgH);
    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "center";
    ctx.font = '600 60px "Manrope", system-ui, sans-serif';
    ctx.fillText(card.fullName.slice(0, 2).toUpperCase(), W / 2, pad + imgH / 2 + 20);
  }
  ctx.restore();

  ctx.textAlign = "left";
  ctx.fillStyle = "#FFFFFF";
  ctx.font = '600 26px "Manrope", system-ui, sans-serif';
  ctx.fillText(card.fullName, pad, H - 72);

  ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
  ctx.font = '500 20px "IBM Plex Mono", monospace';
  ctx.fillText(card.handle, pad, H - 34);

  ctx.textAlign = "right";
  ctx.fillStyle = accentColor;
  ctx.font = '600 22px "IBM Plex Mono", monospace';
  ctx.fillText(card.reachLabel, W - pad, H - 34);

  ctx.restore();
}

export function Pitch3DStage({
  variant,
  creators,
  scrollProgressRef,
  accentColor,
}: Pitch3DStageProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const creatorsRef = useRef<StageCreatorCard[]>(creators);
  const cardsApiRef = useRef<((next: StageCreatorCard[]) => void) | null>(null);
  const [webglReady, setWebglReady] = useState(true);
  const [mountedReady, setMountedReady] = useState(false);

  const creatorsKey = useMemo(
    () => creators.map((c) => `${c.handle}|${c.portraitUrl}|${c.reachLabel}`).join(";;"),
    [creators],
  );

  // Update creator card portraits without tearing down the WebGLRenderer
  useEffect(() => {
    creatorsRef.current = creators;
    cardsApiRef.current?.(creators);
  }, [creatorsKey, creators]);

  // Single-init WebGL engine per (variant, accentColor)
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    let cancelled = false;
    let renderer: THREE.WebGLRenderer | null = null;
    let resizeObserver: ResizeObserver | null = null;
    let intersectionObserver: IntersectionObserver | null = null;
    let pmremGenerator: THREE.PMREMGenerator | null = null;
    let envTarget: THREE.WebGLRenderTarget | null = null;
    let rafId = 0;

    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];
    const textures: THREE.Texture[] = [];
    const activeLoadImages: HTMLImageElement[] = [];

    let removeListeners: (() => void) | null = null;

    const bootRaf = window.requestAnimationFrame(() => {
      if (cancelled) return;

      try {
        renderer = new THREE.WebGLRenderer({
          canvas,
          antialias: true,
          alpha: true,
          powerPreference: "high-performance",
        });
      } catch {
        setWebglReady(false);
        return;
      }

      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = variant === "lumina" ? 0.72 : 0.82;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      const maxAniso = renderer.capabilities.getMaxAnisotropy();

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
      camera.position.set(0, 0.12, 7.9);

      pmremGenerator = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
      scene.environment = envTarget.texture;
      scene.environmentIntensity = 0.45;
      roomEnv.dispose();

      // Moody, eye-friendly Studio Noir lighting (no harsh white blowout)
      const hemi = new THREE.HemisphereLight(0xe8ecf5, 0x0b0c10, 0.28);
      scene.add(hemi);

      const keyLight = new THREE.DirectionalLight(0xf4eee6, 1.15);
      keyLight.position.set(4.2, 6.0, 5.2);
      scene.add(keyLight);

      const brandRimLight = new THREE.DirectionalLight(new THREE.Color(accentColor), 1.55);
      brandRimLight.position.set(-4.8, 2.2, -2.2);
      scene.add(brandRimLight);

      const chromeFill = new THREE.DirectionalLight(0x9fb8e0, 0.65);
      chromeFill.position.set(3.0, -1.5, -3.5);
      scene.add(chromeFill);

      const stageGroup = new THREE.Group();
      scene.add(stageGroup);

      const heroGroup = new THREE.Group();
      stageGroup.add(heroGroup);

      // Subtle brand floor glow on #000000
      const glowTex = createBrandFloorGlowTexture(accentColor);
      textures.push(glowTex);
      const glowGeo = new THREE.PlaneGeometry(4.2, 4.2);
      const glowMat = new THREE.MeshBasicMaterial({
        map: glowTex,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      });
      geometries.push(glowGeo);
      materials.push(glowMat);
      const glowMesh = new THREE.Mesh(glowGeo, glowMat);
      glowMesh.rotation.x = -Math.PI / 2;
      glowMesh.position.y = -1.82;
      stageGroup.add(glowMesh);

      if (variant === "voltz") {
        const bodyGeo = new THREE.CylinderGeometry(0.6, 0.6, 2.38, 40, 1, true);
        geometries.push(bodyGeo);

        const labelTex = createVoltzLabelTexture(accentColor, maxAniso);
        textures.push(labelTex);

        const bumpTex = createCondensationBumpTexture();
        textures.push(bumpTex);

        const bodyMat = new THREE.MeshPhysicalMaterial({
          map: labelTex,
          bumpMap: bumpTex,
          bumpScale: 0.015,
          metalness: 0.32,
          roughness: 0.36,
          clearcoat: 0.75,
          clearcoatRoughness: 0.18,
        });
        materials.push(bodyMat);
        const canMesh = new THREE.Mesh(bodyGeo, bodyMat);
        canMesh.rotation.y = Math.PI;
        heroGroup.add(canMesh);

        // Brushed gunmetal-silver anodized aluminum (refined satin sheen, zero glare)
        const aluMat = new THREE.MeshStandardMaterial({
          color: 0x9aa0ac,
          metalness: 0.9,
          roughness: 0.26,
        });
        materials.push(aluMat);

        const shoulderPts: THREE.Vector2[] = [
          new THREE.Vector2(0.6, 1.19),
          new THREE.Vector2(0.585, 1.32),
          new THREE.Vector2(0.505, 1.54),
          new THREE.Vector2(0.525, 1.6),
          new THREE.Vector2(0.485, 1.62),
        ];
        const shoulderGeo = new THREE.LatheGeometry(shoulderPts, 40);
        geometries.push(shoulderGeo);
        heroGroup.add(new THREE.Mesh(shoulderGeo, aluMat));

        const basePts: THREE.Vector2[] = [
          new THREE.Vector2(0.0, -1.6),
          new THREE.Vector2(0.44, -1.6),
          new THREE.Vector2(0.585, -1.34),
          new THREE.Vector2(0.6, -1.19),
        ];
        const baseGeo = new THREE.LatheGeometry(basePts, 40);
        geometries.push(baseGeo);
        heroGroup.add(new THREE.Mesh(baseGeo, aluMat));

        const lidGeo = new THREE.CylinderGeometry(0.495, 0.495, 0.036, 36);
        geometries.push(lidGeo);
        const lidMesh = new THREE.Mesh(lidGeo, aluMat);
        lidMesh.position.y = 1.57;
        heroGroup.add(lidMesh);

        const rimGeo = new THREE.TorusGeometry(0.505, 0.026, 12, 36);
        geometries.push(rimGeo);
        const rimMesh = new THREE.Mesh(rimGeo, aluMat);
        rimMesh.rotation.x = Math.PI / 2;
        rimMesh.position.y = 1.6;
        heroGroup.add(rimMesh);

        const tabGeo = new THREE.TorusGeometry(0.095, 0.018, 10, 20);
        geometries.push(tabGeo);
        const tabMesh = new THREE.Mesh(tabGeo, aluMat);
        tabMesh.rotation.x = Math.PI / 2;
        tabMesh.position.set(0, 1.615, 0.1);
        heroGroup.add(tabMesh);

        const rivetGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.028, 12);
        geometries.push(rivetGeo);
        const rivetMesh = new THREE.Mesh(rivetGeo, aluMat);
        rivetMesh.position.set(0, 1.605, 0);
        heroGroup.add(rivetMesh);
      } else {
        // Lumina Skin: Smoked amber glass + espresso-gold label (single-pass render, zero glare)
        const bottlePts: THREE.Vector2[] = [
          new THREE.Vector2(0.0, -1.35),
          new THREE.Vector2(0.68, -1.35),
          new THREE.Vector2(0.74, -1.25),
          new THREE.Vector2(0.74, 0.42),
          new THREE.Vector2(0.64, 0.68),
          new THREE.Vector2(0.32, 0.86),
          new THREE.Vector2(0.32, 1.05),
        ];
        const bottleGeo = new THREE.LatheGeometry(bottlePts, 40);
        const glassMat = new THREE.MeshPhysicalMaterial({
          color: 0x9c6228,
          metalness: 0.1,
          roughness: 0.08,
          transparent: true,
          opacity: 0.44,
          clearcoat: 0.9,
          clearcoatRoughness: 0.1,
          depthWrite: false,
        });
        geometries.push(bottleGeo);
        materials.push(glassMat);
        const bottleMesh = new THREE.Mesh(bottleGeo, glassMat);
        bottleMesh.renderOrder = 2;
        heroGroup.add(bottleMesh);

        // Deep rich honey serum core
        const serumGeo = new THREE.CylinderGeometry(0.61, 0.61, 1.48, 32);
        const serumMat = new THREE.MeshStandardMaterial({
          color: 0x8c4c14,
          emissive: 0x3b1c04,
          emissiveIntensity: 0.08,
          roughness: 0.28,
          metalness: 0.08,
        });
        geometries.push(serumGeo);
        materials.push(serumMat);
        const serumMesh = new THREE.Mesh(serumGeo, serumMat);
        serumMesh.position.y = -0.45;
        heroGroup.add(serumMesh);

        // Smoked espresso-charcoal matte label
        const labelGeo = new THREE.CylinderGeometry(0.746, 0.746, 1.32, 40, 1, true);
        const luminaTex = createLuminaLabelTexture(maxAniso);
        textures.push(luminaTex);
        const labelMat = new THREE.MeshStandardMaterial({
          map: luminaTex,
          roughness: 0.78,
          metalness: 0.04,
        });
        geometries.push(labelGeo);
        materials.push(labelMat);
        const labelMesh = new THREE.Mesh(labelGeo, labelMat);
        labelMesh.position.y = -0.42;
        labelMesh.rotation.y = Math.PI;
        heroGroup.add(labelMesh);

        // Muted antique champagne gold collar
        const collarGeo = new THREE.CylinderGeometry(0.36, 0.37, 0.34, 32);
        const goldMat = new THREE.MeshStandardMaterial({
          color: 0x9c804e,
          metalness: 0.88,
          roughness: 0.28,
        });
        geometries.push(collarGeo);
        materials.push(goldMat);
        const collarMesh = new THREE.Mesh(collarGeo, goldMat);
        collarMesh.position.y = 1.02;
        heroGroup.add(collarMesh);

        // Matte obsidian-taupe dropper bulb
        const bulbPts: THREE.Vector2[] = [
          new THREE.Vector2(0.0, 1.18),
          new THREE.Vector2(0.24, 1.18),
          new THREE.Vector2(0.24, 1.62),
          new THREE.Vector2(0.18, 1.78),
          new THREE.Vector2(0.0, 1.84),
        ];
        const bulbGeo = new THREE.LatheGeometry(bulbPts, 28);
        const bulbMat = new THREE.MeshStandardMaterial({
          color: 0x24211e,
          roughness: 0.62,
          metalness: 0.04,
        });
        geometries.push(bulbGeo);
        materials.push(bulbMat);
        const bulbMesh = new THREE.Mesh(bulbGeo, bulbMat);
        heroGroup.add(bulbMesh);
      }

      // Floating 3D Studio Noir creator monoliths (fixed 4 slots updated via cardsApiRef)
      const cardsGroup = new THREE.Group();
      stageGroup.add(cardsGroup);

      const cardPaperMat = new THREE.MeshStandardMaterial({
        color: 0x15161c,
        roughness: 0.42,
        metalness: 0.22,
      });
      materials.push(cardPaperMat);

      const cardGeo = new THREE.BoxGeometry(0.72, 0.92, 0.02);
      geometries.push(cardGeo);

      const cardSlots: {
        mesh: THREE.Mesh;
        canvas: HTMLCanvasElement;
        texture: THREE.CanvasTexture;
      }[] = [];

      for (let i = 0; i < 4; i++) {
        const cardCanvas = document.createElement("canvas");
        cardCanvas.width = 300;
        cardCanvas.height = 384;

        const cardTex = new THREE.CanvasTexture(cardCanvas);
        cardTex.colorSpace = THREE.SRGBColorSpace;
        cardTex.anisotropy = Math.min(4, maxAniso);
        textures.push(cardTex);

        const frontMat = new THREE.MeshStandardMaterial({
          map: cardTex,
          roughness: 0.4,
          metalness: 0.12,
        });
        materials.push(frontMat);

        const mats = [
          cardPaperMat,
          cardPaperMat,
          cardPaperMat,
          cardPaperMat,
          frontMat,
          cardPaperMat,
        ];
        const mesh = new THREE.Mesh(cardGeo, mats);
        mesh.visible = false;
        cardsGroup.add(mesh);
        cardSlots.push({ mesh, canvas: cardCanvas, texture: cardTex });
      }

      const populateCards = (list: StageCreatorCard[]) => {
        for (let i = 0; i < cardSlots.length; i++) {
          const slot = cardSlots[i];
          const data = list[i];
          if (!data) {
            slot.mesh.visible = false;
            continue;
          }
          slot.mesh.visible = true;
          drawCreatorCardCanvas(slot.canvas, data, accentColor, null);
          slot.texture.needsUpdate = true;

          const img = new window.Image();
          img.crossOrigin = "anonymous";
          img.onload = () => {
            if (cancelled) return;
            drawCreatorCardCanvas(slot.canvas, data, accentColor, img);
            slot.texture.needsUpdate = true;
          };
          img.src = data.portraitUrl;
          activeLoadImages.push(img);
        }
      };

      cardsApiRef.current = populateCards;
      populateCards(creatorsRef.current);

      let targetHoverX = 0;
      let targetHoverY = 0;
      let currentHoverX = 0;
      let currentHoverY = 0;
      let dragSpinY = 0;
      let dragVelocityY = 0;
      let isDragging = false;
      let lastPointerX = 0;
      let lastDragReleaseMs = 0;
      let lastFrameMs = performance.now();
      let isDesktop = container.clientWidth >= 1024;
      let isInView = true;

      const handleResize = () => {
        if (!renderer) return;
        const w = Math.max(1, container.clientWidth);
        const h = Math.max(1, container.clientHeight);
        isDesktop = w >= 1024;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
      };

      resizeObserver = new ResizeObserver(handleResize);
      resizeObserver.observe(container);
      handleResize();

      const onPointerMove = (e: PointerEvent) => {
        const rect = container.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
        const ny = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
        targetHoverY = nx * 0.45;
        targetHoverX = ny * 0.22;

        if (isDragging) {
          const dx = e.clientX - lastPointerX;
          lastPointerX = e.clientX;
          const delta = dx * 0.012;
          dragSpinY += delta;
          dragVelocityY = delta;
        }
      };

      const onPointerDown = (e: PointerEvent) => {
        if (e.button !== 0) return;
        isDragging = true;
        lastPointerX = e.clientX;
        dragVelocityY = 0;
        canvas.setPointerCapture(e.pointerId);
      };

      const onPointerUp = (e: PointerEvent) => {
        if (!isDragging) return;
        isDragging = false;
        lastDragReleaseMs = performance.now();
        if (canvas.hasPointerCapture(e.pointerId)) {
          canvas.releasePointerCapture(e.pointerId);
        }
      };

      const onPointerLeave = () => {
        targetHoverX = 0;
        targetHoverY = 0;
        if (isDragging) {
          isDragging = false;
          lastDragReleaseMs = performance.now();
        }
      };

      window.addEventListener("pointermove", onPointerMove, { passive: true });
      canvas.addEventListener("pointerdown", onPointerDown);
      canvas.addEventListener("pointerup", onPointerUp);
      canvas.addEventListener("pointercancel", onPointerUp);
      container.addEventListener("pointerleave", onPointerLeave);

      removeListeners = () => {
        window.removeEventListener("pointermove", onPointerMove);
        canvas.removeEventListener("pointerdown", onPointerDown);
        canvas.removeEventListener("pointerup", onPointerUp);
        canvas.removeEventListener("pointercancel", onPointerUp);
        container.removeEventListener("pointerleave", onPointerLeave);
      };

      const startTimeMs = performance.now();
      const baseCardAngles = [-2.2, -1.55, 1.35, 2.05];
      const baseCardHeights = [0.76, -0.56, 0.82, -0.5];
      let firstFrameRendered = false;

      const animate = () => {
        if (cancelled || !renderer || !isInView) {
          rafId = 0;
          return;
        }
        rafId = window.requestAnimationFrame(animate);
        const nowMs = performance.now();
        const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastFrameMs) * 0.001));
        lastFrameMs = nowMs;
        const t = (nowMs - startTimeMs) * 0.001;
        const p = THREE.MathUtils.clamp(scrollProgressRef.current, 0, 1);

        currentHoverX = THREE.MathUtils.lerp(currentHoverX, targetHoverX, 0.075);
        currentHoverY = THREE.MathUtils.lerp(currentHoverY, targetHoverY, 0.075);
        if (!isDragging) {
          dragSpinY += dragVelocityY;
          dragVelocityY *= Math.pow(0.92, dt * 60);
          if (Math.abs(dragVelocityY) < 0.0005) {
            dragVelocityY = 0;
          }

          // Wrap into (-PI, PI] so float-back always takes the shortest arc to face the brand forward
          const TWO_PI = Math.PI * 2;
          dragSpinY = ((((dragSpinY + Math.PI) % TWO_PI) + TWO_PI) % TWO_PI) - Math.PI;

          const idleSec = (nowMs - lastDragReleaseMs) * 0.001;
          if (idleSec > 0.65 && Math.abs(dragVelocityY) < 0.012) {
            const returnAlpha = 1 - Math.exp(-dt * 1.85);
            dragSpinY = THREE.MathUtils.lerp(dragSpinY, 0, returnAlpha);
            if (Math.abs(dragSpinY) < 0.001) {
              dragSpinY = 0;
            }
          }
        }

        const targetStageX = isDesktop ? -1.95 : 0;
        const targetStageY = isDesktop ? 0.08 : 1.38;
        stageGroup.position.x = THREE.MathUtils.lerp(stageGroup.position.x, targetStageX, 0.08);
        stageGroup.position.y = THREE.MathUtils.lerp(stageGroup.position.y, targetStageY, 0.08);

        let targetCamZ = isDesktop ? 7.9 : 10.6;
        let targetCamY = 0.1;
        if (p <= 0.5) {
          const k = p / 0.5;
          targetCamZ = THREE.MathUtils.lerp(isDesktop ? 7.9 : 10.6, isDesktop ? 6.0 : 8.5, k);
          targetCamY = THREE.MathUtils.lerp(0.1, 0.32, k);
        } else {
          const k = (p - 0.5) / 0.5;
          targetCamZ = THREE.MathUtils.lerp(isDesktop ? 6.0 : 8.5, isDesktop ? 8.2 : 11.0, k);
          targetCamY = THREE.MathUtils.lerp(0.32, 0.2, k);
        }
        camera.position.z = THREE.MathUtils.lerp(camera.position.z, targetCamZ, 0.08);
        camera.position.y = THREE.MathUtils.lerp(camera.position.y, targetCamY, 0.08);

        heroGroup.position.y = Math.sin(t * 1.45) * 0.05;
        heroGroup.rotation.y = currentHoverY + dragSpinY + Math.sin(t * 0.45) * 0.07 + p * 0.45;
        heroGroup.rotation.x = currentHoverX * 0.58 - 0.04 + p * 0.09;
        heroGroup.rotation.z = Math.sin(t * 0.9) * 0.02;

        const fanFactor = THREE.MathUtils.smoothstep(p, 0.48, 0.96);
        const tuckFactor = 1 - THREE.MathUtils.smoothstep(p, 0.12, 0.45) + fanFactor;

        for (let i = 0; i < cardSlots.length; i++) {
          const mesh = cardSlots[i].mesh;
          if (!mesh.visible) continue;
          const angle = baseCardAngles[i] + p * 0.28 + currentHoverY * 0.28;
          const radius = THREE.MathUtils.lerp(1.42, 2.02, fanFactor);
          const y = baseCardHeights[i] + Math.sin(t * 1.2 + i * 1.4) * 0.06 + fanFactor * 0.08;
          const z = Math.cos(angle) * radius - (1 - fanFactor) * 0.85;
          const rawX = Math.sin(angle) * radius * (isDesktop ? 0.84 : 0.76);
          const x = isDesktop ? Math.min(rawX, 0.92) : rawX;

          mesh.position.set(x, y, z);
          mesh.rotation.y = Math.sin(angle) * -0.45 + currentHoverY * 0.25;
          mesh.rotation.x = currentHoverX * 0.35 + (i % 2 === 0 ? -0.06 : 0.06);
          mesh.rotation.z = (i % 2 === 0 ? -0.07 : 0.07) + Math.cos(t + i) * 0.02;
          const cardScale = THREE.MathUtils.clamp(0.74 + tuckFactor * 0.18, 0.55, 1.0);
          mesh.scale.setScalar(cardScale);
        }

        renderer.render(scene, camera);
        if (!firstFrameRendered) {
          firstFrameRendered = true;
          setMountedReady(true);
        }
      };

      intersectionObserver = new IntersectionObserver(
        (entries) => {
          const visible = entries.some((entry) => entry.isIntersecting);
          isInView = visible;
          if (visible && rafId === 0 && !cancelled) {
            animate();
          }
        },
        { threshold: 0.01 },
      );
      intersectionObserver.observe(container);

      animate();
    });

    return () => {
      cancelled = true;
      cardsApiRef.current = null;
      window.cancelAnimationFrame(bootRaf);
      window.cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      removeListeners?.();
      for (const img of activeLoadImages) {
        img.onload = null;
      }
      for (const geo of geometries) geo.dispose();
      for (const mat of materials) mat.dispose();
      for (const tex of textures) tex.dispose();
      envTarget?.dispose();
      pmremGenerator?.dispose();
      renderer?.dispose();
    };
  }, [variant, accentColor, scrollProgressRef]);

  if (!webglReady) {
    return null;
  }

  return (
    <div
      ref={containerRef}
      className={`relative h-full w-full select-none transition-opacity duration-500 ${
        mountedReady ? "opacity-100" : "opacity-0"
      }`}
    >
      <canvas
        ref={canvasRef}
        aria-label={`Scenă 3D interactivă ${variant === "voltz" ? "VOLTZ Zero" : "Lumina Serum"}`}
        className="h-full w-full touch-pan-y cursor-grab active:cursor-grabbing"
      />
    </div>
  );
}
