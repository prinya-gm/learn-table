export type EducationLevel = 'ปวช.' | 'ปวส.';
export type RoomType = 'ปฏิบัติการ' | 'ทฤษฎี' | 'สถานประกอบการ' | 'กิจกรรม';

export interface Signatory {
  role: string;
  name: string;
}

export interface Institution {
  id: string;
  name: string;
  logoUrl: string;
  signatories: Signatory[];
}

export interface Department {
  id: string;
  code: string;
  name: string;
}

export interface Semester {
  id: string;
  term: number;
  academicYear: string;
  isActive: boolean;
}

export interface Teacher {
  id: string;
  code: string;
  fullName: string;
  education: string;
  specialPosition: string;
  departmentId: string;
  minPeriods: number;
  maxPeriods: number;
}

export interface Subject {
  id: string;
  code: string;
  name: string;
  theory: number;
  practice: number;
  credits: number;
  hoursPerWeek: number;
  level: EducationLevel;
  requiredRoomType: RoomType;
}

export interface StudentGroup {
  id: string;
  code: string;
  name: string;
  shortName: string;
  level: EducationLevel;
  year: number;
  studentCount: number;
  note: string;
  departmentId: string;
  advisorTeacherId: string;
}

export interface Room {
  id: string;
  code: string;
  name: string;
  type: RoomType;
  capacity: number;
  departmentId: string;
}

export type ConstraintCategory = 'hard' | 'soft';

export type HardRuleType =
  | 'teaching_schedule'
  | 'lunch_break'
  | 'teacher_max_load'
  | 'reserved_slot'
  | 'no_conflict';

export type SoftRuleType =
  | 'teacher_min_load'
  | 'subject_split_policy'
  | 'teacher_unavailable'
  | 'teacher_homeroom'
  | 'max_consecutive_periods';

export type ConstraintRuleType = HardRuleType | SoftRuleType;

export interface SlotCoord {
  day: number; // 1 = Mon .. 5 = Fri
  period: number; // 1 .. 11
}

export interface ConstraintRule {
  id: string;
  category: ConstraintCategory;
  ruleType: ConstraintRuleType;
  name: string;
  description: string;
  priority: number; // 1 = highest priority
  weight: number; // used by soft constraint scoring
  isActive: boolean;
  isSystemDefault?: boolean;
  params: Record<string, any>;
}

export interface TeachingAssignment {
  id: string;
  semesterId: string;
  subjectId: string;
  teacherId: string;
  groupIds: string[];
  isCombined: boolean;
  hoursPerWeek: number;
  preferredRoomId: string;
  blockPattern: number[];
}

export interface ScheduleSlot {
  id: string;
  day: number; // 1..5
  period: number; // 1..11
  type: 'class' | 'activity' | 'homeroom';
  assignmentId?: string;
  subjectId?: string;
  subjectCode: string;
  subjectName: string;
  teacherId?: string;
  groupIds: string[];
  roomId?: string;
  roomLabel?: string;
  isLocked?: boolean;
}

export interface ConstraintViolation {
  constraintId: string;
  constraintName: string;
  category: ConstraintCategory;
  priority: number;
  message: string;
}

export interface HardConstraintResult {
  constraintId: string;
  constraintName: string;
  priority: number;
  satisfied: boolean;
  detail: string;
  violations: string[];
}

export interface SoftConstraintResult {
  constraintId: string;
  constraintName: string;
  priority: number;
  weight: number;
  satisfied: boolean;
  detail: string;
}

export interface ScheduleReport {
  success: boolean;
  generatedAt: string;
  durationMs: number;
  totalBlocks: number;
  placedBlocks: number;
  hardResults: HardConstraintResult[];
  hardViolations: ConstraintViolation[];
  softResults: SoftConstraintResult[];
  softScorePercent: number;
  teacherLoadWarnings: string[];
}

export interface TimetableDocument {
  id: string;
  semesterId: string;
  updatedAt: string;
  slots: ScheduleSlot[];
  report?: ScheduleReport;
}
