import { speak as egyptianVoice, voiceAvailable } from '@/lib/voice';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Ear, Volume2, Eye, RotateCcw } from 'lucide-react';
import { usePrefs } from '@/lib/prefs';
import { useSection } from '@/lib/section';
import { Alert, Button, Card, Empty, PageHeader, cx } from '@/components/ui';
import { shuffle } from '@shared/exam';
import type { MenuItem } from '@shared/data/menu2026';

const NUM = ['', 'واحد', 'اتنين', 'تلاتة'];
const OPENERS = ['لو سمحت، عاوز', 'معلش، هاتلنا', 'إحنا عاوزين', 'ممكن', 'بعد إذنك، عايزين'];
type Line = { item: MenuItem; qty: number };
const ticket = (lines: Line[]) => lines.map((l) => `${l.qty}× ${l.item.nameAr}`).join(' + ');

function makeRound(items: MenuItem[], level: number) {
  const n = Math.min(3, 1 + Math.floor(level / 3));
  const lines: Line[] = shuffle(items, Math.random).slice(0, n).map((item) => ({ item, qty: 1 + Math.floor(Math.random() * (level > 2 ? 3 : 2)) }));
  const speech = `${OPENERS[Math.floor(Math.random() * OPENERS.length)]} ${lines.map((l) => `${NUM[l.qty]} ${l.item.nameAr}`).join('، و')}.`;
  const right = ticket(lines);
  const wrong = new Set<string>();
  const similar = (it: MenuItem) => shuffle(items.filter((x) => x.id !== it.id && x.categoryId === it.categoryId && !lines.some((l) => l.item.id === x.id)), Math.random)[0]
    ?? shuffle(items.filter((x) => !lines.some((l) => l.item.id === x.id)), Math.random)[0];
  for (let t = 0; t < 30 && wrong.size < 3; t++) {
    const k = Math.floor(Math.random() * lines.length);
    const mode = t % 3;
    const v = lines.map((l) => ({ ...l }));
    if (mode === 0) v[k].qty = v[k].qty === 1 ? 2 : v[k].qty - 1;
    else if (mode === 1) { const s = similar(v[k].item); if (s) v[k].item = s; }
    else if (v.length > 1) v.splice(k, 1);
    else { const s = similar(v[0].item); if (s) v.push({ item: s, qty: 1 }); }
    const txt = ticket(v);
    if (txt !== right) wrong.add(txt);
  }
  const options = shuffle([right, ...wrong], Math.random);
  const opener = speech.slice(0, speech.indexOf(' ' + NUM[lines[0].qty] + ' '));
  const clips = [opener.replace(/،/g, ''), ...lines.flatMap((l, i) => [(i ? 'و' : '') + NUM[l.qty], l.item.nameAr.trim()])];
  return { speech, clips, options, correct: options.indexOf(right) };
}

