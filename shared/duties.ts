/**
 * Duties (مهام): jobs the GM hands to a named employee, on top of his position and role, so the GM doesn't
 * have to do everything himself. Each duty opens one page / action for that employee only.
 */
export type DutyId = 'attendance_upload' | 'attendance_view' | 'off_schedule' | 'advances' | 'penalties';

export const DUTIES: { id: DutyId; ar: string; hint: string }[] = [
  { id: 'attendance_upload', ar: 'رفع ملف الحضور', hint: 'يرفع ملف المواعيد (كل يوم أو كل 15 يوم). لو حد اتعيّن للمهمة دي، المشرفين التانيين مبيرفعوش.' },
  { id: 'attendance_view', ar: 'يشوف حضور كل الموظفين', hint: 'يشوف السجلات ويعدّل يوم لموظف (إذن، أجازة…). غيره من الموظفين بيشوف حضوره هو بس.' },
  { id: 'off_schedule', ar: 'رفع جدول الإجازات', hint: 'يرفع جدول الأسبوع والموقع يوزّع الأجازات على الكل.' },
  { id: 'advances', ar: 'رفع ورقة السلف', hint: 'يرفع ورقة سلف يوم 15 وتتخصم من المرتبات.' },
  { id: 'penalties', ar: 'إدّي جزاءات', hint: 'يدّي جزاء بالأيام لموظف ويقدر يشيله.' },
];
const IDS = new Set<string>(DUTIES.map((d) => d.id));
export const cleanDuties = (v: unknown): DutyId[] => (Array.isArray(v) ? [...new Set(v.filter((x): x is DutyId => typeof x === 'string' && IDS.has(x)))] : []);
export const dutyAr = (id: string) => DUTIES.find((d) => d.id === id)?.ar ?? id;
/** Old single flags count as duties. */
export function dutiesOf(e: { duties?: unknown; canUploadOffSchedule?: boolean } | null | undefined): DutyId[] {
  const d = cleanDuties(e?.duties);
  if (e?.canUploadOffSchedule && !d.includes('off_schedule')) d.push('off_schedule');
  return d;
}
