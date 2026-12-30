import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { ease } from '../../../lib/motion';

/*
 * The charts, drawn in SVG and HTML so they follow the light and dark themes
 * through CSS variables. One axis each, thin marks, a tooltip on every mark.
 */

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(600);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setWidth(el.clientWidth);
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return [ref, width] as const;
}

/** A round step so axis labels read cleanly. */
function niceScale(min: number, max: number, whole = false, ticks = 4) {
  if (max === min) max = min + 1;
  const raw = (max - min) / ticks;
  const power = 10 ** Math.floor(Math.log10(raw));
  const nice = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= raw)!;
  const step = whole ? Math.max(1, Math.ceil(nice)) : nice;
  const low = Math.floor(min / step) * step;
  const high = Math.ceil(max / step) * step;
  const values: number[] = [];
  for (let v = low; v <= high + step / 2; v += step) values.push(Math.round(v * 100) / 100);
  return { low, high, values };
}

export interface Series {
  name: string;
  values: number[];
  color: string;
  /** Drawn dashed, without a wash: the period being compared with. */
  muted?: boolean;
}

export function Legend({ items }: { items: { name: string; color: string; muted?: boolean }[] }) {
  return (
    <ul className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-[12px] font-semibold text-[var(--an-muted)]">
      {items.map((i) => (
        <li key={i.name} className="flex items-center gap-2">
          <span aria-hidden="true" className="h-[3px] w-4 rounded-full" style={{ background: i.muted ? `repeating-linear-gradient(90deg, ${i.color} 0 5px, transparent 5px 8px)` : i.color }} />
          {i.name}
        </li>
      ))}
    </ul>
  );
}

function Tooltip({ x, width, title, rows }: { x: number; width: number; title: string; rows: { name: string; value: string; color: string }[] }) {
  return (
    <div
      role="status"
      className="pointer-events-none absolute top-1 z-10 min-w-[150px] rounded-xl border border-[var(--an-line)] bg-[var(--an-pop)] px-3 py-2 shadow-lg"
      style={x > width / 2 ? { right: width - x + 12 } : { left: x + 12 }}
    >
      <p className="mb-1 whitespace-nowrap text-[11px] font-bold text-[var(--an-muted)]">{title}</p>
      {rows.map((r) => (
        <p key={r.name} className="flex items-center gap-2 whitespace-nowrap text-[13px]">
          <span aria-hidden="true" className="h-[3px] w-3 rounded-full" style={{ background: r.color }} />
          <strong className="tabular font-extrabold text-[var(--an-ink)]">{r.value}</strong>
          <span className="text-[11.5px] font-semibold text-[var(--an-muted)]">{r.name}</span>
        </p>
      ))}
    </div>
  );
}

interface PlotProps {
  labels: string[];
  titles: string[];
  series: Series[];
  /** Full amounts, for the tooltip. */
  format: (n: number) => string;
  /** Short amounts, for the axis. */
  axis: (n: number) => string;
  label: string;
  height?: number;
}

const LEFT = 52;
const BOTTOM = 24;
const TOP = 10;

