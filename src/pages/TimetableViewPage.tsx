import React, { useMemo, useState } from 'react';
import { CalendarCheck, Download, Printer } from 'lucide-react';
import * as XLSX from 'xlsx';
import { useAppData } from '../context/AppDataContext';
import { DAYS, PERIODS } from '../lib/constants';
import type { ScheduleSlot } from '../types';

type ViewMode = 'teacher' | 'group' | 'room';

interface MergedCell {
  slot: ScheduleSlot | null;
  colSpan: number;
  startPeriod: number;
}

function buildMergedRow(daySlots: ScheduleSlot[]): MergedCell[] {
  const result: MergedCell[] = [];
  let p = 1;
  while (p <= PERIODS.length) {
    const slot = daySlots.find((s) => s.period === p) ?? null;
    if (!slot) {
      result.push({ slot: null, colSpan: 1, startPeriod: p });
      p++;
      continue;
    }
    let span = 1;
    while (p + span <= PERIODS.length) {
      const next = daySlots.find((s) => s.period === p + span);
      if (
        next &&
        next.type === slot.type &&
        next.subjectCode === slot.subjectCode &&
        next.teacherId === slot.teacherId &&
        next.roomLabel === slot.roomLabel &&
        next.groupIds.join(',') === slot.groupIds.join(',')
      ) {
        span++;
      } else {
        break;
      }
    }
    result.push({ slot, colSpan: span, startPeriod: p });
    p += span;
  }
  return result;
}