/* Real Egyptian voice (ElevenLabs), recorded once per word and stitched; falls back to the device voice. */
let manifest: Promise<Record<string, string>> | null = null;
const loadManifest = () => (manifest ??= fetch('/voice/manifest.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({})) as Promise<Record<string, string>>);
let playing: HTMLAudioElement | null = null;
async function playClips(keys: string[], rate: number): Promise<boolean> {
  const m = await loadManifest();
  if (!keys.every((k) => m[k])) return false;
  playing?.pause();
  const els = keys.map((k) => { const a = new Audio(`/voice/${m[k]}`); a.preload = 'auto'; a.playbackRate = rate; return a; });
  for (const a of els) {
    playing = a;
    const ok = await new Promise<boolean>((res) => { a.onended = () => res(true); a.onerror = () => res(false); a.onpause = () => { if (!a.ended) res(false); }; a.play().catch(() => res(false)); });
    if (!ok) return true; // interrupted or blocked: never double-speak with the device voice
  }
  return true;
}

export default function ListenOrder() {
  const { play } = usePrefs();
  const { allowedItems } = useSection();
  const items = useMemo(() => allowedItems, [allowedItems]);
  const [level, setLevel] = useState(0);
  const [score, setScore] = useState({ ok: 0, all: 0 });
  const [round, setRound] = useState(() => (items.length >= 4 ? makeRound(items, 0) : null));
  const [picked, setPicked] = useState<number | null>(null);
  const [shown, setShown] = useState(false);
  const voiceOk = useRef<boolean | null>(null);
  const [noVoice, setNoVoice] = useState(false);
  const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;

  async function speak(text: string, clips?: string[]) {
    if (clips && (await playClips(clips, Math.min(1.3, 1 + level * 0.04)))) return;
    // natural Egyptian voice when the platform has it switched on
    if (await voiceAvailable()) { try { await egyptianVoice(text); return; } catch { /* fall back to the phone's voice */ } }
    if (!canSpeak) { setNoVoice(true); return; }
    const voices = window.speechSynthesis.getVoices();
    const ar = voices.find((v) => v.lang.startsWith('ar'));
    if (voices.length && !ar) { voiceOk.current = false; setNoVoice(true); }
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ar-EG';
    if (ar) u.voice = ar;
    u.rate = Math.min(1.35, 0.9 + level * 0.05);
    window.speechSynthesis.speak(u);
  }
  useEffect(() => { if (round) void speak(round.speech, round.clips); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [round]);
  useEffect(() => { if (noVoice && round && picked === null) { setShown(true); const t = setTimeout(() => setShown(false), 2500); return () => clearTimeout(t); } return undefined; }, [noVoice, round, picked, level]);

  if (items.length < 4 || !round) return <div className="max-w-3xl mx-auto"><PageHeader title="اسمع الطلب" icon={<Ear className="size-6" />} /><Empty title="التدريب ده لأقسام المنيو بس" /></div>;

  function pick(k: number) {
    if (picked !== null) return;
    setPicked(k);
    const good = k === round!.correct;
    play(good ? 'ok' : 'bad');
    setScore((s) => ({ ok: s.ok + (good ? 1 : 0), all: s.all + 1 }));
    setLevel((l) => (good ? l + 1 : Math.max(0, l - 1)));
  }
  function next() { setPicked(null); setShown(false); setRound(makeRound(items, level)); }

  return (
    <div className="max-w-3xl mx-auto">
      <PageHeader title="اسمع الطلب" subtitle="الضيف هيقول الطلب مرة واحدة زي الحقيقة — اختار التيكت الصح. كل ما تصيب الطلبات بتطول والكلام بيسرع" icon={<Ear className="size-6" />} />
      {noVoice && <Alert tone="warn">جهازك مفيهوش صوت عربي، فالطلب هيظهر مكتوب لثانيتين ونص بس وبعدين يختفي.</Alert>}
      <Card title={`المستوى ${level + 1}`} subtitle={`صح ${score.ok} من ${score.all} — تمرين، مش داخل في التقييم`}>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => void speak(round.speech, round.clips)}><Volume2 className="size-4" />اسمع تاني</Button>
          {picked === null && !noVoice && <Button variant="ghost" onClick={() => setShown(true)}><Eye className="size-4" />مش سامع؟ اعرض الكلام</Button>}
        </div>
        {(shown || picked !== null) && <p className="mt-3 rounded-xl bg-gold-soft/60 p-3 font-semibold">🗣️ {round.speech}</p>}
        <div className="mt-3 grid gap-2">
          {round.options.map((o, k) => (
            <button key={k} disabled={picked !== null} onClick={() => pick(k)}
              className={cx('rounded-lg border px-3 py-2 text-start text-sm font-semibold', picked !== null && k === round.correct ? 'border-ok bg-teal-soft text-ok' : picked === k ? 'border-crimson bg-crimson-soft text-crimson' : 'border-line hover:border-teal')}>🧾 {o}</button>
          ))}
        </div>
        {picked !== null && <Button className="mt-3" onClick={next}><RotateCcw className="size-4" />الطلب اللي بعده</Button>}
      </Card>
    </div>
  );
}
