import { jalaaliMonthLength, toGregorian, toJalaali } from "jalaali-js";

export const WEEKDAYS = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];
export const SHORT_WEEKDAYS = ["ش", "ی", "د", "س", "چ", "پ", "ج"];
export const JALALI_MONTHS = [
  "فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور",
  "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند",
];

export function fa(value: string | number): string {
  return String(value).replace(/[0-9]/g, (digit) => "۰۱۲۳۴۵۶۷۸۹"[Number(digit)]);
}

export function toEnglish(value: string): string {
  return value.replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit))).replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)));
}

export function isoDate(date: Date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function fromISO(iso: string): Date {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day, 12);
}

export function addDays(iso: string, count: number): string {
  const date = fromISO(iso);
  date.setDate(date.getDate() + count);
  return isoDate(date);
}

export function startOfWeek(iso: string): string {
  const date = fromISO(iso);
  const sinceSaturday = (date.getDay() + 1) % 7;
  return addDays(iso, -sinceSaturday);
}

export function jalaliParts(iso: string) {
  const date = fromISO(iso);
  return toJalaali(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

export function fromJalali(year: number, month: number, day: number): string {
  const { gy, gm, gd } = toGregorian(year, month, day);
  return `${gy}-${String(gm).padStart(2, "0")}-${String(gd).padStart(2, "0")}`;
}

export function shiftJalaliMonth(iso: string, count: number): string {
  const { jy, jm, jd } = jalaliParts(iso);
  const absoluteMonth = jy * 12 + jm - 1 + count;
  const year = Math.floor(absoluteMonth / 12);
  const month = ((absoluteMonth % 12) + 12) % 12 + 1;
  return fromJalali(year, month, Math.min(jd, jalaaliMonthLength(year, month)));
}

export function monthDays(iso: string): { iso: string; inMonth: boolean }[] {
  const { jy, jm } = jalaliParts(iso);
  const first = fromJalali(jy, jm, 1);
  const offset = (fromISO(first).getDay() + 1) % 7;
  const length = jalaaliMonthLength(jy, jm);
  const cells = Math.ceil((offset + length) / 7) * 7;
  return Array.from({ length: cells }, (_, i) => ({
    iso: addDays(first, i - offset),
    inMonth: i >= offset && i < offset + length,
  }));
}

export function formatDate(iso: string, options: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", year: "numeric" }): string {
  if (!iso) return "بدون تاریخ";
  return new Intl.DateTimeFormat("fa-IR-u-ca-persian", options).format(fromISO(iso));
}

export function formatWeekday(iso: string): string {
  return WEEKDAYS[(fromISO(iso).getDay() + 1) % 7];
}

export function formatMonth(iso: string): string {
  const { jy, jm } = jalaliParts(iso);
  return `${JALALI_MONTHS[jm - 1]} ${fa(jy)}`;
}

export function formatShortDate(iso: string): string {
  const { jy, jm, jd } = jalaliParts(iso);
  return `${fa(jd)} ${JALALI_MONTHS[jm - 1]} ${fa(jy)}`;
}

export function formatNumericDate(iso: string): string {
  if (!iso) return "";
  const { jy, jm, jd } = jalaliParts(iso);
  return `${fa(jy)}/${fa(String(jm).padStart(2, "0"))}/${fa(String(jd).padStart(2, "0"))}`;
}

export function durationBetween(start: string, end: string): number {
  const difference = new Date(end).getTime() - new Date(start).getTime();
  return Number.isFinite(difference) && difference > 0 ? Math.round(difference / 60000) : 0;
}

export function formatDuration(minutes: number): string {
  if (!minutes) return "۰ دقیقه";
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  if (!hours) return `${fa(remainder)} دقیقه`;
  return remainder ? `${fa(hours)} ساعت و ${fa(remainder)} دقیقه` : `${fa(hours)} ساعت`;
}

export function lastDays(count: number, end = isoDate()): string[] {
  return Array.from({ length: count }, (_, i) => addDays(end, i - count + 1));
}