import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  GripVertical,
  Pencil,
  Plus,
  ShieldAlert,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { useAppData } from '../context/AppDataContext';
import {
  COLLECTIONS,
  deleteDocument,
  generateId,
  reorderConstraints,
  saveDocument,
} from '../services/firestoreService';
import { Modal } from '../components/Modal';
import { DAYS, PERIODS, getDayName } from '../lib/constants';
import type {
  ConstraintCategory,
  ConstraintRule,
  ConstraintRuleType,
  SlotCoord,
} from '../types';

interface ConstraintsPageProps {
  category: ConstraintCategory;
}

const HARD_RULE_TYPES: { value: ConstraintRuleType; label: string }[] = [
  { value: 'teacher_max_load', label: 'ครูสอนไม่เกินจำนวนคาบสูงสุดต่อสัปดาห์ (เช่น 50 คาบ)' },
  { value: 'reserved_slot', label: 'สงวนวัน/คาบพิเศษ (เช่น คาบกิจกรรม)' },
  { value: 'lunch_break', label: 'คาบพักกลางวันของผู้เรียน' },
  { value: 'teaching_schedule', label: 'วันและจำนวนคาบเรียนมาตรฐาน' },
  { value: 'no_conflict', label: 'ห้ามครู/กลุ่มเรียน/ห้องเรียนชนกัน' },
];

const SOFT_RULE_TYPES: { value: ConstraintRuleType; label: string }[] = [
  { value: 'teacher_min_load', label: 'ครูสอนขั้นต่ำต่อสัปดาห์ (เช่น 18 คาบ)' },
  { value: 'subject_split_policy', label: 'การแบ่งคาบวิชาหลายชั่วโมง (ติดกัน / ฉีกคาบ / แยกวัน)' },
  { value: 'teacher_unavailable', label: 'วัน/คาบที่ครูไม่สะดวกสอน' },
  { value: 'teacher_homeroom', label: 'กำหนดคาบ Home Room (1 คาบ)' },
  { value: 'max_consecutive_periods', label: 'จำกัดคาบสอนต่อเนื่องสูงสุดต่อวัน' },
];

const SPLIT_MODES = [
  { value: 'contiguous', label: 'ต้องสอนติดกันรวดเดียว (เช่น 3, 4, 5 คาบติดกัน)' },
  { value: 'allow_split_same_day', label: 'ฉีกคาบได้ (คั่นพักกลางวัน/แบ่งช่วงในวันเดียวได้)' },
  { value: 'allow_split_days', label: 'สอนแยกวันได้ (เช่น 5 คาบ แบ่งเป็น 3+2 คนละวัน)' },
] as const;

