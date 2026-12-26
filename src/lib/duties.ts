import { useRestaurantProfile } from './hooks';
import { useFeaturesOff } from './platformConfig';
import { useAuth } from './auth';
import { useDocData } from './hooks';
import { dutiesOf, type DutyId } from '@shared/duties';
import { uploadSectionsOf } from '@shared/sections';

/** The duties the GM gave the signed-in employee, and whether a duty is held by anybody in the restaurant. */
export function useDuties() {
  const { employee, restaurant, can } = useAuth();
  const mine = dutiesOf(employee as never);
  const has = (d: DutyId) => mine.includes(d);
  const assigned = (d: DutyId) => (restaurant?.dutyHolders?.[d]?.length ?? 0) > 0;
  // A section manager sees his team's attendance in "قسمي" but doesn't upload the file.
  const sectionManager = !can('manager') && !!employee?.managesSection;
  const canUploadAttendance = can('gm') || has('attendance_upload') || (!assigned('attendance_upload') && can('supervisor') && !sectionManager);
  const canViewAttendance = can('manager') || has('attendance_view') || has('attendance_upload');
  return { mine, has, assigned, canUploadAttendance, canViewAttendance };
}

/** What the menu needs to know about the signed-in employee's duties. */
export function useNavExtra() {
  const d = useDuties();
  const { rid, employee, branchScope } = useAuth();
  const { data: pay } = useDocData<{ visiblePositions?: string[]; branches?: Record<string, { visiblePositions?: string[] }> }>('systemSettings/payPublic');
  const off = useFeaturesOff();
  const { profile } = useRestaurantProfile();
  return { off, noKpi: profile.evalMode === 'none', duties: d.mine as string[], uploadAttendance: d.canUploadAttendance, viewAttendance: d.canViewAttendance, rid, payVisible: pay?.branches?.[employee?.branchId ?? '']?.visiblePositions ?? pay?.visiblePositions, managesSection: employee?.managesSection ?? null, uploadsSection: uploadSectionsOf(employee).length > 0, branchManager: !!branchScope };
}
