import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import Layout from './Layout';
import { getUser } from '../utils/api';

/**
 * Coque de page : le menu complet pour une personne connectée, une barre simple sinon
 * (les pages Promotions et Tableau de bord restent accessibles sans compte pour l'instant).
 */
export default function AppShell({ children }) {
  const navigate = useNavigate();
  if (getUser()) return <Layout>{children}</Layout>;
  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 border-b bg-card/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-3 px-4">
          <button type="button" onClick={() => navigate(-1)} className="rounded-lg p-2 hover:bg-muted" aria-label="Retour">
            <ArrowLeft className="h-5 w-5" />
          </button>
          <button type="button" onClick={() => navigate('/')} className="flex items-center gap-2">
            <img src="/logo-icc.png" alt="" className="h-8 w-8 rounded-lg object-contain" />
            <span className="text-sm font-semibold">ICC BFC-Italie</span>
          </button>
          <div className="flex-1" />
          <button type="button" onClick={() => navigate('/login')} className="text-sm font-medium text-primary hover:underline">Se connecter</button>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6">{children}</main>
    </div>
  );
}
