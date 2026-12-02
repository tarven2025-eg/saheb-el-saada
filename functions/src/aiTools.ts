/**
 * Tools for the manager's / supervisor's assistant. Every tool only PROPOSES an action:
 * the proposal is checked here against the data the user may see, turned into a card with names
 * instead of ids, and returned to the browser. Nothing is written until the user presses "نفّذ",
 * and then the normal server function runs with the user's own permissions.
 */
import type Anthropic from '@anthropic-ai/sdk';
import { AI_ACTION_MIN_ROLE, type AiActionKind } from '../../shared/aiActions';
import { atLeast, type AccessRole } from '../../shared/roles';
export { propose, type AiScope } from '../../shared/aiPropose';


type Schema = Record<string, unknown>;
const S: Schema = { type: 'string' };
const NS: Schema = { anyOf: [{ type: 'string' }, { type: 'null' }] };
const IDS: Schema = { type: 'array', items: { type: 'string' }, description: 'ids الموظفين بالظبط زي ما هي في البيانات ([id:...])' };

function tool(name: AiActionKind, description: string, props: Record<string, Schema>): Anthropic.Beta.BetaTool {
  return {
    name,
    description,
    strict: true,
    input_schema: {
      type: 'object',
      properties: { summary: { type: 'string', description: 'سطر واحد بالعامية المصرية يوصف الإجراء للمستخدم بالأسماء (مش ids).' }, ...props },
      required: ['summary', ...Object.keys(props)],
      additionalProperties: false,
    },
  };
}

const ALL_TOOLS: Anthropic.Beta.BetaTool[] = [
  tool('assign_supervisor', 'وزّع موظف أو أكتر على مشرف (أو شيل المشرف بـ null). اجمع كل الموظفين اللي رايحين لنفس المشرف في استدعاء واحد.', { employeeIds: IDS, supervisorId: { ...NS, description: 'id المشرف أو null' } }),
  tool('set_shift', 'حدد وردية موظف أو أكتر.', { employeeIds: IDS, shiftId: { ...NS, description: 'id الوردية من قايمة الورديات أو null' } }),
  tool('change_position', 'غيّر وظيفة موظف (نقل لوظيفة تانية).', { employeeId: S, positionId: { ...S, description: 'id الوظيفة من قايمة الوظايف' }, reason: S }),
  tool('set_access_role', 'غيّر صلاحية موظف في الموقع: staff موظف، supervisor مشرف، manager مدير (المدير بيمنحها المدير العام بس).', { employeeId: S, accessRole: { type: 'string', enum: ['staff', 'supervisor', 'manager'] } }),
  tool('approve_join_requests', 'اقبل طلب انضمام أو أكتر. linkEmployeeId هو السجل المطابق من الكشف (أو null لسجل جديد).', {
    items: { type: 'array', items: { type: 'object', properties: { uid: S, linkEmployeeId: NS, positionId: S, supervisorId: NS }, required: ['uid', 'linkEmployeeId', 'positionId', 'supervisorId'], additionalProperties: false } },
  }),
  tool('reject_join_request', 'ارفض طلب انضمام مع السبب.', { uid: S, reason: S }),
  tool('add_employees', 'ضيف موظفين جداد للكشف (كود + اسم + الوظيفة بالعربي أو فاضي). لو فيه ملف مرفق استخدم import_employees_from_file بدل كده.', {
    rows: { type: 'array', items: { type: 'object', properties: { code: S, name: S, position: S }, required: ['code', 'name', 'position'], additionalProperties: false } },
  }),
  tool('import_employees_from_file', 'استورد الموظفين من الملف المرفق: حدد رقم صف العناوين ورقم عمود الكود والاسم والوظيفة (من 1).', { headerRow: { type: 'integer' }, codeColumn: { type: 'integer' }, nameColumn: { type: 'integer' }, positionColumn: { anyOf: [{ type: 'integer' }, { type: 'null' }] } }),
  tool('upload_attendance_from_file', 'ارفع ملف الحضور المرفق كحضور يوم معيّن (الموقع بيقرا الأعمدة لوحده).', { date: { ...S, description: 'YYYY-MM-DD' } }),
  tool('set_attendance_day', 'سجّل أو عدّل حضور موظف في يوم: status = normal (حاضر عادي) / permission (إذن) / off (أجازة) / absent (غياب). time = وقت الحضور HH:mm أو null.', {
    employeeId: S, date: { ...S, description: 'YYYY-MM-DD' }, time: NS, status: { type: 'string', enum: ['normal', 'permission', 'off', 'absent'] }, note: S,
  }),
  tool('set_practical_score', 'سجّل درجة التقييم العملي لموظف في شهر (من الحد الأقصى المذكور في إعدادات الـKPI).', { employeeId: S, month: { ...S, description: 'YYYY-MM' }, score: { type: 'number' }, note: S }),
  tool('compute_kpi', 'احسب الـKPI لكل الموظفين لشهر.', { month: { ...S, description: 'YYYY-MM' } }),
  tool('assign_training', 'اسند تدريب لموظف أو أكتر (بيوصلهم إشعار).', { employeeIds: IDS, titleAr: S, dueDate: { ...NS, description: 'YYYY-MM-DD أو null' }, link: { ...NS, description: 'صفحة في الموقع زي /menu أو /academy أو /daily أو null' } }),
  tool('remind_untrained', 'ابعت تذكير لكل اللي معملوش تدريب النهارده (مرة كل 3 ساعات).', {}),
  tool('send_message', 'ابعت رسالة/إشعار لموظف أو أكتر.', { employeeIds: IDS, titleAr: S, bodyAr: S }),
  tool('set_employee_status', 'أوقف حساب موظف أو رجّعه (لازم سبب).', { employeeId: S, status: { type: 'string', enum: ['active', 'suspended'] }, reason: S }),
];

/** Tools offered to this role (staff get none). Sorted by name so the list never changes between turns. */
export function toolsFor(role: AccessRole): Anthropic.Beta.BetaTool[] {
  return ALL_TOOLS.filter((t) => atLeast(role, AI_ACTION_MIN_ROLE[t.name as AiActionKind])).sort((a, b) => a.name.localeCompare(b.name));
}

