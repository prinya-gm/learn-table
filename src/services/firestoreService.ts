import {
  collection,
  doc,
  getDocs,
  setDoc,
  deleteDoc,
  writeBatch,
  onSnapshot,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import type {
  ConstraintRule,
  Institution,
  TimetableDocument,
} from '../types';

export const COLLECTIONS = {
  institution: 'institution',
  departments: 'departments',
  semesters: 'semesters',
  teachers: 'teachers',
  subjects: 'subjects',
  studentGroups: 'studentGroups',
  rooms: 'rooms',
  constraints: 'constraints',
  assignments: 'assignments',
  timetables: 'timetables',
} as const;

export function subscribeCollection<T extends { id: string }>(
  colName: string,
  onData: (items: T[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  return onSnapshot(
    collection(db, colName),
    (snap) => {
      const items = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<T, 'id'>),
      })) as T[];
      onData(items);
    },
    (err) => {
      console.error(`Firestore error (${colName}):`, err);
      onError?.(err);
    }
  );
}

export async function saveDocument<T extends { id: string }>(
  colName: string,
  item: T
): Promise<void> {
  const { id, ...data } = item;
  await setDoc(doc(db, colName, id), data, { merge: true });
}

export async function deleteDocument(
  colName: string,
  id: string
): Promise<void> {
  await deleteDoc(doc(db, colName, id));
}

export async function saveInstitution(inst: Institution): Promise<void> {
  await saveDocument(COLLECTIONS.institution, inst);
}

export async function saveTimetable(tt: TimetableDocument): Promise<void> {
  await setDoc(doc(db, COLLECTIONS.timetables, tt.id), tt);
}

export async function reorderConstraints(
  rules: ConstraintRule[]
): Promise<void> {
  const batch = writeBatch(db);
  rules.forEach((rule, index) => {
    const priority = index + 1;
    const ref = doc(db, COLLECTIONS.constraints, rule.id);
    batch.set(ref, { priority }, { merge: true });
  });
  await batch.commit();
}

export async function setActiveSemester(
  semesterId: string,
  allSemesterIds: string[]
): Promise<void> {
  const batch = writeBatch(db);
  for (const id of allSemesterIds) {
    batch.set(
      doc(db, COLLECTIONS.semesters, id),
      { isActive: id === semesterId },
      { merge: true }
    );
  }
  await batch.commit();
}

export async function clearCollection(colName: string): Promise<void> {
  const snap = await getDocs(collection(db, colName));
  if (snap.empty) return;
  const batch = writeBatch(db);
  snap.docs.forEach((d) => batch.delete(d.ref));
  await batch.commit();
}

export async function batchUpsert<T extends { id: string }>(
  colName: string,
  items: T[]
): Promise<void> {
  if (items.length === 0) return;
  // Firestore batch limit is 500 writes
  const chunkSize = 400;
  for (let i = 0; i < items.length; i += chunkSize) {
    const batch = writeBatch(db);
    for (const item of items.slice(i, i + chunkSize)) {
      const { id, ...data } = item;
      batch.set(doc(db, colName, id), data);
    }
    await batch.commit();
  }
}

export function generateId(prefix = 'id'): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}
