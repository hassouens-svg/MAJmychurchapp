import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import L from 'leaflet';
import { Play, X } from 'lucide-react';

/** Éléments partagés du site public : données, effets, boutons, titres. */

export const API = import.meta.env.VITE_BACKEND_URL || '';
export const PRUNE = '#56195b';
export const POLICE = "'Golos Text', system-ui, -apple-system, 'Segoe UI', sans-serif";
export const SERIF = "'Playfair Display', Georgia, 'Times New Roman', serif";

export const telLien = (t) => `tel:${(t || '').replace(/[^\d+]/g, '')}`;
export const waLien = (t) => `https://wa.me/${(t || '').replace(/[^\d]/g, '')}`;
export const itineraire = (e) => (e.lat && e.lng
  ? `https://www.google.com/maps/dir/?api=1&destination=${e.lat},${e.lng}`
  : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(e.adresse || e.ville || '')}`);

export function chargerPolice() {
  if (document.getElementById('police-golos')) return;
  const l = document.createElement('link');
  l.id = 'police-golos';
  l.rel = 'stylesheet';
  l.href = 'https://fonts.googleapis.com/css2?family=Golos+Text:wght@400;500;600;700;800&family=Playfair+Display:ital,wght@1,400;1,500&display=swap';
  document.head.appendChild(l);
}

export const pastille = (actif, texte = 'ICC') => L.divIcon({
  className: '',
  html: `<div style="transform:translate(-50%,-100%);display:flex;flex-direction:column;align-items:center">
    <div style="background:${actif ? '#fff' : PRUNE};color:${actif ? PRUNE : '#fff'};border:2px solid ${PRUNE};border-radius:999px;padding:4px 10px;font:600 12px ${POLICE};white-space:nowrap;box-shadow:0 4px 14px rgba(0,0,0,.25);transition:transform .2s;transform:scale(${actif ? 1.12 : 1})">${texte}</div>
    <div style="width:2px;height:8px;background:${PRUNE}"></div></div>`,
  iconSize: [0, 0],
});

export function useSite() {
  const [site, setSite] = useState(null);
  const [erreur, setErreur] = useState(false);
  useEffect(() => {
    fetch(`${API}/api/site`).then((r) => (r.ok ? r.json() : Promise.reject())).then(setSite).catch(() => setErreur(true));
  }, []);
  return { site, erreur };
}

export function useMouvementReduit() {
  const [reduit, setReduit] = useState(() => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const m = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!m) return undefined;
    const f = () => setReduit(m.matches);
    m.addEventListener?.('change', f);
    return () => m.removeEventListener?.('change', f);
  }, []);
  return reduit;
}

/** Apparition au défilement (fondu + glissement). */
export function Reveal({ children, de = 'bas', delai = 0, className = '', as: Tag = 'div', ...rest }) {
  const ref = useRef(null);
  const [vu, setVu] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    if (!('IntersectionObserver' in window)) { setVu(true); return undefined; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setVu(true); io.disconnect(); } }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <Tag ref={ref} className={`sp-reveal sp-de-${de} ${vu ? 'sp-vu' : ''} ${className}`} style={{ transitionDelay: `${delai}ms` }} {...rest}>
      {children}
    </Tag>
  );
}

/** Effet aimant : l'élément suit légèrement la souris. */
function useAimant(force = 0.3) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !window.matchMedia?.('(pointer: fine)').matches || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    const bouge = (e) => {
      const r = el.getBoundingClientRect();
      el.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * force}px, ${(e.clientY - r.top - r.height / 2) * force}px)`;
    };
    const sort = () => { el.style.transform = ''; };
    el.addEventListener('mousemove', bouge);
    el.addEventListener('mouseleave', sort);
    return () => { el.removeEventListener('mousemove', bouge); el.removeEventListener('mouseleave', sort); };
  }, [force]);
  return ref;
}

