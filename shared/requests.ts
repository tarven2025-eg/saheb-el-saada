/** Staff requests: a day off, or swapping a shift with a colleague (colleague accepts, then a manager approves). */
export type StaffRequestType = 'off_day' | 'swap';
export type StaffRequestStatus = 'waiting_peer' | 'pending' | 'approved' | 'rejected' | 'cancelled';

export const REQUEST_TYPES: Record<StaffRequestType, { ar: string; icon: string }> = {
  off_day: { ar: 'طلب أجازة', icon: '🌴' },
  swap: { ar: 'تبديل شيفت', icon: '🔁' },
};

export const REQUEST_STATUS: Record<StaffRequestStatus, { ar: string; tone: 'warn' | 'ok' | 'bad' | 'muted' }> = {
  waiting_peer: { ar: 'مستني رد زميلك', tone: 'warn' },
  pending: { ar: 'مستني موافقة المدير', tone: 'warn' },
  approved: { ar: 'اتوافق عليه', tone: 'ok' },
  rejected: { ar: 'اترفض', tone: 'bad' },
  cancelled: { ar: 'اتلغى', tone: 'muted' },
};

export interface StaffRequest {
  id?: string;
  type: StaffRequestType;
  status: StaffRequestStatus;
  employeeId: string;
  employeeName: string;
  supervisorId: string | null;
  date: string;
  /** For a swap: the colleague and the day he gives back (optional; empty = he just covers). */
  withEmployeeId?: string | null;
  withName?: string | null;
  returnDate?: string | null;
  note: string;
  decidedByName?: string | null;
  decisionNote?: string | null;
  createdAtMs: number;
}

export type RequestAction = 'peer_accept' | 'peer_decline' | 'approve' | 'reject' | 'cancel';

/** Who may do what, given the request and the actor. Returns the new status or an Arabic error. */
export function nextStatus(r: Pick<StaffRequest, 'status' | 'employeeId' | 'withEmployeeId' | 'supervisorId'>, action: RequestAction, actor: { eid: string; role: string }): { status: StaffRequestStatus } | { error: string } {
  const mgr = actor.role === 'gm' || actor.role === 'manager';
  const sup = actor.role === 'supervisor' && r.supervisorId === actor.eid;
  switch (action) {
    case 'cancel':
      if (actor.eid !== r.employeeId) return { error: 'صاحب الطلب بس اللي يلغيه' };
      if (!['waiting_peer', 'pending'].includes(r.status)) return { error: 'الطلب اتقفل خلاص' };
      return { status: 'cancelled' };
    case 'peer_accept':
    case 'peer_decline':
      if (actor.eid !== r.withEmployeeId) return { error: 'الطلب ده مش ليك' };
      if (r.status !== 'waiting_peer') return { error: 'الطلب مش مستني ردك' };
      return { status: action === 'peer_accept' ? 'pending' : 'rejected' };
    case 'approve':
    case 'reject':
      if (!mgr && !sup) return { error: 'المدير أو المشرف بتاعه بس اللي يوافق' };
      if (actor.eid === r.employeeId) return { error: 'متقدرش توافق على طلبك بنفسك' };
      if (r.status !== 'pending' && !(action === 'reject' && r.status === 'waiting_peer')) return { error: 'الطلب مش مستني موافقة' };
      return { status: action === 'approve' ? 'approved' : 'rejected' };
  }
  return { error: 'إجراء غير معروف' };
}
