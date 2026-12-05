import type {
  ConstraintRule,
  ConstraintViolation,
  Room,
  ScheduleReport,
  ScheduleSlot,
  SlotCoord,
  SoftConstraintResult,
  StudentGroup,
  Subject,
  Teacher,
  TeachingAssignment,
} from '../types';
import { defaultBlockPattern, getDayName } from '../lib/constants';

export interface SchedulerInput {
  teachers: Teacher[];
  subjects: Subject[];
  studentGroups: StudentGroup[];
  rooms: Room[];
  assignments: TeachingAssignment[];
  constraints: ConstraintRule[];
  lockedSlots?: ScheduleSlot[];
}

export interface SchedulerOutput {
  slots: ScheduleSlot[];
  report: ScheduleReport;
}

interface PlacementBlock {
  blockId: string;
  assignment: TeachingAssignment;
  subject: Subject;
  length: number;
  blockIndex: number;
}

export function runAutoScheduler(input: SchedulerInput): SchedulerOutput {
  const startTime = performance.now();
  const {
    teachers,
    subjects,
    studentGroups,
    rooms,
    assignments,
    constraints,
    lockedSlots = [],
  } = input;

  const subjectMap = new Map(subjects.map((s) => [s.id, s]));
  const teacherMap = new Map(teachers.map((t) => [t.id, t]));
  const roomMap = new Map(rooms.map((r) => [r.id, r]));

  const activeHard = constraints
    .filter((c) => c.category === 'hard' && c.isActive)
    .sort((a, b) => a.priority - b.priority);

  const activeSoft = constraints
    .filter((c) => c.category === 'soft' && c.isActive)
    .sort((a, b) => a.priority - b.priority);

  // Extract Hard Constraint parameters
  const scheduleRule = activeHard.find((c) => c.ruleType === 'teaching_schedule');
  const allowedDays: number[] = scheduleRule?.params?.days ?? [1, 2, 3, 4, 5];
  const periodsPerDay: number = Number(scheduleRule?.params?.periodsPerDay ?? 11);

  const lunchRules = activeHard.filter((c) => c.ruleType === 'lunch_break');
  const reservedRules = activeHard.filter((c) => c.ruleType === 'reserved_slot');
  const loadRule = activeHard.find((c) => c.ruleType === 'teacher_load_range');
  const noConflictRule = activeHard.find((c) => c.ruleType === 'no_conflict');
  const checkTeacher = noConflictRule ? Boolean(noConflictRule.params?.checkTeacher ?? true) : true;
  const checkGroup = noConflictRule ? Boolean(noConflictRule.params?.checkGroup ?? true) : true;
  const checkRoom = noConflictRule ? Boolean(noConflictRule.params?.checkRoom ?? true) : true;

  // Occupancy maps: key = `${day}-${period}`
  const teacherBusy = new Map<string, Set<string>>();
  const groupBusy = new Map<string, Set<string>>();
  const roomBusy = new Map<string, Set<string>>();
  const reservedCoords = new Set<string>();

  const keyOf = (day: number, period: number) => `${day}-${period}`;

  const markBusy = (
    map: Map<string, Set<string>>,
    day: number,
    period: number,
    entityId: string
  ) => {
    const k = keyOf(day, period);
    let set = map.get(k);
    if (!set) {
      set = new Set();
      map.set(k, set);
    }
    set.add(entityId);
  };

  const isBusy = (
    map: Map<string, Set<string>>,
    day: number,
    period: number,
    entityId: string
  ) => map.get(keyOf(day, period))?.has(entityId) ?? false;

  const placedSlots: ScheduleSlot[] = [];

  // 1. Place reserved Hard Constraint slots (e.g., Wed P8-9 Activity)
  for (const rRule of reservedRules) {
    const day = Number(rRule.params?.day ?? 3);
    const periods: number[] = rRule.params?.periods ?? [8, 9];
    const label = String(rRule.params?.label ?? 'คาบกิจกรรม');
    const subjectCode = String(rRule.params?.subjectCode ?? '30000-2002');
    const actRoom = rooms.find((r) => r.type === 'กิจกรรม');

    for (const p of periods) {
      reservedCoords.add(keyOf(day, p));
      placedSlots.push({
        id: `res_${rRule.id}_${day}_${p}`,
        day,
        period: p,
        type: 'activity',
        subjectCode,
        subjectName: label,
        groupIds: studentGroups.map((g) => g.id),
        roomId: actRoom?.id,
        roomLabel: actRoom?.code ?? 'กิจกรรม',
        isLocked: true,
      });
      // Mark all teachers and groups busy for reserved activity slot
      for (const t of teachers) markBusy(teacherBusy, day, p, t.id);
      for (const g of studentGroups) markBusy(groupBusy, day, p, g.id);
    }
  }

  // 2. Keep any user-locked class slots
  const lockedAssignmentIds = new Set<string>();
  for (const ls of lockedSlots) {
    if (ls.type === 'activity') continue;
    placedSlots.push({ ...ls, isLocked: true });
    if (ls.assignmentId) lockedAssignmentIds.add(ls.assignmentId);
    if (ls.teacherId) markBusy(teacherBusy, ls.day, ls.period, ls.teacherId);
    for (const gid of ls.groupIds) markBusy(groupBusy, ls.day, ls.period, gid);
    if (ls.roomId && !isUnlimitedRoom(roomMap.get(ls.roomId))) {
      markBusy(roomBusy, ls.day, ls.period, ls.roomId);
    }
  }

  // Helper: check lunch break constraint for a group if we occupy (day, periods[])
  const violatesLunchBreak = (
    groupIds: string[],
    day: number,
    candidatePeriods: number[]
  ): boolean => {
    for (const lRule of lunchRules) {
      const allowedPeriods: number[] = lRule.params?.allowedPeriods ?? [4, 5];
      const minFree = Number(lRule.params?.minFreeCount ?? 1);
      for (const gid of groupIds) {
        let freeCount = 0;
        for (const lp of allowedPeriods) {
          const occupiedNow =
            isBusy(groupBusy, day, lp, gid) || candidatePeriods.includes(lp);
          if (!occupiedNow) freeCount++;
        }
        if (freeCount < minFree) return true;
      }
    }
    return false;
  };

  // Helper: check Hard Constraints for placing a contiguous block
  const canPlaceBlock = (
    day: number,
    startPeriod: number,
    length: number,
    teacherId: string | undefined,
    groupIds: string[],
    roomId: string | undefined
  ): boolean => {
    if (!allowedDays.includes(day)) return false;
    if (startPeriod < 1 || startPeriod + length - 1 > periodsPerDay) return false;

    const periods: number[] = [];
    const roomObj = roomId ? roomMap.get(roomId) : undefined;
    const unlimited = isUnlimitedRoom(roomObj);

    for (let offset = 0; offset < length; offset++) {
      const p = startPeriod + offset;
      if (reservedCoords.has(keyOf(day, p))) return false;
      if (checkTeacher && teacherId && isBusy(teacherBusy, day, p, teacherId)) {
        return false;
      }
      if (checkGroup) {
        for (const gid of groupIds) {
          if (isBusy(groupBusy, day, p, gid)) return false;
        }
      }
      if (checkRoom && roomId && !unlimited && isBusy(roomBusy, day, p, roomId)) {
        return false;
      }
      periods.push(p);
    }

    if (groupIds.length > 0 && violatesLunchBreak(groupIds, day, periods)) {
      return false;
    }

    return true;
  };

  // 3. Soft Constraints: attempt to place Home Room slots in priority order
  const softResults: SoftConstraintResult[] = [];
  const homeroomRules = activeSoft.filter((c) => c.ruleType === 'teacher_homeroom');
  for (const hr of homeroomRules) {
    const teacherId = String(hr.params?.teacherId ?? '');
    const day = Number(hr.params?.day ?? 1);
    const period = Number(hr.params?.period ?? 1);
    const groupIds: string[] = Array.isArray(hr.params?.groupIds)
      ? hr.params.groupIds
      : [];
    const label = String(hr.params?.label ?? 'Home Room');

    if (canPlaceBlock(day, period, 1, teacherId || undefined, groupIds, undefined)) {
      placedSlots.push({
        id: `hr_${hr.id}_${day}_${period}`,
        day,
        period,
        type: 'homeroom',
        subjectCode: 'HR',
        subjectName: label,
        teacherId: teacherId || undefined,
        groupIds,
        roomLabel: 'Home Room',
        isLocked: false,
      });
      if (teacherId) markBusy(teacherBusy, day, period, teacherId);
      for (const gid of groupIds) markBusy(groupBusy, day, period, gid);

      softResults.push({
        constraintId: hr.id,
        constraintName: hr.name,
        priority: hr.priority,
        weight: hr.weight,
        satisfied: true,
        detail: `ลงคาบ Home Room สำเร็จที่ ${getDayName(day)} คาบ ${period}`,
      });
    } else {
      softResults.push({
        constraintId: hr.id,
        constraintName: hr.name,
        priority: hr.priority,
        weight: hr.weight,
        satisfied: false,
        detail: `ไม่สามารถลงคาบ Home Room ที่ ${getDayName(day)} คาบ ${period} ได้ (ติดเงื่อนไขหลัก)`,
      });
    }
  }

  // Build teacher unavailable penalty lookup weighted by priority + weight
  const unavailRules = activeSoft.filter((c) => c.ruleType === 'teacher_unavailable');
  const maxConsecRules = activeSoft.filter(
    (c) => c.ruleType === 'max_consecutive_periods'
  );

  const getSoftPenalty = (
    day: number,
    startPeriod: number,
    length: number,
    teacherId: string
  ): number => {
    let penalty = 0;
    const totalSoft = Math.max(activeSoft.length, 1);

    for (const uRule of unavailRules) {
      if (uRule.params?.teacherId !== teacherId) continue;
      const priorityFactor = (totalSoft - uRule.priority + 1) / totalSoft + 0.5;
      const slots: SlotCoord[] = uRule.params?.slots ?? [];
      for (let offset = 0; offset < length; offset++) {
        const p = startPeriod + offset;
        if (slots.some((s) => s.day === day && s.period === p)) {
          penalty += (uRule.weight || 50) * priorityFactor * 10;
        }
      }
    }

    // Penalize exceeding max consecutive periods if configured
    for (const mRule of maxConsecRules) {
      if (mRule.params?.teacherId && mRule.params.teacherId !== teacherId) continue;
      const maxConsec = Number(mRule.params?.maxConsecutive ?? 4);
      let consec = length;
      for (let p = startPeriod - 1; p >= 1; p--) {
        if (isBusy(teacherBusy, day, p, teacherId)) consec++;
        else break;
      }
      for (let p = startPeriod + length; p <= periodsPerDay; p++) {
        if (isBusy(teacherBusy, day, p, teacherId)) consec++;
        else break;
      }
      if (consec > maxConsec) {
        penalty += (mRule.weight || 40) * (consec - maxConsec) * 4;
      }
    }

    // Mild preference for daytime periods (1..9) over evening (10..11)
    for (let offset = 0; offset < length; offset++) {
      const p = startPeriod + offset;
      if (p >= 10) penalty += 15;
    }

    return penalty;
  };

  // 4. Build blocks from assignments (excluding already locked assignments)
  const blocks: PlacementBlock[] = [];
  for (const a of assignments) {
    if (lockedAssignmentIds.has(a.id)) continue;
    const subj = subjectMap.get(a.subjectId);
    if (!subj) continue;
    const pattern =
      a.blockPattern && a.blockPattern.length > 0
        ? a.blockPattern
        : defaultBlockPattern(a.hoursPerWeek || subj.hoursPerWeek);

    pattern.forEach((len, idx) => {
      if (len > 0) {
        blocks.push({
          blockId: `${a.id}_b${idx}`,
          assignment: a,
          subject: subj,
          length: len,
          blockIndex: idx,
        });
      }
    });
  }

  // Sort blocks by Most Constrained Variable (MRV):
  // combined classes first, longer blocks first, busier teachers first
  const teacherTotalHours = new Map<string, number>();
  for (const a of assignments) {
    teacherTotalHours.set(
      a.teacherId,
      (teacherTotalHours.get(a.teacherId) ?? 0) + (a.hoursPerWeek || 0)
    );
  }

  blocks.sort((a, b) => {
    if (a.assignment.isCombined !== b.assignment.isCombined) {
      return a.assignment.isCombined ? -1 : 1;
    }
    if (b.length !== a.length) return b.length - a.length;
    const thA = teacherTotalHours.get(a.assignment.teacherId) ?? 0;
    const thB = teacherTotalHours.get(b.assignment.teacherId) ?? 0;
    return thB - thA;
  });

  // Track which days each assignment already has a block placed (to spread across days)
  const assignmentDaysUsed = new Map<string, Set<number>>();
  const hardViolations: ConstraintViolation[] = [];
  let placedBlocksCount = 0;

  for (const block of blocks) {
    const { assignment, subject, length } = block;

    // Candidate rooms: preferred room first, then matching room type, then any non-activity room
    const candidateRoomIds: string[] = [];
    if (assignment.preferredRoomId && roomMap.has(assignment.preferredRoomId)) {
      candidateRoomIds.push(assignment.preferredRoomId);
    }
    for (const r of rooms) {
      if (r.type === subject.requiredRoomType && !candidateRoomIds.includes(r.id)) {
        candidateRoomIds.push(r.id);
      }
    }
    for (const r of rooms) {
      if (r.type !== 'กิจกรรม' && !candidateRoomIds.includes(r.id)) {
        candidateRoomIds.push(r.id);
      }
    }
    if (candidateRoomIds.length === 0) candidateRoomIds.push('');

    let bestCandidate: {
      day: number;
      startPeriod: number;
      roomId: string;
      score: number;
    } | null = null;

    const usedDays = assignmentDaysUsed.get(assignment.id) ?? new Set<number>();

    for (const day of allowedDays) {
      const sameDayPenalty = usedDays.has(day) ? 45 : 0;

      // Count how busy teacher is on this day for balanced distribution
      let teacherDayLoad = 0;
      for (let p = 1; p <= periodsPerDay; p++) {
        if (isBusy(teacherBusy, day, p, assignment.teacherId)) teacherDayLoad++;
      }

      for (let startP = 1; startP <= periodsPerDay - length + 1; startP++) {
        // Quick check teacher + group + lunch before checking rooms
        if (
          !canPlaceBlock(
            day,
            startP,
            length,
            assignment.teacherId,
            assignment.groupIds,
            undefined
          )
        ) {
          continue;
        }

        // Find best available room
        for (let rIdx = 0; rIdx < candidateRoomIds.length; rIdx++) {
          const roomId = candidateRoomIds[rIdx];
          if (
            roomId &&
            !canPlaceBlock(
              day,
              startP,
              length,
              assignment.teacherId,
              assignment.groupIds,
              roomId
            )
          ) {
            continue;
          }

          const softPenalty = getSoftPenalty(
            day,
            startP,
            length,
            assignment.teacherId
          );
          const roomFallbackPenalty = rIdx * 8;
          const balancePenalty = teacherDayLoad * 3;
          const totalScore =
            softPenalty + sameDayPenalty + roomFallbackPenalty + balancePenalty;

          if (!bestCandidate || totalScore < bestCandidate.score) {
            bestCandidate = {
              day,
              startPeriod: startP,
              roomId,
              score: totalScore,
            };
          }
          // Found preferred room for this (day, startP), no need to try worse rooms
          break;
        }
      }
    }

    if (bestCandidate) {
      const { day, startPeriod, roomId } = bestCandidate;
      const roomObj = roomId ? roomMap.get(roomId) : undefined;
      const unlimited = isUnlimitedRoom(roomObj);

      for (let offset = 0; offset < length; offset++) {
        const p = startPeriod + offset;
        placedSlots.push({
          id: `cls_${block.blockId}_${day}_${p}`,
          day,
          period: p,
          type: 'class',
          assignmentId: assignment.id,
          subjectId: subject.id,
          subjectCode: subject.code,
          subjectName: subject.name,
          teacherId: assignment.teacherId,
          groupIds: assignment.groupIds,
          roomId: roomId || undefined,
          roomLabel: roomObj?.code ?? '',
          isLocked: false,
        });
        markBusy(teacherBusy, day, p, assignment.teacherId);
        for (const gid of assignment.groupIds) markBusy(groupBusy, day, p, gid);
        if (roomId && !unlimited) markBusy(roomBusy, day, p, roomId);
      }
      usedDays.add(day);
      assignmentDaysUsed.set(assignment.id, usedDays);
      placedBlocksCount++;
    } else {
      hardViolations.push({
        constraintId: noConflictRule?.id ?? 'hc_no_conflict',
        constraintName: noConflictRule?.name ?? 'การจัดลงตาราง',
        category: 'hard',
        priority: noConflictRule?.priority ?? 1,
        message: `ไม่สามารถหาช่องว่างสำหรับวิชา ${subject.code} ${subject.name} (${length} คาบ) ของ ${teacherMap.get(assignment.teacherId)?.fullName ?? assignment.teacherId}`,
      });
    }
  }

  // 5. Evaluate teacher_unavailable Soft Constraints results
  for (const uRule of unavailRules) {
    const tId = String(uRule.params?.teacherId ?? '');
    const slots: SlotCoord[] = uRule.params?.slots ?? [];
    const conflicts = placedSlots.filter(
      (s) =>
        s.type === 'class' &&
        s.teacherId === tId &&
        slots.some((u) => u.day === s.day && u.period === s.period)
    );
    softResults.push({
      constraintId: uRule.id,
      constraintName: uRule.name,
      priority: uRule.priority,
      weight: uRule.weight,
      satisfied: conflicts.length === 0,
      detail:
        conflicts.length === 0
          ? 'หลีกเลี่ยงคาบไม่สะดวกได้ครบทั้งหมด'
          : `จำเป็นต้องลงทับคาบไม่สะดวก ${conflicts.length} คาบ`,
    });
  }

  // 6. Evaluate teacher_load_range Hard Constraint (18-50 periods/week)
  const teacherLoadWarnings: string[] = [];
  if (loadRule) {
    const globalMin = Number(loadRule.params?.minPeriods ?? 18);
    const globalMax = Number(loadRule.params?.maxPeriods ?? 50);
    const includeAct = Boolean(loadRule.params?.includeActivity ?? true);
    const includeHr = Boolean(loadRule.params?.includeHomeRoom ?? true);

    for (const t of teachers) {
      const classCount = placedSlots.filter(
        (s) => s.type === 'class' && s.teacherId === t.id
      ).length;
      const actCount = includeAct
        ? placedSlots.filter((s) => s.type === 'activity').length
        : 0;
      const hrCount = includeHr
        ? placedSlots.filter(
            (s) => s.type === 'homeroom' && s.teacherId === t.id
          ).length
        : 0;
      const total = classCount + actCount + hrCount;
      const min = t.minPeriods || globalMin;
      const max = t.maxPeriods || globalMax;

      if (total < min || total > max) {
        teacherLoadWarnings.push(
          `${t.fullName}: รวม ${total} คาบ/สัปดาห์ (เกณฑ์ ${min}–${max} คาบ)`
        );
      }
    }
  }

  // Compute Soft Constraint score percentage
  softResults.sort((a, b) => a.priority - b.priority);
  const totalWeight = softResults.reduce((acc, r) => acc + (r.weight || 1), 0);
  const earnedWeight = softResults
    .filter((r) => r.satisfied)
    .reduce((acc, r) => acc + (r.weight || 1), 0);
  const softScorePercent =
    totalWeight > 0 ? Math.round((earnedWeight / totalWeight) * 100) : 100;

  const durationMs = Math.round(performance.now() - startTime);

  return {
    slots: placedSlots,
    report: {
      success: hardViolations.length === 0,
      generatedAt: new Date().toISOString(),
      durationMs,
      totalBlocks: blocks.length,
      placedBlocks: placedBlocksCount,
      hardViolations,
      softResults,
      softScorePercent,
      teacherLoadWarnings,
    },
  };
}

