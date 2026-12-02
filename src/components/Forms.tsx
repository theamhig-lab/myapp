import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { X, Check, Info } from "lucide-react";
import JalaliDatePicker from "./JalaliDatePicker";
import { addDays, durationBetween, fa, formatDuration, isoDate, toEnglish } from "../lib/date";
import { CATEGORY_LABELS } from "../config";
import type { AppData, DataStore, GoalStep, Preferences } from "../types";

export type FormKind = "activity" | "subject" | "study" | "workout" | "measurement" | "meal" | "water" | "sleep" | "habit" | "goal" | "journal" | "preferences";

const FORM_TITLES: Record<FormKind, string> = {
  activity: "فعالیت", subject: "درس", study: "جلسه مطالعه", workout: "تمرین", measurement: "اندازه‌های بدن",
  meal: "ماده غذایی", water: "آب مصرفی", sleep: "خواب", habit: "عادت", goal: "هدف", journal: "یادداشت روزانه", preferences: "هدف‌های تغذیه و خواب",
};

const STORE_FOR_KIND: Partial<Record<FormKind, DataStore>> = {
  activity: "activities", subject: "subjects", study: "studySessions", workout: "workouts", measurement: "measurements",
  meal: "meals", water: "waterLogs", sleep: "sleepLogs", habit: "habits", goal: "goals", journal: "journalEntries",
};

const makeId = () => typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

interface FormDialogProps {
  kind: FormKind;
  initial?: Record<string, unknown>;
  selectedDate: string;
  data: AppData;
  onClose: () => void;
  onSave: (store: DataStore, record: { id: string; [key: string]: unknown }) => Promise<boolean>;
  onSavePreferences: (preferences: Preferences) => Promise<boolean>;
}

