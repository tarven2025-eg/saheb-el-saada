import { describe, it, expect } from 'vitest';
import { expectedMissionWeeks, missionTopic, missionLessons, MISSION_LAUNCH_WEEK } from '../../shared/mission';
import { setCycleStartResolver } from '../../shared/dates';

describe('weekly mission', () => {
  it('rotates topics and skips the month theme', () => {
    expect(missionTopic(MISSION_LAUNCH_WEEK).id).not.toBe(missionTopic('2026-12-12').id);
    expect(missionTopic('2026-12-12', missionTopic('2026-12-12').id).id).not.toBe(missionTopic('2026-12-12').id);
    expect(missionLessons('service').length).toBeGreaterThan(8);
  });
  it('counts only started weeks since launch, in the month of their Saturday', () => {
    setCycleStartResolver(() => 26);
    expect(expectedMissionWeeks('2026-12', '2026-12-09')).toEqual(['2026-12-05']);
    expect(expectedMissionWeeks('2026-12', '2026-12-25')).toEqual(['2026-12-05', '2026-12-12', '2026-12-19']);
    expect(expectedMissionWeeks('2027-01', '2027-01-03')).toEqual(['2026-12-26', '2027-01-02']);
    setCycleStartResolver(() => 1);
  });
});
