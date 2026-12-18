import * as THREE from 'three';
import { ABJAD_SYMBOLS, ARABIC_DIAL_NUMERALS, type MetalFinish } from '../types/puzzle';

export interface FinishPalette {
  lidBase: string;
  lidAccent: string;
  lidEdge: string;
  inlayPrimary: string;
  inlaySecondary: string;
  bodyColor: number;
  lidColor: number;
  outerRingColor: number;
  innerRingColor: number;
  trimColor: number;
  rivetColor: number;
  roughnessBase: number;
  metalnessBase: number;
  outerTint: [string, string, string];
  innerTint: [string, string, string];
  outerGlyph: string;
  innerGlyph: string;
}

export const FINISH_PALETTES: Record<MetalFinish, FinishPalette> = {
  brass: {
    lidBase: '#6f4b1d',
    lidAccent: '#9b6b28',
    lidEdge: '#3b240b',
    inlayPrimary: '#e2e8f0',
    inlaySecondary: '#c96f3b',
    bodyColor: 0x8d6127,
    lidColor: 0xa67633,
    outerRingColor: 0x9b6e2c,
    innerRingColor: 0xd9a84e,
    trimColor: 0xd8dee6,
    rivetColor: 0xe6bf6e,
    roughnessBase: 0.28,
    metalnessBase: 0.9,
    outerTint: ['#b5853b', '#6d481b', '#382209'],
    innerTint: ['#e8c374', '#9e6c28', '#4d300f'],
    outerGlyph: '#f8fafc',
    innerGlyph: '#fff3c4',
  },
  bronze: {
    lidBase: '#4d3221',
    lidAccent: '#784c31',
    lidEdge: '#27170e',
    inlayPrimary: '#d7b48a',
    inlaySecondary: '#5aa79f',
    bodyColor: 0x5c3c27,
    lidColor: 0x6f482e,
    outerRingColor: 0x66432d,
    innerRingColor: 0xa8764a,
    trimColor: 0x5aa79f,
    rivetColor: 0xc99662,
    roughnessBase: 0.36,
    metalnessBase: 0.85,
    outerTint: ['#8a5b3c', '#523421', '#26160d'],
    innerTint: ['#c79263', '#784b2c', '#3b2313'],
    outerGlyph: '#f5e6d3',
    innerGlyph: '#fde9b8',
  },
  silver: {
    lidBase: '#4f5966',
    lidAccent: '#788494',
    lidEdge: '#262c36',
    inlayPrimary: '#f0cb75',
    inlaySecondary: '#cbd5e1',
    bodyColor: 0x697482,
    lidColor: 0x808c9c,
    outerRingColor: 0x737e8d,
    innerRingColor: 0xc8a24f,
    trimColor: 0xf0cb75,
    rivetColor: 0xe2e8f0,
    roughnessBase: 0.22,
    metalnessBase: 0.94,
    outerTint: ['#9aa5b4', '#56606e', '#282f38'],
    innerTint: ['#f0d186', '#9b7630', '#4a3512'],
    outerGlyph: '#ffffff',
    innerGlyph: '#fff7db',
  },
};

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function drawEightPointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  rotation = 0,
) {
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = rotation + (i * Math.PI) / 8;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawGirihBand(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  stroke: string,
  count: number,
) {
  ctx.save();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = Math.max(1.5, height * 0.08);
  const step = width / count;
  for (let i = 0; i < count; i++) {
    const cx = x + step * (i + 0.5);
    const cy = y + height / 2;
    const r = Math.min(step, height) * 0.36;
    drawEightPointStar(ctx, cx, cy, r, r * 0.45);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.22, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function applyHammeredNoise(
  ctx: CanvasRenderingContext2D,
  bumpCtx: CanvasRenderingContext2D,
  roughCtx: CanvasRenderingContext2D,
  width: number,
  height: number,
  seed: number,
  density = 900,
) {
  const rand = seededRandom(seed);
  for (let i = 0; i < density; i++) {
    const x = rand() * width;
    const y = rand() * height;
    const r = 4 + rand() * 14;
    const bright = rand() > 0.5;

    ctx.fillStyle = bright ? 'rgba(255,245,210,0.032)' : 'rgba(18,10,4,0.045)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    const bVal = bright ? 152 : 108;
    bumpCtx.fillStyle = `rgba(${bVal},${bVal},${bVal},0.16)`;
    bumpCtx.beginPath();
    bumpCtx.arc(x, y, r, 0, Math.PI * 2);
    bumpCtx.fill();

    const rVal = bright ? 72 : 138;
    roughCtx.fillStyle = `rgba(${rVal},${rVal},${rVal},0.18)`;
    roughCtx.beginPath();
    roughCtx.arc(x, y, r, 0, Math.PI * 2);
    roughCtx.fill();
  }
}

export interface MaterialTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

export function createSeljukLidTextures(
  finish: MetalFinish,
  maxAnisotropy: number,
): MaterialTextureSet {
  const size = 1024;
  const pal = FINISH_PALETTES[finish];

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  // Base metallic patina gradient
  const grad = ctx.createRadialGradient(size * 0.36, size * 0.28, 40, size * 0.5, size * 0.5, size * 0.72);
  grad.addColorStop(0, pal.lidAccent);
  grad.addColorStop(0.55, pal.lidBase);
  grad.addColorStop(1, pal.lidEdge);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#5a5a5a';
  rCtx.fillRect(0, 0, size, size);

  // Hammered dimples
  applyHammeredNoise(ctx, bCtx, rCtx, size, size, 1200, 1250);

  // Subtle background geometric diamond lattice (engraved)
  const drawLattice = (tCtx: CanvasRenderingContext2D, stroke: string, lineWidth: number) => {
    tCtx.save();
    tCtx.strokeStyle = stroke;
    tCtx.lineWidth = lineWidth;
    const step = 64;
    for (let i = -size; i < size * 2; i += step) {
      tCtx.beginPath();
      tCtx.moveTo(i, 0);
      tCtx.lineTo(i + size, size);
      tCtx.stroke();
      tCtx.beginPath();
      tCtx.moveTo(i + size, 0);
      tCtx.lineTo(i, size);
      tCtx.stroke();
    }
    tCtx.restore();
  };
  drawLattice(ctx, 'rgba(20, 12, 4, 0.24)', 1.5);
  drawLattice(bCtx, 'rgba(55, 55, 55, 0.4)', 2);
  drawLattice(rCtx, 'rgba(180, 180, 180, 0.25)', 2);

  // Outer inlaid silver/gold borders
  const drawBorders = (tCtx: CanvasRenderingContext2D, s1: string, s2: string, lw1: number, lw2: number) => {
    tCtx.save();
    tCtx.strokeStyle = s1;
    tCtx.lineWidth = lw1;
    tCtx.strokeRect(28, 28, size - 56, size - 56);
    tCtx.strokeRect(52, 52, size - 104, size - 104);

    tCtx.strokeStyle = s2;
    tCtx.lineWidth = lw2;
    tCtx.setLineDash([14, 8]);
    tCtx.strokeRect(40, 40, size - 80, size - 80);
    tCtx.setLineDash([]);
    tCtx.restore();
  };
  drawBorders(ctx, pal.inlayPrimary, pal.inlaySecondary, 6, 4);
  drawBorders(bCtx, '#d8d8d8', '#b8b8b8', 7, 5);
  drawBorders(rCtx, '#2a2a2a', '#444444', 7, 5);

  // Side geometric girih frieze bands along left & right edges
  ctx.save();
  ctx.strokeStyle = pal.inlayPrimary;
  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    const cy = 220 + i * 116;
    drawEightPointStar(ctx, 76, cy, 18, 8);
    ctx.stroke();
    drawEightPointStar(ctx, size - 76, cy, 18, 8);
    ctx.stroke();
    bCtx.strokeStyle = '#d0d0d0';
    bCtx.lineWidth = 2.2;
    drawEightPointStar(bCtx, 76, cy, 18, 8);
    bCtx.stroke();
    drawEightPointStar(bCtx, size - 76, cy, 18, 8);
    bCtx.stroke();
  }
  ctx.restore();

  // Connecting diagonal & cardinal geometric strapwork across center
  const drawStraps = (tCtx: CanvasRenderingContext2D, c1: string, c2: string) => {
    tCtx.save();
    tCtx.strokeStyle = c1;
    tCtx.lineWidth = 7;
    tCtx.beginPath();
    tCtx.moveTo(220, 220);
    tCtx.lineTo(804, 804);
    tCtx.moveTo(804, 220);
    tCtx.lineTo(220, 804);
    tCtx.stroke();

    tCtx.strokeStyle = c2;
    tCtx.lineWidth = 4;
    tCtx.beginPath();
    tCtx.moveTo(512, 92);
    tCtx.lineTo(512, 932);
    tCtx.moveTo(92, 512);
    tCtx.lineTo(932, 512);
    tCtx.stroke();

    // Central recessed astrolabe circle frame
    tCtx.fillStyle = c1 === pal.inlayPrimary ? '#1d1208' : '#404040';
    tCtx.beginPath();
    tCtx.arc(512, 512, 102, 0, Math.PI * 2);
    tCtx.fill();
    tCtx.strokeStyle = c1;
    tCtx.lineWidth = 6;
    tCtx.stroke();

    tCtx.strokeStyle = c2;
    tCtx.lineWidth = 3;
    drawEightPointStar(tCtx, 512, 512, 82, 34, 0);
    tCtx.stroke();
    drawEightPointStar(tCtx, 512, 512, 82, 34, Math.PI / 8);
    tCtx.stroke();
    tCtx.restore();
  };
  drawStraps(ctx, pal.inlayPrimary, pal.inlaySecondary);
  drawStraps(bCtx, '#d8d8d8', '#b0b0b0');
  drawStraps(rCtx, '#242424', '#383838');

  // Four dial-seat decorative circular inlays
  const dialCenters = [
    [304, 304],
    [720, 304],
    [304, 720],
    [720, 720],
  ];
  dialCenters.forEach(([cx, cy]) => {
    ctx.save();
    ctx.strokeStyle = pal.inlayPrimary;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, 178, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = pal.inlaySecondary;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(cx, cy, 190, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    bCtx.save();
    bCtx.strokeStyle = '#d4d4d4';
    bCtx.lineWidth = 5;
    bCtx.beginPath();
    bCtx.arc(cx, cy, 178, 0, Math.PI * 2);
    bCtx.stroke();
    bCtx.restore();
  });

  // Top & Bottom Engraved Arabic Calligraphy Cartouches
  const drawCartouche = (cy: number, width: number, text: string, textColor: string) => {
    const h = 50;
    const x = (size - width) / 2;
    const y = cy - h / 2;

    const drawShape = (tCtx: CanvasRenderingContext2D) => {
      tCtx.beginPath();
      tCtx.roundRect(x, y, width, h, h / 2);
    };

    ctx.save();
    drawShape(ctx);
    ctx.fillStyle = '#1b1107';
    ctx.fill();
    ctx.strokeStyle = pal.inlayPrimary;
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.fillStyle = textColor;
    ctx.font = '700 26px Amiri, Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, size / 2, cy + 2);
    ctx.restore();

    bCtx.save();
    drawShape(bCtx);
    bCtx.fillStyle = '#555555';
    bCtx.fill();
    bCtx.strokeStyle = '#e0e0e0';
    bCtx.lineWidth = 4;
    bCtx.stroke();
    bCtx.fillStyle = '#f0f0f0';
    bCtx.font = '700 26px Amiri, Georgia, serif';
    bCtx.textAlign = 'center';
    bCtx.textBaseline = 'middle';
    bCtx.fillText(text, size / 2, cy + 2);
    bCtx.restore();

    rCtx.save();
    drawShape(rCtx);
    rCtx.fillStyle = '#999999';
    rCtx.fill();
    rCtx.fillStyle = '#202020';
    rCtx.font = '700 26px Amiri, Georgia, serif';
    rCtx.textAlign = 'center';
    rCtx.textBaseline = 'middle';
    rCtx.fillText(text, size / 2, cy + 2);
    rCtx.restore();
  };

  drawCartouche(92, 520, 'عمل محمد بن حامد الأسطرلابي الأصفهاني', pal.inlayPrimary);
  drawCartouche(size - 92, 410, 'سنة سبع وتسعين وخمسمائة • ٥٩٧ هـ', '#f3d489');

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, bumpMap, roughnessMap };
}

export function createCasketSideTextures(
  finish: MetalFinish,
  maxAnisotropy: number,
): MaterialTextureSet {
  const width = 1024;
  const height = 384;
  const pal = FINISH_PALETTES[finish];

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = width;
  colorCanvas.height = height;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = width;
  bumpCanvas.height = height;
  const bCtx = bumpCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = width;
  roughCanvas.height = height;
  const rCtx = roughCanvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, pal.lidEdge);
  grad.addColorStop(0.25, pal.lidBase);
  grad.addColorStop(0.75, pal.lidBase);
  grad.addColorStop(1, pal.lidEdge);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, width, height);
  rCtx.fillStyle = '#626262';
  rCtx.fillRect(0, 0, width, height);

  applyHammeredNoise(ctx, bCtx, rCtx, width, height, 597, 820);

  // Horizontal niello borders
  const bandYs = [36, 78, height - 78, height - 36];
  bandYs.forEach((y) => {
    ctx.strokeStyle = pal.inlayPrimary;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();

    bCtx.strokeStyle = '#d4d4d4';
    bCtx.lineWidth = 5;
    bCtx.beginPath();
    bCtx.moveTo(0, y);
    bCtx.lineTo(width, y);
    bCtx.stroke();

    rCtx.strokeStyle = '#262626';
    rCtx.lineWidth = 5;
    rCtx.beginPath();
    rCtx.moveTo(0, y);
    rCtx.lineTo(width, y);
    rCtx.stroke();
  });

  // Top & bottom girih star friezes
  drawGirihBand(ctx, 24, 38, width - 48, 38, pal.inlaySecondary, 14);
  drawGirihBand(ctx, 24, height - 76, width - 48, 38, pal.inlaySecondary, 14);
  drawGirihBand(bCtx, 24, 38, width - 48, 38, '#c8c8c8', 14);
  drawGirihBand(bCtx, 24, height - 76, width - 48, 38, '#c8c8c8', 14);

  // Central scalloped medallions
  const medallionCount = 3;
  const step = width / medallionCount;
  for (let i = 0; i < medallionCount; i++) {
    const cx = step * (i + 0.5);
    const cy = height / 2;

    ctx.save();
    ctx.fillStyle = 'rgba(20, 11, 4, 0.5)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 118, 66, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pal.inlayPrimary;
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.strokeStyle = pal.inlaySecondary;
    ctx.lineWidth = 2.5;
    drawEightPointStar(ctx, cx, cy, 48, 22);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 12, 0, Math.PI * 2);
    ctx.fillStyle = pal.inlayPrimary;
    ctx.fill();
    ctx.restore();

    bCtx.save();
    bCtx.strokeStyle = '#e0e0e0';
    bCtx.lineWidth = 5;
    bCtx.beginPath();
    bCtx.ellipse(cx, cy, 118, 66, 0, 0, Math.PI * 2);
    bCtx.stroke();
    drawEightPointStar(bCtx, cx, cy, 48, 22);
    bCtx.stroke();
    bCtx.restore();

    rCtx.save();
    rCtx.strokeStyle = '#242424';
    rCtx.lineWidth = 5;
    rCtx.beginPath();
    rCtx.ellipse(cx, cy, 118, 66, 0, 0, Math.PI * 2);
    rCtx.stroke();
    rCtx.restore();
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, bumpMap, roughnessMap };
}

