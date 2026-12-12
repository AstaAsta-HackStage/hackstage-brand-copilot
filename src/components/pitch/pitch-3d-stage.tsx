"use client";

import { useEffect, useRef, useState } from "react";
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
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const col = new THREE.Color(accentColor);
    const r = Math.round(col.r * 255);
    const g = Math.round(col.g * 255);
    const b = Math.round(col.b * 255);
    const grad = ctx.createRadialGradient(128, 128, 8, 128, 128, 124);
    grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.34)`);
    grad.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, 0.12)`);
    grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createVoltzLabelTexture(accentColor: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    // Deep matte obsidian-carbon aluminum wrap
    const baseGrad = ctx.createLinearGradient(0, 0, 2048, 1024);
    baseGrad.addColorStop(0, "#0B0E16");
    baseGrad.addColorStop(0.42, "#141926");
    baseGrad.addColorStop(0.5, "#1C2233");
    baseGrad.addColorStop(0.58, "#121723");
    baseGrad.addColorStop(1, "#0B0E16");
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, 2048, 1024);

    // Ultra-fine brushed horizontal metal micro-grain
    ctx.fillStyle = "rgba(255,255,255,0.018)";
    for (let y = 0; y < 1024; y += 5) {
      ctx.fillRect(0, y, 2048, 1);
    }

    // Soft cobalt-to-champagne studio aura behind front emblem (u=0.5 -> x=1024)
    const aura = ctx.createRadialGradient(1024, 410, 30, 1024, 410, 390);
    aura.addColorStop(0, "rgba(37, 99, 235, 0.42)");
    aura.addColorStop(0.45, "rgba(229, 198, 142, 0.16)");
    aura.addColorStop(1, "rgba(11, 14, 22, 0)");
    ctx.fillStyle = aura;
    ctx.fillRect(540, 40, 968, 760);

    // Subtle champagne edge pinstripes
    ctx.fillStyle = "rgba(229, 198, 142, 0.72)";
    ctx.fillRect(0, 18, 2048, 6);
    ctx.fillRect(0, 1000, 2048, 6);

    // Dual-facet beveled metallic lightning emblem (left light gold, right burnished gold)
    ctx.save();
    ctx.translate(1024, 385);

    // Left bright champagne facet
    const leftFacet = ctx.createLinearGradient(-110, -210, 20, 210);
    leftFacet.addColorStop(0, "#FFF6DE");
    leftFacet.addColorStop(0.65, "#E8CB92");
    leftFacet.addColorStop(1, "#C69B54");
    ctx.fillStyle = leftFacet;
    ctx.beginPath();
    ctx.moveTo(24, -210);
    ctx.lineTo(-108, 18);
    ctx.lineTo(-8, 18);
    ctx.lineTo(-34, 210);
    ctx.lineTo(12, -14);
    ctx.closePath();
    ctx.fill();

    // Right shaded burnished facet for crisp 3D relief
    const rightFacet = ctx.createLinearGradient(0, -180, 110, 210);
    rightFacet.addColorStop(0, "#D4AD64");
    rightFacet.addColorStop(0.55, "#A97D38");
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

    // Crisp rim gleam
    ctx.strokeStyle = "rgba(255, 248, 230, 0.55)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(24, -210);
    ctx.lineTo(-108, 18);
    ctx.lineTo(-8, 18);
    ctx.stroke();
    ctx.restore();

    // Architectural cobalt hairline bar beneath emblem
    ctx.fillStyle = accentColor;
    ctx.fillRect(964, 636, 120, 4);

    // Crisp geometric sans-serif VOLTZ wordmark
    ctx.textAlign = "center";
    ctx.fillStyle = "#F7F4EE";
    ctx.font = '800 112px "Space Grotesk", "Inter", system-ui, sans-serif';
    ctx.fillText("VOLTZ", 1024, 755);

    // Pill-framed ZERO badge in champagne gold
    const pillW = 166;
    const pillH = 44;
    const pillX = 1024 - pillW / 2;
    const pillY = 784;
    ctx.strokeStyle = "#E5C68E";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(pillX, pillY, pillW, pillH, 22);
    ctx.stroke();

    ctx.fillStyle = "#E5C68E";
    ctx.font = '700 24px "Space Grotesk", "Inter", system-ui, sans-serif';
    ctx.fillText("Z E R O", 1024, 815);

    // Minimal sub-line
    ctx.fillStyle = "rgba(247, 244, 238, 0.58)";
    ctx.font = '500 21px "Space Mono", ui-monospace, monospace';
    ctx.fillText("0% ZAHĂR · CLEAN FOCUS · 330 ML", 1024, 882);

    // Compact back-of-can specs + minimal barcode
    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(247,244,238,0.68)";
    ctx.font = '600 22px "Space Mono", ui-monospace, monospace';
    ctx.fillText("ZERO ZAHĂR · 0 KCAL", 150, 330);
    ctx.fillStyle = "rgba(247,244,238,0.42)";
    ctx.font = '400 19px "Space Mono", ui-monospace, monospace';
    ctx.fillText("ELECTROLIȚI + B-COMPLEX", 150, 372);
    ctx.fillText("VERIFICAT ANPC #PARTENERIAT", 150, 408);

    ctx.fillStyle = "rgba(247,244,238,0.72)";
    for (let i = 0; i < 24; i++) {
      const w = i % 3 === 0 ? 6 : i % 2 === 0 ? 3 : 4;
      ctx.fillRect(150 + i * 10, 560, w, 108);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function createCondensationBumpTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#7F7F7F";
    ctx.fillRect(0, 0, 1024, 1024);

    // Deterministic organic water droplets for specular condensation highlights
    let seed = 4219;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < 480; i++) {
      const x = rand() * 1024;
      const y = rand() * 1024;
      const r = 2.5 + rand() * 9.5;
      const grad = ctx.createRadialGradient(x - r * 0.25, y - r * 0.25, 0.5, x, y, r);
      grad.addColorStop(0, "#FFFFFF");
      grad.addColorStop(0.65, "#C8C8C8");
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

function createLuminaLabelTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#F8F3EA";
    ctx.fillRect(0, 0, 2048, 1024);

    // Warm paper border rules
    ctx.strokeStyle = "#C6A87D";
    ctx.lineWidth = 6;
    ctx.strokeRect(48, 64, 1952, 896);

    ctx.textAlign = "center";
    ctx.fillStyle = "#181614";
    ctx.font = "600 116px Georgia, serif";
    ctx.fillText("LUMINA", 1024, 420);

    ctx.fillStyle = "#9C7A49";
    ctx.font = "600 36px monospace";
    ctx.fillText("GLOW SERUM · SPF 50+", 1024, 515);

    ctx.fillStyle = "#524C44";
    ctx.font = "400 28px Georgia, serif";
    ctx.fillText("Niacinamide 5% · Invisible Urban Defense", 1024, 625);

    ctx.fillStyle = "#8C8478";
    ctx.font = "500 24px monospace";
    ctx.fillText("30 ML · CLEAN SKINCARE RO", 1024, 795);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function drawPolaroidCanvas(
  canvas: HTMLCanvasElement,
  card: StageCreatorCard,
  accentColor: string,
  img?: HTMLImageElement | null,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const W = canvas.width;
  const H = canvas.height;

  // Studio Noir obsidian monolith card (#0B0C10 surface + crisp hairline)
  ctx.fillStyle = "#0B0C10";
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.18)";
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

  // Crisp Studio Noir caption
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
}