export const TimetableViewPage: React.FC = () => {
  const {
    institution,
    departments,
    activeSemester,
    teachers,
    subjects,
    studentGroups,
    rooms,
    activeTimetable,
  } = useAppData();

  const [viewMode, setViewMode] = useState<ViewMode>('teacher');
  const [selectedId, setSelectedId] = useState<string>('');

  const teacherMap = useMemo(() => new Map(teachers.map((t) => [t.id, t])), [teachers]);
  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);
  const groupMap = useMemo(
    () => new Map(studentGroups.map((g) => [g.id, g])),
    [studentGroups]
  );
  const deptMap = useMemo(() => new Map(departments.map((d) => [d.id, d])), [departments]);
  const roomMap = useMemo(() => new Map(rooms.map((r) => [r.id, r])), [rooms]);

  const currentId = useMemo(() => {
    if (viewMode === 'teacher') {
      return teachers.some((t) => t.id === selectedId)
        ? selectedId
        : teachers[0]?.id ?? '';
    }
    if (viewMode === 'group') {
      return studentGroups.some((g) => g.id === selectedId)
        ? selectedId
        : studentGroups[0]?.id ?? '';
    }
    return rooms.some((r) => r.id === selectedId) ? selectedId : rooms[0]?.id ?? '';
  }, [viewMode, selectedId, teachers, studentGroups, rooms]);

  const allSlots = activeTimetable?.slots ?? [];

  const filteredSlots = useMemo(() => {
    if (viewMode === 'teacher') {
      return allSlots.filter(
        (s) => s.type === 'activity' || s.teacherId === currentId
      );
    }
    if (viewMode === 'group') {
      return allSlots.filter(
        (s) => s.type === 'activity' || s.groupIds.includes(currentId)
      );
    }
    return allSlots.filter((s) => s.roomId === currentId);
  }, [allSlots, viewMode, currentId]);

  const selectedTeacher = viewMode === 'teacher' ? teacherMap.get(currentId) : undefined;
  const selectedGroup = viewMode === 'group' ? groupMap.get(currentId) : undefined;
  const selectedRoom = viewMode === 'room' ? roomMap.get(currentId) : undefined;

  // Subject summary table for header
  const summaryRows = useMemo(() => {
    const map = new Map<
      string,
      { code: string; name: string; theory: number; practice: number; credits: number; hours: number }
    >();
    for (const s of filteredSlots) {
      const key = s.subjectCode;
      const existing = map.get(key);
      if (existing) {
        existing.hours += 1;
      } else {
        const subj = s.subjectId ? subjectMap.get(s.subjectId) : undefined;
        map.set(key, {
          code: s.subjectCode,
          name: s.subjectName,
          theory: subj?.theory ?? 0,
          practice: subj?.practice ?? (s.type === 'activity' ? 2 : 0),
          credits: subj?.credits ?? 0,
          hours: 1,
        });
      }
    }
    return Array.from(map.values());
  }, [filteredSlots, subjectMap]);

  const totals = useMemo(
    () =>
      summaryRows.reduce(
        (acc, r) => ({
          theory: acc.theory + r.theory,
          practice: acc.practice + r.practice,
          credits: acc.credits + r.credits,
          hours: acc.hours + r.hours,
        }),
        { theory: 0, practice: 0, credits: 0, hours: 0 }
      ),
    [summaryRows]
  );

  const handleExportExcel = () => {
    const title =
      viewMode === 'teacher'
        ? selectedTeacher?.fullName ?? 'teacher'
        : viewMode === 'group'
        ? selectedGroup?.shortName ?? 'group'
        : selectedRoom?.code ?? 'room';

    const headerRow = ['วัน / คาบ', '08:00-08:30', ...PERIODS.map((p) => `คาบ ${p.id} (${p.time})`)];
    const bodyRows = DAYS.map((d) => {
      const row = [d.name, 'กิจกรรมหน้าเสาธง'];
      for (const p of PERIODS) {
        const s = filteredSlots.find((x) => x.day === d.id && x.period === p.id);
        if (!s) {
          row.push('');
        } else {
          const groups = s.groupIds
            .map((gid) => groupMap.get(gid)?.shortName ?? gid)
            .join(',');
          const tName = s.teacherId ? teacherMap.get(s.teacherId)?.fullName ?? '' : '';
          row.push(
            viewMode === 'teacher'
              ? `${s.subjectCode} ${s.roomLabel ?? ''} ${s.type === 'activity' ? '' : groups}`.trim()
              : `${s.subjectCode} ${s.roomLabel ?? ''} ${tName}`.trim()
          );
        }
      }
      return row;
    });

    const ws = XLSX.utils.aoa_to_sheet([
      [institution.name, `ภาคเรียน ${activeSemester?.term ?? ''}/${activeSemester?.academicYear ?? ''}`, title],
      [],
      headerRow,
      ...bodyRows,
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'ตารางสอน');
    XLSX.writeFile(wb, `timetable-${title}.xlsx`);
  };

  if (!activeTimetable) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
        <CalendarCheck className="mx-auto h-10 w-10 text-slate-400" />
        <h2 className="mt-3 text-lg font-semibold text-slate-900">
          ยังไม่มีตารางสอนที่บันทึกไว้สำหรับภาคเรียนนี้
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          กรุณาไปที่หน้า "จัดตารางสอนอัตโนมัติ" เพื่อประมวลผลและบันทึกตารางสอนก่อน
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Controls Bar (hidden on print) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-xl bg-slate-100 p-1">
            {(
              [
                { id: 'teacher', label: 'รายครูผู้สอน' },
                { id: 'group', label: 'รายกลุ่มเรียน' },
                { id: 'room', label: 'รายห้องเรียน' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setViewMode(tab.id);
                  setSelectedId('');
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  viewMode === tab.id
                    ? 'bg-white text-indigo-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <select
            value={currentId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium focus:border-indigo-500 focus:outline-none"
          >
            {viewMode === 'teacher' &&
              teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.code} - {t.fullName}
                </option>
              ))}
            {viewMode === 'group' &&
              studentGroups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.shortName} - {g.name}
                </option>
              ))}
            {viewMode === 'room' &&
              rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.code} - {r.name}
                </option>
              ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-4 w-4" />
            Export Excel
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <Printer className="h-4 w-4" />
            พิมพ์ / PDF (A4 แนวนอน)
          </button>
        </div>
      </div>

      {/* Official Printable Sheet */}
      <div className="print-sheet rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        {/* Header Section */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 mb-4">
          {/* Left Identity Info */}
          <div className="lg:col-span-4 space-y-1 text-xs leading-relaxed">
            <div className="flex items-center gap-3 mb-2">
              {institution.logoUrl && (
                <img
                  src={institution.logoUrl}
                  alt="logo"
                  className="h-12 w-12 object-contain"
                />
              )}
              <div>
                <div className="text-base font-bold text-slate-900">
                  {institution.name}
                </div>
                <div className="font-semibold text-slate-700">
                  ภาคเรียน {activeSemester?.term ?? ''}/{activeSemester?.academicYear ?? ''}
                </div>
              </div>
            </div>

            {viewMode === 'teacher' && selectedTeacher && (
              <>
                <div>
                  <span className="font-semibold">ผู้สอน:</span>{' '}
                  {selectedTeacher.fullName}
                </div>
                <div>
                  <span className="font-semibold">วุฒิการศึกษา:</span>{' '}
                  {selectedTeacher.education || '-'}
                </div>
                <div>
                  <span className="font-semibold">แผนกวิชา:</span>{' '}
                  {deptMap.get(selectedTeacher.departmentId)?.name ?? '-'}
                </div>
                <div>
                  <span className="font-semibold">หน้าที่พิเศษ:</span>{' '}
                  {selectedTeacher.specialPosition || '-'}
                </div>
              </>
            )}

            {viewMode === 'group' && selectedGroup && (
              <>
                <div>
                  <span className="font-semibold">กลุ่มเรียน:</span>{' '}
                  {selectedGroup.shortName} ({selectedGroup.name})
                </div>
                <div>
                  <span className="font-semibold">รหัสกลุ่มเรียน:</span>{' '}
                  {selectedGroup.code} • จำนวน {selectedGroup.studentCount} คน
                </div>
                <div>
                  <span className="font-semibold">ครูที่ปรึกษา:</span>{' '}
                  {teacherMap.get(selectedGroup.advisorTeacherId)?.fullName ?? 'ยังไม่ระบุ'}
                </div>
                <div>
                  <span className="font-semibold">แผนกวิชา:</span>{' '}
                  {deptMap.get(selectedGroup.departmentId)?.name ?? '-'}
                </div>
              </>
            )}

            {viewMode === 'room' && selectedRoom && (
              <>
                <div>
                  <span className="font-semibold">ห้องเรียน:</span>{' '}
                  {selectedRoom.code} — {selectedRoom.name}
                </div>
                <div>
                  <span className="font-semibold">ประเภทห้อง:</span>{' '}
                  {selectedRoom.type} • ความจุ {selectedRoom.capacity} คน
                </div>
              </>
            )}
          </div>

          {/* Right Subject Summary Table */}
          <div className="lg:col-span-8">
            <table className="w-full border-collapse text-[11px]">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-400 px-2 py-1 text-left w-24">
                    รหัสวิชา
                  </th>
                  <th className="border border-slate-400 px-2 py-1 text-left">
                    ชื่อรายวิชา
                  </th>
                  <th className="border border-slate-400 px-1.5 py-1 text-center w-9">
                    ท.
                  </th>
                  <th className="border border-slate-400 px-1.5 py-1 text-center w-9">
                    ป.
                  </th>
                  <th className="border border-slate-400 px-1.5 py-1 text-center w-9">
                    น.
                  </th>
                  <th className="border border-slate-400 px-1.5 py-1 text-center w-10">
                    ช.
                  </th>
                </tr>
              </thead>
              <tbody>
                {summaryRows.map((row) => (
                  <tr key={row.code}>
                    <td className="border border-slate-400 px-2 py-0.5 font-mono">
                      {row.code}
                    </td>
                    <td className="border border-slate-400 px-2 py-0.5">
                      {row.name}
                    </td>
                    <td className="border border-slate-400 px-1.5 py-0.5 text-center">
                      {row.theory}
                    </td>
                    <td className="border border-slate-400 px-1.5 py-0.5 text-center">
                      {row.practice}
                    </td>
                    <td className="border border-slate-400 px-1.5 py-0.5 text-center">
                      {row.credits}
                    </td>
                    <td className="border border-slate-400 px-1.5 py-0.5 text-center font-semibold">
                      {row.hours}
                    </td>
                  </tr>
                ))}
                <tr className="bg-slate-50 font-bold">
                  <td
                    colSpan={2}
                    className="border border-slate-400 px-2 py-1 text-right"
                  >
                    รวม
                  </td>
                  <td className="border border-slate-400 px-1.5 py-1 text-center">
                    {totals.theory}
                  </td>
                  <td className="border border-slate-400 px-1.5 py-1 text-center">
                    {totals.practice}
                  </td>
                  <td className="border border-slate-400 px-1.5 py-1 text-center">
                    {totals.credits}
                  </td>
                  <td className="border border-slate-400 px-1.5 py-1 text-center">
                    {totals.hours}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Main Official Timetable Grid */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-center text-[11px]">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-400 px-2 py-1.5 w-20">
                  เวลา
                </th>
                <th className="border border-slate-400 px-1 py-1.5 w-14 text-[10px]">
                  08:00-08:30
                </th>
                {PERIODS.map((p) => (
                  <th
                    key={p.id}
                    className="border border-slate-400 px-1 py-1.5 text-[10px]"
                  >
                    {p.time}
                  </th>
                ))}
              </tr>
              <tr className="bg-slate-50">
                <th className="border border-slate-400 px-2 py-1">วัน / คาบ</th>
                <th
                  rowSpan={DAYS.length + 1}
                  className="border border-slate-400 bg-slate-50 px-1 py-2 align-middle text-[10px] font-semibold [writing-mode:vertical-rl] rotate-180"
                >
                  กิจกรรมหน้าเสาธง
                </th>
                {PERIODS.map((p) => (
                  <th key={p.id} className="border border-slate-400 px-1 py-1 font-bold">
                    {p.id}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {DAYS.map((d) => {
                const daySlots = filteredSlots.filter((s) => s.day === d.id);
                const merged = buildMergedRow(daySlots);
                return (
                  <tr key={d.id} className="h-14">
                    <td className="border border-slate-400 bg-slate-50 px-2 py-1 font-semibold text-left">
                      {d.name}
                    </td>
                    {merged.map((cell, idx) => {
                      if (!cell.slot) {
                        return (
                          <td
                            key={idx}
                            className="border border-slate-400 px-1 py-1"
                          />
                        );
                      }
                      const s = cell.slot;
                      const gLabel =
                        s.type === 'activity'
                          ? 'กิจกรรม'
                          : s.groupIds
                              .map((gid) => {
                                const g = groupMap.get(gid);
                                return g
                                  ? `${g.shortName} (${g.studentCount})`
                                  : gid;
                              })
                              .join(', ');
                      const tName = s.teacherId
                        ? teacherMap.get(s.teacherId)?.fullName ?? ''
                        : '';

                      return (
                        <td
                          key={idx}
                          colSpan={cell.colSpan}
                          className={`border border-slate-400 px-1.5 py-1 align-middle leading-tight ${
                            s.type === 'activity'
                              ? 'bg-rose-50/70'
                              : s.type === 'homeroom'
                              ? 'bg-emerald-50/70'
                              : 'bg-indigo-50/30'
                          }`}
                        >
                          <div className="font-mono font-bold text-slate-900">
                            {s.subjectCode}
                          </div>
                          {viewMode === 'teacher' ? (
                            <>
                              <div className="text-[10px] font-semibold text-indigo-800">
                                {s.roomLabel}
                              </div>
                              <div className="text-[10px] text-slate-700">
                                {gLabel}
                              </div>
                            </>
                          ) : viewMode === 'group' ? (
                            <>
                              <div className="text-[10px] font-semibold text-indigo-800">
                                {s.roomLabel}
                              </div>
                              <div className="text-[10px] text-slate-700">
                                {tName || s.subjectName}
                              </div>
                            </>
                          ) : (
                            <>
                              <div className="text-[10px] font-semibold text-indigo-800">
                                {gLabel}
                              </div>
                              <div className="text-[10px] text-slate-700">
                                {tName}
                              </div>
                            </>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Footer Signatories */}
        {institution.signatories && institution.signatories.length > 0 && (
          <div className="mt-8 grid grid-cols-2 gap-6 pt-4 text-center text-xs sm:grid-cols-4">
            {institution.signatories.map((sig, idx) => (
              <div key={idx} className="space-y-1">
                <div className="text-slate-700">
                  ลงชื่อ...............................................
                </div>
                <div className="font-medium text-slate-900">
                  ({sig.name || '...........................................'})
                </div>
                <div className="text-slate-600">{sig.role}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
