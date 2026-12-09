import { useRef, useState } from 'react';
import { Loader2, Mic, Square, Volume2 } from 'lucide-react';
import { speak, stopSpeaking, startRecording, useSpeaking, useVoiceOn } from '@/lib/voice';
import { errorMessage } from '@/lib/firebase';
import { useToast, cx } from '@/components/ui';

/** "Read it to me" button (Egyptian voice). Hidden when voice isn't switched on for the platform. */
export function SpeakButton({ text, id, className, label = 'اسمع' }: { text: string; id?: string; className?: string; label?: string | null }) {
  const on = useVoiceOn();
  const key = id ?? text;
  const playing = useSpeaking(key);
  const [loading, setLoading] = useState(false);
  const toast = useToast();
  if (!on || !text.trim()) return null;
  return (
    <button type="button" aria-label={playing ? 'وقّف الصوت' : 'اسمع بالصوت'} title={playing ? 'وقّف' : 'اسمع'}
      className={cx('inline-flex items-center gap-1 rounded-full border border-teal/40 bg-teal/5 px-2.5 py-1 text-xs font-semibold text-teal hover:bg-teal/10', className)}
      onClick={async () => {
        if (playing) { stopSpeaking(); return; }
        setLoading(true);
        try { await speak(text, key); } catch (e) { toast('error', errorMessage(e)); } finally { setLoading(false); }
      }}>
      {loading ? <Loader2 className="size-4 animate-spin" /> : playing ? <Square className="size-3.5" /> : <Volume2 className="size-4" />}
      {label && <span>{playing ? 'وقّف' : label}</span>}
    </button>
  );
}

/** Hold-free mic: tap to talk, tap again to send. The recognized text goes to onText. */
export function MicButton({ onText, disabled, className }: { onText: (t: string) => void; disabled?: boolean; className?: string }) {
  const on = useVoiceOn();
  const [state, setState] = useState<'idle' | 'rec' | 'busy'>('idle');
  const rec = useRef<Awaited<ReturnType<typeof startRecording>> | null>(null);
  const toast = useToast();
  if (!on) return null;
  return (
    <button type="button" disabled={disabled || state === 'busy'} aria-label={state === 'rec' ? 'خلصت كلام' : 'اتكلم بدل ما تكتب'} title={state === 'rec' ? 'خلصت' : 'اتكلم'}
      className={cx('grid size-11 shrink-0 place-items-center rounded-xl border', state === 'rec' ? 'animate-pulse border-crimson bg-crimson text-white' : 'border-line text-muted hover:border-teal hover:text-teal', className)}
      onClick={async () => {
        if (state === 'idle') {
          stopSpeaking();
          try { rec.current = await startRecording(); setState('rec'); } catch (e) { toast('error', e instanceof Error && e.name === 'NotAllowedError' ? 'اسمح للموقع يستخدم المايك من إعدادات المتصفح.' : errorMessage(e)); }
          return;
        }
        if (state === 'rec' && rec.current) {
          setState('busy');
          try { const t = await rec.current.stop(); if (t) onText(t); else toast('error', 'مسمعتش حاجة — دوس على المايك واتكلم.'); }
          catch (e) { toast('error', errorMessage(e)); }
          finally { rec.current = null; setState('idle'); }
        }
      }}>
      {state === 'busy' ? <Loader2 className="size-5 animate-spin" /> : state === 'rec' ? <Square className="size-4" /> : <Mic className="size-5" />}
    </button>
  );
}
