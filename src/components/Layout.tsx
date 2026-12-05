import React, { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  LayoutDashboard,
  Building2,
  CalendarRange,
  Layers,
  Users,
  BookOpen,
  GraduationCap,
  DoorOpen,
  ShieldAlert,
  SlidersHorizontal,
  ClipboardList,
  Sparkles,
  CalendarCheck,
  Database,
  Menu,
  X,
} from 'lucide-react';
import { useAppData } from '../context/AppDataContext';

const navGroups: {
  label: string;
  items: { to: string; label: string; icon: React.ComponentType<{ className?: string }>; end?: boolean }[];
}[] = [
  {
    label: 'ภาพรวม',
    items: [
      { to: '/', label: 'แดชบอร์ด', icon: LayoutDashboard, end: true },
    ],
  },
  {
    label: 'ข้อมูลพื้นฐาน (CRUD)',
    items: [
      { to: '/institution', label: 'ข้อมูลสถานศึกษา', icon: Building2 },
      { to: '/semesters', label: 'ข้อมูลภาคเรียน', icon: CalendarRange },
      { to: '/departments', label: 'ข้อมูลแผนกวิชา', icon: Layers },
      { to: '/teachers', label: 'ข้อมูลครู', icon: Users },
      { to: '/subjects', label: 'ข้อมูลรายวิชา', icon: BookOpen },
      { to: '/groups', label: 'ข้อมูลกลุ่มเรียน', icon: GraduationCap },
      { to: '/rooms', label: 'ข้อมูลห้องเรียน', icon: DoorOpen },
    ],
  },
  {
    label: 'เงื่อนไขการจัดตาราง',
    items: [
      { to: '/hard-constraints', label: 'Hard Constraints', icon: ShieldAlert },
      { to: '/soft-constraints', label: 'Soft Constraints', icon: SlidersHorizontal },
    ],
  },
  {
    label: 'จัดตารางสอน',
    items: [
      { to: '/assignments', label: 'มอบหมายรายวิชา', icon: ClipboardList },
      { to: '/scheduler', label: 'จัดตารางสอนอัตโนมัติ', icon: Sparkles },
      { to: '/timetable', label: 'ตารางสอน & พิมพ์', icon: CalendarCheck },
    ],
  },
];

export const Layout: React.FC = () => {
  const {
    institution,
    semesters,
    activeSemester,
    switchSemester,
    runSeedData,
    loading,
    error,
  } = useAppData();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const handleSeed = async () => {
    if (
      !window.confirm(
        'ต้องการนำเข้าข้อมูลตั้งต้นจากไฟล์ Excel (ครู 10 คน, กลุ่มเรียน 12 กลุ่ม, รายวิชา, ห้องเรียน, Hard/Soft Constraints และรายการมอบหมายสอน) ลง Firebase Firestore ใช่หรือไม่?'
      )
    ) {
      return;
    }
    setSeeding(true);
    try {
      await runSeedData();
      alert('นำเข้าข้อมูลตั้งต้นลง Firebase Firestore เรียบร้อยแล้ว');
    } catch (e: any) {
      alert(`เกิดข้อผิดพลาด: ${e?.message ?? e}`);
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden no-print"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`no-print fixed lg:sticky top-0 left-0 z-40 h-screen w-64 shrink-0 flex flex-col border-r border-slate-200 bg-white transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white font-bold shadow-xs">
              LT
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-bold text-slate-900">
                Learn-Table
              </div>
              <div className="truncate text-xs text-slate-500">
                ระบบจัดตารางสอน
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {navGroups.map((group) => (
            <div key={group.label}>
              <div className="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {group.label}
              </div>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      onClick={() => setSidebarOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                          isActive
                            ? 'bg-indigo-50 text-indigo-700'
                            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                        }`
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-slate-200 p-3">
          <button
            type="button"
            onClick={handleSeed}
            disabled={seeding}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-indigo-200 bg-indigo-50/70 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
          >
            <Database className="h-3.5 w-3.5" />
            {seeding ? 'กำลังนำเข้าข้อมูล...' : 'นำเข้าข้อมูลตั้งต้น (Seed)'}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="no-print sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur-sm lg:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-slate-900">
                {institution.name}
              </div>
              <div className="text-xs text-slate-500">
                Firebase Firestore Connected
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {semesters.length > 0 && (
              <div className="flex items-center gap-2">
                <span className="hidden sm:inline text-xs font-medium text-slate-500">
                  ภาคเรียน:
                </span>
                <select
                  value={activeSemester?.id ?? ''}
                  onChange={(e) => switchSemester(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 focus:border-indigo-500 focus:outline-none"
                >
                  {semesters.map((s) => (
                    <option key={s.id} value={s.id}>
                      ภาคเรียน {s.term}/{s.academicYear}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 lg:p-6">
          {error && (
            <div className="no-print mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              เชื่อมต่อ Firebase เกิดข้อผิดพลาด: {error}
            </div>
          )}
          {loading ? (
            <div className="flex h-64 items-center justify-center">
              <div className="flex flex-col items-center gap-3 text-slate-500">
                <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent" />
                <span className="text-sm">กำลังโหลดข้อมูลจาก Firebase Firestore...</span>
              </div>
            </div>
          ) : (
            <Outlet />
          )}
        </main>
      </div>
    </div>
  );
};
