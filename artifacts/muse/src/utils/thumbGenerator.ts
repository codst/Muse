function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

function rng(seed: number) {
  let s = seed;
  return () => {
    s ^= s << 13;
    s ^= s >> 17;
    s ^= s << 5;
    return (s >>> 0) / 0xffffffff;
  };
}

export async function generateThumb(seed: string, _title: string): Promise<string> {
  const SIZE = 240;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext('2d')!;
  const h = hash(seed);
  const rand = rng(h);

  const hue1 = rand() * 360;
  const hue2 = (hue1 + 40 + rand() * 80) % 360;
  const hue3 = (hue1 + 180 + rand() * 60) % 360;

  const bg = ctx.createLinearGradient(0, 0, SIZE, SIZE);
  bg.addColorStop(0, `hsl(${hue1}, 25%, 8%)`);
  bg.addColorStop(0.5, `hsl(${hue2}, 20%, 5%)`);
  bg.addColorStop(1, `hsl(${hue3}, 30%, 10%)`);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, SIZE, SIZE);

  ctx.filter = 'blur(28px)';
  for (let i = 0; i < 6; i++) {
    const cx = rand() * SIZE;
    const cy = rand() * SIZE;
    const r = 40 + rand() * 80;
    const h2 = (hue1 + i * 55 + rand() * 40) % 360;
    const sat = 50 + rand() * 30;
    const lit = 40 + rand() * 25;
    const alpha = 0.3 + rand() * 0.5;
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    grad.addColorStop(0, `hsla(${h2}, ${sat}%, ${lit}%, ${alpha})`);
    grad.addColorStop(0.5, `hsla(${h2}, ${sat}%, ${lit - 10}%, ${alpha * 0.5})`);
    grad.addColorStop(1, `hsla(${h2}, ${sat}%, ${lit - 20}%, 0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, r * (0.6 + rand() * 0.8), r * (0.6 + rand() * 0.8), rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.filter = 'none';

  ctx.globalAlpha = 0.15;
  for (let i = 0; i < 3; i++) {
    const lx = rand() * SIZE;
    const lgrad = ctx.createLinearGradient(lx, 0, lx + SIZE * 0.3, SIZE);
    lgrad.addColorStop(0, `hsla(${hue1}, 70%, 75%, 0)`);
    lgrad.addColorStop(0.4, `hsla(${hue1}, 70%, 75%, 0.6)`);
    lgrad.addColorStop(1, `hsla(${hue1}, 70%, 75%, 0)`);
    ctx.strokeStyle = lgrad;
    ctx.lineWidth = 0.5 + rand() * 1.5;
    ctx.beginPath();
    ctx.moveTo(lx, 0);
    ctx.bezierCurveTo(
      lx + (rand() - 0.5) * 60, SIZE * 0.33,
      lx + (rand() - 0.5) * 60, SIZE * 0.66,
      lx + (rand() - 0.5) * 40, SIZE
    );
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  const shimmer = ctx.createRadialGradient(SIZE * 0.35, SIZE * 0.3, 0, SIZE * 0.35, SIZE * 0.3, SIZE * 0.55);
  shimmer.addColorStop(0, 'rgba(255,255,255,0.07)');
  shimmer.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = shimmer;
  ctx.fillRect(0, 0, SIZE, SIZE);

  const noise = ctx.createImageData(SIZE, SIZE);
  for (let i = 0; i < noise.data.length; i += 4) {
    const v = Math.floor(rand() * 15);
    noise.data[i] = noise.data[i + 1] = noise.data[i + 2] = v;
    noise.data[i + 3] = 18;
  }
  ctx.putImageData(noise, 0, 0);

  return canvas.toDataURL('image/webp', 0.82);
}
