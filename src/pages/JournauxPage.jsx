import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Loader2, LogIn, Pencil, Plus, RefreshCw, ShieldAlert, Trash2 } from 'lucide-react';
import AppShell from '../components/AppShell';

const API = `${import.meta.env.VITE_BACKEND_URL || ''}/api`;

const TYPES = {
  connexion: { label: 'Connexion', icon: LogIn, ton: 'bg-indigo-50 text-indigo-700' },
  choix_ville: { label: 'Choix de ville', icon: LogIn, ton: 'bg-indigo-50 text-indigo-700' },
  connexion_compte: { label: 'Connexion compte', icon: LogIn, ton: 'bg-violet-50 text-violet-700' },
  connexion_refusee: { label: 'Connexion refusée', icon: ShieldAlert, ton: 'bg-red-50 text-red-700' },
  connexion_compte_refusee: { label: 'Compte refusé', icon: ShieldAlert, ton: 'bg-red-50 text-red-700' },
  ajout: { label: 'Ajout', icon: Plus, ton: 'bg-green-50 text-green-700' },
  modification: { label: 'Modification', icon: Pencil, ton: 'bg-amber-50 text-amber-800' },
  suppression: { label: 'Suppression', icon: Trash2, ton: 'bg-rose-50 text-rose-700' },
};

const MODULES = {
  visitors: 'Nouveaux arrivants', 'fi-module': "Familles d'Impact", fi: "Familles d'Impact", stars: 'STARS',
  bergeries: 'Bergeries', promotions: 'Promotions', discipolat: 'Discipolat', evangelisation: 'Évangélisation',
  mpi: 'MPI', users: 'Accès', cities: 'Villes', 'culte-stats': 'Statistiques des cultes', uploads: 'Photos',
  notifications: 'Notifications', admin: 'Administration',
};

const qui = (e) => {
  if (e.acces === 'complet') return 'Accès complet';
  if (e.acces === 'ville') return `Accès ville${e.ville ? ` · ${e.ville}` : ''}`;
  if (e.acces === 'compte') return `Compte ${e.compte || e.identifiant || ''}`.trim();
  if (e.acces === 'public') return 'Formulaire public';
  return '—';
};

const quand = (iso) => new Date(iso).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

export default function JournauxPage() {
  const [entrees, setEntrees] = useState(null);
  const [erreur, setErreur] = useState('');
  const [jours, setJours] = useState(7);
  const [filtre, setFiltre] = useState('tout');

  const charger = useCallback(async () => {
    setErreur('');
    try {
      const r = await fetch(`${API}/journaux?jours=${jours}&limite=1000`, { headers: { Authorization: `Bearer ${localStorage.getItem('token') || ''}` } });
      const d = await r.json().catch(() => []);
      if (!r.ok) throw new Error(d.detail || `Erreur ${r.status}`);
      setEntrees(d);
    } catch (e) { setErreur(e.message); setEntrees([]); }
  }, [jours]);
  useEffect(() => { setEntrees(null); charger(); }, [charger]);

  const liste = useMemo(() => (entrees || []).filter((e) => {
    if (filtre === 'connexions') return e.type?.startsWith('connexion') || e.type === 'choix_ville';
    if (filtre === 'modifications') return ['ajout', 'modification', 'suppression'].includes(e.type);
    if (filtre === 'refus') return e.type?.endsWith('refusee') || (e.statut && e.statut >= 400);
    return true;
  }), [entrees, filtre]);

  const resume = useMemo(() => {
    const l = entrees || [];
    return {
      connexions: l.filter((e) => e.type === 'connexion' || e.type === 'connexion_compte').length,
      modifications: l.filter((e) => ['ajout', 'modification', 'suppression'].includes(e.type)).length,
      refus: l.filter((e) => e.type?.endsWith('refusee')).length,
    };
  }, [entrees]);

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl px-4 py-6">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Journaux</h1>
            <p className="text-sm text-gray-600">Connexions et modifications, sans le contenu des fiches. Conservés 180 jours.</p>
          </div>
          <div className="flex items-center gap-2">
            <select value={jours} onChange={(e) => setJours(Number(e.target.value))} className="rounded-md border bg-white px-3 py-2 text-sm">
              <option value={1}>Dernières 24 h</option>
              <option value={7}>7 derniers jours</option>
              <option value={30}>30 derniers jours</option>
              <option value={180}>180 derniers jours</option>
            </select>
            <button type="button" onClick={charger} className="inline-flex items-center gap-1 rounded-md border bg-white px-3 py-2 text-sm"><RefreshCw className="h-4 w-4" />Actualiser</button>
          </div>
        </div>

        <div className="mb-4 grid grid-cols-3 gap-3">
          <div className="rounded-lg border bg-white p-3"><p className="text-xs text-gray-500">Connexions</p><p className="text-2xl font-semibold">{resume.connexions}</p></div>
          <div className="rounded-lg border bg-white p-3"><p className="text-xs text-gray-500">Modifications</p><p className="text-2xl font-semibold">{resume.modifications}</p></div>
          <div className="rounded-lg border bg-white p-3"><p className="text-xs text-gray-500">Tentatives refusées</p><p className={`text-2xl font-semibold ${resume.refus ? 'text-red-600' : ''}`}>{resume.refus}</p></div>
        </div>

        <div className="mb-3 flex gap-1 rounded-lg bg-gray-100 p-1 text-sm">
          {[['tout', 'Tout'], ['connexions', 'Connexions'], ['modifications', 'Modifications'], ['refus', 'Refus et erreurs']].map(([k, l]) => (
            <button key={k} type="button" onClick={() => setFiltre(k)} className={`flex-1 rounded-md px-3 py-1.5 ${filtre === k ? 'bg-white font-medium shadow-sm' : 'text-gray-600'}`}>{l}</button>
          ))}
        </div>

        {erreur && <p className="mb-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{erreur}</p>}
        {!entrees ? (
          <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-gray-400" /></div>
        ) : liste.length === 0 ? (
          <div className="rounded-lg border bg-white p-8 text-center text-gray-500">Aucune entrée sur cette période.</div>
        ) : (
          <div className="overflow-hidden rounded-lg border bg-white">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500">
                <tr><th className="px-3 py-2">Date</th><th className="px-3 py-2">Action</th><th className="hidden px-3 py-2 sm:table-cell">Module</th><th className="px-3 py-2">Par</th><th className="hidden px-3 py-2 md:table-cell">Résultat</th></tr>
              </thead>
              <tbody>
                {liste.map((e) => {
                  const t = TYPES[e.type] || { label: e.type, icon: Pencil, ton: 'bg-gray-100 text-gray-700' };
                  const Icon = t.icon;
                  const echec = e.statut && e.statut >= 400;
                  return (
                    <tr key={e.id} className="border-t">
                      <td className="whitespace-nowrap px-3 py-2 tabular-nums text-gray-600">{quand(e.le)}</td>
                      <td className="px-3 py-2"><span className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-medium ${t.ton}`}><Icon className="h-3.5 w-3.5" />{t.label}</span></td>
                      <td className="hidden px-3 py-2 text-gray-700 sm:table-cell">{e.module ? (MODULES[e.module] || e.module) : '—'}</td>
                      <td className="px-3 py-2 text-gray-700">{qui(e)}</td>
                      <td className="hidden px-3 py-2 md:table-cell">{e.statut ? <span className={echec ? 'text-red-600' : 'text-gray-500'}>{echec ? `Échec (${e.statut})` : 'OK'}</span> : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppShell>
  );
}
