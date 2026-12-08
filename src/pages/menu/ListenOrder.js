import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useMemo, useRef, useState } from 'react';
import { Ear, Volume2, Eye, RotateCcw } from 'lucide-react';
import { usePrefs } from '@/lib/prefs';
import { useSection } from '@/lib/section';
import { Alert, Button, Card, Empty, PageHeader, cx } from '@/components/ui';
import { shuffle } from '@shared/exam';
const NUM = ['', 'واحد', 'اتنين', 'تلاتة'];
const OPENERS = ['لو سمحت، عاوز', 'معلش، هاتلنا', 'إحنا عاوزين', 'ممكن', 'بعد إذنك، عايزين'];
const ticket = (lines) => lines.map((l) => `${l.qty}× ${l.item.nameAr}`).join(' + ');
function makeRound(items, level) {
    const n = Math.min(3, 1 + Math.floor(level / 3));
    const lines = shuffle(items, Math.random).slice(0, n).map((item) => ({ item, qty: 1 + Math.floor(Math.random() * (level > 2 ? 3 : 2)) }));
    const speech = `${OPENERS[Math.floor(Math.random() * OPENERS.length)]} ${lines.map((l) => `${NUM[l.qty]} ${l.item.nameAr}`).join('، و')}.`;
    const right = ticket(lines);
    const wrong = new Set();
    const similar = (it) => shuffle(items.filter((x) => x.id !== it.id && x.categoryId === it.categoryId && !lines.some((l) => l.item.id === x.id)), Math.random)[0]
        ?? shuffle(items.filter((x) => !lines.some((l) => l.item.id === x.id)), Math.random)[0];
    for (let t = 0; t < 30 && wrong.size < 3; t++) {
        const k = Math.floor(Math.random() * lines.length);
        const mode = t % 3;
        const v = lines.map((l) => ({ ...l }));
        if (mode === 0)
            v[k].qty = v[k].qty === 1 ? 2 : v[k].qty - 1;
        else if (mode === 1) {
            const s = similar(v[k].item);
            if (s)
                v[k].item = s;
        }
        else if (v.length > 1)
            v.splice(k, 1);
        else {
            const s = similar(v[0].item);
            if (s)
                v.push({ item: s, qty: 1 });
        }
        const txt = ticket(v);
        if (txt !== right)
            wrong.add(txt);
    }
    const options = shuffle([right, ...wrong], Math.random);
    const opener = speech.slice(0, speech.indexOf(' ' + NUM[lines[0].qty] + ' '));
    const clips = [opener.replace(/،/g, ''), ...lines.flatMap((l, i) => [(i ? 'و' : '') + NUM[l.qty], l.item.nameAr.trim()])];
    return { speech, clips, options, correct: options.indexOf(right) };
}
/* Real Egyptian voice (ElevenLabs), recorded once per word and stitched; falls back to the device voice. */
let manifest = null;
const loadManifest = () => (manifest ??= fetch('/voice/manifest.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({})));
let playing = null;
async function playClips(keys, rate) {
    const m = await loadManifest();
    if (!keys.every((k) => m[k]))
        return false;
    playing?.pause();
    const els = keys.map((k) => { const a = new Audio(`/voice/${m[k]}`); a.preload = 'auto'; a.playbackRate = rate; return a; });
    for (const a of els) {
        playing = a;
        const ok = await new Promise((res) => { a.onended = () => res(true); a.onerror = () => res(false); a.onpause = () => { if (!a.ended)
            res(false); }; a.play().catch(() => res(false)); });
        if (!ok)
            return true; // interrupted or blocked: never double-speak with the device voice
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
    const [picked, setPicked] = useState(null);
    const [shown, setShown] = useState(false);
    const voiceOk = useRef(null);
    const [noVoice, setNoVoice] = useState(false);
    const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;
    async function speak(text, clips) {
        if (clips && (await playClips(clips, Math.min(1.3, 1 + level * 0.04))))
            return;
        if (!canSpeak) {
            setNoVoice(true);
            return;
        }
        const voices = window.speechSynthesis.getVoices();
        const ar = voices.find((v) => v.lang.startsWith('ar'));
        if (voices.length && !ar) {
            voiceOk.current = false;
            setNoVoice(true);
        }
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.lang = 'ar-EG';
        if (ar)
            u.voice = ar;
        u.rate = Math.min(1.35, 0.9 + level * 0.05);
        window.speechSynthesis.speak(u);
    }
    useEffect(() => { if (round)
        void speak(round.speech, round.clips); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [round]);
    useEffect(() => { if (noVoice && round && picked === null) {
        setShown(true);
        const t = setTimeout(() => setShown(false), 2500);
        return () => clearTimeout(t);
    } return undefined; }, [noVoice, round, picked, level]);
    if (items.length < 4 || !round)
        return _jsxs("div", { className: "max-w-3xl mx-auto", children: [_jsx(PageHeader, { title: "\u0627\u0633\u0645\u0639 \u0627\u0644\u0637\u0644\u0628", icon: _jsx(Ear, { className: "size-6" }) }), _jsx(Empty, { title: "\u0627\u0644\u062A\u062F\u0631\u064A\u0628 \u062F\u0647 \u0644\u0623\u0642\u0633\u0627\u0645 \u0627\u0644\u0645\u0646\u064A\u0648 \u0628\u0633" })] });
    function pick(k) {
        if (picked !== null)
            return;
        setPicked(k);
        const good = k === round.correct;
        play(good ? 'ok' : 'bad');
        setScore((s) => ({ ok: s.ok + (good ? 1 : 0), all: s.all + 1 }));
        setLevel((l) => (good ? l + 1 : Math.max(0, l - 1)));
    }
    function next() { setPicked(null); setShown(false); setRound(makeRound(items, level)); }
    return (_jsxs("div", { className: "max-w-3xl mx-auto", children: [_jsx(PageHeader, { title: "\u0627\u0633\u0645\u0639 \u0627\u0644\u0637\u0644\u0628", subtitle: "\u0627\u0644\u0636\u064A\u0641 \u0647\u064A\u0642\u0648\u0644 \u0627\u0644\u0637\u0644\u0628 \u0645\u0631\u0629 \u0648\u0627\u062D\u062F\u0629 \u0632\u064A \u0627\u0644\u062D\u0642\u064A\u0642\u0629 \u2014 \u0627\u062E\u062A\u0627\u0631 \u0627\u0644\u062A\u064A\u0643\u062A \u0627\u0644\u0635\u062D. \u0643\u0644 \u0645\u0627 \u062A\u0635\u064A\u0628 \u0627\u0644\u0637\u0644\u0628\u0627\u062A \u0628\u062A\u0637\u0648\u0644 \u0648\u0627\u0644\u0643\u0644\u0627\u0645 \u0628\u064A\u0633\u0631\u0639", icon: _jsx(Ear, { className: "size-6" }) }), noVoice && _jsx(Alert, { tone: "warn", children: "\u062C\u0647\u0627\u0632\u0643 \u0645\u0641\u064A\u0647\u0648\u0634 \u0635\u0648\u062A \u0639\u0631\u0628\u064A\u060C \u0641\u0627\u0644\u0637\u0644\u0628 \u0647\u064A\u0638\u0647\u0631 \u0645\u0643\u062A\u0648\u0628 \u0644\u062B\u0627\u0646\u064A\u062A\u064A\u0646 \u0648\u0646\u0635 \u0628\u0633 \u0648\u0628\u0639\u062F\u064A\u0646 \u064A\u062E\u062A\u0641\u064A." }), _jsxs(Card, { title: `المستوى ${level + 1}`, subtitle: `صح ${score.ok} من ${score.all} — تمرين، مش داخل في التقييم`, children: [_jsxs("div", { className: "flex flex-wrap gap-2", children: [_jsxs(Button, { variant: "secondary", onClick: () => void speak(round.speech, round.clips), children: [_jsx(Volume2, { className: "size-4" }), "\u0627\u0633\u0645\u0639 \u062A\u0627\u0646\u064A"] }), picked === null && !noVoice && _jsxs(Button, { variant: "ghost", onClick: () => setShown(true), children: [_jsx(Eye, { className: "size-4" }), "\u0645\u0634 \u0633\u0627\u0645\u0639\u061F \u0627\u0639\u0631\u0636 \u0627\u0644\u0643\u0644\u0627\u0645"] })] }), (shown || picked !== null) && _jsxs("p", { className: "mt-3 rounded-xl bg-gold-soft/60 p-3 font-semibold", children: ["\uD83D\uDDE3\uFE0F ", round.speech] }), _jsx("div", { className: "mt-3 grid gap-2", children: round.options.map((o, k) => (_jsxs("button", { disabled: picked !== null, onClick: () => pick(k), className: cx('rounded-lg border px-3 py-2 text-start text-sm font-semibold', picked !== null && k === round.correct ? 'border-ok bg-teal-soft text-ok' : picked === k ? 'border-crimson bg-crimson-soft text-crimson' : 'border-line hover:border-teal'), children: ["\uD83E\uDDFE ", o] }, k))) }), picked !== null && _jsxs(Button, { className: "mt-3", onClick: next, children: [_jsx(RotateCcw, { className: "size-4" }), "\u0627\u0644\u0637\u0644\u0628 \u0627\u0644\u0644\u064A \u0628\u0639\u062F\u0647"] })] })] }));
}
