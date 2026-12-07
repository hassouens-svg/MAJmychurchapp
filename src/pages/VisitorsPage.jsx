import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { ChevronRight, FileDown, Plus, Search, Trash2, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import Layout from '../components/Layout';
import VisitorForm from '../components/VisitorForm';
import { Button } from '../components/ui/button';
import { Card, CardContent } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '../components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '../components/ui/alert-dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { deleteVisitor, getUser, getVisitors, registerVisitor } from '../utils/api';
import { useSelectedCity } from '../contexts/SelectedCityContext';
import { VISITOR_TYPES, frDate, today } from '../lib/accueil';
import { MOIS } from '../lib/discipolat';

const API = import.meta.env.VITE_BACKEND_URL;
const ALL_CITIES_ROLES = ['super_admin', 'pasteur'];
const CAN_DELETE = ['super_admin', 'pasteur', 'responsable_eglise', 'accueil', 'superviseur_promos'];
const emptyForm = (city) => ({ firstname: '', lastname: '', city: city || '', types: ['Nouveau Arrivant'], phone: '', email: '', address: '', arrival_channel: '', age_range: '', visit_date: today(), culte_type: '' });

/** Accueil : liste des nouveaux arrivants et formulaire d'accueil. */
export default function VisitorsPage() {
  const navigate = useNavigate();
  const user = getUser();
  const { selectedCity } = useSelectedCity();
  const [visitors, setVisitors] = useState([]);
  const [cities, setCities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [type, setType] = useState('all');
  const [ville, setVille] = useState('all');
  const [periode, setPeriode] = useState('all');
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState(emptyForm(user?.city));
  const [saving, setSaving] = useState(false);
  const [toDelete, setToDelete] = useState(null);

  const load = useCallback(async () => {
    try { setVisitors(await getVisitors()); } catch { toast.error('Impossible de charger les nouveaux arrivants'); } finally { setLoading(false); }
  }, []);
  useEffect(() => { if (user) load(); }, [load]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    fetch(`${API}/api/cities/public`).then((r) => (r.ok ? r.json() : [])).then((l) => setCities([...new Set((Array.isArray(l) ? l : []).map((c) => c.name || c).filter(Boolean))])).catch(() => {});
  }, []);
  useEffect(() => { if (selectedCity && selectedCity !== 'all' && ALL_CITIES_ROLES.includes(user?.role)) setVille(selectedCity); }, [selectedCity]); // eslint-disable-line react-hooks/exhaustive-deps

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    const now = new Date();
    const since = periode === '30j' ? new Date(now - 30 * 864e5) : periode === 'mois' ? new Date(now.getFullYear(), now.getMonth(), 1)
      : periode === 'annee' ? new Date(now.getFullYear(), 0, 1) : null;
    return visitors
      .filter((v) => ville === 'all' || v.city === ville)
      .filter((v) => type === 'all' || (v.types || []).includes(type))
      .filter((v) => !since || (v.visit_date && new Date(v.visit_date) >= since))
      .filter((v) => !s || `${v.firstname} ${v.lastname} ${v.phone || ''}`.toLowerCase().includes(s))
      .sort((a, b) => (b.visit_date || '').localeCompare(a.visit_date || ''));
  }, [visitors, q, type, ville, periode]);

  const kpis = useMemo(() => {
    const m = today().slice(0, 7);
    const inScope = visitors.filter((v) => ville === 'all' || v.city === ville);
    const month = inScope.filter((v) => (v.visit_date || '').startsWith(m));
    return [
      { label: 'Personnes suivies', value: inScope.length },
      { label: 'Arrivées ce mois-ci', value: month.length },
      { label: 'Nouveaux convertis ce mois-ci', value: month.filter((v) => (v.types || []).includes('Nouveau Converti')).length },
    ];
  }, [visitors, ville]);

  if (!user) return <Navigate to="/login" replace />;

  const submit = async () => {
    if (!form.firstname.trim()) { toast.error('Le prénom est obligatoire'); return; }
    setSaving(true);
    try {
      await registerVisitor({ ...form, email: form.email.trim() || null, address: form.address.trim() || null, city: form.city || user.city });
      toast.success(`${form.firstname} a été ajouté(e)`);
      setAdding(false); setForm(emptyForm(user.city)); load();
    } catch (e) { toast.error(e.response?.data?.detail?.[0]?.msg || e.response?.data?.detail || "Erreur lors de l'ajout"); } finally { setSaving(false); }
  };

  const remove = async () => {
    try { await deleteVisitor(toDelete.id); toast.success('Personne supprimée'); setVisitors((l) => l.filter((v) => v.id !== toDelete.id)); } catch { toast.error('Suppression impossible'); } finally { setToDelete(null); }
  };

  const exportPdf = () => {
    const doc = new jsPDF();
    doc.setFontSize(14); doc.text(`Nouveaux arrivants${ville !== 'all' ? ` — ${ville}` : ''}`, 14, 16);
    doc.setFontSize(9); doc.text(`${filtered.length} personnes · édité le ${new Date().toLocaleDateString('fr-FR')}`, 14, 22);
    autoTable(doc, {
      startY: 27, styles: { fontSize: 8 }, headStyles: { fillColor: [79, 70, 229] },
      head: [['Nom', 'Téléphone', 'Type', 'Ville', 'Arrivée', 'Promo', 'Canal']],
      body: filtered.map((v) => [`${v.firstname} ${v.lastname || ''}`, v.phone || '', (v.types || []).join(', '), v.city || '', frDate(v.visit_date),
        MOIS[Number((v.assigned_month || '').slice(5, 7)) - 1] || '', v.arrival_channel || '']),
    });
    doc.save(`nouveaux-arrivants-${today()}.pdf`);
  };

  return (
    <Layout>
      <div className="space-y-6 animate-fade-in">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Nouveaux arrivants</h1>
            <p className="text-sm text-muted-foreground">Les personnes accueillies. Chacune rejoint automatiquement la promotion de son mois d'arrivée.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={exportPdf}><FileDown className="mr-2 h-4 w-4" />PDF</Button>
            <Button onClick={() => setAdding(true)}><Plus className="mr-2 h-4 w-4" />Ajouter un nouvel arrivant</Button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {kpis.map((k) => (
            <Card key={k.label}><CardContent className="p-4">
              <p className="text-xs text-muted-foreground">{k.label}</p>
              <p className="mt-1 text-3xl font-semibold tabular-nums">{loading ? '…' : k.value}</p>
            </CardContent></Card>
          ))}
        </div>

        <Card>
          <CardContent className="space-y-3 p-4">
            <div className="flex flex-wrap gap-2">
              <div className="relative min-w-[220px] flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nom, prénom ou téléphone" className="pl-9" />
              </div>
              {ALL_CITIES_ROLES.includes(user.role) && (
                <Select value={ville} onValueChange={setVille}>
                  <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="all">Toutes les villes</SelectItem>{cities.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                </Select>
              )}
              <Select value={type} onValueChange={setType}>
                <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="all">Tous les types</SelectItem>{VISITOR_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
              </Select>
              <Select value={periode} onValueChange={setPeriode}>
                <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Toutes les dates</SelectItem><SelectItem value="30j">30 derniers jours</SelectItem>
                  <SelectItem value="mois">Ce mois-ci</SelectItem><SelectItem value="annee">Cette année</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <p className="text-xs text-muted-foreground">{filtered.length} personne{filtered.length > 1 ? 's' : ''}</p>
          </CardContent>
          <div className="divide-y border-t">
            {loading && <p className="p-6 text-center text-sm text-muted-foreground">Chargement…</p>}
            {!loading && filtered.length === 0 && (
              <div className="flex flex-col items-center gap-2 p-10 text-center text-sm text-muted-foreground">
                <UserPlus className="h-8 w-8" />Aucune personne ne correspond.
              </div>
            )}
            {filtered.slice(0, 300).map((v) => (
              <div key={v.id} role="button" tabIndex={0} onClick={() => navigate(`/visitor/${v.id}`)} onKeyDown={(e) => e.key === 'Enter' && navigate(`/visitor/${v.id}`)}
                className="flex cursor-pointer items-center gap-3 px-4 py-3 hover:bg-muted/50">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                  {(v.firstname || '?')[0]}{(v.lastname || '')[0] || ''}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{v.firstname} {v.lastname}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {frDate(v.visit_date)} · {(v.types || []).join(', ') || '—'}{v.arrival_channel ? ` · ${v.arrival_channel}` : ''}{ville === 'all' && ALL_CITIES_ROLES.includes(user.role) ? ` · ${v.city}` : ''}
                  </p>
                </div>
                <span className="hidden rounded-full bg-muted px-2 py-0.5 text-xs sm:inline">Promo {MOIS[Number((v.assigned_month || '').slice(5, 7)) - 1] || '—'}</span>
                {CAN_DELETE.includes(user.role) && (
                  <Button variant="ghost" size="icon" aria-label="Supprimer" onClick={(e) => { e.stopPropagation(); setToDelete(v); }}>
                    <Trash2 className="h-4 w-4 text-red-500" />
                  </Button>
                )}
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              </div>
            ))}
            {filtered.length > 300 && <p className="p-3 text-center text-xs text-muted-foreground">300 premiers résultats affichés — affinez la recherche.</p>}
          </div>
        </Card>
      </div>

      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader><DialogTitle>Nouvel arrivant</DialogTitle></DialogHeader>
          <VisitorForm value={form} onChange={setForm} cities={cities} showCity={ALL_CITIES_ROLES.includes(user.role) || !user.city} />
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setAdding(false)}>Annuler</Button>
            <Button onClick={submit} disabled={saving}>{saving ? 'Enregistrement…' : 'Enregistrer'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer {toDelete?.firstname} {toDelete?.lastname} ?</AlertDialogTitle>
            <AlertDialogDescription>La personne disparaît de la liste, de sa promotion et des statistiques.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={remove} className="bg-red-600 hover:bg-red-700">Supprimer</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Layout>
  );
}
