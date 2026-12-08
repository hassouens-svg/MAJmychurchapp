import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { Activity, AlertTriangle, Bug, LogIn, MousePointerClick, PencilLine, RefreshCw, ScrollText, Users } from 'lucide-react';
import AppShell from '../components/AppShell';
import { Button } from '../components/ui/button';
import {
  AXIS, BRAND, ChartCard, ChartTooltip, DataTable, Empty, Grid, KpiTile, Meter,
} from '../components/dashboard/kit';

const API = import.meta.env.VITE_BACKEND_URL || '';
const PERIODES = [[7, '7 jours'], [30, '30 jours'], [90, '90 jours'], [180, '180 jours']];
const jourCourt = (d) => new Date(`${d}T12:00:00`).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' });
const LIBELLE_ERREUR = { erreur_client: "Erreur dans l'application", erreur_serveur: 'Erreur du serveur' };

function Classement({ lignes, total, vide }) {
  if (!lignes.length) return <Empty>{vide}</Empty>;
  return (
    <div className="space-y-3">
      {lignes.map(([nom, n]) => (
        <Meter key={nom} value={n} max={lignes[0][1]} label={<><span className="truncate pr-2 text-foreground">{nom}</span><span className="tabular-nums">{n.toLocaleString('fr-FR')}{total ? ` · ${Math.round((n / total) * 100)} %` : ''}</span></>} />
      ))}
    </div>
  );
}

