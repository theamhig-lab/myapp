import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft, BookOpenCheck, Check, ChevronLeft, ChevronRight, CloudOff, Download,
  GripVertical, LayoutGrid, Menu, MoonStar, PanelRightClose, PanelRightOpen,
  Plus, SlidersHorizontal, Sun, Upload, X,
} from "lucide-react";
import JalaliDatePicker from "./components/JalaliDatePicker";
import FormDialog, { type FormKind } from "./components/Forms";
import WidgetContent from "./components/WidgetContent";
import { defaultLayout, NAV_ITEMS, normalizeLayout, PAGE_DESCRIPTIONS, WIDGET_DEFINITIONS } from "./config";
import { addDays, fa, formatDate, isoDate } from "./lib/date";
import { createBackup, deleteRecords, loadData, restoreBackup, saveRecord, saveSetting, validateBackup, type BackupFile } from "./lib/db";
import { emptyData, type AppData, type DataStore, type PageId, type Preferences, type WidgetPlacement } from "./types";

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const QUICK_ACTIONS: Partial<Record<string, { label: string; kind: FormKind }>> = {
  todayTasks: { label: "فعالیت جدید", kind: "activity" }, calendar: { label: "فعالیت جدید", kind: "activity" },
  activityBank: { label: "فعالیت جدید", kind: "activity" }, todayHabits: { label: "عادت جدید", kind: "habit" },
  habitChecklist: { label: "عادت جدید", kind: "habit" }, focusGoals: { label: "هدف جدید", kind: "goal" },
  todayNutrition: { label: "ثبت غذا", kind: "meal" }, recentSleep: { label: "ثبت خواب", kind: "sleep" },
  subjects: { label: "درس جدید", kind: "subject" }, studyLog: { label: "ثبت مطالعه", kind: "study" },
  workoutLog: { label: "ثبت تمرین", kind: "workout" }, bodyMetrics: { label: "اندازه جدید", kind: "measurement" },
  nutritionProgress: { label: "تنظیم هدف", kind: "preferences" }, mealLog: { label: "ثبت غذا", kind: "meal" }, sleepLog: { label: "ثبت خواب", kind: "sleep" },
  goalsList: { label: "هدف جدید", kind: "goal" }, journalToday: { label: "یادداشت جدید", kind: "journal" },
  journalArchive: { label: "یادداشت جدید", kind: "journal" },
};

const PAGE_ACTIONS: Partial<Record<PageId, { label: string; kind: FormKind }>> = {
  dashboard: { label: "فعالیت جدید", kind: "activity" }, planner: { label: "فعالیت جدید", kind: "activity" },
  study: { label: "ثبت مطالعه", kind: "study" }, fitness: { label: "ثبت تمرین", kind: "workout" },
  nutrition: { label: "ثبت غذا", kind: "meal" }, sleep: { label: "ثبت خواب", kind: "sleep" },
  goals: { label: "هدف جدید", kind: "goal" }, journal: { label: "نوشتن یادداشت", kind: "journal" },
};

const OTHER_DAY_TITLES: Record<string, string> = {
  quickStats: "خلاصه این روز", todayTasks: "برنامه این روز", todayHabits: "عادت‌های این روز", todayNutrition: "تغذیه این روز",
};

