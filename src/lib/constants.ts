export const DAYS = [
  { id: 1, name: 'วันจันทร์', short: 'จ.' },
  { id: 2, name: 'วันอังคาร', short: 'อ.' },
  { id: 3, name: 'วันพุธ', short: 'พ.' },
  { id: 4, name: 'วันพฤหัสบดี', short: 'พฤ.' },
  { id: 5, name: 'วันศุกร์', short: 'ศ.' },
] as const;

export const PERIODS = [
  { id: 1, label: '1', time: '08:30-09:30' },
  { id: 2, label: '2', time: '09:30-10:30' },
  { id: 3, label: '3', time: '10:30-11:30' },
  { id: 4, label: '4', time: '11:30-12:30' },
  { id: 5, label: '5', time: '12:30-13:30' },
  { id: 6, label: '6', time: '13:30-14:30' },
  { id: 7, label: '7', time: '14:30-15:30' },
  { id: 8, label: '8', time: '15:30-16:30' },
  { id: 9, label: '9', time: '16:30-17:30' },
  { id: 10, label: '10', time: '17:30-18:30' },
  { id: 11, label: '11', time: '18:30-19:30' },
] as const;

export const ROOM_TYPES = [
  'ปฏิบัติการ',
  'ทฤษฎี',
  'สถานประกอบการ',
  'กิจกรรม',
] as const;

export const EDUCATION_LEVELS = ['ปวช.', 'ปวส.'] as const;

export function getDayName(day: number): string {
  return DAYS.find((d) => d.id === day)?.name ?? `วัน ${day}`;
}

export function getPeriodTime(period: number): string {
  return PERIODS.find((p) => p.id === period)?.time ?? `คาบ ${period}`;
}

export function defaultBlockPattern(hours: number): number[] {
  if (hours <= 0) return [];
  if (hours <= 4) return [hours];
  if (hours === 5) return [3, 2];
  if (hours === 6) return [3, 3];
  const blocks: number[] = [];
  let rem = hours;
  while (rem > 0) {
    const chunk = Math.min(3, rem);
    blocks.push(chunk);
    rem -= chunk;
  }
  return blocks;
}
