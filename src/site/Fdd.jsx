import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUp, CalendarPlus, Check, ChevronRight, Copy, Footprints, HeartHandshake, Loader2, Mail, MapPin, Navigation, Pause, Phone, Play, Share2, ShieldCheck, X,
} from 'lucide-react';
import { API, Reveal, itineraire, prochainDirect, telLien } from './commun';
import { Appel, Points, Presentation } from './Pages';

/**
 * Page « Familles de disciples » : un lieu d'écoute et d'accueil (diaporama, rendez-vous de la semaine,
 * numéros d'urgence, lettre d'encouragement hebdomadaire, comment rejoindre une famille, « la porte est ouverte »).
 * Tout le contenu vient de pages.fdd (Hyper Admin, onglet « Site public »).
 */

const ROSE = '#56195b';

/** Première heure lue dans un horaire libre (« 20h30 – 21h30 », « À partir de 19h30 »…). */
const heureDe = (t) => {
  const m = String(t || '').match(/(\d{1,2})\s*[h:]\s*(\d{2})?/i);
  return m ? `${m[1]}:${m[2] || '00'}` : null;
};
const heureLisible = (hhmm) => { const [h, m] = hhmm.split(':'); return `${+h} h${m !== '00' ? ` ${m}` : ''}`; };

function useMaintenant(pas = 30000) {
  const [t, setT] = useState(Date.now());
  useEffect(() => { const i = setInterval(() => setT(Date.now()), pas); return () => clearInterval(i); }, [pas]);
  return t;
}

