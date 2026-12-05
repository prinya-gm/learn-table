import React, { useState } from 'react';
import { CalendarRange, CheckCircle2, Pencil, Plus, Trash2 } from 'lucide-react';
import { useAppData } from '../context/AppDataContext';
import {
  COLLECTIONS,
  deleteDocument,
  generateId,
  saveDocument,
} from '../services/firestoreService';
import { Modal } from '../components/Modal';
import type { Semester } from '../types';

export const SemestersPage: React.FC = () => {
  const { semesters, switchSemester } = useAppData();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Semester | null>(null);
  const [term, setTerm] = useState(1);
  const [academicYear, setAcademicYear] = useState('2569');

  const openCreate = () => {
    setEditing(null);
    setTerm(1);
    setAcademicYear('2569');
    setModalOpen(true);
  };

  const openEdit = (item: Semester) => {
    setEditing(item);
    setTerm(item.term);
    setAcademicYear(item.academicYear);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const item: Semester = {
      id: editing?.id ?? generateId('sem'),
      term: Number(term),
      academicYear: academicYear.trim(),
      isActive: editing ? editing.isActive : semesters.length === 0,
    };
    await saveDocument(COLLECTIONS.semesters, item);
    setModalOpen(false);
  };

  const handleDelete = async (item: Semester) => {
    if (!window.confirm(`ต้องการลบภาคเรียน ${item.term}/${item.academicYear} หรือไม่?`)) return;
    await deleteDocument(COLLECTIONS.semesters, item.id);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-indigo-50 p-2.5 text-indigo-700">
            <CalendarRange className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">ข้อมูลภาคเรียน</h1>
            <p className="text-sm text-slate-500">
              จัดการภาคเรียนและปีการศึกษา และเลือกภาคเรียนปัจจุบันที่ใช้งาน
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          เพิ่มภาคเรียน
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-5 py-3">ภาคเรียนที่</th>
              <th className="px-5 py-3">ปีการศึกษา</th>
              <th className="px-5 py-3">สถานะ</th>
              <th className="px-5 py-3 text-right">จัดการ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {semesters.map((s) => (
              <tr key={s.id} className="hover:bg-slate-50/70">
                <td className="px-5 py-3.5 font-semibold text-slate-900">
                  ภาคเรียนที่ {s.term}
                </td>
                <td className="px-5 py-3.5 text-slate-700">{s.academicYear}</td>
                <td className="px-5 py-3.5">
                  {s.isActive ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" /> ภาคเรียนปัจจุบัน
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => switchSemester(s.id)}
                      className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
                    >
                      ตั้งเป็นภาคเรียนปัจจุบัน
                    </button>
                  )}
                </td>
                <td className="px-5 py-3.5 text-right">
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
            {semesters.length === 0 && (
              <tr>
                <td colSpan={4} className="px-5 py-8 text-center text-slate-400">
                  ยังไม่มีข้อมูลภาคเรียน
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Modal
        open={modalOpen}
        title={editing ? 'แก้ไขข้อมูลภาคเรียน' : 'เพิ่มภาคเรียนใหม่'}
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              ภาคเรียนที่ *
            </label>
            <select
              value={term}
              onChange={(e) => setTerm(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
            >
              <option value={1}>ภาคเรียนที่ 1</option>
              <option value={2}>ภาคเรียนที่ 2</option>
              <option value={3}>ภาคเรียนฤดูร้อน (3)</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              ปีการศึกษา (พ.ศ.) *
            </label>
            <input
              type="text"
              required
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              placeholder="2569"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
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
