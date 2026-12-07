import React, { lazy, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { closeSession, isGateOpen, verifySession } from '../lib/session';

const GatePage = lazy(() => import('../pages/GatePage'));

/** Formulaires publics (QR codes) qui restent accessibles sans connexion. */
const PUBLIC_PATHS = ['/register', '/recensement-stars', '/recensement-stars/merci'];

export default function AccessGate({ children }) {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(isGateOpen());

  useEffect(() => {
    if (!open) return;
    verifySession().then((ok) => { if (!ok) { closeSession(); setOpen(false); } });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (open || PUBLIC_PATHS.includes(pathname)) return children;
  return <GatePage onOpen={() => setOpen(true)} />;
}
