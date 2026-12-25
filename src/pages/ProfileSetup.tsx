import { useBranch, ALL, MAIN_BRANCH, SavesToMainNote } from '@/lib/branch';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Star } from 'lucide-react';
import { call, errorMessage } from '@/lib/firebase';
import { useDocData, useRestaurantProfile } from '@/lib/hooks';
import { Alert, Badge, Button, Card, PageHeader, Spinner, cx, useToast } from '@/components/ui';
import {
  DINING_TYPES, EVAL_MODES, SERVICE_STYLES, STYLE_KEYS, styleWeights, usedStyles, withProfileDefaults,
  validateProfile, type DiningType, type EvalMode, type RestaurantProfile, type ServiceStyle,
} from '@shared/profile';

/* «ظبّط إيفرا على مطعمك»: the manager tells us the kind of place, the service styles and how staff are evaluated,
   and the site shapes itself (training focus, KPI pages and the KPI bonus). Used as a first-time wizard
   (/setup/profile) and as the «مطعمي» tab in Settings. */

type Draft = Pick<RestaurantProfile, 'diningType' | 'primaryStyle' | 'otherStyles' | 'evalMode'>;

const choice = (on: boolean) => cx('rounded-2xl border-2 p-3 text-start transition', on ? 'border-teal bg-teal/10' : 'border-line hover:border-teal/50');

function DiningStep({ d, set }: { d: Draft; set: (d: Draft) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {(Object.keys(DINING_TYPES) as DiningType[]).map((k) => {
        const t = DINING_TYPES[k];
        return (
          <button key={k} type="button" className={choice(d.diningType === k)} onClick={() => set({ ...d, diningType: k })}>
            <span className="text-2xl">{t.icon}</span>
            <span className="mt-1 block font-bold">{t.ar}</span>
          </button>
        );
      })}
    </div>
  );
}

