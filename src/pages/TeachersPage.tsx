import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2, Users } from 'lucide-react';
import { useAppData } from '../context/AppDataContext';
import {
  COLLECTIONS,
  deleteDocument,
  generateId,
  saveDocument,
} from '../services/firestoreService';
import { Modal } from '../components/Modal';
import type { Teacher } from '../types';

export const TeachersPage: React.FC = () => {
  const { teachers, departments, studentGroups } = useAppData();
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Teacher | null>(null);

  const [code, setCode] = useState('');
  const [fullName, setFullName] = useState('');
  const [education, setEducation] = useState('');
  const [specialPosition, setSpecialPosition] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [minPeriods, setMinPeriods] = useState(18);
  const [maxPeriods, setMaxPeriods] = useState(50);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return teachers;
    return teachers.filter(
      (t) =>
        t.code.toLowerCase().includes(q) ||
        t.fullName.toLowerCase().includes(q) ||
        t.specialPosition.toLowerCase().includes(q)
    );
  }, [teachers, search]);

  const openCreate = () => {
    setEditing(null);
    setCode('');
    setFullName('');
    setEducation('');
    setSpecialPosition('');
    setDepartmentId(departments[0]?.id ?? '');
    setMinPeriods(18);
    setMaxPeriods(50);
    setModalOpen(true);
  };

  const openEdit = (t: Teacher) => {
    setEditing(t);
    setCode(t.code);
    setFullName(t.fullName);
    setEducation(t.education);
    setSpecialPosition(t.specialPosition);
    setDepartmentId(t.departmentId || departments[0]?.id || '');
    setMinPeriods(t.minPeriods ?? 18);
    setMaxPeriods(t.maxPeriods ?? 50);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveDocument<Teacher>(COLLECTIONS.teachers, {
      id: editing?.id ?? generateId('t'),
      code: code.trim(),
      fullName: fullName.trim(),
      education: education.trim(),
      specialPosition: specialPosition.trim(),
      departmentId,
      minPeriods: Number(minPeriods),
      maxPeriods: Number(maxPeriods),
    });
    setModalOpen(false);
  };

  const handleDelete = async (t: Teacher) => {
    if (!window.confirm(`ต้องการลบข้อมูลครู "${t.fullName}" หรือไม่?`)) return;
    await deleteDocument(COLLECTIONS.teachers, t.id);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-blue-50 p-2.5 text-blue-700">
            <Users className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">ข้อมูลครูผู้สอน</h1>
            <p className="text-sm text-slate-500">
              จัดการรายชื่อครู วุฒิการศึกษา ตำแหน่งพิเศษ และดูกลุ่มเรียนที่เป็นครูที่ปรึกษา
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          เพิ่มครูผู้สอน
        </button>
      </div>

      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="ค้นหารหัส ชื่อ หรือตำแหน่ง..."
          className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3.5 text-sm focus:border-indigo-500 focus:outline-none"
        />
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-5 py-3">รหัส</th>
              <th className="px-5 py-3">ชื่อ-สกุล</th>
              <th className="px-5 py-3">วุฒิการศึกษา</th>
              <th className="px-5 py-3">ตำแหน่งพิเศษ</th>
              <th className="px-5 py-3">กลุ่มเรียนที่ปรึกษา</th>
              <th className="px-5 py-3">เกณฑ์คาบ</th>
              <th className="px-5 py-3 text-right">จัดการ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((t) => {
              const advised = studentGroups.filter((g) => g.advisorTeacherId === t.id);
              return (
                <tr key={t.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3 font-mono text-xs text-slate-500">
                    {t.code}
                  </td>
                  <td className="px-5 py-3 font-medium text-slate-900">
                    {t.fullName}
                  </td>
                  <td className="px-5 py-3 text-slate-600">{t.education || '-'}</td>
                  <td className="px-5 py-3 text-slate-600">
                    {t.specialPosition || '-'}
                  </td>
                  <td className="px-5 py-3">
                    {advised.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {advised.map((g) => (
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
                  <td className="px-5 py-3 text-xs text-slate-600">
                    {t.minPeriods}–{t.maxPeriods}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(t)}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-600"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(t)}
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
                  ไม่พบข้อมูลครูผู้สอน
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Modal
        open={modalOpen}
        title={editing ? 'แก้ไขข้อมูลครูผู้สอน' : 'เพิ่มครูผู้สอน'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                รหัสครู *
              </label>
              <input
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="เช่น 901011"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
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
              ชื่อ-สกุล *
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="เช่น นายปริญญา จำเนียรพล"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                วุฒิการศึกษา
              </label>
              <input
                type="text"
                value={education}
                onChange={(e) => setEducation(e.target.value)}
                placeholder="เช่น วิทยาศาสตรมหาบัณฑิต"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                ตำแหน่งพิเศษ
              </label>
              <input
                type="text"
                value={specialPosition}
                onChange={(e) => setSpecialPosition(e.target.value)}
                placeholder="เช่น หัวหน้าแผนกวิชาฯ"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                คาบสอนขั้นต่ำ/สัปดาห์
              </label>
              <input
                type="number"
                min={0}
                max={55}
                value={minPeriods}
                onChange={(e) => setMinPeriods(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                คาบสอนสูงสุด/สัปดาห์
              </label>
              <input
                type="number"
                min={1}
                max={55}
                value={maxPeriods}
                onChange={(e) => setMaxPeriods(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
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
