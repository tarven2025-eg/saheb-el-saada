import { describe, it, expect } from 'vitest';
import { isTrainingOnly, positionsFor, posKey } from '../../shared/roles';
import { sectionCompetencies, sectionTopics, growthPositions, usesFloorPractice } from '../../shared/positionFocus';
import { selfKpiBonus } from '../../shared/pay';
import { missionTopic } from '../../shared/mission';
import { pickDaily } from '../../shared/daily';
import { knowledgeQuestions } from '../../shared/questionFactory';
import { mulberry32 } from '../../shared/exam';
import { addDays } from '../../shared/srs';

describe('each section sees its own work', () => {
  it('cashier and kitchen are training-only at Saheb El Saada only', () => {
    expect(isTrainingOnly('cashier', 'saada')).toBe(true);
    expect(isTrainingOnly('cashier', 'other')).toBe(false);
    expect(isTrainingOnly('waiter', 'saada')).toBe(false);
  });
  it('security is not offered at Saheb El Saada', () => {
    expect(positionsFor('saada').some((p) => p.id === 'security')).toBe(false);
    expect(positionsFor('other').some((p) => p.id === 'security')).toBe(true);
  });
  it('back-of-house drills skip floor service', () => {
    expect(sectionCompetencies('barista')).not.toContain('service');
    expect(sectionCompetencies('feteer_maker')).toContain('kitchen');
    expect(sectionCompetencies('waiter')).toBeNull();
    expect(usesFloorPractice('bar_back')).toBe(false);
    expect(usesFloorPractice('captain')).toBe(true);
  });
  it('steward area drives promotion and topics', () => {
    expect(growthPositions(posKey('steward', 'kitchen'))).toEqual(['commis_chef']);
    expect(growthPositions(posKey('steward', 'bar'))).toEqual(['barista']);
    expect(sectionTopics(posKey('steward', 'floor'))?.[0]).toBe('steward_floor');
    const topics = new Set(Array.from({ length: 8 }, (_, i) => missionTopic(addDays('2026-12-05', i * 7), null, 'barista').id));
    for (const t of topics) expect(['coffee', 'drinks', 'haccp', 'safety', 'team']).toContain(t);
  });
  it('a steward only gets his own area questions', () => {
    const bank = knowledgeQuestions().map((q) => ({ ...q, status: 'approved' as const }));
    const { questions } = pickDaily(bank as never, 'busboy', new Set(), mulberry32(1), 10, { positionId: 'steward', onlyCompetencies: ['haccp', 'operations', 'role'], stewardArea: 'bar' });
    const ids = questions.map((q) => q.qid);
    expect(ids.some((id) => id.startsWith('kb_steward_kitchen') || id.startsWith('kb_steward_floor'))).toBe(false);
  });
  it('self salary KPI is 12%', () => { expect(selfKpiBonus(5500)).toBe(660); });
});
