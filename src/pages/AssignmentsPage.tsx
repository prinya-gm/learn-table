import React, { useMemo, useState } from 'react';
import { ClipboardList, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useAppData } from '../context/AppDataContext';
import {
  COLLECTIONS,
  deleteDocument,
  generateId,
  saveDocument,
} from '../services/firestoreService';
import { Modal } from '../components/Modal';
import { defaultBlockPattern } from '../lib/constants';
import type { TeachingAssignment } from '../types';

export const AssignmentsPage: React.FC = () => {
  const {
    activeSemester,
    activeAssignments,
    subjects,
    teachers,
    studentGroups,
    rooms,
  } = useAppData();

  const [search, setSearch] = useState('');
  const [teacherFilter, setTeacherFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TeachingAssignment | null>(null);

  const [subjectId, setSubjectId] = useState('');
  const [teacherId, setTeacherId] = useState('');
  const [groupIds, setGroupIds] = useState<string[]>([]);
  const [hoursPerWeek, setHoursPerWeek] = useState(3);
  const [preferredRoomId, setPreferredRoomId] = useState('');
  const [blockPatternText, setBlockPatternText] = useState('3');

  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);
  const teacherMap = useMemo(() => new Map(teachers.map((t) => [t.id, t])), [teachers]);
  const groupMap = useMemo(
    () => new Map(studentGroups.map((g) => [g.id, g])),
    [studentGroups]
  );
  const roomMap = useMemo(() => new Map(rooms.map((r) => [r.id, r])), [rooms]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeAssignments.filter((a) => {
      if (teacherFilter !== 'all' && a.teacherId !== teacherFilter) return false;
      if (!q) return true;
      const subj = subjectMap.get(a.subjectId);
      const t = teacherMap.get(a.teacherId);
      const gNames = a.groupIds.map((gid) => groupMap.get(gid)?.shortName ?? '').join(' ');
      return (
        (subj?.code ?? '').toLowerCase().includes(q) ||
        (subj?.name ?? '').toLowerCase().includes(q) ||
        (t?.fullName ?? '').toLowerCase().includes(q) ||
        gNames.toLowerCase().includes(q)
      );
    });
  }, [activeAssignments, search, teacherFilter, subjectMap, teacherMap, groupMap]);

  const openCreate = () => {
    setEditing(null);
    const firstSubj = subjects[0];
    const hrs = firstSubj?.hoursPerWeek ?? 3;
    setSubjectId(firstSubj?.id ?? '');
    setTeacherId(teachers[0]?.id ?? '');
    setGroupIds(studentGroups[0] ? [studentGroups[0].id] : []);
    setHoursPerWeek(hrs);
    setPreferredRoomId(rooms[0]?.id ?? '');
    setBlockPatternText(defaultBlockPattern(hrs).join(','));
    setModalOpen(true);
  };

  const openEdit = (a: TeachingAssignment) => {
    setEditing(a);
    setSubjectId(a.subjectId);
    setTeacherId(a.teacherId);
    setGroupIds(a.groupIds);
    setHoursPerWeek(a.hoursPerWeek);
    setPreferredRoomId(a.preferredRoomId ?? '');
    setBlockPatternText((a.blockPattern ?? defaultBlockPattern(a.hoursPerWeek)).join(','));
    setModalOpen(true);
  };

  const handleSubjectChange = (nextId: string) => {
    setSubjectId(nextId);
    const s = subjectMap.get(nextId);
    if (s) {
      setHoursPerWeek(s.hoursPerWeek);
      setBlockPatternText(defaultBlockPattern(s.hoursPerWeek).join(','));
    }
  };

  const toggleGroup = (gid: string) => {
    setGroupIds((prev) =>
      prev.includes(gid) ? prev.filter((x) => x !== gid) : [...prev, gid]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSemester) {
      alert('กรุณาสร้างและเลือกภาคเรียนปัจจุบันก่อน');
      return;
    }
    if (groupIds.length === 0) {
      alert('กรุณาเลือกอย่างน้อย 1 กลุ่มเรียน');
      return;
    }

    const parsedPattern = blockPatternText
      .split(',')
      .map((x) => Number(x.trim()))
      .filter((n) => !Number.isNaN(n) && n > 0);
    const pattern =
      parsedPattern.length > 0 ? parsedPattern : defaultBlockPattern(hoursPerWeek);
    const totalFromPattern = pattern.reduce((a, b) => a + b, 0);

    await saveDocument<TeachingAssignment>(COLLECTIONS.assignments, {
      id: editing?.id ?? generateId('asgn'),
      semesterId: activeSemester.id,
      subjectId,
      teacherId,
      groupIds,
      isCombined: groupIds.length > 1,
      hoursPerWeek: totalFromPattern,
      preferredRoomId,
      blockPattern: pattern,
    });
    setModalOpen(false);
  };

  const handleDelete = async (a: TeachingAssignment) => {
    const subj = subjectMap.get(a.subjectId);
    if (!window.confirm(`ต้องการลบการมอบหมายวิชา "${subj?.code ?? ''} ${subj?.name ?? ''}" หรือไม่?`))
      return;
    await deleteDocument(COLLECTIONS.assignments, a.id);
  };

  const totalHoursAll = activeAssignments.reduce((sum, a) => sum + (a.hoursPerWeek || 0), 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-indigo-50 p-2.5 text-indigo-700">
            <ClipboardList className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              มอบหมายรายวิชาและภาระงานสอน
            </h1>
            <p className="text-sm text-slate-500">
              {activeSemester
                ? `ภาคเรียน ${activeSemester.term}/${activeSemester.academicYear} • ${activeAssignments.length} รายการ • รวม ${totalHoursAll} คาบ/สัปดาห์`
                : 'ยังไม่ได้เลือกภาคเรียน'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          เพิ่มรายการมอบหมายสอน
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ค้นหารหัสวิชา ชื่อวิชา กลุ่ม หรือครู..."
            className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3.5 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>
        <select
          value={teacherFilter}
          onChange={(e) => setTeacherFilter(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        >
          <option value="all">ครูผู้สอนทุกคน</option>
          {teachers.map((t) => (
            <option key={t.id} value={t.id}>
              {t.fullName}
            </option>
          ))}
        </select>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">รายวิชา</th>
              <th className="px-4 py-3">กลุ่มเรียน</th>
              <th className="px-4 py-3">ครูผู้สอน</th>
              <th className="px-4 py-3">ห้องแนะนำ</th>
              <th className="px-4 py-3 text-center">คาบ/สัปดาห์</th>
              <th className="px-4 py-3 text-center">แบ่งบล็อก</th>
              <th className="px-4 py-3 text-right">จัดการ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((a) => {
              const subj = subjectMap.get(a.subjectId);
              const t = teacherMap.get(a.teacherId);
              const r = roomMap.get(a.preferredRoomId);
              return (
                <tr key={a.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="font-mono text-xs font-semibold text-indigo-700">
                      {subj?.code ?? a.subjectId}
                    </div>
                    <div className="font-medium text-slate-900">
                      {subj?.name ?? '-'}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {a.groupIds.map((gid) => (
                        <span
                          key={gid}
                          className={`rounded-md px-2 py-0.5 text-xs font-medium ${
                            a.isCombined
                              ? 'bg-amber-50 text-amber-800'
                              : 'bg-violet-50 text-violet-700'
                          }`}
                        >
                          {groupMap.get(gid)?.shortName ?? gid}
                        </span>
                      ))}
                      {a.isCombined && (
                        <span className="text-[11px] font-semibold text-amber-600">
                          (เรียนรวม)
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-800">
                    {t?.fullName ?? '-'}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {r?.code ?? 'อัตโนมัติ'}
                  </td>
                  <td className="px-4 py-3 text-center font-semibold text-slate-900">
                    {a.hoursPerWeek}
                  </td>
                  <td className="px-4 py-3 text-center font-mono text-xs text-slate-500">
                    [{(a.blockPattern ?? []).join('+')}]
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(a)}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-600"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(a)}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                  ไม่พบรายการมอบหมายสอน
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Modal
        open={modalOpen}
        title={editing ? 'แก้ไขการมอบหมายรายวิชา' : 'เพิ่มการมอบหมายรายวิชา'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              รายวิชา *
            </label>
            <select
              required
              value={subjectId}
              onChange={(e) => handleSubjectChange(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} - {s.name} ({s.hoursPerWeek} ชม.)
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                ครูผู้สอน *
              </label>
              <select
                required
                value={teacherId}
                onChange={(e) => setTeacherId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.fullName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                ห้องเรียนที่แนะนำ
              </label>
              <select
                value={preferredRoomId}
                onChange={(e) => setPreferredRoomId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                <option value="">-- ให้ระบบเลือกอัตโนมัติ --</option>
                {rooms
                  .filter((r) => r.type !== 'กิจกรรม')
                  .map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.code} ({r.type})
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              กลุ่มเรียน (เลือกมากกว่า 1 กลุ่ม = เรียนรวม) *
            </label>
            <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3">
              {studentGroups.map((g) => {
                const selected = groupIds.includes(g.id);
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => toggleGroup(g.id)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold border ${
                      selected
                        ? 'border-indigo-600 bg-indigo-600 text-white'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {g.shortName}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                จำนวนคาบ/สัปดาห์
              </label>
              <input
                type="number"
                min={1}
                max={12}
                value={hoursPerWeek}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setHoursPerWeek(v);
                  setBlockPatternText(defaultBlockPattern(v).join(','));
                }}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                รูปแบบแบ่งคาบ (คั่นด้วย ,)
              </label>
              <input
                type="text"
                value={blockPatternText}
                onChange={(e) => setBlockPatternText(e.target.value)}
                placeholder="เช่น 3,2 หรือ 4"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-mono focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              บันทึก
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
