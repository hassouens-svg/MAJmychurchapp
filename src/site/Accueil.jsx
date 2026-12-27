import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { MapContainer, Marker, TileLayer } from 'react-leaflet';
import {
  ArrowRight, ArrowUpRight, CalendarDays, ChevronLeft, ChevronRight, Clock, HandHeart, MapPin, Navigation, Phone, Play, Youtube,
} from 'lucide-react';
import {
  API, Affiche, BoutonPill, Incline, LecteurVideo, Reveal, SERIF, Titre, itineraire, miniatureYoutube, pastille, telLien, useMouvementReduit, youtubeId,
} from './commun';
import { CarteExtension } from './Extensions';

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

// --- Carrousel du bandeau -------------------------------------------------------------------------

/** Titre du bandeau : le dernier mot (la ville) en italique élégant, le reste plus léger. */
function TitreHero({ titre = '' }) {
  const mots = titre.trim().split(/\s+/);
  const fin = mots.length > 1 ? mots.pop() : '';
  const debut = mots.join(' ');
  let n = 0;
  const lettres = (texte) => [...texte].map((ch) => {
    n += 1;
    return <span key={n} className="sp-lettre" style={{ animationDelay: `${0.25 + n * 0.035}s` }}>{ch === ' ' ? '\u00a0' : ch}</span>;
  });
  return (
    <h1 className="max-w-5xl text-white" aria-label={titre}>
      <span aria-hidden="true" className="block text-[30px] font-normal leading-[1.08] tracking-[-0.02em] text-white/90 sm:text-5xl lg:text-[64px]">{lettres(debut)}</span>
      {fin && (
        <span aria-hidden="true" className="mt-1 block pb-2 text-[68px] italic leading-[0.95] tracking-[-0.01em] sm:text-[110px] lg:text-[148px]" style={{ fontFamily: SERIF }}>
          {lettres(fin)}<span className="sp-lettre text-[#c99be0]" style={{ animationDelay: `${0.3 + (n + 1) * 0.035}s` }}>.</span>
        </span>
      )}
    </h1>
  );
}

