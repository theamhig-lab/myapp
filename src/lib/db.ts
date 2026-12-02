import { DATA_STORES, defaultPreferences, emptyData, type AppData, type DataStore, type Preferences, type WidgetPlacement } from "../types";

const DATABASE_NAME = "daftar-zendegi-man";
const DATABASE_VERSION = 1;
const SETTINGS_STORE = "settings";
const ALL_STORES = [...DATA_STORES, SETTINGS_STORE];

let databasePromise: Promise<IDBDatabase> | null = null;

export function openDatabase(): Promise<IDBDatabase> {
  if (!databasePromise) {
    databasePromise = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
      request.onupgradeneeded = () => {
        const database = request.result;
        for (const name of ALL_STORES) {
          if (!database.objectStoreNames.contains(name)) database.createObjectStore(name, { keyPath: "id" });
        }
      };
      request.onsuccess = () => {
        request.result.onversionchange = () => request.result.close();
        resolve(request.result);
      };
      request.onerror = () => reject(request.error || new Error("پایگاه داده باز نشد."));
      request.onblocked = () => reject(new Error("لطفاً پنجره‌های دیگر برنامه را ببندید و دوباره تلاش کنید."));
    }).catch((error) => {
      databasePromise = null;
      throw error;
    });
  }
  return databasePromise;
}

function complete(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error || new Error("ذخیره اطلاعات ناموفق بود."));
    transaction.onabort = () => reject(transaction.error || new Error("عملیات ذخیره لغو شد."));
  });
}

export async function loadData(): Promise<AppData> {
  const database = await openDatabase();
  const transaction = database.transaction(ALL_STORES, "readonly");
  const result = emptyData();
  const requests = ALL_STORES.map((name) => new Promise<{ name: string; items: unknown[] }>((resolve, reject) => {
    const request = transaction.objectStore(name).getAll();
    request.onsuccess = () => resolve({ name, items: request.result });
    request.onerror = () => reject(request.error);
  }));
  const collections = await Promise.all(requests);
  for (const { name, items } of collections) {
    if (name === SETTINGS_STORE) {
      const preferences = items.find((item) => (item as { id: string }).id === "preferences") as { value: Preferences } | undefined;
      const layout = items.find((item) => (item as { id: string }).id === "layout") as { value: WidgetPlacement[] } | undefined;
      if (preferences?.value) result.preferences = { ...defaultPreferences, ...preferences.value };
      if (Array.isArray(layout?.value)) result.layout = layout.value;
    } else {
      // The object stores have distinct record types; their names match AppData keys.
      (result as unknown as Record<string, unknown[]>)[name] = items;
    }
  }
  return result;
}

export async function saveRecord<T extends { id: string }>(store: DataStore, item: T): Promise<void> {
  const database = await openDatabase();
  const transaction = database.transaction(store, "readwrite");
  transaction.objectStore(store).put(item);
  await complete(transaction);
}

export async function deleteRecord(store: DataStore, id: string): Promise<void> {
  const database = await openDatabase();
  const transaction = database.transaction(store, "readwrite");
  transaction.objectStore(store).delete(id);
  await complete(transaction);
}

export async function deleteRecords(records: { store: DataStore; id: string }[]): Promise<void> {
  const database = await openDatabase();
  const stores = [...new Set(records.map((record) => record.store))];
  const transaction = database.transaction(stores, "readwrite");
  for (const record of records) transaction.objectStore(record.store).delete(record.id);
  await complete(transaction);
}

export async function saveSetting(key: "preferences" | "layout", value: Preferences | WidgetPlacement[]): Promise<void> {
  const database = await openDatabase();
  const transaction = database.transaction(SETTINGS_STORE, "readwrite");
  transaction.objectStore(SETTINGS_STORE).put({ id: key, value });
  await complete(transaction);
}

export interface BackupFile {
  app: "daftar-zendegi-man";
  version: 1;
  exportedAt: string;
  stores: Record<string, { id: string }[]>;
}

export async function createBackup(): Promise<BackupFile> {
  const data = await loadData();
  const stores: Record<string, { id: string }[]> = {};
  for (const name of DATA_STORES) stores[name] = data[name] as { id: string }[];
  stores.settings = [
    { id: "preferences", value: data.preferences } as { id: string },
    { id: "layout", value: data.layout } as { id: string },
  ];
  return { app: "daftar-zendegi-man", version: 1, exportedAt: new Date().toISOString(), stores };
}

const isObject = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const isString = (item: Record<string, unknown>, key: string) => typeof item[key] === "string";
const isNumber = (item: Record<string, unknown>, key: string) => typeof item[key] === "number" && Number.isFinite(item[key]);
const isBoolean = (item: Record<string, unknown>, key: string) => typeof item[key] === "boolean";
const isStringArray = (value: unknown) => Array.isArray(value) && value.every((item) => typeof item === "string");
const hasFields = (item: Record<string, unknown>, strings: string[], numbers: string[] = []) => strings.every((key) => isString(item, key)) && numbers.every((key) => isNumber(item, key));
const isColor = (value: unknown) => typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);
const isDate = (value: unknown, optional = false) => {
  if (optional && value === "") return true;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const parsed = new Date(year, month - 1, day);
  return year >= 1000 && year <= 3000 && parsed.getFullYear() === year && parsed.getMonth() + 1 === month && parsed.getDate() === day;
};
const isDateTime = (value: unknown) => typeof value === "string" && isDate(value.slice(0, 10)) && /^T\d{2}:\d{2}$/.test(value.slice(10)) && Number(value.slice(11, 13)) < 24 && Number(value.slice(14, 16)) < 60;