function StyleStep({ d, set }: { d: Draft; set: (d: Draft) => void }) {
  const toggle = (s: ServiceStyle) => {
    if (s === d.primaryStyle) return;
    const others = d.otherStyles.includes(s) ? d.otherStyles.filter((x) => x !== s) : [...d.otherStyles, s].slice(0, 4);
    set({ ...d, otherStyles: others });
  };
  const makePrimary = (s: ServiceStyle) => set({ ...d, primaryStyle: s, otherStyles: [d.primaryStyle, ...d.otherStyles].filter((x) => x !== s).slice(0, 4) });
  return (
    <>
      <p className="mb-2 text-sm text-muted">اضغط ⭐ على نوع الخدمة الأساسي عندك، وعلّم على أي نوع تاني بتستخدمه (لحد 4).</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {STYLE_KEYS.map((s) => {
          const st = SERVICE_STYLES[s];
          const primary = d.primaryStyle === s;
          const used = primary || d.otherStyles.includes(s);
          return (
            <div key={s} className={choice(used)}>
              <div className="flex items-start gap-2">
                <span className="text-2xl">{st.icon}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-bold">{st.ar} <span className="text-xs font-normal text-muted">{st.en}</span></p>
                  <p className="text-sm">{st.short}</p>
                  <p className="text-xs text-muted">{st.how}</p>
                </div>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                <Button size="sm" variant={primary ? 'gold' : 'secondary'} onClick={() => makePrimary(s)}><Star className="size-4" /> {primary ? 'الأساسي' : 'خليه الأساسي'}</Button>
                {!primary && <Button size="sm" variant={used ? 'primary' : 'ghost'} onClick={() => toggle(s)}>{used ? <><Check className="size-4" /> بنستخدمه</> : 'بنستخدمه كمان'}</Button>}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

function EvalStep({ d, set }: { d: Draft; set: (d: Draft) => void }) {
  return (
    <div className="grid gap-2">
      {(Object.keys(EVAL_MODES) as EvalMode[]).map((k) => (
        <button key={k} type="button" className={choice(d.evalMode === k)} onClick={() => set({ ...d, evalMode: k })}>
          <span className="font-bold">{EVAL_MODES[k].ar}</span>
          <span className="block text-sm text-muted">{EVAL_MODES[k].desc}</span>
        </button>
      ))}
    </div>
  );
}

/** What the site will do with these answers, in plain words. */
function Summary({ d }: { d: Draft }) {
  const w = styleWeights(d);
  return (
    <div className="space-y-3 text-sm">
      <div>
        <p className="mb-1 font-bold">التدريب هيركّز على:</p>
        <ul className="space-y-1">
          {usedStyles(d).map((s) => (
            <li key={s} className="flex items-center justify-between gap-2 rounded-xl bg-teal/5 px-3 py-1.5">
              <span>{SERVICE_STYLES[s].icon} {SERVICE_STYLES[s].ar}</span>
              <Badge tone={s === d.primaryStyle ? 'gold' : 'teal'}>{Math.round(w[s] * 100)}%</Badge>
            </li>
          ))}
        </ul>
        <p className="mt-1 text-xs text-muted">باقي أنواع الخدمة هتفضل موجودة في الأكاديمية كثقافة عامة، بس مش هتيجي في التدريب اليومي.</p>
      </div>
      <div>
        <p className="mb-1 font-bold">التقييم:</p>
        <p>
          {d.evalMode === 'kpi_bonus' && 'كل موظف ليه درجة KPI شهرية، والحافز بيتحسب منها في المرتب.'}
          {d.evalMode === 'kpi_score' && 'كل موظف ليه درجة KPI شهرية وترتيب، بس الحافز مش هيظهر في المرتب.'}
          {d.evalMode === 'none' && 'مفيش KPI: صفحات الـKPI وسطر الحافز هيختفوا، والموظفين هيتدربوا ويتطوروا بس.'}
        </p>
      </div>
      <p className="text-xs text-muted">تقدر تغيّر أي حاجة من دول بعدين من الإعدادات ← مطعمي.</p>
    </div>
  );
}

const STEPS = ['نوع المكان', 'نوع الخدمة', 'نظام التقييم', 'المراجعة'] as const;

/** The form itself: a step-by-step wizard, or every part on one page (`flat`, for Settings). */
export function ProfileForm({ flat, onSaved, branchId }: { flat?: boolean; onSaved?: () => void; branchId?: string }) {
  const toast = useToast();
  // With a branch chosen up top (or given: a new branch's setup), the service style is saved for that branch only.
  const { selected, nameOf } = useBranch();
  const forBranch = branchId ?? (selected !== ALL && selected !== MAIN_BRANCH ? selected : null);
  const current = useRestaurantProfile();
  // A new branch starts from scratch (or from what was saved for it), never from another branch's answers.
  const saved = useDocData<Partial<RestaurantProfile>>(branchId ? `systemSettings/profile_${branchId}` : null);
  const { profile, loading } = branchId ? { profile: withProfileDefaults(saved.data), loading: saved.loading } : current;
  const [d, setD] = useState<Draft>(profile);
  const [step, setStep] = useState(0);
  const [touchedStyles, setTouchedStyles] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (!loading) setD(profile); }, [loading]); // eslint-disable-line react-hooks/exhaustive-deps
  // Picking the kind of place suggests the usual service styles, until the manager picks them himself.
  const setDining = (n: Draft) => {
    if (!touchedStyles && n.diningType !== d.diningType) {
      const [p, ...o] = DINING_TYPES[n.diningType].suggest;
      setD({ ...n, primaryStyle: p, otherStyles: o });
    } else setD(n);
  };
  const setStyles = (n: Draft) => { setTouchedStyles(true); setD(n); };
  const errs = validateProfile(d);
  const save = async () => {
    setBusy(true);
    try {
      await call('updateSettings', { key: 'profile', value: d, branchId: forBranch });
      toast('ok', forBranch ? `إيفرا اتظبط على ${nameOf(forBranch)} ✓` : 'إيفرا اتظبط على مطعمك ✓');
      onSaved?.();
    } catch (e) { toast('error', errorMessage(e)); }
    setBusy(false);
  };
  if (loading) return <Spinner />;
  const parts = [
    <DiningStep key="d" d={d} set={setDining} />,
    <StyleStep key="s" d={d} set={setStyles} />,
    <EvalStep key="e" d={d} set={setD} />,
    <Summary key="r" d={d} />,
  ];
  if (flat)
    return (
      <div className="space-y-4">
        {STEPS.map((t, i) => <Card key={t} title={`${i + 1}. ${t}`}>{parts[i]}</Card>)}
        {errs.length > 0 && <Alert tone="error">{errs.join(' · ')}</Alert>}
        {!branchId && <SavesToMainNote />}
        <Button loading={busy} disabled={errs.length > 0} onClick={save}>حفظ</Button>
      </div>
    );
  return (
    <Card>
      <div className="mb-4 flex flex-wrap gap-1.5">
        {STEPS.map((t, i) => (
          <button key={t} type="button" onClick={() => setStep(i)} className={cx('rounded-full px-3 py-1 text-xs font-bold', i === step ? 'bg-teal text-white' : i < step ? 'bg-teal/15 text-teal' : 'bg-line/60 text-muted')}>{i + 1}. {t}</button>
        ))}
      </div>
      {parts[step]}
      {step === STEPS.length - 1 && errs.length > 0 && <div className="mt-3"><Alert tone="error">{errs.join(' · ')}</Alert></div>}
      {step === STEPS.length - 1 && !branchId && <SavesToMainNote className="mt-3" />}
      <div className="mt-4 flex justify-between gap-2">
        <Button variant="ghost" disabled={step === 0} onClick={() => setStep(step - 1)}>رجوع</Button>
        {step < STEPS.length - 1 ? <Button onClick={() => setStep(step + 1)}>التالي</Button> : <Button loading={busy} disabled={errs.length > 0} onClick={save}>تمام، ظبّط إيفرا</Button>}
      </div>
    </Card>
  );
}

export default function ProfileSetup() {
  const nav = useNavigate();
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <PageHeader title="ظبّط إيفرا على مطعمك" subtitle="3 أسئلة بس، والموقع كله يتشكّل على طريقة شغلك: التدريب ونوع الخدمة والتقييم." />
      <ProfileForm onSaved={() => nav('/')} />
    </div>
  );
}
