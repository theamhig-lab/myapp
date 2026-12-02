import { useEffect, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, X } from "lucide-react";
import { fa, formatMonth, formatShortDate, fromISO, jalaliParts, monthDays, shiftJalaliMonth, SHORT_WEEKDAYS, isoDate } from "../lib/date";

interface JalaliDatePickerProps {
  value: string;
  onChange: (value: string) => void;
  optional?: boolean;
  placeholder?: string;
}

export default function JalaliDatePicker({ value, onChange, optional = false, placeholder = "انتخاب تاریخ" }: JalaliDatePickerProps) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(value || isoDate());
  const container = useRef<HTMLDivElement>(null);
  const today = isoDate();

  useEffect(() => {
    if (value) setMonth(value);
  }, [value]);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      if (container.current && !container.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  return (
    <div className="jalali-picker" ref={container}>
      <div className="date-input-row">
        <button type="button" className={`date-input ${open ? "is-open" : ""}`} onClick={() => setOpen(!open)} aria-expanded={open}>
          <CalendarDays size={17} strokeWidth={1.8} />
          <span>{value ? formatShortDate(value) : placeholder}</span>
          <ChevronLeft size={16} className={open ? "date-chevron open" : "date-chevron"} />
        </button>
        {optional && value && <button type="button" className="date-clear" onClick={() => onChange("")} title="پاک کردن تاریخ"><X size={16} /></button>}
      </div>
      {open && (
        <div className="date-popover">
          <div className="date-popover-head">
            <button type="button" className="icon-button small" onClick={() => setMonth(shiftJalaliMonth(month, -1))} aria-label="ماه قبل"><ChevronRight size={18} /></button>
            <strong>{formatMonth(month)}</strong>
            <button type="button" className="icon-button small" onClick={() => setMonth(shiftJalaliMonth(month, 1))} aria-label="ماه بعد"><ChevronLeft size={18} /></button>
          </div>
          <div className="date-grid">
            {SHORT_WEEKDAYS.map((day, index) => <span className="date-weekday" key={`${day}-${index}`}>{day}</span>)}
            {monthDays(month).map((day) => (
              <button
                type="button"
                key={day.iso}
                className={`date-cell ${!day.inMonth ? "outside" : ""} ${day.iso === value ? "selected" : ""} ${day.iso === today ? "today" : ""}`}
                onClick={() => { onChange(day.iso); setMonth(day.iso); setOpen(false); }}
                aria-label={formatShortDate(day.iso)}
              >
                {fa(jalaliParts(day.iso).jd)}
              </button>
            ))}
          </div>
          <button type="button" className="date-today-link" onClick={() => { onChange(today); setMonth(today); setOpen(false); }}>
            برو به امروز، {fa(jalaliParts(today).jd)} {new Intl.DateTimeFormat("fa-IR-u-ca-persian", { month: "long" }).format(fromISO(today))}
          </button>
        </div>
      )}
    </div>
  );
}