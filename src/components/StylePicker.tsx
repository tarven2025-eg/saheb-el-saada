import { useState } from 'react';
import { Check, Store } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useUiChoice } from '@/lib/uiStyle';
import { call, errorMessage } from '@/lib/firebase';
import { Modal, cx, useToast } from './ui';
import { RESTAURANT_STYLES, STYLE_META, UI_STYLES, type RestaurantStyle, type UiStyle } from '@shared/uiStyle';

function Swatch({ c }: { c: [string, string, string] }) {
  return <span className="flex shrink-0 overflow-hidden rounded-lg border border-line">{c.map((x) => <span key={x} className="block h-9 w-4" style={{ background: x }} />)}</span>;
}

function Option({ on, title, desc, swatch, onClick, busy }: { on: boolean; title: string; desc: string; swatch: [string, string, string]; onClick: () => void; busy?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={busy}
      className={cx('flex w-full items-center gap-3 rounded-2xl border-2 p-2.5 text-start transition', on ? 'border-teal bg-teal-soft' : 'border-line hover:border-teal')}>
      <Swatch c={swatch} />
      <span className="min-w-0 flex-1"><span className="block text-sm font-bold">{title}</span><span className="block text-xs text-muted">{desc}</span></span>
      {on && <Check className="size-5 shrink-0 text-teal" />}
    </button>
  );
}

/** Pick my look; managers also pick the restaurant's default look for everyone. */
export function StylePicker({ onClose }: { onClose: () => void }) {
  const { restaurant, can } = useAuth();
  const toast = useToast();
  const [choice, setChoice] = useUiChoice();
  const [busy, setBusy] = useState(false);
  const rs: RestaurantStyle = restaurant?.uiStyle ?? 'classic';
  const setRs = async (s: RestaurantStyle) => {
    setBusy(true);
    try { await call('setRestaurantStyle', { style: s }); toast('ok', `شكل المطعم بقى: ${STYLE_META[s].ar}`); } catch (e) { toast('error', errorMessage(e)); } finally { setBusy(false); }
  };
  return (
    <Modal open onClose={onClose} title="شكل الموقع">
      <p className="mb-2 text-sm font-bold">الشكل بتاعي (على الجهاز ده)</p>
      <div className="space-y-2">
        <Option on={choice === 'auto'} title="زي المطعم" desc={`حسب اختيار المدير: ${STYLE_META[rs].ar}`} swatch={STYLE_META[rs].swatch} onClick={() => setChoice('auto')} />
        {UI_STYLES.map((s: UiStyle) => <Option key={s} on={choice === s} title={STYLE_META[s].ar} desc={STYLE_META[s].desc} swatch={STYLE_META[s].swatch} onClick={() => setChoice(s)} />)}
      </div>
      <p className="mt-2 text-xs text-muted">🌙 الوضع الليلي شغال مع أي شكل — من زرار القمر فوق.</p>
      {can('manager') && (
        <div className="mt-5 border-t border-line pt-4">
          <p className="mb-2 flex items-center gap-1.5 text-sm font-bold"><Store className="size-4 text-gold" />واجهة المطعم لكل الفريق</p>
          <p className="mb-2 text-xs text-muted">ده الشكل اللي الكل بيشوفه، إلا اللي اختار شكل لنفسه.</p>
          <div className="space-y-2">
            {RESTAURANT_STYLES.map((s) => <Option key={s} on={rs === s} title={STYLE_META[s].ar} desc={STYLE_META[s].desc} swatch={STYLE_META[s].swatch} onClick={() => setRs(s)} busy={busy} />)}
          </div>
        </div>
      )}
    </Modal>
  );
}
