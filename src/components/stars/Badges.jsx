import React, { useEffect } from 'react';
import jsPDF from 'jspdf';
import { toJpeg } from 'html-to-image';

/**
 * Badges STARS (600 × 1020 px, soit 60 × 102 mm à l'impression).
 * - BadgeEvenement : noir et bordeaux, « STAR EN SERVICE », un département (ex. Nuit de la Traversée).
 * - BadgeStandard : bleu nuit, badge permanent avec tous les départements où la STAR sert.
 * L'export PDF passe par html-to-image (rendu du navigateur), polices comprises.
 */

export const LARGEUR = 600;
export const HAUTEUR = 1020;
const LOGO = '/badges/logo-icc-dijon.png';

export function usePolicesBadges() {
  useEffect(() => {
    if (document.getElementById('polices-badges')) return;
    const l = document.createElement('link');
    l.id = 'polices-badges'; l.rel = 'stylesheet';
    l.href = '/badges/polices/polices.css';
    document.head.appendChild(l);
  }, []);
}

const CINZEL = "'Cinzel', 'Times New Roman', serif";
const CORMORANT = "'Cormorant Garamond', Georgia, serif";

function Ornement({ couleur }) {
  return (
    <svg width="430" height="34" viewBox="0 0 430 34" fill="none" stroke={couleur} strokeWidth="1.6" strokeLinecap="round" style={{ display: 'block' }}>
      <path d="M10 17 H160" opacity=".55" /><path d="M270 17 H420" opacity=".55" />
      <path d="M160 17 C178 3, 196 3, 204 17 C196 31, 178 31, 160 17 Z" />
      <path d="M270 17 C252 3, 234 3, 226 17 C234 31, 252 31, 270 17 Z" />
      <path d="M215 5 L227 17 L215 29 L203 17 Z" fill={couleur} />
      <circle cx="140" cy="17" r="2.6" fill={couleur} /><circle cx="290" cy="17" r="2.6" fill={couleur} />
    </svg>
  );
}

function Cadre({ or }) {
  const coin = (s) => ({ position: 'absolute', width: 46, height: 46, borderColor: or, borderStyle: 'solid', ...s });
  return (
    <>
      <div style={{ position: 'absolute', inset: 22, border: `1.5px solid ${or}`, borderRadius: 22, opacity: 0.75 }} />
      <div style={{ position: 'absolute', inset: 29, border: `1px solid ${or}`, borderRadius: 17, opacity: 0.3 }} />
      <i style={coin({ top: 14, left: 14, borderWidth: '3px 0 0 3px', borderTopLeftRadius: 26 })} />
      <i style={coin({ top: 14, right: 14, borderWidth: '3px 3px 0 0', borderTopRightRadius: 26 })} />
      <i style={coin({ bottom: 14, left: 14, borderWidth: '0 0 3px 3px', borderBottomLeftRadius: 26 })} />
      <i style={coin({ bottom: 14, right: 14, borderWidth: '0 3px 3px 0', borderBottomRightRadius: 26 })} />
    </>
  );
}

function Devise({ or, texte = '#e9e2d4' }) {
  const L = (c) => <b style={{ fontFamily: CINZEL, fontStyle: 'normal', fontWeight: 700, color: or, fontSize: 27 }}>{c}</b>;
  return (
    <p style={{ marginTop: 22, fontFamily: CORMORANT, fontStyle: 'italic', fontWeight: 500, fontSize: 26, lineHeight: 1.25, color: texte, textAlign: 'center' }}>
      {L('S')}erviteur {L('T')}ravaillant {L('A')}ctivement<br />pour le {L('R')}oyaume
    </p>
  );
}

