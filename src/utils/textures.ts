import * as THREE from 'three';

export interface SignTextureOptions {
  bg?: string;
  fg?: string;
  border?: string;
  accentBar?: string;
  width?: number;
  height?: number;
  fontSize?: number;
}

function finalizeTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function createSignTexture(
  lines: string[],
  opts: SignTextureOptions = {}
): THREE.CanvasTexture {
  const width = opts.width ?? 512;
  const height = opts.height ?? 160;
  const bg = opts.bg ?? '#103b66';
  const fg = opts.fg ?? '#f8fafc';
  const border = opts.border ?? '#e2e8f0';

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  if (opts.accentBar) {
    ctx.fillStyle = opts.accentBar;
    ctx.fillRect(0, 0, width, Math.max(10, Math.round(height * 0.14)));
  }

  ctx.strokeStyle = border;
  ctx.lineWidth = Math.max(4, Math.round(Math.min(width, height) * 0.04));
  const strokePad = ctx.lineWidth * 0.6;
  ctx.strokeRect(strokePad, strokePad, width - strokePad * 2, height - strokePad * 2);

  const barH = opts.accentBar ? Math.max(10, Math.round(height * 0.14)) : 0;
  const pad = Math.ceil(ctx.lineWidth) + 8;
  const topBound = barH + pad;
  const bottomBound = height - pad;
  const usableH = Math.max(20, bottomBound - topBound);

  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const count = Math.max(1, lines.length);
  const autoSize = Math.floor((usableH * 0.78) / count);
  const fontSize = Math.min(opts.fontSize ?? Math.max(20, Math.min(autoSize, 58)), Math.floor((usableH * 0.92) / count));
  ctx.font = `700 ${fontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;

  const lineH = usableH / count;
  const startY = topBound + lineH * 0.5;

  for (let i = 0; i < lines.length; i++) {
    ctx.fillText(lines[i], width / 2, startY + i * lineH, width - pad * 2 - 12);
  }

  return finalizeTexture(canvas);
}

export function createAldiSignTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Classic ALDI Nord striped border aesthetic
  ctx.fillStyle = '#001e78';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#ff9800';
  ctx.lineWidth = 18;
  ctx.strokeRect(9, 9, w - 18, h - 18);

  ctx.strokeStyle = '#e53935';
  ctx.lineWidth = 10;
  ctx.strokeRect(22, 22, w - 44, h - 44);

  ctx.strokeStyle = '#40c4ff';
  ctx.lineWidth = 8;
  ctx.strokeRect(32, 32, w - 64, h - 64);

  // Inner blue field
  ctx.fillStyle = '#002b8e';
  ctx.fillRect(36, 36, w - 72, h - 72);

  // Bold ALDI wordmark
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 112px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('ALDI', w / 2, h / 2 - 8);

  ctx.fillStyle = '#b3e5fc';
  ctx.font = '700 26px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('CHEMNITZ KAPPEL', w / 2, h / 2 + 56);

  return finalizeTexture(canvas);
}

export function createNameBadgeTexture(name: string): THREE.CanvasTexture {
  const w = 240;
  const h = 52;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, w, h);

  // Compact rounded pill
  const r = 20;
  const x = 10;
  const y = 6;
  const rw = w - 20;
  const rh = h - 12;

  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + rw - r, y);
  ctx.quadraticCurveTo(x + rw, y, x + rw, y + r);
  ctx.lineTo(x + rw, y + rh - r);
  ctx.quadraticCurveTo(x + rw, y + rh, x + rw - r, y + rh);
  ctx.lineTo(x + r, y + rh);
  ctx.quadraticCurveTo(x, y + rh, x, y + rh - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();

  ctx.fillStyle = 'rgba(15, 23, 42, 0.80)';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 24px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(name, w / 2, h / 2 + 1, rw - 24);

  return finalizeTexture(canvas);
}

export function createCrosswalkTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#2d3138';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#f1f5f9';
  const stripeCount = 8;
  const step = w / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    ctx.fillRect(i * step + 10, 18, step * 0.56, h - 36);
  }

  return finalizeTexture(canvas);
}
