import React, { lazy, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { closeSession, isGateOpen, needsCityChoice, verifySession } from '../lib/session';
import { moduleDeLaPage } from '../lib/eglise';
import { moduleOuvert } from '../lib/niveaux';
import { HorsAcces } from './CompteRequis';

const GatePage = lazy(() => import('../pages/GatePage'));
const ChoixVillePage = lazy(() => import('../pages/ChoixVillePage'));

/** Formulaires publics (QR codes) qui restent accessibles sans connexion. */
const PUBLIC_PATHS = ['/register', '/recensement-stars', '/recensement-stars/merci', '/matrice-competences', '/matrice-competences/ajouter', '/hyper-admin'];
const estPublic = (p) => PUBLIC_PATHS.includes(p) || p === '/site' || p.startsWith('/site/') || p.startsWith('/planning-stars/');

export default function AccessGate({ children }) {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(isGateOpen());

  useEffect(() => {
    if (!open) return;
    verifySession().then((ok) => { if (!ok) { closeSession(); setOpen(false); } });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (estPublic(pathname)) return children;
  if (open && needsCityChoice()) return <ChoixVillePage />;
  // Accès STARS : les pages des modules qui ne lui sont pas attribués restent fermées
  if (open && !moduleOuvert(moduleDeLaPage(pathname))) return <HorsAcces titre="Module non compris dans votre accès" />;
  if (open) return children;
  return <GatePage onOpen={() => setOpen(true)} />;
}
