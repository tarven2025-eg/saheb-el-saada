import { useSearchParams } from 'react-router-dom';
import { SECTIONS, UPLOAD_SECTIONS, type SectionId } from '@shared/sections';
import { cx } from '@/components/ui';
import { openPicture } from './image';

/** Which section the upload page works on: `?s=` in the URL ('' = the whole restaurant). */
export function useUploadSection() {
  const [sp, setSp] = useSearchParams();
  const s = sp.get('s') ?? '';
  const section: SectionId | '' = (UPLOAD_SECTIONS as readonly string[]).includes(s) ? (s as SectionId) : '';
  const setSection = (v: SectionId | '') => setSp((p) => { const n = new URLSearchParams(p); if (v) n.set('s', v); else n.delete('s'); return n; }, { replace: true });
  return { section, setSection };
}

/** Upload files to base64: photos are shrunk to a JPEG, PDFs go as they are. */
export async function fileToUpload(f: File): Promise<{ mimeType: string; data: string }> {
  if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)) {
    if (f.size > 7_000_000) throw new Error('ملف الـPDF كبير أوي — ابعته أصغر من 7 ميجا أو صوّر الصفحة.');
    const buf = new Uint8Array(await f.arrayBuffer());
    let bin = '';
    for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    return { mimeType: 'application/pdf', data: btoa(bin) };
  }
  const bmp = await openPicture(f);
  const k = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  const g = c.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return { mimeType: 'image/jpeg', data: c.toDataURL('image/jpeg', 0.85).split(',')[1] ?? '' };
}

/** Chips to switch section. A whole-restaurant uploader (GM) also gets «كل المطعم». */
export function SectionChips({ whole, mine, value, onChange }: { whole: boolean; mine: SectionId[]; value: SectionId | ''; onChange: (s: SectionId | '') => void }) {
  const opts: (SectionId | '')[] = whole ? ['', ...UPLOAD_SECTIONS] : mine;
  if (opts.length < 2) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {opts.map((s) => (
        <button key={s || 'all'} type="button" onClick={() => onChange(s)}
          className={cx('rounded-full border px-3 py-1.5 text-sm font-semibold', value === s ? 'border-gold bg-gold-soft text-gold' : 'border-line text-muted')}>
          {s ? `${SECTIONS[s].icon} ${SECTIONS[s].ar}` : '🏠 كل المطعم'}
        </button>
      ))}
    </div>
  );
}
