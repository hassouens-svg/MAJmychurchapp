import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowUpRight, Facebook, HandHeart, Instagram, Lock, MapPin, Phone, Radio, Youtube } from 'lucide-react';
import { BoutonPill, telLien, useDecompte } from './commun';

/** Barre « Prochain direct », en-tête avec menu plein écran, pied de page. */

export const MENU = [
  { to: '/site', l: 'Accueil', img: (s) => s.hero?.images?.[0] || s.hero?.image },
  { to: '/site/familles-de-disciples', l: 'Familles de disciples', img: (s) => s.pages?.fdd?.image },
  { to: '/site/familles-impact', l: "Familles d'Impact", img: (s) => s.pages?.fi?.image },
  { to: '/site/stars', l: 'STARS', img: (s) => s.pages?.stars?.image },
  { to: '/site/formations', l: 'Nos formations', img: (s) => s.bienvenue?.image },
  { to: '/site/competences', l: 'Nos compétences', img: (s) => s.pages?.competences?.image },
  { to: '/site/extensions', l: 'Nos extensions', img: (s) => s.expansions?.[0]?.affiche },
];

const deux = (n) => String(n).padStart(2, '0');

function BarreDirect({ direct }) {
  const d = useDecompte(direct);
  if (!d) return null;
  return (
    <a href={direct.lien} target="_blank" rel="noopener noreferrer" data-testid="barre-direct"
      className="group relative z-[1001] flex min-h-[36px] items-center justify-center gap-2 bg-[#1d0b1f] px-4 py-1.5 text-center text-[13px] text-white/85 hover:text-white">
      {d.enDirect ? (
        <>
          <span className="sp-pulse h-2 w-2 shrink-0 rounded-full bg-red-500" />
          <span className="font-semibold uppercase tracking-wider text-white">En direct</span>
          <span className="hidden sm:inline">sur {direct.libelle}, rejoignez-nous</span>
          <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
        </>
      ) : (
        <>
          <Radio className="h-3.5 w-3.5 shrink-0 text-red-400" />
          <span>Prochain direct dans</span>
          <span className="font-semibold tabular-nums text-white" aria-live="off">
            {d.j > 0 && `${d.j} j `}{deux(d.h)} h {deux(d.m)} min {deux(d.s)} s
          </span>
          <span className="hidden text-white/60 md:inline">· {direct.libelle}</span>
        </>
      )}
    </a>
  );
}

