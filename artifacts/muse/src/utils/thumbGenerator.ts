function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function rng(seed: number) {
  let s = (seed | 1) >>> 0;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    s = s >>> 0;
    return s / 0x100000000;
  };
}

// Soft radial gradient blob — simulates blur without ctx.filter
function drawBlob(
  ctx: CanvasRenderingContext2D,
  cx: number, cy: number, r: number,
  hue: number, sat: number, lit: number, alpha: number
) {
  const steps = 5;
  for (let i = 0; i < steps; i++) {
    const t = i / steps;
    const rad = r * (1 - t * 0.6);
    const a = alpha * (1 - t) * (1 - t);
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
    grad.addColorStop(0, `hsla(${hue}, ${sat}%, ${lit}%, ${a})`);
    grad.addColorStop(1, `hsla(${hue}, ${sat}%, ${lit - 15}%, 0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();
  }
}

export async function generateThumb(seed: string, _title: string): Promise<string> {
  const SIZE = 300;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const h = hash(seed);
  const rand = rng(h);

  const hue1 = rand() * 360;
  const hue2 = (hue1 + 40 + rand() * 80) % 360;
  const hue3 = (hue1 + 200 + rand() * 60) % 360;

  // Dark background gradient
  const bg = ctx.createLinearGradient(0, 0, SIZE, SIZE);
  bg.addColorStop(0, `hsl(${hue1}, 22%, 7%)`);
  bg.addColorStop(0.5, `hsl(${hue2}, 18%, 4%)`);
  bg.addColorStop(1, `hsl(${hue3}, 25%, 8%)`);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, SIZE, SIZE);

  // Draw 7 soft glowing blobs
  for (let i = 0; i < 7; i++) {
    const cx = rand() * SIZE;
    const cy = rand() * SIZE;
    const r = 50 + rand() * 100;
    const bHue = (hue1 + i * 47 + rand() * 60) % 360;
    const sat = 55 + rand() * 35;
    const lit = 45 + rand() * 25;
    const alpha = 0.35 + rand() * 0.55;
    drawBlob(ctx, cx, cy, r, bHue, sat, lit, alpha);
  }

  // Flowing light lines
  ctx.globalAlpha = 0.18;
  for (let i = 0; i < 4; i++) {
    const x0 = rand() * SIZE;
    const y0 = rand() * SIZE;
    const lHue = (hue1 + rand() * 120) % 360;
    const grad = ctx.createLinearGradient(x0, 0, x0 + (rand() - 0.5) * 80, SIZE);
    grad.addColorStop(0, `hsla(${lHue}, 80%, 75%, 0)`);
    grad.addColorStop(0.35 + rand() * 0.3, `hsla(${lHue}, 80%, 75%, 0.8)`);
    grad.addColorStop(1, `hsla(${lHue}, 80%, 75%, 0)`);
    ctx.strokeStyle = grad;
    ctx.lineWidth = 0.4 + rand() * 1.2;
    ctx.beginPath();
    ctx.moveTo(x0, 0);
    ctx.bezierCurveTo(
      x0 + (rand() - 0.5) * 80, SIZE * 0.3,
      x0 + (rand() - 0.5) * 80, SIZE * 0.65,
      x0 + (rand() - 0.5) * 50, SIZE
    );
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Specular highlight in top-left
  const shimmer = ctx.createRadialGradient(SIZE * 0.3, SIZE * 0.25, 0, SIZE * 0.3, SIZE * 0.25, SIZE * 0.5);
  shimmer.addColorStop(0, 'rgba(255,255,255,0.09)');
  shimmer.addColorStop(0.5, 'rgba(255,255,255,0.03)');
  shimmer.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = shimmer;
  ctx.fillRect(0, 0, SIZE, SIZE);

  // Film grain — use a SEPARATE canvas and drawImage (NOT putImageData which replaces)
  const grain = document.createElement('canvas');
  grain.width = grain.height = SIZE;
  const gctx = grain.getContext('2d');
  if (gctx) {
    const img = gctx.createImageData(SIZE, SIZE);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.floor(rand() * 30);
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 22;
    }
    gctx.putImageData(img, 0, 0);
    ctx.globalAlpha = 0.6;
    ctx.drawImage(grain, 0, 0); // composites over existing art
    ctx.globalAlpha = 1;
  }

  // Vignette
  const vig = ctx.createRadialGradient(SIZE / 2, SIZE / 2, SIZE * 0.3, SIZE / 2, SIZE / 2, SIZE * 0.75);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, SIZE, SIZE);

  return canvas.toDataURL('image/webp', 0.85);
}
