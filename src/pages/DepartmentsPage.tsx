import React, { useState } from 'react';
import { Layers, Pencil, Plus, Trash2 } from 'lucide-react';
import { useAppData } from '../context/AppDataContext';
import {
  COLLECTIONS,
  deleteDocument,
  generateId,
  saveDocument,
} from '../services/firestoreService';
import { Modal } from '../components/Modal';
import type { Department } from '../types';

export const DepartmentsPage: React.FC = () => {
  const { departments } = useAppData();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Department | null>(null);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');

  const openCreate = () => {
    setEditing(null);
    setCode('');
    setName('');
    setModalOpen(true);
  };

  const openEdit = (d: Department) => {
    setEditing(d);
    setCode(d.code);
    setName(d.name);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveDocument<Department>(COLLECTIONS.departments, {
      id: editing?.id ?? generateId('dept'),
      code: code.trim(),
      name: name.trim(),
    });
    setModalOpen(false);
  };

  const handleDelete = async (d: Department) => {
    if (!window.confirm(`ต้องการลบแผนกวิชา "${d.name}" หรือไม่?`)) return;
    await deleteDocument(COLLECTIONS.departments, d.id);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-indigo-50 p-2.5 text-indigo-700">
            <Layers className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">ข้อมูลแผนกวิชา</h1>
            <p className="text-sm text-slate-500">
              จัดการรหัสและชื่อแผนกวิชาภายในสถานศึกษา
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          เพิ่มแผนกวิชา
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-5 py-3">รหัสแผนกวิชา</th>
              <th className="px-5 py-3">ชื่อแผนกวิชา</th>
              <th className="px-5 py-3 text-right">จัดการ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {departments.map((d) => (
              <tr key={d.id} className="hover:bg-slate-50/70">
                <td className="px-5 py-3.5 font-mono text-xs font-semibold text-indigo-700">
                  {d.code}
                </td>
                <td className="px-5 py-3.5 font-medium text-slate-900">
                  {d.name}
                </td>
                <td className="px-5 py-3.5 text-right">
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(d)}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-600"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(d)}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {departments.length === 0 && (
              <tr>
                <td colSpan={3} className="px-5 py-8 text-center text-slate-400">
                  ยังไม่มีข้อมูลแผนกวิชา
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Modal
        open={modalOpen}
        title={editing ? 'แก้ไขแผนกวิชา' : 'เพิ่มแผนกวิชา'}
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              รหัสแผนกวิชา *
            </label>
            <input
              type="text"
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="เช่น 901"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              ชื่อแผนกวิชา *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="เช่น เทคโนโลยีสารสนเทศและการสื่อสาร"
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