function isUnlimitedRoom(room?: Room): boolean {
  return room?.type === 'สถานประกอบการ' || room?.type === 'กิจกรรม';
}

export function validateManualMove(
  slot: ScheduleSlot,
  targetDay: number,
  targetPeriod: number,
  allSlots: ScheduleSlot[],
  constraints: ConstraintRule[],
  rooms: Room[]
): string | null {
  const activeHard = constraints.filter((c) => c.category === 'hard' && c.isActive);
  const roomMap = new Map(rooms.map((r) => [r.id, r]));

  // Reserved slots check
  for (const r of activeHard.filter((c) => c.ruleType === 'reserved_slot')) {
    if (
      Number(r.params?.day) === targetDay &&
      (r.params?.periods ?? []).includes(targetPeriod)
    ) {
      return `ไม่สามารถย้ายไป ${getDayName(targetDay)} คาบ ${targetPeriod} ได้ เนื่องจากสงวนไว้สำหรับ "${r.params?.label ?? 'คาบกิจกรรม'}"`;
    }
  }

  const others = allSlots.filter((s) => s.id !== slot.id);

  // Conflict check
  for (const o of others) {
    if (o.day !== targetDay || o.period !== targetPeriod) continue;
    if (slot.teacherId && o.teacherId && slot.teacherId === o.teacherId) {
      return `ครูผู้สอนมีคาบสอนอื่นใน ${getDayName(targetDay)} คาบ ${targetPeriod} แล้ว`;
    }
    if (slot.groupIds.some((g) => o.groupIds.includes(g))) {
      return `กลุ่มเรียนมีวิชาอื่นใน ${getDayName(targetDay)} คาบ ${targetPeriod} แล้ว`;
    }
    if (
      slot.roomId &&
      o.roomId &&
      slot.roomId === o.roomId &&
      !isUnlimitedRoom(roomMap.get(slot.roomId))
    ) {
      return `ห้องเรียนถูกใช้งานแล้วใน ${getDayName(targetDay)} คาบ ${targetPeriod}`;
    }
  }

  // Lunch break check
  for (const lRule of activeHard.filter((c) => c.ruleType === 'lunch_break')) {
    const allowed: number[] = lRule.params?.allowedPeriods ?? [4, 5];
    const minFree = Number(lRule.params?.minFreeCount ?? 1);
    if (!allowed.includes(targetPeriod)) continue;

    for (const gid of slot.groupIds) {
      let freeCount = 0;
      for (const lp of allowed) {
        const busy =
          lp === targetPeriod ||
          others.some(
            (o) => o.day === targetDay && o.period === lp && o.groupIds.includes(gid)
          );
        if (!busy) freeCount++;
      }
      if (freeCount < minFree) {
        return `ไม่สามารถย้ายไปคาบ ${targetPeriod} ได้ เนื่องจากกลุ่มเรียนจะไม่มีคาบพักกลางวัน (คาบ ${allowed.join(' หรือ ')})`;
      }
    }
  }

  return null;
}