function CadreNom({ prenom, nom, or, accent }) {
  const taille = (prenom || '').length > 12 ? 36 : 46;
  return (
    <div style={{ width: '100%', height: 134, borderRadius: 18, background: '#fbf8f1', border: `2px solid ${or}`,
      boxShadow: '0 14px 30px rgba(0,0,0,.55)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#1a1416', padding: '0 16px' }}>
      {prenom || nom ? (
        <>
          <span style={{ fontFamily: CINZEL, fontWeight: 700, fontSize: taille, letterSpacing: 2, lineHeight: 1.05, textAlign: 'center' }}>{prenom}</span>
          {nom && <span style={{ fontFamily: CORMORANT, fontWeight: 600, fontSize: 30, letterSpacing: 4, textTransform: 'uppercase', color: accent, marginTop: 6, textAlign: 'center', lineHeight: 1.05 }}>{nom}</span>}
        </>
      ) : <span style={{ width: '72%', borderBottom: `1.5px dashed ${accent}`, opacity: 0.4, height: 46 }} />}
    </div>
  );
}

const base = { position: 'relative', width: LARGEUR, height: HAUTEUR, overflow: 'hidden', color: '#fff', flex: 'none' };
const colonne = { position: 'relative', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '64px 56px 54px' };

/** Badge d'événement : noir et bordeaux. */
export function BadgeEvenement({ prenom, nom, departement, titre1 = 'STAR', titre2 = 'EN SERVICE', evenement = '', arrondi = true }) {
  const or = '#d8b46a';
  const dept = (departement || '').toUpperCase();
  return (
    <div style={{ ...base, borderRadius: arrondi ? 34 : 0,
      background: 'radial-gradient(120% 70% at 50% -10%, rgba(122,26,36,.6), rgba(122,26,36,0) 60%), radial-gradient(90% 60% at 50% 115%, rgba(122,26,36,.65), rgba(122,26,36,0) 60%), #0b090a' }}>
      <Cadre or={or} />
      <div style={colonne}>
        <img src={LOGO} alt="" crossOrigin="anonymous" style={{ height: 150 }} />
        <div style={{ marginTop: 26, textAlign: 'center', fontFamily: CINZEL, fontWeight: 700, lineHeight: 1 }}>
          <span style={{ display: 'block', lineHeight: 1.05, fontSize: titre1.length > 6 ? 76 : 112, letterSpacing: 16, paddingLeft: 16, color: '#fff' }}>{titre1}</span>
          {titre2 && <span style={{ display: 'block', lineHeight: 1.05, fontSize: titre2.length > 12 ? 48 : 64, letterSpacing: 7, paddingLeft: 7, marginTop: 12, color: '#f3dfae' }}>{titre2}</span>}
        </div>
        <div style={{ marginTop: 22 }}><Ornement couleur={or} /></div>
        {evenement && <p style={{ marginTop: 10, fontFamily: CORMORANT, fontStyle: 'italic', fontWeight: 600, fontSize: 32, color: '#f3dfae', textAlign: 'center', lineHeight: 1.1 }}>{evenement}</p>}
        <div style={{ marginTop: evenement ? 20 : 30, minWidth: 340, maxWidth: '100%', padding: '18px 46px', textAlign: 'center', border: `2px solid ${or}`, borderRadius: 999,
          background: 'linear-gradient(180deg, rgba(122,26,36,.75), rgba(60,10,16,.9))', boxShadow: '0 10px 28px rgba(0,0,0,.55)', position: 'relative' }}>
          <span style={{ position: 'absolute', left: 18, top: '50%', marginTop: -9, color: or, fontSize: 16 }}>◆</span>
          <span style={{ fontFamily: CINZEL, fontWeight: 700, fontSize: dept.length > 14 ? 30 : dept.length > 10 ? 36 : 44, letterSpacing: 4, color: '#fff' }}>{dept}</span>
          <span style={{ position: 'absolute', right: 18, top: '50%', marginTop: -9, color: or, fontSize: 16 }}>◆</span>
        </div>
        <div style={{ marginTop: 'auto', width: '100%' }}><CadreNom prenom={prenom} nom={nom} or={or} accent="#7a1a24" /></div>
        <Devise or={or} />
      </div>
    </div>
  );
}

/** Badge d'événement « Prestige » : rouge à rayons, or, logo de l'événement (ex. Nuit de la Traversée). */
const OR_TEXTE = { background: 'linear-gradient(180deg, #fff3c9 0%, #f0cd7a 38%, #c8912f 62%, #f5d98f 100%)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' };
const LOGO_NET = '/badges/logo-icc-dijon-net.png';

