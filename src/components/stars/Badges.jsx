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

/** Badge standard : bleu nuit, tous les départements de la STAR. */
export function BadgeStandard({ prenom, nom, departements = [], ville = '', arrondi = true }) {
  const or = '#d9bd7a';
  const bleuClair = '#9cc7ff';
  const depts = departements.slice(0, 4);
  const taille = depts.length > 2 ? 22 : 26;
  return (
    <div style={{ ...base, borderRadius: arrondi ? 34 : 0,
      background: 'radial-gradient(110% 65% at 50% -8%, rgba(56,120,220,.55), rgba(56,120,220,0) 62%), radial-gradient(90% 55% at 50% 112%, rgba(30,80,170,.6), rgba(30,80,170,0) 60%), linear-gradient(180deg, #0a1a3f 0%, #071230 55%, #050c22 100%)' }}>
      <Cadre or={or} />
      <div style={colonne}>
        <img src={LOGO} alt="" crossOrigin="anonymous" style={{ height: 150 }} />
        <div style={{ marginTop: 26, textAlign: 'center', fontFamily: CINZEL, fontWeight: 700, lineHeight: 1 }}>
          <span style={{ display: 'block', lineHeight: '120px', height: 120, fontSize: 120, letterSpacing: 18, paddingLeft: 18, color: '#fff' }}>STAR</span>
          <span style={{ display: 'block', lineHeight: '28px', height: 28, fontSize: 23, letterSpacing: 6, paddingLeft: 6, marginTop: 16, color: bleuClair, fontWeight: 700, whiteSpace: 'nowrap' }}>MINISTÈRE DES STARS</span>
        </div>
        <div style={{ marginTop: 22 }}><Ornement couleur={or} /></div>
        <div style={{ marginTop: 22, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 10, maxWidth: 470 }}>
          {(depts.length ? depts : ['—']).map((d) => (
            <span key={d} style={{ padding: '9px 20px', borderRadius: 999, border: `1.5px solid ${or}`, background: 'rgba(255,255,255,.06)',
              fontFamily: CINZEL, fontWeight: 700, fontSize: taille, letterSpacing: 2, color: '#fff', textAlign: 'center' }}>{d.toUpperCase()}</span>
          ))}
          {departements.length > 4 && <span style={{ fontFamily: CORMORANT, fontSize: 24, color: bleuClair, alignSelf: 'center' }}>+{departements.length - 4}</span>}
        </div>
        <div style={{ marginTop: 'auto', width: '100%' }}><CadreNom prenom={prenom} nom={nom} or={or} accent="#173f8a" /></div>
        {ville && <p style={{ marginTop: 14, fontFamily: CINZEL, fontSize: 20, letterSpacing: 6, color: bleuClair }}>{ville.toUpperCase()}</p>}
        <Devise or={or} texte="#dfe7f5" />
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
  await Promise.all(['700 40px Cinzel', '500 40px Cinzel', '600 30px "Cormorant Garamond"', 'italic 500 26px "Cormorant Garamond"']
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