export function BoutonPill({ href, to, children, variante = 'plein', className = '', ...rest }) {
  const ref = useAimant(0.25);
  const styles = {
    plein: 'bg-[#56195b] text-white hover:bg-[#45134a]',
    blanc: 'bg-white text-[#56195b] hover:bg-white/90',
    contour: 'border border-white/70 text-white hover:bg-white hover:text-[#56195b]',
    contourPrune: 'border border-[#56195b] text-[#56195b] hover:bg-[#56195b] hover:text-white',
  }[variante];
  const cls = `sp-aimant inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full px-6 text-[15px] font-medium transition-[background-color,color,transform] duration-300 ease-out focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#56195b]/30 ${styles} ${className}`;
  if (to) return <Link ref={ref} to={to} className={cls} {...rest}>{children}</Link>;
  if (!href) return <button ref={ref} type="button" className={cls} {...rest}>{children}</button>;
  return <a ref={ref} href={href} className={cls} {...rest}>{children}</a>;
}

/** Carte qui s'incline vers la souris. */
export function Incline({ children, className = '', max = 6 }) {
  const ref = useRef(null);
  const bouge = (e) => {
    const el = ref.current;
    if (!el || !window.matchMedia?.('(pointer: fine)').matches || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    el.style.transform = `perspective(900px) rotateX(${-y * max}deg) rotateY(${x * max}deg) translateY(-4px)`;
    el.style.setProperty('--sp-x', `${(x + 0.5) * 100}%`);
    el.style.setProperty('--sp-y', `${(y + 0.5) * 100}%`);
  };
  const sort = () => { if (ref.current) ref.current.style.transform = ''; };
  return <div ref={ref} onMouseMove={bouge} onMouseLeave={sort} className={`sp-incline ${className}`}>{children}</div>;
}

export function Titre({ sur, children, clair, centre, className = '' }) {
  return (
    <Reveal className={`mb-10 max-w-3xl ${centre ? 'mx-auto text-center' : ''} ${className}`}>
      {sur && <p className={`mb-3 text-sm font-semibold uppercase tracking-[.18em] ${clair ? 'text-white/70' : 'text-[#56195b]/70'}`}>{sur}</p>}
      <h2 className={`text-3xl font-bold leading-[1.1] sm:text-5xl ${clair ? 'text-white' : 'text-[#1d0b1f]'}`}>{children}</h2>
    </Reveal>
  );
}

export function Affiche({ src, alt, onClose }) {
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="sp-fondu fixed inset-0 z-[3000] flex items-center justify-center bg-black/85 p-4" role="dialog" aria-modal="true" aria-label={alt} onClick={onClose}>
      <button type="button" onClick={onClose} aria-label="Fermer" className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"><X className="h-6 w-6" /></button>
      <img src={src} alt={alt} className="sp-zoom max-h-[90vh] max-w-full rounded-xl object-contain shadow-2xl" onClick={(e) => e.stopPropagation()} />
    </div>
  );
}

// --- Vidéos YouTube -------------------------------------------------------------------------------

/** Identifiant d'une vidéo à partir d'un lien YouTube (youtu.be, watch?v=, shorts, embed, live). */
export function youtubeId(lien = '') {
  const t = String(lien).trim();
  if (/^[\w-]{11}$/.test(t)) return t;
  const m = t.match(/(?:youtu\.be\/|[?&]v=|\/(?:embed|shorts|live|v)\/)([\w-]{11})/);
  return m ? m[1] : '';
}

/** Miniature : image choisie en admin, sinon celle de YouTube. */
export const miniatureYoutube = (id, image) => image || (id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : '');

