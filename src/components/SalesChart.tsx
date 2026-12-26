import { useState } from 'react';
import { longDate, shortDate } from '../lib/dates';
import { rupees } from '../lib/format';
import { useT } from '../lib/i18n';

export interface DaySales {
  date: string;
  total: number;
  bills: number;
}

const W = 760;
const H = 230;
const LEFT = 52;
const BOTTOM = 28;
const TOP = 26;
/** One series, one hue. Checked for contrast on white. */
const BAR = '#3a51d6';

/** Clean axis steps: 0, 2,000, 4,000 and so on. */
function ticks(max: number) {
  const raw = Math.max(max, 100) / 3;
  const base = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * base).find((s) => s >= raw)!;
  return Array.from({ length: Math.ceil(Math.max(max, 1) / step) + 1 }, (_, i) => i * step);
}

export function SalesChart({ days }: { days: DaySales[] }) {
  const { t } = useT();
  const [at, setAt] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const axis = ticks(Math.max(...days.map((d) => d.total)));
  const top = axis[axis.length - 1];
  const band = (W - LEFT) / days.length;
  const bar = Math.min(24, band - 8);
  const y = (v: number) => TOP + (H - TOP - BOTTOM) * (1 - v / top);
  const base = y(0);
  const peak = days.reduce((m, d, i) => (d.total > days[m].total ? i : m), 0);
  const last = days.length - 1;
  const seen = at === null ? null : days[at];

  return (
    <div className="stack tight">
      {table ? (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>{t('Day', 'Din')}</th>
                <th className="right">{t('Bills', 'Bills')}</th>
                <th className="right">{t('Sales', 'Sale')}</th>
              </tr>
            </thead>
            <tbody>
              {[...days].reverse().map((d) => (
                <tr key={d.date}>
                  <td>{longDate(d.date)}</td>
                  <td className="right num">{d.bills}</td>
                  <td className="right num">{rupees(d.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="chart" onPointerLeave={() => setAt(null)}>
          <svg
            viewBox={`0 0 ${W} ${H}`}
            role="group"
            aria-label={t('Sales per day, last 14 days, in rupees', 'Pichlay 14 din ki rozana sale, rupay mein')}
          >
            {axis.map((v) => (
              <g key={v}>
                <line x1={LEFT} x2={W} y1={y(v)} y2={y(v)} stroke={v === 0 ? '#7d89a8' : '#dfe4ed'} strokeWidth="1" />
                <text x={LEFT - 8} y={y(v) + 4} textAnchor="end" fontSize="13" fill="#48527a" className="num">
                  {v.toLocaleString('en-PK')}
                </text>
              </g>
            ))}
            {days.map((d, i) => {
              const x = LEFT + band * i + (band - bar) / 2;
              const h = base - y(d.total);
              const r = Math.min(4, h);
              return (
                <g key={d.date}>
                  {h > 0 && (
                    <path
                      d={`M${x},${base} V${base - h + r} Q${x},${base - h} ${x + r},${base - h} H${x + bar - r} Q${x + bar},${base - h} ${x + bar},${base - h + r} V${base} Z`}
                      fill={BAR}
                      opacity={at === null || at === i ? 1 : 0.45}
                    />
                  )}
                  {(i === peak || i === last) && d.total > 0 && (
                    <text
                      x={x + bar / 2}
                      y={base - h - 8}
                      textAnchor="middle"
                      fontSize="13"
                      fontWeight="700"
                      fill="#131a3a"
                      className="num"
                    >
                      {d.total.toLocaleString('en-PK')}
                    </text>
                  )}
                  {(i % 2 === last % 2 || i === last) && (
                    <text x={x + bar / 2} y={H - 8} textAnchor="middle" fontSize="13" fill="#48527a">
                      {i === last ? t('Today', 'Aaj') : shortDate(d.date)}
                    </text>
                  )}
                  <rect
                    x={LEFT + band * i}
                    y={TOP}
                    width={band}
                    height={base - TOP}
                    fill="transparent"
                    tabIndex={0}
                    role="img"
                    aria-label={t(
                      `${longDate(d.date)}: ${rupees(d.total)}, ${d.bills} bills`,
                      `${longDate(d.date)}: ${rupees(d.total)}, ${d.bills} bill`,
                    )}
                    onPointerEnter={() => setAt(i)}
                    onPointerDown={() => setAt(i)}
                    onFocus={() => setAt(i)}
                    onBlur={() => setAt(null)}
                  />
                </g>
              );
            })}
          </svg>
          {seen && at !== null && (
            <div
              className="tip"
              style={{
                left: `${Math.min(88, Math.max(12, ((LEFT + band * (at + 0.5)) / W) * 100))}%`,
                top: `${((y(seen.total) - 10) / H) * 100}%`,
              }}
            >
              <strong className="num">{rupees(seen.total)}</strong>
              <br />
              {shortDate(seen.date)}, {seen.bills} {t(seen.bills === 1 ? 'bill' : 'bills', 'bill')}
            </div>
          )}
        </div>
      )}
      <div>
        <button type="button" className="btn quiet small edge" onClick={() => setTable((v) => !v)}>
          {table ? t('Show as a chart', 'Chart dikhayein') : t('Show as a table', 'Table dikhayein')}
        </button>
      </div>
    </div>
  );
}
