import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type {
  ConstraintRule,
  Department,
  Institution,
  Room,
  Semester,
  StudentGroup,
  Subject,
  Teacher,
  TeachingAssignment,
  TimetableDocument,
} from '../types';
import {
  COLLECTIONS,
  subscribeCollection,
  setActiveSemester as setActiveSemesterInDb,
} from '../services/firestoreService';
import { SEED_INSTITUTION, seedAllData } from '../data/seedData';

interface AppDataContextValue {
  loading: boolean;
  error: string | null;
  institution: Institution;
  departments: Department[];
  semesters: Semester[];
  activeSemester: Semester | null;
  teachers: Teacher[];
  subjects: Subject[];
  studentGroups: StudentGroup[];
  rooms: Room[];
  constraints: ConstraintRule[];
  hardConstraints: ConstraintRule[];
  softConstraints: ConstraintRule[];
  assignments: TeachingAssignment[];
  activeAssignments: TeachingAssignment[];
  timetables: TimetableDocument[];
  activeTimetable: TimetableDocument | null;
  switchSemester: (semesterId: string) => Promise<void>;
  runSeedData: () => Promise<void>;
}

const AppDataContext = createContext<AppDataContextValue | null>(null);

export const AppDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [institutions, setInstitutions] = useState<Institution[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [studentGroups, setStudentGroups] = useState<StudentGroup[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [constraints, setConstraints] = useState<ConstraintRule[]>([]);
  const [assignments, setAssignments] = useState<TeachingAssignment[]>([]);
  const [timetables, setTimetables] = useState<TimetableDocument[]>([]);
  const [loadedFlags, setLoadedFlags] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const markLoaded = (key: string) =>
      setLoadedFlags((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
    const handleErr = (err: Error) => setError(err.message);

    const unsubs = [
      subscribeCollection<Institution>(
        COLLECTIONS.institution,
        (d) => { setInstitutions(d); markLoaded('institution'); },
        handleErr
      ),
      subscribeCollection<Department>(
        COLLECTIONS.departments,
        (d) => { setDepartments(d.sort((a, b) => a.code.localeCompare(b.code))); markLoaded('departments'); },
        handleErr
      ),
      subscribeCollection<Semester>(
        COLLECTIONS.semesters,
        (d) => {
          setSemesters(
            d.sort((a, b) =>
              b.academicYear.localeCompare(a.academicYear) || b.term - a.term
            )
          );
          markLoaded('semesters');
        },
        handleErr
      ),
      subscribeCollection<Teacher>(
        COLLECTIONS.teachers,
        (d) => { setTeachers(d.sort((a, b) => a.code.localeCompare(b.code))); markLoaded('teachers'); },
        handleErr
      ),
      subscribeCollection<Subject>(
        COLLECTIONS.subjects,
        (d) => { setSubjects(d.sort((a, b) => a.code.localeCompare(b.code))); markLoaded('subjects'); },
        handleErr
      ),
      subscribeCollection<StudentGroup>(
        COLLECTIONS.studentGroups,
        (d) => { setStudentGroups(d.sort((a, b) => a.code.localeCompare(b.code))); markLoaded('studentGroups'); },
        handleErr
      ),
      subscribeCollection<Room>(
        COLLECTIONS.rooms,
        (d) => { setRooms(d.sort((a, b) => a.code.localeCompare(b.code))); markLoaded('rooms'); },
        handleErr
      ),
      subscribeCollection<ConstraintRule>(
        COLLECTIONS.constraints,
        (d) => { setConstraints(d.sort((a, b) => a.priority - b.priority)); markLoaded('constraints'); },
        handleErr
      ),
      subscribeCollection<TeachingAssignment>(
        COLLECTIONS.assignments,
        (d) => { setAssignments(d); markLoaded('assignments'); },
        handleErr
      ),
      subscribeCollection<TimetableDocument>(
        COLLECTIONS.timetables,
        (d) => { setTimetables(d); markLoaded('timetables'); },
        handleErr
      ),
    ];

    return () => unsubs.forEach((u) => u());
  }, []);

  const loading = Object.keys(loadedFlags).length < 10;

  const institution = useMemo(
    () => institutions.find((i) => i.id === 'main') ?? institutions[0] ?? SEED_INSTITUTION,
    [institutions]
  );

  const activeSemester = useMemo(
    () => semesters.find((s) => s.isActive) ?? semesters[0] ?? null,
    [semesters]
  );

  const hardConstraints = useMemo(
    () =>
      constraints
        .filter((c) => c.category === 'hard')
        .sort((a, b) => a.priority - b.priority),
    [constraints]
  );

  const softConstraints = useMemo(
    () =>
      constraints
        .filter((c) => c.category === 'soft')
        .sort((a, b) => a.priority - b.priority),
    [constraints]
  );

  const activeAssignments = useMemo(
    () =>
      activeSemester
        ? assignments.filter((a) => a.semesterId === activeSemester.id)
        : [],
    [assignments, activeSemester]
  );

  const activeTimetable = useMemo(
    () =>
      activeSemester
        ? timetables.find((t) => t.semesterId === activeSemester.id) ?? null
        : null,
    [timetables, activeSemester]
  );

  const switchSemester = async (semesterId: string) => {
    await setActiveSemesterInDb(
      semesterId,
      semesters.map((s) => s.id)
    );
  };

  const runSeedData = async () => {
    await seedAllData();
  };

  const value: AppDataContextValue = {
    loading,
    error,
    institution,
    departments,
    semesters,
    activeSemester,
    teachers,
    subjects,
    studentGroups,
    rooms,
    constraints,
    hardConstraints,
    softConstraints,
    assignments,
    activeAssignments,
    timetables,
    activeTimetable,
    switchSemester,
    runSeedData,
  };

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
};

export function useAppData(): AppDataContextValue {
  const ctx = useContext(AppDataContext);
  if (!ctx) throw new Error('useAppData must be used inside AppDataProvider');
  return ctx;
}