function PlaqueOrnee({ texte }) {
  const t = (texte || '').toUpperCase();
  const taille = t.length > 14 ? 24 : t.length > 10 ? 28 : 34;
  return (
    <div style={{ position: 'relative', width: 330, height: 124 }}>
      <svg width="330" height="124" viewBox="0 0 440 176" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0 }}>
        <defs>
          <linearGradient id="pl-or" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f7dc93" /><stop offset=".45" stopColor="#c8912f" /><stop offset=".7" stopColor="#f3d384" /><stop offset="1" stopColor="#a8701e" /></linearGradient>
          <linearGradient id="pl-fond" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3a0710" /><stop offset="1" stopColor="#24040a" /></linearGradient>
        </defs>
        <path d="M30 6 H410 Q412 26 434 28 V148 Q412 150 410 170 H30 Q28 150 6 148 V28 Q28 26 30 6 Z" fill="url(#pl-fond)" stroke="url(#pl-or)" strokeWidth="5" />
        <path d="M40 18 H400 Q402 34 420 37 V139 Q402 142 400 158 H40 Q38 142 20 139 V37 Q38 34 40 18 Z" fill="none" stroke="url(#pl-or)" strokeWidth="1.6" opacity=".85" />
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 30px' }}>
        <span style={{ fontFamily: CINZEL, fontWeight: 700, fontSize: taille, letterSpacing: 2.5, textAlign: 'center', lineHeight: 1.1, ...OR_TEXTE }}>{t}</span>
      </div>
    </div>
  );
}

export function BadgePrestige({ prenom, nom, departement, titre1 = 'STAR', titre2 = 'EN SERVICE', evenement = '', logo = '', arrondi = true }) {
  const points = [[118, 425], [716, 170], [500, 84], [765, 622], [58, 820], [665, 988], [210, 1180], [770, 1250]];
  return (
    <div style={{ ...base, borderRadius: arrondi ? 34 : 0,
      background: 'radial-gradient(38% 26% at 100% 0%, rgba(150,18,28,.85), rgba(150,18,28,0) 100%), radial-gradient(40% 24% at 0% 100%, rgba(150,18,28,.8), rgba(150,18,28,0) 100%), radial-gradient(30% 20% at 100% 100%, rgba(120,14,22,.55), rgba(120,14,22,0) 100%), radial-gradient(30% 18% at 0% 0%, rgba(120,14,22,.4), rgba(120,14,22,0) 100%), linear-gradient(135deg, rgba(255,255,255,0) 55%, rgba(255,255,255,.035) 55%, rgba(255,255,255,0) 75%), #070607' }}>
      {points.map(([x, y], i) => <i key={i} style={{ position: 'absolute', left: x * LARGEUR / 832, top: y * HAUTEUR / 1416, width: 7, height: 7, borderRadius: '50%', background: '#e9c27a', opacity: 0.35, boxShadow: '0 0 6px #e9c27a' }} />)}
      <div style={{ position: 'relative', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '34px 34px 30px' }}>
        <img src={LOGO_NET} alt="" style={{ height: 112 }} />
        {logo
          ? <img src={logo} alt="" style={{ marginTop: 22, maxWidth: 360, maxHeight: 210, objectFit: 'contain', filter: 'drop-shadow(0 6px 14px rgba(0,0,0,.45))' }} />
          : evenement && <p style={{ marginTop: 26, fontFamily: CORMORANT, fontStyle: 'italic', fontWeight: 600, fontSize: 52, lineHeight: 1.05, textAlign: 'center', ...OR_TEXTE }}>{evenement}</p>}
        <div style={{ marginTop: logo || evenement ? 18 : 60, textAlign: 'center', fontFamily: CINZEL, fontWeight: 700, filter: 'drop-shadow(0 4px 8px rgba(0,0,0,.45))' }}>
          <span style={{ display: 'block', lineHeight: 1.05, fontSize: titre1.length > 6 ? 76 : 104, letterSpacing: 4, ...OR_TEXTE }}>{titre1}</span>
          {titre2 && <span style={{ display: 'block', lineHeight: 1.05, fontSize: titre2.length > 12 ? 44 : 58, letterSpacing: 2, marginTop: 4, ...OR_TEXTE }}>{titre2}</span>}
        </div>
        <div style={{ marginTop: 14 }}><Ornement couleur="#e2b45e" /></div>
        <div style={{ marginTop: 16 }}><PlaqueOrnee texte={departement} /></div>
        <div style={{ marginTop: 'auto', width: '100%', borderRadius: 26, padding: 5, background: 'linear-gradient(135deg, #f7dc93, #b8802a 45%, #f3d384 70%, #9c681c)', boxShadow: '0 10px 26px rgba(0,0,0,.5)' }}>
          <div style={{ borderRadius: 21, background: '#fff', minHeight: 140, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '10px 16px', color: '#2a070d' }}>
            {prenom || nom ? (
              <>
                <span style={{ fontFamily: CINZEL, fontWeight: 700, fontSize: (prenom || '').length > 12 ? 38 : 48, letterSpacing: 2, lineHeight: 1.05, textAlign: 'center' }}>{prenom}</span>
                {nom && <span style={{ fontFamily: CORMORANT, fontWeight: 600, fontSize: 30, letterSpacing: 4, textTransform: 'uppercase', color: '#8f1222', marginTop: 4, lineHeight: 1.05, textAlign: 'center' }}>{nom}</span>}
              </>
            ) : null}
          </div>
        </div>
        <div style={{ marginTop: 16, width: 230, height: 2, background: 'linear-gradient(90deg, rgba(226,180,94,0), #e2b45e, rgba(226,180,94,0))' }} />
        <p style={{ marginTop: 12, fontFamily: CINZEL, fontWeight: 700, fontSize: 19, letterSpacing: .5, color: '#f0d08a', textAlign: 'center', whiteSpace: 'nowrap' }}>
          Serviteur Travaillant Activement pour le Royaume
        </p>
      </div>
    </div>
  );
}