/** Fenêtre plein écran qui lit la vidéo. */
export function LecteurVideo({ id, titre, onClose }) {
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = ''; };
  }, [onClose]);
  return (
    <div className="sp-fondu fixed inset-0 z-[3000] flex items-center justify-center bg-black/90 p-4" role="dialog" aria-modal="true" aria-label={titre || 'Vidéo'} onClick={onClose}>
      <button type="button" onClick={onClose} aria-label="Fermer" className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"><X className="h-6 w-6" /></button>
      <div className="sp-zoom w-full max-w-5xl" onClick={(e) => e.stopPropagation()}>
        <div className="aspect-video overflow-hidden rounded-2xl bg-black shadow-2xl">
          <iframe className="h-full w-full" src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`} title={titre || 'Vidéo YouTube'}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen />
        </div>
        {titre && <p className="mt-4 text-center text-lg font-semibold text-white">{titre}</p>}
      </div>
    </div>
  );
}

/** Miniature cliquable avec bouton lecture ; la vidéo se lance sur place. */
export function VideoYoutube({ lien, image, titre, className = '', grand }) {
  const id = youtubeId(lien);
  const [lecture, setLecture] = useState(false);
  const [src, setSrc] = useState(miniatureYoutube(id, image));
  useEffect(() => setSrc(miniatureYoutube(id, image)), [id, image]);
  if (!id) return null;
  if (lecture) {
    return (
      <div className={`aspect-video overflow-hidden bg-black ${className}`}>
        <iframe className="h-full w-full" src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`} title={titre || 'Vidéo YouTube'}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen />
      </div>
    );
  }
  return (
    <button type="button" onClick={() => setLecture(true)} aria-label={`Lire la vidéo${titre ? ` : ${titre}` : ''}`}
      className={`group relative block aspect-video w-full overflow-hidden bg-[#1d0b1f] ${className}`}>
      {src && <img src={src} alt="" loading="lazy" className="sp-zoom-img h-full w-full object-cover"
        onError={() => { if (!src.includes('/0.jpg') && id) setSrc(`https://i.ytimg.com/vi/${id}/0.jpg`); }} />}
      <span className="absolute inset-0 bg-black/15 transition-colors group-hover:bg-black/30" />
      <span className={`absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-[#56195b] shadow-xl transition-transform duration-300 group-hover:scale-110 ${grand ? 'h-20 w-20 sm:h-24 sm:w-24' : 'h-14 w-14'}`}>
        <Play className={`${grand ? 'h-9 w-9' : 'h-6 w-6'} translate-x-0.5 fill-current`} />
      </span>
    </button>
  );
}

// --- Prochain direct ------------------------------------------------------------------------------

const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const FUSEAU = 'Europe/Paris';

function partiesParis(ms) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone: FUSEAU, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return { a: +p.year, m: +p.month, j: +p.day, h: +p.hour, mi: +p.minute, s: +p.second };
}

/** Heure de Paris (date + heure murale) → instant UTC en millisecondes. */
function parisVersUtc(a, m, j, h, mi) {
  const supposition = Date.UTC(a, m - 1, j, h, mi);
  const p = partiesParis(supposition);
  const decalage = Date.UTC(p.a, p.m - 1, p.j, p.h, p.mi) - supposition;
  return supposition - decalage;
}

/** Prochain créneau (ou créneau en cours) : { debut, enDirect }. */
export function prochainDirect(creneaux, dureeMin, maintenant = Date.now()) {
  const auj = partiesParis(maintenant);
  const base = Date.UTC(auj.a, auj.m - 1, auj.j);
  let meilleur = null;
  for (let k = -1; k <= 7; k += 1) {
    const d = new Date(base + k * 86400000);
    const jour = JOURS[d.getUTCDay()];
    (creneaux || []).forEach((c) => {
      if ((c.jour || '').toLowerCase() !== jour) return;
      const [h, mi] = String(c.heure || '0:0').split(':').map((x) => parseInt(x, 10) || 0);
      const debut = parisVersUtc(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), h, mi);
      const fin = debut + (dureeMin || 120) * 60000;
      if (fin <= maintenant) return;
      if (!meilleur || debut < meilleur.debut) meilleur = { debut, enDirect: debut <= maintenant, titre: c.titre };
    });
  }
  return meilleur;
}

