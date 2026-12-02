/**
 * Tools for the manager's / supervisor's assistant. Every tool only PROPOSES an action:
 * the proposal is checked here against the data the user may see, turned into a card with names
 * instead of ids, and returned to the browser. Nothing is written until the user presses "نفّذ",
 * and then the normal server function runs with the user's own permissions.
 */
import type Anthropic from '@anthropic-ai/sdk';
import { AI_ACTION_MIN_ROLE, type AiActionKind } from '../../shared/aiActions';
import { atLeast, type AccessRole } from '../../shared/roles';
export { propose, distribute, type AiScope } from '../../shared/aiPropose';


type Schema = Record<string, unknown>;
const S: Schema = { type: 'string' };
const NS: Schema = { anyOf: [{ type: 'string' }, { type: 'null' }] };
const IDS: Schema = { type: 'array', items: { type: 'string' }, description: 'ids الموظفين بالظبط زي ما هي في البيانات ([id:...])' };
const IDS_OR_EMPTY: Schema = { type: 'array', items: { type: 'string' }, description: 'ids موظفين بعينهم ([id:...])، أو [] لو هتستخدم group' };
/** A rule ("كل الويترز"، "فريق المشرف فلان"، "اللي من غير مشرف") resolved by the server, so nobody is missed. */
const GROUP: Schema = {
  anyOf: [
    {
      type: 'object',
      properties: {
        positionIds: { anyOf: [{ type: 'array', items: { type: 'string' } }, { type: 'null' }], description: 'ids وظايف من قايمة الوظايف (زي waiter) أو null' },
        supervisorId: { ...NS, description: 'فريق مشرف معيّن أو null' },
        withoutSupervisor: { type: 'boolean', description: 'اللي ملهمش مشرف بس' },
        everyone: { type: 'boolean', description: 'كل الموظفين المتاحين' },
      },
      required: ['positionIds', 'supervisorId', 'withoutSupervisor', 'everyone'],
      additionalProperties: false,
    },
    { type: 'null' },
  ],
  description: 'لو الطلب بقاعدة (كل الويترز / فريق مشرف / اللي من غير مشرف / الكل) استخدم group بدل ما تكتب الـids بإيدك — الموقع بيختارهم بالظبط. وإلا null.',
};

function tool(name: AiActionKind | 'distribute_evenly', description: string, props: Record<string, Schema>): Anthropic.Beta.BetaTool {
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
  tool('assign_supervisor', 'حط موظفين بعينهم مع مشرف معيّن (أو شيل المشرف بـ null). للتوزيع بالتساوي على أكتر من مشرف استخدم distribute_evenly.', { employeeIds: IDS, supervisorId: { ...NS, description: 'id المشرف أو null' } }),
  tool('set_shift', 'حدد وردية موظف أو أكتر.', { employeeIds: IDS_OR_EMPTY, group: GROUP, shiftId: { ...NS, description: 'id الوردية من قايمة الورديات أو null' } }),
  tool('change_position', 'غيّر وظيفة موظف (نقل لوظيفة تانية).', { employeeId: S, positionId: { ...S, description: 'id الوظيفة من قايمة الوظايف' }, reason: S }),
  tool('set_access_role', 'غيّر صلاحية موظف في الموقع: staff موظف، supervisor مشرف، manager مدير (المدير بيمنحها الإدارة العليا بس).', { employeeId: S, accessRole: { type: 'string', enum: ['staff', 'supervisor', 'manager'] } }),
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
  tool('assign_training', 'اسند تدريب لموظف أو أكتر (بيوصلهم إشعار).', { employeeIds: IDS_OR_EMPTY, group: GROUP, titleAr: S, dueDate: { ...NS, description: 'YYYY-MM-DD أو null' }, link: { ...NS, description: 'صفحة في الموقع زي /menu أو /academy أو /daily أو null' } }),
  tool('remind_untrained', 'ابعت تذكير لكل اللي معملوش تدريب النهارده (مرة كل 3 ساعات).', {}),
  tool('send_message', 'ابعت رسالة/إشعار لموظف أو أكتر.', { employeeIds: IDS_OR_EMPTY, group: GROUP, titleAr: S, bodyAr: S }),
  tool('set_employee_status', 'أوقف حساب موظف أو رجّعه (لازم سبب).', { employeeId: S, status: { type: 'string', enum: ['active', 'suspended'] }, reason: S }),
];

/** Even split computed by the server (not by the model): one card per supervisor. Managers only. */
const DISTRIBUTE = tool('distribute_evenly', 'وزّع موظفين على مشرفين بالتساوي. الموقع هو اللي بيحسب التقسيمة بالظبط (نفس العدد ±1 وتوزيع عادل للوظايف) وبيطلع كارت لكل مشرف. استخدمها دايمًا لأي "وزّع بالتساوي" بدل assign_supervisor.', {
  employeeIds: IDS_OR_EMPTY,
  group: GROUP,
  supervisorIds: { anyOf: [{ type: 'array', items: { type: 'string' } }, { type: 'null' }], description: 'ids المشرفين اللي هيتوزع عليهم، أو null = كل المشرفين' },
  countCurrentTeams: { type: 'boolean', description: 'true = خلي الفرق النهائية متساوية (بيحسب اللي مع كل مشرف أصلًا)، false = قسّم المختارين بس بالتساوي' },
});

/** Tools offered to this role (staff get none). Sorted by name so the list never changes between turns. */
export function toolsFor(role: AccessRole): Anthropic.Beta.BetaTool[] {
  return [...ALL_TOOLS.filter((t) => atLeast(role, AI_ACTION_MIN_ROLE[t.name as AiActionKind])), ...(atLeast(role, 'manager') ? [DISTRIBUTE] : [])].sort((a, b) => a.name.localeCompare(b.name));
}

