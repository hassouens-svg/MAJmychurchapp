import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Copy, Mail, MapPin, Phone, Plus, Search, Sparkles, X } from 'lucide-react';
import { MATRICE_EXPLICATION } from '../components/matrice/MatriceChamps';
import { lienPublic } from '../lib/eglise';

const API = import.meta.env.VITE_BACKEND_URL || '';

/** Page partagée par lien : on demande aux moteurs de recherche de ne pas l'indexer. */
export function useNoIndex() {
  useEffect(() => {
    const m = document.createElement('meta');
    m.name = 'robots'; m.content = 'noindex, nofollow';
    document.head.appendChild(m);
    return () => m.remove();
  }, []);
}

const TEINTES = ['bg-teal-100 text-teal-800', 'bg-sky-100 text-sky-800', 'bg-violet-100 text-violet-800', 'bg-amber-100 text-amber-800',
  'bg-rose-100 text-rose-800', 'bg-emerald-100 text-emerald-800', 'bg-indigo-100 text-indigo-800', 'bg-orange-100 text-orange-800'];
const teinte = (t) => TEINTES[[...(t || '')].reduce((a, c) => a + c.charCodeAt(0), 0) % TEINTES.length];
const sansAccent = (t) => (t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function Avatar({ p, taille = 'h-16 w-16 text-lg' }) {
  if (p.photo_url) return <img src={p.photo_url} alt="" loading="lazy" className={`${taille} shrink-0 rounded-full object-cover ring-4 ring-white`} />;
  return (
    <span className={`${taille} ${teinte(p.domaine)} flex shrink-0 items-center justify-center rounded-full font-semibold ring-4 ring-white`}>
      {`${(p.prenom || '')[0] || ''}${(p.nom || '')[0] || ''}`.toUpperCase()}
    </span>
  );
}

function Carte({ p }) {
  const [ouvert, setOuvert] = useState(false);
  const longue = (p.description || '').length > 140;
  return (
    <article className="flex flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition hover:-translate-y-0.5 hover:shadow-[0_12px_32px_-16px_rgba(16,24,40,0.25)]" data-testid="matrice-carte">
      <div className="flex items-center gap-4">
        <Avatar p={p} />
        <div className="min-w-0">
          <h3 className="truncate text-[17px] font-semibold text-slate-900">{p.prenom} {p.nom}</h3>
          <p className="text-[15px] font-medium leading-snug text-teal-700">{p.metier}</p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
        <span className={`rounded-full px-2.5 py-1 font-medium ${teinte(p.domaine)}`}>{p.domaine}</span>
        {p.situation && <span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-600">{p.situation}</span>}
        {p.ville && <span className="inline-flex items-center gap-1 px-1 text-slate-500"><MapPin className="h-3.5 w-3.5" />{p.ville}</span>}
      </div>
      {p.description && (
        <p className={`mt-3 text-sm leading-relaxed text-slate-600 ${ouvert ? '' : 'line-clamp-3'}`}>
          {p.description}
        </p>
      )}
      {longue && (
        <button type="button" onClick={() => setOuvert((x) => !x)} className="mt-1 self-start text-xs font-medium text-teal-700 hover:underline">
          {ouvert ? 'Réduire' : 'Lire la suite'}
        </button>
      )}
      <div className="mt-auto pt-4">
        {(p.telephone || p.email) ? (
          <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
            {p.telephone && (
              <a href={`tel:${p.telephone.replace(/\s/g, '')}`} className="inline-flex items-center gap-1.5 rounded-lg bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-teal-50 hover:text-teal-800">
                <Phone className="h-4 w-4" />{p.telephone}
              </a>
            )}
            {p.email && (
              <a href={`mailto:${p.email}`} className="inline-flex min-w-0 items-center gap-1.5 rounded-lg bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-teal-50 hover:text-teal-800">
                <Mail className="h-4 w-4 shrink-0" /><span className="truncate">{p.email}</span>
              </a>
            )}
          </div>
        ) : (
          <p className="border-t border-slate-100 pt-3 text-xs text-slate-400">Coordonnées non partagées : passez par l'église pour la contacter.</p>
        )}
      </div>
    </article>
  );
}

/** Page publique de la Matrice de compétence (sans connexion, partagée par lien). */
export default function MatriceCompetencesPage() {
  useNoIndex();
  const [personnes, setPersonnes] = useState(null);
  const [erreur, setErreur] = useState(false);
  const [q, setQ] = useState('');
  const [domaine, setDomaine] = useState('');
  const [ville, setVille] = useState('');
  const [situation, setSituation] = useState('');
  const [copie, setCopie] = useState(false);
  const lien = lienPublic('/matrice-competences/ajouter');

  useEffect(() => {
    document.title = 'Matrice de compétence · ICC BFC-Italie';
    fetch(`${API}/api/competences/public`).then((r) => { if (!r.ok) throw new Error(); return r.json(); })
      .then(setPersonnes).catch(() => setErreur(true));
  }, []);

  const liste = personnes || [];
  const domaines = useMemo(() => [...new Set(liste.map((p) => p.domaine))].sort(), [liste]);
  const villes = useMemo(() => [...new Set(liste.map((p) => p.ville).filter(Boolean))].sort(), [liste]);
  const situations = useMemo(() => [...new Set(liste.map((p) => p.situation).filter(Boolean))].sort(), [liste]);
  const filtres = useMemo(() => {
    const t = sansAccent(q.trim());
    return liste.filter((p) => (!domaine || p.domaine === domaine) && (!ville || p.ville === ville) && (!situation || p.situation === situation)
      && (!t || sansAccent(`${p.prenom} ${p.nom} ${p.metier} ${p.domaine} ${p.description} ${p.ville}`).includes(t)));
  }, [liste, q, domaine, ville, situation]);
  const actifs = q || domaine || ville || situation;

  const copier = async () => {
    try { await navigator.clipboard.writeText(lien); } catch {
      const t = document.createElement('textarea'); t.value = lien; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove();
    }
    setCopie(true); setTimeout(() => setCopie(false), 2200);
  };

  const filtre = 'h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/15';

  return (
    <div className="min-h-screen bg-[#f6f7f9]">
      <header className="border-b border-slate-200/70 bg-white">
        <div className="mx-auto max-w-6xl px-4 pb-8 pt-8 sm:px-6 sm:pt-12">
          <div className="flex items-center gap-2 text-sm font-semibold text-teal-700">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-600 text-white"><Sparkles className="h-4 w-4" /></span>
            ICC BFC-Italie
          </div>
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl">Matrice de compétence</h1>
          <p className="mt-3 max-w-3xl text-[15px] leading-relaxed text-slate-600 sm:text-[17px]">{MATRICE_EXPLICATION}</p>

          <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-teal-100 bg-teal-50/60 p-3 sm:flex-row sm:items-center">
            <p className="px-1 text-sm text-teal-900 sm:flex-1">
              <span className="font-semibold">Lien pour s'ajouter à la Matrice :</span>{' '}
              <span className="break-all text-teal-800/80" data-testid="matrice-lien">{lien}</span>
            </p>
            <div className="flex gap-2">
              <button type="button" onClick={copier} data-testid="matrice-copier"
                className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg border border-teal-200 bg-white px-4 text-sm font-medium text-teal-800 hover:bg-teal-50 sm:flex-none">
                {copie ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}{copie ? 'Lien copié' : 'Copier le lien'}
              </button>
              <Link to="/matrice-competences/ajouter" data-testid="matrice-ajouter"
                className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-teal-600 px-4 text-sm font-semibold text-white hover:bg-teal-700 sm:flex-none">
                <Plus className="h-4 w-4" />Ajouter ma fiche
              </Link>
            </div>
          </div>
        </div>
      </header>

      <div className="sticky top-0 z-20 border-b border-slate-200/70 bg-[#f6f7f9]/90 backdrop-blur">
        <div className="mx-auto max-w-6xl space-y-3 px-4 py-3 sm:px-6">
          <div className="flex flex-col gap-2 sm:flex-row">
            <label className="relative flex-1">
              <span className="sr-only">Rechercher</span>
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Un métier, une compétence, un nom… (ex. plombier)"
                className={`${filtre} w-full pl-10`} data-testid="matrice-recherche" />
            </label>
            <div className="grid grid-cols-2 gap-2 sm:flex">
              <select value={ville} onChange={(e) => setVille(e.target.value)} className={filtre} aria-label="Ville">
                <option value="">Toutes les villes</option>
                {villes.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
              <select value={situation} onChange={(e) => setSituation(e.target.value)} className={filtre} aria-label="Situation">
                <option value="">Toutes situations</option>
                {situations.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
            </div>
          </div>
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 scrollbar-hide sm:mx-0 sm:flex-wrap sm:px-0">
            {['', ...domaines].map((d) => (
              <button key={d || 'tous'} type="button" onClick={() => setDomaine(d)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium transition ${domaine === d ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'}`}>
                {d || 'Tous les domaines'}
              </button>
            ))}
          </div>
        </div>
      </div>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        {personnes && (
          <div className="mb-4 flex items-center justify-between gap-3 text-sm text-slate-500">
            <span>{filtres.length} personne{filtres.length > 1 ? 's' : ''}{actifs ? ` sur ${liste.length}` : ''}</span>
            {actifs && (
              <button type="button" onClick={() => { setQ(''); setDomaine(''); setVille(''); setSituation(''); }} className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-slate-900">
                <X className="h-4 w-4" />Effacer les filtres
              </button>
            )}
          </div>
        )}
        {!personnes && !erreur && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-52 animate-pulse rounded-2xl bg-white" />)}</div>
        )}
        {erreur && <p className="rounded-2xl bg-white p-8 text-center text-slate-500">La Matrice n'a pas pu être chargée. Réessayez dans un instant.</p>}
        {personnes && filtres.length === 0 && (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <p className="font-medium text-slate-700">{liste.length ? 'Personne ne correspond à cette recherche.' : 'La Matrice est encore vide.'}</p>
            <Link to="/matrice-competences/ajouter" className="mt-3 inline-block text-sm font-semibold text-teal-700 hover:underline">Ajoutez votre fiche</Link>
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtres.map((p) => <Carte key={p.id} p={p} />)}
        </div>
      </main>
      <footer className="pb-10 pt-4 text-center text-xs text-slate-400">Matrice de compétence · ICC BFC-Italie</footer>
    </div>
  );
}