/** Fichier agenda (.ics) d'un rendez-vous hebdomadaire. */
function telechargerIcs(r, adresse) {
  const h = heureDe(r.horaire);
  const jours = { lundi: 'MO', mardi: 'TU', mercredi: 'WE', jeudi: 'TH', vendredi: 'FR', samedi: 'SA', dimanche: 'SU' };
  const idx = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'].indexOf((r.jour || '').toLowerCase());
  const d = new Date();
  d.setDate(d.getDate() + ((idx - d.getDay() + 7) % 7));
  const [hh, mm] = (h || '19:00').split(':');
  const deux = (n) => String(n).padStart(2, '0');
  const debut = `${d.getFullYear()}${deux(d.getMonth() + 1)}${deux(d.getDate())}T${deux(hh)}${mm}00`;
  const fin = `${d.getFullYear()}${deux(d.getMonth() + 1)}${deux(d.getDate())}T${deux(Math.min(23, +hh + 2))}${mm}00`;
  const esc = (t) => String(t || '').replace(/[,;\\]/g, (c) => `\\${c}`).replace(/\n/g, '\\n');
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ICC Dijon//Site//FR', 'BEGIN:VEVENT', `UID:${r.id || r.jour}@icc-dijon`,
    `DTSTART;TZID=Europe/Paris:${debut}`, `DTEND;TZID=Europe/Paris:${fin}`, `RRULE:FREQ=WEEKLY;BYDAY=${jours[(r.jour || '').toLowerCase()] || 'SU'}`,
    `SUMMARY:${esc(r.titre)}`, `DESCRIPTION:${esc(r.description)}`, `LOCATION:${esc(r.lieu && r.lieu !== 'ICC Dijon' ? r.lieu : adresse)}`,
    'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  const a = document.createElement('a'); a.href = url; a.download = `${r.titre || 'rendez-vous'}.ics`; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

// --- Diaporama d'accueil ---------------------------------------------------------------------

function Diaporama({ diapos }) {
  const liste = (diapos || []).filter((d) => d.titre || d.image);
  const [i, setI] = useState(0);
  const [pause, setPause] = useState(false);
  useEffect(() => {
    if (pause || liste.length < 2 || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    const t = setTimeout(() => setI((x) => (x + 1) % liste.length), 6000);
    return () => clearTimeout(t);
  }, [i, pause, liste.length]);
  if (!liste.length) return null;
  return (
    <section className="relative isolate h-[88svh] min-h-[520px] overflow-hidden bg-[#141014]" aria-roledescription="carrousel" data-testid="fdd-diaporama">
      {liste.map((d, k) => (
        <div key={`${d.titre}-${k}`} className={`absolute inset-0 transition-opacity duration-[1.2s] ${k === i ? 'opacity-100' : 'opacity-0'}`} aria-hidden={k !== i}>
          {d.image && <img src={d.image} alt="" className="h-full w-full object-cover" style={k === i ? { animation: 'sp-kenburns 9s ease-out forwards' } : undefined} fetchPriority={k === 0 ? 'high' : 'auto'} />}
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/20" />
          <div className="absolute inset-x-0 bottom-0 mx-auto max-w-7xl px-4 pb-28 sm:px-6 sm:pb-32">
            <h1 className={`max-w-3xl text-[42px] font-semibold leading-[1.04] tracking-[-0.02em] text-white transition-all duration-1000 sm:text-7xl ${k === i ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0'}`}>{d.titre}</h1>
            {d.texte && <p className={`mt-5 max-w-xl text-lg text-white/80 transition-all delay-150 duration-1000 sm:text-xl ${k === i ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0'}`}>{d.texte}</p>}
            {d.bouton && (
              <a href={d.cible || '#chaque-semaine'} tabIndex={k === i ? 0 : -1}
                className={`mt-8 inline-flex min-h-[48px] items-center rounded-full bg-white px-6 font-medium text-[#1d0b1f] transition-all delay-300 duration-1000 hover:bg-white/90 ${k === i ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0'}`}>{d.bouton}</a>
            )}
          </div>
        </div>
      ))}
      {liste.length > 1 && (
        <div className="absolute inset-x-0 bottom-8 mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2 rounded-full bg-black/30 px-3 py-2 backdrop-blur">
            {liste.map((d, k) => (
              <button key={k} type="button" onClick={() => setI(k)} aria-label={`Diapositive ${k + 1}`}
                className={`h-2 rounded-full transition-all duration-500 ${k === i ? 'w-8 bg-white' : 'w-2 bg-white/50 hover:bg-white/80'}`} />
            ))}
          </div>
          <button type="button" onClick={() => setPause((p) => !p)} aria-label={pause ? 'Reprendre le défilement' : 'Mettre en pause'}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-black/30 text-white backdrop-blur hover:bg-black/50">
            {pause ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
          </button>
        </div>
      )}
    </section>
  );
}

// --- Prochain rendez-vous --------------------------------------------------------------------

function ProchainRdv({ programme, badges, adresse }) {
  const maintenant = useMaintenant();
  const prochain = useMemo(() => {
    const creneaux = (programme || []).map((r) => ({ jour: r.jour, heure: heureDe(r.horaire), titre: r.id || r.titre })).filter((c) => c.heure);
    const p = prochainDirect(creneaux, 120, maintenant);
    if (!p) return null;
    const r = programme.find((x) => (x.id || x.titre) === p.titre);
    return r ? { ...p, r } : null;
  }, [programme, maintenant]);
  const quand = () => {
    if (!prochain) return '';
    const jourDe = (ms) => new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', weekday: 'long', day: 'numeric', month: 'numeric' }).format(new Date(ms));
    const auj = jourDe(maintenant), cible = jourDe(prochain.debut), demain = jourDe(maintenant + 86400000);
    const h = heureLisible(heureDe(prochain.r.horaire));
    if (cible === auj) return `Aujourd'hui · à partir de ${h}`;
    if (cible === demain) return `Demain · à partir de ${h}`;
    return `${prochain.r.jour} · à partir de ${h}`;
  };
  const reste = prochain ? Math.max(0, Math.round((prochain.debut - maintenant) / 60000)) : 0;
  return (
    <section className="relative z-10 mx-auto -mt-px max-w-7xl px-4 pt-6 sm:px-6">
      {!!badges?.length && (
        <ul className="flex flex-wrap gap-2">
          {badges.filter(Boolean).map((b) => (
            <li key={b} className="inline-flex items-center gap-1.5 rounded-full border border-[#56195b]/10 bg-[#fbf8fb] px-3 py-1.5 text-sm text-[#32373c]"><Check className="h-3.5 w-3.5 text-[#56195b]" />{b}</li>
          ))}
        </ul>
      )}
      {prochain && (
        <Reveal className="mt-4 max-w-xl rounded-[22px] border border-[#56195b]/10 bg-white p-5 shadow-[0_18px_40px_-30px_rgba(86,25,91,.6)]" data-testid="fdd-prochain">
          <div className="flex flex-wrap items-center gap-2 text-sm font-medium text-[#56195b]">
            <span>{quand()}</span>
            <span className="rounded-full bg-[#56195b]/10 px-2.5 py-0.5 text-xs">
              {prochain.enDirect ? 'En ce moment' : reste < 60 ? `Commence dans ${reste} min` : reste < 1440 ? `Commence dans ${Math.floor(reste / 60)} h ${String(reste % 60).padStart(2, '0')}` : `Dans ${Math.round(reste / 1440)} j`}
            </span>
          </div>
          <h2 className="mt-2 text-xl font-semibold text-[#1d0b1f]">{prochain.r.titre}</h2>
          {prochain.r.description && <p className="mt-1 text-[15px] text-[#32373c]">{prochain.r.description}</p>}
          <button type="button" onClick={() => telechargerIcs(prochain.r, adresse)} className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-[#56195b] hover:underline">
            <CalendarPlus className="h-4 w-4" />Ajouter à mon agenda
          </button>
        </Reveal>
      )}
    </section>
  );
}

// --- Rendez-vous de la semaine (programme du site) ------------------------------------------

function DetailRdv({ r, adresse, contact, onClose }) {
  useEffect(() => {
    const f = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', f); document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', f); document.body.style.overflow = ''; };
  }, [onClose]);
  const surPlace = !r.lieu || /icc|église|eglise/i.test(r.lieu);
  return (
    <div className="fixed inset-0 z-[2000] flex items-end justify-center bg-black/60 p-0 backdrop-blur-sm sm:items-center sm:p-6" onClick={onClose} role="dialog" aria-modal="true" aria-label={r.titre}>
      <div className="max-h-[92svh] w-full max-w-3xl overflow-y-auto rounded-t-[28px] bg-white sm:rounded-[28px]" onClick={(e) => e.stopPropagation()}>
        <div className="grid sm:grid-cols-[1fr_1.1fr]">
          {r.affiche && <img src={r.affiche} alt={`Affiche : ${r.titre}`} className="max-h-[48svh] w-full bg-[#1d0b1f] object-contain sm:max-h-none sm:rounded-l-[28px]" />}
          <div className="relative p-6 sm:p-8">
            <button type="button" onClick={onClose} aria-label="Fermer" className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 hover:bg-slate-200"><X className="h-4 w-4" /></button>
            <p className="text-sm font-semibold uppercase tracking-[.14em] text-[#56195b]">{r.jour}</p>
            <h3 className="mt-2 pr-10 text-2xl font-semibold text-[#1d0b1f]">{r.titre}</h3>
            {r.horaire && <p className="mt-4 font-medium text-[#1d0b1f]">{r.horaire}</p>}
            {r.lieu && <p className="mt-1 flex items-start gap-1.5 text-[#32373c]"><MapPin className="mt-0.5 h-4 w-4 shrink-0" />{r.lieu}{surPlace && adresse ? ` · ${adresse}` : ''}</p>}
            {r.description && <p className="mt-4 leading-relaxed text-[#32373c]">{r.description}</p>}
            <div className="mt-6 flex flex-wrap gap-2">
              <button type="button" onClick={() => telechargerIcs(r, adresse)} className="inline-flex items-center gap-1.5 rounded-full bg-[#56195b] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#3f1243]"><CalendarPlus className="h-4 w-4" />Ajouter à mon agenda</button>
              {surPlace && contact && <a href={itineraire(contact)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-full border border-[#56195b]/20 px-4 py-2.5 text-sm font-medium text-[#56195b] hover:bg-[#56195b]/5"><Navigation className="h-4 w-4" />Itinéraire</a>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function ChaqueSemaine({ p, programme, contact }) {
  const [ouvert, setOuvert] = useState(null);
  const liste = (programme || []).filter((r) => r.titre);
  if (!liste.length) return null;
  return (
    <section className="mx-auto max-w-7xl scroll-mt-24 px-4 pt-24 sm:px-6" id="chaque-semaine">
      <Reveal><h2 className="text-[34px] font-semibold tracking-tight text-[#1d0b1f] sm:text-5xl">{p.semaine_titre || 'Chaque semaine'}</h2></Reveal>
      {p.semaine_texte && <Reveal delai={80}><p className="mt-4 max-w-2xl text-lg text-[#32373c]">{p.semaine_texte}</p></Reveal>}
      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {liste.map((r, k) => (
          <Reveal key={r.id || r.titre} delai={k * 70} className="h-full">
            <button type="button" onClick={() => setOuvert(r)} data-testid="fdd-rdv"
              className="group relative block aspect-[3/4] w-full overflow-hidden rounded-[22px] bg-[#1d0b1f] text-left focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#56195b]/40">
              {r.affiche && <img src={r.affiche} alt="" loading="lazy" className="sp-zoom-img h-full w-full object-cover object-top" />}
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-transparent" />
              <span className="absolute left-3 top-3 rounded-full bg-white px-3 py-1 text-xs font-semibold text-[#1d0b1f]">{r.jour}{heureDe(r.horaire) ? `, ${heureLisible(heureDe(r.horaire))}` : ''}</span>
              <span className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-[#1d0b1f] transition group-hover:translate-x-0.5"><ChevronRight className="h-4 w-4" /></span>
              <div className="absolute inset-x-0 bottom-0 p-4">
                {r.lieu && <p className="text-xs font-medium text-white/70">{r.lieu}</p>}
                <h3 className="mt-1 text-lg font-semibold leading-tight text-white">{r.titre}</h3>
                {r.description && <p className="mt-1.5 line-clamp-2 text-sm text-white/75">{r.description}</p>}
              </div>
            </button>
          </Reveal>
        ))}
      </div>
      {ouvert && <DetailRdv r={ouvert} adresse={contact?.adresse} contact={contact} onClose={() => setOuvert(null)} />}
    </section>
  );
}

// --- Santé, accueil ---------------------------------------------------------------------------

function Numeros({ numeros, compact }) {
  return (
    <div className={`grid gap-2 ${compact ? '' : 'sm:grid-cols-3'}`}>
      {(numeros || []).filter((n) => n.numero).map((n) => (
        <a key={n.numero} href={telLien(n.numero)} className="group flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 transition hover:border-[#56195b]/40">
          <span><span className="block text-2xl font-semibold text-[#56195b]">{n.numero}</span><span className="text-xs text-slate-500">{n.libelle}</span></span>
          <Phone className="h-4 w-4 text-slate-400 group-hover:text-[#56195b]" />
        </a>
      ))}
    </div>
  );
}

function Sante({ s }) {
  if (!s?.titre) return null;
  return (
    <section className="mx-auto max-w-7xl px-4 pt-24 sm:px-6">
      <Reveal className="rounded-[28px] bg-[#f6f4f6] p-6 sm:p-10">
        <div className="flex items-start gap-4">
          <ShieldCheck className="mt-1 hidden h-7 w-7 shrink-0 text-[#56195b] sm:block" />
          <div className="flex-1">
            <h2 className="text-2xl font-semibold text-[#1d0b1f] sm:text-3xl">{s.titre}</h2>
            {s.texte && <p className="mt-2 max-w-2xl text-[#32373c]">{s.texte}</p>}
            <div className="mt-5 max-w-2xl"><Numeros numeros={s.numeros} /></div>
            {s.note && <p className="mt-3 text-xs text-slate-500">{s.note}</p>}
          </div>
        </div>
      </Reveal>
    </section>
  );
}

const ICONES_ACCUEIL = [HeartHandshake, Footprints, Check];
function Accueil({ titre, liste }) {
  const l = (liste || []).filter((x) => x.titre);
  if (!l.length) return null;
  return (
    <section className="mx-auto max-w-7xl px-4 pt-24 sm:px-6">
      {titre && <Reveal><h2 className="text-[34px] font-semibold tracking-tight text-[#1d0b1f] sm:text-5xl">{titre}</h2></Reveal>}
      <div className="mt-10 grid gap-8 md:grid-cols-3">
        {l.map((x, k) => {
          const Icone = ICONES_ACCUEIL[k % ICONES_ACCUEIL.length];
          return (
            <Reveal key={x.titre} delai={k * 100}>
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#56195b]/10 text-[#56195b]"><Icone className="h-5 w-5" /></span>
              <h3 className="mt-4 text-lg font-semibold text-[#1d0b1f]">{x.titre}</h3>
              <p className="mt-1.5 text-[#32373c]">{x.texte}</p>
            </Reveal>
          );
        })}
      </div>
    </section>
  );
}

// --- Lettre d'encouragement -------------------------------------------------------------------

const champ = 'h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-[15px] outline-none transition focus:border-[#56195b] focus:ring-4 focus:ring-[#56195b]/15';

function Lettre({ l }) {
  const [f, setF] = useState({ prenom: '', email: '', telephone: '', encouragement: false, majeur: false, site_web: '' });
  const [etat, setEtat] = useState({ envoi: false, erreur: '', fini: '' });
  if (!l?.titre) return null;
  const envoyer = async (e) => {
    e.preventDefault();
    if (!f.prenom.trim() || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email.trim())) { setEtat({ envoi: false, erreur: 'Indiquez votre prénom et une adresse e-mail valide.', fini: '' }); return; }
    if (!f.encouragement || !f.majeur) { setEtat({ envoi: false, erreur: 'Cochez les deux cases pour confirmer.', fini: '' }); return; }
    setEtat({ envoi: true, erreur: '', fini: '' });
    try {
      const r = await fetch(`${API}/api/site/lettre/inscription`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(f) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { setEtat({ envoi: false, erreur: typeof d.detail === 'string' ? d.detail : "L'inscription n'a pas abouti. Réessayez.", fini: '' }); return; }
      setEtat({ envoi: false, erreur: '', fini: d.message || 'Merci !' });
    } catch { setEtat({ envoi: false, erreur: "L'inscription n'a pas abouti. Vérifiez votre connexion.", fini: '' }); }
  };
  return (
    <section className="mx-auto max-w-7xl scroll-mt-24 px-4 pt-24 sm:px-6" id="lettre">
      <div className="grid gap-10 rounded-[32px] bg-[#f8eef7] p-6 sm:p-12 lg:grid-cols-2 lg:gap-14">
        <div>
          <Reveal><h2 className="text-[34px] font-semibold leading-tight tracking-tight text-[#1d0b1f] sm:text-5xl">{l.titre}</h2></Reveal>
          {l.texte && <Reveal delai={80}><p className="mt-4 text-lg text-[#32373c]">{l.texte}</p></Reveal>}
          <ul className="mt-6 space-y-2.5">
            {(l.avantages || []).filter(Boolean).map((a, k) => (
              <Reveal key={a} delai={140 + k * 60} as="li" className="flex items-center gap-2.5 text-[#32373c]"><Check className="h-4 w-4 text-[#56195b]" />{a}</Reveal>
            ))}
          </ul>
        </div>
        <Reveal de="droite">
          {etat.fini ? (
            <div className="rounded-[24px] bg-white p-8 text-center" data-testid="fdd-lettre-merci">
              <Mail className="mx-auto h-10 w-10 text-[#56195b]" />
              <p className="mt-4 text-xl font-semibold text-[#1d0b1f]">{etat.fini}</p>
            </div>
          ) : (
            <form onSubmit={envoyer} noValidate className="rounded-[24px] bg-white p-5 shadow-[0_24px_60px_-40px_rgba(86,25,91,.6)] sm:p-7">
              {l.formulaire && <p className="text-sm text-[#32373c]">{l.formulaire}</p>}
              <label className="mt-4 block text-sm font-medium text-[#1d0b1f]" htmlFor="l-prenom">Prénom</label>
              <input id="l-prenom" className={`${champ} mt-1.5`} maxLength={60} autoComplete="given-name" value={f.prenom} onChange={(e) => setF({ ...f, prenom: e.target.value })} />
              <label className="mt-4 block text-sm font-medium text-[#1d0b1f]" htmlFor="l-email">E-mail</label>
              <input id="l-email" type="email" className={`${champ} mt-1.5`} maxLength={120} autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
              <label className="mt-4 block text-sm font-medium text-[#1d0b1f]" htmlFor="l-tel">Téléphone <span className="font-normal text-slate-400">(facultatif)</span></label>
              <input id="l-tel" type="tel" className={`${champ} mt-1.5`} maxLength={30} autoComplete="tel" value={f.telephone} onChange={(e) => setF({ ...f, telephone: e.target.value })} />
              <label className="mt-5 flex cursor-pointer items-start gap-3 text-sm text-[#32373c]">
                <input type="checkbox" className="mt-0.5 h-5 w-5 accent-[#56195b]" checked={f.encouragement} onChange={(e) => setF({ ...f, encouragement: e.target.checked })} data-testid="fdd-lettre-accord" />
                J'aimerais recevoir des messages d'encouragement
              </label>
              <label className="mt-3 flex cursor-pointer items-start gap-3 text-sm text-[#32373c]">
                <input type="checkbox" className="mt-0.5 h-5 w-5 accent-[#56195b]" checked={f.majeur} onChange={(e) => setF({ ...f, majeur: e.target.checked })} data-testid="fdd-lettre-majeur" />
                J'ai 18 ans ou plus
              </label>
              <input type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" value={f.site_web} onChange={(e) => setF({ ...f, site_web: e.target.value })} />
              {etat.erreur && <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{etat.erreur}</p>}
              <button type="submit" disabled={etat.envoi} data-testid="fdd-lettre-envoyer"
                className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#56195b] font-semibold text-white transition hover:bg-[#3f1243] disabled:opacity-60">
                {etat.envoi && <Loader2 className="h-4 w-4 animate-spin" />}Confirmer
              </button>
              {l.mention && <p className="mt-4 text-xs leading-relaxed text-slate-500">{l.mention}</p>}
            </form>
          )}
        </Reveal>
      </div>
    </section>
  );
}

// --- La porte est ouverte ---------------------------------------------------------------------

function PorteOuverte({ p, programme, contact }) {
  const [copie, setCopie] = useState(false);
  const copier = async () => { try { await navigator.clipboard.writeText(contact.adresse); setCopie(true); setTimeout(() => setCopie(false), 2000); } catch { /* presse-papiers indisponible */ } };
  const email = p.email || contact?.email;
  return (
    <section className="mt-24 bg-[#f6f4f6] py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-black/10 pb-10">
          <Reveal><h2 className="text-[40px] font-semibold tracking-tight text-[#1d0b1f] sm:text-6xl">{p.porte_titre}</h2></Reveal>
          {p.porte_texte && <Reveal delai={80}><p className="max-w-xs text-[#32373c] sm:text-right">{p.porte_texte}</p></Reveal>}
        </div>
        <div className="mt-10 grid gap-10 lg:grid-cols-3">
          {contact?.adresse && (
            <div>
              <p className="text-sm font-semibold text-[#56195b]">Nous trouver</p>
              <p className="mt-3 text-2xl font-semibold leading-snug text-[#1d0b1f]">{contact.adresse}</p>
              {p.acces && <p className="mt-3 text-sm text-[#32373c]">{p.acces}</p>}
              <div className="mt-5 flex flex-wrap gap-2">
                <a href={itineraire(contact)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-xl bg-[#56195b] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#3f1243]"><Navigation className="h-4 w-4" />Itinéraire</a>
                <button type="button" onClick={copier} className="inline-flex items-center gap-1.5 rounded-xl border border-black/15 bg-white px-4 py-2.5 text-sm font-medium text-[#1d0b1f] hover:bg-slate-50">{copie ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}{copie ? 'Adresse copiée' : "Copier l'adresse"}</button>
              </div>
            </div>
          )}
          <div>
            <p className="text-sm font-semibold text-[#56195b]">Chaque semaine</p>
            <ul className="mt-3 space-y-2">
              {(programme || []).filter((r) => r.titre).map((r) => (
                <li key={r.id || r.titre}>
                  <a href="#chaque-semaine" className="flex items-center gap-4 rounded-xl border-l-[3px] border-[#56195b] bg-white px-4 py-3 transition hover:shadow-sm">
                    <span className="w-20 shrink-0 text-sm"><span className="block font-medium text-[#1d0b1f]">{r.jour}</span><span className="text-xs text-slate-500">{heureDe(r.horaire) ? heureLisible(heureDe(r.horaire)) : ''}</span></span>
                    <span className="flex-1 font-medium text-[#1d0b1f]">{r.titre}</span>
                    <ChevronRight className="h-4 w-4 text-slate-400" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-sm font-semibold text-[#56195b]">Besoin d'aide maintenant</p>
            <div className="mt-3"><Numeros numeros={p.sante?.numeros} compact /></div>
            {p.sante?.note && <p className="mt-2 text-xs text-slate-500">{p.sante.note}</p>}
            {email && <a href={`mailto:${email}`} className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-[#1d0b1f] underline"><Mail className="h-4 w-4" />{email}</a>}
          </div>
        </div>
      </div>
    </section>
  );
}

// --- Barre collante : garder le lien, s'inscrire -----------------------------------------------

function BarreBas() {
  const [visible, setVisible] = useState(false);
  const [copie, setCopie] = useState(false);
  useEffect(() => {
    const f = () => setVisible(window.scrollY > window.innerHeight * 0.7);
    f(); window.addEventListener('scroll', f, { passive: true });
    return () => window.removeEventListener('scroll', f);
  }, []);
  const garder = async () => {
    const url = window.location.href.split('#')[0];
    try {
      if (navigator.share) await navigator.share({ title: document.title, url });
      else { await navigator.clipboard.writeText(url); setCopie(true); setTimeout(() => setCopie(false), 2000); }
    } catch { /* partage annulé */ }
  };
  return (
    <div className={`fixed inset-x-0 bottom-4 z-[1200] flex justify-center px-4 transition-all duration-500 ${visible ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-6 opacity-0'}`}>
      <div className="flex items-center gap-2 rounded-2xl border border-black/5 bg-white/95 p-1.5 shadow-[0_18px_40px_-20px_rgba(0,0,0,.35)] backdrop-blur">
        <button type="button" onClick={garder} className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium text-[#1d0b1f] hover:bg-slate-100">
          {copie ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}{copie ? 'Lien copié' : 'Je garde le lien'}
        </button>
        <a href="#lettre" className="inline-flex items-center rounded-xl bg-[#56195b] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#3f1243]">Je m'inscris</a>
        <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} aria-label="Haut de page" className="hidden h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 sm:flex"><ArrowUp className="h-4 w-4" /></button>
      </div>
    </div>
  );
}

export default function PageFdd({ p, site }) {
  if (!p) return null;
  return (
    <div style={{ '--rose': ROSE }}>
      <Diaporama diapos={p.diapos} />
      <ProchainRdv programme={site.programme} badges={p.badges} adresse={site.contact?.adresse} />
      <ChaqueSemaine p={p} programme={site.programme} contact={site.contact} />
      <Sante s={p.sante} />
      <Accueil titre={p.accueil_titre} liste={p.accueil} />
      <Lettre l={p.lettre} />
      <div id="rejoindre" className="scroll-mt-24 pt-10">
        <Presentation p={p} />
        <Points points={p.points} />
        <Appel p={p} />
      </div>
      <PorteOuverte p={p} programme={site.programme} contact={site.contact} />
      <BarreBas />
    </div>
  );
}

/** Page ouverte depuis le lien « Se désinscrire » des messages. */
export function Desinscription() {
  const [etat, setEtat] = useState({ fini: '', erreur: '', envoi: false });
  const jeton = new URLSearchParams(window.location.search).get('j') || '';
  const confirmer = async () => {
    setEtat({ fini: '', erreur: '', envoi: true });
    try {
      const r = await fetch(`${API}/api/site/lettre/desinscription`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jeton }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) setEtat({ fini: '', erreur: typeof d.detail === 'string' ? d.detail : 'La désinscription n\'a pas abouti.', envoi: false });
      else setEtat({ fini: d.message, erreur: '', envoi: false });
    } catch { setEtat({ fini: '', erreur: 'La désinscription n\'a pas abouti. Vérifiez votre connexion.', envoi: false }); }
  };
  return (
    <section className="mx-auto max-w-xl px-4 pb-24 pt-40 text-center">
      <Mail className="mx-auto h-10 w-10 text-[#56195b]" />
      <h1 className="mt-4 text-3xl font-semibold text-[#1d0b1f]">Se désinscrire</h1>
      {etat.fini ? <p className="mt-4 text-lg text-[#32373c]" data-testid="desinscription-ok">{etat.fini}</p> : (
        <>
          <p className="mt-4 text-[#32373c]">Vous ne recevrez plus le message d'encouragement de la semaine, et vos informations seront effacées.</p>
          {etat.erreur && <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{etat.erreur}</p>}
          <button type="button" onClick={confirmer} disabled={!jeton || etat.envoi} className="mt-6 inline-flex h-12 items-center gap-2 rounded-full bg-[#56195b] px-6 font-semibold text-white hover:bg-[#3f1243] disabled:opacity-50">
            {etat.envoi && <Loader2 className="h-4 w-4 animate-spin" />}Confirmer la désinscription
          </button>
        </>
      )}
    </section>
  );
}
