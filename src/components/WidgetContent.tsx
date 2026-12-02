import { useEffect, useState } from "react";
import {
  Activity as ActivityIcon, ArrowLeft, ArrowUpLeft, BookOpen, CalendarDays, Check,
  CheckCircle2, ChevronLeft, ChevronRight, Circle, Clock3, Download, Droplets,
  Dumbbell, FileText, Heart, Info, MoonStar, Pencil, Plus, RotateCcw,
  Search, Settings2, SlidersHorizontal, Sparkles, Target, Trash2, TrendingUp, Upload,
  Utensils, type LucideIcon,
} from "lucide-react";
import { BarChart, LineChart, ProgressRing, type ChartPoint } from "./Charts";
import {
  addDays, fa, formatDuration, formatMonth, formatShortDate,
  formatWeekday, fromISO, isoDate, jalaliParts, lastDays, monthDays, shiftJalaliMonth,
  startOfWeek, WEEKDAYS,
} from "../lib/date";
import { dailyNutrition, dailyWater, goalProgress, mealNutrition, sleepMinutes, sum, wakeDate } from "../lib/stats";
import { CATEGORY_LABELS, NAV_ITEMS, WIDGET_DEFINITIONS } from "../config";
import type { Activity, AppData, DataStore, Goal, Habit, PageId, Preferences, WidgetPlacement } from "../types";
import type { FormKind } from "./Forms";

const MEAL_TYPES: Record<string, string> = { breakfast: "صبحانه", lunch: "ناهار", dinner: "شام", snack: "میان‌وعده" };
const WORKOUT_TYPES: Record<string, string> = { run: "دویدن", cycle: "دوچرخه‌سواری", strength: "قدرتی", other: "سایر" };
const MOODS: Record<string, string> = { great: "عالی", good: "خوب", okay: "معمولی", hard: "سخت" };

export interface WidgetContentProps {
  id: string;
  data: AppData;
  selectedDate: string;
  setSelectedDate: (date: string) => void;
  reportRange: 7 | 30;
  layout: WidgetPlacement[];
  onCreate: (kind: FormKind, initial?: Record<string, unknown>) => void;
  onSave: <T extends { id: string }>(store: DataStore, record: T) => Promise<boolean>;
  onRemove: (store: DataStore, id: string, ask?: boolean) => Promise<boolean>;
  onPrefsChange: (preferences: Preferences) => Promise<boolean>;
  onNavigate: (page: PageId) => void;
  onExport: () => void;
  onImport: () => void;
  onCustomize: () => void;
  onResetLayout: () => void;
  onInstall: () => void;
  canInstall: boolean;
}

function EmptyState({ icon: Icon = FileText, title, description, action, onAction, compact = false }: {
  icon?: LucideIcon; title: string; description?: string; action?: string; onAction?: () => void; compact?: boolean;
}) {
  return <div className={`empty-state ${compact ? "compact" : ""}`}><div className="empty-icon"><Icon size={25} strokeWidth={1.55} /></div><strong>{title}</strong>{description && <p>{description}</p>}{action && onAction && <button className="text-action" onClick={onAction}><Plus size={16} />{action}</button>}</div>;
}

function IconActions({ onEdit, onDelete }: { onEdit: () => void; onDelete: () => void }) {
  return <div className="item-actions"><button type="button" className="icon-button tiny" onClick={onEdit} title="ویرایش" aria-label="ویرایش"><Pencil size={15} /></button><button type="button" className="icon-button tiny delete-action" onClick={onDelete} title="حذف" aria-label="حذف"><Trash2 size={15} /></button></div>;
}

function Meter({ value, goal, color = "var(--primary)" }: { value: number; goal: number; color?: string }) {
  const width = goal > 0 ? Math.min(value / goal * 100, 100) : 0;
  return <div className="meter-track"><div className="meter-fill" style={{ width: `${width}%`, background: color }} /></div>;
}

function StatCell({ icon: Icon, label, value, detail, tone = "purple" }: { icon: LucideIcon; label: string; value: string; detail?: string; tone?: string }) {
  return <div className="stat-cell"><span className={`stat-icon tone-${tone}`}><Icon size={21} strokeWidth={1.9} /></span><div className="stat-copy"><span className="stat-label">{label}</span><strong>{value}</strong>{detail && <small>{detail}</small>}</div></div>;
}

function dayLabel(date: string) {
  return fa(jalaliParts(date).jd);
}

function chartPoints(dates: string[], getValue: (date: string) => number, grouped: boolean): ChartPoint[] {
  if (!grouped) return dates.map((date) => ({ label: WEEKDAYS[(fromISO(date).getDay() + 1) % 7].slice(0, 2), value: getValue(date) }));
  return Array.from({ length: Math.ceil(dates.length / 5) }, (_, index) => {
    const group = dates.slice(index * 5, index * 5 + 5);
    return { label: `${dayLabel(group[0])} ${new Intl.DateTimeFormat("fa-IR-u-ca-persian", { month: "short" }).format(fromISO(group[0]))}`, value: sum(group, getValue) };
  });
}

