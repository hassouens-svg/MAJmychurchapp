import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, CheckCircle2, ChevronDown, Contact, LayoutGrid, Shield } from 'lucide-react';
import { gateInfo, getGateToken, openLoginSession } from '../lib/session';
import { ACTIONS_MODULES, ACTIONS_PILOTAGE, LIBELLES_NIVEAUX, MODULES_STARS, modulesOuverts, niveauCourant, peutGererAcces } from '../lib/niveaux';

const API = import.meta.env.VITE_BACKEND_URL || '';

/**
 * « Ce que vous pouvez faire » : affiché sur l'accueil selon le niveau d'accès et les modules attribués.
 * `actifs` : modules activés pour l'église (les autres n'apparaissent pas).
 */
export function CeQueVousPouvezFaire({ actifs, ville }) {
  const navigate = useNavigate();
  const niveau = niveauCourant();
  const [ouvert, setOuvert] = useState(() => { try { return localStorage.getItem('mon_acces_ferme') !== '1'; } catch { return true; } });
  if (!niveau) return null;
  const restreints = modulesOuverts();
  const modules = MODULES_STARS.filter((m) => actifs(m.id) && (!restreints || restreints.includes(m.id)));
  const pilotage = niveau !== 'stars' && niveau !== 'ville_commun';
  const basculer = () => { const v = !ouvert; setOuvert(v); try { localStorage.setItem('mon_acces_ferme', v ? '0' : '1'); } catch { /* */ } };
  const portee = ['key_user', 'stars', 'ville_commun'].includes(niveau) ? (ville || '') : 'toutes les villes';

  return (
    <section aria-label="Votre accès" className="mx-auto mt-8 max-w-4xl rounded-[14px] border border-white/15 bg-white/[0.07] text-left backdrop-blur-sm" data-testid="mon-acces">
      <button type="button" onClick={basculer} aria-expanded={ouvert} className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left">
        <span className="flex min-w-0 items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/15"><Shield className="h-4 w-4" /></span>
          <span className="min-w-0">
            <span className="block text-[15px] font-semibold">Votre accès : {LIBELLES_NIVEAUX[niveau]}{portee ? ` · ${portee}` : ''}</span>
            <span className="block text-[13px] text-white/65">{ouvert ? 'Ce que vous pouvez faire' : 'Voir ce que vous pouvez faire'}</span>
          </span>
        </span>
        <ChevronDown className={`h-5 w-5 shrink-0 text-white/70 transition ${ouvert ? 'rotate-180' : ''}`} />
      </button>
      {ouvert && (
        <div className="grid gap-x-8 gap-y-4 border-t border-white/10 px-5 pb-5 pt-4 sm:grid-cols-2">
          {pilotage && (
            <div>
              <p className="text-[13px] font-semibold uppercase tracking-wide text-white/60">Pilotage</p>
              <ul className="mt-1.5 space-y-1">
                {(niveau === 'key_user' ? ACTIONS_PILOTAGE : ['Voir tous les tableaux de bord et toutes les villes', 'Consulter la base des fidèles', 'Créer des accès Key User et STARS pour toutes les villes']).map((a) => (
                  <li key={a} className="flex gap-2 text-[14px] text-white/90"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />{a}</li>
                ))}
              </ul>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={() => navigate('/tableau-de-bord')} className="inline-flex h-9 items-center gap-1.5 rounded-md bg-white px-3 text-sm font-semibold text-[#2f3590]"><LayoutGrid className="h-4 w-4" />Tableau de bord</button>
                <button type="button" onClick={() => navigate('/fideles')} className="inline-flex h-9 items-center gap-1.5 rounded-md border border-white/25 px-3 text-sm font-medium hover:bg-white/10"><Contact className="h-4 w-4" />Base des fidèles</button>
                {peutGererAcces() && <button type="button" onClick={() => navigate('/gestion-acces')} data-testid="bouton-gestion-acces" className="inline-flex h-9 items-center gap-1.5 rounded-md border border-white/25 px-3 text-sm font-medium hover:bg-white/10"><Shield className="h-4 w-4" />Gestion des accès</button>}
              </div>
            </div>
          )}
          {[...modules, { id: 'evenements', nom: 'Événements' }].map((m) => (
            <div key={m.id}>
              <p className="text-[13px] font-semibold uppercase tracking-wide text-white/60">{m.nom}</p>
              <ul className="mt-1.5 space-y-1">
                {(ACTIONS_MODULES[m.id] || []).map((a) => (
                  <li key={a} className="flex gap-2 text-[14px] text-white/90"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />{a}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

/** Espace Gestion de l'Hyper Admin : passer d'une église à l'autre. */
export function ChoixEglise() {
  const [eglises, setEglises] = useState(null);
  const jeton = (() => { try { return sessionStorage.getItem('hyper_token'); } catch { return null; } })();
  const g = gateInfo();
  useEffect(() => {
    if (!g?.hyper || !jeton) return;
    fetch(`${API}/api/hyper/eglises`, { headers: { Authorization: `Bearer ${jeton}` } })
      .then((r) => (r.ok ? r.json() : null)).then((d) => setEglises(Array.isArray(d) ? d : null)).catch(() => {});
  }, []);
  if (!g?.hyper || !eglises || eglises.length < 2) return null;
  const courant = (() => { try { const p = JSON.parse(atob(getGateToken().split('.')[0].replace(/-/g, '+').replace(/_/g, '/'))); return p.t || 'principal'; } catch { return 'principal'; } })();
  const changer = async (code) => {
    const r = await fetch(`${API}/api/hyper/eglises/${code}/ouvrir`, { method: 'POST', headers: { Authorization: `Bearer ${jeton}` } });
    if (!r.ok) return;
    const d = await r.json();
    openLoginSession(d.token);
    window.location.href = '/';
  };
  return (
    <label className="inline-flex h-9 items-center gap-2 rounded-md border border-white/25 bg-white/10 px-2.5 text-sm" title="Changer d'église">
      <Building2 className="h-4 w-4 shrink-0" />
      <select value={courant} onChange={(e) => changer(e.target.value)} className="max-w-[160px] bg-transparent font-medium outline-none [&>option]:text-slate-900" data-testid="choix-eglise">
        {eglises.map((e) => <option key={e.id} value={e.id}>{e.nom}</option>)}
      </select>
    </label>
  );
}