const validRecord: Record<DataStore, (item: Record<string, unknown>) => boolean> = {
  activities: (item) => hasFields(item, ["title", "category", "date", "startTime", "endTime", "priority", "status", "notes"], ["plannedMinutes", "actualMinutes"]),
  subjects: (item) => hasFields(item, ["name", "color"]) && isStringArray(item.topics) && isColor(item.color),
  studySessions: (item) => hasFields(item, ["subjectId", "topic", "date", "reviewDate", "notes"], ["minutes", "tests", "correct", "descriptive", "mastery"]) && isBoolean(item, "reviewed"),
  workouts: (item) => hasFields(item, ["date", "title", "type", "intensity", "notes"], ["duration", "distance", "sets", "reps", "weight"]),
  measurements: (item) => hasFields(item, ["date", "notes"], ["weight", "waist", "chest", "arm"]),
  meals: (item) => hasFields(item, ["date", "type", "name"], ["grams", "caloriesPer100", "proteinPer100", "carbsPer100", "fatPer100"]),
  waterLogs: (item) => hasFields(item, ["date"], ["ml"]),
  sleepLogs: (item) => hasFields(item, ["bedTime", "wakeTime", "notes"], ["quality"]) && isDateTime(item.bedTime) && isDateTime(item.wakeTime),
  habits: (item) => hasFields(item, ["title", "color"]) && isColor(item.color),
  habitLogs: (item) => hasFields(item, ["habitId", "date"]),
  goals: (item) => hasFields(item, ["title", "description", "type", "deadline"], ["progress"]) && Array.isArray(item.steps) && item.steps.every((step: unknown) => isObject(step) && hasFields(step, ["id", "title"]) && isBoolean(step, "done")),
  journalEntries: (item) => hasFields(item, ["date", "mood", "notes", "learned", "tomorrow"]),
};

const DATE_FIELDS: Partial<Record<DataStore, { required?: string[]; optional?: string[] }>> = {
  activities: { required: ["date"] }, studySessions: { required: ["date"], optional: ["reviewDate"] },
  workouts: { required: ["date"] }, measurements: { required: ["date"] }, meals: { required: ["date"] },
  waterLogs: { required: ["date"] }, habitLogs: { required: ["date"] },
  goals: { optional: ["deadline"] }, journalEntries: { required: ["date"] },
};

export function validateBackup(input: unknown): BackupFile {
  if (!isObject(input)) throw new Error("فایل پشتیبان معتبر نیست.");
  const backup = input as Partial<BackupFile>;
  if (backup.app !== "daftar-zendegi-man" || backup.version !== 1 || !isObject(backup.stores) || typeof backup.exportedAt !== "string" || Number.isNaN(Date.parse(backup.exportedAt))) {
    throw new Error("این فایل، نسخه پشتیبان سازگار با دفتر زندگی من نیست.");
  }
  const stores = backup.stores as Record<string, unknown>;
  for (const name of ALL_STORES) {
    const items = stores[name];
    if (!Array.isArray(items) || items.some((item) => !isObject(item) || !isString(item, "id")) || new Set(items.map((item) => item.id)).size !== items.length) {
      throw new Error(`اطلاعات بخش ${name} در فایل پشتیبان ناقص است.`);
    }
    if (name !== SETTINGS_STORE && items.some((item) => !validRecord[name as DataStore](item))) {
      throw new Error(`ساختار اطلاعات بخش ${name} در فایل پشتیبان معتبر نیست.`);
    }
    const dates = DATE_FIELDS[name as DataStore];
    if (dates && items.some((item) => dates.required?.some((key) => !isDate(item[key])) || dates.optional?.some((key) => !isDate(item[key], true)))) {
      throw new Error(`تاریخ‌های بخش ${name} در فایل پشتیبان معتبر نیست.`);
    }
  }
  const settings = stores.settings as Record<string, unknown>[];
  const preferences = settings.find((item) => item.id === "preferences")?.value;
  const layout = settings.find((item) => item.id === "layout")?.value;
  if (!isObject(preferences) || !hasFields(preferences, ["theme"], ["calorieGoal", "proteinGoal", "carbsGoal", "fatGoal", "waterGoal", "sleepGoal"]) || !isBoolean(preferences, "sidebarCollapsed") || !["light", "dark"].includes(String(preferences.theme))) {
    throw new Error("تنظیمات فایل پشتیبان معتبر نیست.");
  }
  const pages = new Set(["dashboard", "planner", "study", "fitness", "nutrition", "sleep", "goals", "journal", "reports", "settings"]);
  if (!Array.isArray(layout) || layout.some((item) => !isObject(item) || !hasFields(item, ["id", "page", "size"], ["order"]) || !isBoolean(item, "visible") || !pages.has(String(item.page)) || !["half", "full"].includes(String(item.size))) || new Set(layout.map((item) => item.id)).size !== layout.length) {
    throw new Error("چیدمان فایل پشتیبان معتبر نیست.");
  }
  return backup as BackupFile;
}

export async function restoreBackup(backup: BackupFile): Promise<AppData> {
  const verified = validateBackup(backup);
  const database = await openDatabase();
  const transaction = database.transaction(ALL_STORES, "readwrite");
  for (const name of ALL_STORES) {
    const store = transaction.objectStore(name);
    store.clear();
    for (const item of verified.stores[name]) store.put(item);
  }
  await complete(transaction);
  return loadData();
}