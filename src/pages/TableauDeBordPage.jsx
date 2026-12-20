import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CalendarDays, CalendarRange, Contact, MapPin, RefreshCw, Sparkles } from 'lucide-react';
import AppShell from '../components/AppShell';
import { Button } from '../components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import {
  AccueilView, DiscipolatView, EvangelisationView, FIView, MPIView, OverviewView, PromotionsView, StarsView,
} from '../components/dashboard/views';
import { PERIODES, periodRange } from '../lib/dashboard/analytics';
import { getUser } from '../utils/api';
import { useSelectedCity } from '../contexts/SelectedCityContext';
import { moduleActif, useEglise } from '../lib/eglise';

const API = import.meta.env.VITE_BACKEND_URL;
const TABS = [
  { id: 'ensemble', label: "Vue d'ensemble", View: OverviewView },
  { id: 'accueil', label: 'Accueil & cultes', View: AccueilView, module: 'accueil' },
  { id: 'promotions', label: 'Promotions', View: PromotionsView, module: 'promotions' },
  { id: 'discipolat', label: 'Discipolat', View: DiscipolatView, module: 'promotions' },
  { id: 'fi', label: "Familles d'Impact", View: FIView, module: 'familles-impact' },
  { id: 'evangelisation', label: 'Évangélisation', View: EvangelisationView, module: 'evangelisation' },
  { id: 'mpi', label: 'Prière (MPI)', View: MPIView, module: 'mpi' },
  { id: 'stars', label: 'Stars', View: StarsView, module: 'ministere-stars' },
];

/**
 * Tableau de bord unique : Pasteur, Super Admin (toutes les villes ou une ville)
 * et Bergers d'église (limités à leur ville).
 */
export default function TableauDeBordPage() {
  const user = getUser();
  const [params, setParams] = useSearchParams();
  const eglise = useEglise();
  const onglets = TABS.filter((t) => !t.module || moduleActif(eglise, t.module));
  const tab = onglets.some((t) => t.id === params.get('vue')) ? params.get('vue') : 'ensemble';
  const periode = PERIODES.some((p) => p.id === params.get('periode')) ? params.get('periode') : '12m';
  const isGlobal = ['super_admin', 'pasteur'].includes(user?.role);
  const { selectedCity, setSelectedCity } = useSelectedCity();
  // Pasteur / super admin : la ville suit le sélecteur général du menu (et inversement)
  const requestedVille = params.get('ville') || (isGlobal ? selectedCity || 'all' : user?.city || 'all');
  useEffect(() => {
    // Lien reçu avec ?ville= : pour un pasteur / super admin, on le reporte dans le sélecteur général
    if (isGlobal && user && params.get('ville')) {
      setSelectedCity(params.get('ville'));
      const n = new URLSearchParams(params); n.delete('ville'); setParams(n, { replace: true });
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    setLoading(true); setError(false);
    const token = localStorage.getItem('token');
    fetch(`${API}/api/dashboard/data?ville=${encodeURIComponent(requestedVille)}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
      .then((r) => { if (!r.ok) throw new Error(); return r.json(); })
      .then(setData).catch(() => setError(true)).finally(() => setLoading(false));
  }, [requestedVille, reload]);

  const ville = data?.ville || null;
  const range = useMemo(() => periodRange(periode, new Date(), (data?.accueil?.visiteurs || []).map((v) => v.date)), [periode, data]);
  const set = (k, v) => { const n = new URLSearchParams(params); n.set(k, v); setParams(n, { replace: true }); };
  const Current = TABS.find((t) => t.id === tab).View;

  return (
    <AppShell>
      <div className="space-y-5 animate-fade-in">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Tableau de bord</h1>
            <p className="text-sm text-muted-foreground">
              {ville ? `Église de ${ville}` : 'Toutes les églises'} · {PERIODES.find((p) => p.id === periode).label.toLowerCase()}
              {range.months.length ? ` (${new Date(range.from).toLocaleDateString('fr-FR')} → ${new Date(range.to).toLocaleDateString('fr-FR')})` : ''}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" asChild><Link to="/fideles" data-testid="lien-fideles"><Contact className="mr-2 h-4 w-4" />Base des fidèles</Link></Button>
            {!eglise.principale && <Button variant="outline" asChild><Link to="/matrice-competences/gestion"><Sparkles className="mr-2 h-4 w-4" />Matrice de compétence</Link></Button>}
            {isGlobal && eglise.evenements && moduleActif(eglise, 'evenements') && <Button variant="outline" asChild><Link to="/evenements-gestion"><CalendarDays className="mr-2 h-4 w-4" />Événements</Link></Button>}
            {!(isGlobal && user) && (
            <Select value={ville || 'all'} disabled={data?.ville_imposee}
              onValueChange={(v) => { if (isGlobal) { setSelectedCity(v); const n = new URLSearchParams(params); n.delete('ville'); setParams(n, { replace: true }); } else set('ville', v); }}>
              <SelectTrigger className="w-48"><MapPin className="mr-1 h-4 w-4 text-muted-foreground" /><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Toutes les églises</SelectItem>
                {(data?.villes || []).map((v) => <SelectItem key={v} value={v}>{v}</SelectItem>)}
              </SelectContent>
            </Select>
            )}
            <Select value={periode} onValueChange={(v) => set('periode', v)}>
              <SelectTrigger className="w-48"><CalendarRange className="mr-1 h-4 w-4 text-muted-foreground" /><SelectValue /></SelectTrigger>
              <SelectContent>{PERIODES.map((p) => <SelectItem key={p.id} value={p.id}>{p.label}</SelectItem>)}</SelectContent>
            </Select>
            <Button variant="outline" size="icon" aria-label="Actualiser" onClick={() => setReload((x) => x + 1)}><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /></Button>
          </div>
        </div>

        <nav className="-mx-4 overflow-x-auto px-4 scrollbar-hide" aria-label="Modules">
          <div className="inline-flex min-w-full gap-1 rounded-xl border bg-card p-1 shadow-sm">
            {onglets.map((t) => (
              <button key={t.id} type="button" onClick={() => set('vue', t.id)} aria-current={tab === t.id ? 'page' : undefined}
                className={`whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition ${tab === t.id ? 'bg-primary text-primary-foreground shadow' : 'text-muted-foreground hover:bg-muted hover:text-foreground'}`}>
                {t.label}
              </button>
            ))}
          </div>
        </nav>

        {loading && !data && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-28 animate-pulse rounded-2xl bg-muted" />)}</div>
            <div className="grid gap-4 lg:grid-cols-2">{Array.from({ length: 2 }).map((_, i) => <div key={i} className="h-72 animate-pulse rounded-2xl bg-muted" />)}</div>
          </div>
        )}
        {error && !data && (
          <div className="rounded-2xl border bg-card p-10 text-center">
            <p className="text-muted-foreground">Les données n'ont pas pu être chargées.</p>
            <Button className="mt-4" onClick={() => setReload((x) => x + 1)}>Réessayer</Button>
          </div>
        )}
        {data && (
          <div className={loading ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
            <Current data={data} range={range} ville={ville} onOpen={(id) => set('vue', id)} />
          </div>
        )}
      </div>
    </AppShell>
  );
}
