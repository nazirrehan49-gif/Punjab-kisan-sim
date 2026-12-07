import * as THREE from 'three';
import type { LiveryPalette } from './rigConfig';

function drawChamakBorder(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  colors: string[],
) {
  const step = 28;
  const count = Math.ceil(w / step);
  for (let i = 0; i < count; i++) {
    const cx = x + i * step;
    // Outer diamond
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.moveTo(cx, y + h / 2);
    ctx.lineTo(cx + step / 2, y + 2);
    ctx.lineTo(cx + step, y + h / 2);
    ctx.lineTo(cx + step / 2, y + h - 2);
    ctx.closePath();
    ctx.fill();

    // Inner mirror-silver diamond
    ctx.fillStyle = i % 2 === 0 ? '#f8fafc' : '#fde047';
    ctx.beginPath();
    ctx.moveTo(cx + 6, y + h / 2);
    ctx.lineTo(cx + step / 2, y + 6);
    ctx.lineTo(cx + step - 6, y + h / 2);
    ctx.lineTo(cx + step / 2, y + h - 6);
    ctx.closePath();
    ctx.fill();
  }
}

function drawFloralMedallion(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  accentA: string,
  accentB: string,
) {
  // Radiating petals
  const petals = 12;
  for (let i = 0; i < petals; i++) {
    const angle = (i / petals) * Math.PI * 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.fillStyle = i % 2 === 0 ? accentA : accentB;
    ctx.beginPath();
    ctx.ellipse(radius * 0.62, 0, radius * 0.34, radius * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Outer ring
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.48, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.46, 0, Math.PI * 2);
  ctx.stroke();

  // Inner core bloom
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.24, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.1, 0, Math.PI * 2);
  ctx.fill();
}

