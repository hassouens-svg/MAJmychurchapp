import React, { useEffect, useMemo, useState } from 'react';
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import { ArrowUpRight, CircleCheck, ChevronLeft, ChevronRight, Clock, LocateFixed, MapPin, MessageCircle, Navigation, Phone, Search, User, Users } from 'lucide-react';
import { API, Affiche, BoutonPill, Incline, PRUNE, Reveal, VideoYoutube, itineraire, pastille, telLien, waLien, youtubeId } from './commun';

/** Pages intérieures : Familles de disciples, Familles d'Impact, STARS, Formations. */

export function BandeauPage({ sur, titre, accroche, image, noirBlanc }) {
  return (
    <section className="relative isolate flex min-h-[72svh] items-end overflow-hidden bg-[#1d0b1f]">
      {image && (
        <div className="sp-slide sp-actif absolute inset-0 -z-10 overflow-hidden">
          <img src={image} alt="" className={`h-full w-full object-cover ${noirBlanc ? 'grayscale' : ''}`} fetchPriority="high" />
        </div>
      )}
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#1d0b1f] via-[#1d0b1f]/55 to-[#1d0b1f]/25" />
      <div className="mx-auto w-full max-w-7xl px-4 pb-16 pt-40 sm:px-6">
        {sur && <p className="sp-monte mb-4 text-sm font-semibold uppercase tracking-[.2em] text-white/70">{sur}</p>}
        <h1 className="sp-monte max-w-4xl text-[44px] font-bold leading-[1.02] tracking-tight text-white sm:text-7xl" style={{ animationDelay: '.1s' }}>{titre}</h1>
        {accroche && <p className="sp-monte mt-6 max-w-2xl text-lg leading-relaxed text-white/85 sm:text-2xl" style={{ animationDelay: '.2s' }}>{accroche}</p>}
      </div>
    </section>
  );
}

export function Appel({ p }) {
  if (!p.cta_titre) return null;
  return (
    <section className="px-4 py-24 sm:px-6">
      <Reveal de="zoom" className="mx-auto max-w-7xl">
        <div className="relative overflow-hidden rounded-[32px] bg-[#56195b] px-6 py-14 text-center text-white sm:px-14 sm:py-20">
          <div className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-white/10 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-32 -right-16 h-96 w-96 rounded-full bg-black/20 blur-3xl" />
          <div className="relative mx-auto max-w-3xl">
            <h2 className="text-3xl font-bold leading-tight sm:text-5xl">{p.cta_titre}</h2>
            {p.cta_texte && <p className="mx-auto mt-5 max-w-2xl text-lg text-white/85">{p.cta_texte}</p>}
            {p.telephone && (
              <>
                <a href={telLien(p.telephone)} className="mt-10 block text-4xl font-bold tracking-wide transition-opacity hover:opacity-80 sm:text-6xl">{p.telephone}</a>
                <div className="mt-8 flex flex-wrap justify-center gap-3">
                  <BoutonPill href={telLien(p.telephone)} variante="blanc"><Phone className="h-4 w-4" />Appeler</BoutonPill>
                  <BoutonPill href={waLien(p.telephone)} target="_blank" rel="noopener noreferrer" variante="contour"><MessageCircle className="h-4 w-4" />WhatsApp</BoutonPill>
                </div>
              </>
            )}
          </div>
        </div>
      </Reveal>
    </section>
  );
}

export function Presentation({ p }) {
  return (
    <section className={`mx-auto grid max-w-7xl gap-12 px-4 py-24 sm:px-6 lg:gap-20 ${p.chiffre ? 'lg:grid-cols-[1.3fr_1fr]' : ''}`}>
      <Reveal><p className={`whitespace-pre-line text-2xl font-medium leading-snug text-[#1d0b1f] sm:text-3xl ${p.chiffre ? '' : 'max-w-4xl'}`}>{p.texte}</p></Reveal>
      {p.chiffre && (
        <Reveal de="droite" className="self-start rounded-[28px] bg-[#fbf8fb] p-10 ring-1 ring-[#56195b]/10">
          <p className="text-[96px] font-bold leading-none text-[#56195b] sm:text-[128px]">{p.chiffre}</p>
          <p className="mt-3 text-lg font-medium text-[#32373c]">{p.chiffre_libelle}</p>
        </Reveal>
      )}
    </section>
  );
}