function MenuPleinEcran({ site, ouvert, onFermer }) {
  const [survol, setSurvol] = useState(0);
  const { pathname } = useLocation();
  useEffect(() => {
    if (!ouvert) return undefined;
    const k = (e) => e.key === 'Escape' && onFermer();
    window.addEventListener('keydown', k);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = ''; };
  }, [ouvert, onFermer]);
  const images = MENU.map((m) => m.img(site)).filter(Boolean);
  const tab = ouvert ? 0 : -1;
  const r = site.reseaux || {};
  const reseaux = [['instagram', Instagram, 'Instagram'], ['facebook', Facebook, 'Facebook'], ['youtube', Youtube, 'YouTube']].filter(([k]) => r[k]);
  return (
    <div className={`sp-menu fixed inset-0 z-[1500] bg-[#1d0b1f] text-white ${ouvert ? 'sp-ouvert' : ''}`} aria-hidden={!ouvert} id="menu-site">
      <div className="pointer-events-none absolute -left-32 bottom-0 h-[420px] w-[420px] rounded-full bg-[#56195b]/40 blur-3xl" />
      <div className="relative mx-auto grid h-full max-w-6xl grid-cols-1 gap-10 overflow-y-auto px-5 pb-8 pt-32 sm:px-8 lg:grid-cols-[1fr_380px] lg:items-center lg:gap-16 lg:pt-24">
        <nav aria-label="Menu du site" className="flex flex-col">
          <ol className="divide-y divide-white/10 border-y border-white/10">
            {MENU.map((m, i) => {
              const actif = pathname === m.to;
              return (
                <li key={m.to}>
                  <Link to={m.to} onClick={onFermer} tabIndex={tab} onMouseEnter={() => setSurvol(i)} onFocus={() => setSurvol(i)} aria-current={actif ? 'page' : undefined}
                    className={`sp-lien group flex items-center gap-4 py-3.5 sm:py-4 ${actif ? 'text-white' : 'text-white/70 hover:text-white'}`}
                    style={{ transitionDelay: ouvert ? `${160 + i * 50}ms` : '0ms' }}>
                    <span className="w-6 text-xs tabular-nums text-white/35">{deux(i + 1)}</span>
                    <span className="sp-lien-texte flex-1 text-xl font-semibold sm:text-2xl lg:text-[28px]">{m.l}</span>
                    {actif ? <span className="h-2 w-2 rounded-full bg-[#c99be0]" /> : <ArrowUpRight className="h-5 w-5 -translate-x-1 opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100" />}
                  </Link>
                </li>
              );
            })}
          </ol>
          <div className="sp-lien mt-8 flex flex-wrap items-center gap-3" style={{ transitionDelay: ouvert ? '520ms' : '0ms' }}>
            <BoutonPill href={site.don?.lien} target="_blank" rel="noopener noreferrer" variante="blanc" className="min-h-[44px] px-5" tabIndex={tab}><HandHeart className="h-4 w-4" />Faire un don</BoutonPill>
            <BoutonPill href={site.evenements?.lien} target="_blank" rel="noopener noreferrer" variante="contour" className="min-h-[44px] px-5" tabIndex={tab}>Nos événements<ArrowUpRight className="h-4 w-4" /></BoutonPill>
          </div>
          <div className="sp-lien mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-white/60" style={{ transitionDelay: ouvert ? '580ms' : '0ms' }}>
            {site.contact?.telephones?.[0] && <a href={telLien(site.contact.telephones[0])} tabIndex={tab} className="flex items-center gap-2 hover:text-white"><Phone className="h-4 w-4" />{site.contact.telephones[0]}</a>}
            {reseaux.map(([k, Icone, l]) => (
              <a key={k} href={r[k]} target="_blank" rel="noopener noreferrer" aria-label={l} tabIndex={tab} className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 hover:bg-white hover:text-[#56195b]"><Icone className="h-4 w-4" /></a>
            ))}
          </div>
        </nav>
        <div className="relative hidden aspect-[4/5] overflow-hidden rounded-[24px] lg:block">
          {MENU.map((m, i) => {
            const src = m.img(site);
            return src ? <img key={m.to} src={src} alt="" className={`sp-apercu absolute inset-0 h-full w-full object-cover ${survol === i ? 'sp-actif' : ''}`} /> : null;
          })}
          {!images.length && <div className="absolute inset-0 bg-[#56195b]" />}
          <div className="absolute inset-0 bg-gradient-to-t from-[#1d0b1f]/80 via-transparent to-transparent" />
          <div className="absolute bottom-5 left-5 right-5">
            <p className="text-lg font-semibold">{MENU[survol]?.l}</p>
            {site.contact?.adresse && <p className="mt-1 flex items-start gap-1.5 text-sm text-white/75"><MapPin className="mt-0.5 h-4 w-4 shrink-0" />{site.contact.adresse}</p>}
          </div>
        </div>
      </div>
    </div>
  );
}

export function Entete({ site }) {
  const [ouvert, setOuvert] = useState(false);
  const [defile, setDefile] = useState(false);
  const { pathname } = useLocation();
  // Les pages qui commencent par une grande photo : en-tête transparent par-dessus
  const avecBandeau = !['/site/extensions', '/site/expansions', '/site/desinscription'].some((c) => pathname.startsWith(c));
  const surPhoto = avecBandeau && !defile && !ouvert;
  useEffect(() => setOuvert(false), [pathname]);
  useEffect(() => {
    const f = () => setDefile(window.scrollY > 40);
    f();
    window.addEventListener('scroll', f, { passive: true });
    return () => window.removeEventListener('scroll', f);
  }, []);
  return (
    <>
      <BarreDirect direct={site.direct} />
      <header className={`sticky top-0 z-[1600] transition-[background-color,box-shadow,color] duration-500 ${ouvert ? 'bg-transparent text-white' : surPhoto ? 'bg-transparent text-white' : 'bg-white/90 text-[#1d0b1f] shadow-[0_1px_0_rgba(0,0,0,.06)] backdrop-blur-md'}`}
        style={avecBandeau ? { marginBottom: '-88px' } : undefined}>
        <div className="mx-auto flex h-[88px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link to="/site" className="flex min-w-0 items-center gap-3" onClick={() => setOuvert(false)}>
            {!(ouvert || surPhoto) && <img src="/logo-icc.png" alt="" className="h-10 w-10 shrink-0 rounded-xl bg-white object-contain p-1" />}
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-[15px] font-bold sm:text-base">{site.nom_court || site.nom}</span>
              <span className={`hidden truncate text-xs sm:block ${ouvert || surPhoto ? 'text-white/70' : 'text-slate-500'}`}>Impact Centre Chrétien</span>
            </span>
          </Link>
          <div className="flex items-center gap-2 sm:gap-3">
            <BoutonPill href={site.don?.lien} target="_blank" rel="noopener noreferrer" variante={ouvert || surPhoto ? 'blanc' : 'plein'} className="hidden min-h-[44px] px-5 sm:inline-flex"><HandHeart className="h-4 w-4" />Faire un don</BoutonPill>
            <button type="button" onClick={() => setOuvert((o) => !o)} aria-expanded={ouvert} aria-controls="menu-site" aria-label={ouvert ? 'Fermer le menu' : 'Ouvrir le menu'}
              className={`flex h-12 items-center gap-3 rounded-full pl-4 pr-3 text-sm font-medium transition-colors ${ouvert || surPhoto ? 'bg-white/10 hover:bg-white/20' : 'bg-[#56195b]/5 hover:bg-[#56195b]/10'}`} data-testid="menu-burger">
              <span className="hidden sm:inline">{ouvert ? 'Fermer' : 'Menu'}</span>
              <span className={`sp-burger flex w-6 flex-col gap-[5px] ${ouvert ? 'sp-x' : ''}`}><span /><span /><span /></span>
            </button>
          </div>
        </div>
      </header>
      <MenuPleinEcran site={site} ouvert={ouvert} onFermer={() => setOuvert(false)} />
    </>
  );
}

