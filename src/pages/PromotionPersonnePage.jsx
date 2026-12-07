import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Mail, MapPin, Phone, Settings2 } from 'lucide-react';
import { toast } from 'sonner';
import AppShell from '../components/AppShell';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import KPIDiscipolat from '../components/KPIDiscipolat';
import LevelBadge from '../components/discipolat/LevelBadge';
import ManualStatusDialog from '../components/discipolat/ManualStatusDialog';
import { MOIS } from '../lib/discipolat';
import { saveManualStatus } from './PromotionDetailPage';

const API = import.meta.env.VITE_BACKEND_URL;

const Info = ({ label, children }) => (
  <div><p className="text-xs text-muted-foreground">{label}</p><p className="font-medium">{children || '—'}</p></div>
);

/** Fiche d'une personne de promotion : identique à la fiche membre du Discipolat (infos + KPI + statut). */
export default function PromotionPersonnePage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const [p, setP] = useState(null);
  const [loading, setLoading] = useState(true);
  const [dialog, setDialog] = useState(false);
  const [kpiKey, setKpiKey] = useState(0);

  const load = useCallback(() => {
    fetch(`${API}/api/promotions/personne/${id}`).then((r) => (r.ok ? r.json() : null))
      .then(setP).catch(() => setP(null)).finally(() => setLoading(false));
  }, [id]);
  useEffect(load, [load]);

  if (loading) return <AppShell><div className="h-64 animate-pulse rounded-2xl bg-muted" /></AppShell>;
  if (!p) return <AppShell><Card><CardContent className="py-12 text-center text-muted-foreground">Personne introuvable.</CardContent></Card></AppShell>;

  const promoNum = (p.assigned_month || '').slice(5, 7);
  const promoLink = p.city && promoNum ? `/promotions/${encodeURIComponent(p.city)}/${promoNum}` : '/promotions';

  return (
    <AppShell>
      <div className="mx-auto max-w-4xl space-y-6 animate-fade-in">
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => navigate(promoLink)}><ArrowLeft className="mr-1 h-4 w-4" />Promo {MOIS[Number(promoNum) - 1] || ''}</Button>
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-bold tracking-tight">{p.firstname} {p.lastname}</h1>
            <div className="mt-1"><LevelBadge level={p.level} manual={p.manual} score={p.score} /></div>
          </div>
          <Button variant="outline" onClick={() => setDialog(true)}><Settings2 className="mr-2 h-4 w-4" />Attribuer un statut</Button>
        </div>

        <Card>
          <CardHeader><CardTitle>Informations</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Info label="Téléphone">{p.phone ? <a className="inline-flex items-center gap-1 text-primary" href={`tel:${p.phone}`}><Phone className="h-3.5 w-3.5" />{p.phone}</a> : null}</Info>
            <Info label="Email">{p.email ? <span className="inline-flex items-center gap-1"><Mail className="h-3.5 w-3.5" />{p.email}</span> : null}</Info>
            <Info label="Adresse">{p.address ? <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{p.address}</span> : null}</Info>
            <Info label="Ville">{p.city}</Info>
            <Info label="Date d'arrivée">{p.visit_date ? new Date(p.visit_date).toLocaleDateString('fr-FR') : null}</Info>
            <Info label="Type">{(p.types || []).join(', ')}</Info>
            <Info label="Comment a-t-il connu ICC">{p.arrival_channel}</Info>
            <Info label="Tranche d'âge">{p.age_range}</Info>
          </CardContent>
        </Card>

        <KPIDiscipolat key={kpiKey} visitorId={p.id} visitorName={`${p.firstname} ${p.lastname || ''}`} isBergerieMember={false} />
      </div>
      <ManualStatusDialog open={dialog} onOpenChange={setDialog} personName={`${p.firstname} ${p.lastname || ''}`.trim()}
        current={p.manual ? p.level : ''} hasManual={p.manual}
        onSave={async (s) => {
          try { await saveManualStatus(p.id, s); toast.success('Statut enregistré'); load(); setKpiKey((k) => k + 1); } catch { toast.error("Le statut n'a pas pu être enregistré"); }
        }} />
    </AppShell>
  );
}
