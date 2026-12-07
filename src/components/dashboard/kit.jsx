import React, { useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Minus, Table2, BarChart3 } from 'lucide-react';
import { fmt } from '../../lib/dashboard/analytics';

/** Palette catégorielle (ordre fixe, validé daltonisme) — jamais recyclée. */
export const SERIES = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];
export const BRAND = 'hsl(var(--primary))';
export const GRID = 'hsl(var(--border))';
export const AXIS = { fontSize: 12, fill: 'hsl(var(--muted-foreground))' };
export const SURFACE = 'hsl(var(--card))';

/** Infobulle commune aux graphiques recharts. */
export function ChartTooltip({ active, payload, label, unit = '', labelFormatter }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-lg">
      <p className="mb-1 font-medium text-foreground">{labelFormatter ? labelFormatter(label, payload) : label}</p>
      {payload.filter((p) => p.value !== null && p.value !== undefined).map((p) => (
        <div key={p.dataKey} className="flex items-center gap-2 text-muted-foreground">
          <span className="h-2 w-2 rounded-full" style={{ background: p.color || p.fill || p.stroke }} />
          <span>{p.name}</span>
          <span className="ml-auto pl-3 font-semibold tabular-nums text-foreground">{fmt(p.value, 1)}{unit}</span>
        </div>
      ))}
    </div>
  );
}

export function Legend({ items }) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {items.map((i) => (
        <span key={i.label} className="inline-flex items-center gap-1.5">
          <span className={i.line ? 'h-0.5 w-3' : 'h-2.5 w-2.5 rounded-sm'} style={{ background: i.color }} />{i.label}
        </span>
      ))}
    </div>
  );
}

/** Variation vs période précédente, avec icône (jamais la couleur seule). */
export function Delta({ value, suffix = 'vs période précédente' }) {
  if (value === null || value === undefined) return null;
  const Icon = value > 0 ? ArrowUpRight : value < 0 ? ArrowDownRight : Minus;
  const tone = value > 0 ? 'text-emerald-700' : value < 0 ? 'text-red-700' : 'text-muted-foreground';
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs font-medium ${tone}`}>
      <Icon className="h-3.5 w-3.5" />{value > 0 ? '+' : ''}{value} %<span className="ml-1 font-normal text-muted-foreground">{suffix}</span>
    </span>
  );
}

export function KpiTile({ label, value, hint, delta, icon: Icon, accent, onClick }) {
  const Comp = onClick ? 'button' : 'div';
  return (
    <Comp type={onClick ? 'button' : undefined} onClick={onClick}
      className={`flex flex-col rounded-2xl border bg-card p-4 text-left shadow-sm ${onClick ? 'transition hover:border-primary/40 hover:shadow-md' : ''}`}>
      <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
        {Icon && <span className="flex h-7 w-7 items-center justify-center rounded-lg" style={{ background: `${accent || '#6a4ce2'}1a`, color: accent || '#6a4ce2' }}><Icon className="h-4 w-4" /></span>}
        {label}
      </div>
      <div className="mt-2 truncate text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">{value}</div>
      {hint && <div className="mt-0.5 text-xs text-muted-foreground">{hint}</div>}
      {delta !== undefined && <div className="mt-1"><Delta value={delta} /></div>}
    </Comp>
  );
}

/**
 * Carte de graphique : titre, phrase d'explication, bascule « tableau » (accessibilité, export visuel).
 * `table` = { columns: [{key,label,format?}], rows: [...] }
 */
export function ChartCard({ title, subtitle, legend, table, children, className = '', action }) {
  const [asTable, setAsTable] = useState(false);
  return (
    <section className={`rounded-2xl border bg-card p-4 shadow-sm sm:p-5 ${className}`}>
      <header className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-semibold leading-tight">{title}</h3>
          {subtitle && <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>}
        </div>
        <div className="flex items-center gap-1">
          {action}
          {table && (
            <button type="button" onClick={() => setAsTable((x) => !x)} title={asTable ? 'Voir le graphique' : 'Voir les données'}
              className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label={asTable ? 'Voir le graphique' : 'Voir les données'}>
              {asTable ? <BarChart3 className="h-4 w-4" /> : <Table2 className="h-4 w-4" />}
            </button>
          )}
        </div>
      </header>
      {legend && !asTable && <div className="mb-2">{legend}</div>}
      {asTable && table ? <DataTable {...table} /> : children}
    </section>
  );
}

export function DataTable({ columns, rows, max = 400 }) {
  return (
    <div className="max-h-80 overflow-auto rounded-lg border">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-muted/80 backdrop-blur">
          <tr>{columns.map((c, i) => <th key={c.key} className={`px-3 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground ${i ? 'text-right' : 'text-left'}`}>{c.label}</th>)}</tr>
        </thead>
        <tbody className="divide-y">
          {rows.slice(0, max).map((r, ri) => (
            <tr key={ri} className="hover:bg-muted/40">
              {columns.map((c, i) => (
                <td key={c.key} className={`px-3 py-2 ${i ? 'text-right tabular-nums' : ''}`}>{c.format ? c.format(r[c.key], r) : (typeof r[c.key] === 'number' ? fmt(r[c.key], 1) : (r[c.key] ?? '—'))}</td>
              ))}
            </tr>
          ))}
          {rows.length === 0 && <tr><td colSpan={columns.length} className="px-3 py-6 text-center text-muted-foreground">Aucune donnée sur la période</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

export function Empty({ children = 'Aucune donnée sur la période choisie.' }) {
  return <div className="flex h-48 items-center justify-center rounded-xl border border-dashed text-sm text-muted-foreground">{children}</div>;
}

/** Barre de progression horizontale avec libellé (objectifs, taux). */
export function Meter({ value, max = 100, color = BRAND, label }) {
  const w = Math.max(0, Math.min(100, max ? (value / max) * 100 : 0));
  return (
    <div className="space-y-1">
      {label && <div className="flex justify-between text-xs text-muted-foreground">{label}</div>}
      <div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full" style={{ width: `${w}%`, background: color }} /></div>
    </div>
  );
}

export const Grid = ({ children, cols = 'lg:grid-cols-2' }) => <div className={`grid gap-4 ${cols}`}>{children}</div>;