/** Change over time, as lines (first series washed) or as columns side by side. */
export function TrendChart({ labels, titles, series, format, axis, label, height = 240, kind = 'area', whole }: PlotProps & { kind?: 'area' | 'columns'; whole?: boolean }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const all = series.flatMap((s) => s.values);
  const scale = niceScale(Math.min(0, ...all), Math.max(0, ...all), whole);
  const n = labels.length;
  const plot = Math.max(10, width - LEFT - 8);
  const band = plot / Math.max(1, n);
  const x = (i: number) => (kind === 'columns' || n === 1 ? LEFT + band * (i + 0.5) : LEFT + (plot * i) / (n - 1));
  const y = (v: number) => TOP + (height - TOP - BOTTOM) * (1 - (v - scale.low) / (scale.high - scale.low));
  const every = Math.max(1, Math.ceil((n * 56) / plot));
  const bar = Math.min(24, Math.max(3, (band - 8) / series.length - 2));

  const nearest = (clientX: number, box: DOMRect) => {
    const at = clientX - box.left;
    let best = 0;
    for (let i = 1; i < n; i++) if (Math.abs(x(i) - at) < Math.abs(x(best) - at)) best = i;
    setHover(best);
  };

  return (
    <div ref={ref} className="relative">
      <svg
        width="100%"
        height={height}
        role="img"
        aria-label={label}
        tabIndex={0}
        className="focus-ring block rounded-lg"
        onPointerMove={(e) => nearest(e.clientX, e.currentTarget.getBoundingClientRect())}
        onPointerLeave={() => setHover(null)}
        onBlur={() => setHover(null)}
        onKeyDown={(e) => {
          if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
          e.preventDefault();
          setHover((h) => Math.min(n - 1, Math.max(0, (h ?? n - 1) + (e.key === 'ArrowRight' ? 1 : -1))));
        }}
      >
        {scale.values.map((v) => (
          <g key={v}>
            <line x1={LEFT} x2={width - 8} y1={y(v)} y2={y(v)} stroke={v === 0 ? 'var(--an-axis)' : 'var(--an-grid)'} />
            <text x={LEFT - 8} y={y(v) + 4} textAnchor="end" className="fill-[var(--an-muted)] text-[11px] font-semibold tabular-nums">
              {axis(v)}
            </text>
          </g>
        ))}
        {labels.map((l, i) =>
          i % every === 0 ? (
            // a label at the right edge grows leftwards so it isn't cut off
            <text key={`${l}-${i}`} x={x(i)} y={height - 6} textAnchor={x(i) > width - 30 ? 'end' : 'middle'} className="fill-[var(--an-muted)] text-[11px] font-semibold">
              {l}
            </text>
          ) : null,
        )}
        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={TOP} y2={height - BOTTOM} stroke="var(--an-axis)" />}

        {kind === 'columns'
          ? series.map((s, k) =>
              s.values.map((v, i) => {
                if (!v) return null;
                const left = x(i) - (series.length * (bar + 2) - 2) / 2 + k * (bar + 2);
                const top = Math.min(y(v), y(0));
                const tall = Math.max(1, Math.abs(y(v) - y(0)));
                const r = Math.min(4, bar / 2, tall);
                // rounded at the data end, square on the baseline
                const d =
                  v > 0
                    ? `M${left},${y(0)}V${top + r}Q${left},${top} ${left + r},${top}H${left + bar - r}Q${left + bar},${top} ${left + bar},${top + r}V${y(0)}Z`
                    : `M${left},${y(0)}V${top + tall - r}Q${left},${top + tall} ${left + r},${top + tall}H${left + bar - r}Q${left + bar},${top + tall} ${left + bar},${top + tall - r}V${y(0)}Z`;
                return (
                  <motion.path
                    key={`${s.name}-${i}`}
                    d={d}
                    fill={s.color}
                    opacity={hover === null || hover === i ? 1 : 0.55}
                    initial={{ scaleY: 0 }}
                    animate={{ scaleY: 1 }}
                    transition={{ duration: 0.5, ease, delay: Math.min(i * 0.02, 0.3) }}
                    style={{ originY: v > 0 ? 1 : 0, transformBox: 'fill-box' }}
                  />
                );
              }),
            )
          : series.map((s, k) => {
              const points = s.values.map((v, i) => `${x(i)},${y(v)}`).join(' ');
              return (
                <g key={s.name}>
                  {k === 0 && n > 1 && <polygon points={`${x(0)},${y(0)} ${points} ${x(n - 1)},${y(0)}`} fill={s.color} opacity={0.12} />}
                  <motion.polyline
                    points={points}
                    fill="none"
                    stroke={s.color}
                    strokeWidth={2}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    strokeDasharray={s.muted ? '6 5' : undefined}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.6, ease }}
                  />
                  {s.values.map((v, i) =>
                    hover === i || n === 1 || (k === 0 && i === n - 1) ? <circle key={i} cx={x(i)} cy={y(v)} r={4.5} fill={s.color} stroke="var(--an-card)" strokeWidth={2} /> : null,
                  )}
                </g>
              );
            })}
      </svg>
      {hover !== null && <Tooltip x={x(hover)} width={width} title={titles[hover] ?? ''} rows={series.map((s) => ({ name: s.name, value: format(s.values[hover] ?? 0), color: s.color }))} />}
    </div>
  );
}

export function Sparkline({ values, color }: { values: number[]; color: string }) {
  if (values.length < 2 || values.every((v) => v === 0)) return <div className="h-9" />;
  const min = Math.min(0, ...values);
  const span = Math.max(...values, 0) - min || 1;
  const points = values.map((v, i) => `${(i / (values.length - 1)) * 116 + 2},${34 - ((v - min) / span) * 30}`);
  const [endX, endY] = points.at(-1)!.split(',');
  return (
    <svg viewBox="0 0 120 36" preserveAspectRatio="none" aria-hidden="true" className="h-9 w-full">
      <polygon points={`2,34 ${points.join(' ')} 118,34`} fill={color} opacity={0.12} />
      <polyline points={points.join(' ')} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      <circle cx={endX} cy={endY} r={2.5} fill={color} />
    </svg>
  );
}