export function createTrolleyArtTexture(
  palette: LiveryPalette,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 320;
  const ctx = canvas.getContext('2d')!;

  // Base painted steel enamel
  ctx.fillStyle = palette.trolleyBaseHex;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle vertical steel rib shading
  for (let x = 0; x < canvas.width; x += 128) {
    const grad = ctx.createLinearGradient(x, 0, x + 22, 0);
    grad.addColorStop(0, 'rgba(0,0,0,0.34)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.12)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, 24, canvas.height);
  }

  // Top and bottom chamak-patti mirror-foil mosaic borders
  ctx.fillStyle = '#111827';
  ctx.fillRect(0, 0, canvas.width, 36);
  ctx.fillRect(0, canvas.height - 36, canvas.width, 36);
  drawChamakBorder(ctx, 8, 4, canvas.width - 16, 28, [
    '#ef4444',
    '#f59e0b',
    '#10b981',
    '#3b82f6',
  ]);
  drawChamakBorder(ctx, 8, canvas.height - 32, canvas.width - 16, 28, [
    '#10b981',
    '#f59e0b',
    '#ef4444',
    '#06b6d4',
  ]);

  // Scalloped golden inner arch panels
  ctx.strokeStyle = palette.chamakGoldHex;
  ctx.lineWidth = 4;
  ctx.strokeRect(20, 44, canvas.width - 40, canvas.height - 88);

  // Dark rich central cartouche
  const cartX = 282;
  const cartY = 62;
  const cartW = 460;
  const cartH = 196;
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.roundRect(cartX, cartY, cartW, cartH, 24);
  ctx.fill();
  ctx.strokeStyle = palette.trolleyTrimHex;
  ctx.lineWidth = 5;
  ctx.stroke();

  // Mountain & sunrise motif inside central cartouche
  const skyGrad = ctx.createLinearGradient(0, cartY + 10, 0, cartY + 125);
  skyGrad.addColorStop(0, '#0284c7');
  skyGrad.addColorStop(0.6, '#f97316');
  skyGrad.addColorStop(1, '#facc15');
  ctx.fillStyle = skyGrad;
  ctx.beginPath();
  ctx.roundRect(cartX + 14, cartY + 14, cartW - 28, 108, 16);
  ctx.fill();

  // Stylized snow-capped Karakoram peaks
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.moveTo(cartX + 20, cartY + 122);
  ctx.lineTo(cartX + 115, cartY + 48);
  ctx.lineTo(cartX + 195, cartY + 95);
  ctx.lineTo(cartX + 275, cartY + 34);
  ctx.lineTo(cartX + 355, cartY + 86);
  ctx.lineTo(cartX + 440, cartY + 122);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.moveTo(cartX + 275, cartY + 34);
  ctx.lineTo(cartX + 248, cartY + 62);
  ctx.lineTo(cartX + 275, cartY + 56);
  ctx.lineTo(cartX + 302, cartY + 62);
  ctx.closePath();
  ctx.fill();

  // Crescent & star badge
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(cartX + 74, cartY + 48, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0284c7';
  ctx.beginPath();
  ctx.arc(cartX + 80, cartY + 45, 13, 0, Math.PI * 2);
  ctx.fill();

  // Cartouche bold lettering
  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 30px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(palette.emblemTitle, cartX + cartW / 2, cartY + 148);

  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 16px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('MASHALLAH · PUNJAB HEAVY HAULAGE', cartX + cartW / 2, cartY + 176);

  // Flanking traditional truck-art floral medallions
  drawFloralMedallion(ctx, 148, 160, 74, '#f43f5e', '#facc15');
  drawFloralMedallion(ctx, canvas.width - 148, 160, 74, '#10b981', '#facc15');

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createCanopyTrimTexture(
  palette: LiveryPalette,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = palette.canopyTopHex;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  drawChamakBorder(ctx, 0, 14, canvas.width, 46, [
    '#facc15',
    '#ef4444',
    '#10b981',
    '#3b82f6',
  ]);
  drawChamakBorder(ctx, 0, 128, canvas.width, 42, [
    '#e2e8f0',
    '#f59e0b',
    '#ec4899',
    '#06b6d4',
  ]);

  ctx.fillStyle = '#111827';
  ctx.fillRect(280, 66, 464, 54);
  ctx.strokeStyle = palette.chamakGoldHex;
  ctx.lineWidth = 3;
  ctx.strokeRect(280, 66, 464, 54);

  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 28px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`★  ${palette.emblemTitle}  ★`, canvas.width / 2, 93);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createHoodStripeTexture(
  palette: LiveryPalette,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Painted hood metal base
  ctx.fillStyle = palette.hoodHex;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Heritage stripe band
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 92, canvas.width, 46);
  ctx.fillStyle = palette.hoodAccentHex;
  ctx.fillRect(0, 100, canvas.width, 10);
  ctx.fillStyle = '#111827';
  ctx.fillRect(0, 114, canvas.width, 16);

  // Engine side louver vents
  for (let i = 0; i < 9; i++) {
    const vx = 180 + i * 32;
    ctx.fillStyle = '#111827';
    ctx.fillRect(vx, 160, 14, 62);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(vx + 14, 160, 3, 62);
  }

  // Bold model nameplate
  ctx.fillStyle = '#111827';
  ctx.fillRect(540, 74, 380, 78);
  ctx.strokeStyle = palette.chamakGoldHex;
  ctx.lineWidth = 4;
  ctx.strokeRect(540, 74, 380, 78);

  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 34px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(palette.emblemTitle, 730, 114);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createRadiatorGrilleTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#17191e';
  ctx.fillRect(0, 0, 512, 512);

  // Fine hexagonal / honeycomb mesh dots
  ctx.fillStyle = '#2d323b';
  for (let y = 8; y < 512; y += 16) {
    for (let x = 8; x < 512; x += 16) {
      ctx.beginPath();
      ctx.arc(x + ((y / 16) % 2) * 8, y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Horizontal chrome slats
  for (let y = 64; y < 460; y += 64) {
    const grad = ctx.createLinearGradient(0, y - 6, 0, y + 6);
    grad.addColorStop(0, '#cbd5e1');
    grad.addColorStop(0.5, '#ffffff');
    grad.addColorStop(1, '#64748b');
    ctx.fillStyle = grad;
    ctx.fillRect(20, y - 5, 472, 10);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createRubberBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3200; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    const v = 108 + ((i * 29) % 40);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 2);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createYardGroundTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Sun-baked Punjab packed earth & crushed stone yard
  ctx.fillStyle = '#7c6b56';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle deterministic aggregate speckles
  for (let i = 0; i < 7000; i++) {
    const x = (i * 193 + (i % 17) * 7) % 512;
    const y = (i * 311 + (i % 13) * 11) % 512;
    const shade = (i % 5) - 2;
    const r = Math.max(40, Math.min(200, 122 + shade * 14));
    const g = Math.max(40, Math.min(200, 105 + shade * 12));
    const b = Math.max(30, Math.min(180, 84 + shade * 10));
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(x, y, (i % 3) + 1, (i % 2) + 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createRadialContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 126);
  grad.addColorStop(0, 'rgba(12, 16, 22, 0.72)');
  grad.addColorStop(0.55, 'rgba(12, 16, 22, 0.34)');
  grad.addColorStop(1, 'rgba(12, 16, 22, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Deterministic hash noise helper for crisp repeatable procedural textures.
 */
function hash2d(x: number, y: number, seed = 1337): number {
  const h = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return h - Math.floor(h);
}

/**
 * High-frequency crushed limestone & granite yard gravel (map + bumpMap).
 */
export function createGravelTextureSet(
  maxAnisotropy: number,
  repX = 10,
  repY = 10,
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 512;
  const colCanvas = document.createElement('canvas');
  colCanvas.width = size;
  colCanvas.height = size;
  const cCtx = colCanvas.getContext('2d')!;

  const bmpCanvas = document.createElement('canvas');
  bmpCanvas.width = size;
  bmpCanvas.height = size;
  const bCtx = bmpCanvas.getContext('2d')!;

  cCtx.fillStyle = '#797873';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#606060';
  bCtx.fillRect(0, 0, size, size);

  // Fine mineral silt background
  for (let i = 0; i < 16000; i++) {
    const x = Math.floor(hash2d(i, 1, 11) * size);
    const y = Math.floor(hash2d(i, 2, 23) * size);
    const tone = 92 + Math.floor(hash2d(i, 3, 37) * 68);
    const warm = Math.floor(hash2d(i, 4, 41) * 10);
    cCtx.fillStyle = `rgb(${tone + warm},${tone + 2},${tone - 2})`;
    cCtx.fillRect(x, y, 2, 2);
    bCtx.fillStyle = `rgb(${tone - 15},${tone - 15},${tone - 15})`;
    bCtx.fillRect(x, y, 2, 2);
  }

  // Crushed angular aggregate stones (wrapped at edges for seamless tiling)
  for (let i = 0; i < 6800; i++) {
    const x = hash2d(i, 5, 53) * size;
    const y = hash2d(i, 6, 61) * size;
    const rx = 1.5 + hash2d(i, 7, 71) * 3.0;
    const ry = 1.2 + hash2d(i, 8, 83) * 2.3;
    const ang = hash2d(i, 9, 97) * Math.PI;
    const base = 66 + Math.floor(hash2d(i, 10, 101) * 155);
    const tint = Math.floor((hash2d(i, 11, 109) - 0.5) * 20);
    const col = `rgb(${Math.min(238, Math.max(46, base + tint))},${Math.min(238, Math.max(46, base + tint - 2))},${Math.min(238, Math.max(46, base - 4))})`;
    const bVal = Math.min(250, Math.max(65, base + 22));
    const bCol = `rgb(${bVal},${bVal},${bVal})`;

    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const px = x + ox;
        const py = y + oy;
        if (px < -8 || px > size + 8 || py < -8 || py > size + 8) continue;
        cCtx.save();
        cCtx.translate(px, py);
        cCtx.rotate(ang);
        cCtx.fillStyle = col;
        cCtx.beginPath();
        cCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        cCtx.fill();
        cCtx.restore();

        bCtx.save();
        bCtx.translate(px, py);
        bCtx.rotate(ang);
        bCtx.fillStyle = bCol;
        bCtx.beginPath();
        bCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        bCtx.fill();
        bCtx.restore();
      }
    }
  }

  const map = new THREE.CanvasTexture(colCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repX, repY);
  map.anisotropy = maxAnisotropy;
  map.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bmpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(repX, repY);
  bumpMap.anisotropy = maxAnisotropy;
  bumpMap.needsUpdate = true;

  return { map, bumpMap };
}

/**
 * Lush countryside meadow grass & field verge texture (map + bumpMap).
 */
export function createGrassMeadowTextureSet(
  maxAnisotropy: number,
  repX = 72,
  repY = 72,
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 512;
  const colCanvas = document.createElement('canvas');
  colCanvas.width = size;
  colCanvas.height = size;
  const cCtx = colCanvas.getContext('2d')!;

  const bmpCanvas = document.createElement('canvas');
  bmpCanvas.width = size;
  bmpCanvas.height = size;
  const bCtx = bmpCanvas.getContext('2d')!;

  cCtx.fillStyle = '#3f5a26';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#686868';
  bCtx.fillRect(0, 0, size, size);

  // Organic soil & clover mottling patches
  for (let i = 0; i < 480; i++) {
    const x = hash2d(i, 1, 211) * size;
    const y = hash2d(i, 2, 223) * size;
    const r = 9 + hash2d(i, 3, 229) * 24;
    const warmPatch = hash2d(i, 4, 233) > 0.72;
    cCtx.fillStyle = warmPatch ? 'rgba(92, 92, 48, 0.28)' : 'rgba(42, 68, 22, 0.26)';
    cCtx.beginPath();
    cCtx.arc(x, y, r, 0, Math.PI * 2);
    cCtx.fill();
  }

  // Dense grass blades
  for (let i = 0; i < 13000; i++) {
    const x = hash2d(i, 5, 241) * size;
    const y = hash2d(i, 6, 251) * size;
    const len = 3 + hash2d(i, 7, 257) * 5;
    const lean = (hash2d(i, 8, 263) - 0.5) * 3.2;
    const g = 72 + Math.floor(hash2d(i, 9, 269) * 54);
    const r = 46 + Math.floor(hash2d(i, 10, 271) * 40);
    const b = 22 + Math.floor(hash2d(i, 11, 277) * 20);
    cCtx.strokeStyle = `rgb(${r},${g},${b})`;
    cCtx.lineWidth = 1.25;
    cCtx.beginPath();
    cCtx.moveTo(x, y);
    cCtx.lineTo(x + lean, y - len);
    cCtx.stroke();

    const bv = 105 + Math.floor(hash2d(i, 12, 281) * 110);
    bCtx.strokeStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.lineWidth = 1.2;
    bCtx.beginPath();
    bCtx.moveTo(x, y);
    bCtx.lineTo(x + lean, y - len);
    bCtx.stroke();
  }

  const map = new THREE.CanvasTexture(colCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repX, repY);
  map.anisotropy = maxAnisotropy;
  map.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bmpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(repX, repY);
  bumpMap.anisotropy = maxAnisotropy;
  bumpMap.needsUpdate = true;

  return { map, bumpMap };
}

/**
 * Architectural poured concrete with panel seams & weathered grain (map + bumpMap).
 */
export function createConcreteFormworkTextureSet(
  maxAnisotropy: number,
  repX = 2,
  repY = 2,
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 512;
  const colCanvas = document.createElement('canvas');
  colCanvas.width = size;
  colCanvas.height = size;
  const cCtx = colCanvas.getContext('2d')!;

  const bmpCanvas = document.createElement('canvas');
  bmpCanvas.width = size;
  bmpCanvas.height = size;
  const bCtx = bmpCanvas.getContext('2d')!;

  cCtx.fillStyle = '#c4c2bd';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#888888';
  bCtx.fillRect(0, 0, size, size);

  // Subtle vertical rainwater & aggregate weathering mottling
  for (let i = 0; i < 6500; i++) {
    const x = hash2d(i, 1, 307) * size;
    const y = hash2d(i, 2, 311) * size;
    const v = 165 + Math.floor(hash2d(i, 3, 313) * 48);
    cCtx.fillStyle = `rgba(${v},${v - 2},${v - 5},0.35)`;
    cCtx.fillRect(x, y, 3, 4 + hash2d(i, 4, 317) * 6);
    const bv = 115 + Math.floor(hash2d(i, 5, 331) * 50);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(x, y, 2, 3);
  }

  // Formwork panel joint seams
  cCtx.strokeStyle = 'rgba(70, 68, 64, 0.45)';
  cCtx.lineWidth = 2;
  bCtx.strokeStyle = '#404040';
  bCtx.lineWidth = 3;
  for (let y = 128; y < size; y += 128) {
    cCtx.beginPath();
    cCtx.moveTo(0, y);
    cCtx.lineTo(size, y);
    cCtx.stroke();
    bCtx.beginPath();
    bCtx.moveTo(0, y);
    bCtx.lineTo(size, y);
    bCtx.stroke();
  }

  const map = new THREE.CanvasTexture(colCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repX, repY);
  map.anisotropy = maxAnisotropy;
  map.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bmpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(repX, repY);
  bumpMap.anisotropy = maxAnisotropy;
  bumpMap.needsUpdate = true;

  return { map, bumpMap };
}

/**
 * Organic foliage leaf-cluster texture + tree bark texture (map + bumpMap).
 */
export function createTreeTextures(maxAnisotropy: number): {
  leafMap: THREE.CanvasTexture;
  leafBump: THREE.CanvasTexture;
  barkMap: THREE.CanvasTexture;
} {
  const size = 256;
  const leafC = document.createElement('canvas');
  leafC.width = size;
  leafC.height = size;
  const lCtx = leafC.getContext('2d')!;

  const leafB = document.createElement('canvas');
  leafB.width = size;
  leafB.height = size;
  const lbCtx = leafB.getContext('2d')!;

  lCtx.fillStyle = '#4c5246';
  lCtx.fillRect(0, 0, size, size);
  lbCtx.fillStyle = '#363636';
  lbCtx.fillRect(0, 0, size, size);

  // Rich dappled greyscale-tinted leaf stipples so setColorAt preserves shadows & crisp leaf highlights
  for (let i = 0; i < 3200; i++) {
    const x = hash2d(i, 1, 401) * size;
    const y = hash2d(i, 2, 409) * size;
    const r = 2.6 + hash2d(i, 3, 419) * 5.2;
    const ang = hash2d(i, 4, 421) * Math.PI;
    const lum = 88 + Math.floor(hash2d(i, 5, 431) * 158);
    lCtx.save();
    lCtx.translate(x, y);
    lCtx.rotate(ang);
    lCtx.fillStyle = `rgb(${lum - 5},${lum},${lum - 8})`;
    lCtx.beginPath();
    lCtx.ellipse(0, 0, r, r * 0.54, 0, 0, Math.PI * 2);
    lCtx.fill();
    lCtx.restore();

    lbCtx.save();
    lbCtx.translate(x, y);
    lbCtx.rotate(ang);
    lbCtx.fillStyle = `rgb(${lum},${lum},${lum})`;
    lbCtx.beginPath();
    lbCtx.ellipse(0, 0, r, r * 0.54, 0, 0, Math.PI * 2);
    lbCtx.fill();
    lbCtx.restore();
  }

  const barkC = document.createElement('canvas');
  barkC.width = size;
  barkC.height = size;
  const bkCtx = barkC.getContext('2d')!;
  bkCtx.fillStyle = '#5a422f';
  bkCtx.fillRect(0, 0, size, size);
  for (let i = 0; i < 480; i++) {
    const x = hash2d(i, 6, 439) * size;
    const y = hash2d(i, 7, 443) * size;
    const h = 14 + hash2d(i, 8, 449) * 34;
    bkCtx.fillStyle = hash2d(i, 9, 457) > 0.5 ? '#3d2b1d' : '#73573f';
    bkCtx.fillRect(x, y, 3, h);
  }

  const leafMap = new THREE.CanvasTexture(leafC);
  leafMap.colorSpace = THREE.SRGBColorSpace;
  leafMap.wrapS = THREE.RepeatWrapping;
  leafMap.wrapT = THREE.RepeatWrapping;
  leafMap.anisotropy = maxAnisotropy;
  leafMap.needsUpdate = true;

  const leafBump = new THREE.CanvasTexture(leafB);
  leafBump.wrapS = THREE.RepeatWrapping;
  leafBump.wrapT = THREE.RepeatWrapping;
  leafBump.anisotropy = maxAnisotropy;
  leafBump.needsUpdate = true;

  const barkMap = new THREE.CanvasTexture(barkC);
  barkMap.colorSpace = THREE.SRGBColorSpace;
  barkMap.wrapS = THREE.RepeatWrapping;
  barkMap.wrapT = THREE.RepeatWrapping;
  barkMap.anisotropy = maxAnisotropy;
  barkMap.needsUpdate = true;

  return { leafMap, leafBump, barkMap };
}

/**
 * Horizontal structural corrugation bump map for steel dump trailer walls & farm fencing.
 */
export function createRibbedSteelBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  for (let y = 0; y < size; y++) {
    const wave = Math.sin((y / size) * Math.PI * 10);
    const v = Math.round(128 + wave * 75);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(0, y, size, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

