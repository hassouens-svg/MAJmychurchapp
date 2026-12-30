import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, BadgeCheck, Download, Loader2, Search } from 'lucide-react';
import { toast } from 'sonner';
import AppShell from '../components/AppShell';
import { Apercu, BadgeEvenement, BadgeStandard, TAILLE_DEFAUT, exporterBadgesPdf, largeurPour, usePolicesBadges } from '../components/stars/Badges';
import { dateLongue, starsApi, useVilleStars } from '../lib/stars';

/**
 * Badges STARS : deux onglets.
 * - Standard : toutes les STARS de la ville, avec les départements où elles servent (fond bleu).
 * - Événement : les inscrits d'un planning d'événement, par défaut ceux qui n'ont pas de badge (noir et bordeaux).
 * Aperçu, choix des badges à imprimer (clic), export PDF (6 badges par page A4).
 */

const champ = 'h-9 rounded-md border border-slate-200 bg-white px-3 text-sm outline-none focus:border-indigo-500';
const onglet = (actif) => `rounded-md px-4 py-2 text-sm font-semibold ${actif ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`;

function Export({ badges, rendu, fichier, taille }) {
  const zone = useRef(null);
  const [progres, setProgres] = useState(null);
  const lancer = async () => {
    if (!badges.length) { toast.error('Aucun badge sélectionné.'); return; }
    setProgres([0, badges.length]);
    try {
      await new Promise((r) => setTimeout(r, 120));
      await Promise.all([...zone.current.querySelectorAll('img')].map((im) => (im.complete ? null : new Promise((r) => { im.onload = r; im.onerror = r; }))));
      await exporterBadgesPdf(zone.current, fichier, (i, n) => setProgres([i, n]), taille);
      toast.success(`${badges.length} badge${badges.length > 1 ? 's' : ''} exporté${badges.length > 1 ? 's' : ''}.`);
    } catch (e) { toast.error(`Export impossible : ${e.message}`); } finally { setProgres(null); }
  };
  return (
    <>
      <button type="button" onClick={lancer} disabled={!!progres || !badges.length} data-testid="badges-exporter"
        className="inline-flex h-9 items-center gap-1.5 rounded-md bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">
        {progres ? <><Loader2 className="h-4 w-4 animate-spin" />{progres[0]} / {progres[1]}</> : <><Download className="h-4 w-4" />Exporter le PDF ({badges.length})</>}
      </button>
      {/* Rendu pleine taille, hors écran, pour l'export */}
      {progres && (
        <div ref={zone} aria-hidden style={{ position: 'fixed', left: -20000, top: 0 }}>
          {badges.map((b) => <div key={b.cle} data-badge>{rendu(b, false)}</div>)}
        </div>
      )}
    </>
  );
}

function Grille({ badges, exclus, basculer, rendu, largeur }) {
  if (!badges.length) return <p className="rounded-xl bg-white p-10 text-center text-slate-500">Aucun badge à afficher avec ces filtres.</p>;
  return (
    <div className="flex flex-wrap gap-4" data-testid="badges-grille">
      {badges.map((b) => (
        <div key={b.cle} className="flex flex-col items-center gap-1.5">
          <Apercu largeur={largeur} choisi={!exclus.has(b.cle)} onClick={() => basculer(b.cle)} titre="Cliquer pour inclure ou exclure">{rendu(b, true)}</Apercu>
          <p className="max-w-[192px] truncate text-xs text-slate-600">{b.libelle}</p>
        </div>
      ))}
    </div>
  );
}

