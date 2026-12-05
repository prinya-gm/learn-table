import React from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  BookOpen,
  GraduationCap,
  DoorOpen,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Database,
} from 'lucide-react';
import { useAppData } from '../context/AppDataContext';

export const DashboardPage: React.FC = () => {
  const {
    institution,
    activeSemester,
    teachers,
    subjects,
    studentGroups,
    rooms,
    hardConstraints,
    softConstraints,
    activeAssignments,
    activeTimetable,
    runSeedData,
  } = useAppData();

  const maxLoadRule = hardConstraints.find(
    (c) => c.isActive && c.ruleType === 'teacher_max_load'
  );
  const minLoadRule = softConstraints.find(
    (c) => c.isActive && c.ruleType === 'teacher_min_load'
  );
  const globalMin = Number(minLoadRule?.params?.minPeriods ?? 18);
  const globalMax = Number(maxLoadRule?.params?.maxPeriods ?? 50);

  const teacherStats = teachers.map((t) => {
    const assignedHours = activeAssignments
      .filter((a) => a.teacherId === t.id)
      .reduce((sum, a) => sum + Number(a.hoursPerWeek || 0), 0);
    const advisedGroups = studentGroups.filter((g) => g.advisorTeacherId === t.id);
    const min = t.minPeriods || globalMin;
    const max = t.maxPeriods || globalMax;
    const inRange = assignedHours >= min && assignedHours <= max;
    return { teacher: t, assignedHours, advisedGroups, min, max, inRange };
  });

  const statsCards = [
    { label: 'ครูผู้สอน', value: teachers.length, icon: Users, to: '/teachers', color: 'bg-blue-50 text-blue-700' },
    { label: 'รายวิชา', value: subjects.length, icon: BookOpen, to: '/subjects', color: 'bg-emerald-50 text-emerald-700' },
    { label: 'กลุ่มเรียน', value: studentGroups.length, icon: GraduationCap, to: '/groups', color: 'bg-violet-50 text-violet-700' },
    { label: 'ห้องเรียน', value: rooms.length, icon: DoorOpen, to: '/rooms', color: 'bg-amber-50 text-amber-700' },
    { label: 'Hard Constraints', value: hardConstraints.filter((c) => c.isActive).length, icon: ShieldAlert, to: '/hard-constraints', color: 'bg-rose-50 text-rose-700' },
    { label: 'Soft Constraints', value: softConstraints.filter((c) => c.isActive).length, icon: SlidersHorizontal, to: '/soft-constraints', color: 'bg-cyan-50 text-cyan-700' },
  ];

  const isEmpty = teachers.length === 0 && subjects.length === 0 && studentGroups.length === 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            แดชบอร์ดระบบจัดตารางสอน
          </h1>
          <p className="text-sm text-slate-500">
            {institution.name} —{' '}
            {activeSemester
              ? `ภาคเรียนที่ ${activeSemester.term}/${activeSemester.academicYear}`
              : 'ยังไม่ได้ตั้งค่าภาคเรียน'}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {isEmpty && (
            <button
              type="button"
              onClick={() => runSeedData()}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700"
            >
              <Database className="h-4 w-4" />
              นำเข้าข้อมูลตั้งต้นจาก Excel
            </button>
          )}
          <Link
            to="/scheduler"
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700"
          >
            <Sparkles className="h-4 w-4" />
            ไปหน้าจัดตารางสอนอัตโนมัติ
          </Link>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-6">
        {statsCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              to={card.to}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-indigo-300 hover:shadow-sm"
            >
              <div className={`mb-3 inline-flex rounded-xl p-2.5 ${card.color}`}>
                <Icon className="h-5 w-5" />
              </div>
              <div className="text-2xl font-bold text-slate-900">{card.value}</div>
              <div className="text-xs font-medium text-slate-500">{card.label}</div>
            </Link>
          );
        })}
      </div>

      {/* Timetable status banner */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {activeTimetable ? (
              <CheckCircle2 className="h-6 w-6 text-emerald-600" />
            ) : (
              <AlertTriangle className="h-6 w-6 text-amber-500" />
            )}
            <div>
              <div className="font-semibold text-slate-900">
                สถานะตารางสอนภาคเรียนปัจจุบัน:{' '}
                {activeTimetable ? 'จัดตารางแล้ว' : 'ยังไม่ได้จัดตาราง'}
              </div>
              <div className="text-xs text-slate-500">
                รายการมอบหมายสอนทั้งหมด {activeAssignments.length} รายการ
                {activeTimetable?.report &&
                  ` • ลงตารางสำเร็จ ${activeTimetable.report.placedBlocks}/${activeTimetable.report.totalBlocks} บล็อก • คะแนน Soft Constraints ${activeTimetable.report.softScorePercent}%`}
              </div>
            </div>
          </div>
          {activeTimetable && (
            <Link
              to="/timetable"
              className="rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              ดูและพิมพ์ตารางสอน
            </Link>
          )}
        </div>
      </div>

      {/* Teacher workload overview */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="font-semibold text-slate-900">
              สรุปภาระงานสอนของครู (เกณฑ์ {globalMin}–{globalMax} คาบ/สัปดาห์)
            </h2>
            <p className="text-xs text-slate-500">
              คำนวณจากรายการมอบหมายสอนในภาคเรียนปัจจุบัน พร้อมกลุ่มเรียนที่เป็นครูที่ปรึกษา
            </p>
          </div>
          <Link
            to="/assignments"
            className="text-xs font-semibold text-indigo-600 hover:underline"
          >
            จัดการมอบหมายรายวิชา →
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">รหัส</th>
                <th className="px-5 py-3">ชื่อ-สกุล</th>
                <th className="px-5 py-3">กลุ่มที่ปรึกษา</th>
                <th className="px-5 py-3 text-right">คาบสอนที่มอบหมาย</th>
                <th className="px-5 py-3">สถานะเกณฑ์ ({globalMin}–{globalMax})</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {teacherStats.map(({ teacher, assignedHours, advisedGroups, min, max, inRange }) => (
                <tr key={teacher.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3 font-mono text-xs text-slate-500">
                    {teacher.code}
                  </td>
                  <td className="px-5 py-3 font-medium text-slate-900">
                    {teacher.fullName}
                    {teacher.specialPosition && (
                      <div className="text-xs text-slate-500">
                        {teacher.specialPosition}
                      </div>
                    )}
                  </td>
                  <td className="px-5 py-3">
                    {advisedGroups.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {advisedGroups.map((g) => (
                          <span
                            key={g.id}
                            className="rounded-md bg-violet-50 px-2 py-0.5 text-xs font-medium text-violet-700"
                          >
                            {g.shortName}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400">-</span>
                    )}
                  </td>
                  <td className="px-5 py-3 text-right font-semibold text-slate-900">
                    {assignedHours} คาบ
                  </td>
                  <td className="px-5 py-3">
                    {inRange ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" /> อยู่ในเกณฑ์
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        {assignedHours < min
                          ? `ต่ำกว่าเกณฑ์ (${min})`
                          : `เกินเกณฑ์ (${max})`}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
              {teacherStats.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-slate-400">
                    ยังไม่มีข้อมูลครู — กดปุ่ม "นำเข้าข้อมูลตั้งต้น" เพื่อเริ่มต้นใช้งาน
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