export function PiedDePage({ site }) {
  const r = site.reseaux || {};
  const reseaux = [['instagram', Instagram, 'Instagram'], ['facebook', Facebook, 'Facebook'], ['youtube', Youtube, 'YouTube']].filter(([k]) => r[k]);
  return (
    <footer className="bg-[#1d0b1f] text-white/75">
      <div className="mx-auto max-w-7xl px-4 pt-16 sm:px-6">
        <div className="flex flex-col gap-8 border-b border-white/10 pb-12 md:flex-row md:items-end md:justify-between">
          <p className="max-w-2xl text-3xl font-semibold leading-tight text-white sm:text-4xl">{site.hero?.sous_titre}</p>
          <BoutonPill to="/site/familles-de-disciples" variante="blanc">Nous rejoindre<ArrowUpRight className="h-4 w-4" /></BoutonPill>
        </div>
        <div className="grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="flex items-center gap-2.5"><img src="/logo-icc.png" alt="" className="h-10 w-10 rounded-lg bg-white object-contain p-1" /><p className="font-bold text-white">{site.nom}</p></div>
            {!!reseaux.length && (
              <div className="mt-5 flex gap-2">
                {reseaux.map(([k, Icone, l]) => (
                  <a key={k} href={r[k]} target="_blank" rel="noopener noreferrer" aria-label={l}
                    className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white hover:text-[#56195b]"><Icone className="h-4 w-4" /></a>
                ))}
              </div>
            )}
          </div>
          <div className="space-y-3 text-sm">
            <p className="font-semibold uppercase tracking-wider text-white">Nous trouver</p>
            {site.contact?.adresse && <p className="flex gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0" />{site.contact.adresse}</p>}
            {(site.contact?.telephones || []).filter(Boolean).map((t) => <a key={t} href={telLien(t)} className="flex gap-2 hover:text-white"><Phone className="mt-0.5 h-4 w-4 shrink-0" />{t}</a>)}
            {site.contact?.email && <a href={`mailto:${site.contact.email}`} className="block hover:text-white">{site.contact.email}</a>}
          </div>
          <div className="space-y-3 text-sm">
            <p className="font-semibold uppercase tracking-wider text-white">Découvrir</p>
            {MENU.slice(1).map((m) => <Link key={m.to} to={m.to} className="block hover:text-white">{m.l}</Link>)}
          </div>
          <div className="space-y-3 text-sm">
            <p className="font-semibold uppercase tracking-wider text-white">Liens</p>
            <a href={site.direct?.lien} target="_blank" rel="noopener noreferrer" className="block hover:text-white">{site.direct?.libelle || 'Nos directs'}</a>
            <a href={site.evenements?.lien} target="_blank" rel="noopener noreferrer" className="block hover:text-white">My Events Church</a>
            <a href={site.don?.lien} target="_blank" rel="noopener noreferrer" className="block hover:text-white">Faire un don</a>
          </div>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-5 text-xs sm:px-6">
          <p>© {new Date().getFullYear()} {site.nom} · Tous droits réservés</p>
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
