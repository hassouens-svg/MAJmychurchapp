import React, { useEffect, useState } from 'react';
import { Loader2, LogOut, MapPin } from 'lucide-react';
import { chooseCity, closeSession } from '../lib/session';

/** Accès ville : après la connexion, on choisit sa ville ; l'application n'affiche ensuite que cette ville. */
export default function ChoixVillePage() {
  const [villes, setVilles] = useState(null);
  const [erreur, setErreur] = useState('');
  const [enCours, setEnCours] = useState('');

  useEffect(() => {
    if (window.hideSplashScreen) window.hideSplashScreen();
    fetch('/api/cities/public')
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => {
        const noms = [...new Set((d || []).map((c) => c.name).filter(Boolean))];
        setVilles(noms.sort((a, b) => a.localeCompare(b, 'fr')));
      })
      .catch(() => setErreur('Impossible de charger les villes. Vérifiez votre réseau.'));
  }, []);

  const choisir = async (ville) => {
    setEnCours(ville); setErreur('');
    try {
      await chooseCity(ville);
      const t = localStorage.getItem('token');
      const rv = await fetch('/api/acces/moi', { headers: { Authorization: `Bearer ${t}` } }).catch(() => null);
      if (rv && rv.status === 401) {
        const dv = await rv.json().catch(() => ({}));
        closeSession();
        try { sessionStorage.setItem('gate_message', dv.detail || 'Cet accès a été désactivé.'); } catch { /* */ }
        window.location.href = '/';
        return;
      }
      window.location.href = '/';
    } catch (e) {
      setErreur(e.message);
      setEnCours('');
    }
  };

  const quitter = () => { closeSession(); window.location.href = '/'; };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#f5f6fa] px-4 py-10">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[radial-gradient(closest-side,hsl(var(--primary)/0.10),transparent)]" />
      <main className="relative w-full max-w-[520px] animate-fade-in-up">
        <div className="mb-7 flex flex-col items-center text-center">
          <img src="/logo-icc.png" alt="Impact Centre Chrétien" className="mb-5 h-16 w-16 rounded-lg object-cover shadow-[0_10px_30px_-12px_rgba(60,20,150,0.55)]" />
          <h1 className="text-[26px] font-semibold tracking-tight text-slate-900">Choisissez votre ville</h1>
          <p className="mt-1.5 text-[15px] text-slate-500">L'application affichera uniquement les informations de cette ville.</p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-[0_12px_40px_-18px_rgba(16,24,40,0.25)] sm:p-5">
          {erreur && <p role="alert" className="mb-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{erreur}</p>}
          {!villes && !erreur && <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-slate-400" /></div>}
          {villes && (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {villes.map((v) => (
                <button key={v} type="button" disabled={!!enCours} onClick={() => choisir(v)} data-testid={`ville-${v}`}
                  className="flex h-14 items-center justify-center gap-2 rounded-md border border-slate-200 bg-white px-3 text-[15px] font-medium text-slate-800 transition hover:border-[hsl(var(--primary))] hover:bg-[hsl(var(--primary)/0.05)] hover:text-[hsl(var(--primary))] disabled:opacity-60">
                  {enCours === v ? <Loader2 className="h-4 w-4 animate-spin" /> : <MapPin className="h-4 w-4 shrink-0 opacity-60" />}
                  <span className="truncate">{v}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <button type="button" onClick={quitter} className="mx-auto mt-6 flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900">
          <LogOut className="h-4 w-4" />Se déconnecter
        </button>
      </main>
    </div>
  );
}