export function Points({ points, sombre }) {
  if (!points?.length) return null;
  return (
    <section className={sombre ? 'bg-[#1d0b1f] py-24 text-white' : 'bg-[#fbf8fb] py-24'}>
      <div className={`mx-auto grid max-w-7xl gap-5 px-4 sm:px-6 ${points.length % 3 === 0 ? 'md:grid-cols-3' : 'md:grid-cols-2 lg:grid-cols-4'}`}>
        {points.map((x, k) => (
          <Reveal key={x.titre || k} delai={k * 100} className="h-full">
            <Incline className={`h-full rounded-[24px] p-8 ${sombre ? 'border border-white/10 bg-white/[.05]' : 'bg-white shadow-sm ring-1 ring-black/5'}`}>
              <span className={`text-sm tabular-nums ${sombre ? 'text-white/40' : 'text-[#56195b]/50'}`}>{String(k + 1).padStart(2, '0')}</span>
              <h3 className={`mt-8 text-2xl font-bold ${sombre ? '' : 'text-[#1d0b1f]'}`}>{x.titre}</h3>
              <p className={`mt-3 leading-relaxed ${sombre ? 'text-white/70' : 'text-slate-600'}`}>{x.texte}</p>
            </Incline>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

/** Familles de disciples, STARS : présentation, points, appel à l'action. */
export function PageThematique({ p, sombre }) {
  if (!p) return null;
  return (
    <>
      <BandeauPage sur={p.sur} titre={p.titre} accroche={p.accroche} image={p.image} noirBlanc={p.noir_blanc} />
      <Presentation p={p} />
      <Servir s={p.servir} telephone={p.telephone} />
      <Points points={p.points} sombre={sombre} />
      <GaleriePage images={p.galerie} />
      <Appel p={p} />
    </>
  );
}

/** Vidéo en grand à côté des conditions pour servir (inspiré de servir.egliseicc.com). */
function Servir({ s, telephone }) {
  if (!s || s.actif === false || !youtubeId(s.video)) return null;
  const points = (s.points || []).filter((x) => x.titre || x.texte);
  return (
    <section className="relative overflow-hidden bg-[#fbf8fb] py-20 sm:py-28" data-testid="site-servir">
      <div className="pointer-events-none absolute -left-40 top-10 h-[520px] w-[520px] rounded-full bg-[#56195b]/[.07] blur-3xl" />
      <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-[1.45fr_1fr] lg:gap-16">
        <div>
          {(s.sur || s.titre) && (
            <div className="mb-8 lg:hidden">
              {s.sur && <p className="mb-3 text-sm font-semibold uppercase tracking-[.2em] text-[#56195b]/70">{s.sur}</p>}
              {s.titre && <h2 className="text-3xl font-bold leading-tight text-[#1d0b1f] sm:text-4xl">{s.titre}</h2>}
            </div>
          )}
          <Reveal de="zoom">
            <VideoYoutube lien={s.video} image={s.image} titre={s.titre} grand className="rounded-[28px] shadow-2xl ring-1 ring-black/5" />
          </Reveal>
        </div>
        <div>
          <div className="hidden lg:block">
            {s.sur && <Reveal><p className="mb-3 text-sm font-semibold uppercase tracking-[.2em] text-[#56195b]/70">{s.sur}</p></Reveal>}
            {s.titre && <Reveal delai={80}><h2 className="text-4xl font-bold leading-tight text-[#1d0b1f]">{s.titre}</h2></Reveal>}
          </div>
          <ul className="space-y-4 lg:mt-8">
            {points.map((x, k) => (
              <Reveal as="li" key={`${x.titre}-${k}`} delai={k * 100} de="droite" className="flex items-start gap-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-[#56195b]/10">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-[#56195b] text-[#56195b]"><CircleCheck className="h-6 w-6" /></span>
                <span className="pt-0.5">
                  {x.titre && <span className="block text-lg font-bold text-[#2d0a4e]">{x.titre}</span>}
                  {x.texte && <span className="block text-[15px] text-[#56195b]">{x.texte}</span>}
                </span>
              </Reveal>
            ))}
          </ul>
          {s.conclusion && <Reveal delai={300}><p className="mt-8 text-xl font-semibold leading-snug text-[#1d0b1f]">{s.conclusion}</p></Reveal>}
          {s.bouton && (
            <Reveal delai={380} className="mt-6">
              <BoutonPill href={s.lien || (telephone ? telLien(telephone) : undefined)} {...(s.lien ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{s.bouton}<ArrowUpRight className="h-4 w-4" /></BoutonPill>
            </Reveal>
          )}
        </div>
      </div>
    </section>
  );
}

function GaleriePage({ images }) {
  const [ouverte, setOuverte] = useState(null);
  const liste = (images || []).filter(Boolean);
  if (!liste.length) return null;
  return (
    <section className="mx-auto max-w-7xl px-4 pt-24 sm:px-6">
      <div className={`grid gap-3 sm:gap-4 ${liste.length === 1 ? '' : liste.length === 2 ? 'sm:grid-cols-2' : 'grid-cols-2 lg:grid-cols-4'}`}>
        {liste.map((g, k) => (
          <Reveal key={`${g}-${k}`} delai={k * 80} de="zoom" className={liste.length === 3 && k === 0 ? 'col-span-2 row-span-2' : ''}>
            <button type="button" onClick={() => setOuverte(g)} className="group block h-full w-full overflow-hidden rounded-[24px]" aria-label="Agrandir la photo">
              <img src={g} alt="" loading="lazy" className="sp-zoom-img h-full w-full object-cover" style={{ aspectRatio: liste.length === 3 && k === 0 ? '1 / 1' : '4 / 3' }} />
            </button>
          </Reveal>
        ))}
      </div>
      {ouverte && <Affiche src={ouverte} alt="Photo" onClose={() => setOuverte(null)} />}
    </section>
  );
}

// --- Familles d'Impact : carte pour trouver la plus proche ---------------------------------------

const distanceKm = (a, b) => {
  const r = (x) => (x * Math.PI) / 180;
  const dLat = r(b.lat - a.lat); const dLng = r(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
};

function Cadrer({ points }) {
  const map = useMap();
  const cle = points.map((p) => p.join(',')).join('|');
  useEffect(() => {
    if (!points.length) return;
    if (points.length === 1) map.setView(points[0], 13);
    else map.fitBounds(points, { padding: [40, 40], maxZoom: 14 });
  }, [cle]);  
  return null;
}

const maison = (actif) => L.divIcon({
  className: '',
  html: `<div style="transform:translate(-50%,-100%);display:flex;flex-direction:column;align-items:center">
    <div style="width:${actif ? 46 : 38}px;height:${actif ? 46 : 38}px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:${actif ? '#fff' : PRUNE};border:2px solid ${PRUNE};box-shadow:0 6px 16px rgba(0,0,0,.3);display:flex;align-items:center;justify-content:center;transition:all .2s">
      <svg style="transform:rotate(45deg)" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="${actif ? PRUNE : '#fff'}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/></svg>
    </div></div>`,
  iconSize: [0, 0],
  popupAnchor: [0, -44],
});

function PhotosFI({ photos, nom, hauteur = 'aspect-[4/3]' }) {
  const [i, setI] = useState(0);
  const liste = photos?.length ? photos : [];
  if (!liste.length) {
    return (
      <div className={`${hauteur} flex items-center justify-center bg-gradient-to-br from-[#56195b] to-[#2a0c2d] text-white/80`}>
        <span className="text-4xl font-semibold">{(nom || 'FI').replace(/^FI\s*/i, '').slice(0, 1).toUpperCase() || 'FI'}</span>
      </div>
    );
  }
  return (
    <div className={`group/ph relative ${hauteur} overflow-hidden bg-slate-100`}>
      {liste.map((src, k) => <img key={src} src={src} alt={`${nom}, photo ${k + 1}`} loading="lazy" className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${k === i ? 'opacity-100' : 'opacity-0'}`} />)}
      {liste.length > 1 && (
        <>
          <button type="button" onClick={(e) => { e.stopPropagation(); setI((i - 1 + liste.length) % liste.length); }} aria-label="Photo précédente"
            className="absolute left-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-[#1d0b1f] opacity-0 shadow transition-opacity group-hover/ph:opacity-100 focus-visible:opacity-100"><ChevronLeft className="h-4 w-4" /></button>
          <button type="button" onClick={(e) => { e.stopPropagation(); setI((i + 1) % liste.length); }} aria-label="Photo suivante"
            className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-[#1d0b1f] opacity-0 shadow transition-opacity group-hover/ph:opacity-100 focus-visible:opacity-100"><ChevronRight className="h-4 w-4" /></button>
          <div className="absolute bottom-2 left-1/2 flex -translate-x-1/2 gap-1">
            {liste.map((src, k) => <span key={src} className={`h-1.5 w-1.5 rounded-full ${k === i ? 'bg-white' : 'bg-white/50'}`} />)}
          </div>
        </>
      )}
    </div>
  );
}

function CarteFI({ telephone }) {
  const [fis, setFis] = useState(null);
  const [details, setDetails] = useState(false);
  const [ville, setVille] = useState('');
  const [moi, setMoi] = useState(null);
  const [adresse, setAdresse] = useState('');
  const [message, setMessage] = useState('');
  const [survol, setSurvol] = useState(null);
  const [choisie, setChoisie] = useState(null);

  useEffect(() => {
    fetch(`${API}/api/site/fi`).then((r) => (r.ok ? r.json() : { familles: [] })).then((d) => {
      setFis(d.familles || []);
      setDetails(!!d.details);
      const villes = [...new Set((d.familles || []).map((f) => f.ville).filter(Boolean))];
      setVille(villes.find((v) => v.toLowerCase() === 'dijon') || '');
    }).catch(() => setFis([]));
  }, []);

  const villes = useMemo(() => [...new Set((fis || []).map((f) => f.ville).filter(Boolean))].sort(), [fis]);
  const liste = useMemo(() => {
    const l = (fis || []).filter((f) => !ville || f.ville === ville).map((f) => ({ ...f, km: moi ? distanceKm(moi, f) : null }));
    if (moi) l.sort((a, b) => a.km - b.km);
    return l;
  }, [fis, ville, moi]);
  const points = choisie
    ? [[choisie.lat, choisie.lng]]
    : (moi ? [[moi.lat, moi.lng], ...liste.slice(0, 3).map((f) => [f.lat, f.lng])] : liste.map((f) => [f.lat, f.lng]));

  const chercher = async (e) => {
    e?.preventDefault?.();
    if (!adresse.trim()) return;
    setMessage('Recherche…');
    try {
      const r = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(adresse)}&limit=1&lang=fr`);
      const c = (await r.json())?.features?.[0]?.geometry?.coordinates;
      if (!c) { setMessage('Adresse introuvable. Essayez avec le code postal et la ville.'); return; }
      setMoi({ lat: c[1], lng: c[0] }); setVille(''); setChoisie(null); setMessage('');
    } catch { setMessage('Recherche impossible pour le moment.'); }
  };
  const geoloc = () => {
    if (!navigator.geolocation) { setMessage('La localisation n\'est pas disponible sur cet appareil.'); return; }
    setMessage('Localisation…');
    navigator.geolocation.getCurrentPosition(
      (p) => { setMoi({ lat: p.coords.latitude, lng: p.coords.longitude }); setVille(''); setChoisie(null); setMessage(''); },
      () => setMessage('Localisation refusée. Saisissez votre adresse.'),
      { timeout: 10000 },
    );
  };

  return (
    <section id="carte" className="scroll-mt-24 bg-white py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <Reveal className="mb-8 max-w-3xl">
          <p className="mb-3 text-sm font-semibold uppercase tracking-[.18em] text-[#56195b]/70">Trouver ma FI</p>
          <h2 className="text-3xl font-semibold leading-[1.1] tracking-[-0.02em] text-[#1d0b1f] sm:text-5xl">La Famille d'Impact la plus proche de chez vous</h2>
        </Reveal>
        <form onSubmit={chercher} className="flex max-w-3xl flex-wrap items-center gap-2 rounded-full bg-white p-2 shadow-[0_8px_30px_rgba(0,0,0,.10)] ring-1 ring-black/5">
          <label className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={adresse} onChange={(e) => setAdresse(e.target.value)} placeholder="Entrez votre adresse" aria-label="Votre adresse"
              className="h-12 w-full rounded-full bg-transparent pl-11 pr-3 text-[15px] outline-none" />
          </label>
          <button type="button" onClick={geoloc} className="hidden h-11 items-center gap-2 rounded-full px-4 text-sm font-medium text-[#56195b] hover:bg-[#56195b]/5 sm:inline-flex"><LocateFixed className="h-4 w-4" />Me localiser</button>
          <BoutonPill className="min-h-[44px] px-5" onClick={chercher}><Search className="h-4 w-4" />Chercher</BoutonPill>
        </form>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" onClick={geoloc} className="inline-flex h-10 items-center gap-2 rounded-full bg-[#56195b]/5 px-4 text-sm font-medium text-[#56195b] hover:bg-[#56195b]/10 sm:hidden"><LocateFixed className="h-4 w-4" />Me localiser</button>
          {villes.length > 1 && (
            <select value={ville} onChange={(e) => { setVille(e.target.value); setMoi(null); setChoisie(null); }} aria-label="Ville"
              className="h-10 rounded-full border border-slate-200 bg-white px-4 text-sm outline-none focus:border-[#56195b]">
              <option value="">Toutes les villes</option>
              {villes.map((v) => <option key={v} value={v}>{v}</option>)}
            </select>
          )}
          {message && <p className="text-sm text-slate-600" role="status">{message}</p>}
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <div>
            <p className="mb-4 text-sm text-slate-600">{fis ? `${liste.length} Famille${liste.length > 1 ? 's' : ''} d'Impact` : ''}{moi ? ' · de la plus proche à la plus éloignée' : ''}</p>
            {fis === null && <div className="grid gap-5 sm:grid-cols-2">{[0, 1].map((k) => <div key={k} className="aspect-[4/3] animate-pulse rounded-[20px] bg-[#fbf8fb]" />)}</div>}
            {fis && !liste.length && <p className="rounded-[20px] bg-[#fbf8fb] p-6 text-slate-600">Aucune Famille d'Impact n'est encore indiquée sur la carte. Appelez-nous, nous vous orientons.</p>}
            <div className="grid gap-x-5 gap-y-8 sm:grid-cols-2">
              {liste.map((f, k) => (
                <Reveal key={f.id || k} delai={Math.min(k, 6) * 60}>
                  <article onMouseEnter={() => setSurvol(f.id)} onMouseLeave={() => setSurvol(null)} onClick={() => setChoisie(f)}
                    className="group cursor-pointer">
                    <div className={`overflow-hidden rounded-[20px] ring-2 transition-shadow ${survol === f.id || choisie?.id === f.id ? 'shadow-xl ring-[#56195b]/40' : 'ring-transparent'}`}>
                      <PhotosFI photos={f.photos} nom={f.nom} />
                    </div>
                    <div className="px-1 pt-3">
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="font-semibold text-[#1d0b1f]">{f.nom}</h3>
                        {f.km != null && <span className="shrink-0 text-sm font-semibold text-[#56195b]">{f.km < 1 ? '< 1' : f.km.toFixed(1).replace('.', ',')} km</span>}
                      </div>
                      <p className="mt-0.5 text-sm text-slate-600">{[f.adresse || f.ville, f.tranche_age].filter(Boolean).join(' · ')}</p>
                      {f.horaires && <p className="mt-0.5 text-sm text-slate-600">{f.horaires}</p>}
                    </div>
                  </article>
                </Reveal>
              ))}
            </div>
            {!details && telephone && <p className="mt-6 text-sm text-slate-600">L'adresse exacte vous est donnée par téléphone : <a href={telLien(telephone)} className="font-semibold text-[#56195b]">{telephone}</a></p>}
          </div>
          <div className="h-[65vh] min-h-[400px] overflow-hidden rounded-[24px] shadow-sm ring-1 ring-black/5 lg:sticky lg:top-28 lg:h-[calc(100vh-9rem)]">
            <MapContainer center={[47.32, 5.04]} zoom={12} scrollWheelZoom className="h-full w-full">
              <TileLayer attribution='&copy; OpenStreetMap' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
              <Cadrer points={points} />
              {moi && <Marker position={[moi.lat, moi.lng]} icon={pastille(true, 'Vous')} />}
              {liste.map((f, k) => (
                <Marker key={f.id || k} position={[f.lat, f.lng]} icon={details ? maison(survol === f.id || choisie?.id === f.id) : pastille(survol === f.id, 'FI')}
                  zIndexOffset={survol === f.id ? 1000 : 0} title={f.nom}>
                  <Popup maxWidth={280} minWidth={240}>
                    <div style={{ fontFamily: 'inherit' }} className="-mx-[20px] -my-[14px] w-[260px] overflow-hidden rounded-[12px]">
                      <PhotosFI photos={f.photos} nom={f.nom} hauteur="h-36" />
                      <div className="space-y-1.5 p-3.5 text-[13px] text-[#32373c]">
                        <p className="text-[15px] font-semibold text-[#1d0b1f]">{f.nom}</p>
                        {f.adresse && <a href={itineraire({ adresse: f.adresse, lat: f.lat, lng: f.lng })} target="_blank" rel="noopener noreferrer" className="flex gap-1.5 text-[#56195b] underline"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />{f.adresse}</a>}
                        {f.horaires && <p className="flex gap-1.5"><Clock className="mt-0.5 h-3.5 w-3.5 shrink-0" />{f.horaires}</p>}
                        {f.tranche_age && <p className="flex gap-1.5"><Users className="mt-0.5 h-3.5 w-3.5 shrink-0" />{f.tranche_age}</p>}
                        {(f.pilotes || []).map((pl, j) => (
                          <p key={j} className="flex flex-wrap gap-x-1.5"><User className="mt-0.5 h-3.5 w-3.5 shrink-0" />{`${pl.prenom} ${pl.nom}`.trim()}
                            {pl.telephone && <a href={telLien(pl.telephone)} className="font-semibold text-[#56195b]">{pl.telephone}</a>}</p>
                        ))}
                        {f.membres > 0 && <p className="text-slate-500">{f.membres} membre{f.membres > 1 ? 's' : ''}</p>}
                        {f.adresse && <a href={itineraire({ adresse: f.adresse, lat: f.lat, lng: f.lng })} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#56195b] px-3 py-1.5 text-[12px] font-medium !text-white"><Navigation className="h-3.5 w-3.5" />Itinéraire</a>}
                      </div>
                    </div>
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
          </div>
        </div>
      </div>
    </section>
  );
}

export function PageFamillesImpact({ p }) {
  if (!p) return null;
  return (
    <>
      <BandeauPage sur={p.sur} titre={p.titre} accroche={p.accroche} image={p.image} noirBlanc={p.noir_blanc} />
      <Presentation p={p} />
      <Points points={p.points} />
      <CarteFI telephone={p.telephone} />
      <Appel p={p} />
    </>
  );
}

// --- Formations -----------------------------------------------------------------------------------

export function PageFormations({ f, image }) {
  if (!f) return null;
  return (
    <>
      <BandeauPage sur="Grandir" titre={f.titre} accroche={f.texte} image={image} />
      <section className="mx-auto max-w-7xl px-4 py-24 sm:px-6">
        <div className="grid gap-6 md:grid-cols-2">
          {(f.liste || []).map((x, k) => {
            const dispo = x.statut !== 'bientot' && x.lien;
            const contenu = (
              <Incline className={`group flex h-full flex-col rounded-[28px] p-8 sm:p-10 ${k % 2 === 0 ? 'bg-[#56195b] text-white' : 'bg-[#fbf8fb] text-[#1d0b1f] ring-1 ring-[#56195b]/10'}`}>
                <div className="flex items-start justify-between gap-4">
                  {x.logo ? (
                    <img src={x.logo} alt={x.sigle} className="h-20 w-20 rounded-2xl bg-white object-contain p-2" />
                  ) : (
                    <span className={`flex h-20 w-20 items-center justify-center rounded-2xl text-xl font-bold tracking-wider ${k % 2 === 0 ? 'bg-white text-[#56195b]' : 'bg-[#56195b] text-white'}`}>{x.sigle}</span>
                  )}
                  {x.statut === 'bientot'
                    ? <span className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide ${k % 2 === 0 ? 'bg-white/15' : 'bg-[#56195b]/10 text-[#56195b]'}`}>À venir</span>
                    : dispo && <ArrowUpRight className="h-7 w-7 transition-transform duration-300 group-hover:-translate-y-1 group-hover:translate-x-1" />}
                </div>
                <h3 className="mt-10 text-2xl font-bold leading-tight sm:text-3xl">{x.nom}</h3>
                {x.description && <p className={`mt-4 text-lg leading-relaxed ${k % 2 === 0 ? 'text-white/80' : 'text-slate-600'}`}>{x.description}</p>}
                {x.statut !== 'bientot' && !x.lien && <p className={`mt-6 text-sm ${k % 2 === 0 ? 'text-white/60' : 'text-slate-500'}`}>Inscriptions bientôt en ligne.</p>}
              </Incline>
            );
            return (
              <Reveal key={x.id || k} delai={k * 120} className="h-full">
                {dispo ? <a href={x.lien} target="_blank" rel="noopener noreferrer" className="block h-full rounded-[28px] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#56195b]/30">{contenu}</a> : contenu}
              </Reveal>
            );
          })}
        </div>
      </section>
    </>
  );
}
