export const DEFAULT_BILLING_POLICY = {
    serviceRatePercent: 12,
    taxRatePercent: 14,
    taxBase: 'subtotal_plus_service',
    showFeePerPerson: null,
    serviceOnShowFee: false,
    rounding: 'none',
    verified: false,
    notes: 'النسب (12% خدمة، 14% ضريبة) من المنيو المطبوع. ترتيب الحساب وقيمة رسوم الحفلة تحتاج اعتماد الإدارة.',
};
const r2 = (n) => Math.round(n * 100) / 100;
function applyRounding(n, mode) {
    if (mode === 'nearest_1')
        return Math.round(n);
    if (mode === 'nearest_0_5')
        return Math.round(n * 2) / 2;
    return r2(n);
}
export function computeBill(lines, opts, policy) {
    const warnings = [];
    const subtotal = r2(lines.reduce((s, l) => s + l.unitPrice * Math.max(0, l.qty), 0));
    let showFee = 0;
    if (opts.attendingShow) {
        if (policy.showFeePerPerson == null)
            warnings.push('قيمة رسوم الحفلة لكل فرد غير مُعدّة في الإعدادات.');
        else
            showFee = r2(policy.showFeePerPerson * Math.max(0, opts.guests));
    }
    const serviceBase = subtotal + (policy.serviceOnShowFee ? showFee : 0);
    const service = r2((serviceBase * policy.serviceRatePercent) / 100);
    const taxBase = policy.taxBase === 'subtotal' ? subtotal
        : policy.taxBase === 'subtotal_plus_service' ? subtotal + service
            : subtotal + service + showFee;
    const tax = r2((taxBase * policy.taxRatePercent) / 100);
    const total = applyRounding(subtotal + service + showFee + tax, policy.rounding);
    if (!policy.verified)
        warnings.push('سياسة الفوترة غير معتمدة بعد من الإدارة — الأرقام للتدريب فقط.');
    const steps = [
        { labelAr: 'إجمالي الأصناف', formula: lines.map((l) => `${l.qty}×${l.unitPrice}`).join(' + ') || '0', amount: subtotal },
    ];
    if (opts.attendingShow)
        steps.push({ labelAr: 'رسوم الحفلة', formula: `${policy.showFeePerPerson ?? '؟'} × ${opts.guests} فرد`, amount: showFee });
    steps.push({ labelAr: `خدمة ${policy.serviceRatePercent}%`, formula: `${r2(serviceBase)} × ${policy.serviceRatePercent}%`, amount: service });
    steps.push({ labelAr: `ضريبة ${policy.taxRatePercent}%`, formula: `${r2(taxBase)} × ${policy.taxRatePercent}%`, amount: tax });
    steps.push({ labelAr: 'الإجمالي المستحق', formula: 'أصناف + خدمة + رسوم + ضريبة', amount: total });
    return { subtotal, service, showFee, tax, total, steps, warnings };
}
