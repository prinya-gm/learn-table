import React, { useMemo, useState } from 'react';
import { BookOpen, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useAppData } from '../context/AppDataContext';
import {
  COLLECTIONS,
  deleteDocument,
  generateId,
  saveDocument,
} from '../services/firestoreService';
import { Modal } from '../components/Modal';
import { EDUCATION_LEVELS, ROOM_TYPES } from '../lib/constants';
import type { EducationLevel, RoomType, Subject } from '../types';

export const SubjectsPage: React.FC = () => {
  const { subjects } = useAppData();
  const [search, setSearch] = useState('');
  const [levelFilter, setLevelFilter] = useState<'all' | EducationLevel>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Subject | null>(null);

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [theory, setTheory] = useState(1);
  const [practice, setPractice] = useState(2);
  const [credits, setCredits] = useState(2);
  const [hoursPerWeek, setHoursPerWeek] = useState(3);
  const [level, setLevel] = useState<EducationLevel>('ปวช.');
  const [requiredRoomType, setRequiredRoomType] = useState<RoomType>('ปฏิบัติการ');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return subjects.filter((s) => {
      if (levelFilter !== 'all' && s.level !== levelFilter) return false;
      if (!q) return true;
      return (
        s.code.toLowerCase().includes(q) || s.name.toLowerCase().includes(q)
      );
    });
  }, [subjects, search, levelFilter]);

  const openCreate = () => {
    setEditing(null);
    setCode('');
    setName('');
    setTheory(1);
    setPractice(2);
    setCredits(2);
    setHoursPerWeek(3);
    setLevel('ปวช.');
    setRequiredRoomType('ปฏิบัติการ');
    setModalOpen(true);
  };

  const openEdit = (s: Subject) => {
    setEditing(s);
    setCode(s.code);
    setName(s.name);
    setTheory(s.theory);
    setPractice(s.practice);
    setCredits(s.credits);
    setHoursPerWeek(s.hoursPerWeek);
    setLevel(s.level);
    setRequiredRoomType(s.requiredRoomType);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveDocument<Subject>(COLLECTIONS.subjects, {
      id: editing?.id ?? generateId('subj'),
      code: code.trim(),
      name: name.trim(),
      theory: Number(theory),
      practice: Number(practice),
      credits: Number(credits),
      hoursPerWeek: Number(hoursPerWeek),
      level,
      requiredRoomType,
    });
    setModalOpen(false);
  };

  const handleDelete = async (s: Subject) => {
    if (!window.confirm(`ต้องการลบรายวิชา "${s.code} ${s.name}" หรือไม่?`)) return;
    await deleteDocument(COLLECTIONS.subjects, s.id);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-700">
            <BookOpen className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">ข้อมูลรายวิชา</h1>
            <p className="text-sm text-slate-500">
              จัดการรหัสวิชา ชื่อวิชา หน่วยกิต (ท-ป-น) ชั่วโมงสอน และประเภทห้องที่ต้องการ
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          เพิ่มรายวิชา
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ค้นหารหัสหรือชื่อวิชา..."
            className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3.5 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>
        <select
          value={levelFilter}
          onChange={(e) => setLevelFilter(e.target.value as any)}
          className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        >
          <option value="all">ทุกระดับชั้น</option>
          {EDUCATION_LEVELS.map((lv) => (
            <option key={lv} value={lv}>
              ระดับ {lv}
            </option>
          ))}
        </select>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-5 py-3">รหัสวิชา</th>
              <th className="px-5 py-3">ชื่อรายวิชา</th>
              <th className="px-5 py-3">ระดับ</th>
              <th className="px-5 py-3 text-center">ท-ป-น</th>
              <th className="px-5 py-3 text-center">ชม./สัปดาห์</th>
              <th className="px-5 py-3">ประเภทห้อง</th>
              <th className="px-5 py-3 text-right">จัดการ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((s) => (
              <tr key={s.id} className="hover:bg-slate-50/70">
                <td className="px-5 py-3 font-mono text-xs font-semibold text-indigo-700">
                  {s.code}
                </td>
                <td className="px-5 py-3 font-medium text-slate-900">{s.name}</td>
                <td className="px-5 py-3">
                  <span
                    className={`rounded-md px-2 py-0.5 text-xs font-semibold ${
                      s.level === 'ปวช.'
                        ? 'bg-sky-50 text-sky-700'
                        : 'bg-purple-50 text-purple-700'
                    }`}
                  >
                    {s.level}
                  </span>
                </td>
                <td className="px-5 py-3 text-center font-mono text-xs text-slate-600">
                  {s.theory}-{s.practice}-{s.credits}
                </td>
                <td className="px-5 py-3 text-center font-semibold text-slate-900">
                  {s.hoursPerWeek}
                </td>
                <td className="px-5 py-3 text-xs text-slate-600">
                  {s.requiredRoomType}
                </td>
                <td className="px-5 py-3 text-right">
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(s)}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-600"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(s)}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={7} className="px-5 py-8 text-center text-slate-400">
                  ไม่พบข้อมูลรายวิชา
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Modal
        open={modalOpen}
        title={editing ? 'แก้ไขข้อมูลรายวิชา' : 'เพิ่มรายวิชาใหม่'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                รหัสวิชา *
              </label>
              <input
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="เช่น 31901-2008"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                ระดับชั้น
              </label>
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value as EducationLevel)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                {EDUCATION_LEVELS.map((lv) => (
                  <option key={lv} value={lv}>
                    {lv}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              ชื่อรายวิชา *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="เช่น การพัฒนาซอฟต์แวร์รูปแบบเดฟออฟส์ (DevOps)"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                ทฤษฎี (ท.)
              </label>
              <input
                type="number"
                min={0}
                value={theory}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setTheory(v);
                  setHoursPerWeek(v + practice);
                }}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                ปฏิบัติ (ป.)
              </label>
              <input
                type="number"
                min={0}
                value={practice}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setPractice(v);
                  setHoursPerWeek(theory + v);
                }}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                หน่วยกิต (น.)
              </label>
              <input
                type="number"
                min={0}
                value={credits}
                onChange={(e) => setCredits(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                ชม./สัปดาห์
              </label>
              <input
                type="number"
                min={1}
                value={hoursPerWeek}
                onChange={(e) => setHoursPerWeek(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              ประเภทห้องเรียนที่ต้องการ
            </label>
            <select
              value={requiredRoomType}
              onChange={(e) => setRequiredRoomType(e.target.value as RoomType)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            >
              {ROOM_TYPES.map((rt) => (
                <option key={rt} value={rt}>
                  {rt}
                </option>
              ))}
            </select>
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