/** Utilisation de l'application (Administrateur) : fréquentation, fonctions utilisées, erreurs. */
export default function UtilisationPage() {
  const [jours, setJours] = useState(30);
  const [data, setData] = useState(null);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState(false);
  const [recharge, setRecharge] = useState(0);

  useEffect(() => {
    setChargement(true); setErreur(false);
    fetch(`${API}/api/utilisation?jours=${jours}`, { headers: { Authorization: `Bearer ${localStorage.getItem('token') || ''}` } })
      .then((r) => { if (!r.ok) throw new Error(); return r.json(); })
      .then(setData).catch(() => setErreur(true)).finally(() => setChargement(false));
  }, [jours, recharge]);

  const t = data?.totaux || {};
  const n = (x) => (x || 0).toLocaleString('fr-FR');

  return (
    <AppShell>
      <div className="space-y-5 animate-fade-in">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Utilisation de l'application</h1>
            <p className="text-sm text-muted-foreground">Fréquentation, fonctions utilisées et erreurs. Les fiches elles-mêmes ne sont jamais enregistrées ici.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border bg-card p-0.5">
              {PERIODES.map(([j, l]) => (
                <button key={j} type="button" onClick={() => setJours(j)}
                  className={`rounded-md px-3 py-1.5 text-sm font-medium ${jours === j ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'}`}>{l}</button>
              ))}
            </div>
            <Button variant="outline" asChild><Link to="/journaux"><ScrollText className="mr-2 h-4 w-4" />Journaux détaillés</Link></Button>
            <Button variant="outline" size="icon" aria-label="Actualiser" onClick={() => setRecharge((x) => x + 1)}><RefreshCw className={`h-4 w-4 ${chargement ? 'animate-spin' : ''}`} /></Button>
          </div>
        </div>

        {erreur && !data && (
          <div className="rounded-2xl border bg-card p-10 text-center">
            <p className="text-muted-foreground">Les statistiques n'ont pas pu être chargées.</p>
            <Button className="mt-4" onClick={() => setRecharge((x) => x + 1)}>Réessayer</Button>
          </div>
        )}
        {!data && !erreur && <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">{Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-28 animate-pulse rounded-2xl bg-muted" />)}</div>}

        {data && (
          <div className={`space-y-5 ${chargement ? 'opacity-60' : ''}`}>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
              <KpiTile label="Visiteurs (onglets)" value={n(t.visiteurs)} hint="navigateurs différents" icon={Users} accent="#257de0" />
              <KpiTile label="Pages vues" value={n(t.visites)} icon={MousePointerClick} accent="#6a4ce2" />
              <KpiTile label="Connexions" value={n(t.connexions)} hint={t.connexions_refusees ? `${n(t.connexions_refusees)} refusée(s)` : 'aucune refusée'} icon={LogIn} accent="#00b894" />
              <KpiTile label="Enregistrements" value={n(t.actions)} hint={`${n(t.ajout)} ajouts · ${n(t.modification)} modif. · ${n(t.suppression)} suppr.`} icon={PencilLine} accent="#f47230" />
              <KpiTile label="Erreurs" value={n(t.erreurs)} hint={t.actions_refusees ? `+ ${n(t.actions_refusees)} action(s) refusée(s)` : 'sur la période'} icon={Bug} accent="#ec4647" />
            </div>

            <ChartCard title="Affluence jour par jour" subtitle="Pages vues chaque jour (survolez une barre pour le détail)"
              table={{ columns: [{ key: 'jour', label: 'Jour', format: (v) => new Date(`${v}T12:00:00`).toLocaleDateString('fr-FR') }, { key: 'visiteurs', label: 'Visiteurs' }, { key: 'visites', label: 'Pages vues' }, { key: 'connexions', label: 'Connexions' }, { key: 'actions', label: 'Enregistrements' }, { key: 'erreurs', label: 'Erreurs' }], rows: [...data.par_jour].reverse() }}>
              {t.visites ? (
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={data.par_jour} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
                    <XAxis dataKey="jour" tickFormatter={jourCourt} tick={AXIS} tickLine={false} axisLine={false} minTickGap={18} />
                    <YAxis allowDecimals={false} tick={AXIS} tickLine={false} axisLine={false} />
                    <Tooltip cursor={{ fill: 'hsl(var(--muted))' }} content={<ChartTooltip labelFormatter={(l) => new Date(`${l}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })} />} />
                    <Bar dataKey="visites" name="Pages vues" fill={BRAND} radius={[4, 4, 0, 0]} maxBarSize={28} />
                  </BarChart>
                </ResponsiveContainer>
              ) : <Empty>Aucune page vue sur la période : le suivi démarre avec cette version.</Empty>}
            </ChartCard>

            <Grid>
              <ChartCard title="Fonctions les plus utilisées" subtitle="Pages vues par module"
                table={{ columns: [{ key: 0, label: 'Module' }, { key: 1, label: 'Pages vues' }], rows: data.modules }}>
                <Classement lignes={data.modules} total={t.visites} vide="Aucune donnée pour l'instant." />
              </ChartCard>
              <ChartCard title="Heures d'affluence" subtitle="Pages vues selon l'heure (UTC)"
                table={{ columns: [{ key: 'h', label: 'Heure' }, { key: 'n', label: 'Pages vues' }], rows: data.heures.map((v, h) => ({ h: `${h} h`, n: v })) }}>
                {t.visites ? (
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={data.heures.map((v, h) => ({ h, v }))} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                      <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
                      <XAxis dataKey="h" tickFormatter={(h) => `${h}h`} tick={AXIS} tickLine={false} axisLine={false} interval={2} />
                      <YAxis allowDecimals={false} tick={AXIS} tickLine={false} axisLine={false} />
                      <Tooltip cursor={{ fill: 'hsl(var(--muted))' }} content={<ChartTooltip labelFormatter={(h) => `${h} h – ${h + 1} h`} />} />
                      <Bar dataKey="v" name="Pages vues" fill={BRAND} radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : <Empty>Aucune donnée pour l'instant.</Empty>}
              </ChartCard>
              <ChartCard title="Qui utilise l'application" subtitle="Pages vues par type d'accès">
                <Classement lignes={data.acces} total={t.visites} vide="Aucune donnée pour l'instant." />
              </ChartCard>
              <ChartCard title="Par ville" subtitle="Pages vues des accès liés à une ville">
                <Classement lignes={data.villes} vide="Aucune page vue liée à une ville." />
              </ChartCard>
            </Grid>

            <ChartCard title="Pages les plus ouvertes" subtitle="Chemins des pages (sans les identifiants des fiches)">
              <DataTable columns={[{ key: 0, label: 'Page' }, { key: 1, label: 'Pages vues' }]} rows={data.pages} />
            </ChartCard>

            <ChartCard title="Bugs et erreurs" subtitle="Erreurs du navigateur et du serveur, les plus récentes en premier"
              action={t.erreurs ? <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700"><AlertTriangle className="h-3.5 w-3.5" />{n(t.erreurs)}</span> : null}>
              {data.erreurs.length ? (
                <DataTable rows={data.erreurs} columns={[
                  { key: 'le', label: 'Quand', format: (v) => new Date(v).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) },
                  { key: 'type', label: 'Type', format: (v) => LIBELLE_ERREUR[v] || v },
                  { key: 'chemin', label: 'Page / adresse', format: (v, r) => `${r.methode ? `${r.methode} ` : ''}${v}` },
                  { key: 'message', label: 'Détail', format: (v, r) => v || (r.statut ? `Statut ${r.statut}` : '—') },
                ]} />
              ) : (
                <div className="flex h-24 items-center justify-center gap-2 rounded-xl border border-dashed text-sm text-muted-foreground"><Activity className="h-4 w-4" />Aucune erreur sur la période.</div>
              )}
            </ChartCard>
          </div>
        )}
      </div>
    </AppShell>
  );
}
