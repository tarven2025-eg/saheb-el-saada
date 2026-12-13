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

/** Shrinks a logo keeping its shape and transparency (PNG/WebP), so it stays small enough to live on the restaurant doc. */
export async function shrinkLogo(file: File, maxW = 480, maxH = 240, limit = 140000): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, bad) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => bad(new Error('الصورة دي مش مدعومة، جرّب صورة JPG أو PNG.'));
      i.src = url;
    });
    let scale = Math.min(1, maxW / img.naturalWidth, maxH / img.naturalHeight);
    for (let tries = 0; tries < 6; tries++) {
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * scale));
      c.height = Math.max(1, Math.round(img.naturalHeight * scale));
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
      let out = c.toDataURL('image/webp', 0.9);
      if (!out.startsWith('data:image/webp')) out = c.toDataURL('image/png');
      if (out.length <= limit) return out;
      scale *= 0.75;
    }
    throw new Error('الصورة كبيرة أوي — جرّب صورة أبسط أو أصغر.');
  } finally { URL.revokeObjectURL(url); }
}