export function Pitch3DStage({
  variant,
  creators,
  scrollProgressRef,
  accentColor,
}: Pitch3DStageProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [webglReady, setWebglReady] = useState(true);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      const id = window.requestAnimationFrame(() => setWebglReady(false));
      return () => window.cancelAnimationFrame(id);
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
    camera.position.set(0, 0.12, 5.8);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();

    // Studio Noir lighting: sharp overhead key + agency-accent --brand rim + chrome fill
    const hemi = new THREE.HemisphereLight(0xffffff, 0x15161c, 0.58);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
    keyLight.position.set(4.2, 6.0, 5.2);
    scene.add(keyLight);

    const brandRimLight = new THREE.DirectionalLight(new THREE.Color(accentColor), 2.8);
    brandRimLight.position.set(-4.8, 2.2, -2.2);
    scene.add(brandRimLight);

    const chromeFill = new THREE.DirectionalLight(0xdce8ff, 1.4);
    chromeFill.position.set(3.0, -1.5, -3.5);
    scene.add(chromeFill);

    const stageGroup = new THREE.Group();
    scene.add(stageGroup);

    const heroGroup = new THREE.Group();
    stageGroup.add(heroGroup);

    // Track geometries/materials/textures for clean disposal
    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];
    const textures: THREE.Texture[] = [];

    // Subtle brand-colored studio floor glow on #000000
    const glowTex = createBrandFloorGlowTexture(accentColor);
    textures.push(glowTex);
    const glowGeo = new THREE.PlaneGeometry(4.2, 4.2);
    const glowMat = new THREE.MeshBasicMaterial({
      map: glowTex,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    geometries.push(glowGeo);
    materials.push(glowMat);
    const glowMesh = new THREE.Mesh(glowGeo, glowMat);
    glowMesh.rotation.x = -Math.PI / 2;
    glowMesh.position.y = -1.82;
    stageGroup.add(glowMesh);

    if (variant === "voltz") {
      // Sculpted 330ml slim energy beverage can: sleek r=0.60 cylinder wrap + anodized aluminum caps
      const bodyGeo = new THREE.CylinderGeometry(0.6, 0.6, 2.38, 64, 1, true);
      geometries.push(bodyGeo);

      const labelTex = createVoltzLabelTexture(accentColor);
      textures.push(labelTex);

      const bumpTex = createCondensationBumpTexture();
      textures.push(bumpTex);

      const bodyMat = new THREE.MeshPhysicalMaterial({
        map: labelTex,
        bumpMap: bumpTex,
        bumpScale: 0.016,
        metalness: 0.34,
        roughness: 0.3,
        clearcoat: 0.92,
        clearcoatRoughness: 0.12,
      });
      materials.push(bodyMat);
      const canMesh = new THREE.Mesh(bodyGeo, bodyMat);
      canMesh.rotation.y = Math.PI;
      heroGroup.add(canMesh);

      const aluMat = new THREE.MeshStandardMaterial({
        color: 0xdce0e8,
        metalness: 0.95,
        roughness: 0.16,
      });
      materials.push(aluMat);

      // Brushed anodized aluminum tapered shoulder & base
      const shoulderPts: THREE.Vector2[] = [
        new THREE.Vector2(0.6, 1.19),
        new THREE.Vector2(0.585, 1.32),
        new THREE.Vector2(0.505, 1.54),
        new THREE.Vector2(0.525, 1.6),
        new THREE.Vector2(0.485, 1.62),
      ];
      const shoulderGeo = new THREE.LatheGeometry(shoulderPts, 56);
      geometries.push(shoulderGeo);
      heroGroup.add(new THREE.Mesh(shoulderGeo, aluMat));

      const basePts: THREE.Vector2[] = [
        new THREE.Vector2(0.0, -1.6),
        new THREE.Vector2(0.44, -1.6),
        new THREE.Vector2(0.585, -1.34),
        new THREE.Vector2(0.6, -1.19),
      ];
      const baseGeo = new THREE.LatheGeometry(basePts, 56);
      geometries.push(baseGeo);
      heroGroup.add(new THREE.Mesh(baseGeo, aluMat));

      // Concave recessed lid disc + rolled rim + 3D pull-tab
      const lidGeo = new THREE.CylinderGeometry(0.495, 0.495, 0.036, 48);
      geometries.push(lidGeo);
      const lidMesh = new THREE.Mesh(lidGeo, aluMat);
      lidMesh.position.y = 1.57;
      heroGroup.add(lidMesh);

      const rimGeo = new THREE.TorusGeometry(0.505, 0.026, 16, 48);
      geometries.push(rimGeo);
      const rimMesh = new THREE.Mesh(rimGeo, aluMat);
      rimMesh.rotation.x = Math.PI / 2;
      rimMesh.position.y = 1.6;
      heroGroup.add(rimMesh);

      const tabGeo = new THREE.TorusGeometry(0.095, 0.018, 12, 24);
      geometries.push(tabGeo);
      const tabMesh = new THREE.Mesh(tabGeo, aluMat);
      tabMesh.rotation.x = Math.PI / 2;
      tabMesh.position.set(0, 1.615, 0.1);
      heroGroup.add(tabMesh);

      const rivetGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.028, 16);
      geometries.push(rivetGeo);
      const rivetMesh = new THREE.Mesh(rivetGeo, aluMat);
      rivetMesh.position.set(0, 1.605, 0);
      heroGroup.add(rivetMesh);
    } else {
      // Lumina Skin: Sculpted amber refractive glass dropper bottle
      const bottlePts: THREE.Vector2[] = [
        new THREE.Vector2(0.0, -1.35),
        new THREE.Vector2(0.68, -1.35),
        new THREE.Vector2(0.74, -1.25),
        new THREE.Vector2(0.74, 0.42),
        new THREE.Vector2(0.64, 0.68),
        new THREE.Vector2(0.32, 0.86),
        new THREE.Vector2(0.32, 1.05),
      ];
      const bottleGeo = new THREE.LatheGeometry(bottlePts, 56);
      const glassMat = new THREE.MeshPhysicalMaterial({
        color: 0xf3c88b,
        metalness: 0.02,
        roughness: 0.08,
        transmission: 0.78,
        thickness: 1.2,
        ior: 1.5,
        clearcoat: 1.0,
      });
      geometries.push(bottleGeo);
      materials.push(glassMat);
      const bottleMesh = new THREE.Mesh(bottleGeo, glassMat);
      heroGroup.add(bottleMesh);

      // Inner warm glowing serum cylinder
      const serumGeo = new THREE.CylinderGeometry(0.61, 0.61, 1.48, 40);
      const serumMat = new THREE.MeshStandardMaterial({
        color: 0xd98a32,
        emissive: 0x5c3108,
        emissiveIntensity: 0.25,
        roughness: 0.25,
        metalness: 0.1,
      });
      geometries.push(serumGeo);
      materials.push(serumMat);
      const serumMesh = new THREE.Mesh(serumGeo, serumMat);
      serumMesh.position.y = -0.45;
      heroGroup.add(serumMesh);

      // Matte alabaster editorial label wrap
      const labelGeo = new THREE.CylinderGeometry(0.746, 0.746, 1.32, 48, 1, true);
      const luminaTex = createLuminaLabelTexture();
      textures.push(luminaTex);
      const labelMat = new THREE.MeshStandardMaterial({
        map: luminaTex,
        roughness: 0.72,
        metalness: 0.04,
      });
      geometries.push(labelGeo);
      materials.push(labelMat);
      const labelMesh = new THREE.Mesh(labelGeo, labelMat);
      labelMesh.position.y = -0.42;
      labelMesh.rotation.y = Math.PI;
      heroGroup.add(labelMesh);

      // Champagne gold collar
      const collarGeo = new THREE.CylinderGeometry(0.36, 0.37, 0.34, 40);
      const goldMat = new THREE.MeshStandardMaterial({
        color: 0xd9ba82,
        metalness: 0.9,
        roughness: 0.22,
      });
      geometries.push(collarGeo);
      materials.push(goldMat);
      const collarMesh = new THREE.Mesh(collarGeo, goldMat);
      collarMesh.position.y = 1.02;
      heroGroup.add(collarMesh);

      // Matte ivory silicone dropper bulb
      const bulbPts: THREE.Vector2[] = [
        new THREE.Vector2(0.0, 1.18),
        new THREE.Vector2(0.24, 1.18),
        new THREE.Vector2(0.24, 1.62),
        new THREE.Vector2(0.18, 1.78),
        new THREE.Vector2(0.0, 1.84),
      ];
      const bulbGeo = new THREE.LatheGeometry(bulbPts, 36);
      const bulbMat = new THREE.MeshStandardMaterial({
        color: 0xf5efe6,
        roughness: 0.55,
        metalness: 0.04,
      });
      geometries.push(bulbGeo);
      materials.push(bulbMat);
      const bulbMesh = new THREE.Mesh(bulbGeo, bulbMat);
      heroGroup.add(bulbMesh);
    }

    // Floating 3D Creator Polaroids orbiting around the product
    const cardsGroup = new THREE.Group();
    stageGroup.add(cardsGroup);

    const cardCount = Math.min(4, creators.length);
    const cardMeshes: THREE.Mesh[] = [];
    const cardPaperMat = new THREE.MeshStandardMaterial({
      color: 0x15161c,
      roughness: 0.4,
      metalness: 0.25,
    });
    materials.push(cardPaperMat);

    const cardGeo = new THREE.BoxGeometry(0.72, 0.92, 0.02);
    geometries.push(cardGeo);

    const activeLoadImages: HTMLImageElement[] = [];

    for (let i = 0; i < cardCount; i++) {
      const cardData = creators[i];
      const cardCanvas = document.createElement("canvas");
      cardCanvas.width = 420;
      cardCanvas.height = 540;
      drawPolaroidCanvas(cardCanvas, cardData, accentColor, null);

      const cardTex = new THREE.CanvasTexture(cardCanvas);
      cardTex.colorSpace = THREE.SRGBColorSpace;
      cardTex.anisotropy = 4;
      textures.push(cardTex);

      const frontMat = new THREE.MeshStandardMaterial({
        map: cardTex,
        roughness: 0.36,
        metalness: 0.14,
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
      cardsGroup.add(mesh);
      cardMeshes.push(mesh);

      const img = new window.Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        drawPolaroidCanvas(cardCanvas, cardData, accentColor, img);
        cardTex.needsUpdate = true;
      };
      img.src = cardData.portraitUrl;
      activeLoadImages.push(img);
    }

    // Interactive state: pointer tilt + drag-to-spin 360° with momentum
    let targetHoverX = 0;
    let targetHoverY = 0;
    let currentHoverX = 0;
    let currentHoverY = 0;
    let dragSpinY = 0;
    let dragVelocityY = 0;
    let isDragging = false;
    let lastPointerX = 0;
    let isDesktop = container.clientWidth >= 1024;

    const handleResize = () => {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      isDesktop = w >= 1024;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };

    const resizeObserver = new ResizeObserver(handleResize);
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
      if (canvas.hasPointerCapture(e.pointerId)) {
        canvas.releasePointerCapture(e.pointerId);
      }
    };

    const onPointerLeave = () => {
      targetHoverX = 0;
      targetHoverY = 0;
      isDragging = false;
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointercancel", onPointerUp);
    container.addEventListener("pointerleave", onPointerLeave);

    const startTimeMs = performance.now();
    let rafId = 0;

    const baseCardAngles = [-2.2, -1.55, 1.35, 2.05];
    const baseCardHeights = [0.76, -0.56, 0.82, -0.5];

    const animate = () => {
      rafId = window.requestAnimationFrame(animate);
      const t = (performance.now() - startTimeMs) * 0.001;
      const p = THREE.MathUtils.clamp(scrollProgressRef.current, 0, 1);

      // Spring smooth pointer tracking + drag momentum
      currentHoverX = THREE.MathUtils.lerp(currentHoverX, targetHoverX, 0.075);
      currentHoverY = THREE.MathUtils.lerp(currentHoverY, targetHoverY, 0.075);
      if (!isDragging) {
        dragSpinY += dragVelocityY;
        dragVelocityY *= 0.93;
      }

      // Responsive layout anchoring (generous zoom-out breathing room on desktop & top half on mobile)
      const targetStageX = isDesktop ? -1.75 : 0;
      const targetStageY = isDesktop ? 0.08 : 1.38;
      stageGroup.position.x = THREE.MathUtils.lerp(stageGroup.position.x, targetStageX, 0.08);
      stageGroup.position.y = THREE.MathUtils.lerp(stageGroup.position.y, targetStageY, 0.08);

      // Scroll-driven 3D camera orbit (Chapter 01 zoomed-out full view -> Chapter 02 macro -> Chapter 03 wide halo)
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

      // Gentle alive levitation + subtle rotation driven by cursor & scroll
      heroGroup.position.y = Math.sin(t * 1.45) * 0.05;
      heroGroup.rotation.y = currentHoverY + dragSpinY + Math.sin(t * 0.45) * 0.07 + p * 0.45;
      heroGroup.rotation.x = currentHoverX * 0.58 - 0.04 + p * 0.09;
      heroGroup.rotation.z = Math.sin(t * 0.9) * 0.02;

      // Polaroids expand gracefully outward in Chapter 03 while staying clear of right-hand headline
      const fanFactor = THREE.MathUtils.smoothstep(p, 0.48, 0.96);
      const tuckFactor = 1 - THREE.MathUtils.smoothstep(p, 0.12, 0.45) + fanFactor;

      for (let i = 0; i < cardMeshes.length; i++) {
        const mesh = cardMeshes[i];
        const angle = baseCardAngles[i] + p * 0.28 + currentHoverY * 0.28;
        const radius = THREE.MathUtils.lerp(1.42, 2.02, fanFactor);
        const y = baseCardHeights[i] + Math.sin(t * 1.2 + i * 1.4) * 0.06 + fanFactor * 0.08;
        const z = Math.cos(angle) * radius - (1 - fanFactor) * 0.85;
        const rawX = Math.sin(angle) * radius * (isDesktop ? 0.88 : 0.76);
        const x = isDesktop ? Math.min(rawX, 1.48) : rawX;

        mesh.position.set(x, y, z);
        mesh.rotation.y = Math.sin(angle) * -0.45 + currentHoverY * 0.25;
        mesh.rotation.x = currentHoverX * 0.35 + (i % 2 === 0 ? -0.06 : 0.06);
        mesh.rotation.z = (i % 2 === 0 ? -0.07 : 0.07) + Math.cos(t + i) * 0.02;
        const cardScale = THREE.MathUtils.clamp(0.74 + tuckFactor * 0.18, 0.55, 1.0);
        mesh.scale.setScalar(cardScale);
      }

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      window.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerUp);
      container.removeEventListener("pointerleave", onPointerLeave);
      for (const img of activeLoadImages) {
        img.onload = null;
      }
      for (const geo of geometries) geo.dispose();
      for (const mat of materials) mat.dispose();
      for (const tex of textures) tex.dispose();
      envTarget.dispose();
      pmremGenerator.dispose();
      renderer.dispose();
    };
  }, [variant, creators, scrollProgressRef, accentColor]);

  if (!webglReady) {
    return null;
  }

  return (
    <div ref={containerRef} className="relative h-full w-full select-none">
      <canvas
        ref={canvasRef}
        aria-label={`Scenă 3D interactivă ${variant === "voltz" ? "VOLTZ Zero" : "Lumina Serum"}`}
        className="h-full w-full touch-pan-y cursor-grab active:cursor-grabbing"
      />
    </div>
  );
}
