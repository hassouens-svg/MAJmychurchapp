import React, { useEffect, useMemo, useState } from 'react';
import { ArrowDown, CheckCircle2, Loader2, Mail, MapPin, Phone, Search, X } from 'lucide-react';
import MatriceChamps, { MATRICE_VIDE, champ, corpsMatrice, erreurMatrice, etiquette, useMatriceOptions } from '../components/matrice/MatriceChamps';
import { API, BoutonPill, Reveal, telLien } from './commun';
import { BandeauPage } from './Pages';

/** Page « Nos compétences » : l'annuaire public de la Matrice de compétence et le formulaire pour s'y ajouter. */

const sansAccent = (t) => (t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function Avatar({ p }) {
  if (p.photo_url) return <img src={p.photo_url} alt="" loading="lazy" className="h-16 w-16 shrink-0 rounded-full object-cover ring-4 ring-white" />;
  return (
    <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[#f3e9f3] text-lg font-semibold text-[#56195b] ring-4 ring-white">
      {`${(p.prenom || '')[0] || ''}${(p.nom || '')[0] || ''}`.toUpperCase()}
    </span>
  );
}

function Fiche({ p }) {
  const [ouvert, setOuvert] = useState(false);
  return (
    <article className="flex h-full flex-col rounded-[24px] border border-[#56195b]/10 bg-white p-6 transition duration-300 hover:-translate-y-1 hover:shadow-[0_24px_50px_-28px_rgba(86,25,91,.45)]" data-testid="site-competence">
      <div className="flex items-center gap-4">
        <Avatar p={p} />
        <div className="min-w-0">
          <h3 className="truncate text-lg font-semibold text-[#1d0b1f]">{p.prenom} {p.nom}</h3>
          <p className="font-medium leading-snug text-[#56195b]">{p.metier}</p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-1.5 text-xs">
        {p.domaine && <span className="rounded-full bg-[#56195b]/[.08] px-2.5 py-1 font-medium text-[#56195b]">{p.domaine}</span>}
        {p.situation && <span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-600">{p.situation}</span>}
        {p.ville && <span className="inline-flex items-center gap-1 px-1 text-slate-500"><MapPin className="h-3.5 w-3.5" />{p.ville}</span>}
      </div>
      {p.description && <p className={`mt-4 text-[15px] leading-relaxed text-[#32373c] ${ouvert ? '' : 'line-clamp-3'}`}>{p.description}</p>}
      {(p.description || '').length > 140 && (
        <button type="button" onClick={() => setOuvert((x) => !x)} className="mt-1 self-start text-sm font-medium text-[#56195b] hover:underline">
          {ouvert ? 'Réduire' : 'Lire la suite'}
        </button>
      )}
      {(p.telephone || p.email) && (
        <div className="mt-auto flex flex-wrap gap-2 pt-5">
          {p.telephone && <a href={telLien(p.telephone)} className="inline-flex items-center gap-1.5 rounded-full bg-[#56195b] px-4 py-2 text-sm font-medium text-white hover:bg-[#3f1243]"><Phone className="h-4 w-4" />Appeler</a>}
          {p.email && <a href={`mailto:${p.email}`} className="inline-flex items-center gap-1.5 rounded-full border border-[#56195b]/20 px-4 py-2 text-sm font-medium text-[#56195b] hover:bg-[#56195b]/5"><Mail className="h-4 w-4" />Écrire</a>}
        </div>
      )}
    </article>
  );
}

function Annuaire({ fiches }) {
  const [q, setQ] = useState('');
  const [domaine, setDomaine] = useState('');
  const [ville, setVille] = useState('');
  const domaines = useMemo(() => [...new Set(fiches.map((f) => f.domaine).filter(Boolean))].sort(), [fiches]);
  const villes = useMemo(() => [...new Set(fiches.map((f) => f.ville).filter(Boolean))].sort(), [fiches]);
  const liste = useMemo(() => {
    const t = sansAccent(q.trim());
    return fiches.filter((f) => (!domaine || f.domaine === domaine) && (!ville || f.ville === ville)
      && (!t || sansAccent(`${f.prenom} ${f.nom} ${f.metier} ${f.domaine} ${f.description}`).includes(t)));
  }, [fiches, q, domaine, ville]);
  return (
    <section className="mx-auto max-w-7xl px-4 pt-24 sm:px-6" id="annuaire">
      <Reveal><h2 className="text-[34px] font-semibold tracking-tight text-[#1d0b1f] sm:text-5xl">Trouver une compétence</h2></Reveal>
      <Reveal delai={100}>
        <div className="mt-8 flex flex-col gap-3 rounded-[24px] border border-[#56195b]/10 bg-white p-3 shadow-[0_20px_50px_-35px_rgba(86,25,91,.5)] md:flex-row">
          <label className="flex flex-1 items-center gap-3 rounded-full bg-[#fbf8fb] px-5">
            <Search className="h-5 w-5 text-[#56195b]/60" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Plombier, infirmière, avocat, comptable…"
              className="h-12 w-full bg-transparent text-[15px] outline-none" aria-label="Rechercher une compétence" data-testid="site-competences-recherche" />
            {q && <button type="button" onClick={() => setQ('')} aria-label="Effacer"><X className="h-4 w-4 text-slate-400" /></button>}
          </label>
          <select value={domaine} onChange={(e) => setDomaine(e.target.value)} className="h-12 rounded-full bg-[#fbf8fb] px-5 text-[15px] outline-none" aria-label="Domaine">
            <option value="">Tous les domaines</option>
            {domaines.map((d) => <option key={d}>{d}</option>)}
          </select>
          {villes.length > 1 && (
            <select value={ville} onChange={(e) => setVille(e.target.value)} className="h-12 rounded-full bg-[#fbf8fb] px-5 text-[15px] outline-none" aria-label="Ville">
              <option value="">Toutes les villes</option>
              {villes.map((d) => <option key={d}>{d}</option>)}
            </select>
          )}
        </div>
      </Reveal>
      <p className="mt-6 text-sm text-slate-500">{liste.length} {liste.length > 1 ? 'personnes' : 'personne'}</p>
      {liste.length ? (
        <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {liste.map((f, k) => <Reveal key={f.id} delai={(k % 3) * 80}><Fiche p={f} /></Reveal>)}
        </div>
      ) : (
        <p className="mt-6 rounded-[24px] bg-[#fbf8fb] p-8 text-center text-[#32373c]">
          {fiches.length ? 'Aucune personne ne correspond à cette recherche.' : 'Les premières fiches arrivent bientôt. Soyez le premier à partager votre compétence !'}
        </p>
      )}
    </section>
  );
}

function Formulaire({ p, onAjout }) {
  const { villes } = useMatriceOptions();
  const [identite, setIdentite] = useState({ prenom: '', nom: '', ville: '', site_web: '' });
  const [matrice, setMatrice] = useState(MATRICE_VIDE);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState('');
  const [fini, setFini] = useState(false);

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
      setFini(true); onAjout();
    } catch { setErreur("L'envoi n'a pas abouti. Vérifiez votre connexion."); } finally { setEnvoi(false); }
  };

  return (
    <section className="mx-auto max-w-7xl px-4 py-24 sm:px-6" id="ajouter">
      <div className="grid gap-10 overflow-hidden rounded-[36px] bg-[#1d0b1f] p-6 text-white sm:p-12 lg:grid-cols-[1fr_1.2fr] lg:gap-16">
        <div>
          <Reveal><h2 className="text-[34px] font-semibold leading-tight tracking-tight sm:text-5xl">{p.cta_titre}</h2></Reveal>
          <Reveal delai={100}><p className="mt-5 text-lg leading-relaxed text-white/70">{p.cta_texte}</p></Reveal>
          {p.telephone && <Reveal delai={200}><p className="mt-8 text-white/60">Une question ?</p><a href={telLien(p.telephone)} className="text-2xl font-semibold hover:underline">{p.telephone}</a></Reveal>}
        </div>
        {fini ? (
          <div className="rounded-[24px] bg-white p-8 text-center text-[#1d0b1f]" data-testid="site-competences-merci">
            <CheckCircle2 className="mx-auto h-12 w-12 text-[#56195b]" />
            <h3 className="mt-4 text-2xl font-semibold">Merci, c'est enregistré !</h3>
            <p className="mt-2 text-[#32373c]">Votre fiche apparaît maintenant dans l'annuaire.</p>
          </div>
        ) : (
          <form onSubmit={envoyer} noValidate className="rounded-[24px] bg-white p-5 text-[#1d0b1f] sm:p-8">
            <div className="grid gap-4 sm:grid-cols-2">
              <div><label htmlFor="c-prenom" className={etiquette}>Prénom *</label><input id="c-prenom" className={champ} maxLength={60} value={identite.prenom} onChange={(e) => setIdentite({ ...identite, prenom: e.target.value })} /></div>
              <div><label htmlFor="c-nom" className={etiquette}>Nom *</label><input id="c-nom" className={champ} maxLength={60} value={identite.nom} onChange={(e) => setIdentite({ ...identite, nom: e.target.value })} /></div>
            </div>
            <div className="mt-4">
              <label htmlFor="c-ville" className={etiquette}>Ville de votre église *</label>
              <select id="c-ville" className={champ} value={identite.ville} onChange={(e) => setIdentite({ ...identite, ville: e.target.value })}>
                <option value="">Choisissez votre ville</option>
                {villes.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
            </div>
            <input type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" value={identite.site_web} onChange={(e) => setIdentite({ ...identite, site_web: e.target.value })} />
            <div className="mt-4"><MatriceChamps value={matrice} onChange={setMatrice} /></div>
            {erreur && <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{erreur}</p>}
            <button type="submit" disabled={envoi} data-testid="site-competences-envoyer"
              className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#56195b] text-[15px] font-semibold text-white transition hover:bg-[#3f1243] disabled:opacity-60">
              {envoi && <Loader2 className="h-4 w-4 animate-spin" />}Ajouter ma fiche
            </button>
          </form>
        )}
      </div>
    </section>
  );
}

export default function PageCompetences({ p }) {
  const [fiches, setFiches] = useState([]);
  const charger = () => fetch(`${API}/api/competences/public`).then((r) => (r.ok ? r.json() : [])).then((d) => setFiches(Array.isArray(d) ? d : [])).catch(() => {});
  useEffect(() => {
    charger();
    if (window.location.hash === '#ajouter') setTimeout(() => document.getElementById('ajouter')?.scrollIntoView({ behavior: 'smooth' }), 400);
  }, []);
  if (!p) return null;
  return (
    <>
      <BandeauPage sur={p.sur} titre={p.titre} accroche={p.accroche} image={p.image} noirBlanc={p.noir_blanc} />
      <section className="mx-auto grid max-w-7xl gap-12 overflow-x-clip px-4 pt-24 sm:px-6 lg:grid-cols-[1.3fr_1fr]">
        <Reveal><p className="text-xl leading-relaxed text-[#32373c] sm:text-2xl">{p.texte}</p></Reveal>
        <div className="space-y-6">
          {(p.points || []).filter((x) => x.titre).map((x, k) => (
            <Reveal key={x.titre} delai={k * 100} de="droite">
              <div className="flex gap-5">
                <span className="text-3xl font-semibold text-[#56195b]/30">{String(k + 1).padStart(2, '0')}</span>
                <div><h3 className="text-lg font-semibold text-[#1d0b1f]">{x.titre}</h3><p className="mt-1 text-[#32373c]">{x.texte}</p></div>
              </div>
            </Reveal>
          ))}
          <div className="flex flex-wrap gap-3 pt-2">
            <BoutonPill href="#annuaire">Trouver quelqu'un</BoutonPill>
            <a href="#ajouter" className="inline-flex items-center gap-2 rounded-full border border-[#56195b]/20 px-6 py-3 font-semibold text-[#56195b] hover:bg-[#56195b]/5">Ajouter ma fiche<ArrowDown className="h-4 w-4" /></a>
          </div>
        </div>
      </section>
      <Annuaire fiches={fiches} />
      <Formulaire p={p} onAjout={charger} />
    </>
  );
}
