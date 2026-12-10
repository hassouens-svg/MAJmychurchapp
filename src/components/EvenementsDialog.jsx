import React, { useEffect, useMemo, useState } from 'react';
import { CalendarDays, Clock, ExternalLink, Loader2, MapPin } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from './ui/dialog';
import { enteteEglise } from '../lib/eglise';

const API = import.meta.env.VITE_BACKEND_URL || '';

export const STATUTS_PLANNING = {
  planned: ['À venir', 'bg-blue-50 text-blue-700 ring-blue-200'],
  done: ['Fait', 'bg-emerald-50 text-emerald-700 ring-emerald-200'],
  postponed: ['Reporté', 'bg-amber-50 text-amber-800 ring-amber-200'],
  cancelled: ['Annulé', 'bg-slate-100 text-slate-600 ring-slate-200'],
  late: ['En retard', 'bg-red-50 text-red-700 ring-red-200'],
};

const jour = (iso, opts) => new Date(`${iso}T12:00:00`).toLocaleDateString('fr-FR', opts);
export const periode = (p) => (p.end_date && p.end_date !== p.activity_date
  ? `${jour(p.activity_date, { day: 'numeric', month: 'short' })} → ${jour(p.end_date, { day: 'numeric', month: 'short' })}`
  : jour(p.activity_date, { weekday: 'short', day: 'numeric', month: 'short' }));

/** Charge les événements et le planning My Events Church de l'église courante. */
export function useCalendrier(ouvert = true, recharge = 0) {
  const [donnees, setDonnees] = useState(null);
  const [erreur, setErreur] = useState('');
  useEffect(() => {
    if (!ouvert) return undefined;
    let vivant = true;
    setErreur('');
    fetch(`${API}/api/evenements`, { headers: { Authorization: `Bearer ${localStorage.getItem('token') || ''}`, ...enteteEglise() } })
      .then(async (r) => { const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.detail || 'Chargement impossible.'); return d; })
      .then((d) => { if (vivant) setDonnees(d); })
      .catch((e) => { if (vivant) setErreur(e.message); });
    return () => { vivant = false; };
  }, [ouvert, recharge]);
  return { donnees, erreur };
}

function CarteEvenement({ e, avecOrg }) {
  return (
    <article className="flex gap-3 rounded-xl border border-slate-200 bg-white p-3" data-testid="evt-carte">
      {e.poster_url
        ? <img src={e.poster_url} alt="" className="h-24 w-20 shrink-0 rounded-lg object-cover" loading="lazy" />
        : <div className="flex h-24 w-20 shrink-0 flex-col items-center justify-center rounded-lg bg-indigo-50 text-indigo-700">
            <span className="text-2xl font-bold leading-none">{jour(e.event_date, { day: 'numeric' })}</span>
            <span className="text-xs uppercase">{jour(e.event_date, { month: 'short' })}</span>
          </div>}
      <div className="min-w-0 flex-1">
        <h3 className="font-semibold leading-snug text-slate-900">{e.title}</h3>
        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm text-slate-600">
          <span className="inline-flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" />{jour(e.event_date, { weekday: 'long', day: 'numeric', month: 'long' })}</span>
          {e.event_time && <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{e.event_time.slice(0, 5)}</span>}
          {e.location && <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{e.location}</span>}
        </p>
        {avecOrg && <p className="mt-0.5 text-xs text-slate-500">{e.organisation}</p>}
        {e.description && <p className="mt-1 line-clamp-2 text-sm text-slate-600">{e.description}</p>}
        {e.public_url && (
          <a href={e.public_url} target="_blank" rel="noopener noreferrer"
            className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-indigo-700 hover:underline">
            S'inscrire / voir l'événement<ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}
      </div>
    </article>
  );
}

export function ListePlanning({ planning, avecOrg, actions }) {
  const mois = useMemo(() => {
    const groupes = [];
    planning.forEach((p) => {
      const m = jour(p.activity_date, { month: 'long', year: 'numeric' });
      if (!groupes.length || groupes[groupes.length - 1][0] !== m) groupes.push([m, []]);
      groupes[groupes.length - 1][1].push(p);
    });
    return groupes;
  }, [planning]);
  if (!planning.length) return <p className="py-8 text-center text-sm text-slate-500">Aucune activité au planning sur cette période.</p>;
  return (
    <div className="space-y-4">
      {mois.map(([m, liste]) => (
        <section key={m}>
          <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-indigo-700">{m}</h3>
          <ul className="divide-y rounded-xl border border-slate-200 bg-white">
            {liste.map((p) => {
              const [label, cls] = STATUTS_PLANNING[p.status] || STATUTS_PLANNING.planned;
              return (
                <li key={p.id} className="flex items-start gap-3 px-3 py-2.5" data-testid="planning-ligne">
                  <span className="w-28 shrink-0 text-sm tabular-nums text-slate-600">{periode(p)}</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-slate-900">{p.title}</p>
                    <p className="text-xs text-slate-500">{[p.ministry, p.city, avecOrg && p.organisation].filter(Boolean).join(' · ')}</p>
                    {p.comment && <p className="text-xs text-slate-500">{p.comment}</p>}
                  </div>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ${cls}`}>{label}</span>
                  {actions?.(p)}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** Pop-up « Événements de l'église » : événements publiés et planning, venant de My Events Church. */
export default function EvenementsDialog({ open, onOpenChange, nomEglise }) {
  const { donnees, erreur } = useCalendrier(open);
  const [vue, setVue] = useState('evenements');
  const [org, setOrg] = useState('');
  const orgs = donnees?.organisations || [];
  const filtre = (x) => !org || x.organisation_id === org;
  const evenements = (donnees?.evenements || []).filter(filtre);
  const planning = (donnees?.planning || []).filter(filtre);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Événements · {nomEglise}</DialogTitle>
          <DialogDescription>Les prochains événements et le planning des activités de l'église.</DialogDescription>
        </DialogHeader>
        {!donnees && !erreur && <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-indigo-600" /></div>}
        {erreur && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{erreur}</p>}
        {donnees && !donnees.couple && <p className="py-8 text-center text-sm text-slate-500">Les événements de l'église ne sont pas encore disponibles.</p>}
        {donnees?.couple && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <div role="tablist" className="inline-flex rounded-lg bg-slate-100 p-1">
                {[['evenements', `Événements (${evenements.length})`], ['planning', `Planning (${planning.length})`]].map(([id, l]) => (
                  <button key={id} type="button" role="tab" aria-selected={vue === id} onClick={() => setVue(id)} data-testid={`onglet-${id}`}
                    className={`rounded-md px-3 py-1.5 text-sm font-medium ${vue === id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}`}>{l}</button>
                ))}
              </div>
              {orgs.length > 1 && (
                <select value={org} onChange={(e) => setOrg(e.target.value)} aria-label="Église"
                  className="h-9 rounded-md border border-slate-200 bg-white px-2 text-sm">
                  <option value="">Toutes les églises</option>
                  {orgs.map((o) => <option key={o.id} value={o.id}>{o.nom}</option>)}
                </select>
              )}
            </div>
            {vue === 'evenements' && (evenements.length
              ? <div className="space-y-2">{evenements.map((e) => <CarteEvenement key={e.id} e={e} avecOrg={orgs.length > 1} />)}</div>
              : <p className="py-8 text-center text-sm text-slate-500">Aucun événement à venir pour l'instant.</p>)}
            {vue === 'planning' && <ListePlanning planning={planning} avecOrg={orgs.length > 1} />}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