function useExclusion() {
  const [exclus, setExclus] = useState(new Set());
  const basculer = (k) => setExclus((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  return { exclus, basculer, tout: () => setExclus(new Set()), aucun: (cles) => setExclus(new Set(cles)) };
}

function OngletStandard({ ville, taille }) {
  const largeur = largeurPour(taille);
  const [ctx, setCtx] = useState(null);
  const [dept, setDept] = useState('');
  const [q, setQ] = useState('');
  const { exclus, basculer, tout, aucun } = useExclusion();
  useEffect(() => { if (ville) starsApi('/contexte', { params: { ville } }).then(setCtx).catch((e) => toast.error(e.message)); }, [ville]);
  const badges = useMemo(() => (ctx?.stars || [])
    .filter((s) => String(s.statut || 'actif').toLowerCase().startsWith('actif'))
    .filter((s) => !dept || (s.departements || []).includes(dept))
    .filter((s) => `${s.prenom} ${s.nom}`.toLowerCase().includes(q.toLowerCase()))
    .map((s) => ({ cle: s.id, prenom: (s.prenom || '').trim(), nom: (s.nom || '').trim(), departements: s.departements || [], libelle: `${s.prenom || ''} ${s.nom || ''}`.trim() })), [ctx, dept, q]);
  const choisis = badges.filter((b) => !exclus.has(b.cle));
  const rendu = (b, arrondi) => <BadgeStandard prenom={b.prenom} nom={b.nom} departements={b.departements} ville={ville} arrondi={arrondi} largeur={largeur} />;
  if (!ctx) return <div className="h-64 animate-pulse rounded-xl bg-white" />;
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <select className={champ} value={dept} onChange={(e) => setDept(e.target.value)} aria-label="Département">
          <option value="">Tous les départements</option>
          {(ctx.departements || []).filter((d) => d.effectif).map((d) => <option key={d.nom} value={d.nom}>{d.nom} ({d.effectif})</option>)}
        </select>
        <div className="relative"><Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input className={`${champ} pl-8`} placeholder="Rechercher une STAR" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <button type="button" onClick={tout} className="text-sm font-medium text-indigo-700 hover:underline">Tout sélectionner</button>
        <button type="button" onClick={() => aucun(badges.map((b) => b.cle))} className="text-sm font-medium text-slate-500 hover:underline">Tout désélectionner</button>
        <div className="flex-1" />
        <Export taille={taille} badges={choisis} rendu={rendu} fichier={`Badges STARS ${ville}${dept ? ` ${dept}` : ''}`} />
      </div>
      <p className="mb-3 text-sm text-slate-500">{badges.length} STAR{badges.length > 1 ? 'S' : ''} · {choisis.length} sélectionnée{choisis.length > 1 ? 's' : ''}. Cliquez sur un badge pour l&apos;exclure de l&apos;impression.</p>
      <Grille badges={badges} exclus={exclus} basculer={basculer} rendu={rendu} largeur={largeur} />
    </>
  );
}

function OngletEvenement({ ville, planningInitial, deptInitial, taille }) {
  const largeur = largeurPour(taille);
  const [collectes, setCollectes] = useState(null);
  const [id, setId] = useState(planningInitial || '');
  const [data, setData] = useState(null);
  const [qui, setQui] = useState('sans'); // sans | tous
  const [depts, setDepts] = useState(deptInitial ? [deptInitial] : []); // vide = tous les départements
  const [titre1, setTitre1] = useState('STAR');
  const [titre2, setTitre2] = useState('EN SERVICE');
  const [evenement, setEvenement] = useState('');
  const [logo, setLogo] = useState('');
  const [sauve, setSauve] = useState(true);
  const { exclus, basculer, tout, aucun } = useExclusion();
  const initialiser = (c) => {
    const b = c?.badge;
    const nuit = /travers/i.test(c?.titre || '');
    setTitre1(b?.titre1 || 'STAR'); setTitre2(b ? b.titre2 : 'EN SERVICE');
    setEvenement(b ? b.evenement : (c?.titre || '').replace(/^planning de service( du| de la| de| des)?\s*/i, ''));
    setLogo(b ? b.logo : (nuit ? '/badges/nuit-de-la-traversee.png' : ''));
    setSauve(true);
  };
  const changer = (f) => (v) => { f(v); setSauve(false); };
  const enregistrerModele = async () => {
    try {
      await starsApi(`/collectes/${id}`, { method: 'PUT', body: { badge: { modele: 'evenement', titre1, titre2, evenement, logo } } });
      setSauve(true); toast.success('Modèle de badge enregistré pour ce planning.');
    } catch (e) { toast.error(e.message); }
  };
  const choisirLogo = (fichier) => {
    if (!fichier) return;
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 700 / img.width, 420 / img.height);
      const cv = document.createElement('canvas'); cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      changer(setLogo)(cv.toDataURL('image/png')); URL.revokeObjectURL(img.src);
    };
    img.onerror = () => toast.error('Image illisible.');
    img.src = URL.createObjectURL(fichier);
  };
  useEffect(() => {
    if (!ville) return;
    starsApi('/collectes', { params: { ville } }).then((d) => {
      setCollectes(d.collectes || []);
      if (!planningInitial && d.collectes?.length) setId(d.collectes[0].id);
    }).catch((e) => toast.error(e.message));
  }, [ville, planningInitial]);
  const charger = (init) => id && starsApi(`/collectes/${id}/reponses`).then((d) => {
    setData(d);
    if (init) initialiser(d.collecte);
  }).catch((e) => toast.error(e.message));
  const premier = React.useRef(true);
  useEffect(() => { setData(null); if (!premier.current) setDepts([]); premier.current = false; charger(true); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  const reps = (data?.reponses || []).filter((r) => r.statut !== 'a_valider');
  const parQui = reps.filter((r) => qui === 'tous' || r.badge === 'non');
  const deptsDispo = [...new Set(parQui.map((r) => r.departement))].sort((a, b) => a.localeCompare(b, 'fr'))
    .map((d) => [d, parQui.filter((r) => r.departement === d).length]);
  const basculerDept = (d) => setDepts((l) => (l.includes(d) ? l.filter((x) => x !== d) : [...l, d]));
  const badges = parQui.filter((r) => !depts.length || depts.includes(r.departement))
    .sort((a, b) => a.departement.localeCompare(b.departement, 'fr') || `${a.prenom}`.localeCompare(`${b.prenom}`, 'fr'))
    .map((r) => ({ cle: r.id, prenom: r.prenom, nom: r.nom_famille, departement: r.departement, libelle: `${r.nom} · ${r.departement}` }));
  const choisis = badges.filter((b) => !exclus.has(b.cle));
  const rendu = (b, arrondi) => <BadgeEvenement prenom={b.prenom} nom={b.nom} departement={b.departement} titre1={titre1} titre2={titre2} evenement={evenement} logo={logo} arrondi={arrondi} largeur={largeur} />;
  if (!collectes) return <div className="h-64 animate-pulse rounded-xl bg-white" />;
  if (!collectes.length) return <p className="rounded-xl bg-white p-10 text-center text-slate-500">Aucun planning d&apos;événement. Créez-en un dans « Plannings d&apos;événement ».</p>;
  const sans = reps.filter((r) => r.badge === 'non').length;
  return (
    <>
      <div className="mb-3 grid gap-3 rounded-xl border border-slate-200 bg-white p-4 lg:grid-cols-[1.3fr_1fr]">
        <div className="space-y-2">
          <label className="block text-xs font-medium text-slate-600">Planning
            <select className={`${champ} mt-1 w-full`} value={id} onChange={(e) => setId(e.target.value)} data-testid="badges-planning">
              {collectes.map((c) => <option key={c.id} value={c.id}>{c.titre}{c.date ? ` · ${dateLongue(c.date)}` : ''}{c.sans_badge ? ` · ${c.sans_badge} sans badge` : ''}</option>)}
            </select>
          </label>
          <div className="flex gap-1 rounded-md bg-slate-100 p-1 text-sm">
            <button type="button" onClick={() => setQui('sans')} className={onglet(qui === 'sans')} data-testid="badges-sans">Sans badge ({sans})</button>
            <button type="button" onClick={() => setQui('tous')} className={onglet(qui === 'tous')}>Tous les inscrits ({reps.length})</button>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <label className="block text-xs font-medium text-slate-600">Grand titre<input className={`${champ} mt-1 w-full`} value={titre1} onChange={(e) => changer(setTitre1)(e.target.value.toUpperCase())} /></label>
          <label className="block text-xs font-medium text-slate-600">Sous-titre<input className={`${champ} mt-1 w-full`} value={titre2} onChange={(e) => changer(setTitre2)(e.target.value.toUpperCase())} /></label>
          <label className="col-span-2 block text-xs font-medium text-slate-600">Nom de l&apos;événement sur le badge (facultatif)<input className={`${champ} mt-1 w-full`} value={evenement} onChange={(e) => changer(setEvenement)(e.target.value)} placeholder="Nuit de la Traversée" data-testid="badges-evenement" /></label>
        </div>
        <div className="flex flex-wrap items-end gap-3 border-t border-slate-100 pt-3 lg:col-span-2">
          <div className="flex items-end gap-2 text-xs font-medium text-slate-600">
              <div>Logo de l&apos;événement
                <div className="mt-1 flex items-center gap-2">
                  <label className="inline-flex h-9 cursor-pointer items-center rounded-md border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50">
                    {logo ? 'Changer le logo' : 'Choisir une image'}
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => { choisirLogo(e.target.files?.[0]); e.target.value = ''; }} data-testid="badges-logo" />
                  </label>
                  {logo && <img src={logo} alt="" className="h-9 rounded bg-rose-900 px-1" />}
                  {logo && <button type="button" onClick={() => changer(setLogo)('')} className="text-sm text-slate-500 hover:underline">Retirer</button>}
                  {logo !== '/badges/nuit-de-la-traversee.png' && <button type="button" onClick={() => changer(setLogo)('/badges/nuit-de-la-traversee.png')} className="text-sm text-indigo-700 hover:underline">Logo Nuit de la Traversée</button>}
                </div>
              </div>
            </div>
          <div className="flex-1" />
          <button type="button" onClick={enregistrerModele} disabled={sauve} data-testid="modele-enregistrer"
            className="inline-flex h-9 items-center rounded-md border border-indigo-200 bg-indigo-50 px-3 text-sm font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50">
            {sauve ? 'Modèle enregistré' : 'Enregistrer ce modèle pour le planning'}
          </button>
        </div>
      </div>
      {deptsDispo.length > 1 && (
        <div className="mb-3 flex flex-wrap items-center gap-1.5" data-testid="badges-filtre-depts">
          <span className="mr-1 text-xs font-medium text-slate-600">Départements :</span>
          <button type="button" onClick={() => setDepts([])} className={`rounded-full border px-3 py-1 text-xs font-semibold ${!depts.length ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'}`}>Tous</button>
          {deptsDispo.map(([d, n]) => (
            <button key={d} type="button" onClick={() => basculerDept(d)} aria-pressed={depts.includes(d)}
              className={`rounded-full border px-3 py-1 text-xs font-semibold ${depts.includes(d) ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'}`}>{d} ({n})</button>
          ))}
        </div>
      )}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => charger(false)} className="text-sm font-medium text-slate-600 hover:underline">Actualiser</button>
        <button type="button" onClick={tout} className="text-sm font-medium text-indigo-700 hover:underline">Tout sélectionner</button>
        <button type="button" onClick={() => aucun(badges.map((b) => b.cle))} className="text-sm font-medium text-slate-500 hover:underline">Tout désélectionner</button>
        <div className="flex-1" />
        <Export taille={taille} badges={choisis} rendu={rendu} fichier={`Badges ${data?.collecte?.titre || 'événement'}${depts.length ? ` ${depts.join(' ')}` : ''}`} />
      </div>
      {!data ? <div className="h-64 animate-pulse rounded-xl bg-white" /> : <Grille badges={badges} exclus={exclus} basculer={basculer} rendu={rendu} largeur={largeur} />}
    </>
  );
}

