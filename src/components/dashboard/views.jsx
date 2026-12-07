import React, { useMemo } from 'react';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis, ComposedChart,
} from 'recharts';
import { Church, Flame, Heart, HeartHandshake, Sparkles, Star, TrendingUp, UserPlus, Users } from 'lucide-react';
import {
  AXIS, BRAND, ChartCard, ChartTooltip, DataTable, Empty, Grid, KpiTile, Legend, Meter, SERIES, SURFACE, GRID,
} from './kit';
import { LEVELS, LEVEL_STYLE } from '../../lib/discipolat';
import {
  accueilStats, compareVilles, delta, discipolatStats, evangelisationStats, fiStats, fmt, mpiStats, pct, promotionsStats, starsStats,
} from '../../lib/dashboard/analytics';

const H = 260;
const grid = <CartesianGrid vertical={false} stroke={GRID} strokeDasharray="3 3" />;
const xAxis = (key = 'label', props = {}) => <XAxis dataKey={key} tick={AXIS} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={12} {...props} />;
const yAxis = (props = {}) => <YAxis tick={AXIS} tickLine={false} axisLine={false} width={44} allowDecimals={false} {...props} />;
const cursor = { fill: 'hsl(var(--muted))', opacity: 0.6 };
const levelLegend = <Legend items={LEVELS.map((l) => ({ label: l, color: LEVEL_STYLE[l].color }))} />;
const levelColumns = LEVELS.map((l) => ({ key: l, label: l }));

/** Barres horizontales simples (canaux, âges, départements…) — une seule série, libellés directs. */
function HBars({ rows, color = BRAND, unit = '' }) {
  const total = rows.reduce((s, r) => s + r.value, 0);
  const max = Math.max(...rows.map((r) => r.value), 1);
  if (!rows.length) return <Empty />;
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.name} className="group" title={`${r.name} : ${fmt(r.value)}${unit}`}>
          <div className="mb-1 flex justify-between gap-2 text-sm">
            <span className="truncate">{r.name}</span>
            <span className="shrink-0 tabular-nums text-muted-foreground"><span className="font-semibold text-foreground">{fmt(r.value)}</span>{unit}{total ? ` · ${pct(r.value, total)} %` : ''}</span>
          </div>
          <div className="h-2 rounded-full bg-muted"><div className="h-full rounded-full transition-all group-hover:opacity-80" style={{ width: `${(r.value / max) * 100}%`, background: color }} /></div>
        </li>
      ))}
    </ul>
  );
}

