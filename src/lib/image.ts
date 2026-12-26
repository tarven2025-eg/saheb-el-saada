import type { LogoTone } from '@shared/brand';

/** Opens a picked picture; a broken or unsupported file gets a clear answer instead of the browser's own English one. */
export const openPicture = (f: File) => createImageBitmap(f).catch(() => { throw new Error('الصورة دي مش بتفتح. جرّب صورة تانية JPG أو PNG، أو صوّرها من جديد.'); });

/** Resizes a picked photo to a small square JPEG data URL (~20 KB) so it can live on the profile doc. Any input size works. */
export async function shrinkImage(file: File, size = 256, quality = 0.82): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, bad) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => bad(new Error('الصورة دي مش مدعومة، جرّب صورة JPG أو PNG.'));
      i.src = url;
    });
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const sx = (img.naturalWidth - side) / 2, sy = (img.naturalHeight - side) / 2;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
    let q = quality, out = c.toDataURL('image/jpeg', q);
    while (out.length > 140000 && q > 0.4) { q -= 0.1; out = c.toDataURL('image/jpeg', q); }
    return out;
  } finally { URL.revokeObjectURL(url); }
}

/** A logo ready to save: `logoTone` says when it needs a plate behind it (shared/brand.ts). */
export interface ShrunkLogo { logo: string; logoTone: LogoTone }

const draw = (img: CanvasImageSource, sx: number, sy: number, sw: number, sh: number, w: number, h: number) => {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
  c.getContext('2d', { willReadFrequently: true })!.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
  return c;
};

/** The part of the picture that holds the logo: an even margin around it (see-through or one colour) is left out. */
function logoBox(img: HTMLImageElement) {
  const W = img.naturalWidth, H = img.naturalHeight, k = Math.min(1, 240 / Math.max(W, H));
  const c = draw(img, 0, 0, W, H, W * k, H * k), w = c.width, h = c.height;
  const d = c.getContext('2d')!.getImageData(0, 0, w, h).data;
  const px = (x: number, y: number) => { const i = (y * w + x) * 4, a = d[i + 3] / 255; return [d[i] * a, d[i + 1] * a, d[i + 2] * a, d[i + 3]]; };
  const far = (p: number[], q: number[]) => Math.max(...p.map((v, i) => Math.abs(v - q[i]))) > 28;
  const bg = px(0, 0), whole = { x: 0, y: 0, w: W, h: H };
  if ([px(w - 1, 0), px(0, h - 1), px(w - 1, h - 1)].some((p) => far(p, bg))) return whole;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (far(px(x, y), bg)) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return whole;
  const pad = Math.max(2, Math.round(Math.max(x1 - x0, y1 - y0) * 0.05));
  x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(w, x1 + 1 + pad); y1 = Math.min(h, y1 + 1 + pad);
  return { x: x0 / k, y: y0 / k, w: Math.min(W - x0 / k, (x1 - x0) / k), h: Math.min(H - y0 / k, (y1 - y0) / k) };
}

/** Is a good part of it very light, or very dark, on a see-through background? A logo with a background of its own is neither. */
function toneOf(logo: HTMLCanvasElement): LogoTone {
  const { width: w, height: h } = logo, d = logo.getContext('2d')!.getImageData(0, 0, w, h).data;
  let clear = 0, light = 0, dark = 0, all = 0;
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3] / 255, y = (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
    if (a < 0.1) clear++;
    all += a; if (y > 0.78) light += a; else if (y < 0.32) dark += a;
  }
  if (clear < w * h * 0.1 || Math.max(light, dark) < all * 0.2) return null;
  return light > dark ? 'light' : 'dark';
}

/** Shrinks a logo keeping its shape and transparency (PNG/WebP), so it stays small enough to live on the restaurant or branch record. */
export async function shrinkLogo(file: File, maxW = 480, maxH = 240, limit = 140000): Promise<ShrunkLogo> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, bad) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => bad(new Error('الصورة دي مش مدعومة، جرّب صورة JPG أو PNG.'));
      i.src = url;
    });
    const b = logoBox(img);
    let scale = Math.min(1, maxW / b.w, maxH / b.h);
    for (let tries = 0; tries < 6; tries++) {
      const c = draw(img, b.x, b.y, b.w, b.h, b.w * scale, b.h * scale);
      let out = c.toDataURL('image/webp', 0.9);
      if (!out.startsWith('data:image/webp')) out = c.toDataURL('image/png');
      if (out.length <= limit) return { logo: out, logoTone: toneOf(c) };
      scale *= 0.75;
    }
    throw new Error('الصورة كبيرة أوي — جرّب صورة أبسط أو أصغر.');
  } finally { URL.revokeObjectURL(url); }
}
