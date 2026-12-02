export type PageId =
  | "dashboard"
  | "planner"
  | "study"
  | "fitness"
  | "nutrition"
  | "sleep"
  | "goals"
  | "journal"
  | "reports"
  | "settings";

export type ActivityCategory = "study" | "fitness" | "nutrition" | "work" | "personal" | "rest";
export type ActivityStatus = "todo" | "doing" | "done";

export interface Activity {
  id: string;
  title: string;
  category: ActivityCategory;
  date: string;
  startTime: string;
  endTime: string;
  plannedMinutes: number;
  actualMinutes: number;
  priority: "low" | "medium" | "high";
  status: ActivityStatus;
  notes: string;
}

export interface Subject {
  id: string;
  name: string;
  topics: string[];
  color: string;
}

export interface StudySession {
  id: string;
  subjectId: string;
  topic: string;
  date: string;
  minutes: number;
  tests: number;
  correct: number;
  descriptive: number;
  mastery: number;
  reviewDate: string;
  reviewed: boolean;
  notes: string;
}

export interface Workout {
  id: string;
  date: string;
  title: string;
  type: "run" | "cycle" | "strength" | "other";
  duration: number;
  intensity: "light" | "medium" | "hard";
  distance: number;
  sets: number;
  reps: number;
  weight: number;
  notes: string;
}

export interface Measurement {
  id: string;
  date: string;
  weight: number;
  waist: number;
  chest: number;
  arm: number;
  notes: string;
}

export interface Meal {
  id: string;
  date: string;
  type: "breakfast" | "lunch" | "dinner" | "snack";
  name: string;
  grams: number;
  caloriesPer100: number;
  proteinPer100: number;
  carbsPer100: number;
  fatPer100: number;
}

export interface WaterLog {
  id: string;
  date: string;
  ml: number;
}

export interface SleepLog {
  id: string;
  bedTime: string;
  wakeTime: string;
  quality: number;
  notes: string;
}

export interface Habit {
  id: string;
  title: string;
  color: string;
}

export interface HabitLog {
  id: string;
  habitId: string;
  date: string;
}

export interface GoalStep {
  id: string;
  title: string;
  done: boolean;
}

export interface Goal {
  id: string;
  title: string;
  description: string;
  type: "short" | "long";
  deadline: string;
  progress: number;
  steps: GoalStep[];
}

export interface JournalEntry {
  id: string;
  date: string;
  mood: "great" | "good" | "okay" | "hard";
  notes: string;
  learned: string;
  tomorrow: string;
}

export interface Preferences {
  theme: "light" | "dark";
  sidebarCollapsed: boolean;
  calorieGoal: number;
  proteinGoal: number;
  carbsGoal: number;
  fatGoal: number;
  waterGoal: number;
  sleepGoal: number;
}

export interface WidgetPlacement {
  id: string;
  page: PageId;
  size: "half" | "full";
  visible: boolean;
  order: number;
}

export interface AppData {
  activities: Activity[];
  subjects: Subject[];
  studySessions: StudySession[];
  workouts: Workout[];
  measurements: Measurement[];
  meals: Meal[];
  waterLogs: WaterLog[];
  sleepLogs: SleepLog[];
  habits: Habit[];
  habitLogs: HabitLog[];
  goals: Goal[];
  journalEntries: JournalEntry[];
  preferences: Preferences;
  layout: WidgetPlacement[];
}

export type DataStore = Exclude<keyof AppData, "preferences" | "layout">;

export const DATA_STORES: DataStore[] = [
  "activities",
  "subjects",
  "studySessions",
  "workouts",
  "measurements",
  "meals",
  "waterLogs",
  "sleepLogs",
  "habits",
  "habitLogs",
  "goals",
  "journalEntries",
];

export const defaultPreferences: Preferences = {
  theme: "light",
  sidebarCollapsed: false,
  calorieGoal: 0,
  proteinGoal: 0,
  carbsGoal: 0,
  fatGoal: 0,
  waterGoal: 0,
  sleepGoal: 0,
};

export function emptyData(): AppData {
  return {
    activities: [],
    subjects: [],
    studySessions: [],
    workouts: [],
    measurements: [],
    meals: [],
    waterLogs: [],
    sleepLogs: [],
    habits: [],
    habitLogs: [],
    goals: [],
    journalEntries: [],
    preferences: { ...defaultPreferences },
    layout: [],
  };
}