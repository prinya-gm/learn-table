import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CalendarCheck,
  CheckCircle2,
  Lock,
  Save,
  Sparkles,
  Unlock,
} from 'lucide-react';
import { useAppData } from '../context/AppDataContext';
import { runAutoScheduler, validateManualMove } from '../scheduler/schedulerEngine';
import { saveTimetable } from '../services/firestoreService';
import { DAYS, PERIODS } from '../lib/constants';
import type { ScheduleReport, ScheduleSlot } from '../types';

export const SchedulerPage: React.FC = () => {
  const {
    activeSemester,
    teachers,
    subjects,
    studentGroups,
    rooms,
    constraints,
    hardConstraints,
    softConstraints,
    activeAssignments,
    activeTimetable,
  } = useAppData();

  const [draftSlots, setDraftSlots] = useState<ScheduleSlot[] | null>(null);
  const [draftReport, setDraftReport] = useState<ScheduleReport | null>(null);
  const [running, setRunning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>('');
  const [movingSlot, setMovingSlot] = useState<ScheduleSlot | null>(null);
  const [moveError, setMoveError] = useState<string | null>(null);

  const slots = draftSlots ?? activeTimetable?.slots ?? [];
  const report = draftReport ?? activeTimetable?.report ?? null;

  const activeTeacherId = selectedTeacherId || teachers[0]?.id || '';

  const groupMap = useMemo(
    () => new Map(studentGroups.map((g) => [g.id, g])),
    [studentGroups]
  );

  const handleGenerate = () => {
    if (!activeSemester) {
      alert('กรุณาเลือกภาคเรียนก่อน');
      return;
    }
    setRunning(true);
    setMoveError(null);
    setMovingSlot(null);

    // Run asynchronously on next tick so UI shows loading state cleanly
    setTimeout(() => {
      const locked = slots.filter((s) => s.isLocked && s.type !== 'activity');
      const result = runAutoScheduler({
        teachers,
        subjects,
        studentGroups,
        rooms,
        assignments: activeAssignments,
        constraints,
        lockedSlots: locked,
      });
      setDraftSlots(result.slots);
      setDraftReport(result.report);
      setRunning(false);
    }, 30);
  };

  const handleSave = async () => {
    if (!activeSemester) return;
    setSaving(true);
    try {
      await saveTimetable({
        id: activeSemester.id,
        semesterId: activeSemester.id,
        updatedAt: new Date().toISOString(),
        slots,
        report: report ?? undefined,
      });
      alert('บันทึกตารางสอนลง Firebase Firestore เรียบร้อยแล้ว');
    } catch (e: any) {
      alert(`บันทึกไม่สำเร็จ: ${e?.message ?? e}`);
    } finally {
      setSaving(false);
    }
  };

  const toggleLockSlot = (slotId: string) => {
    const next = slots.map((s) =>
      s.id === slotId ? { ...s, isLocked: !s.isLocked } : s
    );
    setDraftSlots(next);
  };

  const handleCellClick = (day: number, period: number, existingSlot?: ScheduleSlot) => {
    setMoveError(null);
    if (!movingSlot) {
      if (existingSlot && existingSlot.type !== 'activity') {
        setMovingSlot(existingSlot);
      }
      return;
    }

    if (movingSlot.day === day && movingSlot.period === period) {
      setMovingSlot(null);
      return;
    }

    const err = validateManualMove(
      movingSlot,
      day,
      period,
      slots,
      constraints,
      rooms
    );
    if (err) {
      setMoveError(err);
      return;
    }

    const next = slots.map((s) =>
      s.id === movingSlot.id ? { ...s, day, period } : s
    );
    setDraftSlots(next);
    setMovingSlot(null);
  };

  const teacherSlots = useMemo(
    () =>
      slots.filter(
        (s) => s.type === 'activity' || s.teacherId === activeTeacherId
      ),
    [slots, activeTeacherId]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-indigo-50 p-2.5 text-indigo-700">
            <Sparkles className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              ระบบจัดตารางสอนอัตโนมัติ (Auto-Scheduler)
            </h1>
            <p className="text-sm text-slate-500">
              อ้างอิง Hard Constraints ({hardConstraints.filter((c) => c.isActive).length} ข้อ) และ Soft Constraints ({softConstraints.filter((c) => c.isActive).length} ข้อ) ตามลำดับความสำคัญ
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleGenerate}
            disabled={running || activeAssignments.length === 0}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" />
            {running ? 'กำลังประมวลผล...' : 'จัดตารางสอนอัตโนมัติ'}
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving || slots.length === 0}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving ? 'กำลังบันทึก...' : 'บันทึกลง Firebase'}
          </button>

          {slots.length > 0 && (
            <Link
              to="/timetable"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <CalendarCheck className="h-4 w-4" />
              หน้าพิมพ์ตารางสอน
            </Link>
          )}
        </div>
      </div>

      {/* Report Summary */}
      {report && (
        <div className="space-y-4">
          {/* Top Status Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-xs">
            <div className="flex items-center gap-3">
              {report.success ? (
                <CheckCircle2 className="h-6 w-6 text-emerald-600" />
              ) : (
                <AlertTriangle className="h-6 w-6 text-rose-600" />
              )}
              <div>
                <div className="font-semibold text-slate-900">
                  {report.success
                    ? 'จัดตารางสอนสำเร็จ — ผ่าน Hard Constraints ครบทุกข้อ'
                    : `พบการละเมิด Hard Constraints (${report.hardViolations.length} รายการ)`}
                </div>
                <div className="text-xs text-slate-500">
                  ลงตารางได้ {report.placedBlocks} / {report.totalBlocks} บล็อกวิชา • ใช้เวลา {report.durationMs} ms • คะแนน Soft Constraints {report.softScorePercent}%
                </div>
              </div>
            </div>
          </div>

          {/* Item-by-item Hard & Soft Constraints Audit */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Hard Constraints Audit */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">
                  ผลการตรวจสอบ Hard Constraints (รายข้อ)
                </h2>
                <span className="text-xs font-semibold text-slate-500">
                  ผ่าน {(report.hardResults ?? []).filter((r) => r.satisfied).length} / {(report.hardResults ?? []).length} ข้อ
                </span>
              </div>
              <div className="space-y-2.5 text-xs">
                {(report.hardResults ?? []).map((hr) => (
                  <div
                    key={hr.constraintId}
                    className={`rounded-xl border p-3 ${
                      hr.satisfied
                        ? 'border-emerald-200 bg-emerald-50/50'
                        : 'border-rose-200 bg-rose-50/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">
                        #{hr.priority} {hr.constraintName}
                      </span>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                          hr.satisfied
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {hr.satisfied ? '✓ ทำตาม' : '✕ ละเมิด'}
                      </span>
                    </div>
                    <div className="mt-1 text-slate-600">{hr.detail}</div>
                    {hr.violations.length > 0 && (
                      <ul className="mt-1.5 space-y-0.5 text-rose-700">
                        {hr.violations.map((v, i) => (
                          <li key={i}>• {v}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Soft Constraints Audit */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">
                  ผลการตรวจสอบ Soft Constraints (รายข้อ)
                </h2>
                <span className="text-xs font-semibold text-indigo-700">
                  ผ่าน {report.softResults.filter((r) => r.satisfied).length} / {report.softResults.length} ข้อ ({report.softScorePercent}%)
                </span>
              </div>
              <div className="space-y-2.5 text-xs">
                {report.softResults.map((sr) => (
                  <div
                    key={sr.constraintId}
                    className={`rounded-xl border p-3 ${
                      sr.satisfied
                        ? 'border-emerald-200 bg-emerald-50/50'
                        : 'border-amber-200 bg-amber-50/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">
                        #{sr.priority} {sr.constraintName}
                      </span>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                          sr.satisfied
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {sr.satisfied ? '✓ ทำตามได้' : '⚠ ละเมิด / ผ่อนปรน'}
                      </span>
                    </div>
                    <div className="mt-1 text-slate-600">{sr.detail}</div>
                  </div>
                ))}
                {report.softResults.length === 0 && (
                  <div className="text-slate-400">ไม่มี Soft Constraints ที่เปิดใช้งาน</div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Editor Grid */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <label className="text-sm font-semibold text-slate-700">
              ดูและปรับแก้ตารางของครู:
            </label>
            <select
              value={activeTeacherId}
              onChange={(e) => {
                setSelectedTeacherId(e.target.value);
                setMovingSlot(null);
                setMoveError(null);
              }}
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium focus:border-indigo-500 focus:outline-none"
            >
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.fullName}
                </option>
              ))}
            </select>
          </div>

          <div className="text-xs text-slate-500">
            {movingSlot ? (
              <span className="rounded-lg bg-indigo-50 px-3 py-1.5 font-semibold text-indigo-700">
                กำลังย้าย: {movingSlot.subjectCode} — คลิกช่องว่างที่ต้องการย้ายไป (หรือคลิกช่องเดิมเพื่อยกเลิก)
              </span>
            ) : (
              'คลิกที่คาบเรียนเพื่อย้ายตำแหน่ง (ตรวจสอบ Hard Constraints อัตโนมัติ) หรือกดปุ่มแม่กุญแจเพื่อล็อกคาบ'
            )}
          </div>
        </div>

        {moveError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
            {moveError}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50">
                <th className="border border-slate-200 px-2 py-2 text-left w-24">
                  วัน / คาบ
                </th>
                {PERIODS.map((p) => (
                  <th
                    key={p.id}
                    className={`border border-slate-200 px-1.5 py-2 text-center min-w-[92px] ${
                      p.id === 4 || p.id === 5 ? 'bg-amber-50/50' : ''
                    }`}
                  >
                    <div className="font-bold text-slate-800">คาบ {p.id}</div>
                    <div className="text-[10px] font-normal text-slate-500">
                      {p.time}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {DAYS.map((d) => (
                <tr key={d.id}>
                  <td className="border border-slate-200 bg-slate-50 px-2.5 py-3 font-semibold text-slate-800">
                    {d.name}
                  </td>
                  {PERIODS.map((p) => {
                    const slot = teacherSlots.find(
                      (s) => s.day === d.id && s.period === p.id
                    );
                    const isSelectedForMove = movingSlot?.id === slot?.id;
                    return (
                      <td
                        key={p.id}
                        onClick={() => handleCellClick(d.id, p.id, slot)}
                        className={`border border-slate-200 p-1 align-top h-20 cursor-pointer transition ${
                          isSelectedForMove
                            ? 'ring-2 ring-indigo-600 bg-indigo-50'
                            : slot?.type === 'activity'
                            ? 'bg-rose-50/80'
                            : slot?.type === 'homeroom'
                            ? 'bg-emerald-50/80'
                            : slot
                            ? 'bg-indigo-50/50 hover:bg-indigo-100/60'
                            : movingSlot
                            ? 'hover:bg-emerald-50'
                            : 'hover:bg-slate-50'
                        }`}
                      >
                        {slot ? (
                          <div className="flex h-full flex-col justify-between">
                            <div>
                              <div className="flex items-center justify-between gap-1">
                                <span className="font-mono text-[11px] font-bold text-slate-900">
                                  {slot.subjectCode}
                                </span>
                                {slot.type !== 'activity' && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      toggleLockSlot(slot.id);
                                    }}
                                    title={slot.isLocked ? 'ปลดล็อกคาบ' : 'ล็อกคาบนี้'}
                                    className="text-slate-400 hover:text-indigo-700"
                                  >
                                    {slot.isLocked ? (
                                      <Lock className="h-3 w-3 text-indigo-700" />
                                    ) : (
                                      <Unlock className="h-3 w-3" />
                                    )}
                                  </button>
                                )}
                              </div>
                              <div className="line-clamp-2 text-[10px] text-slate-700 leading-tight mt-0.5">
                                {slot.subjectName}
                              </div>
                            </div>
                            <div className="mt-1 flex flex-wrap items-center justify-between gap-1 text-[10px]">
                              <span className="font-semibold text-indigo-700">
                                {slot.roomLabel || '-'}
                              </span>
                              {slot.type !== 'activity' && (
                                <span className="text-slate-600 truncate">
                                  {slot.groupIds
                                    .map((gid) => groupMap.get(gid)?.shortName ?? gid)
                                    .join(',')}
                                </span>
                              )}
                            </div>
                          </div>
                        ) : (
                          <div className="h-full w-full" />
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