/** Badge standard : bleu roi, étoile argent et or, inspiré de l'affiche « Camp des S.T.A.R. ». */
const MONT = "'Montserrat', 'Arial Black', Arial, sans-serif";

function FondArches() {
  // motif d'arches très discret, comme le fond de l'affiche
  const arches = [];
  for (let y = -40; y < HAUTEUR; y += 92) {
    for (let x = (y / 92) % 2 ? -46 : 0; x < LARGEUR + 92; x += 92) {
      arches.push(<path key={`${x}-${y}`} d={`M${x} ${y + 92} Q${x} ${y} ${x + 46} ${y} Q${x + 92} ${y} ${x + 92} ${y + 92}`} />);
    }
  }
  return <svg width={LARGEUR} height={HAUTEUR} style={{ position: 'absolute', inset: 0 }} fill="none" stroke="#ffffff" strokeOpacity=".05" strokeWidth="1.2">{arches}</svg>;
}

function TitreStar() {
  // Étoile argent et or en arrière-plan, lettres S.T.A.R. métallisées, étoile dorée à la place du A
  return (
    <svg width="560" height="342" viewBox="0 0 540 330" style={{ display: 'block' }}>
      <defs>
        <linearGradient id="bs-argent" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" /><stop offset=".45" stopColor="#e6ebf3" /><stop offset=".55" stopColor="#a9b3c4" /><stop offset="1" stopColor="#eef2f8" />
        </linearGradient>
        <linearGradient id="bs-or" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff1c4" /><stop offset=".45" stopColor="#e2b85a" /><stop offset=".6" stopColor="#b07d28" /><stop offset="1" stopColor="#f0cf7c" />
        </linearGradient>
        <linearGradient id="bs-trait" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#f6d488" stopOpacity="0" /><stop offset=".35" stopColor="#f6d488" /><stop offset="1" stopColor="#f6d488" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="bs-eclat"><stop offset="0" stopColor="#fff6d8" /><stop offset=".25" stopColor="#ffd77a" stopOpacity=".8" /><stop offset="1" stopColor="#ffd77a" stopOpacity="0" /></radialGradient>
      </defs>
      {/* grande étoile en contour argent, liseré or */}
      <g transform="translate(40 10)">
        <path d="M150 0 L188 112 L306 112 L210 180 L246 292 L150 224 L54 292 L90 180 L-6 112 L112 112 Z" fill="none" stroke="url(#bs-argent)" strokeWidth="16" strokeLinejoin="miter" opacity=".95" />
        <path d="M150 26 L180 122 L282 122 L200 180 L230 270 L150 214 L70 270 L100 180 L18 122 L120 122 Z" fill="none" stroke="url(#bs-or)" strokeWidth="4" opacity=".9" />
      </g>
      {/* traînée lumineuse */}
      <path d="M20 132 L520 118" stroke="url(#bs-trait)" strokeWidth="3" />
      <circle cx="78" cy="130" r="34" fill="url(#bs-eclat)" />
      {/* S.T.A.R. */}
      <g fontFamily={MONT} fontWeight="900" fontSize="112" textAnchor="middle" stroke="#0b1f63" strokeWidth="3" paintOrder="stroke">
        <text x="62" y="262" fill="url(#bs-argent)">S</text>
        <text x="122" y="262" fill="url(#bs-argent)">.</text>
        <text x="176" y="262" fill="url(#bs-argent)">T</text>
        <text x="236" y="262" fill="url(#bs-argent)">.</text>
        {/* étoile dorée à la place du A */}
        <path transform="translate(302 196) scale(.36) translate(-150 -150)" d="M150 0 L188 112 L306 112 L210 180 L246 292 L150 224 L54 292 L90 180 L-6 112 L112 112 Z" fill="url(#bs-or)" stroke="#6b4a12" strokeWidth="4" />
        <text x="368" y="262" fill="url(#bs-argent)">.</text>
        <text x="434" y="262" fill="url(#bs-argent)">R</text>
        <text x="496" y="262" fill="url(#bs-argent)">.</text>
      </g>
      <text x="270" y="318" textAnchor="middle" fontFamily={MONT} fontWeight="900" fontSize="40" letterSpacing="10" fill="url(#bs-or)" stroke="#0b1f63" strokeWidth="1.5" paintOrder="stroke">MINISTÈRE</text>
    </svg>
  );
}