export function createInteriorTileTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Deep lapis/obsidian ceramic ground
  ctx.fillStyle = '#0e1b24';
  ctx.fillRect(0, 0, size, size);

  const tiles = 4;
  const tileSize = size / tiles;
  for (let row = 0; row < tiles; row++) {
    for (let col = 0; col < tiles; col++) {
      const cx = (col + 0.5) * tileSize;
      const cy = (row + 0.5) * tileSize;
      const r = tileSize * 0.44;

      // Turquoise glazed tile frame
      ctx.strokeStyle = 'rgba(54, 174, 178, 0.48)';
      ctx.lineWidth = 3;
      drawEightPointStar(ctx, cx, cy, r, r * 0.54);
      ctx.fillStyle = '#122c36';
      ctx.fill();
      ctx.stroke();

      // Gold luster inner star
      ctx.strokeStyle = 'rgba(232, 190, 96, 0.72)';
      ctx.lineWidth = 2.4;
      drawEightPointStar(ctx, cx, cy, r * 0.62, r * 0.3, Math.PI / 8);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, 10, 0, Math.PI * 2);
      ctx.fillStyle = '#e5be6b';
      ctx.fill();
    }
  }

  // Central gilded astrolabe portal ring
  const rad = ctx.createRadialGradient(size / 2, size / 2, 24, size / 2, size / 2, size * 0.38);
  rad.addColorStop(0, 'rgba(255, 241, 196, 0.92)');
  rad.addColorStop(0.32, 'rgba(230, 174, 72, 0.65)');
  rad.addColorStop(0.66, 'rgba(130, 74, 20, 0.22)');
  rad.addColorStop(1, 'rgba(14, 27, 36, 0)');
  ctx.fillStyle = rad;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.38, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#f4d284';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 210, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 248, 0, Math.PI * 2);
  ctx.setLineDash([12, 8]);
  ctx.stroke();
  ctx.setLineDash([]);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createDialRingTexture(
  finish: MetalFinish,
  ringType: 'outer' | 'inner',
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const size = 512;
  const cx = size / 2;
  const cy = size / 2;
  const pal = FINISH_PALETTES[finish];
  const isOuter = ringType === 'outer';

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Base transparent fill cleared to rim metal
  ctx.fillStyle = isOuter ? pal.outerTint[2] : pal.innerTint[2];
  ctx.fillRect(0, 0, size, size);

  const grad = ctx.createRadialGradient(cx, cy, isOuter ? 140 : 75, cx, cy, 256);
  const tint = isOuter ? pal.outerTint : pal.innerTint;
  grad.addColorStop(0, tint[2]);
  grad.addColorStop(0.28, tint[0]);
  grad.addColorStop(0.75, tint[1]);
  grad.addColorStop(1, tint[2]);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, 256, 0, Math.PI * 2);
  ctx.fill();

  // Concentric brushed machining lines
  ctx.save();
  for (let r = isOuter ? 148 : 80; r < 252; r += 4) {
    ctx.strokeStyle = r % 8 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.09)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Inlay borders
  ctx.strokeStyle = isOuter ? pal.inlayPrimary : '#f7d88b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, 246, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = isOuter ? pal.inlaySecondary : pal.inlayPrimary;
  ctx.lineWidth = 2.5;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.arc(cx, cy, isOuter ? 166 : 112, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // 16 Radial dividers & crisp Arabic Abjad glyphs
  const glyphR = isOuter ? 206 : 182;
  const innerTickR = isOuter ? 158 : 108;

  for (let i = 0; i < 16; i++) {
    const angleDeg = i * 22.5;
    const divRad = ((angleDeg - 11.25 - 90) * Math.PI) / 180;

    // Divider line
    ctx.strokeStyle = isOuter ? 'rgba(232, 238, 245, 0.55)' : 'rgba(255, 238, 175, 0.62)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(divRad) * innerTickR, cy + Math.sin(divRad) * innerTickR);
    ctx.lineTo(cx + Math.cos(divRad) * 246, cy + Math.sin(divRad) * 246);
    ctx.stroke();

    // Small engraved dot at perimeter notch
    const textRad = ((angleDeg - 90) * Math.PI) / 180;
    const dotX = cx + Math.cos(textRad) * 238;
    const dotY = cy + Math.sin(textRad) * 238;
    ctx.fillStyle = isOuter ? '#f0cb75' : '#ffffff';
    ctx.beginPath();
    ctx.arc(dotX, dotY, 3, 0, Math.PI * 2);
    ctx.fill();

    // Glyph character (oriented outward along radius so index pointer at 12 o'clock reads upright!)
    const tx = cx + Math.cos(textRad) * glyphR;
    const ty = cy + Math.sin(textRad) * glyphR;

    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate((angleDeg * Math.PI) / 180);
    ctx.fillStyle = 'rgba(18, 10, 4, 0.72)';
    ctx.font = `700 ${isOuter ? 50 : 62}px Amiri, Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ABJAD_SYMBOLS[i].char, 1.5, 2);
    ctx.fillStyle = isOuter ? pal.outerGlyph : pal.innerGlyph;
    ctx.fillText(ABJAD_SYMBOLS[i].char, 0, 0);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createBossCapTexture(dialIndex: number, maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(size * 0.38, size * 0.34, 16, size * 0.5, size * 0.5, size * 0.5);
  grad.addColorStop(0, '#f8e0a1');
  grad.addColorStop(0.55, '#b88232');
  grad.addColorStop(1, '#3d240b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#fff0c2';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 100, 0, Math.PI * 2);
  ctx.stroke();

  // Subtle turquoise ring accent
  ctx.strokeStyle = '#389b9d';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 82, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#241305';
  ctx.font = '700 92px Amiri, Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(ARABIC_DIAL_NUMERALS[dialIndex] || '١', size / 2, size / 2 + 4);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createPedestalTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#18130e';
  ctx.fillRect(0, 0, size, size);

  const rand = seededRandom(888);
  for (let i = 0; i < 160; i++) {
    const y = rand() * size;
    ctx.strokeStyle = rand() > 0.5 ? 'rgba(92, 68, 42, 0.14)' : 'rgba(6, 4, 2, 0.25)';
    ctx.lineWidth = 1 + rand() * 3;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(size * 0.33, y + (rand() - 0.5) * 14, size * 0.66, y + (rand() - 0.5) * 14, size, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 18, size / 2, size / 2, size * 0.48);
  grad.addColorStop(0, 'rgba(0,0,0,0.72)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.34)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  return new THREE.CanvasTexture(canvas);
}
