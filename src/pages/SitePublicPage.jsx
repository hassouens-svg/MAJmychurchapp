import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { MapContainer, Marker, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  ArrowRight, ArrowUpRight, CalendarDays, Clock, Facebook, HandHeart, Instagram, List, Lock, Map as MapIcon,
  MapPin, Menu, Navigation, Phone, X, Youtube,
} from 'lucide-react';

/**
 * Site public de l'église (vitrine). Tout le contenu vient de /api/site,
 * modifiable depuis l'espace Hyper Admin (onglet « Site public »).
 */

const API = import.meta.env.VITE_BACKEND_URL || '';
const PRUNE = '#56195b';
const POLICE = "'Golos Text', system-ui, -apple-system, 'Segoe UI', sans-serif";

function chargerPolice() {
  if (document.getElementById('police-golos')) return;
  const l = document.createElement('link');
  l.id = 'police-golos';
  l.rel = 'stylesheet';
  l.href = 'https://fonts.googleapis.com/css2?family=Golos+Text:wght@400;500;600;700&display=swap';
  document.head.appendChild(l);
}

const telLien = (t) => `tel:${(t || '').replace(/[^\d+]/g, '')}`;
const itineraire = (e) => (e.lat && e.lng
  ? `https://www.google.com/maps/dir/?api=1&destination=${e.lat},${e.lng}`
  : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(e.adresse || e.ville || '')}`);

const pastille = (actif) => L.divIcon({
  className: '',
  html: `<div style="transform:translate(-50%,-100%);display:flex;flex-direction:column;align-items:center">
    <div style="background:${actif ? '#fff' : PRUNE};color:${actif ? PRUNE : '#fff'};border:2px solid ${PRUNE};border-radius:999px;padding:4px 10px;font:600 12px ${POLICE};white-space:nowrap;box-shadow:0 4px 14px rgba(0,0,0,.25)">ICC</div>
    <div style="width:2px;height:8px;background:${PRUNE}"></div></div>`,
  iconSize: [0, 0],
});

function useSite() {
  const [site, setSite] = useState(null);
  const [erreur, setErreur] = useState(false);
  useEffect(() => {
    fetch(`${API}/api/site`).then((r) => (r.ok ? r.json() : Promise.reject())).then(setSite).catch(() => setErreur(true));
  }, []);
  return { site, erreur };
}

function useEvenements() {
  const [evts, setEvts] = useState([]);
  useEffect(() => {
    const auj = new Date().toISOString().slice(0, 10);
    fetch(`${API}/api/evenements?debut=${auj}`).then((r) => (r.ok ? r.json() : null))
      .then((d) => setEvts((d?.evenements || []).filter((e) => (e.event_date || '') >= auj).slice(0, 3)))
      .catch(() => {});
  }, []);
  return evts;
}

// --- Éléments communs -----------------------------------------------------------------------------

function BoutonPill({ href, to, children, variante = 'plein', className = '', ...rest }) {
  const styles = {
    plein: 'bg-[#56195b] text-white hover:bg-[#45134a]',
    blanc: 'bg-white text-[#56195b] hover:bg-white/90',
    contour: 'border border-white/70 text-white hover:bg-white/10',
    contourPrune: 'border border-[#56195b] text-[#56195b] hover:bg-[#56195b]/5',
  }[variante];
  const cls = `inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full px-6 text-[15px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#56195b]/30 ${styles} ${className}`;
  if (to) return <Link to={to} className={cls} {...rest}>{children}</Link>;
  return <a href={href} className={cls} {...rest}>{children}</a>;
}