export function BadgeStandard({ prenom, nom, departements = [], ville = '', arrondi = true }) {
  const or = '#e7c271';
  const depts = departements.slice(0, 4);
  const taille = depts.length > 2 ? 22 : 28;
  const tPrenom = (prenom || '').length > 12 ? 44 : 58;
  return (
    <div style={{ ...base, borderRadius: arrondi ? 34 : 0, fontFamily: MONT,
      background: 'radial-gradient(80% 45% at 50% 30%, #2453d6 0%, rgba(36,83,214,0) 70%), linear-gradient(180deg, #1a3fb4 0%, #102c8f 50%, #0b1f6b 100%)' }}>
      <FondArches />
      <div style={{ position: 'relative', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '46px 30px 40px' }}>
        <img src={LOGO} alt="" crossOrigin="anonymous" style={{ height: 130 }} />
        <div style={{ marginTop: 10 }}><TitreStar /></div>
        {/* Départements */}
        <div style={{ marginTop: 34, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 10, maxWidth: 500 }}>
          {(depts.length ? depts : ['—']).map((d) => (
            <span key={d} style={{ padding: '10px 22px', borderRadius: 999, background: 'linear-gradient(180deg, #f6dd9a, #c99a42)', color: '#0b1f6b',
              fontWeight: 800, fontSize: taille, letterSpacing: 1, textAlign: 'center', boxShadow: '0 4px 12px rgba(0,0,0,.35)' }}>{d.toUpperCase()}</span>
          ))}
          {departements.length > 4 && <span style={{ fontWeight: 700, fontSize: 22, color: '#fff', alignSelf: 'center' }}>+{departements.length - 4}</span>}
        </div>
        {/* Cadre du nom, comme le cadre « Rediffusion » de l'affiche */}
        <div style={{ marginTop: 'auto', width: '100%', borderRadius: 26, padding: 3, background: 'linear-gradient(135deg, #f7dd98, #b8862f 40%, #f3d58a 70%, #a8761f)', boxShadow: '0 0 26px rgba(247,213,140,.35)' }}>
          <div style={{ borderRadius: 23, background: 'linear-gradient(180deg, #16379f, #0c2271)', border: '1px solid rgba(255,255,255,.18)', minHeight: 190,
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '14px 18px' }}>
            {prenom || nom ? (
              <>
                <span style={{ fontWeight: 800, fontSize: tPrenom, color: '#fff', lineHeight: 1.1, textAlign: 'center' }}>{prenom}</span>
                {nom && <span style={{ fontWeight: 800, fontSize: 34, letterSpacing: 3, color: or, textTransform: 'uppercase', lineHeight: 1.15, marginTop: 4, textAlign: 'center' }}>{nom}</span>}
              </>
            ) : <span style={{ width: '72%', borderBottom: '2px dashed rgba(255,255,255,.35)', height: 50 }} />}
          </div>
        </div>
        <p style={{ marginTop: 18, fontWeight: 600, fontSize: 19, color: '#dfe7ff', textAlign: 'center', lineHeight: 1.35 }}>
          <b style={{ color: or, fontWeight: 900 }}>S</b>erviteur <b style={{ color: or, fontWeight: 900 }}>T</b>ravaillant <b style={{ color: or, fontWeight: 900 }}>A</b>ctivement pour le <b style={{ color: or, fontWeight: 900 }}>R</b>oyaume
          {ville && <><br /><span style={{ fontWeight: 800, letterSpacing: 5, fontSize: 16, color: '#9fb6ff' }}>ICC {ville.toUpperCase()}</span></>}
        </p>
      </div>
    </div>
  );
}