function Carrousel({ hero, lib = {} }) {
  const images = (hero.images?.length ? hero.images : [hero.image]).filter(Boolean);
  const duree = Math.max(3, Number(hero.intervalle) || 5) * 1000;
  const [i, setI] = useState(0);
  const [pause, setPause] = useState(false);
  const reduit = useMouvementReduit();
  const touche = useRef(null);
  const aller = useCallback((n) => setI((n + images.length) % images.length), [images.length]);

  useEffect(() => {
    if (images.length < 2 || pause || reduit) return undefined;
    const t = setTimeout(() => aller(i + 1), duree);
    return () => clearTimeout(t);
  }, [i, pause, reduit, duree, images.length, aller]);

  return (
    <section className="relative isolate flex min-h-[100svh] items-end overflow-hidden bg-[#1d0b1f]" aria-roledescription="carrousel" aria-label="Photos de l'église"
      onMouseEnter={() => setPause(true)} onMouseLeave={() => setPause(false)}
      onTouchStart={(e) => { touche.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => { const dx = e.changedTouches[0].clientX - (touche.current ?? 0); if (Math.abs(dx) > 50) aller(i + (dx < 0 ? 1 : -1)); }}>
      {images.map((src, k) => (
        <div key={`${src}-${k}`} className={`sp-slide absolute inset-0 -z-10 overflow-hidden ${k === i ? 'sp-actif' : ''}`} aria-hidden={k !== i}>
          <img src={src} alt="" className="h-full w-full object-cover" fetchPriority={k === 0 ? 'high' : 'low'} loading={k === 0 ? 'eager' : 'lazy'} />
        </div>
      ))}
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#1d0b1f] via-[#1d0b1f]/45 to-[#1d0b1f]/30" />
      <div className="mx-auto w-full max-w-7xl px-4 pb-16 pt-40 sm:px-6 sm:pb-20">
        <TitreHero titre={hero.titre} />
        {hero.sous_titre && <p className="sp-monte mt-6 max-w-2xl text-lg leading-relaxed text-white/85 sm:text-xl" style={{ animationDelay: '.15s' }}>{hero.sous_titre}</p>}
        <div className="sp-monte mt-9 flex flex-wrap gap-3" style={{ animationDelay: '.3s' }}>
          <BoutonPill to="/site#programme" variante="blanc">{hero.bouton || 'Découvrir le programme'}<ArrowRight className="h-4 w-4" /></BoutonPill>
          <BoutonPill to="/site/familles-de-disciples" variante="contour">{lib.bouton_rejoindre || 'Nous rejoindre'}</BoutonPill>
        </div>
        {images.length > 1 && (
          <div className="mt-14 flex items-center gap-4">
            <div className="flex flex-1 gap-2 sm:max-w-sm">
              {images.map((src, k) => (
                <button key={`b-${src}-${k}`} type="button" onClick={() => aller(k)} aria-label={`Photo ${k + 1}`} aria-current={k === i}
                  className="relative h-11 flex-1 before:absolute before:inset-x-0 before:top-1/2 before:h-[3px] before:-translate-y-1/2 before:rounded before:bg-white/25">
                  <span className="absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 overflow-hidden rounded">
                    {k < i && <span className="absolute inset-0 bg-white" />}
                    {k === i && <span key={`${i}-${pause}`} className="sp-barre absolute inset-0 bg-white" style={{ animationDuration: `${duree}ms`, animationPlayState: pause || reduit ? 'paused' : 'running' }} />}
                  </span>
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => aller(i - 1)} aria-label="Photo précédente" className="flex h-11 w-11 items-center justify-center rounded-full border border-white/40 text-white transition-colors hover:bg-white hover:text-[#56195b]"><ChevronLeft className="h-5 w-5" /></button>
              <button type="button" onClick={() => aller(i + 1)} aria-label="Photo suivante" className="flex h-11 w-11 items-center justify-center rounded-full border border-white/40 text-white transition-colors hover:bg-white hover:text-[#56195b]"><ChevronRight className="h-5 w-5" /></button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function Defilant({ mots }) {
  const liste = [...mots, ...mots];
  return (
    <div className="overflow-hidden border-y border-[#56195b]/10 bg-white py-5" aria-hidden="true">
      <div className="sp-defile flex w-max gap-10 whitespace-nowrap">
        {liste.map((m, k) => (
          <span key={`${m}-${k}`} className="flex items-center gap-10 text-2xl font-semibold text-[#56195b] sm:text-4xl">
            {m}<span className="h-2.5 w-2.5 rounded-full bg-[#56195b]/30" />
          </span>
        ))}
      </div>
    </div>
  );
}

// --- Pères spirituels et bergers : photo et texte en alternance ---------------------------------

/**
 * Pères spirituels puis bergers : un seul grand bandeau sombre, pleine largeur.
 * Chaque photo occupe la moitié de l'écran, bord à bord, et se fond dans le noir côté texte.
 */
function Couple({ c, inverse }) {
  const cote = inverse ? 'gauche' : 'droite';
  return (
    <div className={`relative grid min-h-[86svh] items-center lg:grid-cols-2 ${inverse ? 'lg:[&>*:first-child]:order-2' : ''}`}>
      <Reveal de="flou" className="group relative h-[62svh] overflow-hidden lg:absolute lg:inset-y-0 lg:h-auto lg:w-1/2" style={{ [inverse ? 'right' : 'left']: 0 }}>
        <div className={`sp-photo-pere h-full w-full ${inverse ? 'sp-vers-gauche' : 'sp-vers-droite'}`}>
          {c.image && <img src={c.image} alt={c.noms} loading="lazy" className="h-full w-full object-cover object-top transition-transform duration-[1.6s] ease-out group-hover:scale-[1.04]" />}
        </div>
        <div className="sp-morph-halo pointer-events-none absolute -bottom-24 left-1/3 hidden lg:block h-72 w-72 bg-[#8b3a91]/35 blur-2xl" aria-hidden="true" />
      </Reveal>
      <div className={`relative -mt-24 px-5 pb-6 sm:px-10 lg:mt-0 lg:py-24 ${inverse ? 'lg:pl-16 lg:pr-20 xl:pl-24' : 'lg:col-start-2 lg:pl-20 lg:pr-16 xl:pr-24'}`}>
        {c.role && <Reveal de={cote}><p className="text-sm font-semibold uppercase tracking-[.18em] text-[#d9b6e6]">{c.role}</p></Reveal>}
        <Reveal de={cote} delai={120}><h3 className="mt-4 text-[36px] font-semibold leading-[1.05] tracking-[-0.02em] text-white sm:text-5xl lg:text-[60px]">{c.noms}</h3></Reveal>
        <Reveal de={cote} delai={220}><span className="mt-7 block h-[3px] w-16 rounded bg-[#c99be0]" /></Reveal>
        <Reveal de={cote} delai={320}><p className="mt-7 max-w-xl whitespace-pre-line text-lg leading-relaxed text-white/75">{c.description}</p></Reveal>
      </div>
    </div>
  );
}

function Leaders({ leaders }) {
  const groupes = [];
  leaders.forEach((c) => {
    const dernier = groupes[groupes.length - 1];
    if (dernier && dernier.nom === (c.groupe || '')) dernier.liste.push(c);
    else groupes.push({ nom: c.groupe || '', liste: [c] });
  });
  let n = 0;
  return (
    <section className="relative overflow-hidden bg-[#1d1415] py-20 sm:py-28" data-testid="site-leaders">
      <div className="pointer-events-none absolute -right-40 top-1/3 h-[620px] w-[620px] rounded-full bg-[#56195b]/35 blur-3xl" />
      <div className="relative space-y-20 sm:space-y-28">
        {groupes.map((g) => (
          <div key={g.nom || 'groupe'}>
            {g.nom && (
              <Reveal className="mx-auto mb-10 flex max-w-[1440px] items-center gap-5 px-5 sm:px-10 lg:px-16">
                <span className="text-sm font-semibold uppercase tracking-[.22em] text-[#d9b6e6]">{g.nom}</span>
                <span className="h-px flex-1 bg-white/15" />
              </Reveal>
            )}
            <div className="space-y-16 sm:space-y-24">
              {g.liste.map((c) => { n += 1; return <Couple key={c.id || c.noms} c={c} inverse={n % 2 === 0} />; })}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function ImageFlottante({ src, alt }) {
  const ref = useRef(null);
  const bouge = (e) => {
    const el = ref.current;
    if (!el || !window.matchMedia?.('(pointer: fine)').matches) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${((e.clientX - r.left) / r.width - 0.5) * 24}px`);
    el.style.setProperty('--my', `${((e.clientY - r.top) / r.height - 0.5) * 24}px`);
  };
  return (
    <div ref={ref} onMouseMove={bouge} onMouseLeave={() => { ref.current?.style.setProperty('--mx', '0px'); ref.current?.style.setProperty('--my', '0px'); }} className="relative">
      <div className="sp-anneau-vision absolute inset-[6%] -z-10 rounded-full" aria-hidden="true" />
      <div className="sp-flotte"><img src={src} alt={alt} loading="lazy" className="sp-parallaxe sp-fondu-doux w-full" /></div>
    </div>
  );
}

function Vision({ v }) {
  const points = (v.points || []).filter((p) => p.titre);
  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-[#f6f1f7] via-white to-[#f6f1f7] py-24 sm:py-32">
      <div className="pointer-events-none absolute left-1/2 top-0 h-[600px] w-[900px] -translate-x-1/2 rounded-full bg-[#56195b]/[.07] blur-3xl" />
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6">
        <div className="mx-auto max-w-4xl text-center">
          <Reveal><p className="mb-4 text-sm font-semibold uppercase tracking-[.22em] text-[#56195b]/70">{v.sur}</p></Reveal>
          <Reveal delai={100}><h2 className="text-4xl font-semibold tracking-[-0.02em] text-[#1d0b1f] sm:text-6xl">{v.titre}</h2></Reveal>
          <Reveal delai={200}><p className="mt-8 text-[22px] leading-snug text-[#32373c] sm:text-3xl sm:leading-snug">
            <span className="italic text-[#56195b]" style={{ fontFamily: SERIF }}>« </span>{v.texte}<span className="italic text-[#56195b]" style={{ fontFamily: SERIF }}> »</span>
          </p></Reveal>
        </div>
        <div className={`mt-16 grid items-center gap-12 ${v.image ? 'lg:grid-cols-[1.15fr_1fr] lg:gap-16' : ''}`}>
          {v.image && <Reveal de="zoom"><ImageFlottante src={v.image} alt={v.intro || v.titre} /></Reveal>}
          {!!points.length && (
            <div>
              {v.intro && <Reveal><p className="mb-6 text-2xl font-semibold text-[#1d0b1f] sm:text-3xl">{v.intro}…</p></Reveal>}
              <ol className="grid gap-x-6 sm:grid-cols-2">
                {points.map((p, k) => (
                  <Reveal as="li" key={p.titre} delai={k * 60} de="droite" className="group border-b border-[#56195b]/10 py-3.5">
                    <span className="flex items-baseline gap-3">
                      <span className="w-7 shrink-0 text-sm tabular-nums text-[#56195b]/50">{String(k + 1).padStart(2, '0')}</span>
                      <span className="text-lg font-medium text-[#1d0b1f] transition-transform duration-300 group-hover:translate-x-1.5 group-hover:text-[#56195b]">{p.titre}</span>
                    </span>
                    {p.texte && <span className="ml-10 mt-1 block text-sm text-slate-600">{p.texte}</span>}
                  </Reveal>
                ))}
              </ol>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

// --- Page d'accueil -------------------------------------------------------------------------------

export default function Accueil({ site }) {
  const [affiche, setAffiche] = useState(null);
  const evts = useEvenements();
  const { hash } = useLocation();
  useEffect(() => {
    if (!hash) return undefined;
    const t = setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
    return () => clearTimeout(t);
  }, [hash]);
  const b = site.bienvenue || {};
  const lib = site.libelles || {};
  const [video, setVideo] = useState(null);
  const vie = (site.vie?.elements?.length ? site.vie.elements : (site.galerie || []).map((image) => ({ image })))
    .filter((el) => el && (el.image || youtubeId(el.lien)));
  const extensions = site.expansions || [];

  return (
    <>
      <Carrousel hero={site.hero || {}} lib={lib} />
      <Defilant mots={(site.vision?.points || []).map((p) => p.titre).filter(Boolean).concat(site.nom_court || 'ICC Dijon')} />

      {!!site.leaders?.length && <Leaders leaders={site.leaders} />}

      {/* Bienvenue */}
      <section className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-24 sm:px-6 lg:grid-cols-2 lg:gap-20">
        <div>
          <Titre sur={lib.bienvenue_sur ?? 'Bienvenue'}>{b.titre}</Titre>
          <Reveal delai={150}><p className="-mt-4 whitespace-pre-line text-lg leading-relaxed text-[#32373c]">{b.texte}</p></Reveal>
          {site.contact?.adresse && (
            <Reveal delai={250}><p className="mt-7 flex items-start gap-2 text-[15px] font-medium text-[#56195b]"><MapPin className="mt-0.5 h-5 w-5 shrink-0" />{site.contact.adresse}</p></Reveal>
          )}
        </div>
        {b.image && (
          <Reveal de="zoom" className="group overflow-hidden rounded-[28px] shadow-xl">
            <img src={b.image} alt="" loading="lazy" className="sp-zoom-img aspect-[4/3] w-full object-cover" />
          </Reveal>
        )}
      </section>

      {site.vision?.texte && <Vision v={site.vision} />}

      {/* Programme */}
      <section id="programme" className="scroll-mt-24 bg-[#fbf8fb] py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <Titre sur={lib.programme_sur ?? 'Chaque semaine'}>{site.programme_titre || 'Notre programme'}</Titre>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {(site.programme || []).map((p, k) => (
              <Reveal key={p.id || p.jour} delai={k * 90} className="h-full">
                <Incline className="flex h-full flex-col overflow-hidden rounded-[24px] bg-white shadow-sm ring-1 ring-black/5">
                  <button type="button" onClick={() => p.affiche && setAffiche(p)} className="group relative block aspect-[4/5] overflow-hidden bg-[#1d0b1f]" aria-label={`Voir l'affiche : ${p.titre}`}>
                    {p.affiche && <img src={p.affiche} alt="" loading="lazy" className="sp-zoom-img h-full w-full object-cover object-top" />}
                    <span className="absolute left-3 top-3 rounded-full bg-white px-3 py-1 text-xs font-bold uppercase tracking-wide text-[#56195b] shadow">{p.jour}</span>
                  </button>
                  <div className="flex flex-1 flex-col gap-2 p-5">
                    <h3 className="text-lg font-bold leading-snug text-[#1d0b1f]">{p.titre}</h3>
                    {p.horaire && <p className="flex gap-2 text-sm font-medium text-[#56195b]"><Clock className="mt-0.5 h-4 w-4 shrink-0" />{p.horaire}</p>}
                    {p.lieu && <p className="flex gap-2 text-sm text-[#32373c]"><MapPin className="mt-0.5 h-4 w-4 shrink-0" />{p.lieu}</p>}
                    {p.description && <p className="text-sm leading-relaxed text-slate-600">{p.description}</p>}
                  </div>
                </Incline>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* La vie de l'église : enseignements (YouTube) et photos */}
      {!!vie.length && (
        <section className="mx-auto max-w-7xl px-4 py-24 sm:px-6" data-testid="site-vie">
          <Titre sur={site.vie?.sur || "La vie de l'église"}>{site.vie?.titre || 'Louer, prier, grandir ensemble'}</Titre>
          {site.vie?.texte && <Reveal><p className="-mt-4 mb-10 max-w-3xl text-lg leading-relaxed text-[#32373c]">{site.vie.texte}</p></Reveal>}
          <div className={`grid gap-x-5 gap-y-8 sm:grid-cols-2 ${vie.length % 3 === 0 ? 'lg:grid-cols-3' : 'lg:grid-cols-4'}`}>
            {vie.map((el, k) => {
              const id = youtubeId(el.lien);
              const ouvrir = () => (id ? setVideo({ id, titre: el.titre }) : el.image && setAffiche({ affiche: el.image, titre: el.titre || 'Photo' }));
              return (
                <Reveal key={el.id || `${el.image}-${k}`} delai={k * 80} de="zoom">
                  <button type="button" onClick={ouvrir} className="group block w-full text-left" aria-label={id ? `Regarder : ${el.titre || 'la vidéo'}` : 'Agrandir la photo'}>
                    <span className="relative block aspect-video overflow-hidden rounded-[22px] bg-[#1d0b1f] shadow-sm ring-1 ring-black/5">
                      {miniatureYoutube(id, el.image) && <img src={miniatureYoutube(id, el.image)} alt="" loading="lazy" className="sp-zoom-img h-full w-full object-cover" />}
                      {id && (
                        <>
                          <span className="absolute inset-0 bg-gradient-to-t from-black/45 to-transparent" />
                          <span className="absolute left-1/2 top-1/2 flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-[#56195b] shadow-lg transition-transform duration-300 group-hover:scale-110">
                            <Play className="h-6 w-6 translate-x-0.5 fill-current" />
                          </span>
                          <span className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-sm"><Youtube className="h-3.5 w-3.5" />Enseignement</span>
                        </>
                      )}
                    </span>
                    {el.titre && <span className="mt-3 block text-[17px] font-semibold leading-snug text-[#1d0b1f] transition-colors group-hover:text-[#56195b]">{el.titre}</span>}
                    {el.texte && <span className="mt-1 block text-sm leading-relaxed text-slate-600">{el.texte}</span>}
                  </button>
                </Reveal>
              );
            })}
          </div>
        </section>
      )}

      {/* Événements */}
      <section id="evenements" className="scroll-mt-24 bg-[#1d0b1f] py-24 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-2xl">
              <Reveal><p className="mb-3 text-sm font-semibold uppercase tracking-[.18em] text-white/60">{lib.evenements_sur ?? 'My Events Church'}</p></Reveal>
              <Reveal delai={100}><h2 className="text-3xl font-bold leading-tight sm:text-5xl">{site.evenements?.titre}</h2></Reveal>
              <Reveal delai={200}><p className="mt-5 text-lg text-white/80">{site.evenements?.texte}</p></Reveal>
            </div>
            <Reveal delai={250}><BoutonPill href={site.evenements?.lien} target="_blank" rel="noopener noreferrer" variante="blanc">{lib.evenements_bouton || 'Voir les événements'}<ArrowUpRight className="h-4 w-4" /></BoutonPill></Reveal>
          </div>
          {!!evts.length && (
            <div className="mt-12 grid gap-5 md:grid-cols-3">
              {evts.map((e, k) => (
                <Reveal key={e.id} delai={k * 100}>
                  <a href={e.public_url || site.evenements?.lien} target="_blank" rel="noopener noreferrer" className="group block overflow-hidden rounded-[24px] bg-white text-[#1d0b1f]">
                    <div className="aspect-[16/9] overflow-hidden bg-[#56195b]">{e.poster_url && <img src={e.poster_url} alt="" loading="lazy" className="sp-zoom-img h-full w-full object-cover" />}</div>
                    <div className="p-5">
                      <p className="flex items-center gap-2 text-sm font-medium text-[#56195b]"><CalendarDays className="h-4 w-4" />
                        {new Date(`${e.event_date}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}{e.event_time ? ` · ${e.event_time.slice(0, 5)}` : ''}</p>
                      <h3 className="mt-2 text-lg font-bold">{e.title}</h3>
                      {e.location && <p className="mt-1 text-sm text-slate-600">{e.location}</p>}
                    </div>
                  </a>
                </Reveal>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Extensions */}
      {!!extensions.length && (
        <section className="mx-auto max-w-7xl px-4 py-24 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-x-6">
            <Titre sur={lib.extensions_sur ?? 'Une famille, plusieurs adresses'}>{site.expansions_titre}</Titre>
            <Reveal className="mb-10"><BoutonPill to="/site/extensions" variante="contourPrune">Voir toutes nos extensions<ArrowRight className="h-4 w-4" /></BoutonPill></Reveal>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {extensions.slice(0, 3).map((e, k) => <Reveal key={e.id} delai={k * 100}><CarteExtension e={e} lien /></Reveal>)}
          </div>
        </section>
      )}

      {/* Don */}
      <section className="px-4 pb-24 sm:px-6">
        <Reveal de="zoom" className="mx-auto max-w-7xl">
          <div className="relative overflow-hidden rounded-[28px] bg-[#56195b] p-8 text-white sm:p-14">
            <div className="pointer-events-none absolute -right-20 -top-24 h-80 w-80 rounded-full bg-white/10 blur-2xl" />
            <div className="relative flex flex-col items-start gap-6 md:flex-row md:items-center md:justify-between">
              <div className="max-w-2xl">
                <h2 className="text-3xl font-bold sm:text-4xl">{site.don?.titre}</h2>
                <p className="mt-3 text-lg text-white/85">{site.don?.texte}</p>
              </div>
              <BoutonPill href={site.don?.lien} target="_blank" rel="noopener noreferrer" variante="blanc"><HandHeart className="h-4 w-4" />Faire un don</BoutonPill>
            </div>
          </div>
        </Reveal>
      </section>

      {/* Contact */}
      <section id="contact" className="scroll-mt-24 bg-[#fbf8fb] py-24">
        <div className="mx-auto grid max-w-7xl gap-12 px-4 sm:px-6 lg:grid-cols-2">
          <div>
            <Titre sur={lib.contact_sur ?? 'Venez nous voir'}>{lib.contact_titre || 'Nous trouver'}</Titre>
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
            <Reveal de="zoom" className="h-80 overflow-hidden rounded-[28px] shadow-sm ring-1 ring-black/5 lg:h-full lg:min-h-[360px]">
              <MapContainer center={[site.contact.lat, site.contact.lng]} zoom={15} scrollWheelZoom={false} className="h-full w-full">
                <TileLayer attribution='&copy; OpenStreetMap' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                <Marker position={[site.contact.lat, site.contact.lng]} icon={pastille(false)} />
              </MapContainer>
            </Reveal>
          )}
        </div>
      </section>

      {affiche && <Affiche src={affiche.affiche} alt={affiche.titre} onClose={() => setAffiche(null)} />}
      {video && <LecteurVideo id={video.id} titre={video.titre} onClose={() => setVideo(null)} />}
    </>
  );
}
