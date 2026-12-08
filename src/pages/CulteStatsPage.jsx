import React, { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import {
  BarChart3, Calendar, Check, ChevronDown, Edit2, MapPin, Plus, Star, Trash2, Users, X,
} from 'lucide-react';
import Layout from '../components/Layout';
import { Button } from '../components/ui/button';
import {
  createCulteStats, deleteCulteStats, getCulteStats, getUser, updateCulteStats,
} from '../utils/api';
import { useSelectedCity } from '../contexts/SelectedCityContext';
import { useCities } from '../contexts/CitiesContext';
import {
  AXIS, ChartCard, ChartTooltip, KpiTile, Legend, SERIES,
} from '../components/dashboard/kit';

const CULTES = [
  { id: 'Culte 1', titre: 'Culte 1', couleur: 'text-indigo-600' },
  { id: 'Culte 2', titre: 'Culte 2', couleur: 'text-purple-600' },
  { id: 'EJP', titre: 'Culte EJP', couleur: 'text-emerald-600' },
  { id: 'Événements spéciaux', titre: 'Événements spéciaux', couleur: 'text-amber-600' },
];
/** Mesures du graphique : couleur fixe par mesure (jamais selon l'ordre d'affichage). */
const MESURES = [
  { id: 'adultes', label: 'Adultes', couleur: SERIES[0] },
  { id: 'enfants', label: 'Enfants', couleur: SERIES[1] },
  { id: 'stars', label: 'STARS', couleur: SERIES[3] },
  { id: 'fideles', label: 'Fidèles (adultes + enfants)', couleur: SERIES[2] },
  { id: 'total', label: 'Total', couleur: SERIES[6] },
];
const PERIODES = [['6', '6 mois'], ['12', '12 mois'], ['24', '24 mois'], ['all', 'Tout']];
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const libMois = (m) => `${MOIS[Number(m.slice(5, 7)) - 1]} ${m.slice(2, 4)}`;
const VIDE = { adultes: 0, enfants: 0, stars: 0, commentaire: '' };
const n = (v) => Math.max(0, parseInt(v, 10) || 0);
const typeDe = (t) => {
  const s = (t || '').toLowerCase();
  if (s.includes('ejp')) return 'EJP';
  if (s.includes('1')) return 'Culte 1';
  if (s.includes('2')) return 'Culte 2';
  return 'Événements spéciaux';
};
/** Valeurs d'une saisie ; les anciennes saisies n'ont parfois que le total des fidèles. */
const valeurs = (s) => {
  const detail = s.nombre_adultes != null || s.nombre_enfants != null;
  const adultes = detail ? s.nombre_adultes || 0 : null;
  const enfants = detail ? s.nombre_enfants || 0 : null;
  const fideles = s.nombre_fideles ?? (adultes || 0) + (enfants || 0);
  const stars = s.nombre_stars || 0;
  return { adultes, enfants, fideles, stars, total: fideles + stars };
};

function Section({ id, titre, sousTitre, icone: Icone, ouvert, onToggle, children }) {
  return (
    <section className="rounded-2xl border bg-card shadow-sm">
      <button type="button" onClick={onToggle} aria-expanded={ouvert} aria-controls={id} data-testid={`section-${id}`}
        className="flex w-full items-center gap-3 px-4 py-4 text-left sm:px-5">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary"><Icone className="h-4 w-4" /></span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{titre}</span>
          {sousTitre && <span className="block text-xs text-muted-foreground">{sousTitre}</span>}
        </span>
        <ChevronDown className={`h-5 w-5 text-muted-foreground transition-transform ${ouvert ? 'rotate-180' : ''}`} />
      </button>
      {ouvert && <div id={id} className="border-t px-4 pb-5 pt-4 sm:px-5">{children}</div>}
    </section>
  );
}

const useOuvert = (cle, defaut) => {
  const [v, setV] = useState(() => { try { const s = localStorage.getItem(cle); return s === null ? defaut : s === '1'; } catch { return defaut; } });
  const basculer = () => setV((x) => { try { localStorage.setItem(cle, x ? '0' : '1'); } catch { /* sans stockage */ } return !x; });
  return [v, basculer];
};

const champ = 'h-10 w-full rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-primary/30';

export default function CulteStatsPage() {
  const user = getUser();
  const global = ['super_admin', 'pasteur'].includes(user?.role);
  const { selectedCity } = useSelectedCity();
  const { cities } = useCities();
  // Pasteur / Administrateur : la ville suit le sélecteur du haut ; les autres comptes restent sur leur ville
  const ville = global ? (selectedCity && selectedCity !== 'all' ? selectedCity : null) : (user?.city || null);

  const [stats, setStats] = useState(null);
  const [recharge, setRecharge] = useState(0);
  const [mesures, setMesures] = useState(['total']);
  const [culte, setCulte] = useState('all');
  const [periode, setPeriode] = useState('12');
  const [saisieOuverte, basculerSaisie] = useOuvert('cultes_saisie_ouverte', false);
  const [tableOuverte, basculerTable] = useOuvert('cultes_table_ouverte', false);

  // Saisie
  const [date, setDate] = useState('');
  const [villeSaisie, setVilleSaisie] = useState('');
  const [saisie, setSaisie] = useState(() => Object.fromEntries(CULTES.map((c) => [c.id, { ...VIDE }])));
  const [envoi, setEnvoi] = useState(false);
  // Tableau
  const [edition, setEdition] = useState(null);
  const [filtreDate, setFiltreDate] = useState('');

  useEffect(() => {
    setStats(null);
    getCulteStats(ville).then((d) => setStats(Array.isArray(d) ? d : [])).catch(() => { setStats([]); toast.error('Chargement des statistiques impossible.'); });
  }, [ville, recharge]);
  useEffect(() => { if (ville) setVilleSaisie(ville); }, [ville]);

  const liste = useMemo(() => (stats || []).map((s) => ({ ...s, type: typeDe(s.type_culte), v: valeurs(s) })), [stats]);

  // Indicateurs : moyennes par dimanche (toutes les villes affichées additionnées pour un même dimanche)
  const kpi = useMemo(() => {
    const parDate = {};
    liste.forEach((s) => { const d = (parDate[s.date] ||= { fideles: 0, stars: 0 }); d.fideles += s.v.fideles; d.stars += s.v.stars; });
    const jours = Object.values(parDate);
    const moy = (k) => (jours.length ? Math.round((jours.reduce((a, d) => a + d[k], 0) / jours.length) * 10) / 10 : 0);
    return { dimanches: jours.length, fideles: moy('fideles'), stars: moy('stars'), total: Math.round((moy('fideles') + moy('stars')) * 10) / 10 };
  }, [liste]);

  // Moyenne mensuelle : somme du mois ÷ nombre de dimanches saisis dans le mois
  const mensuel = useMemo(() => {
    const parMois = {};
    liste.filter((s) => culte === 'all' || s.type === culte).forEach((s) => {
      const m = (s.date || '').slice(0, 7);
      if (!/^\d{4}-\d{2}$/.test(m)) return;
      const o = (parMois[m] ||= { mois: m, dates: new Set(), adultes: 0, enfants: 0, stars: 0, fideles: 0, total: 0 });
      o.dates.add(s.date);
      MESURES.forEach((x) => { o[x.id] += s.v[x.id] || 0; });
    });
    let lignes = Object.values(parMois).sort((a, b) => a.mois.localeCompare(b.mois)).map((o) => {
      const r = { mois: o.mois, dimanches: o.dates.size };
      MESURES.forEach((x) => { r[x.id] = Math.round((o[x.id] / o.dates.size) * 10) / 10; });
      return r;
    });
    if (periode !== 'all') lignes = lignes.slice(-Number(periode));
    return lignes;
  }, [liste, culte, periode]);

  const basculerMesure = (id) => setMesures((m) => (m.includes(id) ? (m.length > 1 ? m.filter((x) => x !== id) : m) : MESURES.map((x) => x.id).filter((x) => m.includes(x) || x === id)));
  const mesuresAffichees = MESURES.filter((x) => mesures.includes(x.id));

  const enregistrer = async (e) => {
    e.preventDefault();
    const villeCible = global ? villeSaisie : user?.city;
    if (!date) { toast.error('Choisissez la date du dimanche.'); return; }
    if (!villeCible) { toast.error('Choisissez la ville.'); return; }
    const aEnvoyer = CULTES.map((c) => ({ c, s: saisie[c.id] })).filter(({ s }) => n(s.adultes) + n(s.enfants) + n(s.stars) > 0);
    if (!aEnvoyer.length) { toast.error('Saisissez au moins un nombre.'); return; }
    const deja = liste.filter((s) => s.date === date && s.ville === villeCible && aEnvoyer.some(({ c }) => c.id === s.type));
    if (deja.length && !window.confirm(`Des chiffres existent déjà pour ce dimanche à ${villeCible} (${deja.map((s) => s.type).join(', ')}). Ajouter quand même ?`)) return;
    setEnvoi(true);
    try {
      await Promise.all(aEnvoyer.map(({ c, s }) => createCulteStats({
        date, ville: villeCible, type_culte: c.id,
        nombre_fideles: n(s.adultes) + n(s.enfants), nombre_adultes: n(s.adultes), nombre_enfants: n(s.enfants), nombre_stars: n(s.stars),
        commentaire: s.commentaire.trim() || null,
      })));
      toast.success(`Statistiques du ${new Date(`${date}T12:00:00`).toLocaleDateString('fr-FR')} enregistrées (${villeCible}).`);
      setDate(''); setSaisie(Object.fromEntries(CULTES.map((c) => [c.id, { ...VIDE }])));
      setRecharge((x) => x + 1);
    } catch (err) {
      toast.error(err?.response?.data?.detail || "L'enregistrement a échoué.");
    } finally { setEnvoi(false); }
  };

  const modifier = async () => {
    const { id, adultes, enfants, stars } = edition;
    try {
      await updateCulteStats(id, { nombre_adultes: n(adultes), nombre_enfants: n(enfants), nombre_stars: n(stars), nombre_fideles: n(adultes) + n(enfants) });
      toast.success('Statistique mise à jour.'); setEdition(null); setRecharge((x) => x + 1);
    } catch { toast.error('Mise à jour impossible.'); }
  };
  const supprimer = async (s) => {
    if (!window.confirm(`Supprimer ${s.type} du ${new Date(`${s.date}T12:00:00`).toLocaleDateString('fr-FR')} (${s.ville}) ?`)) return;
    try { await deleteCulteStats(s.id); toast.success('Statistique supprimée.'); setRecharge((x) => x + 1); } catch { toast.error('Suppression impossible.'); }
  };

  const lignesTable = liste.filter((s) => (!filtreDate || s.date === filtreDate) && (culte === 'all' || s.type === culte));
  const set = (c, k, v) => setSaisie((x) => ({ ...x, [c]: { ...x[c], [k]: v } }));

  return (
    <Layout>
      <div className="space-y-5 animate-fade-in">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Statistiques des cultes</h1>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground" data-testid="cultes-ville">
              <MapPin className="h-4 w-4" />{ville ? `Église de ${ville}` : 'Toutes les villes'} · Accueil & Intégration
            </p>
          </div>
          {global && <p className="text-xs text-muted-foreground">Changez de ville avec le sélecteur en haut de page.</p>}
        </div>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <KpiTile label="Dimanches saisis" value={stats ? kpi.dimanches : '–'} icon={Calendar} accent="#257de0" />
          <KpiTile label="Moy. fidèles / dimanche" value={stats ? kpi.fideles.toLocaleString('fr-FR') : '–'} icon={Users} accent="#6a4ce2" />
          <KpiTile label="Moy. STARS / dimanche" value={stats ? kpi.stars.toLocaleString('fr-FR') : '–'} icon={Star} accent="#f2a600" />
          <KpiTile label="Moy. total / dimanche" value={stats ? kpi.total.toLocaleString('fr-FR') : '–'} icon={BarChart3} accent="#00b894" />
        </div>

        <ChartCard title="Fréquentation moyenne par mois" subtitle="Moyenne par dimanche saisi dans le mois. Choisissez ce que vous voulez comparer."
          legend={mesuresAffichees.length > 1 ? <Legend items={mesuresAffichees.map((x) => ({ label: x.label, color: x.couleur }))} /> : null}
          table={{ columns: [{ key: 'mois', label: 'Mois', format: libMois }, { key: 'dimanches', label: 'Dimanches' }, ...MESURES.map((x) => ({ key: x.id, label: x.label }))], rows: [...mensuel].reverse() }}>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            {MESURES.map((x) => {
              const actif = mesures.includes(x.id);
              return (
                <button key={x.id} type="button" onClick={() => basculerMesure(x.id)} aria-pressed={actif} data-testid={`mesure-${x.id}`}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition ${actif ? 'border-foreground bg-foreground text-background' : 'bg-card text-muted-foreground hover:text-foreground'}`}>
                  <span className="h-2.5 w-2.5 rounded-sm" style={{ background: x.couleur }} />{x.label}
                </button>
              );
            })}
          </div>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <select value={culte} onChange={(e) => setCulte(e.target.value)} className="h-9 rounded-md border bg-card px-2 text-sm" aria-label="Culte">
              <option value="all">Tous les cultes</option>
              {CULTES.map((c) => <option key={c.id} value={c.id}>{c.titre}</option>)}
            </select>
            <div className="inline-flex rounded-lg border bg-card p-0.5">
              {PERIODES.map(([id, l]) => (
                <button key={id} type="button" onClick={() => setPeriode(id)}
                  className={`rounded-md px-2.5 py-1 text-sm font-medium ${periode === id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'}`}>{l}</button>
              ))}
            </div>
          </div>
          {!stats ? <div className="h-72 animate-pulse rounded-xl bg-muted" /> : mensuel.length ? (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart key={mesures.join('-')} data={mensuel} margin={{ top: 8, right: 8, left: -12, bottom: 0 }} barGap={2}>
                <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
                <XAxis dataKey="mois" tickFormatter={libMois} tick={AXIS} tickLine={false} axisLine={false} minTickGap={8} />
                <YAxis allowDecimals={false} tick={AXIS} tickLine={false} axisLine={false} />
                <Tooltip cursor={{ fill: 'hsl(var(--muted))' }}
                  content={<ChartTooltip labelFormatter={(m, p) => `${libMois(m)} · ${p?.[0]?.payload?.dimanches || 0} dimanche(s)`} />} />
                {mesuresAffichees.map((x) => <Bar key={x.id} dataKey={x.id} name={x.label} fill={x.couleur} radius={[4, 4, 0, 0]} maxBarSize={36} />)}
              </BarChart>
            </ResponsiveContainer>
          ) : <div className="flex h-48 items-center justify-center rounded-xl border border-dashed text-sm text-muted-foreground">Aucune statistique pour cette sélection.</div>}
        </ChartCard>

        <Section id="saisie" titre="Saisir les statistiques d'un dimanche" sousTitre={global ? (ville ? `Ville : ${ville}` : 'Choisissez la ville dans le formulaire') : `Ville : ${user?.city || ''}`}
          icone={Plus} ouvert={saisieOuverte} onToggle={basculerSaisie}>
          <form onSubmit={enregistrer} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1.5 text-sm font-medium">Date du dimanche
                <input type="date" className={champ} value={date} onChange={(e) => setDate(e.target.value)} data-testid="saisie-date" />
              </label>
              {global && (
                <label className="space-y-1.5 text-sm font-medium">Ville
                  <select className={champ} value={villeSaisie} onChange={(e) => setVilleSaisie(e.target.value)} data-testid="saisie-ville">
                    <option value="">Choisissez</option>
                    {(cities || []).map((c) => <option key={c.id || c.name} value={c.name}>{c.name}</option>)}
                  </select>
                </label>
              )}
            </div>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              {CULTES.map((c) => {
                const s = saisie[c.id];
                return (
                  <fieldset key={c.id} className="space-y-2.5 rounded-xl border p-3.5">
                    <legend className={`px-1 text-sm font-semibold ${c.couleur}`}>{c.titre}</legend>
                    <div className="grid grid-cols-3 gap-2">
                      {[['adultes', 'Adultes'], ['enfants', 'Enfants'], ['stars', 'STARS']].map(([k, l]) => (
                        <label key={k} className="space-y-1 text-xs font-medium text-muted-foreground">{l}
                          <input type="number" min="0" inputMode="numeric" className={`${champ} px-2 text-foreground`} value={s[k] || ''} placeholder="0"
                            onChange={(e) => set(c.id, k, e.target.value)} data-testid={`saisie-${c.id}-${k}`} />
                        </label>
                      ))}
                    </div>
                    <textarea rows={2} className={`${champ} h-auto py-2`} placeholder="Commentaire (facultatif)" value={s.commentaire} onChange={(e) => set(c.id, 'commentaire', e.target.value)} />
                    <p className="text-xs text-muted-foreground">Fidèles {n(s.adultes) + n(s.enfants)} · <span className="font-semibold text-foreground">Total {n(s.adultes) + n(s.enfants) + n(s.stars)}</span></p>
                  </fieldset>
                );
              })}
            </div>
            <Button type="submit" disabled={envoi} className="w-full sm:w-auto" data-testid="saisie-enregistrer">{envoi ? 'Enregistrement…' : 'Enregistrer'}</Button>
          </form>
        </Section>

        <Section id="tableau" titre="Détail par dimanche" sousTitre={stats ? `${lignesTable.length} saisie(s)` : 'Chargement…'} icone={Calendar} ouvert={tableOuverte} onToggle={basculerTable}>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <input type="date" className={`${champ} w-auto`} value={filtreDate} onChange={(e) => setFiltreDate(e.target.value)} aria-label="Filtrer par date" />
            {filtreDate && <Button variant="ghost" size="sm" onClick={() => setFiltreDate('')}><X className="mr-1 h-4 w-4" />Toutes les dates</Button>}
            <span className="text-xs text-muted-foreground">Le filtre « culte » du graphique s'applique aussi ici.</span>
          </div>
          <div className="max-h-[520px] overflow-auto rounded-lg border">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="sticky top-0 bg-muted/90 text-left text-xs uppercase tracking-wide text-muted-foreground backdrop-blur">
                <tr><th className="px-3 py-2">Date</th><th className="px-3 py-2">Ville</th><th className="px-3 py-2">Culte</th><th className="px-3 py-2 text-right">Adultes</th><th className="px-3 py-2 text-right">Enfants</th><th className="px-3 py-2 text-right">STARS</th><th className="px-3 py-2 text-right">Total</th><th className="px-3 py-2 text-right">Actions</th></tr>
              </thead>
              <tbody className="divide-y">
                {lignesTable.map((s) => {
                  const ed = edition?.id === s.id;
                  return (
                    <tr key={s.id} className="hover:bg-muted/40">
                      <td className="px-3 py-2 whitespace-nowrap">{new Date(`${s.date}T12:00:00`).toLocaleDateString('fr-FR')}</td>
                      <td className="px-3 py-2">{s.ville}</td>
                      <td className="px-3 py-2">{s.type}{s.commentaire && <p className="max-w-[220px] truncate text-xs text-muted-foreground" title={s.commentaire}>{s.commentaire}</p>}</td>
                      {['adultes', 'enfants', 'stars'].map((k) => (
                        <td key={k} className="px-3 py-2 text-right tabular-nums">
                          {ed ? <input type="number" min="0" className="h-8 w-20 rounded border px-2 text-right" value={edition[k]} onChange={(e) => setEdition({ ...edition, [k]: e.target.value })} />
                            : (s.v[k] ?? '—')}
                        </td>
                      ))}
                      <td className="px-3 py-2 text-right font-semibold tabular-nums">{s.v.total}</td>
                      <td className="px-3 py-2">
                        <div className="flex justify-end gap-1">
                          {ed ? (
                            <>
                              <Button size="sm" variant="ghost" onClick={modifier} aria-label="Enregistrer"><Check className="h-4 w-4" /></Button>
                              <Button size="sm" variant="ghost" onClick={() => setEdition(null)} aria-label="Annuler"><X className="h-4 w-4" /></Button>
                            </>
                          ) : (
                            <>
                              <Button size="sm" variant="ghost" aria-label="Modifier" onClick={() => setEdition({ id: s.id, adultes: s.v.adultes ?? s.v.fideles, enfants: s.v.enfants ?? 0, stars: s.v.stars })}><Edit2 className="h-4 w-4" /></Button>
                              <Button size="sm" variant="ghost" aria-label="Supprimer" className="text-red-600 hover:bg-red-50" onClick={() => supprimer(s)}><Trash2 className="h-4 w-4" /></Button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {stats && !lignesTable.length && <tr><td colSpan={8} className="px-3 py-8 text-center text-muted-foreground">Aucune saisie.</td></tr>}
              </tbody>
            </table>
          </div>
        </Section>
      </div>
    </Layout>
  );
}