function lireTaille() {
  try { const t = JSON.parse(localStorage.getItem('badges_taille') || 'null'); if (t?.l > 0 && t?.h > 0) return t; } catch { /* rien */ }
  return TAILLE_DEFAUT;
}

export default function StarsBadgesPage() {
  usePolicesBadges();
  const [taille, setTailleBrute] = useState(lireTaille);
  const setTaille = (t) => { setTailleBrute(t); localStorage.setItem('badges_taille', JSON.stringify(t)); };
  const cm = (v, min, max) => Math.min(max, Math.max(min, Math.round((parseFloat(String(v).replace(',', '.')) || 0) * 10) / 10));
  const navigate = useNavigate();
  const { ville, params, setParams } = useVilleStars();
  const vue = params.get('onglet') === 'evenement' ? 'evenement' : 'standard';
  const changer = (v) => { const p = new URLSearchParams(params); p.set('onglet', v); p.delete('planning'); setParams(p, { replace: true }); };
  return (
    <AppShell>
      <div className="mx-auto max-w-7xl px-4 py-6">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-indigo-600">Ministère des STARS · {ville}</p>
            <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-slate-900"><BadgeCheck className="h-6 w-6 text-indigo-600" />Badges STARS</h1>
            <p className="text-sm text-slate-500">Prévisualisez, choisissez, puis exportez en PDF (plusieurs badges par page A4, à la taille choisie).</p>
          </div>
          <button type="button" onClick={() => navigate(`/ministere-stars/tableau-de-bord?ville=${encodeURIComponent(ville)}`)} className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50"><ArrowLeft className="h-4 w-4" />Tableau de bord STARS</button>
        </div>
        <div className="mb-5 inline-flex gap-1 rounded-lg bg-slate-200/70 p-1">
          <button type="button" onClick={() => changer('standard')} className={onglet(vue === 'standard')} data-testid="onglet-standard">Badges standard</button>
          <button type="button" onClick={() => changer('evenement')} className={onglet(vue === 'evenement')} data-testid="onglet-evenement">Badges d&apos;événement</button>
        </div>
        <div className="mb-5 ml-0 flex flex-wrap items-center gap-2 text-sm sm:ml-4 sm:inline-flex" data-testid="badges-taille">
          <span className="font-medium text-slate-600">Taille du badge :</span>
          <input type="number" step="0.5" min="3" max="19" value={taille.l} onChange={(e) => setTaille({ ...taille, l: cm(e.target.value, 3, 19) })} className={`${champ} w-20`} aria-label="Largeur en cm" data-testid="taille-l" />
          <span className="text-slate-500">×</span>
          <input type="number" step="0.5" min="3" max="27" value={taille.h} onChange={(e) => setTaille({ ...taille, h: cm(e.target.value, 3, 27) })} className={`${champ} w-20`} aria-label="Hauteur en cm" data-testid="taille-h" />
          <span className="text-slate-500">cm (largeur × hauteur)</span>
          {(taille.l !== TAILLE_DEFAUT.l || taille.h !== TAILLE_DEFAUT.h) && <button type="button" onClick={() => setTaille(TAILLE_DEFAUT)} className="text-indigo-700 hover:underline">7 × 10 cm</button>}
        </div>
        {ville && (vue === 'standard' ? <OngletStandard ville={ville} taille={taille} /> : <OngletEvenement ville={ville} planningInitial={params.get('planning') || ''} deptInitial={params.get('dept') || ''} taille={taille} />)}
      </div>
    </AppShell>
  );
}
