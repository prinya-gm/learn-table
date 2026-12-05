import React, { useMemo, useState } from 'react';
import { GraduationCap, Pencil, Plus, Search, Trash2, UserCheck } from 'lucide-react';
import { useAppData } from '../context/AppDataContext';
import {
  COLLECTIONS,
  deleteDocument,
  generateId,
  saveDocument,
} from '../services/firestoreService';
import { Modal } from '../components/Modal';
import { EDUCATION_LEVELS } from '../lib/constants';
import type { EducationLevel, StudentGroup } from '../types';

export const GroupsPage: React.FC = () => {
  const { studentGroups, teachers, departments } = useAppData();
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<StudentGroup | null>(null);

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [shortName, setShortName] = useState('');
  const [level, setLevel] = useState<EducationLevel>('ปวช.');
  const [year, setYear] = useState(1);
  const [studentCount, setStudentCount] = useState(25);
  const [note, setNote] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [advisorTeacherId, setAdvisorTeacherId] = useState('');

  const teacherMap = useMemo(
    () => new Map(teachers.map((t) => [t.id, t])),
    [teachers]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return studentGroups;
    return studentGroups.filter((g) => {
      const advisor = teacherMap.get(g.advisorTeacherId)?.fullName ?? '';
      return (
        g.code.toLowerCase().includes(q) ||
        g.name.toLowerCase().includes(q) ||
        g.shortName.toLowerCase().includes(q) ||
        advisor.toLowerCase().includes(q)
      );
    });
  }, [studentGroups, search, teacherMap]);

  const openCreate = () => {
    setEditing(null);
    setCode('');
    setName('');
    setShortName('');
    setLevel('ปวช.');
    setYear(1);
    setStudentCount(25);
    setNote('');
    setDepartmentId(departments[0]?.id ?? '');
    setAdvisorTeacherId('');
    setModalOpen(true);
  };

  const openEdit = (g: StudentGroup) => {
    setEditing(g);
    setCode(g.code);
    setName(g.name);
    setShortName(g.shortName);
    setLevel(g.level);
    setYear(g.year);
    setStudentCount(g.studentCount);
    setNote(g.note ?? '');
    setDepartmentId(g.departmentId || departments[0]?.id || '');
    setAdvisorTeacherId(g.advisorTeacherId ?? '');
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveDocument<StudentGroup>(COLLECTIONS.studentGroups, {
      id: editing?.id ?? generateId('grp'),
      code: code.trim(),
      name: name.trim(),
      shortName: shortName.trim(),
      level,
      year: Number(year),
      studentCount: Number(studentCount),
      note: note.trim(),
      departmentId,
      advisorTeacherId,
    });
    setModalOpen(false);
  };

  const handleDelete = async (g: StudentGroup) => {
    if (!window.confirm(`ต้องการลบกลุ่มเรียน "${g.shortName} (${g.name})" หรือไม่?`))
      return;
    await deleteDocument(COLLECTIONS.studentGroups, g.id);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-violet-50 p-2.5 text-violet-700">
            <GraduationCap className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">ข้อมูลกลุ่มเรียน</h1>
            <p className="text-sm text-slate-500">
              จัดการกลุ่มเรียนและระบุครูที่ปรึกษา (ครู 1 คนสามารถเป็นครูที่ปรึกษาได้หลายกลุ่มเรียน)
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          เพิ่มกลุ่มเรียน
        </button>
      </div>

      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="ค้นหารหัส ชื่อกลุ่ม หรือครูที่ปรึกษา..."
          className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3.5 text-sm focus:border-indigo-500 focus:outline-none"
        />
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-5 py-3">รหัสกลุ่มเรียน</th>
              <th className="px-5 py-3">ชื่อย่อ</th>
              <th className="px-5 py-3">ชื่อกลุ่มเรียน</th>
              <th className="px-5 py-3">ระดับ/ชั้นปี</th>
              <th className="px-5 py-3 text-center">จำนวน นศ.</th>
              <th className="px-5 py-3">ครูที่ปรึกษา</th>
              <th className="px-5 py-3 text-right">จัดการ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((g) => {
              const advisor = teacherMap.get(g.advisorTeacherId);
              return (
                <tr key={g.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3 font-mono text-xs text-slate-500">
                    {g.code}
                  </td>
                  <td className="px-5 py-3 font-semibold text-indigo-700">
                    {g.shortName}
                  </td>
                  <td className="px-5 py-3 font-medium text-slate-900">
                    {g.name}
                    {g.note && (
                      <div className="text-xs text-slate-500">({g.note})</div>
                    )}
                  </td>
                  <td className="px-5 py-3">
                    <span
                      className={`rounded-md px-2 py-0.5 text-xs font-semibold ${
                        g.level === 'ปวช.'
                          ? 'bg-sky-50 text-sky-700'
                          : 'bg-purple-50 text-purple-700'
                      }`}
                    >
                      {g.level} ปี {g.year}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-center text-slate-700">
                    {g.studentCount} คน
                  </td>
                  <td className="px-5 py-3">
                    {advisor ? (
                      <span className="inline-flex items-center gap-1.5 text-slate-800">
                        <UserCheck className="h-3.5 w-3.5 text-emerald-600" />
                        {advisor.fullName}
                      </span>
                    ) : (
                      <span className="text-xs text-slate-400">ยังไม่ระบุ</span>
                    )}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(g)}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-600"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(g)}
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
                <td colSpan={7} className="px-5 py-8 text-center text-slate-400">
                  ไม่พบข้อมูลกลุ่มเรียน
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Modal
        open={modalOpen}
        title={editing ? 'แก้ไขข้อมูลกลุ่มเรียน' : 'เพิ่มกลุ่มเรียนใหม่'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                รหัสกลุ่มเรียน *
              </label>
              <input
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="เช่น 693190101"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                ชื่อย่อกลุ่มเรียน *
              </label>
              <input
                type="text"
                required
                value={shortName}
                onChange={(e) => setShortName(e.target.value)}
                placeholder="เช่น สIT.1/1"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              ชื่อเต็มกลุ่มเรียน *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="เช่น เทคโนโลยีสารสนเทศ 1/1"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                ระดับชั้น
              </label>
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value as EducationLevel)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                {EDUCATION_LEVELS.map((lv) => (
                  <option key={lv} value={lv}>
                    {lv}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                ชั้นปี
              </label>
              <input
                type="number"
                min={1}
                max={3}
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                จำนวน นศ.
              </label>
              <input
                type="number"
                min={0}
                value={studentCount}
                onChange={(e) => setStudentCount(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                ครูที่ปรึกษา (ครู 1 คนดูแลได้หลายกลุ่ม)
              </label>
              <select
                value={advisorTeacherId}
                onChange={(e) => setAdvisorTeacherId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                <option value="">-- ยังไม่ระบุครูที่ปรึกษา --</option>
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.fullName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                แผนกวิชา
              </label>
              <select
                value={departmentId}
                onChange={(e) => setDepartmentId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.code} - {d.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              หมายเหตุกลุ่มเรียน (ถ้ามี)
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="เช่น จบ.ม.6, ต่างสาขา"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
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