/** Ranked amounts as horizontal bars. Rows that can be opened are buttons. */
export function RankBars({
  rows,
  format,
  onSelect,
  color = 'var(--an-s1)',
}: {
  rows: { key: string; label: string; value: number; note?: string }[];
  format: (n: number) => string;
  onSelect?: (key: string) => void;
  color?: string;
}) {
  const max = Math.max(1, ...rows.map((r) => Math.abs(r.value)));
  return (
    <ul className="space-y-1.5">
      {rows.map((r, i) => {
        const body: ReactNode = (
          <>
            <span className="flex items-baseline justify-between gap-3">
              <span className="truncate text-[13.5px] font-bold text-[var(--an-ink)]">{r.label}</span>
              <span className="tabular shrink-0 text-[13.5px] font-extrabold text-[var(--an-ink)]">{format(r.value)}</span>
            </span>
            <span className="mt-1.5 block h-2 rounded-full bg-[var(--an-track)]">
              <motion.span
                className="block h-full rounded-full"
                style={{ background: color }}
                initial={{ width: 0 }}
                animate={{ width: `${Math.max(1.5, (Math.abs(r.value) / max) * 100)}%` }}
                transition={{ duration: 0.7, ease, delay: Math.min(i * 0.05, 0.3) }}
              />
            </span>
            {r.note && <span className="mt-1 block text-[11.5px] font-semibold text-[var(--an-muted)]">{r.note}</span>}
          </>
        );
        return (
          <li key={r.key}>
            {onSelect ? (
              <button type="button" onClick={() => onSelect(r.key)} title="See the records behind this" className="focus-ring block w-full rounded-xl px-2 py-2 text-left transition hover:bg-[var(--an-hover)]">
                {body}
              </button>
            ) : (
              <div className="px-2 py-2">{body}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Stages of one flow, each a share of the first. */
export function Funnel({ stages, format }: { stages: { label: string; count: number; value: number }[]; format: (n: number) => string }) {
  const first = Math.max(1, stages[0]?.count ?? 0);
  return (
    <ol className="space-y-3">
      {stages.map((s, i) => (
        <li key={s.label}>
          <div className="flex items-baseline justify-between gap-3 text-[13px]">
            <span className="font-bold text-[var(--an-ink)]">{s.label}</span>
            <span className="tabular font-semibold text-[var(--an-muted)]">
              <strong className="text-[var(--an-ink)]">{s.count}</strong> · {format(s.value)}
              {i > 0 && stages[0]!.count > 0 && ` · ${Math.round((s.count / first) * 100)}%`}
            </span>
          </div>
          <div className="mt-1.5 flex h-6 justify-center rounded-md bg-[var(--an-track)]">
            <motion.div
              className="h-full rounded-md bg-[var(--an-s1)]"
              initial={{ width: 0 }}
              animate={{ width: `${(s.count / first) * 100}%` }}
              transition={{ duration: 0.7, ease, delay: i * 0.1 }}
            />
          </div>
        </li>
      ))}
    </ol>
  );
}

/** One total split into ordered parts, darkest for the most serious. */
export function SplitBar({ parts, format }: { parts: { label: string; value: number }[]; format: (n: number) => string }) {
  const total = parts.reduce((s, p) => s + p.value, 0);
  return (
    <div>
      <div className="flex h-7 gap-[2px] overflow-hidden rounded-md bg-[var(--an-track)]">
        {parts.map((p, i) =>
          p.value > 0 ? (
            <motion.div key={p.label} title={`${p.label}: ${format(p.value)}`} style={{ background: `var(--an-age-${i + 1})` }} initial={{ width: 0 }} animate={{ width: `${(p.value / total) * 100}%` }} transition={{ duration: 0.7, ease }} />
          ) : null,
        )}
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {parts.map((p, i) => (
          <div key={p.label}>
            <dt className="flex items-center gap-2 text-[11.5px] font-bold text-[var(--an-muted)]">
              <span aria-hidden="true" className="size-2.5 rounded-sm" style={{ background: `var(--an-age-${i + 1})` }} />
              {p.label}
            </dt>
            <dd className="tabular text-[15px] font-extrabold text-[var(--an-ink)]">{format(p.value)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
