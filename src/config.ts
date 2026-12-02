import {
  BookOpen, CalendarDays, ChartNoAxesCombined, Dumbbell, House, MoonStar,
  NotebookPen, Settings2, Target, Utensils, type LucideIcon,
} from "lucide-react";
import type { ActivityCategory, PageId, WidgetPlacement } from "./types";

export const NAV_ITEMS: { id: PageId; label: string; icon: LucideIcon; group: "main" | "tools" }[] = [
  { id: "dashboard", label: "نمای کلی", icon: House, group: "main" },
  { id: "planner", label: "برنامه‌ریزی", icon: CalendarDays, group: "main" },
  { id: "study", label: "مطالعه و کنکور", icon: BookOpen, group: "main" },
  { id: "fitness", label: "ورزش و سلامت", icon: Dumbbell, group: "main" },
  { id: "nutrition", label: "تغذیه", icon: Utensils, group: "main" },
  { id: "sleep", label: "خواب و عادت‌ها", icon: MoonStar, group: "main" },
  { id: "goals", label: "هدف‌های من", icon: Target, group: "main" },
  { id: "journal", label: "ژورنال روزانه", icon: NotebookPen, group: "main" },
  { id: "reports", label: "گزارش‌ها", icon: ChartNoAxesCombined, group: "tools" },
  { id: "settings", label: "تنظیمات", icon: Settings2, group: "tools" },
];

export const PAGE_DESCRIPTIONS: Record<PageId, string> = {
  dashboard: "یک نگاه به آنچه امروز برایت مهم است",
  planner: "روزهایت را آگاهانه کنار هم بچین",
  study: "هر جلسه مطالعه، یک قدم رو به جلو",
  fitness: "قدرتت را بساز و مسیرت را دنبال کن",
  nutrition: "با آگاهی بیشتر، بهتر تغذیه کن",
  sleep: "برای استراحت و تداوم عادت‌ها جا باز کن",
  goals: "از تصمیم‌های کوچک به دستاوردهای بزرگ برس",
  journal: "رد پای امروزت را برای فردا نگه دار",
  reports: "داستان پیشرفتت، بر پایه داده‌های خودت",
  settings: "فضای شخصی‌ات را به سلیقه خودت بساز",
};

export const CATEGORY_LABELS: Record<ActivityCategory, string> = {
  study: "مطالعه", fitness: "ورزش", nutrition: "تغذیه", work: "کار", personal: "شخصی", rest: "استراحت",
};

export const WIDGET_DEFINITIONS: { id: string; title: string; page: PageId; size: WidgetPlacement["size"] }[] = [
  { id: "quickStats", title: "خلاصه امروز", page: "dashboard", size: "full" },
  { id: "todayTasks", title: "برنامه امروز", page: "dashboard", size: "half" },
  { id: "weekActivity", title: "مرور این هفته", page: "dashboard", size: "half" },
  { id: "todayHabits", title: "عادت‌های امروز", page: "dashboard", size: "half" },
  { id: "focusGoals", title: "هدف‌های در جریان", page: "dashboard", size: "half" },
  { id: "todayNutrition", title: "تغذیه امروز", page: "dashboard", size: "half" },
  { id: "recentSleep", title: "آخرین خواب", page: "dashboard", size: "half" },
  { id: "calendar", title: "تقویم من", page: "planner", size: "full" },
  { id: "activityBank", title: "فعالیت‌ها", page: "planner", size: "full" },
  { id: "studySummary", title: "مرور مطالعه", page: "study", size: "full" },
  { id: "studyChart", title: "ساعت مطالعه", page: "study", size: "half" },
  { id: "subjects", title: "درس‌ها و مباحث", page: "study", size: "half" },
  { id: "studyLog", title: "جلسه‌های مطالعه", page: "study", size: "full" },
  { id: "reviews", title: "برنامه مرور", page: "study", size: "full" },
  { id: "workoutSummary", title: "فعالیت ورزشی", page: "fitness", size: "full" },
  { id: "workoutLog", title: "تمرین‌های ثبت‌شده", page: "fitness", size: "full" },
  { id: "bodyMetrics", title: "اندازه‌های بدن", page: "fitness", size: "half" },
  { id: "weightChart", title: "روند وزن", page: "fitness", size: "half" },
  { id: "nutritionProgress", title: "اهداف تغذیه", page: "nutrition", size: "full" },
  { id: "mealLog", title: "وعده‌های غذایی", page: "nutrition", size: "full" },
  { id: "water", title: "آب مصرفی", page: "nutrition", size: "half" },
  { id: "nutritionWeight", title: "تغییر وزن", page: "nutrition", size: "half" },
  { id: "sleepOverview", title: "کیفیت خواب", page: "sleep", size: "half" },
  { id: "habitChecklist", title: "عادت‌های روزانه", page: "sleep", size: "half" },
  { id: "sleepLog", title: "تاریخچه خواب", page: "sleep", size: "full" },
  { id: "habitHistory", title: "تداوم عادت‌ها", page: "sleep", size: "full" },
  { id: "goalsList", title: "مسیر هدف‌ها", page: "goals", size: "full" },
  { id: "journalToday", title: "نوشتن امروز", page: "journal", size: "half" },
  { id: "journalArchive", title: "نوشته‌های پیشین", page: "journal", size: "half" },
  { id: "reportSummary", title: "نگاه کلی", page: "reports", size: "full" },
  { id: "reportStudy", title: "روند مطالعه", page: "reports", size: "half" },
  { id: "reportFitness", title: "روند ورزش", page: "reports", size: "half" },
  { id: "reportSleep", title: "روند خواب", page: "reports", size: "half" },
  { id: "reportNutrition", title: "روند تغذیه", page: "reports", size: "half" },
  { id: "reportHabits", title: "پیگیری عادت‌ها", page: "reports", size: "full" },
  { id: "settingsGeneral", title: "ظاهر و ترجیحات", page: "settings", size: "half" },
  { id: "settingsBackup", title: "پشتیبان‌گیری و بازیابی", page: "settings", size: "half" },
  { id: "settingsLayout", title: "چیدمان ویجت‌ها", page: "settings", size: "full" },
];

export function defaultLayout(): WidgetPlacement[] {
  return WIDGET_DEFINITIONS.map((widget, index) => ({ id: widget.id, page: widget.page, size: widget.size, visible: true, order: index }));
}

export function normalizeLayout(layout: WidgetPlacement[]): WidgetPlacement[] {
  const known = new Set(WIDGET_DEFINITIONS.map((widget) => widget.id));
  const saved = layout.filter((item) => known.has(item.id));
  const existing = new Set(saved.map((item) => item.id));
  return [...saved, ...defaultLayout().filter((item) => !existing.has(item.id))];
}