export default function App() {
  const [data, setData] = useState<AppData>(emptyData);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [page, setPage] = useState<PageId>("dashboard");
  const [selectedDate, setSelectedDate] = useState(isoDate());
  const [reportRange, setReportRange] = useState<7 | 30>(7);
  const [modal, setModal] = useState<{ kind: FormKind; initial?: Record<string, unknown> } | null>(null);
  const [restoreCandidate, setRestoreCandidate] = useState<BackupFile | null>(null);
  const [customizing, setCustomizing] = useState(false);
  const [showWidgetLibrary, setShowWidgetLibrary] = useState(false);
  const [dragging, setDragging] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toast, setToast] = useState("");
  const [online, setOnline] = useState(navigator.onLine);
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const layout = useMemo(() => normalizeLayout(data.layout), [data.layout]);
  const layoutRef = useRef(layout);
  const layoutWriteQueue = useRef<Promise<void>>(Promise.resolve());
  const preferencesRef = useRef(data.preferences);
  const preferencesWriteQueue = useRef<Promise<void>>(Promise.resolve());
  layoutRef.current = layout;
  preferencesRef.current = data.preferences;
  const pageInfo = NAV_ITEMS.find((item) => item.id === page)!;

  useEffect(() => {
    let active = true;
    loadData().then((stored) => { if (active) { setData(stored); setLoading(false); } }).catch((error) => {
      if (active) { setLoadError(error instanceof Error ? error.message : "دسترسی به حافظه محلی ممکن نیست."); setLoading(false); }
    });
    if ("storage" in navigator && "persist" in navigator.storage) void navigator.storage.persist().catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => {
    document.documentElement.lang = "fa";
    document.documentElement.dir = "rtl";
    document.documentElement.dataset.theme = data.preferences.theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", data.preferences.theme === "dark" ? "#171923" : "#f8f9fc");
  }, [data.preferences.theme]);

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    const onBeforeInstall = (event: Event) => { event.preventDefault(); setInstallPrompt(event as InstallPromptEvent); };
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    if (import.meta.env.PROD && "serviceWorker" in navigator) {
      const register = () => void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {});
      if (document.readyState === "complete") register();
      else window.addEventListener("load", register, { once: true });
    }
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 3800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const notifyError = (error: unknown) => setToast(error instanceof Error ? error.message : "عملیات انجام نشد. لطفاً دوباره تلاش کنید.");

  const save = async <T extends { id: string }>(store: DataStore, record: T): Promise<boolean> => {
    try {
      await saveRecord(store, record);
      setData((current) => {
        const records = current[store] as { id: string }[];
        const updated = records.some((item) => item.id === record.id) ? records.map((item) => item.id === record.id ? record : item) : [...records, record];
        return { ...current, [store]: updated };
      });
      setToast("اطلاعات با موفقیت ذخیره شد.");
      return true;
    } catch (error) { notifyError(error); return false; }
  };

  const remove = async (store: DataStore, id: string, ask = true): Promise<boolean> => {
    const related = store === "habits" ? data.habitLogs.filter((log) => log.habitId === id).map((log) => ({ store: "habitLogs" as DataStore, id: log.id })) : store === "subjects" ? data.studySessions.filter((session) => session.subjectId === id).map((session) => ({ store: "studySessions" as DataStore, id: session.id })) : [];
    if (ask && !window.confirm(related.length ? `این مورد و ${fa(related.length)} ثبت وابسته به آن حذف می‌شوند. ادامه می‌دهی؟` : "این مورد حذف شود؟")) return false;
    try {
      await deleteRecords([{ store, id }, ...related]);
      setData((current) => {
        const updated: AppData = { ...current, [store]: (current[store] as { id: string }[]).filter((item) => item.id !== id) };
        for (const item of related) {
          (updated as unknown as Record<string, unknown[]>)[item.store] = (updated[item.store] as { id: string }[]).filter((record) => record.id !== item.id);
        }
        return updated;
      });
      if (ask) setToast("مورد انتخاب‌شده حذف شد.");
      return true;
    } catch (error) { notifyError(error); return false; }
  };

  const savePreferences = async (preferences: Preferences): Promise<boolean> => {
    const previous = preferencesRef.current;
    preferencesRef.current = preferences;
    setData((current) => ({ ...current, preferences }));
    const write = preferencesWriteQueue.current.then(() => saveSetting("preferences", preferences));
    preferencesWriteQueue.current = write.catch(() => {});
    try { await write; setToast("تنظیمات ذخیره شد."); return true; }
    catch (error) {
      if (preferencesRef.current === preferences) {
        preferencesRef.current = previous;
        setData((current) => ({ ...current, preferences: previous }));
      }
      notifyError(error);
      return false;
    }
  };

  const saveLayout = (next: WidgetPlacement[]) => {
    layoutRef.current = next;
    setData((current) => ({ ...current, layout: next }));
    // Serialize quick drag/resize actions so a slower IndexedDB write cannot overwrite a newer layout.
    layoutWriteQueue.current = layoutWriteQueue.current.then(() => saveSetting("layout", next)).catch(async (error) => {
      notifyError(error);
      if (layoutRef.current === next) {
        const stored = await loadData();
        layoutRef.current = normalizeLayout(stored.layout);
        setData((current) => ({ ...current, layout: stored.layout }));
      }
    });
  };

  const moveWidget = (id: string, targetPage: PageId, beforeId?: string) => {
    const currentLayout = layoutRef.current;
    const item = currentLayout.find((widget) => widget.id === id);
    if (!item) return;
    const targetItems = currentLayout.filter((widget) => widget.page === targetPage && widget.id !== id).sort((a, b) => a.order - b.order);
    const position = beforeId ? targetItems.findIndex((widget) => widget.id === beforeId) : -1;
    targetItems.splice(position < 0 ? targetItems.length : position, 0, { ...item, page: targetPage, visible: true });
    const others = currentLayout.filter((widget) => widget.page !== targetPage && widget.id !== id);
    saveLayout([...others, ...targetItems.map((widget, index) => ({ ...widget, order: index }))]);
  };

  const changeWidget = (id: string, update: Partial<WidgetPlacement>) => {
    saveLayout(layoutRef.current.map((widget) => widget.id === id ? { ...widget, ...update } : widget));
  };

  const moveWithinPage = (id: string, direction: -1 | 1) => {
    const items = layoutRef.current.filter((item) => item.page === page && item.visible).sort((a, b) => a.order - b.order);
    const index = items.findIndex((item) => item.id === id);
    const target = items[index + direction];
    if (target) moveWidget(id, page, direction === -1 ? target.id : items[index + direction + 1]?.id);
  };

  const resetLayout = () => {
    if (window.confirm("چیدمان همه صفحه‌ها به حالت پیش‌فرض برگردد؟ داده‌های ثبت‌شده تغییر نمی‌کنند.")) {
      saveLayout(defaultLayout());
      setToast("چیدمان پیش‌فرض بازگردانده شد.");
    }
  };

  const exportBackup = async () => {
    try {
      await layoutWriteQueue.current;
      await preferencesWriteQueue.current;
      const backup = await createBackup();
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `daftar-zendegi-man-${isoDate()}.json`;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setToast("فایل پشتیبان آماده دانلود شد.");
    } catch (error) { notifyError(error); }
  };

  const readBackup = async (file: File | undefined) => {
    if (!file) return;
    try {
      if (file.size > 50 * 1024 * 1024) throw new Error("حجم فایل پشتیبان بیش از ۵۰ مگابایت است.");
      const parsed: unknown = JSON.parse(await file.text());
      setRestoreCandidate(validateBackup(parsed));
    } catch (error) { notifyError(error); }
    if (fileInput.current) fileInput.current.value = "";
  };

  const confirmRestore = async () => {
    if (!restoreCandidate) return;
    try {
      await layoutWriteQueue.current;
      await preferencesWriteQueue.current;
      const restored = await restoreBackup(restoreCandidate);
      setData(restored);
      setRestoreCandidate(null);
      setToast("اطلاعات از نسخه پشتیبان بازیابی شد.");
    } catch (error) { notifyError(error); }
  };

  const installApp = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };

  const navigate = (next: PageId) => {
    setPage(next);
    setMobileMenuOpen(false);
    setShowWidgetLibrary(false);
    mainRef.current?.scrollTo({ top: 0, behavior: "smooth" });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const openForm = (kind: FormKind, initial?: Record<string, unknown>) => {
    if (kind === "study" && !data.subjects.length && !initial) {
      setToast("ابتدا یک درس بساز؛ سپس جلسه مطالعه را ثبت کن.");
      navigate("study");
      setModal({ kind: "subject" });
      return;
    }
    setModal({ kind, initial });
  };

  if (loading) return <div className="app-loading"><div className="loading-logo"><BookOpenCheck size={29} /></div><strong>دفتر زندگی من</strong><span>در حال آماده‌سازی فضای شخصی‌ات...</span></div>;
  if (loadError) return <div className="app-loading app-error"><div className="loading-logo"><CloudOff size={29} /></div><strong>حافظه محلی در دسترس نیست</strong><p>{loadError}</p><span>برای ذخیره امن داده‌ها، برنامه را در مرورگر معمولی و خارج از حالت خصوصی باز کن.</span><button className="button button-primary" onClick={() => window.location.reload()}>تلاش دوباره</button></div>;

  const visibleWidgets = layout.filter((widget) => widget.page === page && widget.visible).sort((a, b) => a.order - b.order);
  const hiddenWidgets = layout.filter((widget) => !widget.visible);
  const pageAction = PAGE_ACTIONS[page];
  const isToday = selectedDate === isoDate();

  return (
    <div className={`app-shell ${data.preferences.sidebarCollapsed ? "sidebar-collapsed" : ""}`}>
      {mobileMenuOpen && <div className="mobile-overlay" onClick={() => setMobileMenuOpen(false)} />}
      <aside className={`sidebar ${mobileMenuOpen ? "mobile-open" : ""}`}>
        <div className="sidebar-top"><button className="brand" onClick={() => navigate("dashboard")} title="دفتر زندگی من"><span className="brand-mark"><BookOpenCheck size={25} strokeWidth={2.1} /></span><span className="brand-copy"><strong>دفتر زندگی من</strong><small>نوشتن روزها، ساختن یک زندگی</small></span></button><button className="icon-button sidebar-collapse" onClick={() => void savePreferences({ ...data.preferences, sidebarCollapsed: !data.preferences.sidebarCollapsed })} title={data.preferences.sidebarCollapsed ? "باز کردن منو" : "جمع کردن منو"}>{data.preferences.sidebarCollapsed ? <PanelRightOpen size={19} /> : <PanelRightClose size={19} />}</button><button className="icon-button mobile-close" onClick={() => setMobileMenuOpen(false)} aria-label="بستن منو"><X size={20} /></button></div>
        <div className="sidebar-scroll"><div className="nav-group-label">فضای شخصی</div><nav className="sidebar-nav" aria-label="صفحات برنامه">{NAV_ITEMS.filter((item) => item.group === "main").map((item) => <button key={item.id} className={`nav-item ${page === item.id ? "active" : ""}`} onClick={() => navigate(item.id)} onDragOver={(event) => { if (customizing && dragging) event.preventDefault(); }} onDrop={(event) => { event.preventDefault(); if (dragging) moveWidget(dragging, item.id); setDragging(null); }} title={item.label}><item.icon size={19} strokeWidth={page === item.id ? 2.15 : 1.85} /><span>{item.label}</span>{page === item.id && <i className="nav-current" />}</button>)}</nav><div className="nav-group-label tools-label">ابزارها</div><nav className="sidebar-nav" aria-label="ابزارها">{NAV_ITEMS.filter((item) => item.group === "tools").map((item) => <button key={item.id} className={`nav-item ${page === item.id ? "active" : ""}`} onClick={() => navigate(item.id)} onDragOver={(event) => { if (customizing && dragging) event.preventDefault(); }} onDrop={(event) => { event.preventDefault(); if (dragging) moveWidget(dragging, item.id); setDragging(null); }} title={item.label}><item.icon size={19} strokeWidth={page === item.id ? 2.15 : 1.85} /><span>{item.label}</span>{page === item.id && <i className="nav-current" />}</button>)}</nav></div>
        <div className="sidebar-bottom"><div className="offline-note"><span className="offline-dot" /><div><strong>{online ? "اطلاعات روی دستگاه" : "آماده کار آفلاین"}</strong><small>خصوصی، امن و همیشه همراه</small></div><CloudOff size={17} /></div><span className="sidebar-version">نسخه ۱.۰ · دفتر زندگی من</span></div>
      </aside>

      <div className="main-wrap">
        <header className="topbar"><div className="topbar-right"><button className="icon-button menu-button" onClick={() => setMobileMenuOpen(true)} aria-label="باز کردن منو"><Menu size={23} /></button><span className="topbar-breadcrumb">فضای من <ChevronLeft size={14} /> <strong>{pageInfo.label}</strong></span></div><div className="topbar-left"><span className="connection-status"><span />{online ? "ذخیره‌سازی محلی" : "بدون اینترنت"}</span><span className="topbar-separator" /><button className="icon-button" onClick={() => void savePreferences({ ...data.preferences, theme: data.preferences.theme === "dark" ? "light" : "dark" })} title={data.preferences.theme === "dark" ? "حالت روشن" : "حالت تاریک"} aria-label="تغییر حالت روشن و تاریک">{data.preferences.theme === "dark" ? <Sun size={19} /> : <MoonStar size={19} />}</button><button className={`icon-button top-customize ${customizing ? "selected" : ""}`} onClick={() => { setCustomizing(!customizing); setShowWidgetLibrary(false); }} title="شخصی‌سازی چیدمان" aria-label="شخصی‌سازی چیدمان"><LayoutGrid size={19} /></button><button className="avatar-button" onClick={() => navigate("settings")} title="تنظیمات شخصی">من</button></div></header>

        <main className="main-content" ref={mainRef}>
          <div className="page-heading"><div className="page-title"><span className="page-eyebrow"><span />{page === "dashboard" ? formatDate(selectedDate, { weekday: "long", day: "numeric", month: "long", year: "numeric" }) : "دفتر زندگی من"}</span><h1>{page === "dashboard" ? isToday ? "سلام، امروزت رو بساز" : "برنامه این روز را مرور کن" : pageInfo.label}</h1><p>{PAGE_DESCRIPTIONS[page]}</p></div><div className="page-heading-actions">{page === "reports" ? <div className="segmented-control report-range"><button className={reportRange === 7 ? "active" : ""} onClick={() => setReportRange(7)}>۷ روز گذشته</button><button className={reportRange === 30 ? "active" : ""} onClick={() => setReportRange(30)}>۳۰ روز گذشته</button></div> : page !== "settings" ? <div className="heading-date"><button className="icon-button small" onClick={() => setSelectedDate(addDays(selectedDate, -1))} aria-label="روز قبل"><ChevronRight size={18} /></button><JalaliDatePicker value={selectedDate} onChange={setSelectedDate} /><button className="icon-button small" onClick={() => setSelectedDate(addDays(selectedDate, 1))} aria-label="روز بعد"><ChevronLeft size={18} /></button></div> : null}{pageAction && <button className="button button-primary main-action" onClick={() => openForm(pageAction.kind)}><Plus size={18} strokeWidth={2.3} />{pageAction.label}</button>}</div></div>

          {page === "dashboard" && <section className="welcome-banner"><div className="welcome-content"><span className="welcome-kicker">دفتر زندگی من <span className="welcome-dot" /> {isToday ? "صفحه امروزت" : "صفحه انتخاب‌شده"}</span><h2>هر روز، یک صفحه تازه.</h2><p>نوشتن روزها، ساختن یک زندگی</p><button onClick={() => navigate("planner")}>برنامه‌ریزی روز <ArrowLeft size={17} /></button></div><svg className="welcome-art" viewBox="0 0 405 210" fill="none" aria-hidden="true"><circle cx="233" cy="106" r="112" fill="#D9D2FD" opacity=".55" /><circle cx="344" cy="47" r="8" fill="#B7ACF3" /><circle cx="70" cy="175" r="5" fill="#A69BEC" /><path d="M84 50l7-15m4 21 15-7M343 152l11 5m-13 5 8 11" stroke="#A99FE9" strokeWidth="3" strokeLinecap="round" /><g transform="rotate(-8 220 115)"><rect x="147" y="14" width="172" height="194" rx="14" fill="#AAA0EE" opacity=".55" /><rect x="133" y="5" width="172" height="194" rx="14" fill="white" /><rect x="133.5" y="5.5" width="171" height="193" rx="13.5" stroke="#D8D2F2" /><path d="M162 48h90m-90 24h117m-117 24h117m-117 24h101m-101 24h117m-117 24h78" stroke="#E8E5F7" strokeWidth="7" strokeLinecap="round" /><rect x="162" y="23" width="54" height="8" rx="4" fill="#B9AFF2" /><circle cx="269" cy="151" r="17" fill="#EFEAFD" /><path d="m261 151 6 6 11-13" stroke="#7668DC" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></g><path d="m282 132 56-87c4-6 10-7 15-4 5 3 6 9 3 14l-54 88-25 18 5-29Z" fill="#7668DC" /><path d="m282 132 20 11-25 18 5-29Z" fill="#E9C4A7" /><path d="m277 161 5-7 5 5-10 2Z" fill="#3D365E" /><path d="m337 46 14 8" stroke="#CCC4FA" strokeWidth="4" strokeLinecap="round" /></svg></section>}

          {customizing && <div className="customize-bar"><div className="customize-copy"><span className="customize-icon"><SlidersHorizontal size={18} /></span><div><strong>چیدمان دلخواه تو</strong><small>ویجت‌ها را بکش، اندازه‌شان را تغییر بده یا به صفحه دیگری منتقل کن.</small></div></div><div className="customize-actions"><div className="widget-library-anchor"><button className="button button-outline button-small" onClick={() => setShowWidgetLibrary(!showWidgetLibrary)}><Plus size={16} />افزودن ویجت {hiddenWidgets.length ? `(${fa(hiddenWidgets.length)})` : ""}</button>{showWidgetLibrary && <div className="widget-library"><strong>ویجت‌های پنهان</strong>{hiddenWidgets.length ? hiddenWidgets.map((widget) => <button key={widget.id} onClick={() => { moveWidget(widget.id, page); setShowWidgetLibrary(false); }}><Plus size={15} />{WIDGET_DEFINITIONS.find((item) => item.id === widget.id)?.title || widget.id}<small>{NAV_ITEMS.find((item) => item.id === widget.page)?.label}</small></button>) : <p>همه ویجت‌ها در صفحه‌ها فعال هستند.</p>}</div>}</div><button className="button button-primary button-small" onClick={() => { setCustomizing(false); setShowWidgetLibrary(false); }}><Check size={16} />پایان ویرایش</button></div></div>}

          {visibleWidgets.length ? <div className={`widget-grid ${customizing ? "editing" : ""}`}>{visibleWidgets.map((widget) => {
            const definition = WIDGET_DEFINITIONS.find((item) => item.id === widget.id)!;
            const action = QUICK_ACTIONS[widget.id];
            return <article key={widget.id} className={`widget widget-${widget.size} ${dragging === widget.id ? "dragging" : ""}`} draggable={customizing} onDragStart={(event) => { setDragging(widget.id); event.dataTransfer.effectAllowed = "move"; event.dataTransfer.setData("text/plain", widget.id); }} onDragEnd={() => setDragging(null)} onDragOver={(event) => { if (customizing) event.preventDefault(); }} onDrop={(event) => { if (!customizing) return; event.preventDefault(); const source = event.dataTransfer.getData("text/plain") || dragging; if (source && source !== widget.id) moveWidget(source, page, widget.id); setDragging(null); }}><div className="widget-header"><div className="widget-title"><span className="widget-title-mark" /><h2>{isToday ? definition.title : OTHER_DAY_TITLES[widget.id] || definition.title}</h2></div><div className="widget-header-actions">{!customizing && action && <button className="widget-header-action" onClick={() => openForm(action.kind)}><Plus size={16} />{action.label}</button>}{customizing && <div className="widget-edit-tools"><span className="drag-grip" title="بکش و جابه‌جا کن"><GripVertical size={18} /></span><button onClick={() => moveWithinPage(widget.id, -1)} title="جابجایی به بالا" aria-label="جابجایی به بالا"><ChevronRight size={16} /></button><button onClick={() => moveWithinPage(widget.id, 1)} title="جابجایی به پایین" aria-label="جابجایی به پایین"><ChevronLeft size={16} /></button><button onClick={() => changeWidget(widget.id, { size: widget.size === "full" ? "half" : "full" })} title="تغییر اندازه">{widget.size === "full" ? "نیمه" : "تمام"}</button><select value={widget.page} onChange={(event) => moveWidget(widget.id, event.target.value as PageId)} title="انتقال به صفحه"><option value={widget.page}>انتقال به...</option>{NAV_ITEMS.filter((item) => item.id !== widget.page).map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select><button className="widget-hide" onClick={() => changeWidget(widget.id, { visible: false })} title="پنهان کردن ویجت" aria-label="پنهان کردن ویجت"><X size={16} /></button></div>}</div></div><div className="widget-body"><WidgetContent id={widget.id} data={data} selectedDate={selectedDate} setSelectedDate={setSelectedDate} reportRange={reportRange} layout={layout} onCreate={openForm} onSave={save} onRemove={remove} onPrefsChange={savePreferences} onNavigate={navigate} onExport={exportBackup} onImport={() => fileInput.current?.click()} onCustomize={() => setCustomizing(true)} onResetLayout={resetLayout} onInstall={installApp} canInstall={Boolean(installPrompt)} /></div></article>;
          })}</div> : <div className="no-widgets"><LayoutGrid size={30} /><strong>این صفحه فعلاً ویجتی ندارد</strong><p>از حالت ویرایش، ویجت‌های دلخواه را به این صفحه اضافه کن.</p><button className="button button-primary" onClick={() => setCustomizing(true)}><Plus size={17} />افزودن ویجت</button></div>}

          <footer className="app-footer"><span>دفتر زندگی من · نوشتن روزها، ساختن یک زندگی</span><span><CloudOff size={15} /> همه اطلاعات فقط روی دستگاه تو می‌مانند</span></footer>
        </main>
      </div>

      <nav className="mobile-bottom-nav" aria-label="دسترسی سریع">{NAV_ITEMS.filter((item) => ["dashboard", "planner", "study", "fitness"].includes(item.id)).map((item) => <button key={item.id} className={page === item.id ? "active" : ""} onClick={() => navigate(item.id)}><item.icon size={20} /><span>{item.label === "مطالعه و کنکور" ? "مطالعه" : item.label === "ورزش و سلامت" ? "ورزش" : item.label}</span></button>)}<button onClick={() => setMobileMenuOpen(true)}><Menu size={20} /><span>بیشتر</span></button></nav>

      <input ref={fileInput} className="sr-only" type="file" accept=".json,application/json" onChange={(event) => void readBackup(event.target.files?.[0])} />
      {modal && <FormDialog key={`${modal.kind}-${String(modal.initial?.id || "new")}`} kind={modal.kind} initial={modal.initial} selectedDate={selectedDate} data={data} onClose={() => setModal(null)} onSave={save} onSavePreferences={savePreferences} />}
      {restoreCandidate && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setRestoreCandidate(null); }}><div className="restore-dialog" role="dialog" aria-modal="true" aria-label="تایید بازیابی اطلاعات"><span className="restore-icon"><Upload size={26} /></span><h2>بازیابی نسخه پشتیبان</h2><p>فایل مربوط به {fa(new Date(restoreCandidate.exportedAt).toLocaleDateString("fa-IR"))} آماده بازیابی است. با ادامه، همه اطلاعات فعلی با محتوای این فایل جایگزین می‌شوند.</p><div className="restore-warning">پیش از ادامه، می‌توانی از اطلاعات فعلی یک فایل پشتیبان بگیری.</div><button className="button button-outline restore-export" onClick={() => void exportBackup()}><Download size={17} />پشتیبان‌گیری از اطلاعات فعلی</button><div className="restore-footer"><button className="button button-quiet" onClick={() => setRestoreCandidate(null)}>انصراف</button><button className="button button-primary" onClick={() => void confirmRestore()}><Upload size={17} />بازیابی اطلاعات</button></div></div></div>}
      {toast && <div className="toast" role="status"><span><Check size={16} /></span>{toast}<button onClick={() => setToast("")} aria-label="بستن پیام"><X size={15} /></button></div>}
    </div>
  );
}