export const ConstraintsPage: React.FC<ConstraintsPageProps> = ({ category }) => {
  const { hardConstraints, softConstraints, teachers, studentGroups, subjects } = useAppData();
  const list = category === 'hard' ? hardConstraints : softConstraints;

  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ConstraintRule | null>(null);

  const [ruleType, setRuleType] = useState<ConstraintRuleType>(
    category === 'hard' ? 'reserved_slot' : 'teacher_unavailable'
  );
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [weight, setWeight] = useState(category === 'hard' ? 1000 : 80);
  const [isActive, setIsActive] = useState(true);
  const [params, setParams] = useState<Record<string, any>>({});

  const teacherMap = useMemo(
    () => new Map(teachers.map((t) => [t.id, t])),
    [teachers]
  );

  const groupMap = useMemo(
    () => new Map(studentGroups.map((g) => [g.id, g])),
    [studentGroups]
  );

  const subjectMap = useMemo(
    () => new Map(subjects.map((s) => [s.id, s])),
    [subjects]
  );

  const defaultParamsForType = (type: ConstraintRuleType): Record<string, any> => {
    switch (type) {
      case 'teaching_schedule':
        return { days: [1, 2, 3, 4, 5], periodsPerDay: 11, startTime: '08:30', periodDurationMinutes: 60 };
      case 'lunch_break':
        return { allowedPeriods: [4, 5], minFreeCount: 1 };
      case 'teacher_max_load':
        return { maxPeriods: 50, includeActivity: true, includeHomeRoom: true };
      case 'teacher_min_load':
        return { minPeriods: 18, includeActivity: true, includeHomeRoom: true };
      case 'subject_split_policy':
        return { subjectId: '', targetHours: 5, mode: 'allow_split_days', preferredPattern: '3,2' };
      case 'reserved_slot':
        return { day: 3, periods: [8, 9], label: 'คาบกิจกรรม', subjectCode: '30000-2002' };
      case 'no_conflict':
        return { checkTeacher: true, checkGroup: true, checkRoom: true };
      case 'teacher_unavailable':
        return { teacherId: teachers[0]?.id ?? '', slots: [] as SlotCoord[], reason: '' };
      case 'teacher_homeroom': {
        const tId = teachers[0]?.id ?? '';
        const advised = studentGroups.filter((g) => g.advisorTeacherId === tId).map((g) => g.id);
        return { teacherId: tId, day: 1, period: 1, groupIds: advised, label: 'Home Room' };
      }
      case 'max_consecutive_periods':
        return { maxConsecutive: 4, teacherId: '' };
      default:
        return {};
    }
  };

  const openCreate = () => {
    const defType: ConstraintRuleType =
      category === 'hard' ? 'reserved_slot' : 'teacher_unavailable';
    setEditing(null);
    setRuleType(defType);
    setName('');
    setDescription('');
    setWeight(category === 'hard' ? 1000 : 80);
    setIsActive(true);
    setParams(defaultParamsForType(defType));
    setModalOpen(true);
  };

  const openEdit = (rule: ConstraintRule) => {
    setEditing(rule);
    setRuleType(rule.ruleType);
    setName(rule.name);
    setDescription(rule.description);
    setWeight(rule.weight ?? (category === 'hard' ? 1000 : 80));
    setIsActive(rule.isActive);
    setParams({ ...(rule.params ?? {}) });
    setModalOpen(true);
  };

  const handleRuleTypeChange = (nextType: ConstraintRuleType) => {
    setRuleType(nextType);
    setParams(defaultParamsForType(nextType));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const item: ConstraintRule = {
      id: editing?.id ?? generateId(category === 'hard' ? 'hc' : 'sc'),
      category,
      ruleType,
      name: name.trim(),
      description: description.trim(),
      priority: editing?.priority ?? list.length + 1,
      weight: Number(weight),
      isActive,
      isSystemDefault: editing?.isSystemDefault ?? false,
      params,
    };
    await saveDocument(COLLECTIONS.constraints, item);
    setModalOpen(false);
  };

  const handleToggleActive = async (rule: ConstraintRule) => {
    await saveDocument(COLLECTIONS.constraints, {
      ...rule,
      isActive: !rule.isActive,
    });
  };

  const handleDelete = async (rule: ConstraintRule) => {
    if (!window.confirm(`ต้องการลบเงื่อนไข "${rule.name}" หรือไม่?`)) return;
    await deleteDocument(COLLECTIONS.constraints, rule.id);
    const remaining = list.filter((r) => r.id !== rule.id);
    if (remaining.length > 0) {
      await reorderConstraints(remaining);
    }
  };

  const moveItem = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= list.length) return;
    const next = [...list];
    const [removed] = next.splice(index, 1);
    next.splice(target, 0, removed);
    await reorderConstraints(next);
  };

  const handleDrop = async (targetId: string) => {
    if (!draggedId || draggedId === targetId) return;
    const fromIdx = list.findIndex((r) => r.id === draggedId);
    const toIdx = list.findIndex((r) => r.id === targetId);
    if (fromIdx < 0 || toIdx < 0) return;
    const next = [...list];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    setDraggedId(null);
    await reorderConstraints(next);
  };

  const toggleUnavailSlot = (day: number, period: number) => {
    const current: SlotCoord[] = params.slots ?? [];
    const exists = current.some((s) => s.day === day && s.period === period);
    const next = exists
      ? current.filter((s) => !(s.day === day && s.period === period))
      : [...current, { day, period }];
    setParams({ ...params, slots: next });
  };

  const renderParamSummary = (rule: ConstraintRule): string => {
    const p = rule.params ?? {};
    switch (rule.ruleType) {
      case 'teaching_schedule':
        return `วัน: ${(p.days ?? []).map((d: number) => DAYS.find((x) => x.id === d)?.short).join(', ')} • ${p.periodsPerDay ?? 11} คาบ/วัน เริ่ม ${p.startTime ?? '08:30'}`;
      case 'lunch_break':
        return `พักอย่างน้อย ${p.minFreeCount ?? 1} คาบ ในคาบที่ ${(p.allowedPeriods ?? [4, 5]).join(' หรือ ')}`;
      case 'teacher_max_load':
        return `สอนไม่เกิน ${p.maxPeriods ?? 50} คาบ/สัปดาห์`;
      case 'teacher_min_load':
        return `สอนขั้นต่ำ ${p.minPeriods ?? 18} คาบ/สัปดาห์`;
      case 'subject_split_policy': {
        const subj = p.subjectId ? subjectMap.get(p.subjectId) : undefined;
        const targetLabel = subj
          ? `วิชา ${subj.code} ${subj.name}`
          : p.targetHours
          ? `วิชา ${p.targetHours} คาบ/สัปดาห์`
          : 'ทุกวิชาที่มีหลายคาบ';
        const modeLabel =
          SPLIT_MODES.find((m) => m.value === p.mode)?.label ?? p.mode ?? 'สอนแยกวันได้';
        return `${targetLabel} • ${modeLabel}${p.preferredPattern ? ` [${p.preferredPattern}]` : ''}`;
      }
      case 'reserved_slot':
        return `${getDayName(Number(p.day ?? 3))} คาบ ${(p.periods ?? []).join(', ')} (${p.label ?? 'กิจกรรม'})`;
      case 'no_conflict':
        return `ตรวจชน: ${[p.checkTeacher && 'ครู', p.checkGroup && 'กลุ่มเรียน', p.checkRoom && 'ห้องเรียน'].filter(Boolean).join(', ')}`;
      case 'teacher_unavailable': {
        const t = teacherMap.get(p.teacherId)?.fullName ?? 'ไม่ระบุครู';
        const slots: SlotCoord[] = p.slots ?? [];
        return `${t} • ไม่สะดวก ${slots.length} คาบ${p.reason ? ` (${p.reason})` : ''}`;
      }
      case 'teacher_homeroom': {
        const t = teacherMap.get(p.teacherId)?.fullName ?? 'ไม่ระบุครู';
        const gNames = (p.groupIds ?? [])
          .map((gid: string) => groupMap.get(gid)?.shortName)
          .filter(Boolean)
          .join(', ');
        return `${t} • ${getDayName(Number(p.day ?? 1))} คาบ ${p.period ?? 1}${gNames ? ` • กลุ่ม ${gNames}` : ''}`;
      }
      case 'max_consecutive_periods': {
        const t = p.teacherId ? teacherMap.get(p.teacherId)?.fullName : 'ครูทุกคน';
        return `${t} • สอนติดกันไม่เกิน ${p.maxConsecutive ?? 4} คาบ`;
      }
      default:
        return '';
    }
  };

  const isHard = category === 'hard';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className={`rounded-xl p-2.5 ${
              isHard ? 'bg-rose-50 text-rose-700' : 'bg-cyan-50 text-cyan-700'
            }`}
          >
            {isHard ? (
              <ShieldAlert className="h-6 w-6" />
            ) : (
              <SlidersHorizontal className="h-6 w-6" />
            )}
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              {isHard
                ? 'จัดการ Hard Constraints (เงื่อนไขหลัก)'
                : 'จัดการ Soft Constraints (เงื่อนไขรอง)'}
            </h1>
            <p className="text-sm text-slate-500">
              {isHard
                ? 'เงื่อนไขหลักที่ห้ามละเลย — เพิ่ม แก้ไข ลบ เปิด-ปิด และลากจัดลำดับความสำคัญได้'
                : 'เงื่อนไขรองที่พยายามทำตามให้ได้มากที่สุด — ลำดับความสำคัญด้านบนจะได้สิทธิ์ก่อน'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          {isHard ? 'เพิ่ม Hard Constraint' : 'เพิ่ม Soft Constraint'}
        </button>
      </div>

      <div className="space-y-2.5">
        {list.map((rule, idx) => (
          <div
            key={rule.id}
            draggable
            onDragStart={() => setDraggedId(rule.id)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => handleDrop(rule.id)}
            className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border bg-white p-4 shadow-xs transition ${
              rule.isActive
                ? 'border-slate-200 hover:border-indigo-300'
                : 'border-slate-200 bg-slate-50/70 opacity-65'
            } ${draggedId === rule.id ? 'ring-2 ring-indigo-500' : ''}`}
          >
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <div
                className="mt-1 cursor-grab text-slate-400 hover:text-slate-600"
                title="ลากเพื่อจัดลำดับความสำคัญ"
              >
                <GripVertical className="h-5 w-5" />
              </div>

              <div
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-bold ${
                  isHard
                    ? 'bg-rose-100 text-rose-700'
                    : 'bg-cyan-100 text-cyan-800'
                }`}
                title="ลำดับความสำคัญ"
              >
                #{idx + 1}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-slate-900">
                    {rule.name}
                  </span>
                  {!isHard && (
                    <span className="rounded-md bg-cyan-50 px-2 py-0.5 text-xs font-semibold text-cyan-700">
                      น้ำหนัก {rule.weight}
                    </span>
                  )}
                  {!rule.isActive && (
                    <span className="rounded-md bg-slate-200 px-2 py-0.5 text-xs font-medium text-slate-600">
                      ปิดใช้งาน
                    </span>
                  )}
                </div>
                {rule.description && (
                  <p className="mt-0.5 text-xs text-slate-500">
                    {rule.description}
                  </p>
                )}
                <div className="mt-1.5 text-xs font-medium text-indigo-700">
                  {renderParamSummary(rule)}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={idx === 0}
                onClick={() => moveItem(idx, -1)}
                title="เลื่อนขึ้น (สำคัญขึ้น)"
                className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
              >
                <ArrowUp className="h-4 w-4" />
              </button>
              <button
                type="button"
                disabled={idx === list.length - 1}
                onClick={() => moveItem(idx, 1)}
                title="เลื่อนลง"
                className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
              >
                <ArrowDown className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => handleToggleActive(rule)}
                className={`ml-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                  rule.isActive
                    ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                    : 'bg-slate-200 text-slate-600 hover:bg-slate-300'
                }`}
              >
                {rule.isActive ? 'เปิดใช้งาน' : 'ปิดอยู่'}
              </button>

              <button
                type="button"
                onClick={() => openEdit(rule)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-600"
              >
                <Pencil className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => handleDelete(rule)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}

        {list.length === 0 && (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-400">
            ยังไม่มีเงื่อนไขในหมวดนี้ — กดปุ่มเพิ่มเงื่อนไขด้านบน หรือกดนำเข้าข้อมูลตั้งต้น
          </div>
        )}
      </div>

      <Modal
        open={modalOpen}
        title={
          editing
            ? `แก้ไข ${isHard ? 'Hard' : 'Soft'} Constraint`
            : `เพิ่ม ${isHard ? 'Hard' : 'Soft'} Constraint`
        }
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                ประเภทเงื่อนไข *
              </label>
              <select
                value={ruleType}
                onChange={(e) =>
                  handleRuleTypeChange(e.target.value as ConstraintRuleType)
                }
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                {(isHard ? HARD_RULE_TYPES : SOFT_RULE_TYPES).map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {!isHard && (
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  ค่าน้ำหนักคะแนน (Weight: 1–100)
                </label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={weight}
                  onChange={(e) => setWeight(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              ชื่อเงื่อนไข *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="ระบุชื่อเงื่อนไขให้เข้าใจง่าย"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              คำอธิบายเพิ่มเติม
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="รายละเอียดของเงื่อนไข"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          {/* Dynamic Parameters Section */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              ตั้งค่าพารามิเตอร์ของเงื่อนไข
            </div>

            {ruleType === 'reserved_slot' && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      วัน
                    </label>
                    <select
                      value={params.day ?? 3}
                      onChange={(e) =>
                        setParams({ ...params, day: Number(e.target.value) })
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                    >
                      {DAYS.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      ชื่อกิจกรรม
                    </label>
                    <input
                      type="text"
                      value={params.label ?? ''}
                      onChange={(e) =>
                        setParams({ ...params, label: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      รหัสกิจกรรม (ถ้ามี)
                    </label>
                    <input
                      type="text"
                      value={params.subjectCode ?? ''}
                      onChange={(e) =>
                        setParams({ ...params, subjectCode: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    เลือกคาบที่สงวน
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {PERIODS.map((p) => {
                      const selected = (params.periods ?? []).includes(p.id);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            const cur: number[] = params.periods ?? [];
                            const next = selected
                              ? cur.filter((x) => x !== p.id)
                              : [...cur, p.id].sort((a, b) => a - b);
                            setParams({ ...params, periods: next });
                          }}
                          className={`rounded-lg px-3 py-1.5 text-xs font-semibold border ${
                            selected
                              ? 'border-rose-500 bg-rose-600 text-white'
                              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          คาบ {p.id}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {ruleType === 'lunch_break' && (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    คาบที่อนุญาตให้พักกลางวัน
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {PERIODS.map((p) => {
                      const selected = (params.allowedPeriods ?? [4, 5]).includes(p.id);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            const cur: number[] = params.allowedPeriods ?? [4, 5];
                            const next = selected
                              ? cur.filter((x) => x !== p.id)
                              : [...cur, p.id].sort((a, b) => a - b);
                            setParams({ ...params, allowedPeriods: next });
                          }}
                          className={`rounded-lg px-3 py-1.5 text-xs font-semibold border ${
                            selected
                              ? 'border-indigo-500 bg-indigo-600 text-white'
                              : 'border-slate-300 bg-white text-slate-700'
                          }`}
                        >
                          คาบ {p.id}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="max-w-xs">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    จำนวนคาบพักขั้นต่ำต่อวัน
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={3}
                    value={params.minFreeCount ?? 1}
                    onChange={(e) =>
                      setParams({ ...params, minFreeCount: Number(e.target.value) })
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                  />
                </div>
              </div>
            )}

            {ruleType === 'teacher_max_load' && (
              <div className="space-y-3">
                <div className="max-w-xs">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    คาบสอนสูงสุดต่อสัปดาห์ (Hard Limit)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={55}
                    value={params.maxPeriods ?? 50}
                    onChange={(e) =>
                      setParams({ ...params, maxPeriods: Number(e.target.value) })
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                  />
                </div>
                <div className="flex flex-wrap gap-4 text-xs text-slate-700">
                  <label className="inline-flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={Boolean(params.includeActivity ?? true)}
                      onChange={(e) =>
                        setParams({ ...params, includeActivity: e.target.checked })
                      }
                    />
                    นับรวมคาบกิจกรรม
                  </label>
                  <label className="inline-flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={Boolean(params.includeHomeRoom ?? true)}
                      onChange={(e) =>
                        setParams({ ...params, includeHomeRoom: e.target.checked })
                      }
                    />
                    นับรวมคาบ Home Room
                  </label>
                </div>
              </div>
            )}

            {ruleType === 'teacher_min_load' && (
              <div className="space-y-3">
                <div className="max-w-xs">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    คาบสอนขั้นต่ำต่อสัปดาห์ (Soft Goal)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={55}
                    value={params.minPeriods ?? 18}
                    onChange={(e) =>
                      setParams({ ...params, minPeriods: Number(e.target.value) })
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                  />
                </div>
                <div className="flex flex-wrap gap-4 text-xs text-slate-700">
                  <label className="inline-flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={Boolean(params.includeActivity ?? true)}
                      onChange={(e) =>
                        setParams({ ...params, includeActivity: e.target.checked })
                      }
                    />
                    นับรวมคาบกิจกรรม
                  </label>
                  <label className="inline-flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={Boolean(params.includeHomeRoom ?? true)}
                      onChange={(e) =>
                        setParams({ ...params, includeHomeRoom: e.target.checked })
                      }
                    />
                    นับรวมคาบ Home Room
                  </label>
                </div>
              </div>
            )}

            {ruleType === 'subject_split_policy' && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      ใช้กับรายวิชา (เว้นว่าง = ใช้ตามจำนวนคาบ)
                    </label>
                    <select
                      value={params.subjectId ?? ''}
                      onChange={(e) =>
                        setParams({ ...params, subjectId: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                    >
                      <option value="">-- ใช้ตามจำนวนคาบต่อสัปดาห์ --</option>
                      {subjects.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.code} - {s.name} ({s.hoursPerWeek} ชม.)
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      จำนวนคาบ/สัปดาห์เป้าหมาย (กรณีไม่ได้เจาะจงวิชา)
                    </label>
                    <select
                      value={params.targetHours ?? 5}
                      onChange={(e) =>
                        setParams({ ...params, targetHours: Number(e.target.value) })
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                    >
                      <option value={0}>ทุกวิชาที่มีตั้งแต่ 2 คาบขึ้นไป</option>
                      <option value={3}>วิชา 3 คาบ/สัปดาห์</option>
                      <option value={4}>วิชา 4 คาบ/สัปดาห์</option>
                      <option value={5}>วิชา 5 คาบ/สัปดาห์</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      รูปแบบการจัดคาบ *
                    </label>
                    <select
                      value={params.mode ?? 'allow_split_days'}
                      onChange={(e) =>
                        setParams({ ...params, mode: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                    >
                      {SPLIT_MODES.map((m) => (
                        <option key={m.value} value={m.value}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      รูปแบบแบ่งบล็อกที่แนะนำ (คั่นด้วย , เช่น 3,2 หรือ 5)
                    </label>
                    <input
                      type="text"
                      value={params.preferredPattern ?? ''}
                      onChange={(e) =>
                        setParams({ ...params, preferredPattern: e.target.value })
                      }
                      placeholder="เช่น 3,2 หรือ 4 หรือ 2,2"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-mono"
                    />
                  </div>
                </div>
              </div>
            )}

            {ruleType === 'teaching_schedule' && (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    วันที่เปิดสอน
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {DAYS.map((d) => {
                      const selected = (params.days ?? [1, 2, 3, 4, 5]).includes(d.id);
                      return (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => {
                            const cur: number[] = params.days ?? [1, 2, 3, 4, 5];
                            const next = selected
                              ? cur.filter((x) => x !== d.id)
                              : [...cur, d.id].sort((a, b) => a - b);
                            setParams({ ...params, days: next });
                          }}
                          className={`rounded-lg px-3 py-1.5 text-xs font-semibold border ${
                            selected
                              ? 'border-indigo-500 bg-indigo-600 text-white'
                              : 'border-slate-300 bg-white text-slate-700'
                          }`}
                        >
                          {d.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      จำนวนคาบต่อวัน
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={13}
                      value={params.periodsPerDay ?? 11}
                      onChange={(e) =>
                        setParams({ ...params, periodsPerDay: Number(e.target.value) })
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      เวลาเริ่มคาบที่ 1
                    </label>
                    <input
                      type="text"
                      value={params.startTime ?? '08:30'}
                      onChange={(e) =>
                        setParams({ ...params, startTime: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                    />
                  </div>
                </div>
              </div>
            )}

            {ruleType === 'no_conflict' && (
              <div className="flex flex-wrap gap-4">
                {[
                  { key: 'checkTeacher', label: 'ห้ามครูสอนชนกัน' },
                  { key: 'checkGroup', label: 'ห้ามกลุ่มเรียนชนกัน' },
                  { key: 'checkRoom', label: 'ห้ามห้องเรียนชนกัน' },
                ].map((opt) => (
                  <label key={opt.key} className="inline-flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={Boolean(params[opt.key] ?? true)}
                      onChange={(e) =>
                        setParams({ ...params, [opt.key]: e.target.checked })
                      }
                    />
                    {opt.label}
                  </label>
                ))}
              </div>
            )}

            {ruleType === 'teacher_unavailable' && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      เลือกครู *
                    </label>
                    <select
                      required
                      value={params.teacherId ?? ''}
                      onChange={(e) =>
                        setParams({ ...params, teacherId: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                    >
                      <option value="">-- เลือกครู --</option>
                      {teachers.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.fullName}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      เหตุผล (ถ้ามี)
                    </label>
                    <input
                      type="text"
                      value={params.reason ?? ''}
                      onChange={(e) =>
                        setParams({ ...params, reason: e.target.value })
                      }
                      placeholder="เช่น ประชุมงาน/ติดภารกิจ"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    คลิกเลือกวันและคาบที่ไม่ต้องการสอน (สีแดง = ไม่สะดวก)
                  </label>
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-center text-xs">
                      <thead>
                        <tr>
                          <th className="border border-slate-200 bg-white px-2 py-1 text-left">
                            วัน/คาบ
                          </th>
                          {PERIODS.map((p) => (
                            <th
                              key={p.id}
                              className="border border-slate-200 bg-white px-1.5 py-1"
                            >
                              {p.id}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {DAYS.map((d) => (
                          <tr key={d.id}>
                            <td className="border border-slate-200 bg-white px-2 py-1 text-left font-medium">
                              {d.short}
                            </td>
                            {PERIODS.map((p) => {
                              const active = (params.slots ?? []).some(
                                (s: SlotCoord) => s.day === d.id && s.period === p.id
                              );
                              return (
                                <td
                                  key={p.id}
                                  className="border border-slate-200 p-0.5"
                                >
                                  <button
                                    type="button"
                                    onClick={() => toggleUnavailSlot(d.id, p.id)}
                                    className={`h-7 w-full rounded text-[11px] font-semibold transition ${
                                      active
                                        ? 'bg-rose-500 text-white'
                                        : 'bg-white text-slate-400 hover:bg-slate-100'
                                    }`}
                                  >
                                    {active ? '✕' : ''}
                                  </button>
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
            )}

            {ruleType === 'teacher_homeroom' && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      เลือกครู *
                    </label>
                    <select
                      required
                      value={params.teacherId ?? ''}
                      onChange={(e) => {
                        const tid = e.target.value;
                        const advised = studentGroups
                          .filter((g) => g.advisorTeacherId === tid)
                          .map((g) => g.id);
                        setParams({ ...params, teacherId: tid, groupIds: advised });
                      }}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                    >
                      <option value="">-- เลือกครู --</option>
                      {teachers.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.fullName}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      วัน
                    </label>
                    <select
                      value={params.day ?? 1}
                      onChange={(e) =>
                        setParams({ ...params, day: Number(e.target.value) })
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                    >
                      {DAYS.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      คาบ (1 คาบ)
                    </label>
                    <select
                      value={params.period ?? 1}
                      onChange={(e) =>
                        setParams({ ...params, period: Number(e.target.value) })
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                    >
                      {PERIODS.map((p) => (
                        <option key={p.id} value={p.id}>
                          คาบ {p.id} ({p.time})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    กลุ่มเรียนที่เข้า Home Room (ดึงกลุ่มที่ปรึกษาให้อัตโนมัติ)
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {studentGroups.map((g) => {
                      const selected = (params.groupIds ?? []).includes(g.id);
                      return (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => {
                            const cur: string[] = params.groupIds ?? [];
                            const next = selected
                              ? cur.filter((x) => x !== g.id)
                              : [...cur, g.id];
                            setParams({ ...params, groupIds: next });
                          }}
                          className={`rounded-lg px-2.5 py-1 text-xs font-medium border ${
                            selected
                              ? 'border-violet-500 bg-violet-600 text-white'
                              : 'border-slate-300 bg-white text-slate-700'
                          }`}
                        >
                          {g.shortName}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {ruleType === 'max_consecutive_periods' && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    ครู (เว้นว่าง = ทุกคน)
                  </label>
                  <select
                    value={params.teacherId ?? ''}
                    onChange={(e) =>
                      setParams({ ...params, teacherId: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                  >
                    <option value="">ครูทุกคน</option>
                    {teachers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.fullName}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    คาบสอนติดกันสูงสุดต่อวัน
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={11}
                    value={params.maxConsecutive ?? 4}
                    onChange={(e) =>
                      setParams({
                        ...params,
                        maxConsecutive: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                  />
                </div>
              </div>
            )}
          </div>

          <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
            />
            เปิดใช้งานเงื่อนไขนี้ในการจัดตาราง
          </label>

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
              บันทึกเงื่อนไข
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
