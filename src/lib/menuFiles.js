const BUDGET = 8_800_000; // base64 chars per request (server limit is ~9.5 MB)
const MAX_PAGES = 60;
const canvasToB64 = (c, q) => c.toDataURL('image/jpeg', q).split(',')[1] ?? '';
function fit(w, h, maxSide) {
    const k = Math.min(1, maxSide / Math.max(w, h));
    return { w: Math.round(w * k), h: Math.round(h * k) };
}
async function imageCanvas(f, maxSide) {
    const bmp = await createImageBitmap(f);
    const { w, h } = fit(bmp.width, bmp.height, maxSide);
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, w, h);
    g.drawImage(bmp, 0, 0, w, h);
    bmp.close();
    return c;
}
async function pdfCanvases(f, maxSide, onPage) {
    const pdfjs = await import('pdfjs-dist');
    const worker = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
    pdfjs.GlobalWorkerOptions.workerSrc = worker;
    const doc = await pdfjs.getDocument({ data: new Uint8Array(await f.arrayBuffer()) }).promise;
    const out = [];
    const n = Math.min(doc.numPages, MAX_PAGES);
    for (let i = 1; i <= n; i++) {
        onPage(i, n);
        const page = await doc.getPage(i);
        const v1 = page.getViewport({ scale: 1 });
        const scale = maxSide / Math.max(v1.width, v1.height);
        const vp = page.getViewport({ scale });
        const c = document.createElement('canvas');
        c.width = Math.round(vp.width);
        c.height = Math.round(vp.height);
        const g = c.getContext('2d');
        g.fillStyle = '#fff';
        g.fillRect(0, 0, c.width, c.height);
        await page.render({ canvasContext: g, viewport: vp }).promise;
        out.push(c);
        page.cleanup();
    }
    await doc.destroy();
    return out;
}
const toB64 = (f) => new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(',')[1] ?? '');
    r.onerror = () => rej(r.error);
    r.readAsDataURL(f);
});
export async function prepareMenuFiles(files, onProgress) {
    // small uploads go as they are (the AI reads a real PDF best)
    const raw = files.reduce((n, f) => n + f.size, 0);
    if (raw * 1.37 < BUDGET && files.length <= 20) {
        return Promise.all(files.map(async (f) => ({ name: f.name, mimeType: f.type || 'application/pdf', data: await toB64(f) })));
    }
    // otherwise: every page becomes a JPEG; shrink until it all fits
    const canvases = [];
    for (const f of files) {
        if (canvases.length >= MAX_PAGES)
            break;
        if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)) {
            const cs = await pdfCanvases(f, 1800, (i, n) => onProgress(`بنجهز صفحة ${i} من ${n} في ${f.name}…`));
            cs.forEach((c, i) => canvases.push({ name: `${f.name} ص${i + 1}`, c }));
        }
        else if (f.type.startsWith('image/')) {
            onProgress(`بنجهز ${f.name}…`);
            canvases.push({ name: f.name, c: await imageCanvas(f, 1800) });
        }
    }
    if (!canvases.length)
        throw new Error('الملف مش PDF ولا صورة.');
    for (const [side, q] of [[1800, 0.8], [1500, 0.72], [1250, 0.65], [1050, 0.6], [900, 0.55], [750, 0.5]]) {
        onProgress('بنضغط الصفحات…');
        const parts = canvases.slice(0, MAX_PAGES).map(({ name, c }) => {
            let cc = c;
            if (Math.max(c.width, c.height) > side) {
                const { w, h } = fit(c.width, c.height, side);
                cc = document.createElement('canvas');
                cc.width = w;
                cc.height = h;
                cc.getContext('2d').drawImage(c, 0, 0, w, h);
            }
            return { name, mimeType: 'image/jpeg', data: canvasToB64(cc, q) };
        });
        if (parts.reduce((n, p) => n + p.data.length, 0) <= BUDGET)
            return parts;
    }
    throw new Error('المنيو فيه صفحات كتير جدًا — ارفع أول 30 صفحة بس.');
}
