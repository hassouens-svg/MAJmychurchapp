/** Outils communs aux écrans STARS (planning de service et agenda annuel). */
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useCities } from '../contexts/CitiesContext';
import { useSelectedCity } from '../contexts/SelectedCityContext';
import { gateInfo } from './session';

const API = `${import.meta.env.VITE_BACKEND_URL || ''}/api/stars/programme`;

export async function starsApi(path, { method = 'GET', body, params } = {}) {
  const qs = params ? `?${new URLSearchParams(Object.entries(params).filter(([, v]) => v != null && v !== ''))}` : '';
  const r = await fetch(`${API}${path}${qs}`, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('token') || ''}` },
    body: body ? JSON.stringify(body) : undefined,
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.detail || `Erreur ${r.status}`);
  return d;
}

/** Ville de travail : imposée par l'accès ville, sinon ?ville=, sinon le filtre de ville, sinon la première ville. */
export function useVilleStars() {
  const [params, setParams] = useSearchParams();
  const { cities } = useCities();
  const { selectedCity } = useSelectedCity();
  const imposee = gateInfo()?.acces === 'ville' ? gateInfo().ville : null;
  const noms = useMemo(() => cities.map((c) => c.name), [cities]);
  const ville = imposee || params.get('ville') || (selectedCity && selectedCity !== 'all' ? selectedCity : '') || noms[0] || '';
  const setVille = (v) => { const p = new URLSearchParams(params); p.set('ville', v); setParams(p, { replace: true }); };
  return { ville, setVille, villes: noms, imposee: !!imposee, params, setParams };
}

/** Couleur stable par département (pastille, liseré). */
const PALETTE = [
  ['#4f46e5', '#eef2ff'], ['#0891b2', '#ecfeff'], ['#c2410c', '#fff7ed'], ['#15803d', '#f0fdf4'], ['#be185d', '#fdf2f8'],
  ['#7c3aed', '#f5f3ff'], ['#b45309', '#fffbeb'], ['#0f766e', '#f0fdfa'], ['#1d4ed8', '#eff6ff'], ['#9f1239', '#fff1f2'],
];
export function couleurDept(nom = '') {
  let h = 0;
  for (const c of nom) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const [fort, doux] = PALETTE[h % PALETTE.length];
  return { fort, doux };
}

// ---------------------------------------------------------------- dates (sans fuseau : AAAA-MM-JJ)
export const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const depuisIso = (s) => { const [y, m, j] = s.split('-').map(Number); return new Date(y, m - 1, j); };
export const aujourdhui = () => iso(new Date());
export const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
export const moisLabel = (y, m) => `${MOIS[m - 1].charAt(0).toUpperCase()}${MOIS[m - 1].slice(1)} ${y}`;
export const dateLongue = (s) => depuisIso(s).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
export const dateCourte = (s) => depuisIso(s).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });

export function bornesMois(y, m) {
  return { debut: iso(new Date(y, m - 1, 1)), fin: iso(new Date(y, m, 0)) };
}

export function dimanchesDuMois(y, m) {
  const out = [];
  const d = new Date(y, m - 1, 1);
  while (d.getDay() !== 0) d.setDate(d.getDate() + 1);
  while (d.getMonth() === m - 1) { out.push(iso(d)); d.setDate(d.getDate() + 7); }
  return out;
}

export const nomStar = (s) => (s ? `${(s.prenom || '').trim()} ${(s.nom || '').trim()}`.trim() : 'STAR inconnue');

/** Statut affiché d'une activité : « en retard » si la date est passée et qu'elle est encore planifiée. */
export const statutEffectif = (a) => (a.statut === 'planifie' && a.date < aujourdhui() ? 'en_retard' : a.statut);

export const STATUTS = {
  planifie: { label: 'Planifiée', classe: 'bg-sky-50 text-sky-700 ring-sky-200' },
  en_retard: { label: 'En retard', classe: 'bg-amber-50 text-amber-800 ring-amber-200' },
  fait: { label: 'Réalisée', classe: 'bg-emerald-50 text-emerald-700 ring-emerald-200' },
  pas_fait: { label: 'Non réalisée', classe: 'bg-rose-50 text-rose-700 ring-rose-200' },
  annule: { label: 'Annulée', classe: 'bg-slate-100 text-slate-600 ring-slate-200' },
};

/** Charge un contexte (départements, STARS, réglages) pour une ville. */
export function useContexteStars(ville) {
  const [ctx, setCtx] = useState(null);
  const [erreur, setErreur] = useState('');
  const [version, setVersion] = useState(0);
  useEffect(() => {
    if (!ville) return undefined;
    let actif = true;
    setErreur('');
    starsApi('/contexte', { params: { ville } })
      .then((d) => { if (actif) setCtx(d); })
      .catch((e) => { if (actif) setErreur(e.message); });
    return () => { actif = false; };
  }, [ville, version]);
  return { ctx, erreur, recharger: () => setVersion((v) => v + 1) };
}
