import React, { useEffect } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import 'leaflet/dist/leaflet.css';
import { Curseur, POLICE, STYLES, chargerPolice, useSite } from '../site/commun';
import { Entete, PiedDePage } from '../site/Cadre';
import Accueil from '../site/Accueil';
import Extensions from '../site/Extensions';
import PageCompetences from '../site/Competences';
import PageFdd, { Desinscription } from '../site/Fdd';
import { PageFamillesImpact, PageFormations, PageThematique } from '../site/Pages';

/**
 * Site public de l'église (vitrine). Tout le contenu vient de /api/site,
 * modifiable depuis l'espace Hyper Admin (onglet « Site public »).
 */

const TITRES = {
  '/site/familles-de-disciples': (s) => s.pages?.fdd?.titre,
  '/site/familles-impact': (s) => s.pages?.fi?.titre,
  '/site/stars': (s) => s.pages?.stars?.titre,
  '/site/formations': (s) => s.formations?.titre,
  '/site/competences': (s) => s.pages?.competences?.titre,
  '/site/extensions': (s) => s.expansions_titre,
};

function Contenu({ site, pathname }) {
  switch (pathname) {
    case '/site/familles-de-disciples': return <PageFdd p={site.pages?.fdd} site={site} />;
    case '/site/desinscription': return <Desinscription />;
    case '/site/familles-impact': return <PageFamillesImpact p={site.pages?.fi} />;
    case '/site/stars': return <PageThematique p={site.pages?.stars} sombre />;
    case '/site/formations': return <PageFormations f={site.formations} image={site.galerie?.[0] || site.hero?.image} />;
    case '/site/competences': return <PageCompetences p={site.pages?.competences} />;
    case '/site/extensions': return <Extensions site={site} />;
    default: return <Accueil site={site} />;
  }
}

export default function SitePublicPage() {
  const { pathname, hash } = useLocation();
  const { site, erreur } = useSite();
  const chemin = pathname.replace(/\/+$/, '') || '/site';
  useEffect(() => { chargerPolice(); }, []);
  useEffect(() => { if (!hash) window.scrollTo(0, 0); }, [chemin, hash]);
  useEffect(() => {
    if (!site) return;
    const t = TITRES[chemin]?.(site);
    document.title = t ? `${t} · ${site.nom}` : site.nom;
  }, [site, chemin]);

  if (chemin === '/site/expansions') return <Navigate to={`/site/extensions${window.location.search}`} replace />;

  return (
    <div className="min-h-screen bg-white text-[#32373c] antialiased selection:bg-[#56195b] selection:text-white" style={{ fontFamily: POLICE }}>
      <style>{STYLES}</style>
      {!site && !erreur && <div className="h-[100svh] animate-pulse bg-[#1d0b1f]" />}
      {erreur && <p className="mx-auto max-w-xl px-4 py-24 text-center text-lg">Le site est momentanément indisponible. Merci de réessayer dans quelques instants.</p>}
      {site && (
        <>
          <Entete site={site} />
          <main><Contenu site={site} pathname={chemin} /></main>
          <PiedDePage site={site} />
          <Curseur />
        </>
      )}
    </div>
  );
}