/** Barres empilées par niveau de discipolat (Confirmé → Non classé), 2 px d'écart entre segments. */
function LevelStack({ rows, xKey = 'label', height = H, layout = 'horizontal' }) {
  if (!rows.some((r) => LEVELS.some((l) => r[l]))) return <Empty />;
  const vertical = layout === 'vertical';
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={rows} layout={layout} margin={{ top: 4, right: 8, left: vertical ? 8 : 0, bottom: 0 }} barCategoryGap="22%">
        {vertical ? <CartesianGrid horizontal={false} stroke={GRID} strokeDasharray="3 3" /> : grid}
        {vertical ? <XAxis type="number" tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} /> : xAxis(xKey, { interval: 'preserveStartEnd', minTickGap: 4 })}
        {vertical ? <YAxis type="category" dataKey={xKey} tick={AXIS} tickLine={false} axisLine={false} width={120} /> : yAxis()}
        <Tooltip cursor={cursor} content={<ChartTooltip />} />
        {LEVELS.map((l, i) => (
          <Bar key={l} dataKey={l} name={l} stackId="n" fill={LEVEL_STYLE[l].color} stroke={SURFACE} strokeWidth={2}
            radius={i === LEVELS.length - 1 ? (vertical ? [0, 4, 4, 0] : [4, 4, 0, 0]) : 0} maxBarSize={44} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}

function LevelDonutLike({ totals }) {
  const total = LEVELS.reduce((s, l) => s + (totals[l] || 0), 0);
  return (
    <div className="space-y-3">
      <div className="flex h-4 gap-[2px] overflow-hidden rounded-full" role="img" aria-label={LEVELS.map((l) => `${l} ${totals[l]}`).join(', ')}>
        {total ? LEVELS.filter((l) => totals[l]).map((l) => <div key={l} style={{ width: `${(totals[l] / total) * 100}%`, background: LEVEL_STYLE[l].color }} title={`${l} : ${totals[l]}`} />) : <div className="w-full bg-muted" />}
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {LEVELS.map((l) => (
          <div key={l} className="rounded-xl bg-muted/50 p-3">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground"><span className="h-2 w-2 rounded-full" style={{ background: LEVEL_STYLE[l].color }} />{l}</div>
            <div className="mt-0.5 text-xl font-semibold tabular-nums">{fmt(totals[l] || 0)}</div>
            <div className="text-xs text-muted-foreground">{pct(totals[l] || 0, total)} %</div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* =============================================================== ACCUEIL */
export function AccueilView({ data, range, ville }) {
  const a = useMemo(() => accueilStats(data, range, ville), [data, range, ville]);
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiTile icon={UserPlus} accent={SERIES[0]} label="Personnes accueillies" value={fmt(a.total)} delta={delta(a.total, a.totalPrev)} />
        <KpiTile icon={Sparkles} accent={SERIES[1]} label="Nouveaux convertis" value={fmt(a.convertis)} hint={`${pct(a.convertis, a.total)} % des arrivées`} delta={delta(a.convertis, a.convertisPrev)} />
        <KpiTile icon={Church} accent={SERIES[6]} label="Fidèles en moyenne / dimanche" value={fmt(a.moyenneFideles)} hint={`${a.nbDimanches} dimanche${a.nbDimanches > 1 ? 's' : ''} saisi${a.nbDimanches > 1 ? 's' : ''}`} delta={delta(a.moyenneFideles, a.moyenneFidelesPrev)} />
        <KpiTile icon={TrendingUp} accent={SERIES[5]} label="Record de fréquentation" value={a.record ? fmt(a.record.fideles) : '—'} hint={a.record ? `le ${new Date(a.record.date).toLocaleDateString('fr-FR')}` : 'Aucun culte saisi'} />
      </div>

      <Grid>
        <ChartCard title="Fréquentation des cultes" subtitle="Fidèles par dimanche (tous les cultes de la date additionnés)"
          legend={<Legend items={[{ label: 'Fidèles', color: SERIES[0] }, { label: 'Moyenne de la période', color: 'hsl(var(--muted-foreground))', line: true }]} />}
          table={{ columns: [{ key: 'date', label: 'Date', format: (d) => new Date(d).toLocaleDateString('fr-FR') }, { key: 'fideles', label: 'Fidèles' }, { key: 'adultes', label: 'Adultes' }, { key: 'enfants', label: 'Enfants' }, { key: 'stars', label: 'Stars' }], rows: a.dimanches }}>
          {a.dimanches.length ? (
            <ResponsiveContainer width="100%" height={H}>
              <AreaChart data={a.dimanches} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <defs><linearGradient id="gFid" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={SERIES[0]} stopOpacity={0.25} /><stop offset="100%" stopColor={SERIES[0]} stopOpacity={0} /></linearGradient></defs>
                {grid}{xAxis()}{yAxis()}
                <Tooltip content={<ChartTooltip />} />
                <ReferenceLine y={a.moyenneFideles} stroke="hsl(var(--muted-foreground))" strokeDasharray="4 4" />
                <Area type="monotone" dataKey="fideles" name="Fidèles" stroke={SERIES[0]} strokeWidth={2} fill="url(#gFid)" activeDot={{ r: 5, strokeWidth: 2, stroke: SURFACE }} />
              </AreaChart>
            </ResponsiveContainer>
          ) : <Empty>Aucune statistique de culte saisie sur la période.</Empty>}
        </ChartCard>

        <ChartCard title="Composition moyenne d'un dimanche" subtitle="Moyennes par dimanche sur la période">
          {a.nbDimanches ? (
            <div className="space-y-4 pt-2">
              {[{ l: 'Fidèles', v: a.moyenneFideles, c: SERIES[0] }, { l: 'Enfants', v: a.moyenneEnfants, c: SERIES[2] }, { l: 'Stars (serviteurs)', v: a.moyenneStars, c: SERIES[6] }].map((x) => (
                <Meter key={x.l} value={x.v} max={Math.max(a.moyenneFideles, 1)} color={x.c} label={<><span>{x.l}</span><span className="font-semibold tabular-nums text-foreground">{fmt(x.v)}</span></>} />
              ))}
              <div className="pt-2">
                <p className="mb-2 text-xs font-medium text-muted-foreground">Moyenne de fidèles par type de culte</p>
                <DataTable columns={[{ key: 'name', label: 'Culte' }, { key: 'n', label: 'Cultes' }, { key: 'moyenne', label: 'Fidèles moy.' }]} rows={a.parType} />
              </div>
            </div>
          ) : <Empty>Aucune statistique de culte saisie sur la période.</Empty>}
        </ChartCard>

        <ChartCard title="Arrivées par mois" subtitle="Nouveaux arrivants, nouveaux convertis et personnes de passage"
          legend={<Legend items={[{ label: 'Nouveaux arrivants', color: SERIES[0] }, { label: 'Nouveaux convertis', color: SERIES[1] }, { label: 'De passage', color: SERIES[2] }]} />}
          table={{ columns: [{ key: 'label', label: 'Mois' }, { key: 'arrivants', label: 'Arrivants' }, { key: 'convertis', label: 'Convertis' }, { key: 'passage', label: 'Passage' }, { key: 'total', label: 'Total' }], rows: a.byMonth }}>
          <ResponsiveContainer width="100%" height={H}>
            <BarChart data={a.byMonth} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barCategoryGap="20%">
              {grid}{xAxis()}{yAxis()}
              <Tooltip cursor={cursor} content={<ChartTooltip />} />
              <Bar dataKey="arrivants" name="Nouveaux arrivants" stackId="a" fill={SERIES[0]} stroke={SURFACE} strokeWidth={2} maxBarSize={36} />
              <Bar dataKey="convertis" name="Nouveaux convertis" stackId="a" fill={SERIES[1]} stroke={SURFACE} strokeWidth={2} maxBarSize={36} />
              <Bar dataKey="passage" name="De passage" stackId="a" fill={SERIES[2]} stroke={SURFACE} strokeWidth={2} radius={[4, 4, 0, 0]} maxBarSize={36} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Fréquentation moyenne par mois" subtitle="Fidèles en moyenne par dimanche, mois par mois"
          table={{ columns: [{ key: 'label', label: 'Mois' }, { key: 'dimanches', label: 'Dimanches' }, { key: 'moyenne', label: 'Moyenne' }], rows: a.cultesParMois }}>
          {a.nbDimanches ? (
            <ResponsiveContainer width="100%" height={H}>
              <LineChart data={a.cultesParMois} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                {grid}{xAxis()}{yAxis()}
                <Tooltip content={<ChartTooltip />} />
                <Line type="monotone" dataKey="moyenne" name="Fidèles / dimanche" stroke={SERIES[6]} strokeWidth={2} connectNulls dot={{ r: 4, strokeWidth: 2, stroke: SURFACE, fill: SERIES[6] }} activeDot={{ r: 6 }} />
              </LineChart>
            </ResponsiveContainer>
          ) : <Empty>Aucune statistique de culte saisie sur la période.</Empty>}
        </ChartCard>

        <ChartCard title="Comment ont-ils connu ICC ?" subtitle="Canal d'arrivée des personnes accueillies"><HBars rows={a.canaux} color={SERIES[0]} /></ChartCard>
        <ChartCard title="Tranches d'âge" subtitle="Personnes accueillies sur la période"><HBars rows={a.ages} color={SERIES[1]} /></ChartCard>
      </Grid>
    </div>
  );
}

/* ============================================================ PROMOTIONS */
export function PromotionsView({ data, ville }) {
  const p = useMemo(() => promotionsStats(data, ville), [data, ville]);
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiTile icon={Users} accent={SERIES[0]} label="Personnes suivies" value={fmt(p.total)} hint="dans les 12 promotions" />
        <KpiTile icon={Sparkles} accent={LEVEL_STYLE['Confirmé'].color} label="Confirmés" value={fmt(p.totals['Confirmé'])} hint={`${p.tauxConfirmes} % des personnes suivies`} />
        <KpiTile icon={TrendingUp} accent={SERIES[6]} label="Personnes évaluées" value={`${p.tauxClasses} %`} hint={`${fmt(p.classes)} ont un niveau (KPI ou manuel)`} />
        <KpiTile icon={Star} accent={SERIES[3]} label="Meilleure promo" value={p.best ? p.best.nom : '—'} hint={p.best ? `${p.best.tauxConfirmes} % de confirmés` : 'au moins 3 personnes'} />
      </div>
      <ChartCard title="Niveau de discipolat global" subtitle="Toutes promotions confondues"><LevelDonutLike totals={p.totals} /></ChartCard>
      <ChartCard title="Niveau de discipolat par promotion" subtitle="Effectif de chaque promotion, réparti par niveau" legend={levelLegend}
        table={{ columns: [{ key: 'nom', label: 'Promo' }, { key: 'total', label: 'Effectif' }, ...levelColumns, { key: 'tauxConfirmes', label: '% confirmés', format: (v) => `${v} %` }], rows: p.promos }}>
        <LevelStack rows={p.promos} height={300} />
      </ChartCard>
    </div>
  );
}

/* ============================================================ DISCIPOLAT */
export function DiscipolatView({ data, range, ville }) {
  const d = useMemo(() => discipolatStats(data, range, ville), [data, range, ville]);
  const rows = d.familles.map((f) => ({ ...f, label: f.nom, ...f.niveaux }));
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiTile icon={HeartHandshake} accent={SERIES[6]} label="Familles de disciples" value={fmt(d.nbFamilles)} hint={`${d.nbGroupes} groupes · ${d.nbPromos} promos rattachées`} />
        <KpiTile icon={Users} accent={SERIES[0]} label="Disciples suivis" value={fmt(d.effectif)} />
        <KpiTile icon={Sparkles} accent={LEVEL_STYLE['Confirmé'].color} label="Confirmés" value={fmt(d.confirmes)} hint={`${d.tauxConfirmes} % des disciples`} />
        <KpiTile icon={Church} accent={SERIES[2]} label="Présence moyenne au culte" value={fmt(d.moyennePresence)} hint={d.serie.length ? `${d.tauxPresence} % de l'effectif · ${d.serie.length} culte${d.serie.length > 1 ? 's' : ''} pointé${d.serie.length > 1 ? 's' : ''}` : 'Aucune présence pointée'} />
      </div>
      <Grid>
        <ChartCard title="Niveau des disciples" subtitle="Toutes familles confondues"><LevelDonutLike totals={d.totals} /></ChartCard>
        <ChartCard title="Présence au culte" subtitle="Disciples présents à chaque culte pointé"
          table={{ columns: [{ key: 'date', label: 'Date', format: (x) => new Date(x).toLocaleDateString('fr-FR') }, { key: 'presents', label: 'Présents' }], rows: d.serie }}>
          {d.serie.length ? (
            <ResponsiveContainer width="100%" height={H}>
              <BarChart data={d.serie} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                {grid}{xAxis()}{yAxis()}
                <Tooltip cursor={cursor} content={<ChartTooltip />} />
                <ReferenceLine y={d.moyennePresence} stroke="hsl(var(--muted-foreground))" strokeDasharray="4 4" />
                <Bar dataKey="presents" name="Présents" fill={SERIES[2]} radius={[4, 4, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          ) : <Empty>Aucune présence au culte pointée sur la période.</Empty>}
        </ChartCard>
      </Grid>
      <ChartCard title="Niveau par famille de disciples" subtitle="Effectif de chaque famille, réparti par niveau" legend={levelLegend}>
        <LevelStack rows={rows} layout="vertical" height={Math.max(200, rows.length * 44)} />
      </ChartCard>
      <ChartCard title="Détail par famille" subtitle="Présence moyenne = disciples présents par culte pointé ; objectif = objectif de présence saisi">
        <DataTable columns={[
          { key: 'nom', label: 'Famille', format: (v, r) => <span><span className="font-medium">{v}</span>{r.responsable ? <span className="block text-xs text-muted-foreground">{r.responsable}</span> : null}</span> },
          ...(!ville ? [{ key: 'ville', label: 'Ville' }] : []),
          { key: 'groupes', label: 'Groupes', format: (v, r) => `${v}${r.promos ? ` + ${r.promos} promo${r.promos > 1 ? 's' : ''}` : ''}` },
          { key: 'effectif', label: 'Effectif' },
          { key: 'confirmes', label: 'Confirmés', format: (v, r) => `${v} (${r.tauxConfirmes} %)` },
          { key: 'cultes', label: 'Cultes pointés' },
          { key: 'moyennePresence', label: 'Présence moy.', format: (v, r) => (r.cultes ? `${fmt(v, 1)} (${r.tauxPresence} %)` : '—') },
          { key: 'tauxObjectif', label: 'vs objectif', format: (v, r) => (v === null ? '—' : `${v} % de ${r.objectifMoyen}`) },
        ]} rows={d.familles} />
      </ChartCard>
    </div>
  );
}

/* ==================================================================== FI */
export function FIView({ data, range, ville }) {
  const f = useMemo(() => fiStats(data, range, ville), [data, range, ville]);
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiTile icon={Heart} accent={SERIES[1]} label="Familles d'Impact" value={fmt(f.nbFi)} hint={`${f.nbSecteurs} secteur${f.nbSecteurs > 1 ? 's' : ''} · ${fmt(f.pilotes)} pilotes`} />
        <KpiTile icon={Users} accent={SERIES[0]} label="Membres" value={fmt(f.membres)} hint={f.nbFi ? `${fmt(f.membres / f.nbFi, 1)} par FI en moyenne` : ''} />
        <KpiTile icon={Church} accent={SERIES[2]} label="Présents par réunion" value={fmt(f.moyenne, 1)} hint={`${fmt(f.reunions)} réunions sur la période`} />
        <KpiTile icon={TrendingUp} accent={SERIES[5]} label="FI actives" value={`${f.tauxActives} %`} hint={`${f.actives} FI ont au moins une réunion`} />
      </div>
      <Grid>
        <ChartCard title="Réunions et présence par mois" subtitle="Présents en moyenne par réunion de FI"
          table={{ columns: [{ key: 'label', label: 'Mois' }, { key: 'reunions', label: 'Réunions' }, { key: 'presents', label: 'Présences' }, { key: 'moyenne', label: 'Moy. / réunion' }], rows: f.parMois }}>
          {f.reunions ? (
            <ResponsiveContainer width="100%" height={H}>
              <LineChart data={f.parMois} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                {grid}{xAxis()}{yAxis({ allowDecimals: true })}
                <Tooltip content={<ChartTooltip />} />
                <Line type="monotone" dataKey="moyenne" name="Présents / réunion" stroke={SERIES[1]} strokeWidth={2} connectNulls dot={{ r: 4, strokeWidth: 2, stroke: SURFACE, fill: SERIES[1] }} />
              </LineChart>
            </ResponsiveContainer>
          ) : <Empty>Aucune réunion de FI enregistrée sur la période.</Empty>}
        </ChartCard>
        <ChartCard title="Membres par secteur" subtitle="Nombre de membres des FI de chaque secteur"
          table={{ columns: [{ key: 'name', label: 'Secteur' }, { key: 'fi', label: 'FI' }, { key: 'membres', label: 'Membres' }, { key: 'reunions', label: 'Réunions' }], rows: f.parSecteur }}>
          <HBars rows={f.parSecteur.map((s) => ({ name: `${s.name} (${s.fi} FI)`, value: s.membres }))} color={SERIES[1]} />
        </ChartCard>
      </Grid>
      <ChartCard title="Détail par Famille d'Impact" subtitle="Classement par présence moyenne">
        <DataTable columns={[
          { key: 'nom', label: 'FI' }, ...(!ville ? [{ key: 'ville', label: 'Ville' }] : []), { key: 'secteur', label: 'Secteur' },
          { key: 'membres', label: 'Membres' }, { key: 'pilotes', label: 'Pilotes' }, { key: 'reunions', label: 'Réunions' },
          { key: 'moyenne', label: 'Présents moy.', format: (v, r) => (r.reunions ? `${fmt(v, 1)}${r.membres ? ` (${r.taux} %)` : ''}` : '—') },
        ]} rows={f.rows} />
      </ChartCard>
    </div>
  );
}

/* ======================================================== ÉVANGÉLISATION */
export function EvangelisationView({ data, range, ville }) {
  const e = useMemo(() => evangelisationStats(data, range, ville), [data, range, ville]);
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiTile icon={Flame} accent={SERIES[7]} label="Sorties d'évangélisation" value={fmt(e.sorties)} delta={delta(e.sorties, e.sortiesPrev)} />
        <KpiTile icon={Users} accent={SERIES[0]} label="Personnes évangélisées" value={fmt(e.evangelises)} delta={delta(e.evangelises, e.evangelisesPrev)} />
        <KpiTile icon={Sparkles} accent={SERIES[5]} label="Nouvelles naissances" value={fmt(e.naissances)} hint={`${e.tauxConversion} % des personnes évangélisées`} delta={delta(e.naissances, e.naissancesPrev)} />
        <KpiTile icon={HeartHandshake} accent={SERIES[6]} label="Gagneurs d'âmes mobilisés" value={fmt(e.gagneurs)} hint={e.sorties ? `${fmt(e.gagneurs / e.sorties, 1)} par sortie` : ''} />
      </div>
      <Grid>
        <ChartCard title="Personnes évangélisées par mois" legend={<Legend items={[{ label: 'Évangélisées', color: SERIES[0] }, { label: 'Nouvelles naissances', color: SERIES[5] }]} />}
          table={{ columns: [{ key: 'label', label: 'Mois' }, { key: 'sorties', label: 'Sorties' }, { key: 'evangelises', label: 'Évangélisées' }, { key: 'naissances', label: 'Naissances' }, { key: 'gagneurs', label: 'Gagneurs' }], rows: e.parMois }}>
          {e.sorties ? (
            <ResponsiveContainer width="100%" height={H}>
              <ComposedChart data={e.parMois} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                {grid}{xAxis()}{yAxis()}
                <Tooltip cursor={cursor} content={<ChartTooltip />} />
                <Bar dataKey="evangelises" name="Évangélisées" fill={SERIES[0]} radius={[4, 4, 0, 0]} maxBarSize={32} />
                <Line type="monotone" dataKey="naissances" name="Nouvelles naissances" stroke={SERIES[5]} strokeWidth={2} dot={{ r: 4, strokeWidth: 2, stroke: SURFACE, fill: SERIES[5] }} />
              </ComposedChart>
            </ResponsiveContainer>
          ) : <Empty>Aucune sortie d'évangélisation sur la période.</Empty>}
        </ChartCard>
        <ChartCard title="Qui évangélise ?" subtitle="Personnes évangélisées par type de sortie"><HBars rows={e.parType.map((t) => ({ name: `${t.name} (${t.sorties} sorties)`, value: t.evangelises }))} color={SERIES[0]} /></ChartCard>
      </Grid>
      <ChartCard title="Classement des groupes" subtitle="Églises, bergeries et FI qui ont évangélisé sur la période">
        <DataTable columns={[{ key: 'name', label: 'Groupe' }, { key: 'sorties', label: 'Sorties' }, { key: 'gagneurs', label: 'Gagneurs' }, { key: 'evangelises', label: 'Évangélisées' }, { key: 'naissances', label: 'Naissances' }]} rows={e.parGroupe} />
      </ChartCard>
    </div>
  );
}

/* =================================================================== MPI */
export function MPIView({ data, range, ville }) {
  const m = useMemo(() => mpiStats(data, range, ville), [data, range, ville]);
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiTile icon={Flame} accent={SERIES[6]} label="Heures de prière" value={fmt(m.total, 1)} hint={`${m.moisSaisis} mois saisi${m.moisSaisis > 1 ? 's' : ''}`} />
        <KpiTile icon={TrendingUp} accent={SERIES[5]} label="Objectif atteint" value={`${m.tauxObjectif} %`} hint={`objectif ${fmt(m.objectif)} h sur les mois saisis`} />
        <KpiTile icon={Church} accent={SERIES[0]} label="Tour de prière" value={`${fmt(m.tour, 1)} h`} hint={`${m.tauxTour} % de l'objectif`} />
        <KpiTile icon={Heart} accent={SERIES[1]} label="Chaîne de prière" value={`${fmt(m.chaine, 1)} h`} hint={`${m.tauxChaine} % de l'objectif`} />
      </div>
      <Grid>
        <ChartCard title="Tour de prière par mois" subtitle={`Objectif ≈ ${fmt(m.objTourMois, 1)} h / mois (6 h 15 par week-end)`}
          table={{ columns: [{ key: 'label', label: 'Mois' }, { key: 'tour', label: 'Tour (h)' }, { key: 'chaine', label: 'Chaîne (h)' }], rows: m.parMois }}>
          {m.moisSaisis ? (
            <ResponsiveContainer width="100%" height={H}>
              <BarChart data={m.parMois} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                {grid}{xAxis()}{yAxis()}
                <Tooltip cursor={cursor} content={<ChartTooltip unit=" h" />} />
                <ReferenceLine y={m.objTourMois} stroke={SERIES[7]} strokeDasharray="4 4" label={{ value: 'objectif', position: 'insideTopRight', fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} />
                <Bar dataKey="tour" name="Tour" fill={SERIES[0]} radius={[4, 4, 0, 0]} maxBarSize={32} />
              </BarChart>
            </ResponsiveContainer>
          ) : <Empty>Aucune statistique de prière saisie sur la période.</Empty>}
        </ChartCard>
        <ChartCard title="Chaîne de prière par mois" subtitle={`Objectif ≈ ${fmt(m.objChaineMois)} h / mois (24 h par week-end)`}>
          {m.moisSaisis ? (
            <ResponsiveContainer width="100%" height={H}>
              <BarChart data={m.parMois} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                {grid}{xAxis()}{yAxis()}
                <Tooltip cursor={cursor} content={<ChartTooltip unit=" h" />} />
                <ReferenceLine y={m.objChaineMois} stroke={SERIES[7]} strokeDasharray="4 4" label={{ value: 'objectif', position: 'insideTopRight', fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} />
                <Bar dataKey="chaine" name="Chaîne" fill={SERIES[1]} radius={[4, 4, 0, 0]} maxBarSize={32} />
              </BarChart>
            </ResponsiveContainer>
          ) : <Empty>Aucune statistique de prière saisie sur la période.</Empty>}
        </ChartCard>
      </Grid>
    </div>
  );
}

/* ================================================================= STARS */
export function StarsView({ data, ville }) {
  const s = useMemo(() => starsStats(data, ville), [data, ville]);
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiTile icon={Star} accent={SERIES[3]} label="Stars actives" value={fmt(s.actifs)} hint={`${s.inactifs} non actives`} />
        <KpiTile icon={Users} accent={SERIES[0]} label="Départements" value={fmt(s.parDepartement.length)} />
        <KpiTile icon={HeartHandshake} accent={SERIES[6]} label="Dans plusieurs départements" value={fmt(s.multi)} hint={`${pct(s.multi, s.actifs)} % des stars actives`} />
        <KpiTile icon={Sparkles} accent={SERIES[4]} label="Anniversaires ce mois-ci" value={fmt(s.anniversairesMois)} />
      </div>
      <Grid>
        <ChartCard title="Stars actives par département" subtitle="Une star présente dans 2 départements compte dans les deux"
          table={{ columns: [{ key: 'name', label: 'Département' }, { key: 'value', label: 'Stars' }], rows: s.parDepartement }}>
          <HBars rows={s.parDepartement.slice(0, 15)} color={SERIES[3]} />
        </ChartCard>
        <ChartCard title="Anniversaires par mois" subtitle="Stars actives">
          <ResponsiveContainer width="100%" height={H}>
            <BarChart data={s.parMoisNaissance} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              {grid}{xAxis('name', { interval: 0 })}{yAxis()}
              <Tooltip cursor={cursor} content={<ChartTooltip />} />
              <Bar dataKey="value" name="Anniversaires" fill={SERIES[4]} radius={[4, 4, 0, 0]} maxBarSize={28} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </Grid>
    </div>
  );
}

/* ======================================================== VUE D'ENSEMBLE */
export function OverviewView({ data, range, ville, onOpen }) {
  const a = useMemo(() => accueilStats(data, range, ville), [data, range, ville]);
  const p = useMemo(() => promotionsStats(data, ville), [data, ville]);
  const d = useMemo(() => discipolatStats(data, range, ville), [data, range, ville]);
  const f = useMemo(() => fiStats(data, range, ville), [data, range, ville]);
  const e = useMemo(() => evangelisationStats(data, range, ville), [data, range, ville]);
  const m = useMemo(() => mpiStats(data, range, ville), [data, range, ville]);
  const s = useMemo(() => starsStats(data, ville), [data, ville]);
  const villes = useMemo(() => (ville ? [] : compareVilles(data, range)), [data, range, ville]);
  const totals = {};
  LEVELS.forEach((l) => { totals[l] = (p.totals[l] || 0) + (d.totals[l] || 0); });

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
        <KpiTile onClick={() => onOpen('accueil')} icon={Church} accent={SERIES[6]} label="Fidèles / dimanche" value={fmt(a.moyenneFideles)} delta={delta(a.moyenneFideles, a.moyenneFidelesPrev)} />
        <KpiTile onClick={() => onOpen('accueil')} icon={UserPlus} accent={SERIES[0]} label="Personnes accueillies" value={fmt(a.total)} hint={`dont ${a.convertis} nouveaux convertis`} delta={delta(a.total, a.totalPrev)} />
        <KpiTile onClick={() => onOpen('promotions')} icon={Users} accent={SERIES[2]} label="Suivis en promotion" value={fmt(p.total)} hint={`${p.totals['Confirmé']} confirmés (${p.tauxConfirmes} %)`} />
        <KpiTile onClick={() => onOpen('discipolat')} icon={HeartHandshake} accent={LEVEL_STYLE['Confirmé'].color} label="Disciples (familles)" value={fmt(d.effectif)} hint={`${d.confirmes} confirmés · présence ${d.tauxPresence} %`} />
        <KpiTile onClick={() => onOpen('fi')} icon={Heart} accent={SERIES[1]} label="Familles d'Impact" value={fmt(f.nbFi)} hint={`${fmt(f.membres)} membres · ${fmt(f.moyenne, 1)} présents / réunion`} />
        <KpiTile onClick={() => onOpen('evangelisation')} icon={Flame} accent={SERIES[7]} label="Personnes évangélisées" value={fmt(e.evangelises)} hint={`${e.naissances} nouvelles naissances`} delta={delta(e.evangelises, e.evangelisesPrev)} />
        <KpiTile onClick={() => onOpen('mpi')} icon={Sparkles} accent={SERIES[6]} label="Heures de prière" value={fmt(m.total, 1)} hint={`${m.tauxObjectif} % de l'objectif`} />
        <KpiTile onClick={() => onOpen('stars')} icon={Star} accent={SERIES[3]} label="Stars actives" value={fmt(s.actifs)} hint={`${s.parDepartement.length} départements`} />
      </div>

      <Grid>
        <ChartCard title="Fréquentation des cultes" subtitle="Fidèles par dimanche"
          table={{ columns: [{ key: 'date', label: 'Date', format: (x) => new Date(x).toLocaleDateString('fr-FR') }, { key: 'fideles', label: 'Fidèles' }], rows: a.dimanches }}>
          {a.dimanches.length ? (
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={a.dimanches} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <defs><linearGradient id="gOv" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={SERIES[6]} stopOpacity={0.25} /><stop offset="100%" stopColor={SERIES[6]} stopOpacity={0} /></linearGradient></defs>
                {grid}{xAxis()}{yAxis()}
                <Tooltip content={<ChartTooltip />} />
                <Area type="monotone" dataKey="fideles" name="Fidèles" stroke={SERIES[6]} strokeWidth={2} fill="url(#gOv)" />
              </AreaChart>
            </ResponsiveContainer>
          ) : <Empty>Aucune statistique de culte saisie.</Empty>}
        </ChartCard>
        <ChartCard title="Arrivées par mois" subtitle="Toutes catégories"
          table={{ columns: [{ key: 'label', label: 'Mois' }, { key: 'total', label: 'Arrivées' }, { key: 'convertis', label: 'Convertis' }], rows: a.byMonth }}>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={a.byMonth} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              {grid}{xAxis()}{yAxis()}
              <Tooltip cursor={cursor} content={<ChartTooltip />} />
              <Bar dataKey="total" name="Arrivées" fill={SERIES[0]} radius={[4, 4, 0, 0]} maxBarSize={32} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </Grid>

      <ChartCard title="Maturité spirituelle" subtitle="Promotions + familles de disciples, par niveau de discipolat"><LevelDonutLike totals={totals} /></ChartCard>

      {!ville && villes.length > 0 && (
        <ChartCard title="Comparaison des églises" subtitle="Chiffres de la période pour chaque ville">
          <DataTable columns={[
            { key: 'ville', label: 'Ville' }, { key: 'moyenneFideles', label: 'Fidèles / dim.' }, { key: 'arrivees', label: 'Arrivées' },
            { key: 'convertis', label: 'Convertis' }, { key: 'disciples', label: 'Suivis' }, { key: 'confirmes', label: 'Confirmés' },
            { key: 'fi', label: 'FI' }, { key: 'membresFi', label: 'Membres FI' }, { key: 'evangelises', label: 'Évangélisés' }, { key: 'naissances', label: 'Naissances' },
          ]} rows={villes} />
        </ChartCard>
      )}
    </div>
  );
}
