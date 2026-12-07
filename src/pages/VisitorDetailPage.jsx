import React, { useCallback, useEffect, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Edit, ExternalLink, Phone } from 'lucide-react';
import { toast } from 'sonner';
import Layout from '../components/Layout';
import VisitorForm from '../components/VisitorForm';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '../components/ui/dialog';
import { getUser, getVisitor, updateVisitor } from '../utils/api';
import { frDate } from '../lib/accueil';
import { MOIS } from '../lib/discipolat';

const API = import.meta.env.VITE_BACKEND_URL;
const Info = ({ label, children }) => (
  <div><p className="text-xs text-muted-foreground">{label}</p><p className="font-medium">{children || '—'}</p></div>
);

/** Fiche d'accueil d'une personne : informations et modification. Le suivi se fait dans sa promotion. */
export default function VisitorDetailPage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const user = getUser();
  const [v, setV] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(null);
  const [cities, setCities] = useState([]);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try { setV(await getVisitor(id)); } catch { toast.error('Personne introuvable'); navigate('/visitors'); } finally { setLoading(false); }
  }, [id, navigate]);
  useEffect(() => { if (user) load(); }, [load]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    fetch(`${API}/api/cities/public`).then((r) => (r.ok ? r.json() : [])).then((l) => setCities([...new Set((Array.isArray(l) ? l : []).map((c) => c.name || c).filter(Boolean))])).catch(() => {});
  }, []);

  if (!user) return <Navigate to="/login" replace />;
  if (loading || !v) return <Layout><div className="h-64 animate-pulse rounded-2xl bg-muted" /></Layout>;

  const promoNum = (v.assigned_month || '').slice(5, 7);
  const openEdit = () => {
    setForm({ firstname: v.firstname || '', lastname: v.lastname || '', phone: v.phone || '', email: v.email || '', address: v.address || '',
      arrival_channel: v.arrival_channel || '', age_range: v.age_range || '', types: v.types || [], city: v.city || '', visit_date: (v.visit_date || '').slice(0, 10), culte_type: v.culte_type || '' });
    setEditing(true);
  };
  const save = async () => {
    if (!form.firstname.trim()) { toast.error('Le prénom est obligatoire'); return; }
    setSaving(true);
    try {
      await updateVisitor(v.id, { ...form, email: form.email.trim() || null });
      toast.success('Fiche mise à jour'); setEditing(false); load();
    } catch (e) { toast.error(typeof e.response?.data?.detail === 'string' ? e.response.data.detail : 'Modification impossible'); } finally { setSaving(false); }
  };

  return (
    <Layout>
      <div className="mx-auto max-w-4xl space-y-6 animate-fade-in">
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => navigate('/visitors')}><ArrowLeft className="mr-1 h-4 w-4" />Nouveaux arrivants</Button>
          <h1 className="min-w-0 flex-1 text-2xl font-bold tracking-tight">{v.firstname} {v.lastname}</h1>
          <Button variant="outline" onClick={openEdit}><Edit className="mr-2 h-4 w-4" />Modifier</Button>
        </div>
        <Card>
          <CardHeader><CardTitle>Informations</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Info label="Téléphone">{v.phone ? <a href={`tel:${v.phone}`} className="inline-flex items-center gap-1 text-primary"><Phone className="h-3.5 w-3.5" />{v.phone}</a> : null}</Info>
            <Info label="Email">{v.email}</Info>
            <Info label="Adresse">{v.address}</Info>
            <Info label="Ville">{v.city}</Info>
            <Info label="Date d'arrivée">{frDate(v.visit_date)}</Info>
            <Info label="Type">{(v.types || []).join(', ')}</Info>
            <Info label="Comment a-t-il connu ICC">{v.arrival_channel}</Info>
            <Info label="Tranche d'âge">{v.age_range}</Info>
            <Info label="Service">{v.culte_type}</Info>
          </CardContent>
        </Card>
        {promoNum && (
          <Card>
            <CardContent className="flex flex-wrap items-center justify-between gap-3 p-5">
              <div>
                <p className="font-semibold">Promo {MOIS[Number(promoNum) - 1]}</p>
                <p className="text-sm text-muted-foreground">Le suivi (KPI mensuels, statut de discipolat) se fait dans la promotion.</p>
              </div>
              <Button onClick={() => navigate(`/promotions/personne/${v.id}`)}>Voir le suivi<ExternalLink className="ml-2 h-4 w-4" /></Button>
            </CardContent>
          </Card>
        )}
      </div>
      <Dialog open={editing} onOpenChange={setEditing}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader><DialogTitle>Modifier la fiche</DialogTitle></DialogHeader>
          {form && <VisitorForm value={form} onChange={setForm} cities={cities} showCity={['super_admin', 'pasteur'].includes(user.role)} />}
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setEditing(false)}>Annuler</Button>
            <Button onClick={save} disabled={saving}>{saving ? 'Enregistrement…' : 'Enregistrer'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
