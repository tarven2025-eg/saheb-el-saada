import { useEffect, useMemo, useState } from 'react';
import { useBranch } from '@/lib/branch';
import { Link, useSearchParams } from 'react-router-dom';
import { Printer, FileSpreadsheet, ArrowRight } from 'lucide-react';
import { call, errorMessage } from '@/lib/firebase';
import { useAuth } from '@/lib/auth';
import { LogoImg, useBrandOf } from '@/lib/brand';
import type { Brand } from '@shared/brand';
import { Alert, Button, Spinner } from '@/components/ui';
import { fmtNum, monthLabel } from '@/lib/format';
import { cycleRangeAr, localDate, monthDays, monthKey } from '@shared/dates';
import { slipOf, sheetRow, sheetHead, amountInWords, GRADE_AR, type PayRow } from '@shared/payReport';
import { kpiPayMode, widestEvalMode, type EvalMode } from '@shared/profile';
import { downloadXlsx } from '@/lib/xlsxWrite';
import { useFeaturesOff } from '@/lib/platformConfig';
import { FeatureOff } from '@/components/PlatformAnnouncement';
import { SECTIONS, SECTION_IDS, isSectionId } from '@shared/sections';

const egp = (n: number) => `${fmtNum(n)} ج`;

/** Printable payroll: one payslip per employee (each on its own page) or the full sheet. Print → "Save as PDF" for a PDF. */
export default function PayPrint() {
  const payrollOff = useFeaturesOff().includes('payroll');
  const [sp, setSp] = useSearchParams();
  const month = /^\d{4}-\d{2}$/.test(sp.get('month') ?? '') ? sp.get('month')! : monthKey(localDate());
  const mode = sp.get('mode') === 'sheet' ? 'sheet' : 'slips';
  const only = sp.get('id');
  /** Section filter: a section id, 'none' (not placed in a section) or null = everyone. */
  const sec = sp.get('sec');
  const go = (p: Record<string, string | null>) => { const n: Record<string, string | null> = { month, mode, id: only, sec, ...p }; setSp(Object.fromEntries(Object.entries(n).filter(([, v]) => v)) as Record<string, string>); };
  const { restaurant } = useAuth();
  const [rowsAll, setRows] = useState<PayRow[] | null>(null);
  const { inBranch, current } = useBranch();
  const rows = useMemo(() => rowsAll?.filter(inBranch) ?? null, [rowsAll, inBranch]);
  const [evalMode, setEvalMode] = useState<EvalMode>('kpi_bonus');
  const kmode = kpiPayMode({ evalMode: widestEvalMode((rows ?? []).map((r) => r.evalMode ?? evalMode), evalMode) });
  const head = useMemo(() => sheetHead(kmode), [kmode]);
  const [err, setErr] = useState('');
  useEffect(() => { setRows(null); call<{ rows: PayRow[]; evalMode?: EvalMode }>('paySheet', { month }).then((r) => { setRows(r.rows); if (r.evalMode) setEvalMode(r.evalMode); }).catch((e) => setErr(errorMessage(e))); }, [month]);

  const secsHere = useMemo(() => { const have = new Set((rows ?? []).map((r) => (isSectionId(r.section) ? r.section : 'none'))); return [...SECTION_IDS.filter((x) => have.has(x)), ...(have.has('none') ? ['none'] : [])]; }, [rows]);
  const secLabel = (x: string) => (isSectionId(x) ? `${SECTIONS[x].icon} ${SECTIONS[x].ar}` : 'بدون قسم');
  const list = useMemo(() => (rows ?? []).filter((r) => (!only || r.employeeId === only) && (!sec || (sec === 'none' ? !isSectionId(r.section) : r.section === sec))).sort((a, b) => Number(b.hasRate) - Number(a.hasRate) || a.code.localeCompare(b.code, 'en', { numeric: true })), [rows, only, sec]);
  const priced = list.filter((r) => r.hasRate);
  // A branch with its own logo pays in its own name; the others in the restaurant's (plus the branch on screen).
  const headOf = (b: Brand) => ({ name: b.own ? b.name : `${b.name || 'المطعم'}${current ? ` – ${current.nameAr}` : ''}`, logo: b.logo ?? (restaurant?.isSaada ? '/brand/saada-logo.webp' : null), uploaded: !!b.logo, tone: b.tone });
  const brandOf = useBrandOf(), screen = headOf(brandOf(current?.id));
  const range = cycleRangeAr(month);
  const printedOn = new Date().toLocaleDateString('ar-EG-u-nu-latn');
  const sheet = useMemo(() => {
    const body = list.map((r) => sheetRow(r, monthDays(month).length, kmode));
    const totals = head.map((h, i) => (i === 1 ? 'الإجمالي' : i < 10 || h === 'تقييم الـ KPI %' || h === 'التقدير' || h === 'الحالة' ? '' : body.reduce((s, r) => s + (typeof r[i] === 'number' ? (r[i] as number) : 0), 0)));
    return { body, totals };
  }, [list, kmode, head, month]);
  const excel = () => downloadXlsx(`كشف-مرتبات-${month}${sec ? `-${isSectionId(sec) ? SECTIONS[sec].ar : 'بدون-قسم'}` : ''}.xlsx`, `مرتبات ${month}`, [head, ...sheet.body, sheet.totals], { boldLast: true });

  if (payrollOff) return <FeatureOff />;
  return (
    <div className="payprint" dir="rtl">
      <style>{`
        .payprint { background: #e9e4d8; min-height: 100vh; padding: 16px; color: #1d1d1b; font-family: Cairo, system-ui, sans-serif; }
        .pp-bar { max-width: 1100px; margin: 0 auto 16px; display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
        .pp-tab { border: 1px solid #c9bfa6; border-radius: 999px; padding: 4px 14px; font-weight: 700; font-size: 14px; background: #fff; }
        .pp-tab[aria-pressed="true"] { background: #0e5e4b; color: #fff; border-color: #0e5e4b; }
        .pp-page { --em: #0b4540; --gold: #c79a2e; --gold2: #f0cc70; --cream: #f7f2e6; --line: #e5dcc7; background: #fff; width: 210mm; min-height: 287mm; margin: 0 auto 16px; padding: 10mm 12mm; box-shadow: 0 4px 18px #0002; break-after: page; page-break-after: always; display: flex; flex-direction: column; position: relative; }
        .pp-page:last-child { break-after: auto; page-break-after: auto; }
        .pp-band { display: flex; justify-content: space-between; align-items: center; gap: 12px; background: var(--em); color: #f5efe2; border-radius: 16px; padding: 12px 18px; position: relative; overflow: hidden; }
        .pp-band::after { content: ""; position: absolute; inset: auto -40px -60px auto; width: 180px; height: 180px; border-radius: 50%; background: radial-gradient(circle, #e0a82e33, transparent 70%); }
        .pp-band .pp-logo { max-height: 52px; max-width: 170px; object-fit: contain; display: block; background: #fff8; border-radius: 10px; padding: 3px 6px; }
        .pp-band .pp-logo.logo-light { background: none; } .pp-band .pp-logo.logo-dark { background: #fffdf7; }
        .pp-brand { font-size: 21px; font-weight: 800; color: #fff; line-height: 1.3; } .pp-sub { font-size: 11.5px; opacity: .8; }
        .pp-ttl { text-align: left; } .pp-ttl b { display: block; font-size: 24px; font-weight: 900; color: var(--gold2); line-height: 1.2; }
        .pp-pill { display: inline-block; margin-top: 4px; border: 1px solid #f0cc7088; border-radius: 999px; padding: 1px 10px; font-size: 11.5px; }
        .pp-muted { color: #6f6a5c; font-size: 12px; }
        .pp-info { display: grid; grid-template-columns: 2fr 1fr 1fr 1fr; gap: 0; margin: 12px 0 10px; border: 1px solid var(--line); border-radius: 12px; overflow: hidden; }
        .pp-info div { padding: 7px 11px; border-inline-start: 1px solid var(--line); } .pp-info div:first-child { border-inline-start: none; background: var(--cream); }
        .pp-info small { display: block; color: #7a7462; font-size: 10.5px; } .pp-info b { font-size: 14px; }
        .pp-days { display: grid; grid-template-columns: repeat(6, 1fr); gap: 6px; margin-bottom: 12px; }
        .pp-days div { background: var(--cream); border-radius: 10px; text-align: center; padding: 6px 4px; } .pp-days b { display: block; font-size: 19px; line-height: 1.3; color: var(--em); } .pp-days small { font-size: 10.5px; color: #555; }
        .pp-days .bad b { color: #a3242f; }
        .pp-tbl { width: 100%; border-collapse: separate; border-spacing: 0; font-size: 12.8px; border: 1px solid var(--line); border-radius: 12px; overflow: hidden; }
        .pp-tbl th { background: var(--em); color: #f5efe2; font-weight: 700; font-size: 12px; padding: 7px 10px; text-align: right; }
        .pp-tbl th.n, .pp-tbl td.n { text-align: left; width: 96px; white-space: nowrap; }
        .pp-tbl td { padding: 6px 10px; border-top: 1px solid #efe8d7; vertical-align: top; } .pp-tbl tr:nth-child(even) td { background: #fcfaf4; }
        .pp-tbl td small { display: block; color: #7a7462; font-size: 10.5px; line-height: 1.5; }
        .pp-tbl td.plus { color: #0e6b52; font-weight: 800; } .pp-tbl td.minus { color: #a3242f; font-weight: 800; }
        .pp-tbl tr.pp-group td { background: var(--cream) !important; font-weight: 800; font-size: 12px; color: #5b5546; padding: 4px 10px; }
        .pp-tbl tr.pp-tot td { background: #f1ead8 !important; font-weight: 900; border-top: 2px solid var(--em); }
        .pp-kpi { margin-top: 10px; display: grid; grid-template-columns: auto 1fr; gap: 6px 14px; align-items: center; border: 1px solid #ecd391; background: #fffaf0; border-radius: 12px; padding: 8px 12px; font-size: 12px; }
        .pp-ring { width: 54px; height: 54px; border-radius: 50%; display: grid; place-items: center; font-weight: 900; font-size: 14px; color: var(--em); grid-row: span 2; }
        .pp-ring span { width: 42px; height: 42px; border-radius: 50%; background: #fffaf0; display: grid; place-items: center; }
        .pp-kpi ul { margin: 0; padding: 0 16px; columns: 2; color: #4c473b; }
        .pp-net { margin-top: 12px; display: flex; justify-content: space-between; align-items: center; gap: 12px; background: linear-gradient(135deg, #082f2c, #0b4540 60%, #0f6158); color: #fff; border-radius: 16px; padding: 12px 20px; }
        .pp-net .l { font-size: 12px; opacity: .9; line-height: 1.7; } .pp-net .l b { display: block; font-size: 15px; color: var(--gold2); opacity: 1; }
        .pp-net .v { font-size: 34px; font-weight: 900; color: var(--gold2); white-space: nowrap; }
        .pp-words { margin-top: 6px; font-size: 12.5px; color: #3d3a31; background: var(--cream); border-radius: 10px; padding: 6px 12px; }
        .pp-ack { margin-top: 22px; font-size: 12px; color: #3d3a31; }
        .pp-sign { display: grid; grid-template-columns: repeat(3, 1fr); gap: 18px; margin-top: 26px; font-size: 12px; text-align: center; } .pp-sign div { border-top: 1px solid #333; padding-top: 5px; }
        .pp-sign small { display: block; color: #8a8372; font-size: 10.5px; }
        .pp-foot { margin-top: auto; padding-top: 14px; font-size: 10px; color: #8a8372; text-align: center; }
        .pp-head { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 3px solid #0b4540; padding-bottom: 8px; }
        .pp-head .pp-logo { max-height: 46px; max-width: 170px; object-fit: contain; display: block; margin-bottom: 4px; }
        .pp-head .pp-brand { font-size: 22px; color: #0b4540; }
        .pp-title { text-align: left; } .pp-title b { font-size: 20px; display: block; }
        .pp-sheet { background: #fff; max-width: 100%; margin: 0 auto; padding: 10mm; box-shadow: 0 4px 18px #0002; overflow-x: auto; }
        .pp-grid { border-collapse: collapse; font-size: 10.5px; width: 100%; } .pp-grid th, .pp-grid td { border: 1px solid #bbb; padding: 3px 4px; text-align: center; white-space: nowrap; }
        .pp-grid th { background: #f3e9d2; } .pp-grid td:nth-child(2) { text-align: right; } .pp-grid tr.pp-total td { font-weight: 800; background: #f3e9d2; }
        @media screen and (max-width: 820px) { .pp-page { width: 100%; min-height: 0; padding: 12px; } .pp-info { grid-template-columns: 1fr 1fr; } .pp-days { grid-template-columns: repeat(3, 1fr); } .pp-net .v { font-size: 26px; } }
        @media print {
          @page { size: A4 ${mode === 'sheet' ? 'landscape' : 'portrait'}; margin: ${mode === 'sheet' ? '8mm' : '0'}; }
          html, body { background: #fff !important; }
          .payprint { background: #fff; padding: 0; } .pp-bar { display: none !important; }
          .pp-page { box-shadow: none; margin: 0; width: 210mm; min-height: 297mm; }
          .pp-sheet { box-shadow: none; padding: 0; overflow: visible; } .pp-grid { font-size: 7.5px; table-layout: auto; } .pp-grid th, .pp-grid td { white-space: normal; padding: 2px 2px; } .pp-grid th { font-size: 7px; line-height: 1.15; } .pp-grid td:first-child { white-space: nowrap; }
          * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        }
      `}</style>

      <div className="pp-bar">
        <Link to="/payroll" className="inline-flex items-center gap-1 text-sm font-bold text-[#0e5e4b]"><ArrowRight className="size-4" /> المرتبات</Link>
        <button className="pp-tab" aria-pressed={mode === 'slips'} onClick={() => go({ mode: 'slips' })}>ورق القبض</button>
        <button className="pp-tab" aria-pressed={mode === 'sheet'} onClick={() => go({ mode: 'sheet', id: null })}>الكشف الكامل</button>
        <span className="text-sm font-bold">{monthLabel(month)}</span>
        <span className="ms-auto flex gap-2">
          <Button size="sm" onClick={() => window.print()} disabled={!rows}><Printer className="size-4" /> اطبع / PDF</Button>
          <Button size="sm" variant="secondary" onClick={excel} disabled={!rows}><FileSpreadsheet className="size-4" /> Excel</Button>
        </span>
      </div>
      {rows && !only && secsHere.length > 1 && (
        <div className="pp-bar">
          <span className="text-sm font-bold">القسم:</span>
          <button className="pp-tab" aria-pressed={!sec} onClick={() => go({ sec: null })}>الكل ({rows.length})</button>
          {secsHere.map((x) => (
            <button key={x} className="pp-tab" aria-pressed={sec === x} onClick={() => go({ sec: x })}>
              {secLabel(x)} ({rows.filter((r) => (x === 'none' ? !isSectionId(r.section) : r.section === x)).length})
            </button>
          ))}
        </div>
      )}
      {err && <div className="mx-auto max-w-xl"><Alert tone="error">{err}</Alert></div>}
      {!rows && !err && <Spinner />}
      {rows && mode === 'slips' && !priced.length && <div className="mx-auto max-w-xl"><Alert tone="info">مفيش موظفين ليهم مرتب متسجل الشهر ده.</Alert></div>}

      {rows && mode === 'slips' && priced.map((r) => {
        const s = slipOf(r); const d = r.days; const { name, logo, tone } = headOf(brandOf(r.branchId));
        return (
          <section key={r.employeeId} className="pp-page">
            <div className="pp-band">
              <div>{logo && <LogoImg logo={logo} tone={tone} name="" on="band" className="pp-logo" />}{!logo && <div className="pp-brand">{name}</div>}<div className="pp-sub">{logo ? name : 'ورقة قبض — توضع في ظرف الموظف'}</div></div>
              <div className="pp-ttl"><b>قسيمة مرتب</b><span className="pp-pill">شهر {monthLabel(month)}{range ? ` · ${range}` : ''}</span></div>
            </div>
            <div className="pp-info">
              <div><small>اسم الموظف</small><b>{r.name}</b></div>
              <div><small>الكود</small><b dir="ltr">{r.code || '—'}</b></div>
              <div><small>الوظيفة</small><b>{r.position || '—'}</b></div>
              <div><small>الوردية</small><b>{r.shift || '—'}</b></div>
            </div>
            <div className="pp-days">
              <div><b>{d?.cycleDays ?? monthDays(month).length}</b><small>أيام الشهر</small></div>
              <div><b>{d?.presentDays ?? '—'}</b><small>أيام شغل فعلية</small></div>
              <div><b>{d?.offDays ?? '—'}</b><small>أجازات</small></div>
              <div><b>{d?.excusedAbsences ?? '—'}</b><small>غياب بإذن</small></div>
              <div className={d?.unexcusedAbsences ? 'bad' : ''}><b>{d?.unexcusedAbsences ?? '—'}</b><small>غياب بدون إذن</small></div>
              <div className={d?.lateArrivals ? 'bad' : ''}><b>{d?.lateArrivals ?? '—'}</b><small>مرات تأخير</small></div>
            </div>
            <table className="pp-tbl">
              <thead><tr><th>البيان</th><th className="n">مستحقات</th><th className="n">استقطاعات</th></tr></thead>
              <tbody>
                <tr className="pp-group"><td colSpan={3}>المستحقات</td></tr>
                {s.earnings.map((l, i) => <tr key={`e${i}`}><td>{l.label}{l.note && <small>{l.note}</small>}</td><td className="n plus">{egp(l.amount)}</td><td className="n" /></tr>)}
                <tr className="pp-group"><td colSpan={3}>الاستقطاعات</td></tr>
                {s.deductions.length ? s.deductions.map((l, i) => <tr key={`d${i}`}><td>{l.label}{l.note && <small>{l.note}</small>}</td><td className="n" /><td className="n minus">{egp(l.amount)}</td></tr>)
                  : <tr><td className="pp-muted">مفيش أي استقطاعات الشهر ده 👏</td><td className="n" /><td className="n minus">{egp(0)}</td></tr>}
                <tr className="pp-tot"><td>الإجمالي</td><td className="n plus">{egp(s.totalEarnings)}</td><td className="n minus">{egp(s.totalDeductions)}</td></tr>
              </tbody>
            </table>
            {r.kpiInfo && (() => { const k = Math.max(0, Math.min(100, Math.round(r.kpiInfo.total))); return (
              <div className="pp-kpi">
                <div className="pp-ring" style={{ background: `conic-gradient(#0b4540 ${k * 3.6}deg, #eadfc2 0)` }}><span>{k}%</span></div>
                <b>{kmode === 'pay' ? 'تقييم الـ KPI' : 'تقييم الأداء الشهري (مش مرتبط بالمرتب)'}: {GRADE_AR[r.kpiInfo.grade] ?? ''}</b>
                {r.kpiInfo.components.length > 0 ? <ul>{r.kpiInfo.components.map((c, i) => <li key={i}>{c.labelAr.replace(/\s*\(.*\)$/, '')}: {c.rawPercent == null ? '—' : `${Math.round(c.rawPercent)}%`}</li>)}</ul> : <span />}
              </div>); })()}
            <div className="pp-net">
              <div className="l"><b>صافي المرتب المستحق</b>{fmtNum(s.totalEarnings)} مستحقات − {fmtNum(s.totalDeductions)} استقطاعات</div>
              <div className="v">{egp(s.net)}</div>
            </div>
            <div className="pp-words">فقط: {amountInWords(s.net).replace(/^فقط\s*/, '')}</div>
            {!r.final && <div className="pp-muted" style={{ marginTop: 4 }}>{kmode === 'pay' ? '⚠️ تقديري — الـ KPI بتاع الشهر لسه ما اتقفلش.' : '⚠️ تقديري — الشهر لسه ما خلصش.'}</div>}
            <div className="pp-ack">أقر أنا الموقّع أدناه إني استلمت صافي مرتبي الموضح أعلاه كاملًا.</div>
            <div className="pp-sign"><div>توقيع المستلم<small>التاريخ: ____ / ____ / ________</small></div><div>المحاسب</div><div>المدير العام</div></div>
            <div className="pp-foot">اتطبعت من نظام {name} · {printedOn} · الأرقام محسوبة تلقائي من الحضور{kmode === 'pay' ? ' والـ KPI' : ''} والجزاءات والسلف</div>
          </section>
        );
      })}

      {rows && mode === 'sheet' && (
        <div className="pp-sheet">
          <div className="pp-head" style={{ marginBottom: 8 }}>
            <div>{screen.uploaded && <LogoImg logo={screen.logo!} tone={screen.tone} name="" on="paper" className="pp-logo" />}<div className="pp-brand">{screen.name}</div><div className="pp-muted">كشف المرتبات {sec ? `— ${secLabel(sec)}` : 'الكامل'} — {list.length} موظف</div></div>
            <div className="pp-title"><b>شهر {monthLabel(month)}</b><span className="pp-muted">{range} · اتطبع {printedOn}</span></div>
          </div>
          <table className="pp-grid">
            <thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
            <tbody>
              {sheet.body.map((r, i) => <tr key={i}>{r.map((v, j) => <td key={j}>{typeof v === 'number' ? fmtNum(v) : v}</td>)}</tr>)}
              <tr className="pp-total">{sheet.totals.map((v, j) => <td key={j}>{typeof v === 'number' ? fmtNum(v) : v}</td>)}</tr>
            </tbody>
          </table>
          <div className="pp-sign" style={{ maxWidth: 700, marginInline: 'auto' }}><div>المحاسب</div><div>المدير المالي</div><div>المدير العام</div></div>
        </div>
      )}
    </div>
  );
}