function Entete({ site }) {
  const [ouvert, setOuvert] = useState(false);
  const { pathname } = useLocation();
  const liens = [
    ['Accueil', '/site'],
    ['Programme', '/site#programme'],
    ['Événements', '/site#evenements'],
    ['Nos expansions', '/site/expansions'],
    ['Nous trouver', '/site#contact'],
  ];
  useEffect(() => setOuvert(false), [pathname]);
  return (
    <header className="sticky top-0 z-[1000] border-b border-black/5 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link to="/site" className="flex min-w-0 items-center gap-2.5">
          <img src="/logo-icc.png" alt="" className="h-9 w-9 shrink-0 rounded-lg object-contain" />
          <span className="truncate text-[15px] font-bold leading-tight text-[#56195b] sm:text-base">{site?.nom || 'Impact Centre Chrétien'}</span>
        </Link>
        <nav className="hidden items-center gap-6 lg:flex" aria-label="Navigation principale">
          {liens.map(([l, h]) => <Link key={h} to={h} className="text-[15px] font-medium text-[#32373c] hover:text-[#56195b]">{l}</Link>)}
          <BoutonPill href={site?.don?.lien} target="_blank" rel="noopener noreferrer" className="min-h-[40px] px-5"><HandHeart className="h-4 w-4" />Faire un don</BoutonPill>
        </nav>
        <button type="button" className="flex h-11 w-11 items-center justify-center rounded-full text-[#56195b] hover:bg-[#56195b]/5 lg:hidden"
          onClick={() => setOuvert((o) => !o)} aria-expanded={ouvert} aria-label={ouvert ? 'Fermer le menu' : 'Ouvrir le menu'}>
          {ouvert ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>
      {ouvert && (
        <nav className="border-t bg-white px-4 pb-5 pt-2 lg:hidden" aria-label="Navigation mobile">
          {liens.map(([l, h]) => <Link key={h} to={h} onClick={() => setOuvert(false)} className="block border-b border-black/5 py-3.5 text-base font-medium text-[#32373c]">{l}</Link>)}
          <BoutonPill href={site?.don?.lien} target="_blank" rel="noopener noreferrer" className="mt-4 w-full"><HandHeart className="h-4 w-4" />Faire un don</BoutonPill>
        </nav>
      )}
    </header>
  );
}

function PiedDePage({ site }) {
  const r = site?.reseaux || {};
  const reseaux = [['instagram', Instagram, 'Instagram'], ['facebook', Facebook, 'Facebook'], ['youtube', Youtube, 'YouTube']].filter(([k]) => r[k]);
  return (
    <footer className="bg-[#2a0c2d] text-white/80">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-3">
        <div>
          <div className="flex items-center gap-2.5"><img src="/logo-icc.png" alt="" className="h-10 w-10 rounded-lg bg-white object-contain p-1" /><p className="text-lg font-bold text-white">{site?.nom}</p></div>
          <p className="mt-4 max-w-sm text-sm leading-relaxed">{site?.hero?.sous_titre}</p>
        </div>
        <div className="space-y-3 text-sm">
          <p className="font-semibold uppercase tracking-wide text-white">Nous trouver</p>
          {site?.contact?.adresse && <p className="flex gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0" />{site.contact.adresse}</p>}
          {(site?.contact?.telephones || []).filter(Boolean).map((t) => <a key={t} href={telLien(t)} className="flex gap-2 hover:text-white"><Phone className="mt-0.5 h-4 w-4 shrink-0" />{t}</a>)}
          {site?.contact?.email && <a href={`mailto:${site.contact.email}`} className="block hover:text-white">{site.contact.email}</a>}
        </div>
        <div className="space-y-3 text-sm">
          <p className="font-semibold uppercase tracking-wide text-white">Liens</p>
          <Link to="/site/expansions" className="block hover:text-white">Nos expansions</Link>
          <a href={site?.evenements?.lien} target="_blank" rel="noopener noreferrer" className="block hover:text-white">My Events Church</a>
          <a href={site?.don?.lien} target="_blank" rel="noopener noreferrer" className="block hover:text-white">Faire un don</a>
          {!!reseaux.length && (
            <div className="flex gap-2 pt-2">
              {reseaux.map(([k, Icone, l]) => (
                <a key={k} href={r[k]} target="_blank" rel="noopener noreferrer" aria-label={l}
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"><Icone className="h-4 w-4" /></a>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-5 text-xs sm:px-6">
          <p>© {new Date().getFullYear()} {site?.nom} · Tous droits réservés</p>
          {/* Accès discret à l'application de gestion */}
          <Link to="/" aria-label="Se connecter" title="Se connecter" data-testid="site-connexion"
            className="flex h-8 w-8 items-center justify-center rounded-full text-white/25 transition-colors hover:text-white/80 focus-visible:text-white">
            <Lock className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </footer>
  );
}

function Affiche({ src, alt, onClose }) {
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/85 p-4" role="dialog" aria-modal="true" aria-label={alt} onClick={onClose}>
      <button type="button" onClick={onClose} aria-label="Fermer" className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"><X className="h-6 w-6" /></button>
      <img src={src} alt={alt} className="max-h-[90vh] max-w-full rounded-xl object-contain shadow-2xl" onClick={(e) => e.stopPropagation()} />
    </div>
  );
}

function Titre({ sur, children, clair }) {
  return (
    <div className="mb-10 max-w-2xl">
      {sur && <p className={`mb-2 text-sm font-semibold uppercase tracking-[.14em] ${clair ? 'text-white/70' : 'text-[#56195b]/70'}`}>{sur}</p>}
      <h2 className={`text-3xl font-bold leading-tight sm:text-4xl ${clair ? 'text-white' : 'text-[#1d0b1f]'}`}>{children}</h2>
    </div>
  );
}

// --- Accueil --------------------------------------------------------------------------------------

function Accueil({ site }) {
  const [affiche, setAffiche] = useState(null);
  const evts = useEvenements();
  const { hash } = useLocation();
  useEffect(() => {
    if (!hash) { window.scrollTo(0, 0); return; }
    const t = setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
    return () => clearTimeout(t);
  }, [hash]);
  const h = site.hero || {};
  const b = site.bienvenue || {};
  const expansions = site.expansions || [];

  return (
    <>
      {/* Bandeau */}
      <section className="relative isolate flex min-h-[78vh] items-end overflow-hidden bg-[#1d0b1f] sm:min-h-[86vh]">
        {h.image && <img src={h.image} alt="" className="absolute inset-0 -z-10 h-full w-full object-cover" fetchPriority="high" />}
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#1d0b1f] via-[#1d0b1f]/55 to-[#1d0b1f]/10" />
        <div className="mx-auto w-full max-w-7xl px-4 pb-14 pt-32 sm:px-6 sm:pb-20">
          <h1 className="max-w-4xl text-4xl font-bold leading-[1.08] text-white sm:text-6xl lg:text-7xl">{h.titre}</h1>
          {h.sous_titre && <p className="mt-5 max-w-2xl text-lg leading-relaxed text-white/85 sm:text-xl">{h.sous_titre}</p>}
          <div className="mt-8 flex flex-wrap gap-3">
            <BoutonPill to="/site#programme" variante="blanc">{h.bouton || 'Découvrir le programme'}<ArrowRight className="h-4 w-4" /></BoutonPill>
            <BoutonPill to="/site/expansions" variante="contour">Nos expansions</BoutonPill>
          </div>
        </div>
      </section>

      {/* Bienvenue */}
      <section className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:gap-16">
        <div>
          <Titre sur="Bienvenue">{b.titre}</Titre>
          <p className="-mt-4 whitespace-pre-line text-lg leading-relaxed text-[#32373c]">{b.texte}</p>
          {site.contact?.adresse && (
            <p className="mt-6 flex items-start gap-2 text-[15px] font-medium text-[#56195b]"><MapPin className="mt-0.5 h-5 w-5 shrink-0" />{site.contact.adresse}</p>
          )}
        </div>
        {b.image && <img src={b.image} alt="" loading="lazy" className="aspect-[4/3] w-full rounded-[20px] object-cover shadow-xl" />}
      </section>

      {/* Programme */}
      <section id="programme" className="scroll-mt-20 bg-[#f7f2f7] py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <Titre sur="Chaque semaine">{site.programme_titre || 'Notre programme'}</Titre>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {(site.programme || []).map((p) => (
              <article key={p.id || p.jour} className="flex flex-col overflow-hidden rounded-[20px] bg-white shadow-sm ring-1 ring-black/5">
                <button type="button" onClick={() => p.affiche && setAffiche(p)} className="group relative block aspect-[4/5] overflow-hidden bg-[#2a0c2d]" aria-label={`Voir l'affiche : ${p.titre}`}>
                  {p.affiche && <img src={p.affiche} alt="" loading="lazy" className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-105" />}
                  <span className="absolute left-3 top-3 rounded-full bg-white px-3 py-1 text-xs font-bold uppercase tracking-wide text-[#56195b] shadow">{p.jour}</span>
                </button>
                <div className="flex flex-1 flex-col gap-2 p-5">
                  <h3 className="text-lg font-bold leading-snug text-[#1d0b1f]">{p.titre}</h3>
                  {p.horaire && <p className="flex gap-2 text-sm font-medium text-[#56195b]"><Clock className="mt-0.5 h-4 w-4 shrink-0" />{p.horaire}</p>}
                  {p.lieu && <p className="flex gap-2 text-sm text-[#32373c]"><MapPin className="mt-0.5 h-4 w-4 shrink-0" />{p.lieu}</p>}
                  {p.description && <p className="text-sm leading-relaxed text-slate-600">{p.description}</p>}
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Galerie */}
      {!!site.galerie?.filter(Boolean).length && (
        <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
          <Titre sur="La vie de l'église">Louer, prier, grandir ensemble</Titre>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {site.galerie.filter(Boolean).map((g, i, tout) => {
              // une grande photo seulement quand la grille reste pleine (5, 9… photos)
              const grande = i === 0 && tout.length % 4 === 1;
              return (
              <button key={`${g}-${i}`} type="button" onClick={() => setAffiche({ affiche: g, titre: 'Photo' })}
                className={`overflow-hidden rounded-[20px] ${grande ? 'col-span-2 row-span-2' : ''}`} aria-label="Agrandir la photo">
                <img src={g} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-500 hover:scale-105" style={{ aspectRatio: grande ? '1 / 1' : '4 / 3' }} />
              </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Événements */}
      <section id="evenements" className="scroll-mt-20 bg-[#56195b] py-20 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-2xl">
              <p className="mb-2 text-sm font-semibold uppercase tracking-[.14em] text-white/70">My Events Church</p>
              <h2 className="text-3xl font-bold leading-tight sm:text-4xl">{site.evenements?.titre}</h2>
              <p className="mt-4 text-lg text-white/85">{site.evenements?.texte}</p>
            </div>
            <BoutonPill href={site.evenements?.lien} target="_blank" rel="noopener noreferrer" variante="blanc">Voir les événements<ArrowUpRight className="h-4 w-4" /></BoutonPill>
          </div>
          {!!evts.length && (
            <div className="mt-10 grid gap-5 md:grid-cols-3">
              {evts.map((e) => (
                <a key={e.id} href={e.public_url || site.evenements?.lien} target="_blank" rel="noopener noreferrer"
                  className="group overflow-hidden rounded-[20px] bg-white text-[#1d0b1f] shadow-lg">
                  <div className="aspect-[16/9] bg-[#2a0c2d]">{e.poster_url && <img src={e.poster_url} alt="" loading="lazy" className="h-full w-full object-cover" />}</div>
                  <div className="p-5">
                    <p className="flex items-center gap-2 text-sm font-medium text-[#56195b]"><CalendarDays className="h-4 w-4" />
                      {new Date(`${e.event_date}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}{e.event_time ? ` · ${e.event_time.slice(0, 5)}` : ''}</p>
                    <h3 className="mt-2 text-lg font-bold group-hover:underline">{e.title}</h3>
                    {e.location && <p className="mt-1 text-sm text-slate-600">{e.location}</p>}
                  </div>
                </a>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Expansions */}
      {!!expansions.length && (
        <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <Titre sur="Une famille, plusieurs adresses">{site.expansions_titre}</Titre>
            <BoutonPill to="/site/expansions" variante="contourPrune" className="mb-10">Voir toutes nos expansions<ArrowRight className="h-4 w-4" /></BoutonPill>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {expansions.slice(0, 3).map((e) => <CarteExpansion key={e.id} e={e} lien />)}
          </div>
        </section>
      )}

      {/* Don */}
      <section className="px-4 pb-20 sm:px-6">
        <div className="mx-auto flex max-w-7xl flex-col items-start gap-6 rounded-[20px] bg-[#f7f2f7] p-8 sm:p-12 md:flex-row md:items-center md:justify-between">
          <div className="max-w-2xl">
            <h2 className="text-3xl font-bold text-[#1d0b1f]">{site.don?.titre}</h2>
            <p className="mt-3 text-lg text-[#32373c]">{site.don?.texte}</p>
          </div>
          <BoutonPill href={site.don?.lien} target="_blank" rel="noopener noreferrer"><HandHeart className="h-4 w-4" />Faire un don</BoutonPill>
        </div>
      </section>

      {/* Contact */}
      <section id="contact" className="scroll-mt-20 bg-[#f7f2f7] py-20">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-2">
          <div>
            <Titre sur="Venez nous voir">Nous trouver</Titre>
            <div className="-mt-4 space-y-4 text-lg text-[#32373c]">
              {site.contact?.adresse && <p className="flex gap-3"><MapPin className="mt-1 h-5 w-5 shrink-0 text-[#56195b]" />{site.contact.adresse}</p>}
              {(site.contact?.telephones || []).filter(Boolean).map((t) => (
                <a key={t} href={telLien(t)} className="flex gap-3 hover:text-[#56195b]"><Phone className="mt-1 h-5 w-5 shrink-0 text-[#56195b]" />{t}</a>
              ))}
            </div>
            <div className="mt-8 flex flex-wrap gap-3">
              <BoutonPill href={itineraire(site.contact || {})} target="_blank" rel="noopener noreferrer"><Navigation className="h-4 w-4" />Itinéraire</BoutonPill>
              {site.contact?.telephones?.[0] && <BoutonPill href={telLien(site.contact.telephones[0])} variante="contourPrune"><Phone className="h-4 w-4" />Appeler</BoutonPill>}
            </div>
          </div>
          {site.contact?.lat && site.contact?.lng && (
            <div className="h-80 overflow-hidden rounded-[20px] shadow-sm ring-1 ring-black/5 lg:h-full lg:min-h-[340px]">
              <MapContainer center={[site.contact.lat, site.contact.lng]} zoom={15} scrollWheelZoom={false} className="h-full w-full">
                <TileLayer attribution='&copy; OpenStreetMap' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                <Marker position={[site.contact.lat, site.contact.lng]} icon={pastille(false)} />
              </MapContainer>
            </div>
          )}
        </div>
      </section>

      {affiche && <Affiche src={affiche.affiche} alt={affiche.titre} onClose={() => setAffiche(null)} />}
    </>
  );
}

// --- Expansions (liste + carte) -------------------------------------------------------------------

function CarteExpansion({ e, actif, onSurvol, onOuvrir, lien }) {
  const contenu = (
    <>
      <div className="relative aspect-[4/3] overflow-hidden rounded-[20px] bg-[#2a0c2d]">
        {e.affiche && <img src={e.affiche} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />}
        <span className="absolute left-3 top-3 rounded-full bg-white px-3 py-1 text-xs font-bold text-[#56195b] shadow">{e.ville}</span>
      </div>
      <div className="px-1 pt-3">
        <h3 className="text-[17px] font-bold leading-snug text-[#1d0b1f]">{e.nom}</h3>
        {e.adresse && <p className="mt-1 text-sm text-slate-600">{e.adresse}</p>}
        {e.horaires && <p className="mt-1 text-sm text-slate-600">{e.horaires}</p>}
        {e.telephone && <p className="mt-1.5 text-[15px] font-semibold text-[#56195b]">{e.telephone}</p>}
      </div>
    </>
  );
  if (lien) return <Link to={`/site/expansions?e=${e.id}`} className="group block">{contenu}</Link>;
  return (
    <button type="button" onClick={() => onOuvrir(e)} onMouseEnter={() => onSurvol(e.id)} onMouseLeave={() => onSurvol(null)} onFocus={() => onSurvol(e.id)}
      className={`group block w-full rounded-[24px] p-2 text-left transition-shadow ${actif ? 'bg-white shadow-lg ring-2 ring-[#56195b]/30' : 'hover:bg-white'}`}>
      {contenu}
    </button>
  );
}

function Recadrer({ points }) {
  const map = useMap();
  const cle = points.map((p) => p.join(',')).join('|');
  useEffect(() => {
    if (!points.length) return;
    if (points.length === 1) map.setView(points[0], 12);
    else map.fitBounds(points, { padding: [40, 40] });
  }, [cle]);
  return null;
}

function DetailExpansion({ e, onClose }) {
  useEffect(() => {
    const k = (ev) => ev.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[2000] flex items-end justify-center bg-black/60 sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={e.nom} onClick={onClose}>
      <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-t-[24px] bg-white sm:rounded-[24px]" onClick={(ev) => ev.stopPropagation()}>
        <div className="grid md:grid-cols-2">
          <div className="relative bg-[#2a0c2d]">
            {e.affiche && <img src={e.affiche} alt={`Affiche ${e.nom}`} className="h-full max-h-[70vh] w-full object-contain md:max-h-none md:object-cover" />}
            <button type="button" onClick={onClose} aria-label="Fermer" className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-[#1d0b1f] shadow hover:bg-white"><X className="h-5 w-5" /></button>
          </div>
          <div className="space-y-4 p-6 sm:p-8">
            <p className="text-sm font-semibold uppercase tracking-[.14em] text-[#56195b]/70">{e.ville}</p>
            <h2 className="text-2xl font-bold leading-tight text-[#1d0b1f] sm:text-3xl">{e.nom}</h2>
            {e.description && <p className="whitespace-pre-line leading-relaxed text-[#32373c]">{e.description}</p>}
            <div className="space-y-2.5 text-[15px] text-[#32373c]">
              {e.adresse && <p className="flex gap-2.5"><MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[#56195b]" />{e.adresse}</p>}
              {e.horaires && <p className="flex gap-2.5"><Clock className="mt-0.5 h-5 w-5 shrink-0 text-[#56195b]" />{e.horaires}</p>}
              {e.responsable && <p className="flex gap-2.5"><span className="w-5 text-center text-[#56195b]">•</span>Responsable : {e.responsable}</p>}
            </div>
            {e.telephone && (
              <a href={telLien(e.telephone)} className="block rounded-[20px] bg-[#f7f2f7] p-5 text-center hover:bg-[#efe4ef]">
                <span className="block text-sm text-slate-600">Contact</span>
                <span className="mt-1 block text-2xl font-bold tracking-wide text-[#56195b] sm:text-3xl">{e.telephone}</span>
              </a>
            )}
            <div className="flex flex-wrap gap-3 pt-1">
              {e.telephone && <BoutonPill href={telLien(e.telephone)}><Phone className="h-4 w-4" />Appeler</BoutonPill>}
              <BoutonPill href={itineraire(e)} target="_blank" rel="noopener noreferrer" variante="contourPrune"><Navigation className="h-4 w-4" />Itinéraire</BoutonPill>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Expansions({ site }) {
  const { search } = useLocation();
  const liste = site.expansions || [];
  const [survol, setSurvol] = useState(null);
  const [detail, setDetail] = useState(null);
  const [vueMobile, setVueMobile] = useState('liste');
  const [q, setQ] = useState('');
  const dejaOuvert = useRef(false);

  useEffect(() => {
    window.scrollTo(0, 0);
    if (dejaOuvert.current) return;
    const id = new URLSearchParams(search).get('e');
    const e = id && liste.find((x) => x.id === id);
    if (e) { setDetail(e); dejaOuvert.current = true; }
  }, [search, liste]);

  const filtres = useMemo(() => {
    const t = q.trim().toLowerCase();
    return liste.filter((e) => !t || `${e.nom} ${e.ville} ${e.adresse}`.toLowerCase().includes(t));
  }, [liste, q]);
  const points = filtres.filter((e) => e.lat && e.lng).map((e) => [Number(e.lat), Number(e.lng)]);

  return (
    <>
      <section className="border-b border-black/5 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
          <p className="mb-2 text-sm font-semibold uppercase tracking-[.14em] text-[#56195b]/70">Une famille, plusieurs adresses</p>
          <h1 className="text-3xl font-bold text-[#1d0b1f] sm:text-4xl">{site.expansions_titre}</h1>
          {site.expansions_texte && <p className="mt-3 max-w-2xl text-lg text-[#32373c]">{site.expansions_texte}</p>}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher une ville…" aria-label="Rechercher une ville"
              className="h-12 w-full max-w-sm rounded-full border border-slate-200 px-5 text-[15px] outline-none focus:border-[#56195b] focus:ring-4 focus:ring-[#56195b]/15" />
            <div className="flex rounded-full bg-[#f7f2f7] p-1 lg:hidden" role="group" aria-label="Affichage">
              {[['liste', List, 'Liste'], ['carte', MapIcon, 'Carte']].map(([v, I, l]) => (
                <button key={v} type="button" onClick={() => setVueMobile(v)} aria-pressed={vueMobile === v}
                  className={`flex h-10 items-center gap-1.5 rounded-full px-4 text-sm font-medium ${vueMobile === v ? 'bg-white text-[#56195b] shadow' : 'text-slate-600'}`}><I className="h-4 w-4" />{l}</button>
              ))}
            </div>
          </div>
        </div>
      </section>
      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-8 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className={`${vueMobile === 'carte' ? 'hidden lg:block' : ''}`}>
          <p className="mb-4 text-sm text-slate-600">{filtres.length} église{filtres.length > 1 ? 's' : ''}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            {filtres.map((e) => <CarteExpansion key={e.id} e={e} actif={survol === e.id} onSurvol={setSurvol} onOuvrir={setDetail} />)}
          </div>
          {!filtres.length && <p className="rounded-[20px] bg-[#f7f2f7] p-8 text-center text-slate-600">Aucune église ne correspond à votre recherche.</p>}
        </div>
        <div className={`${vueMobile === 'liste' ? 'hidden lg:block' : ''}`}>
          <div className="sticky top-20 h-[70vh] overflow-hidden rounded-[20px] shadow-sm ring-1 ring-black/5 lg:h-[calc(100vh-7rem)]">
            <MapContainer center={[47.0, 5.0]} zoom={7} scrollWheelZoom className="h-full w-full">
              <TileLayer attribution='&copy; OpenStreetMap' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
              <Recadrer points={points} />
              {filtres.filter((e) => e.lat && e.lng).map((e) => (
                <Marker key={e.id} position={[Number(e.lat), Number(e.lng)]} icon={pastille(survol === e.id)}
                  zIndexOffset={survol === e.id ? 1000 : 0} eventHandlers={{ click: () => setDetail(e) }} title={e.nom} />
              ))}
            </MapContainer>
          </div>
        </div>
      </div>
      {detail && <DetailExpansion e={detail} onClose={() => setDetail(null)} />}
    </>
  );
}

export default function SitePublicPage() {
  const { pathname } = useLocation();
  const { site, erreur } = useSite();
  useEffect(() => { chargerPolice(); }, []);
  useEffect(() => {
    if (!site) return;
    document.title = pathname.startsWith('/site/expansions') ? `${site.expansions_titre} · ${site.nom}` : site.nom;
  }, [site, pathname]);

  return (
    <div className="min-h-screen bg-white text-[#32373c] antialiased" style={{ fontFamily: POLICE }}>
      <Entete site={site} />
      <main>
        {!site && !erreur && <div className="h-[78vh] animate-pulse bg-[#2a0c2d]" />}
        {erreur && <p className="mx-auto max-w-xl px-4 py-24 text-center text-lg">Le site est momentanément indisponible. Merci de réessayer dans quelques instants.</p>}
        {site && (pathname.startsWith('/site/expansions') ? <Expansions site={site} /> : <Accueil site={site} />)}
      </main>
      {site && <PiedDePage site={site} />}
    </div>
  );
}
