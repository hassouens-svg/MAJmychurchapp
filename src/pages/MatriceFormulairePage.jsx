import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Loader2, Sparkles } from 'lucide-react';
import MatriceChamps, {
  MATRICE_EXPLICATION, MATRICE_VIDE, champ, corpsMatrice, erreurMatrice, etiquette, useMatriceOptions,
} from '../components/matrice/MatriceChamps';
import { useNoIndex } from './MatriceCompetencesPage';

const API = import.meta.env.VITE_BACKEND_URL || '';

/** Formulaire public (sans connexion) pour s'ajouter à la Matrice de compétence. */
export default function MatriceFormulairePage() {
  useNoIndex();
  const { villes } = useMatriceOptions();
  const [identite, setIdentite] = useState({ prenom: '', nom: '', ville: '', site_web: '' });
  const [matrice, setMatrice] = useState(MATRICE_VIDE);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState('');
  const [fini, setFini] = useState(false);
  useEffect(() => { document.title = 'Matrice de compétence · ICC BFC-Italie'; }, []);

  const envoyer = async (e) => {
    e.preventDefault();
    if (!identite.prenom.trim() || !identite.nom.trim() || !identite.ville) { setErreur('Indiquez votre prénom, votre nom et votre ville.'); return; }
    const m = erreurMatrice(matrice);
    if (m) { setErreur(m); return; }
    setEnvoi(true); setErreur('');
    try {
      const r = await fetch(`${API}/api/competences/public`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...identite, ...corpsMatrice(matrice) }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { setErreur(typeof d.detail === 'string' ? d.detail : "L'envoi n'a pas abouti. Réessayez."); return; }
      setFini(true); window.scrollTo(0, 0);
    } catch { setErreur("L'envoi n'a pas abouti. Vérifiez votre connexion."); } finally { setEnvoi(false); }
  };

  return (
    <div className="min-h-screen bg-[#f6f7f9] px-4 py-8 sm:py-12">
      <main className="mx-auto w-full max-w-2xl">
        <Link to="/matrice-competences" className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-slate-900">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-600 text-white"><Sparkles className="h-4 w-4" /></span>
          Matrice de compétence
        </Link>

        {fini ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm" data-testid="matrice-merci">
            <CheckCircle2 className="mx-auto h-12 w-12 text-teal-600" />
            <h1 className="mt-4 text-2xl font-bold text-slate-900">Merci, c'est enregistré !</h1>
            <p className="mt-2 text-slate-600">Votre fiche apparaît maintenant dans la Matrice de compétence.</p>
            <Link to="/matrice-competences" className="mt-6 inline-flex h-11 items-center rounded-lg bg-teal-600 px-5 font-medium text-white hover:bg-teal-700">Voir la Matrice</Link>
          </div>
        ) : (
          <form onSubmit={envoyer} noValidate className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Rejoindre la Matrice de compétence</h1>
            <p className="mt-2 text-[15px] leading-relaxed text-slate-600">{MATRICE_EXPLICATION}</p>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="m-prenom" className={etiquette}>Prénom *</label>
                <input id="m-prenom" className={champ} maxLength={60} value={identite.prenom} onChange={(e) => setIdentite({ ...identite, prenom: e.target.value })} />
              </div>
              <div>
                <label htmlFor="m-nom" className={etiquette}>Nom *</label>
                <input id="m-nom" className={champ} maxLength={60} value={identite.nom} onChange={(e) => setIdentite({ ...identite, nom: e.target.value })} />
              </div>
            </div>
            <div className="mt-4">
              <label htmlFor="m-ville" className={etiquette}>Ville de votre église *</label>
              <select id="m-ville" className={champ} value={identite.ville} onChange={(e) => setIdentite({ ...identite, ville: e.target.value })}>
                <option value="">Choisissez votre ville</option>
                {villes.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
            </div>
            {/* Champ piège invisible : les robots le remplissent, pas les personnes */}
            <input type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" value={identite.site_web}
              onChange={(e) => setIdentite({ ...identite, site_web: e.target.value })} />

            <div className="mt-4"><MatriceChamps value={matrice} onChange={setMatrice} /></div>

            {erreur && <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{erreur}</p>}
            <button type="submit" disabled={envoi} data-testid="matrice-envoyer"
              className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-teal-600 text-[15px] font-semibold text-white transition hover:bg-teal-700 disabled:opacity-60">
              {envoi && <Loader2 className="h-4 w-4 animate-spin" />}Envoyer ma fiche
            </button>
          </form>
        )}
      </main>
    </div>
  );
}
