import React, { useEffect, useState } from 'react';
import { Building2, Plus, Save, Trash2 } from 'lucide-react';
import { useAppData } from '../context/AppDataContext';
import { saveInstitution } from '../services/firestoreService';
import type { Signatory } from '../types';

export const InstitutionPage: React.FC = () => {
  const { institution } = useAppData();
  const [name, setName] = useState(institution.name);
  const [logoUrl, setLogoUrl] = useState(institution.logoUrl ?? '');
  const [signatories, setSignatories] = useState<Signatory[]>(
    institution.signatories ?? []
  );
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState(false);

  useEffect(() => {
    setName(institution.name);
    setLogoUrl(institution.logoUrl ?? '');
    setSignatories(institution.signatories ?? []);
  }, [institution]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveInstitution({
        id: institution.id || 'main',
        name: name.trim(),
        logoUrl: logoUrl.trim(),
        signatories,
      });
      setSavedMsg(true);
      setTimeout(() => setSavedMsg(false), 2500);
    } finally {
      setSaving(false);
    }
  };

  const updateSig = (idx: number, field: keyof Signatory, value: string) => {
    setSignatories((prev) =>
      prev.map((s, i) => (i === idx ? { ...s, [field]: value } : s))
    );
  };

  const addSig = () => {
    setSignatories((prev) => [...prev, { role: '', name: '' }]);
  };

  const removeSig = (idx: number) => {
    setSignatories((prev) => prev.filter((_, i) => i !== idx));
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex items-center gap-3">
        <div className="rounded-xl bg-indigo-50 p-2.5 text-indigo-700">
          <Building2 className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-slate-900">ข้อมูลสถานศึกษา</h1>
          <p className="text-sm text-slate-500">
            ตั้งค่าชื่อสถานศึกษา โลโก้ และผู้ลงนามอนุมัติท้ายตารางสอน
          </p>
        </div>
      </div>

      <form
        onSubmit={handleSave}
        className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              ชื่อสถานศึกษา *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="เช่น วิทยาลัยเทคนิคระยอง"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              URL โลโก้สถานศึกษา (ไม่บังคับ)
            </label>
            <input
              type="url"
              value={logoUrl}
              onChange={(e) => setLogoUrl(e.target.value)}
              placeholder="https://example.com/logo.png"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="border-t border-slate-200 pt-5">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                รายชื่อผู้ลงนามอนุมัติท้ายตารางสอน
              </h2>
              <p className="text-xs text-slate-500">
                แสดงในแบบฟอร์มพิมพ์ตารางสอนรายบุคคล (มาตรฐาน 4 ตำแหน่ง)
              </p>
            </div>
            <button
              type="button"
              onClick={addSig}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Plus className="h-3.5 w-3.5" />
              เพิ่มผู้ลงนาม
            </button>
          </div>

          <div className="space-y-3">
            {signatories.map((sig, idx) => (
              <div
                key={idx}
                className="grid grid-cols-1 gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 sm:grid-cols-12"
              >
                <div className="sm:col-span-5">
                  <label className="block text-xs text-slate-500 mb-1">
                    ตำแหน่ง
                  </label>
                  <input
                    type="text"
                    value={sig.role}
                    onChange={(e) => updateSig(idx, 'role', e.target.value)}
                    placeholder="เช่น หัวหน้าแผนกวิชา"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-6">
                  <label className="block text-xs text-slate-500 mb-1">
                    ชื่อ-สกุล
                  </label>
                  <input
                    type="text"
                    value={sig.name}
                    onChange={(e) => updateSig(idx, 'name', e.target.value)}
                    placeholder="เช่น นางสาวทัศนีย์ โชติภักดี"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div className="flex items-end justify-end sm:col-span-1">
                  <button
                    type="button"
                    onClick={() => removeSig(idx)}
                    className="rounded-lg p-2 text-rose-500 hover:bg-rose-50"
                    title="ลบ"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
          {savedMsg && (
            <span className="text-sm font-medium text-emerald-600">
              บันทึกข้อมูลเรียบร้อยแล้ว
            </span>
          )}
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving ? 'กำลังบันทึก...' : 'บันทึกข้อมูลสถานศึกษา'}
          </button>
        </div>
      </form>
    </div>
  );
};
