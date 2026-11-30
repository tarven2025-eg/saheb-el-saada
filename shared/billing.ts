/**
 * Configurable billing policy for the POS / cashier simulator.
 *
 * Verified from the printed menu: "يضاف 12% خدمة و 14% ضريبة" and a per-person
 * show fee when attending performances. NOT verified: the show-fee amount and
 * the calculation order (whether tax is applied on service / show fee).
 * Those stay flagged until an administrator confirms them (`verified`).
 */
export type TaxBase = 'subtotal' | 'subtotal_plus_service' | 'subtotal_plus_service_plus_fee';

export interface BillingPolicy {
  serviceRatePercent: number;
  taxRatePercent: number;
  taxBase: TaxBase;
  /** Per-person show/event fee in EGP; null = not configured. */
  showFeePerPerson: number | null;
  /** Whether service charge is also applied to the show fee. */
  serviceOnShowFee: boolean;
  rounding: 'none' | 'nearest_0_5' | 'nearest_1';
  verified: boolean;
  verifiedBy?: string | null;
  verifiedAt?: string | null;
  notes?: string;
}

export const DEFAULT_BILLING_POLICY: BillingPolicy = {
  serviceRatePercent: 12,
  taxRatePercent: 14,
  taxBase: 'subtotal_plus_service',
  showFeePerPerson: null,
  serviceOnShowFee: false,
  rounding: 'none',
  verified: false,
  notes: 'النسب (12% خدمة، 14% ضريبة) من المنيو المطبوع. ترتيب الحساب وقيمة رسوم الحفلة تحتاج اعتماد الإدارة.',
};

export interface BillLine { itemId: string; nameAr: string; unitPrice: number; qty: number }
export interface BillStep { labelAr: string; formula: string; amount: number }
export interface BillResult {
  subtotal: number;
  service: number;
  showFee: number;
  tax: number;
  total: number;
  steps: BillStep[];
  warnings: string[];
}

const r2 = (n: number) => Math.round(n * 100) / 100;

function applyRounding(n: number, mode: BillingPolicy['rounding']) {
  if (mode === 'nearest_1') return Math.round(n);
  if (mode === 'nearest_0_5') return Math.round(n * 2) / 2;
  return r2(n);
}

export function computeBill(lines: BillLine[], opts: { guests: number; attendingShow: boolean }, policy: BillingPolicy): BillResult {
  const warnings: string[] = [];
  const subtotal = r2(lines.reduce((s, l) => s + l.unitPrice * Math.max(0, l.qty), 0));
  let showFee = 0;
  if (opts.attendingShow) {
    if (policy.showFeePerPerson == null) warnings.push('قيمة رسوم الحفلة لكل فرد غير مُعدّة في الإعدادات.');
    else showFee = r2(policy.showFeePerPerson * Math.max(0, opts.guests));
  }
  const serviceBase = subtotal + (policy.serviceOnShowFee ? showFee : 0);
  const service = r2((serviceBase * policy.serviceRatePercent) / 100);
  const taxBase =
    policy.taxBase === 'subtotal' ? subtotal
      : policy.taxBase === 'subtotal_plus_service' ? subtotal + service
        : subtotal + service + showFee;
  const tax = r2((taxBase * policy.taxRatePercent) / 100);
  const total = applyRounding(subtotal + service + showFee + tax, policy.rounding);
  if (!policy.verified) warnings.push('سياسة الفوترة غير معتمدة بعد من الإدارة — الأرقام للتدريب فقط.');

  const steps: BillStep[] = [
    { labelAr: 'إجمالي الأصناف', formula: lines.map((l) => `${l.qty}×${l.unitPrice}`).join(' + ') || '0', amount: subtotal },
  ];
  if (opts.attendingShow) steps.push({ labelAr: 'رسوم الحفلة', formula: `${policy.showFeePerPerson ?? '؟'} × ${opts.guests} فرد`, amount: showFee });
  steps.push({ labelAr: `خدمة ${policy.serviceRatePercent}%`, formula: `${r2(serviceBase)} × ${policy.serviceRatePercent}%`, amount: service });
  steps.push({ labelAr: `ضريبة ${policy.taxRatePercent}%`, formula: `${r2(taxBase)} × ${policy.taxRatePercent}%`, amount: tax });
  steps.push({ labelAr: 'الإجمالي المستحق', formula: 'أصناف + خدمة + رسوم + ضريبة', amount: total });
  return { subtotal, service, showFee, tax, total, steps, warnings };
}
