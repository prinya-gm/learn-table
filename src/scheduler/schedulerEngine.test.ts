import { describe, expect, it } from 'vitest';
import { runAutoScheduler, validateManualMove } from './schedulerEngine';
import {
  SEED_ASSIGNMENTS,
  SEED_CONSTRAINTS,
  SEED_GROUPS,
  SEED_ROOMS,
  SEED_SUBJECTS,
  SEED_TEACHERS,
} from '../data/seedData';

describe('Auto-Scheduler Engine', () => {
  it('places all seed assignments while satisfying all Hard Constraints', () => {
    const result = runAutoScheduler({
      teachers: SEED_TEACHERS,
      subjects: SEED_SUBJECTS,
      studentGroups: SEED_GROUPS,
      rooms: SEED_ROOMS,
      assignments: SEED_ASSIGNMENTS,
      constraints: SEED_CONSTRAINTS,
    });

    expect(result.report.success).toBe(true);
    expect(result.report.hardViolations).toHaveLength(0);
    expect(result.report.placedBlocks).toBe(result.report.totalBlocks);

    // Verify Hard Constraint 1: Mon-Fri (1..5), Periods 1..11
    for (const slot of result.slots) {
      expect(slot.day).toBeGreaterThanOrEqual(1);
      expect(slot.day).toBeLessThanOrEqual(5);
      expect(slot.period).toBeGreaterThanOrEqual(1);
      expect(slot.period).toBeLessThanOrEqual(11);
    }

    // Verify Hard Constraint 2: Wednesday periods 8 & 9 are reserved for activity (no classes)
    const wedClasses = result.slots.filter(
      (s) => s.type === 'class' && s.day === 3 && (s.period === 8 || s.period === 9)
    );
    expect(wedClasses).toHaveLength(0);

    // Verify Hard Constraint 3: Every student group has at least 1 free period in period 4 or 5 each day
    for (const g of SEED_GROUPS) {
      for (let day = 1; day <= 5; day++) {
        const p4Busy = result.slots.some(
          (s) => s.day === day && s.period === 4 && s.groupIds.includes(g.id)
        );
        const p5Busy = result.slots.some(
          (s) => s.day === day && s.period === 5 && s.groupIds.includes(g.id)
        );
        expect(p4Busy && p5Busy).toBe(false);
      }
    }

    // Verify Hard Constraint 4: No teacher double-booked
    const teacherSeen = new Set<string>();
    for (const s of result.slots) {
      if (!s.teacherId || s.type === 'activity') continue;
      const key = `${s.teacherId}_${s.day}_${s.period}`;
      expect(teacherSeen.has(key)).toBe(false);
      teacherSeen.add(key);
    }
  });

  it('prevents moving a class into Wednesday periods 8-9 reserved activity slot', () => {
    const result = runAutoScheduler({
      teachers: SEED_TEACHERS,
      subjects: SEED_SUBJECTS,
      studentGroups: SEED_GROUPS,
      rooms: SEED_ROOMS,
      assignments: SEED_ASSIGNMENTS.slice(0, 5),
      constraints: SEED_CONSTRAINTS,
    });

    const firstClass = result.slots.find((s) => s.type === 'class')!;
    const err = validateManualMove(
      firstClass,
      3,
      8,
      result.slots,
      SEED_CONSTRAINTS,
      SEED_ROOMS
    );
    expect(err).not.toBeNull();
  });

  it('enforces teacher_max_load as a Hard Constraint and evaluates teacher_min_load + subject_split_policy as Soft Constraints', () => {
    const tightConstraints = SEED_CONSTRAINTS.map((c) =>
      c.ruleType === 'teacher_max_load'
        ? { ...c, params: { ...c.params, maxPeriods: 6 } }
        : c
    );
    const result = runAutoScheduler({
      teachers: SEED_TEACHERS,
      subjects: SEED_SUBJECTS,
      studentGroups: SEED_GROUPS,
      rooms: SEED_ROOMS,
      assignments: SEED_ASSIGNMENTS.filter((a) => a.teacherId === 't_901002'),
      constraints: tightConstraints,
    });

    // Hard Constraint violation triggered because Mr. Parinya has > 6 periods assigned
    expect(result.report.hardViolations.some((v) => v.constraintId === 'hc_teacher_max_load')).toBe(true);
    // Every active Hard Constraint is audited item-by-item in hardResults
    const activeHardCount = tightConstraints.filter((c) => c.category === 'hard' && c.isActive).length;
    expect(result.report.hardResults).toHaveLength(activeHardCount);
    expect(result.report.hardResults.find((h) => h.constraintId === 'hc_teacher_max_load')?.satisfied).toBe(false);
    // Soft Constraint results include teacher_min_load and subject_split_policy
    const activeSoftCount = tightConstraints.filter((c) => c.category === 'soft' && c.isActive).length;
    expect(result.report.softResults).toHaveLength(activeSoftCount);
    expect(result.report.softResults.some((s) => s.constraintId === 'sc_teacher_min_load')).toBe(true);
    expect(result.report.softResults.some((s) => s.constraintId === 'sc_split_policy_multi')).toBe(true);
  });
});
