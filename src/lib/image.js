/** Resizes a picked photo to a small square JPEG data URL (~20 KB) so it can live on the profile doc. Any input size works. */
export async function shrinkImage(file, size = 256, quality = 0.82) {
    const url = URL.createObjectURL(file);
    try {
        const img = await new Promise((ok, bad) => {
            const i = new Image();
            i.onload = () => ok(i);
            i.onerror = () => bad(new Error('الصورة دي مش مدعومة، جرّب صورة JPG أو PNG.'));
            i.src = url;
        });
        const side = Math.min(img.naturalWidth, img.naturalHeight);
        const sx = (img.naturalWidth - side) / 2, sy = (img.naturalHeight - side) / 2;
        const c = document.createElement('canvas');
        c.width = c.height = size;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
        let q = quality, out = c.toDataURL('image/jpeg', q);
        while (out.length > 140000 && q > 0.4) {
            q -= 0.1;
            out = c.toDataURL('image/jpeg', q);
        }
        return out;
    }
    finally {
        URL.revokeObjectURL(url);
    }
}