export default function FormDialog({ kind, initial, selectedDate, data, onClose, onSave, onSavePreferences }: FormDialogProps) {
  const existing = initial || {};
  const [form, setForm] = useState<Record<string, unknown>>({
    date: selectedDate || isoDate(),
    category: "personal", startTime: "09:00", endTime: "10:00", plannedMinutes: 60, actualMinutes: 0,
    priority: "medium", status: "todo", notes: "", topicsText: "", color: "#7469dd",
    subjectId: data.subjects[0]?.id || "", minutes: 60, tests: 0, correct: 0, descriptive: 0, mastery: 0, reviewDate: "", reviewed: false,
    type: kind === "workout" ? "strength" : kind === "meal" ? "breakfast" : "short", duration: 45, intensity: "medium",
    distance: 0, sets: 0, reps: 0, weight: 0, waist: 0, chest: 0, arm: 0,
    grams: 100, caloriesPer100: 0, proteinPer100: 0, carbsPer100: 0, fatPer100: 0, ml: 250,
    bedDate: addDays(selectedDate || isoDate(), -1), bedClock: "23:00", wakeDate: selectedDate || isoDate(), wakeClock: "07:00", quality: 3,
    deadline: "", progress: 0, stepsText: "", mood: "good", learned: "", tomorrow: "", description: "",
    ...existing,
    ...(kind === "subject" && existing.topics ? { topicsText: (existing.topics as string[]).join("\n") } : {}),
    ...(kind === "goal" && existing.steps ? { stepsText: (existing.steps as GoalStep[]).map((step) => step.title).join("\n") } : {}),
    ...(kind === "sleep" && existing.bedTime ? {
      bedDate: String(existing.bedTime).slice(0, 10), bedClock: String(existing.bedTime).slice(11, 16),
      wakeDate: String(existing.wakeTime).slice(0, 10), wakeClock: String(existing.wakeTime).slice(11, 16),
    } : {}),
    ...(kind === "preferences" ? data.preferences : {}),
  });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const set = (key: string, value: unknown) => setForm((current) => ({ ...current, [key]: value }));
  const text = (key: string) => String(form[key] ?? "");
  const number = (key: string) => Number(form[key] || 0);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  const input = (label: string, key: string, options: { type?: string; placeholder?: string; min?: number; max?: number; step?: number; required?: boolean } = {}) => (
    <label className="field" key={key}>
      <span>{label}{options.required && <b className="required-mark"> *</b>}</span>
      <input type={options.type === "number" ? "text" : options.type || "text"} inputMode={options.type === "number" ? "decimal" : undefined} value={options.type === "number" ? fa(text(key)) : text(key)} onChange={(event) => set(key, options.type === "number" ? toEnglish(event.target.value).replace(/[^0-9.\-]/g, "") : event.target.value)} placeholder={options.placeholder} min={options.min} max={options.max} step={options.step} required={options.required} dir={options.type === "time" || options.type === "number" ? "ltr" : undefined} />
    </label>
  );

  const select = (label: string, key: string, options: [string, string][]) => (
    <label className="field" key={key}><span>{label}</span>
      <select value={text(key)} onChange={(event) => set(key, event.target.value)}>
        {options.map(([value, title]) => <option key={value} value={value}>{title}</option>)}
      </select>
    </label>
  );

  const dateField = (label: string, key = "date", optional = false) => (
    <div className="field" key={key}><span>{label}</span><JalaliDatePicker value={text(key)} onChange={(value) => set(key, value)} optional={optional} /></div>
  );

  const textarea = (label: string, key: string, placeholder = "", rows = 3) => (
    <label className="field" key={key}><span>{label}</span><textarea value={text(key)} onChange={(event) => set(key, event.target.value)} placeholder={placeholder} rows={rows} /></label>
  );

  const row = (...children: ReactNode[]) => <div className="form-row">{children}</div>;
  const mealFactor = number("grams") / 100;
  const computedMeal = {
    calories: Math.round(mealFactor * number("caloriesPer100")),
    protein: Math.round(mealFactor * number("proteinPer100") * 10) / 10,
    carbs: Math.round(mealFactor * number("carbsPer100") * 10) / 10,
    fat: Math.round(mealFactor * number("fatPer100") * 10) / 10,
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    const title = text("title").trim();
    const name = text("name").trim();
    if (["activity", "workout", "habit", "goal"].includes(kind) && !title) return setError("عنوان را وارد کنید.");
    if (["subject", "meal"].includes(kind) && !name) return setError("نام را وارد کنید.");
    if (kind === "study" && !text("subjectId")) return setError("ابتدا یک درس بسازید.");
    if (kind === "study" && number("correct") > number("tests")) return setError("تعداد پاسخ‌های درست نمی‌تواند بیشتر از تعداد تست‌ها باشد.");
    if (kind === "journal" && !text("notes").trim() && !text("learned").trim() && !text("tomorrow").trim()) return setError("دست‌کم یکی از بخش‌های یادداشت را بنویسید.");
    if (kind === "sleep") {
      const minutes = durationBetween(`${text("bedDate")}T${text("bedClock")}`, `${text("wakeDate")}T${text("wakeClock")}`);
      if (!minutes || minutes > 1440) return setError("زمان بیداری باید بعد از خواب و فاصله آن کمتر از ۲۴ ساعت باشد.");
    }
    if (kind === "meal" && number("grams") <= 0) return setError("وزن ماده غذایی باید بیشتر از صفر باشد.");
    if (kind === "measurement" && number("weight") <= 0 && number("waist") <= 0 && number("chest") <= 0 && number("arm") <= 0) return setError("حداقل یک اندازه را وارد کنید.");
    setSaving(true);
    try {
      if (kind === "preferences") {
        const preferences: Preferences = {
          ...data.preferences,
          calorieGoal: Math.max(0, number("calorieGoal")), proteinGoal: Math.max(0, number("proteinGoal")),
          carbsGoal: Math.max(0, number("carbsGoal")), fatGoal: Math.max(0, number("fatGoal")),
          waterGoal: Math.max(0, number("waterGoal")), sleepGoal: Math.max(0, number("sleepGoal")),
        };
        if (await onSavePreferences(preferences)) onClose();
        return;
      }
      const id = String(existing.id || makeId());
      let record: { id: string; [key: string]: unknown };
      switch (kind) {
        case "activity":
          record = { id, title, category: text("category"), date: text("date"), startTime: text("startTime"), endTime: text("endTime"), plannedMinutes: Math.max(0, number("plannedMinutes")), actualMinutes: Math.max(0, number("actualMinutes")), priority: text("priority"), status: text("status"), notes: text("notes").trim() };
          break;
        case "subject":
          record = { id, name, topics: text("topicsText").split("\n").map((topic) => topic.trim()).filter(Boolean), color: text("color") };
          break;
        case "study":
          record = { id, subjectId: text("subjectId"), topic: text("topic").trim(), date: text("date"), minutes: Math.max(0, number("minutes")), tests: Math.max(0, number("tests")), correct: Math.max(0, number("correct")), descriptive: Math.max(0, number("descriptive")), mastery: Math.min(100, Math.max(0, number("mastery"))), reviewDate: text("reviewDate"), reviewed: Boolean(form.reviewed), notes: text("notes").trim() };
          break;
        case "workout":
          record = { id, title, date: text("date"), type: text("type"), duration: Math.max(0, number("duration")), intensity: text("intensity"), distance: Math.max(0, number("distance")), sets: Math.max(0, number("sets")), reps: Math.max(0, number("reps")), weight: Math.max(0, number("weight")), notes: text("notes").trim() };
          break;
        case "measurement":
          record = { id, date: text("date"), weight: Math.max(0, number("weight")), waist: Math.max(0, number("waist")), chest: Math.max(0, number("chest")), arm: Math.max(0, number("arm")), notes: text("notes").trim() };
          break;
        case "meal":
          record = { id, date: text("date"), type: text("type"), name, grams: Math.max(0, number("grams")), caloriesPer100: Math.max(0, number("caloriesPer100")), proteinPer100: Math.max(0, number("proteinPer100")), carbsPer100: Math.max(0, number("carbsPer100")), fatPer100: Math.max(0, number("fatPer100")) };
          break;
        case "water":
          if (number("ml") <= 0) { setError("مقدار آب را وارد کنید."); return; }
          record = { id, date: text("date"), ml: number("ml") };
          break;
        case "sleep":
          record = { id, bedTime: `${text("bedDate")}T${text("bedClock")}`, wakeTime: `${text("wakeDate")}T${text("wakeClock")}`, quality: number("quality"), notes: text("notes").trim() };
          break;
        case "habit":
          record = { id, title, color: text("color") };
          break;
        case "goal": {
          const oldSteps = Array.isArray(existing.steps) ? existing.steps as GoalStep[] : [];
          const steps = text("stepsText").split("\n").map((step) => step.trim()).filter(Boolean).map((step) => oldSteps.find((old) => old.title === step) || { id: makeId(), title: step, done: false });
          record = { id, title, description: text("description").trim(), type: text("type"), deadline: text("deadline"), progress: Math.min(100, Math.max(0, number("progress"))), steps };
          break;
        }
        case "journal":
          record = { id, date: text("date"), mood: text("mood"), notes: text("notes").trim(), learned: text("learned").trim(), tomorrow: text("tomorrow").trim() };
          break;
      }
      if (await onSave(STORE_FOR_KIND[kind]!, record!)) onClose();
    } catch {
      setError("ذخیره انجام نشد. لطفاً دوباره تلاش کنید.");
    } finally {
      setSaving(false);
    }
  };

  let content: ReactNode;
  switch (kind) {
    case "activity":
      content = <>{input("عنوان فعالیت", "title", { placeholder: "چه کاری در پیش داری؟", required: true })}{row(dateField("تاریخ"), select("دسته‌بندی", "category", Object.entries(CATEGORY_LABELS)))}{row(input("ساعت شروع", "startTime", { type: "time" }), input("ساعت پایان", "endTime", { type: "time" }))}{row(input("مدت برنامه‌ریزی‌شده (دقیقه)", "plannedMinutes", { type: "number", min: 0 }), input("مدت واقعی (دقیقه)", "actualMinutes", { type: "number", min: 0 }))}{row(select("اولویت", "priority", [["low", "کم"], ["medium", "متوسط"], ["high", "زیاد"]]), select("وضعیت", "status", [["todo", "انجام‌نشده"], ["doing", "در حال انجام"], ["done", "انجام‌شده"]]))}{textarea("توضیحات", "notes", "جزئیات یا یادآوری‌های این فعالیت...")}</>;
      break;
    case "subject":
      content = <>{input("نام درس", "name", { placeholder: "نام درس را بنویسید", required: true })}{textarea("مباحث درس", "topicsText", "هر مبحث را در یک خط بنویسید", 4)}<label className="field"><span>رنگ درس</span><input className="color-field" type="color" value={text("color")} onChange={(event) => set("color", event.target.value)} /></label></>;
      break;
    case "study":
      content = <>{data.subjects.length ? select("درس", "subjectId", data.subjects.map((subject) => [subject.id, subject.name])) : <div className="form-hint"><Info size={17} /> پیش از ثبت مطالعه، از بخش درس‌ها یک درس بسازید.</div>}{row(input("مبحث", "topic", { placeholder: "نام مبحث یا فصل" }), dateField("تاریخ مطالعه"))}{row(input("مدت مطالعه (دقیقه)", "minutes", { type: "number", min: 0 }), input("تعداد سوال تشریحی", "descriptive", { type: "number", min: 0 }))}{row(input("تعداد تست", "tests", { type: "number", min: 0 }), input("پاسخ درست", "correct", { type: "number", min: 0 }))}<label className="field"><span>میزان تسلط <strong className="range-value">{fa(number("mastery"))}٪</strong></span><input type="range" min="0" max="100" step="5" value={number("mastery")} onChange={(event) => set("mastery", event.target.value)} /></label>{dateField("تاریخ مرور بعدی", "reviewDate", true)}{text("reviewDate") && <label className="checkbox-field"><input type="checkbox" checked={Boolean(form.reviewed)} onChange={(event) => set("reviewed", event.target.checked)} />این مرور انجام شده است <small>برای برنامه‌ریزی مرور دوباره، علامت را بردار و تاریخ جدید انتخاب کن.</small></label>}{textarea("یادداشت", "notes", "نکته‌های مهم این جلسه...")}</>;
      break;
    case "workout":
      content = <>{input("عنوان تمرین", "title", { placeholder: "مثلاً تمرین بالاتنه", required: true })}{row(dateField("تاریخ"), select("نوع تمرین", "type", [["strength", "قدرتی"], ["run", "دویدن"], ["cycle", "دوچرخه‌سواری"], ["other", "سایر"]]))}{row(input("مدت (دقیقه)", "duration", { type: "number", min: 0 }), select("شدت", "intensity", [["light", "سبک"], ["medium", "متوسط"], ["hard", "سنگین"]]))}{text("type") === "run" || text("type") === "cycle" ? input("مسافت (کیلومتر)", "distance", { type: "number", min: 0, step: 0.1 }) : text("type") === "strength" ? <>{row(input("تعداد ست", "sets", { type: "number", min: 0 }), input("تکرار در هر ست", "reps", { type: "number", min: 0 }))}{input("وزنه (کیلوگرم)", "weight", { type: "number", min: 0, step: 0.5 })}</> : null}{textarea("یادداشت تمرین", "notes", "حس و عملکرد امروز...")}</>;
      break;
    case "measurement":
      content = <>{dateField("تاریخ اندازه‌گیری")}{row(input("وزن (کیلوگرم)", "weight", { type: "number", min: 0, step: 0.1 }), input("دور کمر (سانتی‌متر)", "waist", { type: "number", min: 0, step: 0.1 }))}{row(input("دور سینه (سانتی‌متر)", "chest", { type: "number", min: 0, step: 0.1 }), input("دور بازو (سانتی‌متر)", "arm", { type: "number", min: 0, step: 0.1 }))}{textarea("یادداشت", "notes")}</>;
      break;
    case "meal":
      content = <>{input("نام ماده غذایی", "name", { placeholder: "مثلاً برنج پخته", required: true })}{row(dateField("تاریخ"), select("وعده", "type", [["breakfast", "صبحانه"], ["lunch", "ناهار"], ["dinner", "شام"], ["snack", "میان‌وعده"]]))}{input("مقدار مصرف‌شده (گرم)", "grams", { type: "number", min: 1, step: 1 })}<div className="form-divider"><span>ارزش غذایی در هر ۱۰۰ گرم</span></div>{row(input("کالری", "caloriesPer100", { type: "number", min: 0, step: 0.1 }), input("پروتئین (گرم)", "proteinPer100", { type: "number", min: 0, step: 0.1 }))}{row(input("کربوهیدرات (گرم)", "carbsPer100", { type: "number", min: 0, step: 0.1 }), input("چربی (گرم)", "fatPer100", { type: "number", min: 0, step: 0.1 }))}<div className="nutrition-calculation">برای {fa(number("grams"))} گرم: <strong>{fa(computedMeal.calories)} کالری</strong><span>پروتئین {fa(computedMeal.protein)} · کربوهیدرات {fa(computedMeal.carbs)} · چربی {fa(computedMeal.fat)} گرم</span></div></>;
      break;
    case "water":
      content = <>{dateField("تاریخ")}{input("مقدار آب (میلی‌لیتر)", "ml", { type: "number", min: 1, step: 10 })}</>;
      break;
    case "sleep": {
      const sleepMinutes = durationBetween(`${text("bedDate")}T${text("bedClock")}`, `${text("wakeDate")}T${text("wakeClock")}`);
      content = <><div className="form-section-label">زمان خوابیدن</div>{row(dateField("تاریخ", "bedDate"), input("ساعت", "bedClock", { type: "time" }))}<div className="form-section-label">زمان بیدار شدن</div>{row(dateField("تاریخ", "wakeDate"), input("ساعت", "wakeClock", { type: "time" }))}<div className="sleep-duration-preview">مدت خواب: <strong>{sleepMinutes ? formatDuration(sleepMinutes) : "زمان‌ها را بررسی کنید"}</strong></div>{select("کیفیت خواب", "quality", [["1", "خیلی بد"], ["2", "بد"], ["3", "معمولی"], ["4", "خوب"], ["5", "عالی"]])}{textarea("یادداشت", "notes", "امروز چطور از خواب بیدار شدی؟")}</>;
      break;
    }
    case "habit":
      content = <>{input("نام عادت", "title", { placeholder: "مثلاً ۲۰ دقیقه کتاب‌خوانی", required: true })}<label className="field"><span>رنگ عادت</span><input className="color-field" type="color" value={text("color")} onChange={(event) => set("color", event.target.value)} /></label></>;
      break;
    case "goal":
      content = <>{input("عنوان هدف", "title", { placeholder: "چه چیزی می‌خواهی بسازی؟", required: true })}{row(select("بازه هدف", "type", [["short", "کوتاه‌مدت"], ["long", "بلندمدت"]]), dateField("مهلت", "deadline", true))}{textarea("توضیح هدف", "description", "چرا این هدف برایت مهم است؟")}{textarea("قدم‌های رسیدن به هدف", "stepsText", "هر قدم را در یک خط بنویسید", 4)}<label className="field"><span>پیشرفت دستی <strong className="range-value">{fa(number("progress"))}٪</strong></span><input type="range" min="0" max="100" step="5" value={number("progress")} onChange={(event) => set("progress", event.target.value)} /><small>اگر قدم تعریف کنید، پیشرفت از تعداد قدم‌های انجام‌شده حساب می‌شود.</small></label></>;
      break;
    case "journal":
      content = <>{dateField("تاریخ یادداشت")}{select("حال و هوای امروز", "mood", [["great", "عالی"], ["good", "خوب"], ["okay", "معمولی"], ["hard", "سخت"]])}{textarea("امروز چه گذشت؟", "notes", "افکار، اتفاق‌ها و لحظه‌های مهم امروز...", 5)}{textarea("امروز چه یاد گرفتم؟", "learned", "یک آموخته کوچک هم ارزش ثبت کردن دارد...", 3)}{textarea("برنامه فردا", "tomorrow", "فردا روی چه چیزی تمرکز می‌کنم؟", 3)}</>;
      break;
    case "preferences":
      content = <><p className="form-intro">مقدارهای هدف برای برنامه تغذیه و خواب خودت را تنظیم کن.</p>{row(input("کالری روزانه", "calorieGoal", { type: "number", min: 0 }), input("پروتئین (گرم)", "proteinGoal", { type: "number", min: 0 }))}{row(input("کربوهیدرات (گرم)", "carbsGoal", { type: "number", min: 0 }), input("چربی (گرم)", "fatGoal", { type: "number", min: 0 }))}{row(input("آب (میلی‌لیتر)", "waterGoal", { type: "number", min: 0 }), input("خواب (ساعت)", "sleepGoal", { type: "number", min: 0, step: 0.5 }))}</>;
      break;
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="modal-panel" role="dialog" aria-modal="true" aria-label={`${initial ? "ویرایش" : "ثبت"} ${FORM_TITLES[kind]}`}>
        <div className="modal-header"><div><span className="modal-eyebrow">دفتر زندگی من</span><h2>{kind === "preferences" ? "تنظیم هدف‌های روزانه" : `${initial ? "ویرایش" : "ثبت"} ${FORM_TITLES[kind]}`}</h2></div><button className="icon-button" type="button" onClick={onClose} aria-label="بستن"><X size={20} /></button></div>
        <form onSubmit={submit} className="modal-form">
          <div className="modal-fields">{content}{error && <div className="form-error" role="alert">{error}</div>}</div>
          <div className="modal-footer"><button type="button" className="button button-quiet" onClick={onClose}>انصراف</button><button type="submit" className="button button-primary" disabled={saving || (kind === "study" && !data.subjects.length)}><Check size={17} />{saving ? "در حال ذخیره..." : "ذخیره اطلاعات"}</button></div>
        </form>
      </div>
    </div>
  );
}