/** Aperçu réduit d'un badge. */
export function Apercu({ echelle = 0.32, children, choisi = true, onClick, titre }) {
  return (
    <button type="button" onClick={onClick} title={titre} aria-pressed={choisi}
      className={`relative shrink-0 rounded-[14px] transition ${choisi ? 'ring-2 ring-indigo-500 ring-offset-2' : 'opacity-40 grayscale'}`}
      style={{ width: LARGEUR * echelle, height: HAUTEUR * echelle }}>
      <div style={{ transform: `scale(${echelle})`, transformOrigin: 'top left', width: LARGEUR, height: HAUTEUR, pointerEvents: 'none' }}>{children}</div>
    </button>
  );
}

/**
 * Exporte les badges rendus dans `conteneur` (un élément par badge, attribut data-badge) en PDF A4 :
 * 6 badges par page (3 × 2), 60 × 102 mm, avec traits de coupe légers.
 */
export async function exporterBadgesPdf(conteneur, fichier, onProgres) {
  await Promise.all(['900 40px Montserrat', '800 40px Montserrat', '600 20px Montserrat', '700 40px Cinzel', '500 40px Cinzel', '600 30px "Cormorant Garamond"', 'italic 500 26px "Cormorant Garamond"']
    .map((f) => document.fonts?.load(f).catch(() => null)));
  await document.fonts?.ready;
  const elements = [...conteneur.querySelectorAll('[data-badge]')];
  if (!elements.length) return;
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
  const W = 60; const H = 102; const ecart = 4;
  const x0 = (210 - (3 * W + 2 * ecart)) / 2; const y0 = (297 - (2 * H + ecart)) / 2;
  for (let i = 0; i < elements.length; i += 1) {
    if (i && i % 6 === 0) doc.addPage();
    const pos = i % 6; const x = x0 + (pos % 3) * (W + ecart); const y = y0 + Math.floor(pos / 3) * (H + ecart);
    // eslint-disable-next-line no-await-in-loop
    const image = await toJpeg(elements[i], { pixelRatio: 1.6, quality: 0.92, backgroundColor: '#ffffff', width: LARGEUR, height: HAUTEUR, cacheBust: false });
    doc.addImage(image, 'JPEG', x, y, W, H);
    doc.setDrawColor(200); doc.setLineWidth(0.1);
    doc.rect(x, y, W, H);
    onProgres?.(i + 1, elements.length);
  }
  doc.save(`${fichier.replace(/[^\p{L}\p{N}]+/gu, '_')}.pdf`);
}
