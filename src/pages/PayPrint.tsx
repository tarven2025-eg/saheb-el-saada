import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Printer, FileSpreadsheet, ArrowRight } from 'lucide-react';
import { call, errorMessage } from '@/lib/firebase';
import { useAuth } from '@/lib/auth';
import { Alert, Button, Spinner } from '@/components/ui';
import { fmtNum, monthLabel } from '@/lib/format';
import { cycleRangeAr, localDate, monthDays, monthKey } from '@shared/dates';
import { slipOf, sheetRow, SHEET_HEAD, amountInWords, GRADE_AR, type PayRow } from '@shared/payReport';
import { downloadXlsx } from '@/lib/xlsxWrite';

const egp = (n: number) => `${fmtNum(n)} ج`;

/** Printable payroll: one payslip per employee (each on its own page) or the full sheet. Print → "Save as PDF" for a PDF. */
export default function PayPrint() {
  const [sp, setSp] = useSearchParams();
  const month = /^\d{4}-\d{2}$/.test(sp.get('month') ?? '') ? sp.get('month')! : monthKey(localDate());
  const mode = sp.get('mode') === 'sheet' ? 'sheet' : 'slips';
  const only = sp.get('id');
  const { restaurant } = useAuth();
  const [rows, setRows] = useState<PayRow[] | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => { setRows(null); call<{ rows: PayRow[] }>('paySheet', { month }).then((r) => setRows(r.rows)).catch((e) => setErr(errorMessage(e))); }, [month]);

  const list = useMemo(() => (rows ?? []).filter((r) => (!only || r.employeeId === only)).sort((a, b) => Number(b.hasRate) - Number(a.hasRate) || a.code.localeCompare(b.code, 'en', { numeric: true })), [rows, only]);
  const priced = list.filter((r) => r.hasRate);
  const name = restaurant?.name ?? 'المطعم';
  const range = cycleRangeAr(month);
  const printedOn = new Date().toLocaleDateString('ar-EG-u-nu-latn');
  const sheet = useMemo(() => {
    const body = list.map((r) => sheetRow(r, monthDays(month).length));
    const totals = SHEET_HEAD.map((h, i) => (i === 1 ? 'الإجمالي' : i < 10 || h === 'تقييم الـ KPI %' || h === 'التقدير' || h === 'الحالة' ? '' : body.reduce((s, r) => s + (typeof r[i] === 'number' ? (r[i] as number) : 0), 0)));
    return { body, totals };
  }, [list]);
  const excel = () => downloadXlsx(`كشف-مرتبات-${month}.xlsx`, `مرتبات ${month}`, [SHEET_HEAD, ...sheet.body, sheet.totals], { boldLast: true });

  return (
    <div className="payprint" dir="rtl">
      <style>{`
        .payprint { background: #e9e4d8; min-height: 100vh; padding: 16px; color: #1d1d1b; font-family: Cairo, system-ui, sans-serif; }
        .pp-bar { max-width: 1100px; margin: 0 auto 16px; display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
        .pp-tab { border: 1px solid #c9bfa6; border-radius: 999px; padding: 4px 14px; font-weight: 700; font-size: 14px; background: #fff; }
        .pp-tab[aria-pressed="true"] { background: #0e5e4b; color: #fff; border-color: #0e5e4b; }
        .pp-page { background: #fff; width: 210mm; min-height: 287mm; margin: 0 auto 16px; padding: 12mm 13mm; box-shadow: 0 4px 18px #0002; break-after: page; page-break-after: always; display: flex; flex-direction: column; }
        .pp-page:last-child { break-after: auto; page-break-after: auto; }
        .pp-head { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 3px solid #7a1f2b; padding-bottom: 8px; }
        .pp-logo { max-height: 46px; max-width: 170px; object-fit: contain; display: block; margin-bottom: 4px; }
        .pp-brand { font-size: 24px; font-weight: 800; color: #7a1f2b; } .pp-muted { color: #666; font-size: 12px; }
        .pp-title { text-align: left; } .pp-title b { font-size: 20px; display: block; }
        .pp-info { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin: 12px 0; }
        .pp-info div { background: #f6f2e9; border-radius: 8px; padding: 6px 9px; } .pp-info small { display: block; color: #777; font-size: 10.5px; } .pp-info b { font-size: 13.5px; }
        .pp-days { display: grid; grid-template-columns: repeat(6, 1fr); gap: 5px; margin-bottom: 12px; }
        .pp-days div { border: 1px solid #ddd; border-radius: 8px; text-align: center; padding: 5px; } .pp-days b { display: block; font-size: 18px; } .pp-days small { font-size: 10.5px; color: #555; }
        .pp-cols { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
        .pp-cols h3 { margin: 0 0 4px; font-size: 14px; padding: 5px 9px; border-radius: 6px; }
        .pp-plus h3 { background: #e3f1ec; color: #0e5e4b; } .pp-minus h3 { background: #f8e6e6; color: #8c1d1d; }
        .pp-t { width: 100%; border-collapse: collapse; font-size: 12.5px; } .pp-t td { padding: 4px 5px; border-bottom: 1px dashed #ddd; vertical-align: top; }
        .pp-t td:last-child { text-align: left; font-weight: 700; white-space: nowrap; } .pp-t small { display: block; color: #777; font-size: 10.5px; font-weight: 400; }
        .pp-t .pp-sum td { border-top: 2px solid #333; border-bottom: none; font-weight: 800; }
        .pp-kpi { margin-top: 12px; border: 1px solid #e0c97a; background: #fffaf0; border-radius: 10px; padding: 8px 11px; font-size: 12px; }
        .pp-kpi ul { margin: 4px 0 0; padding: 0 16px; columns: 2; }
        .pp-net { margin-top: 12px; display: flex; justify-content: space-between; align-items: center; background: #7a1f2b; color: #fff; border-radius: 12px; padding: 11px 18px; }
        .pp-net b { font-size: 30px; } .pp-net span { font-size: 12px; opacity: .92; }
        .pp-words { font-size: 12px; color: #444; margin-top: 5px; }
        .pp-sign { display: grid; grid-template-columns: repeat(3, 1fr); gap: 18px; margin-top: auto; padding-top: 26px; font-size: 12px; text-align: center; } .pp-sign div { border-top: 1px solid #333; padding-top: 5px; }
        .pp-foot { margin-top: 10px; font-size: 10px; color: #888; text-align: center; }
        .pp-sheet { background: #fff; max-width: 100%; margin: 0 auto; padding: 10mm; box-shadow: 0 4px 18px #0002; overflow-x: auto; }
        .pp-grid { border-collapse: collapse; font-size: 10.5px; width: 100%; } .pp-grid th, .pp-grid td { border: 1px solid #bbb; padding: 3px 4px; text-align: center; white-space: nowrap; }
        .pp-grid th { background: #f3e9d2; } .pp-grid td:nth-child(2) { text-align: right; } .pp-grid tr.pp-total td { font-weight: 800; background: #f3e9d2; }
        @media screen and (max-width: 820px) { .pp-page { width: 100%; min-height: 0; padding: 14px; } .pp-info, .pp-days { grid-template-columns: repeat(2, 1fr); } .pp-cols { grid-template-columns: 1fr; } }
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
        <button className="pp-tab" aria-pressed={mode === 'slips'} onClick={() => setSp({ month, mode: 'slips', ...(only ? { id: only } : {}) })}>ورق القبض</button>
        <button className="pp-tab" aria-pressed={mode === 'sheet'} onClick={() => setSp({ month, mode: 'sheet' })}>الكشف الكامل</button>
        <span className="text-sm font-bold">{monthLabel(month)}</span>
        <span className="ms-auto flex gap-2">
          <Button size="sm" onClick={() => window.print()} disabled={!rows}><Printer className="size-4" /> اطبع / PDF</Button>
          <Button size="sm" variant="secondary" onClick={excel} disabled={!rows}><FileSpreadsheet className="size-4" /> Excel</Button>
        </span>
      </div>
      {err && <div className="mx-auto max-w-xl"><Alert tone="error">{err}</Alert></div>}
      {!rows && !err && <Spinner />}
      {rows && mode === 'slips' && !priced.length && <div className="mx-auto max-w-xl"><Alert tone="info">مفيش موظفين ليهم مرتب متسجل الشهر ده.</Alert></div>}

      {rows && mode === 'slips' && priced.map((r) => {
        const s = slipOf(r); const d = r.days;
        return (
          <section key={r.employeeId} className="pp-page">
            <div className="pp-head">
              <div>{restaurant?.logo && <img src={restaurant.logo} alt="" className="pp-logo" />}<div className="pp-brand">{name}</div><div className="pp-muted">ورقة قبض — توضع في ظرف الموظف</div></div>
              <div className="pp-title"><b>ورقة قبض مرتب</b><span className="pp-muted">شهر {monthLabel(month)}{range ? ` · ${range}` : ''}</span></div>
            </div>
            <div className="pp-info">
              <div><small>الاسم</small><b>{r.name}</b></div>
              <div><small>الكود</small><b>{r.code || '—'}</b></div>
              <div><small>الوظيفة</small><b>{r.position || '—'}</b></div>
              <div><small>الوردية</small><b>{r.shift || '—'}</b></div>
            </div>
            <div className="pp-days">
              <div><b>{d?.cycleDays ?? monthDays(month).length}</b><small>أيام الدورة</small></div>
              <div><b>{d?.presentDays ?? '—'}</b><small>أيام شغل فعلية</small></div>
              <div><b>{d?.offDays ?? '—'}</b><small>أجازات</small></div>
              <div><b>{d?.excusedAbsences ?? '—'}</b><small>غياب بإذن</small></div>
              <div><b>{d?.unexcusedAbsences ?? '—'}</b><small>غياب بدون إذن</small></div>
              <div><b>{d?.lateArrivals ?? '—'}</b><small>مرات تأخير</small></div>
            </div>
            <div className="pp-cols">
              <div className="pp-plus"><h3>المستحقات</h3><table className="pp-t"><tbody>
                {s.earnings.map((l, i) => <tr key={i}><td>{l.label}{l.note && <small>{l.note}</small>}</td><td>{egp(l.amount)}</td></tr>)}
                <tr className="pp-sum"><td>إجمالي المستحقات</td><td>{egp(s.totalEarnings)}</td></tr>
              </tbody></table></div>
              <div className="pp-minus"><h3>الاستقطاعات</h3><table className="pp-t"><tbody>
                {s.deductions.length ? s.deductions.map((l, i) => <tr key={i}><td>{l.label}{l.note && <small>{l.note}</small>}</td><td>{egp(l.amount)}</td></tr>) : <tr><td colSpan={2} className="pp-muted">مفيش استقطاعات 👏</td></tr>}
                <tr className="pp-sum"><td>إجمالي الاستقطاعات</td><td>{egp(s.totalDeductions)}</td></tr>
              </tbody></table></div>
            </div>
            {r.kpiInfo && (
              <div className="pp-kpi">
                <b>تفاصيل الـ KPI — {Math.round(r.kpiInfo.total)}% ({GRADE_AR[r.kpiInfo.grade] ?? ''})</b>
                {r.kpiInfo.components.length > 0 && <ul>{r.kpiInfo.components.map((c, i) => <li key={i}>{c.labelAr.replace(/\s*\(.*\)$/, '')}: {c.rawPercent == null ? '—' : `${Math.round(c.rawPercent)}%`}</li>)}</ul>}
              </div>
            )}
            <div className="pp-net"><span>صافي المرتب المستحق<br />{fmtNum(s.totalEarnings)} − {fmtNum(s.totalDeductions)}</span><b>{egp(s.net)}</b></div>
            <div className="pp-words">{amountInWords(s.net)}</div>
            {!r.final && <div className="pp-muted" style={{ marginTop: 4 }}>⚠️ تقديري — الـ KPI بتاع الشهر لسه ما اتقفلش.</div>}
            <div className="pp-sign"><div>توقيع المستلم</div><div>المحاسب</div><div>المدير العام</div></div>
            <div className="pp-foot">اتطبعت من نظام {name} · {printedOn} · الأرقام محسوبة تلقائي من الحضور والـ KPI والجزاءات والسلف</div>
          </section>
        );
      })}

      {rows && mode === 'sheet' && (
        <div className="pp-sheet">
          <div className="pp-head" style={{ marginBottom: 8 }}>
            <div>{restaurant?.logo && <img src={restaurant.logo} alt="" className="pp-logo" />}<div className="pp-brand">{name}</div><div className="pp-muted">كشف المرتبات الكامل — {list.length} موظف</div></div>
            <div className="pp-title"><b>شهر {monthLabel(month)}</b><span className="pp-muted">{range} · اتطبع {printedOn}</span></div>
          </div>
          <table className="pp-grid">
            <thead><tr>{SHEET_HEAD.map((h) => <th key={h}>{h}</th>)}</tr></thead>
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
