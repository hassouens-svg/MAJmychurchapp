import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Search, Settings2 } from 'lucide-react';
import { toast } from 'sonner';
import AppShell from '../components/AppShell';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Input } from '../components/ui/input';
import LevelBadge from '../components/discipolat/LevelBadge';
import LevelSummary from '../components/discipolat/LevelSummary';
import ManualStatusDialog from '../components/discipolat/ManualStatusDialog';
import { LEVELS, LEVEL_STYLE, emptyLevels } from '../lib/discipolat';

const API = import.meta.env.VITE_BACKEND_URL;

export const saveManualStatus = async (visitorId, status) => {
  const r = await fetch(`${API}/api/promotions/personne/${visitorId}/manual-status`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ manual_status: status, manual_commentaire: status ? `Statut attribué manuellement le ${new Date().toLocaleDateString('fr-FR')}` : '' }),
  });
  if (!r.ok) throw new Error('save');
};

/** Membres d'une promotion — même présentation que les groupes du Discipolat. */
export default function PromotionDetailPage() {
  const navigate = useNavigate();
  const { ville: villeParam, mois } = useParams();
  const ville = decodeURIComponent(villeParam);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [levelFilter, setLevelFilter] = useState('');
  const [target, setTarget] = useState(null);

  const load = useCallback(() => {
    setLoading(true);
    fetch(`${API}/api/promotions/${encodeURIComponent(ville)}/${mois}/membres`)
      .then((r) => (r.ok ? r.json() : null)).then(setData).catch(() => setData(null)).finally(() => setLoading(false));
  }, [ville, mois]);
  useEffect(load, [load]);

  const membres = useMemo(() => data?.membres || [], [data]);
  const niveaux = useMemo(() => {
    const t = emptyLevels(); membres.forEach((m) => { t[m.level] += 1; }); return t;
  }, [membres]);
  const filtered = membres.filter((m) => (!levelFilter || m.level === levelFilter)
    && `${m.firstname || ''} ${m.lastname || ''}`.toLowerCase().includes(q.trim().toLowerCase()));

  const onSave = async (status) => {
    try {
      await saveManualStatus(target.id, status);
      toast.success(status ? `${target.firstname} : ${status}` : 'Statut calculé par les KPI rétabli');
      load();
    } catch { toast.error("Le statut n'a pas pu être enregistré"); }
  };

  return (
    <AppShell>
      <div className="space-y-6 animate-fade-in">
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => navigate(`/promotions/${encodeURIComponent(ville)}`)}>
            <ArrowLeft className="mr-1 h-4 w-4" />Promotions
          </Button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{data?.nom || 'Promotion'}</h1>
            <p className="text-sm text-muted-foreground">{ville} · {membres.length} personne{membres.length > 1 ? 's' : ''}</p>
          </div>
        </div>

        <LevelSummary niveaux={niveaux} total={membres.length} />

        <Card>
          <CardHeader className="space-y-3">
            <CardTitle>Statut disciple des membres</CardTitle>
            <p className="text-sm text-muted-foreground">Ouvrez une fiche pour saisir les KPI du mois, ou attribuez un statut à la main.</p>
            <div className="flex flex-wrap gap-2">
              <div className="relative min-w-[200px] flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher une personne" className="pl-9" />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {['', ...LEVELS].map((l) => (
                  <button key={l || 'all'} type="button" onClick={() => setLevelFilter(l)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium ${levelFilter === l ? 'border-primary bg-primary text-primary-foreground' : 'hover:bg-muted'}`}>
                    {l && <span className="h-2 w-2 rounded-full" style={{ background: LEVEL_STYLE[l].color }} />}{l || 'Tous'}
                  </button>
                ))}
              </div>
            </div>
          </CardHeader>
          <CardContent className="divide-y p-0">
            {loading && <p className="p-6 text-center text-sm text-muted-foreground">Chargement…</p>}
            {!loading && filtered.length === 0 && <p className="p-6 text-center text-sm text-muted-foreground">Aucune personne.</p>}
            {!loading && filtered.map((m) => (
              <div key={m.id} role="button" tabIndex={0} onClick={() => navigate(`/promotions/personne/${m.id}`)}
                onKeyDown={(e) => e.key === 'Enter' && navigate(`/promotions/personne/${m.id}`)}
                className="flex cursor-pointer flex-wrap items-center gap-3 px-6 py-3 hover:bg-muted/50">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{m.firstname} {m.lastname}</p>
                  <p className="text-xs text-muted-foreground">
                    Arrivé{(m.types || []).length ? ` (${m.types.join(', ')})` : ''} le {m.visit_date ? new Date(m.visit_date).toLocaleDateString('fr-FR') : '—'}
                  </p>
                </div>
                <LevelBadge level={m.level} manual={m.manual} score={m.score} />
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={(e) => { e.stopPropagation(); navigate(`/promotions/personne/${m.id}`); }}>Voir KPI</Button>
                  <Button variant="outline" size="sm" title="Attribuer un statut" className="text-violet-700"
                    onClick={(e) => { e.stopPropagation(); setTarget(m); }}>
                    <Settings2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
      <ManualStatusDialog open={!!target} onOpenChange={(o) => !o && setTarget(null)}
        personName={`${target?.firstname || ''} ${target?.lastname || ''}`.trim()}
        current={target?.manual ? target.level : ''} hasManual={!!target?.manual} onSave={onSave} />
    </AppShell>
  );
}
