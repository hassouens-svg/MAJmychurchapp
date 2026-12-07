import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/button';
import { ArrowLeft, Home } from 'lucide-react';

const NotFoundPage = () => {
  const navigate = useNavigate();
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6">
      <div className="max-w-md text-center">
        <img src="/logo-icc.png" alt="ICC" className="mx-auto mb-6 h-16 w-16 rounded-2xl bg-white p-1.5 object-contain shadow-md" />
        <p className="text-sm font-semibold text-primary">Erreur 404</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">Page introuvable</h1>
        <p className="mt-3 text-muted-foreground">
          Cette page n'existe pas ou a été déplacée. Vérifiez le lien ou revenez à l'accueil.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Button variant="outline" onClick={() => navigate(-1)}><ArrowLeft className="h-4 w-4" /> Retour</Button>
          <Button onClick={() => navigate('/')}><Home className="h-4 w-4" /> Accueil</Button>
        </div>
      </div>
    </div>
  );
};

export default NotFoundPage;
