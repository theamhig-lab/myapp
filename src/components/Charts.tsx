import { BarChart3 } from "lucide-react";
import { fa } from "../lib/date";

export interface ChartPoint {
  label: string;
  value: number;
}

function EmptyChart({ message = "هنوز داده‌ای برای نمایش نمودار ثبت نشده است." }: { message?: string }) {
  return <div className="chart-empty"><span className="chart-empty-icon"><BarChart3 size={25} strokeWidth={1.5} /></span><span>{message}</span></div>;
}

export function BarChart({ points, hasData, color = "var(--primary)", suffix = "" }: { points: ChartPoint[]; hasData: boolean; color?: string; suffix?: string }) {
  if (!hasData) return <EmptyChart />;
  const max = Math.max(...points.map((point) => point.value), 1);
  return (
    <div className="bar-chart" role="img" aria-label={points.map((point) => `${point.label}: ${fa(point.value)} ${suffix}`).join("، ")}>
      {points.map((point, index) => (
        <div className="bar-column" key={`${point.label}-${index}`}>
          <span className="bar-value">{point.value ? fa(Number(point.value.toFixed(1))) : ""}</span>
          <div className="bar-track"><div className="bar-fill" style={{ height: `${Math.max(point.value ? 8 : 0, point.value / max * 100)}%`, background: color }} title={`${fa(Number(point.value.toFixed(1)))} ${suffix}`} /></div>
          <span className="bar-label">{point.label}</span>
        </div>
      ))}
    </div>
  );
}

export function LineChart({ points, hasData, color = "var(--primary)", suffix = "" }: { points: ChartPoint[]; hasData: boolean; color?: string; suffix?: string }) {
  if (!hasData || !points.length) return <EmptyChart />;
  const width = 560;
  const height = 190;
  const paddingX = 20;
  const paddingY = 24;
  const values = points.map((point) => point.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const spread = max - min || Math.max(max * 0.15, 1);
  const floor = Math.max(0, min - spread * 0.3);
  const ceiling = max + spread * 0.3;
  const coordinates = points.map((point, index) => ({
    x: paddingX + (index / Math.max(points.length - 1, 1)) * (width - paddingX * 2),
    y: paddingY + (1 - (point.value - floor) / (ceiling - floor)) * (height - paddingY * 2),
  }));
  const path = coordinates.map((point, index) => `${index ? "L" : "M"} ${point.x} ${point.y}`).join(" ");
  const area = `${path} L ${coordinates[coordinates.length - 1].x} ${height - 8} L ${coordinates[0].x} ${height - 8} Z`;
  return (
    <div className="line-chart" role="img" aria-label={points.map((point) => `${point.label}: ${fa(point.value)} ${suffix}`).join("، ")}>
      <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true">
        <defs><linearGradient id={`line-gradient-${color.replace(/[^a-z0-9]/gi, "")}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity="0.22" /><stop offset="100%" stopColor={color} stopOpacity="0" /></linearGradient></defs>
        {[0.25, 0.5, 0.75].map((fraction) => <line key={fraction} x1="0" x2={width} y1={height * fraction} y2={height * fraction} stroke="var(--border)" strokeDasharray="4 7" />)}
        {points.length > 1 && <path d={area} fill={`url(#line-gradient-${color.replace(/[^a-z0-9]/gi, "")})`} />}
        {points.length > 1 && <path d={path} fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />}
        {coordinates.map((point, index) => <circle key={index} cx={point.x} cy={point.y} r="5" fill={color} stroke="var(--surface)" strokeWidth="2.5"><title>{`${points[index].label}: ${fa(points[index].value)} ${suffix}`}</title></circle>)}
      </svg>
      <div className="line-labels">{points.map((point, index) => <span key={index}>{point.label}</span>)}</div>
    </div>
  );
}

export function ProgressRing({ value, size = 92, color = "var(--primary)", children }: { value: number; size?: number; color?: string; children?: React.ReactNode }) {
  const progress = Math.min(Math.max(value, 0), 100);
  return (
    <div className="progress-ring" style={{ width: size, height: size, background: `conic-gradient(${color} ${progress}%, var(--ring-track) ${progress}% 100%)` }}>
      <div className="progress-ring-inner">{children ?? <strong>{fa(Math.round(progress))}٪</strong>}</div>
    </div>
  );
}