import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ChevronRight, Users } from 'lucide-react';
import AppShell from '../components/AppShell';
import { Card, CardContent } from '../components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import LevelSummary, { LevelBar } from '../components/discipolat/LevelSummary';
import { LEVELS, emptyLevels } from '../lib/discipolat';
import { getUser } from '../utils/api';

const API = import.meta.env.VITE_BACKEND_URL;

/** Les 12 promotions d'une ville, présentées comme les familles du Discipolat. */
export default function PromotionsPage() {
  const navigate = useNavigate();
  const { ville: villeParam } = useParams();
  const user = getUser();
  const [villes, setVilles] = useState([]);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const ville = villeParam ? decodeURIComponent(villeParam) : '';

  useEffect(() => {
    fetch(`${API}/api/cities/public`).then((r) => (r.ok ? r.json() : [])).then((list) => {
      const names = [...new Set((Array.isArray(list) ? list : []).map((c) => c.name || c).filter(Boolean))];
      setVilles(names);
      if (!villeParam) {
        const def = user?.city && names.includes(user.city) ? user.city : names.length === 1 ? names[0] : '';
        if (def) navigate(`/promotions/${encodeURIComponent(def)}`, { replace: true });
      }
    }).catch(() => setVilles([]));
  }, [villeParam]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!ville) return;
    setLoading(true);
    fetch(`${API}/api/promotions/${encodeURIComponent(ville)}`)
      .then((r) => (r.ok ? r.json() : null)).then(setData).catch(() => setData(null)).finally(() => setLoading(false));
  }, [ville]);

  const totals = useMemo(() => {
    const t = emptyLevels(); let n = 0;
    (data?.promotions || []).forEach((p) => { n += p.effectif; LEVELS.forEach((l) => { t[l] += p.niveaux[l] || 0; }); });
    return { niveaux: t, total: n };
  }, [data]);

  return (
    <AppShell>
      <div className="space-y-6 animate-fade-in">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Promotions</h1>
            <p className="text-sm text-muted-foreground">Une promotion regroupe les personnes arrivées le même mois, toutes années confondues.</p>
          </div>
          <Select value={ville} onValueChange={(v) => navigate(`/promotions/${encodeURIComponent(v)}`)}>
            <SelectTrigger className="w-56"><SelectValue placeholder="Choisir une ville" /></SelectTrigger>
            <SelectContent>{villes.map((v) => <SelectItem key={v} value={v}>{v}</SelectItem>)}</SelectContent>
          </Select>
        </div>

        {!ville && <Card><CardContent className="py-12 text-center text-muted-foreground">Choisissez une ville pour voir ses promotions.</CardContent></Card>}

        {ville && loading && <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-36 animate-pulse rounded-2xl bg-muted" />)}</div>}

        {ville && !loading && data && (
          <>
            <Card>
              <CardContent className="space-y-3 pt-6">
                <div className="flex items-baseline justify-between">
                  <h2 className="font-semibold">Niveau de discipolat — {ville}</h2>
                  <span className="text-sm text-muted-foreground"><span className="font-semibold text-foreground tabular-nums">{totals.total}</span> personnes suivies</span>
                </div>
                <LevelSummary niveaux={totals.niveaux} total={totals.total} />
              </CardContent>
            </Card>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {data.promotions.map((p) => (
                <button key={p.mois} type="button" onClick={() => navigate(`/promotions/${encodeURIComponent(ville)}/${p.mois}`)}
                  className="group rounded-2xl border bg-card p-4 text-left shadow-sm transition hover:border-primary/40 hover:shadow-md">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold">{p.nom}</p>
                      <p className="text-xs text-muted-foreground">{p.bergers?.length ? `Bergers : ${p.bergers.join(', ')}` : 'Aucun berger rattaché'}</p>
                    </div>
                    <ChevronRight className="h-5 w-5 text-muted-foreground transition group-hover:translate-x-0.5" />
                  </div>
                  <div className="mt-3 flex items-center gap-2 text-sm">
                    <Users className="h-4 w-4 text-muted-foreground" />
                    <span className="font-semibold tabular-nums">{p.effectif}</span>
                    <span className="text-muted-foreground">personne{p.effectif > 1 ? 's' : ''}</span>
                    <span className="ml-auto text-xs text-green-700"><span className="font-semibold tabular-nums">{p.niveaux['Confirmé']}</span> confirmé{p.niveaux['Confirmé'] > 1 ? 's' : ''}</span>
                  </div>
                  <LevelBar niveaux={p.niveaux} className="mt-3 h-2" />
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