export default function WidgetContent(props: WidgetContentProps) {
  const { id, data, selectedDate, setSelectedDate, reportRange, layout, onCreate, onSave, onRemove, onPrefsChange, onNavigate, onExport, onImport, onCustomize, onResetLayout, onInstall, canInstall } = props;
  const [calendarView, setCalendarView] = useState<"day" | "week" | "month">("month");
  const [calendarCursor, setCalendarCursor] = useState(selectedDate);
  const [search, setSearch] = useState("");
  const [activityFilter, setActivityFilter] = useState("all");
  const [goalFilter, setGoalFilter] = useState<"all" | "short" | "long">("all");
  const today = isoDate();

  useEffect(() => {
    if (id === "calendar") setCalendarCursor(selectedDate);
  }, [id, selectedDate]);

  const activitiesToday = data.activities.filter((activity) => activity.date === selectedDate).sort((a, b) => a.startTime.localeCompare(b.startTime));
  const studyToday = data.studySessions.filter((session) => session.date === selectedDate);
  const workoutsToday = data.workouts.filter((workout) => workout.date === selectedDate);
  const mealsToday = data.meals.filter((meal) => meal.date === selectedDate);
  const nutrition = dailyNutrition(data, selectedDate);
  const waterToday = dailyWater(data, selectedDate);
  const doneToday = activitiesToday.filter((activity) => activity.status === "done").length;
  const habitsDone = data.habitLogs.filter((log) => log.date === selectedDate).length;
  const weekDates = Array.from({ length: 7 }, (_, index) => addDays(startOfWeek(selectedDate), index));
  const recentDays = lastDays(reportRange, today);
  const recentSleep = [...data.sleepLogs].sort((a, b) => b.wakeTime.localeCompare(a.wakeTime));
  const latestSleep = recentSleep[0];
  const latestMeasurement = [...data.measurements].filter((entry) => entry.weight > 0).sort((a, b) => b.date.localeCompare(a.date))[0];
  const activeGoals = data.goals.filter((goal) => goalProgress(goal) < 100);
  const studyMinutes = sum(studyToday, (session) => session.minutes);

  const edit = (kind: FormKind, item: object) => onCreate(kind, item as Record<string, unknown>);
  const toggleActivity = (activity: Activity) => void onSave("activities", { ...activity, status: activity.status === "done" ? "todo" : "done" });
  const toggleHabit = (habit: Habit, date = selectedDate) => {
    const logId = `${habit.id}_${date}`;
    if (data.habitLogs.some((log) => log.id === logId)) void onRemove("habitLogs", logId, false);
    else void onSave("habitLogs", { id: logId, habitId: habit.id, date });
  };
  const toggleStep = (goal: Goal, stepId: string) => void onSave("goals", { ...goal, steps: goal.steps.map((step) => step.id === stepId ? { ...step, done: !step.done } : step) });
  const addWater = (ml = 250) => void onSave("waterLogs", { id: typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}`, date: selectedDate, ml });

  const activityRow = (activity: Activity, showDate = false) => (
    <div className="activity-row" key={activity.id}>
      <button type="button" className={`activity-check ${activity.status === "done" ? "checked" : ""}`} onClick={() => toggleActivity(activity)} aria-label={activity.status === "done" ? "بازگشت به انجام‌نشده" : "علامت‌گذاری انجام‌شده"}>{activity.status === "done" ? <Check size={16} strokeWidth={3} /> : null}</button>
      <span className={`activity-category category-${activity.category}`} />
      <div className="activity-content"><strong className={activity.status === "done" ? "is-done" : ""}>{activity.title}</strong><span>{CATEGORY_LABELS[activity.category]}{showDate ? ` · ${formatShortDate(activity.date)}` : ""}{activity.startTime ? ` · ${fa(activity.startTime)}` : ""}{activity.plannedMinutes ? ` · ${formatDuration(activity.plannedMinutes)}` : ""}</span></div>
      {activity.priority === "high" && <span className="priority-label">مهم</span>}
      <IconActions onEdit={() => edit("activity", activity)} onDelete={() => void onRemove("activities", activity.id)} />
    </div>
  );

  switch (id) {
    case "quickStats":
      return <div className="stats-grid">
        <StatCell icon={CheckCircle2} label="فعالیت‌های انجام‌شده" value={`${fa(doneToday)} از ${fa(activitiesToday.length)}`} detail="در روز انتخاب‌شده" tone="purple" />
        <StatCell icon={BookOpen} label="زمان مطالعه" value={formatDuration(studyMinutes)} detail={`${fa(studyToday.length)} جلسه مطالعه`} tone="blue" />
        <StatCell icon={Dumbbell} label="فعالیت ورزشی" value={formatDuration(sum(workoutsToday, (workout) => workout.duration))} detail={`${fa(workoutsToday.length)} تمرین ثبت‌شده`} tone="orange" />
        <StatCell icon={MoonStar} label="آخرین خواب" value={latestSleep ? formatDuration(sleepMinutes(latestSleep)) : "ثبت نشده"} detail={latestSleep ? formatShortDate(wakeDate(latestSleep)) : "زمان استراحتت را ثبت کن"} tone="green" />
      </div>;

    case "todayTasks":
      return activitiesToday.length ? <><div className="widget-caption">{fa(activitiesToday.length - doneToday)} فعالیت باقی‌مانده · {fa(doneToday)} انجام‌شده از {fa(activitiesToday.length)}</div><Meter value={doneToday} goal={activitiesToday.length} /><div className="activity-list">{activitiesToday.slice(0, 6).map((activity) => activityRow(activity))}</div>{activitiesToday.length > 6 && <button className="widget-link" onClick={() => onNavigate("planner")}>نمایش همه فعالیت‌ها <ArrowLeft size={16} /></button>}</> : <EmptyState icon={CalendarDays} title="برنامه‌ای برای این روز نداری" description="از همین‌جا اولین قدم روزت را مشخص کن." action="افزودن فعالیت" onAction={() => onCreate("activity")} />;

    case "weekActivity": {
      const points = weekDates.map((date) => ({ label: WEEKDAYS[(fromISO(date).getDay() + 1) % 7].slice(0, 2), value: data.activities.filter((activity) => activity.date === date && activity.status === "done").length }));
      const total = sum(points, (point) => point.value);
      return <><div className="chart-intro"><div><strong>{fa(total)}</strong><span>فعالیت انجام‌شده در هفته</span></div><span className="subtle-tag">شنبه تا جمعه</span></div><BarChart points={points} hasData={data.activities.some((activity) => weekDates.includes(activity.date))} suffix="فعالیت" /></>;
    }

    case "todayHabits":
    case "habitChecklist":
      return data.habits.length ? <><div className="widget-caption">{fa(habitsDone)} از {fa(data.habits.length)} عادت امروز انجام شده</div><div className="habit-list">{data.habits.map((habit) => {
        const checked = data.habitLogs.some((log) => log.habitId === habit.id && log.date === selectedDate);
        return <div className="habit-row" key={habit.id}><button className={`habit-toggle ${checked ? "done" : ""}`} style={{ "--habit-color": habit.color } as React.CSSProperties} onClick={() => toggleHabit(habit)} aria-label={checked ? `لغو ${habit.title}` : `انجام ${habit.title}`}>{checked ? <Check size={17} strokeWidth={3} /> : <Circle size={18} />}</button><span className="habit-color" style={{ background: habit.color }} /><strong className={checked ? "is-done" : ""}>{habit.title}</strong>{id === "habitChecklist" && <IconActions onEdit={() => edit("habit", habit)} onDelete={() => void onRemove("habits", habit.id)} />}</div>;
      })}</div>{id === "todayHabits" ? <button className="widget-link" onClick={() => onNavigate("sleep")}>مدیریت عادت‌ها <ArrowLeft size={16} /></button> : <button className="text-action list-bottom-action" onClick={() => onCreate("habit")}><Plus size={16} />عادت جدید</button>}</> : <EmptyState icon={Sparkles} title="عادت کوچکی بساز" description="پیشرفت بزرگ از تکرار کارهای کوچک شروع می‌شود." action="افزودن عادت" onAction={() => onCreate("habit")} />;

    case "focusGoals":
      return activeGoals.length ? <div className="goal-compact-list">{activeGoals.slice(0, 3).map((goal) => <div className="compact-goal" key={goal.id}><div><span className="goal-mini-icon"><Target size={16} /></span><strong>{goal.title}</strong><span>{fa(goalProgress(goal))}٪</span></div><Meter value={goalProgress(goal)} goal={100} /></div>)}<button className="widget-link" onClick={() => onNavigate("goals")}>همه هدف‌ها <ArrowLeft size={16} /></button></div> : <EmptyState icon={Target} title="هنوز هدفی در جریان نیست" description="هدفی که برایت مهم است را اینجا ثبت کن." action="تعریف هدف" onAction={() => onCreate("goal")} />;

    case "todayNutrition":
      return <div className="nutrition-mini"><div className="nutrition-mini-top"><div><span>کالری دریافت‌شده</span><strong>{fa(Math.round(nutrition.calories))} <small>کالری</small></strong></div><ProgressRing value={data.preferences.calorieGoal ? nutrition.calories / data.preferences.calorieGoal * 100 : 0} size={80} color="var(--orange)"><Utensils size={23} color="var(--orange)" /></ProgressRing></div><Meter value={nutrition.calories} goal={data.preferences.calorieGoal} color="var(--orange)" /><div className="nutrition-mini-footer"><span>هدف روزانه: {data.preferences.calorieGoal ? `${fa(data.preferences.calorieGoal)} کالری` : "تعیین نشده"}</span><span>{fa(mealsToday.length)} ماده غذایی</span></div>{!data.preferences.calorieGoal && <button className="text-action" onClick={() => onCreate("preferences")}>تنظیم هدف روزانه <ArrowLeft size={16} /></button>}{!mealsToday.length && <button className="text-action" onClick={() => onCreate("meal")}><Plus size={16} />ثبت ماده غذایی</button>}</div>;

    case "recentSleep":
      return latestSleep ? <div className="sleep-mini"><div className="sleep-mini-time"><span className="large-icon tone-blue"><MoonStar size={28} /></span><div><span>آخرین خواب ثبت‌شده</span><strong>{formatDuration(sleepMinutes(latestSleep))}</strong><small>{formatShortDate(wakeDate(latestSleep))}</small></div></div><div className="sleep-mini-foot"><span>ساعت خواب {fa(latestSleep.bedTime.slice(11, 16))}</span><span>بیداری {fa(latestSleep.wakeTime.slice(11, 16))}</span></div><button className="widget-link" onClick={() => onNavigate("sleep")}>مشاهده جزئیات <ArrowLeft size={16} /></button></div> : <EmptyState icon={MoonStar} title="خواب هنوز ثبت نشده" description="خواب بهتر، پایه یک روز پربارتر است." action="ثبت خواب" onAction={() => onCreate("sleep")} />;

    case "calendar": {
      const shift = (direction: number) => {
        const next = calendarView === "month" ? shiftJalaliMonth(calendarCursor, direction) : addDays(calendarCursor, direction * (calendarView === "week" ? 7 : 1));
        setCalendarCursor(next);
        setSelectedDate(next);
      };
      const viewedDays = calendarView === "month" ? monthDays(calendarCursor) : calendarView === "week" ? Array.from({ length: 7 }, (_, index) => ({ iso: addDays(startOfWeek(calendarCursor), index), inMonth: true })) : [{ iso: calendarCursor, inMonth: true }];
      return <div className="calendar-widget"><div className="calendar-toolbar"><div className="calendar-navigation"><button className="icon-button small" onClick={() => shift(-1)} aria-label="بازه قبل"><ChevronRight size={20} /></button><strong>{calendarView === "day" ? formatShortDate(calendarCursor) : calendarView === "week" ? `${formatShortDate(viewedDays[0].iso)} تا ${formatShortDate(viewedDays[6].iso)}` : formatMonth(calendarCursor)}</strong><button className="icon-button small" onClick={() => shift(1)} aria-label="بازه بعد"><ChevronLeft size={20} /></button><button className="button button-small button-quiet calendar-today" onClick={() => { setCalendarCursor(today); setSelectedDate(today); }}>امروز</button></div><div className="segmented-control">{(["day", "week", "month"] as const).map((view) => <button key={view} className={calendarView === view ? "active" : ""} onClick={() => setCalendarView(view)}>{view === "day" ? "روز" : view === "week" ? "هفته" : "ماه"}</button>)}</div></div>
        {calendarView === "month" ? <div className="month-calendar"><div className="calendar-week-head">{WEEKDAYS.map((day, index) => <span key={index}>{day}</span>)}</div><div className="calendar-month-grid">{viewedDays.map((day) => {
          const count = data.activities.filter((activity) => activity.date === day.iso).length;
          return <button key={day.iso} className={`calendar-day ${!day.inMonth ? "outside" : ""} ${day.iso === selectedDate ? "selected" : ""} ${day.iso === today ? "today" : ""}`} onClick={() => { setSelectedDate(day.iso); setCalendarCursor(day.iso); }}><span>{dayLabel(day.iso)}</span>{count > 0 && <span className="calendar-dots">{Array.from({ length: Math.min(count, 3) }, (_, index) => <i key={index} />)}</span>}</button>;
        })}</div></div> : calendarView === "week" ? <div className="week-calendar">{viewedDays.map((day) => {
          const items = data.activities.filter((activity) => activity.date === day.iso);
          return <button key={day.iso} className={`week-day ${day.iso === selectedDate ? "selected" : ""}`} onClick={() => { setSelectedDate(day.iso); setCalendarCursor(day.iso); }}><span>{formatWeekday(day.iso)}</span><strong>{dayLabel(day.iso)}</strong><small>{fa(items.length)} فعالیت</small><div className="week-day-dots">{items.slice(0, 3).map((activity) => <i key={activity.id} className={`category-${activity.category}`} />)}</div></button>;
        })}</div> : <div className="day-timeline">{data.activities.filter((activity) => activity.date === calendarCursor).sort((a, b) => a.startTime.localeCompare(b.startTime)).length ? data.activities.filter((activity) => activity.date === calendarCursor).sort((a, b) => a.startTime.localeCompare(b.startTime)).map((activity) => <div className="timeline-item" key={activity.id}><span className="timeline-time">{fa(activity.startTime || "--:--")}</span><div className={`timeline-mark category-${activity.category}`} /><div><strong>{activity.title}</strong><small>{CATEGORY_LABELS[activity.category]} · {activity.endTime ? fa(activity.endTime) : formatDuration(activity.plannedMinutes)}</small></div><button className="icon-button tiny" onClick={() => edit("activity", activity)}><Pencil size={15} /></button></div>) : <EmptyState icon={CalendarDays} title="فعالیتی در این روز نیست" action="افزودن فعالیت" onAction={() => onCreate("activity")} compact />}</div>}
        {calendarView !== "day" && <div className="calendar-selected-activities"><div className="section-inline-head"><strong>فعالیت‌های {selectedDate === today ? "امروز" : formatShortDate(selectedDate)}</strong><button className="text-action" onClick={() => onCreate("activity")}><Plus size={15} />فعالیت جدید</button></div>{activitiesToday.length ? activitiesToday.slice(0, 4).map((activity) => activityRow(activity)) : <p className="muted-line">برای این روز هنوز فعالیتی ثبت نشده است.</p>}</div>}
      </div>;
    }

    case "activityBank": {
      const filtered = [...data.activities].filter((activity) => (activityFilter === "all" || activity.status === activityFilter) && (activity.title.includes(search) || CATEGORY_LABELS[activity.category].includes(search))).sort((a, b) => b.date.localeCompare(a.date) || a.startTime.localeCompare(b.startTime));
      return <><div className="list-toolbar"><div className="search-input"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="جست‌وجو در فعالیت‌ها..." /></div><div className="segmented-control small">{[["all", "همه"], ["todo", "در انتظار"], ["done", "انجام‌شده"]].map(([value, label]) => <button key={value} className={activityFilter === value ? "active" : ""} onClick={() => setActivityFilter(value)}>{label}</button>)}</div></div>{filtered.length ? <div className="activity-list roomy">{filtered.map((activity) => activityRow(activity, true))}</div> : <EmptyState icon={CalendarDays} title={data.activities.length ? "نتیجه‌ای پیدا نشد" : "هنوز فعالیتی ثبت نشده"} description={data.activities.length ? "عبارت جست‌وجو یا فیلتر را تغییر بده." : "برنامه‌ها و کارهایت از اینجا شروع می‌شوند."} action={!data.activities.length ? "ثبت اولین فعالیت" : undefined} onAction={() => onCreate("activity")} />}</>;
    }

    case "studySummary": {
      const tests = sum(data.studySessions, (session) => session.tests);
      const correct = sum(data.studySessions, (session) => session.correct);
      return <div className="stats-grid"><StatCell icon={Clock3} label="کل زمان مطالعه" value={formatDuration(sum(data.studySessions, (session) => session.minutes))} detail={`${fa(data.studySessions.length)} جلسه ثبت‌شده`} tone="purple" /><StatCell icon={BookOpen} label="درس‌های فعال" value={fa(data.subjects.length)} detail="قابل مدیریت و ویرایش" tone="blue" /><StatCell icon={CheckCircle2} label="تست‌های حل‌شده" value={fa(tests)} detail={tests ? `${fa(Math.round(correct / tests * 100))}٪ پاسخ درست` : "هنوز تستی ثبت نشده"} tone="green" /><StatCell icon={RotateCcw} label="مرورهای پیش رو" value={fa(data.studySessions.filter((session) => session.reviewDate && !session.reviewed).length)} detail="بر اساس تاریخ مرور" tone="orange" /></div>;
    }

    case "studyChart": {
      const dates = lastDays(7, selectedDate);
      return <><div className="chart-intro"><div><strong>{formatDuration(sum(data.studySessions.filter((session) => dates.includes(session.date)), (session) => session.minutes))}</strong><span>مطالعه در ۷ روز گذشته</span></div></div><BarChart points={dates.map((date) => ({ label: WEEKDAYS[(fromISO(date).getDay() + 1) % 7].slice(0, 2), value: Math.round(sum(data.studySessions.filter((session) => session.date === date), (session) => session.minutes) / 60 * 10) / 10 }))} hasData={data.studySessions.some((session) => dates.includes(session.date))} suffix="ساعت" /></>;
    }

    case "subjects":
      return data.subjects.length ? <div className="subject-list">{data.subjects.map((subject) => {
        const sessions = data.studySessions.filter((session) => session.subjectId === subject.id);
        const tests = sum(sessions, (session) => session.tests);
        const mastery = sessions.length ? Math.round(sum(sessions, (session) => session.mastery) / sessions.length) : 0;
        return <div className="subject-row" key={subject.id}><span className="subject-icon" style={{ background: `${subject.color}1e`, color: subject.color }}><BookOpen size={20} /></span><div><strong>{subject.name}</strong><small>{fa(subject.topics.length)} مبحث · {formatDuration(sum(sessions, (session) => session.minutes))}</small>{subject.topics.length > 0 && <span className="subject-topics">{subject.topics.slice(0, 3).join("، ")}{subject.topics.length > 3 ? "..." : ""}</span>}{sessions.length > 0 && <><div className="subject-report"><span>میانگین تسلط {fa(mastery)}٪</span><span>{fa(tests)} تست{tests ? ` · ${fa(Math.round(sum(sessions, (session) => session.correct) / tests * 100))}٪ درست` : ""}</span></div><Meter value={mastery} goal={100} color={subject.color} /></>}</div><IconActions onEdit={() => edit("subject", subject)} onDelete={() => void onRemove("subjects", subject.id)} /></div>;
      })}<button className="text-action list-bottom-action" onClick={() => onCreate("subject")}><Plus size={16} />افزودن درس</button></div> : <EmptyState icon={BookOpen} title="درسی تعریف نشده است" description="درس‌ها و مباحثت را بساز تا پیشرفت هر کدام را ببینی." action="افزودن درس" onAction={() => onCreate("subject")} />;

    case "studyLog":
      return data.studySessions.length ? <div className="entry-list">{[...data.studySessions].sort((a, b) => b.date.localeCompare(a.date)).map((session) => {
        const subject = data.subjects.find((item) => item.id === session.subjectId);
        return <div className="entry-row" key={session.id}><span className="entry-icon tone-blue"><BookOpen size={19} /></span><div className="entry-main"><strong>{subject?.name || "درس حذف‌شده"}{session.topic ? ` · ${session.topic}` : ""}</strong><span>{formatShortDate(session.date)} · {formatDuration(session.minutes)}{session.tests ? ` · ${fa(session.tests)} تست / ${fa(session.correct)} درست` : ""}{session.descriptive ? ` · ${fa(session.descriptive)} تشریحی` : ""}</span><div className="entry-meta"><span>تسلط {fa(session.mastery)}٪</span>{session.tests > 0 && <span>درصد پاسخ صحیح {fa(Math.round(session.correct / session.tests * 100))}٪</span>}{session.reviewDate && <span>مرور: {formatShortDate(session.reviewDate)}{session.reviewed ? " · انجام‌شده" : ""}</span>}</div></div><IconActions onEdit={() => edit("study", session)} onDelete={() => void onRemove("studySessions", session.id)} /></div>;
      })}</div> : <EmptyState icon={BookOpen} title="جلسه مطالعه‌ای ثبت نشده" description="پس از ساخت درس، زمان مطالعه و تست‌هایت را اینجا بنویس." action={data.subjects.length ? "ثبت مطالعه" : "ساخت درس"} onAction={() => onCreate(data.subjects.length ? "study" : "subject")} />;

    case "reviews": {
      const reviews = [...data.studySessions].filter((session) => session.reviewDate && !session.reviewed).sort((a, b) => a.reviewDate.localeCompare(b.reviewDate));
      return reviews.length ? <div className="entry-list">{reviews.map((session) => <div className="review-row" key={session.id}><span className={`review-date ${session.reviewDate < today ? "overdue" : ""}`}>{formatShortDate(session.reviewDate)}</span><div><strong>{data.subjects.find((subject) => subject.id === session.subjectId)?.name || "درس"}{session.topic ? ` · ${session.topic}` : ""}</strong><small>{session.reviewDate < today ? "موعد مرور گذشته است" : session.reviewDate === today ? "مرور امروز" : "مرور پیش رو"} · تسلط {fa(session.mastery)}٪</small></div><button className="button button-small button-soft" onClick={() => void onSave("studySessions", { ...session, reviewed: true })}><Check size={15} />مرور شد</button></div>)}</div> : <EmptyState icon={RotateCcw} title="مروری در صف نیست" description="هنگام ثبت مطالعه، زمان مرور بعدی را مشخص کن." compact />;
    }

    case "workoutSummary": {
      const weekWorkouts = data.workouts.filter((workout) => weekDates.includes(workout.date));
      return <div className="stats-grid"><StatCell icon={Dumbbell} label="تمرین‌های این هفته" value={fa(weekWorkouts.length)} detail="از شنبه تا جمعه" tone="orange" /><StatCell icon={Clock3} label="زمان تمرین" value={formatDuration(sum(weekWorkouts, (workout) => workout.duration))} detail="در همین هفته" tone="purple" /><StatCell icon={ActivityIcon} label="مسافت طی‌شده" value={`${fa(Number(sum(weekWorkouts, (workout) => workout.distance).toFixed(1)))} کیلومتر`} detail="دویدن و دوچرخه‌سواری" tone="blue" /><StatCell icon={TrendingUp} label="آخرین وزن" value={latestMeasurement ? `${fa(latestMeasurement.weight)} کیلوگرم` : "ثبت نشده"} detail={latestMeasurement ? formatShortDate(latestMeasurement.date) : "اندازه‌گیری تازه ثبت کن"} tone="green" /></div>;
    }

    case "workoutLog":
      return data.workouts.length ? <div className="entry-list">{[...data.workouts].sort((a, b) => b.date.localeCompare(a.date)).map((workout) => <div className="entry-row" key={workout.id}><span className="entry-icon tone-orange"><Dumbbell size={19} /></span><div className="entry-main"><strong>{workout.title}</strong><span>{formatShortDate(workout.date)} · {WORKOUT_TYPES[workout.type]} · {formatDuration(workout.duration)}</span><div className="entry-meta">{workout.distance > 0 && <span>{fa(workout.distance)} کیلومتر</span>}{workout.sets > 0 && <span>{fa(workout.sets)} ست × {fa(workout.reps)} تکرار{workout.weight ? ` · ${fa(workout.weight)} کیلوگرم` : ""}</span>}<span>شدت {workout.intensity === "hard" ? "سنگین" : workout.intensity === "light" ? "سبک" : "متوسط"}</span></div></div><IconActions onEdit={() => edit("workout", workout)} onDelete={() => void onRemove("workouts", workout.id)} /></div>)}</div> : <EmptyState icon={Dumbbell} title="تمرینی ثبت نشده است" description="حتی یک پیاده‌روی کوتاه هم بخشی از مسیر توست." action="ثبت تمرین" onAction={() => onCreate("workout")} />;

    case "bodyMetrics":
      return data.measurements.length ? <div className="measurement-list">{[...data.measurements].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6).map((entry) => <div className="measurement-row" key={entry.id}><div><strong>{formatShortDate(entry.date)}</strong><small>{[entry.weight && `وزن ${fa(entry.weight)} کیلو`, entry.waist && `کمر ${fa(entry.waist)}`, entry.chest && `سینه ${fa(entry.chest)}`, entry.arm && `بازو ${fa(entry.arm)}`].filter(Boolean).join(" · ")}</small></div><IconActions onEdit={() => edit("measurement", entry)} onDelete={() => void onRemove("measurements", entry.id)} /></div>)}<button className="text-action list-bottom-action" onClick={() => onCreate("measurement")}><Plus size={16} />اندازه‌گیری جدید</button></div> : <EmptyState icon={TrendingUp} title="اندازه‌ای ثبت نشده" description="با ثبت اندازه‌ها، تغییرات بدنت را دنبال کن." action="ثبت اندازه‌ها" onAction={() => onCreate("measurement")} />;

    case "weightChart":
    case "nutritionWeight": {
      const records = [...data.measurements].filter((entry) => entry.weight > 0).sort((a, b) => a.date.localeCompare(b.date)).slice(-8);
      return <><div className="chart-intro"><div><strong>{latestMeasurement ? `${fa(latestMeasurement.weight)} کیلوگرم` : "بدون داده"}</strong><span>آخرین وزن ثبت‌شده</span></div></div><LineChart points={records.map((entry) => ({ label: dayLabel(entry.date), value: entry.weight }))} hasData={records.length > 0} color="var(--green)" suffix="کیلوگرم" /></>;
    }

    case "nutritionProgress": {
      const nutrients = [
        { label: "کالری", value: nutrition.calories, goal: data.preferences.calorieGoal, unit: "کالری", color: "var(--primary)" },
        { label: "پروتئین", value: nutrition.protein, goal: data.preferences.proteinGoal, unit: "گرم", color: "var(--blue)" },
        { label: "کربوهیدرات", value: nutrition.carbs, goal: data.preferences.carbsGoal, unit: "گرم", color: "var(--orange)" },
        { label: "چربی", value: nutrition.fat, goal: data.preferences.fatGoal, unit: "گرم", color: "var(--green)" },
      ];
      return <div className="nutrition-progress-grid">{nutrients.map((item) => <div className="nutrient-item" key={item.label}><div className="nutrient-head"><span>{item.label}</span><strong>{fa(Math.round(item.value))} <small>{item.goal ? `/ ${fa(item.goal)} ${item.unit}` : "هدف تعیین نشده"}</small></strong></div><Meter value={item.value} goal={item.goal} color={item.color} /></div>)}</div>;
    }

    case "mealLog":
      return mealsToday.length ? <div className="entry-list">{mealsToday.map((meal) => {
        const totals = mealNutrition(meal);
        return <div className="entry-row" key={meal.id}><span className="entry-icon tone-orange"><Utensils size={19} /></span><div className="entry-main"><strong>{meal.name}</strong><span>{MEAL_TYPES[meal.type]} · {fa(meal.grams)} گرم · {fa(Math.round(totals.calories))} کالری</span><div className="entry-meta"><span>پروتئین {fa(Number(totals.protein.toFixed(1)))} گرم</span><span>کربوهیدرات {fa(Number(totals.carbs.toFixed(1)))} گرم</span><span>چربی {fa(Number(totals.fat.toFixed(1)))} گرم</span></div></div><IconActions onEdit={() => edit("meal", meal)} onDelete={() => void onRemove("meals", meal.id)} /></div>;
      })}</div> : <EmptyState icon={Utensils} title="برای این روز غذایی ثبت نشده" description="وزن و ارزش غذایی هر ماده را وارد کن تا مقدار مصرفی محاسبه شود." action="ثبت ماده غذایی" onAction={() => onCreate("meal")} />;

    case "water":
      return <div className="water-widget"><div className="water-amount"><span className="large-icon tone-blue"><Droplets size={27} /></span><div><strong>{fa(waterToday)} <small>میلی‌لیتر</small></strong><span>{data.preferences.waterGoal ? `از هدف ${fa(data.preferences.waterGoal)} میلی‌لیتر` : "هدف آب تعیین نشده است"}</span></div></div><Meter value={waterToday} goal={data.preferences.waterGoal} color="var(--blue)" />{data.preferences.waterGoal > 0 && <div className="water-glasses">{Array.from({ length: Math.min(Math.ceil(data.preferences.waterGoal / 250), 12) }, (_, index) => <span key={index} className={index < Math.floor(waterToday / 250) ? "filled" : ""}><Droplets size={17} fill={index < Math.floor(waterToday / 250) ? "currentColor" : "none"} /></span>)}</div>}<div className="water-actions"><button className="button button-soft button-small" onClick={() => addWater(250)}><Plus size={16} />۲۵۰ میلی‌لیتر</button><button className="text-action" onClick={() => onCreate("water")}>مقدار دلخواه</button></div>{!data.preferences.waterGoal && <button className="text-action list-bottom-action" onClick={() => onCreate("preferences")}>تنظیم هدف آب <ArrowLeft size={16} /></button>}{data.waterLogs.filter((log) => log.date === selectedDate).length > 0 && <div className="water-history">{data.waterLogs.filter((log) => log.date === selectedDate).map((log) => <span key={log.id}>{fa(log.ml)} میلی‌لیتر <button onClick={() => void onRemove("waterLogs", log.id, false)} aria-label="حذف این ثبت آب"><Trash2 size={12} /></button></span>)}</div>}</div>;

    case "sleepOverview": {
      const logs = data.sleepLogs.filter((log) => lastDays(7, selectedDate).includes(wakeDate(log)));
      const average = logs.length ? Math.round(sum(logs, sleepMinutes) / logs.length) : 0;
      return logs.length ? <div className="sleep-overview"><div className="sleep-big"><span className="large-icon tone-blue"><MoonStar size={30} /></span><div><span>میانگین خواب ۷ روز اخیر</span><strong>{formatDuration(average)}</strong><small>بر اساس {fa(logs.length)} شب ثبت‌شده</small></div></div><Meter value={average / 60} goal={data.preferences.sleepGoal} color="var(--blue)" /><div className="sleep-summary-line"><span>هدف خواب شبانه</span><strong>{data.preferences.sleepGoal ? `${fa(data.preferences.sleepGoal)} ساعت` : "تعیین نشده"}</strong></div>{!data.preferences.sleepGoal && <button className="text-action list-bottom-action" onClick={() => onCreate("preferences")}>تنظیم هدف خواب <ArrowLeft size={16} /></button>}</div> : <EmptyState icon={MoonStar} title="هنوز خوابی ثبت نشده" description="ساعت خواب و بیداری را ثبت کن تا الگوی استراحتت را ببینی." action="ثبت خواب" onAction={() => onCreate("sleep")} />;
    }

    case "sleepLog":
      return recentSleep.length ? <div className="entry-list">{recentSleep.map((log) => <div className="entry-row" key={log.id}><span className="entry-icon tone-blue"><MoonStar size={19} /></span><div className="entry-main"><strong>{formatShortDate(wakeDate(log))}</strong><span>{fa(log.bedTime.slice(11, 16))} تا {fa(log.wakeTime.slice(11, 16))} · {formatDuration(sleepMinutes(log))}</span><div className="entry-meta"><span>کیفیت خواب: {fa(log.quality)} از ۵</span>{log.notes && <span>{log.notes}</span>}</div></div><IconActions onEdit={() => edit("sleep", log)} onDelete={() => void onRemove("sleepLogs", log.id)} /></div>)}</div> : <EmptyState icon={MoonStar} title="تاریخچه خواب خالی است" action="ثبت خواب" onAction={() => onCreate("sleep")} />;

    case "habitHistory":
    case "reportHabits": {
      const dates = lastDays(id === "habitHistory" ? 7 : reportRange, selectedDate);
      return data.habits.length ? <div className="habit-history"><div className="habit-history-head"><span>عادت</span><div>{dates.map((date) => <span key={date} title={formatShortDate(date)}>{dates.length === 7 ? WEEKDAYS[(fromISO(date).getDay() + 1) % 7].slice(0, 1) : dayLabel(date)}</span>)}</div></div>{data.habits.map((habit) => <div className="habit-history-row" key={habit.id}><strong>{habit.title}</strong><div>{dates.map((date) => {
        const completed = data.habitLogs.some((log) => log.habitId === habit.id && log.date === date);
        return <button key={date} title={`${formatShortDate(date)}: ${completed ? "انجام‌شده" : "انجام‌نشده"}`} className={`habit-history-cell ${completed ? "completed" : ""}`} style={completed ? { background: habit.color } : undefined} onClick={() => toggleHabit(habit, date)} aria-label={`${habit.title} در ${formatShortDate(date)}`}>{completed ? <Check size={12} /> : null}</button>;
      })}</div></div>)}</div> : <EmptyState icon={Sparkles} title="عادت ثبت‌شده‌ای وجود ندارد" action="افزودن عادت" onAction={() => onCreate("habit")} />;
    }

    case "goalsList": {
      const goals = [...data.goals].filter((goal) => goalFilter === "all" || goal.type === goalFilter).sort((a, b) => goalProgress(a) - goalProgress(b));
      return <><div className="list-toolbar"><div className="segmented-control small">{[["all", "همه هدف‌ها"], ["short", "کوتاه‌مدت"], ["long", "بلندمدت"]].map(([value, label]) => <button key={value} className={goalFilter === value ? "active" : ""} onClick={() => setGoalFilter(value as typeof goalFilter)}>{label}</button>)}</div></div>{goals.length ? <div className="goals-grid">{goals.map((goal) => <div className="goal-detail" key={goal.id}><div className="goal-detail-head"><span className="goal-detail-icon"><Target size={20} /></span><span className="subtle-tag">{goal.type === "short" ? "کوتاه‌مدت" : "بلندمدت"}</span><IconActions onEdit={() => edit("goal", goal)} onDelete={() => void onRemove("goals", goal.id)} /></div><h3>{goal.title}</h3>{goal.description && <p>{goal.description}</p>}{goal.deadline && <span className="goal-deadline"><CalendarDays size={15} />مهلت: {formatShortDate(goal.deadline)}</span>}<div className="goal-progress-head"><span>پیشرفت هدف</span><strong>{fa(goalProgress(goal))}٪</strong></div><Meter value={goalProgress(goal)} goal={100} />{goal.steps.length > 0 && <div className="goal-steps">{goal.steps.map((step) => <button key={step.id} onClick={() => toggleStep(goal, step.id)} className={step.done ? "done" : ""}><span>{step.done ? <Check size={13} /> : null}</span>{step.title}</button>)}</div>}</div>)}</div> : <EmptyState icon={Target} title={data.goals.length ? "هدفی در این دسته نیست" : "هنوز هدفی ثبت نکرده‌ای"} description="اهدافت را به قدم‌های کوچک و قابل انجام تقسیم کن." action="تعریف هدف" onAction={() => onCreate("goal")} />}</>;
    }

    case "journalToday": {
      const entry = [...data.journalEntries].filter((item) => item.date === selectedDate).slice(-1)[0];
      return entry ? <div className="journal-feature"><div className="journal-feature-date"><span className="mood-badge">حال امروز: {MOODS[entry.mood]}</span><span>{formatShortDate(entry.date)}</span></div>{entry.notes && <div className="journal-quote">{entry.notes}</div>}{entry.learned && <div className="journal-detail-line"><strong>آنچه یاد گرفتم</strong><p>{entry.learned}</p></div>}{entry.tomorrow && <div className="journal-detail-line"><strong>برای فردا</strong><p>{entry.tomorrow}</p></div>}<button className="button button-soft button-small" onClick={() => edit("journal", entry)}><Pencil size={15} />ویرایش یادداشت</button></div> : <EmptyState icon={FileText} title="صفحه امروز هنوز سفید است" description="چند خط از اتفاق‌ها، آموخته‌ها و فکرهایت بنویس." action="نوشتن یادداشت" onAction={() => onCreate("journal")} />;
    }

    case "journalArchive":
      return data.journalEntries.length ? <div className="journal-archive">{[...data.journalEntries].sort((a, b) => b.date.localeCompare(a.date)).map((entry) => <div className="journal-archive-row" key={entry.id}><div><span>{formatWeekday(entry.date)}، {formatShortDate(entry.date)}</span><strong>{entry.notes || entry.learned || entry.tomorrow}</strong><small>حال‌وهوا: {MOODS[entry.mood]}</small></div><IconActions onEdit={() => edit("journal", entry)} onDelete={() => void onRemove("journalEntries", entry.id)} /></div>)}</div> : <EmptyState icon={FileText} title="آرشیو نوشته‌ها خالی است" description="هر یادداشت، بخشی از داستان زندگی توست." action="نوشتن یادداشت" onAction={() => onCreate("journal")} />;

    case "reportSummary": {
      const activities = data.activities.filter((item) => recentDays.includes(item.date) && item.status === "done");
      const studies = data.studySessions.filter((item) => recentDays.includes(item.date));
      const workouts = data.workouts.filter((item) => recentDays.includes(item.date));
      const nights = data.sleepLogs.filter((item) => recentDays.includes(wakeDate(item)));
      return <div className="stats-grid"><StatCell icon={CheckCircle2} label="فعالیت انجام‌شده" value={fa(activities.length)} detail={`در ${fa(reportRange)} روز گذشته`} tone="purple" /><StatCell icon={BookOpen} label="مطالعه" value={formatDuration(sum(studies, (item) => item.minutes))} detail={`${fa(studies.length)} جلسه`} tone="blue" /><StatCell icon={Dumbbell} label="ورزش" value={formatDuration(sum(workouts, (item) => item.duration))} detail={`${fa(workouts.length)} تمرین`} tone="orange" /><StatCell icon={MoonStar} label="میانگین خواب" value={nights.length ? formatDuration(Math.round(sum(nights, sleepMinutes) / nights.length)) : "ثبت نشده"} detail={`${fa(nights.length)} شب ثبت‌شده`} tone="green" /></div>;
    }

    case "reportStudy": {
      const points = chartPoints(recentDays, (date) => Math.round(sum(data.studySessions.filter((item) => item.date === date), (item) => item.minutes) / 60 * 10) / 10, reportRange === 30);
      return <><p className="chart-description">ساعت‌های مطالعه ثبت‌شده، بدون داده فرضی</p><BarChart points={points} hasData={data.studySessions.some((item) => recentDays.includes(item.date))} suffix="ساعت" /></>;
    }
    case "reportFitness": {
      const points = chartPoints(recentDays, (date) => sum(data.workouts.filter((item) => item.date === date), (item) => item.duration), reportRange === 30);
      return <><p className="chart-description">مدت تمرین‌ها به دقیقه</p><BarChart points={points} hasData={data.workouts.some((item) => recentDays.includes(item.date))} color="var(--orange)" suffix="دقیقه" /></>;
    }
    case "reportSleep": {
      const logs = [...data.sleepLogs].filter((item) => recentDays.includes(wakeDate(item))).sort((a, b) => a.wakeTime.localeCompare(b.wakeTime));
      return <><p className="chart-description">مدت خواب شبانه به ساعت</p><LineChart points={logs.map((log) => ({ label: dayLabel(wakeDate(log)), value: Math.round(sleepMinutes(log) / 60 * 10) / 10 }))} hasData={logs.length > 0} color="var(--blue)" suffix="ساعت" /></>;
    }
    case "reportNutrition": {
      const points = chartPoints(recentDays, (date) => Math.round(dailyNutrition(data, date).calories), reportRange === 30);
      return <><p className="chart-description">کالری محاسبه‌شده از غذاهای ثبت‌شده</p><BarChart points={points} hasData={data.meals.some((item) => recentDays.includes(item.date))} color="var(--green)" suffix="کالری" /></>;
    }

    case "settingsGeneral":
      return <div className="settings-list"><div className="setting-row"><span className="setting-icon"><MoonStar size={19} /></span><div><strong>حالت تاریک</strong><small>نمای راحت‌تر در نور کم</small></div><button className={`switch ${data.preferences.theme === "dark" ? "on" : ""}`} role="switch" aria-checked={data.preferences.theme === "dark"} onClick={() => void onPrefsChange({ ...data.preferences, theme: data.preferences.theme === "dark" ? "light" : "dark" })}><span /></button></div><div className="setting-row"><span className="setting-icon"><SlidersHorizontal size={19} /></span><div><strong>هدف‌های روزانه</strong><small>تغذیه، آب و زمان خواب</small></div><button className="icon-button" onClick={() => onCreate("preferences")} aria-label="ویرایش هدف‌های روزانه"><ArrowLeft size={18} /></button></div><div className="setting-row"><span className="setting-icon"><Settings2 size={19} /></span><div><strong>منوی جمع‌شونده</strong><small>فضای بیشتر برای محتوای صفحه</small></div><button className={`switch ${data.preferences.sidebarCollapsed ? "on" : ""}`} role="switch" aria-checked={data.preferences.sidebarCollapsed} onClick={() => void onPrefsChange({ ...data.preferences, sidebarCollapsed: !data.preferences.sidebarCollapsed })}><span /></button></div><div className="setting-note"><Heart size={17} /> اطلاعات فقط روی همین دستگاه و در IndexedDB نگهداری می‌شود.</div></div>;

    case "settingsBackup":
      return <div className="backup-widget"><p>اطلاعاتت فقط روی همین دستگاه ذخیره می‌شود. برای انتقال به دستگاه دیگر یا محافظت در برابر پاک شدن حافظه مرورگر، مرتب نسخه پشتیبان بگیر.</p><div className="backup-actions"><button className="button button-primary" onClick={onExport}><Download size={17} />دریافت فایل JSON</button><button className="button button-outline" onClick={onImport}><Upload size={17} />بازیابی از فایل</button></div><div className="backup-foot"><Info size={16} /> پیش از بازیابی، از داده‌های فعلی‌ات خروجی بگیر. بازیابی، اطلاعات موجود را جایگزین می‌کند.</div>{canInstall && <button className="text-action" onClick={onInstall}>نصب برنامه روی دستگاه <ArrowUpLeft size={16} /></button>}</div>;

    case "settingsLayout": {
      const visible = layout.filter((widget) => widget.visible).length;
      return <div className="layout-settings"><div className="layout-settings-intro"><div><strong>{fa(visible)} ویجت فعال</strong><p>در حالت ویرایش، ویجت‌ها را بکش و جابه‌جا کن؛ اندازه‌شان را تغییر بده یا به صفحه دیگری بفرست. چیدمان روی دستگاه ذخیره می‌شود.</p></div><div className="layout-buttons"><button className="button button-primary" onClick={onCustomize}><SlidersHorizontal size={16} />ویرایش چیدمان</button><button className="button button-outline" onClick={onResetLayout}><RotateCcw size={16} />چیدمان پیش‌فرض</button></div></div><div className="layout-page-list">{NAV_ITEMS.filter((item) => item.id !== "settings").map((page) => <div key={page.id}><span>{page.label}</span><strong>{fa(layout.filter((widget) => widget.visible && widget.page === page.id).length)} ویجت</strong></div>)}</div><small className="layout-settings-note">ویجت‌های پنهان‌شده از بخش «افزودن ویجت» دوباره در دسترس‌اند. {fa(WIDGET_DEFINITIONS.length)} ویجت برای شخصی‌سازی وجود دارد.</small></div>;
    }

    default:
      return <EmptyState icon={Info} title="این بخش در دسترس نیست" />;
  }
}