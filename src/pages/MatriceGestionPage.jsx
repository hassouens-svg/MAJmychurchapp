import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Copy, ExternalLink, Eye, EyeOff, Search, Trash2 } from 'lucide-react';
import AppShell from '../components/AppShell';
import { Button } from '../components/ui/button';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from '../components/ui/alert-dialog';
import { MATRICE_EXPLICATION } from '../components/matrice/MatriceChamps';
import { lienPublic } from '../lib/eglise';

const API = import.meta.env.VITE_BACKEND_URL || '';
const auth = () => ({ Authorization: `Bearer ${localStorage.getItem('token') || ''}` });
const SOURCES = { formulaire: 'Lien direct', recensement_stars: 'Recensement STARS' };

/** Gestion de la Matrice de compétence : toutes les fiches, masquer ou supprimer. */
export default function MatriceGestionPage() {
  const [fiches, setFiches] = useState(null);
  const [q, setQ] = useState('');
  const [aSupprimer, setASupprimer] = useState(null);
  const lien = lienPublic('/matrice-competences/ajouter');

  const charger = () => fetch(`${API}/api/competences`, { headers: auth() })
    .then((r) => { if (!r.ok) throw new Error(); return r.json(); }).then(setFiches).catch(() => toast.error('Chargement impossible.'));
  useEffect(() => { charger(); }, []);

  const liste = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (fiches || []).filter((f) => !t || `${f.prenom} ${f.nom} ${f.metier} ${f.domaine} ${f.ville}`.toLowerCase().includes(t));
  }, [fiches, q]);

  const basculer = async (f) => {
    const r = await fetch(`${API}/api/competences/${f.id}/visibilite`, {
      method: 'PUT', headers: { ...auth(), 'Content-Type': 'application/json' }, body: JSON.stringify({ visible: !f.visible }),
    });
    if (!r.ok) { toast.error('Modification impossible.'); return; }
    toast.success(f.visible ? 'Fiche masquée de la page publique.' : 'Fiche de nouveau visible.');
    charger();
  };
  const supprimer = async () => {
    const f = aSupprimer; setASupprimer(null);
    const r = await fetch(`${API}/api/competences/${f.id}`, { method: 'DELETE', headers: auth() });
    if (!r.ok) { toast.error('Suppression impossible.'); return; }
    toast.success('Fiche supprimée.');
    charger();
  };
  const copier = async () => { try { await navigator.clipboard.writeText(lien); toast.success('Lien copié.'); } catch { toast.error(lien); } };

  return (
    <AppShell>
      <div className="space-y-5 animate-fade-in">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="max-w-3xl">
            <h1 className="text-2xl font-bold tracking-tight">Matrice de compétence</h1>
            <p className="text-sm text-muted-foreground">{MATRICE_EXPLICATION}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={copier}><Copy className="mr-2 h-4 w-4" />Copier le lien du formulaire</Button>
            <Button asChild><Link to="/matrice-competences"><ExternalLink className="mr-2 h-4 w-4" />Page publique</Link></Button>
          </div>
        </div>

        <label className="relative block max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher une fiche" className="h-10 w-full rounded-md border bg-card pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-primary/30" />
        </label>

        <div className="overflow-x-auto rounded-xl border bg-card">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr><th className="px-4 py-3">Personne</th><th className="px-4 py-3">Métier / études</th><th className="px-4 py-3">Contact</th><th className="px-4 py-3">Source</th><th className="px-4 py-3 text-right">Actions</th></tr>
            </thead>
            <tbody>
              {fiches === null && <tr><td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">Chargement…</td></tr>}
              {fiches && liste.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">Aucune fiche.</td></tr>}
              {liste.map((f) => (
                <tr key={f.id} className={`border-t ${f.visible ? '' : 'opacity-55'}`} data-testid="gestion-fiche">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      {f.photo_url ? <img src={f.photo_url} alt="" className="h-9 w-9 rounded-full object-cover" />
                        : <span className="flex h-9 w-9 items-center justify-center rounded-full bg-muted text-xs font-semibold">{(f.prenom || '')[0]}{(f.nom || '')[0]}</span>}
                      <div><p className="font-medium">{f.prenom} {f.nom}</p><p className="text-xs text-muted-foreground">{f.ville}</p></div>
                    </div>
                  </td>
                  <td className="px-4 py-3"><p className="font-medium">{f.metier}</p><p className="text-xs text-muted-foreground">{f.domaine}{f.situation ? ` · ${f.situation}` : ''}</p></td>
                  <td className="px-4 py-3 text-xs">
                    <p>{f.telephone || '—'}</p><p className="text-muted-foreground">{f.email || ''}</p>
                    <p className="mt-0.5 text-muted-foreground">{f.afficher_contact ? 'Visible sur la page' : 'Non affiché'}</p>
                  </td>
                  <td className="px-4 py-3 text-xs"><p>{SOURCES[f.source] || f.source}</p><p className="text-muted-foreground">{f.created_at ? new Date(f.created_at).toLocaleDateString('fr-FR') : ''}</p></td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="sm" onClick={() => basculer(f)} title={f.visible ? 'Masquer de la page publique' : 'Afficher sur la page publique'}>
                        {f.visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}<span className="ml-1.5 hidden lg:inline">{f.visible ? 'Masquer' : 'Afficher'}</span>
                      </Button>
                      <Button variant="ghost" size="sm" className="text-red-600 hover:bg-red-50 hover:text-red-700" onClick={() => setASupprimer(f)} data-testid="gestion-supprimer">
                        <Trash2 className="h-4 w-4" /><span className="ml-1.5 hidden lg:inline">Supprimer</span>
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <AlertDialog open={!!aSupprimer} onOpenChange={(o) => !o && setASupprimer(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer cette fiche ?</AlertDialogTitle>
            <AlertDialogDescription>La fiche de {aSupprimer?.prenom} {aSupprimer?.nom} sera retirée définitivement de la Matrice de compétence.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={supprimer} className="bg-red-600 hover:bg-red-700" data-testid="confirmer-suppression">Supprimer</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppShell>
  );
}