export function useDecompte(direct) {
  const [maintenant, setMaintenant] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setMaintenant(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  if (!direct?.actif || !direct.creneaux?.length) return null;
  const p = prochainDirect(direct.creneaux, direct.duree_minutes, maintenant);
  if (!p) return null;
  const reste = Math.max(0, Math.floor((p.debut - maintenant) / 1000));
  return {
    ...p,
    j: Math.floor(reste / 86400), h: Math.floor((reste % 86400) / 3600), m: Math.floor((reste % 3600) / 60), s: reste % 60,
  };
}

// --- Curseur personnalisé (souris uniquement) ---------------------------------------------------

export function Curseur() {
  const point = useRef(null);
  const anneau = useRef(null);
  const [actif, setActif] = useState(false);
  useEffect(() => {
    if (!window.matchMedia?.('(pointer: fine)').matches || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    setActif(true);
    let x = -100; let y = -100; let ax = -100; let ay = -100; let raf;
    const bouge = (e) => {
      x = e.clientX; y = e.clientY;
      if (point.current) point.current.style.transform = `translate(${x}px, ${y}px)`;
      const cible = e.target.closest?.('a, button, [role="button"], input, textarea, .sp-curseur-grand');
      anneau.current?.classList.toggle('sp-anneau-grand', !!cible);
    };
    const boucle = () => {
      ax += (x - ax) * 0.18; ay += (y - ay) * 0.18;
      if (anneau.current) anneau.current.style.transform = `translate(${ax}px, ${ay}px)`;
      raf = requestAnimationFrame(boucle);
    };
    const sort = () => { x = -100; y = -100; };
    window.addEventListener('mousemove', bouge);
    document.addEventListener('mouseleave', sort);
    raf = requestAnimationFrame(boucle);
    return () => { window.removeEventListener('mousemove', bouge); document.removeEventListener('mouseleave', sort); cancelAnimationFrame(raf); };
  }, []);
  if (!actif) return null;
  return (
    <>
      <div ref={anneau} className="sp-anneau" aria-hidden="true"><span /></div>
      <div ref={point} className="sp-point" aria-hidden="true"><span /></div>
    </>
  );
}

/** Styles du site (animations), injectés une fois. */
export const STYLES = `
.sp-reveal{opacity:0;transition:opacity .9s cubic-bezier(.2,.7,.2,1),transform .9s cubic-bezier(.2,.7,.2,1)}
.sp-de-bas{transform:translateY(36px)}.sp-de-gauche{transform:translateX(-48px)}.sp-de-droite{transform:translateX(48px)}.sp-de-zoom{transform:scale(.94)}
.sp-reveal.sp-vu{opacity:1;transform:none}
.sp-masque{clip-path:inset(0 0 100% 0);transition:clip-path 1.2s cubic-bezier(.7,0,.2,1)}
.sp-vu .sp-masque,.sp-masque.sp-vu{clip-path:inset(0 0 0 0)}
.sp-incline{transition:transform .35s cubic-bezier(.2,.7,.2,1);transform-style:preserve-3d;position:relative}
.sp-incline::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;opacity:0;transition:opacity .3s;background:radial-gradient(420px circle at var(--sp-x,50%) var(--sp-y,50%),rgba(255,255,255,.22),transparent 45%)}
.sp-incline:hover::after{opacity:1}
@keyframes sp-kenburns{from{transform:scale(1.02)}to{transform:scale(1.14)}}
.sp-slide{opacity:0;transition:opacity 1.4s ease}.sp-slide.sp-actif{opacity:1}
.sp-slide.sp-actif img{animation:sp-kenburns 9s ease-out forwards}
@keyframes sp-barre{from{transform:scaleX(0)}to{transform:scaleX(1)}}
.sp-barre{transform-origin:left;animation:sp-barre linear forwards}
@keyframes sp-monte{from{opacity:0;transform:translateY(40px)}to{opacity:1;transform:none}}
.sp-monte{animation:sp-monte 1s cubic-bezier(.2,.7,.2,1) both}
@keyframes sp-fondu{from{opacity:0}to{opacity:1}}.sp-fondu{animation:sp-fondu .35s ease both}
@keyframes sp-zoom{from{opacity:0;transform:scale(.94)}to{opacity:1;transform:none}}.sp-zoom{animation:sp-zoom .45s cubic-bezier(.2,.7,.2,1) both}
@keyframes sp-defile{from{transform:translateX(0)}to{transform:translateX(-50%)}}
.sp-defile{animation:sp-defile 32s linear infinite}
@keyframes sp-pulse{0%{box-shadow:0 0 0 0 rgba(239,68,68,.7)}70%{box-shadow:0 0 0 8px rgba(239,68,68,0)}100%{box-shadow:0 0 0 0 rgba(239,68,68,0)}}
.sp-pulse{animation:sp-pulse 1.6s infinite}
.sp-menu{clip-path:circle(0% at calc(100% - 44px) 44px);transition:clip-path .8s cubic-bezier(.7,0,.2,1);pointer-events:none}
.sp-menu.sp-ouvert{clip-path:circle(150% at calc(100% - 44px) 44px);pointer-events:auto}
.sp-menu .sp-lien{opacity:0;transform:translateY(24px);transition:opacity .6s,transform .7s cubic-bezier(.2,.7,.2,1),color .3s}
.sp-menu.sp-ouvert .sp-lien{opacity:1;transform:none}
.sp-lien-texte{background:linear-gradient(currentColor,currentColor) 0 100%/0 2px no-repeat;transition:background-size .45s cubic-bezier(.7,0,.2,1)}
.sp-lien:hover .sp-lien-texte,.sp-lien:focus-visible .sp-lien-texte{background-size:100% 2px}
.sp-apercu{opacity:0;transform:scale(1.06);transition:opacity .6s,transform 1s cubic-bezier(.2,.7,.2,1)}.sp-apercu.sp-actif{opacity:1;transform:none}
.sp-burger span{display:block;height:2px;border-radius:2px;background:currentColor;transition:transform .45s cubic-bezier(.7,0,.2,1),width .3s,opacity .3s}
.sp-burger:hover span:nth-child(2){width:60%}
.sp-burger.sp-x span:nth-child(1){transform:translateY(7px) rotate(45deg)}.sp-burger.sp-x span:nth-child(2){opacity:0}.sp-burger.sp-x span:nth-child(3){transform:translateY(-7px) rotate(-45deg);width:100%}
.sp-point,.sp-anneau{position:fixed;left:0;top:0;pointer-events:none;z-index:5000}
.sp-point span{display:block;width:8px;height:8px;margin:-4px 0 0 -4px;border-radius:50%;background:#fff;mix-blend-mode:difference}
.sp-point{mix-blend-mode:difference}
.sp-anneau span{display:block;width:38px;height:38px;margin:-19px 0 0 -19px;border-radius:50%;border:1.5px solid rgba(86,25,91,.55);transition:width .3s,height .3s,margin .3s,background-color .3s,border-color .3s}
.sp-anneau.sp-anneau-grand span{width:70px;height:70px;margin:-35px 0 0 -35px;background:rgba(86,25,91,.10);border-color:rgba(86,25,91,.25)}
.sp-zoom-img{transition:transform 1.1s cubic-bezier(.2,.7,.2,1)}.group:hover .sp-zoom-img{transform:scale(1.06)}
@keyframes sp-lettre{from{opacity:0;transform:translateY(.45em) rotate(4deg);filter:blur(8px)}to{opacity:1;transform:none;filter:blur(0)}}
.sp-lettre{display:inline-block;animation:sp-lettre .9s cubic-bezier(.2,.7,.2,1) both}
@keyframes sp-morph{0%,100%{border-radius:42% 58% 63% 37% / 41% 44% 56% 59%}33%{border-radius:58% 42% 38% 62% / 55% 38% 62% 45%}66%{border-radius:38% 62% 52% 48% / 62% 56% 44% 38%}}
.sp-morph{border-radius:42% 58% 63% 37% / 41% 44% 56% 59%;animation:sp-morph 14s ease-in-out infinite;transition:border-radius .9s cubic-bezier(.2,.7,.2,1),transform .9s cubic-bezier(.2,.7,.2,1)}
.sp-morph-cadre:hover .sp-morph{animation:none;border-radius:32px}
.sp-reveal.sp-de-zoom .sp-morph{clip-path:circle(0% at 50% 50%);transition:clip-path 1.4s cubic-bezier(.7,0,.2,1),border-radius .9s}
.sp-reveal.sp-de-zoom.sp-vu .sp-morph{clip-path:circle(100% at 50% 50%)}
.sp-de-flou{transform:scale(.92);filter:blur(14px)}.sp-reveal.sp-de-flou{transition:opacity 1.2s ease,transform 1.4s cubic-bezier(.2,.7,.2,1),filter 1.2s ease}.sp-reveal.sp-de-flou.sp-vu{filter:none}
.sp-photo-pere{-webkit-mask-image:linear-gradient(to bottom,transparent 0,#000 12%,#000 70%,transparent 100%);mask-image:linear-gradient(to bottom,transparent 0,#000 12%,#000 70%,transparent 100%)}@media (min-width:1024px){.sp-photo-pere.sp-vers-droite{-webkit-mask-image:linear-gradient(to right,#000 55%,transparent 100%),linear-gradient(to bottom,transparent 0,#000 14%,#000 86%,transparent 100%);-webkit-mask-composite:source-in;mask-image:linear-gradient(to right,#000 55%,transparent 100%),linear-gradient(to bottom,transparent 0,#000 14%,#000 86%,transparent 100%);mask-composite:intersect}.sp-photo-pere.sp-vers-gauche{-webkit-mask-image:linear-gradient(to left,#000 55%,transparent 100%),linear-gradient(to bottom,transparent 0,#000 14%,#000 86%,transparent 100%);-webkit-mask-composite:source-in;mask-image:linear-gradient(to left,#000 55%,transparent 100%),linear-gradient(to bottom,transparent 0,#000 14%,#000 86%,transparent 100%);mask-composite:intersect}}
.sp-fondu-bords{-webkit-mask-image:radial-gradient(ellipse 78% 82% at 50% 45%,#000 58%,transparent 100%);mask-image:radial-gradient(ellipse 78% 82% at 50% 45%,#000 58%,transparent 100%)}
.sp-fondu-doux{-webkit-mask-image:radial-gradient(circle at 50% 50%,#000 48%,transparent 71%);mask-image:radial-gradient(circle at 50% 50%,#000 48%,transparent 71%)}
.sp-halo-2{animation-duration:11s!important;animation-direction:normal!important}
.sp-morph-halo{border-radius:50%;filter:blur(40px);animation:sp-morph 18s ease-in-out infinite reverse;transition:opacity .6s,transform .9s}
.sp-morph-cadre:hover .sp-morph-halo{transform:scale(1.08)}
@keyframes sp-flotte{0%,100%{transform:translateY(0) rotate(0)}50%{transform:translateY(-16px) rotate(-1.2deg)}}
.sp-flotte{animation:sp-flotte 7s ease-in-out infinite}
.sp-parallaxe{transform:translate(var(--mx,0px),var(--my,0px));transition:transform .6s cubic-bezier(.2,.7,.2,1)}
@keyframes sp-tourne{to{transform:rotate(360deg)}}
.sp-anneau-vision{border:1.5px dashed rgba(86,25,91,.22);animation:sp-tourne 60s linear infinite}
@media (prefers-reduced-motion: reduce){
  .sp-lettre,.sp-morph,.sp-morph-halo,.sp-flotte,.sp-anneau-vision{animation:none!important}
  .sp-reveal.sp-de-zoom .sp-morph{clip-path:none!important}
  .sp-reveal,.sp-masque{opacity:1!important;transform:none!important;clip-path:none!important;filter:none!important;transition:none!important}
  .sp-slide.sp-actif img,.sp-defile,.sp-monte,.sp-barre,.sp-pulse{animation:none!important}
  .sp-menu{transition:none}.sp-menu .sp-lien{transition:none}
}
`;
