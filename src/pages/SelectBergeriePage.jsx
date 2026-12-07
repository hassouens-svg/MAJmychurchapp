import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import Layout from '../components/Layout';
import { getUser, isAuthenticated } from '../utils/api';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Users, ArrowLeft, Calendar } from 'lucide-react';
import { toast } from 'sonner';

const SelectBergeriePage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const user = getUser();
  const [bergeries, setBergeries] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // Récupérer la ville depuis les query params, session storage ou l'utilisateur
  const searchParams = new URLSearchParams(location.search);
  const storedBergerie = sessionStorage.getItem('selectedBergerie');
  const parsedBergerie = storedBergerie ? JSON.parse(storedBergerie) : null;
  const ville = searchParams.get('ville') || parsedBergerie?.ville || user?.city || '';

  useEffect(() => {
    // Vérifier si l'utilisateur est connecté
    if (!isAuthenticated()) {
      sessionStorage.setItem('redirectAfterLogin', '/bergeries');
      navigate('/login');
      return;
    }
    
    // Si une bergerie était préselectionnée, aller directement au dashboard
    if (parsedBergerie && location.pathname === '/bergeries-dashboard') {
      // Mettre à jour le user pour cette bergerie
      const currentUser = JSON.parse(localStorage.getItem('user') || '{}');
      currentUser.assigned_month = `${new Date().getFullYear()}-${parsedBergerie.month_num}`;
      currentUser.promo_name = parsedBergerie.nom;
      currentUser.city = parsedBergerie.ville;
      localStorage.setItem('user', JSON.stringify(currentUser));
      
      // Nettoyer et rediriger
      sessionStorage.removeItem('selectedBergerie');
      navigate('/dashboard');
      return;
    }
    
    if (!ville) {
      navigate('/select-ville?redirect=bergeries');
      return;
    }
    loadBergeries();
  }, [ville, navigate, location.pathname]);

  const loadBergeries = async () => {
    try {
      // Utiliser l'endpoint public qui ne nécessite pas d'authentification
      const response = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/api/bergerie/list-public/${encodeURIComponent(ville)}`
      );
      
      if (!response.ok) throw new Error('Erreur chargement');
      
      const data = await response.json();
      setBergeries(data);
    } catch (error) {
      console.error('Erreur:', error);
      toast.error('Erreur lors du chargement des bergeries');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectBergerie = (bergerie) => {
    // Sauvegarder la bergerie sélectionnée
    localStorage.setItem('selected_bergerie', JSON.stringify({
      month_num: bergerie.month_num,
      month_name: bergerie.month_name,
      nom: bergerie.nom,
      ville: ville
    }));
    
    // Mettre à jour le user pour qu'il soit considéré comme berger de cette bergerie
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    user.assigned_month = `${new Date().getFullYear()}-${bergerie.month_num}`;
    user.promo_name = bergerie.nom;
    user.city = ville;
    localStorage.setItem('user', JSON.stringify(user));
    
    // Naviguer vers le dashboard authentifié standard
    navigate('/dashboard');
  };

  if (loading) {
    return (
      <Layout>
        <div className="flex justify-center items-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Bergeries - {ville}</h1>
            <p className="text-gray-500 mt-1">Sélectionnez une bergerie pour accéder à son tableau de bord</p>
          </div>
          <Button variant="outline" onClick={() => navigate(-1)}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Retour
          </Button>
        </div>

        {/* Grille des bergeries */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {bergeries.map((bergerie) => (
            <Card 
              key={bergerie.month_num}
              className="cursor-pointer hover:shadow-lg transition-all hover:border-purple-400 hover:bg-purple-50"
              onClick={() => handleSelectBergerie(bergerie)}
            >
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Calendar className="h-5 w-5 text-purple-600" />
                  Bergerie {bergerie.month_name}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <Users className="h-4 w-4" />
                    <span>{bergerie.total_personnes} personne(s) suivie(s)</span>
                  </div>
                  
                  {bergerie.bergers && bergerie.bergers.length > 0 && (
                    <div className="text-xs text-gray-500">
                      Berger(s): {bergerie.bergers.map(b => b.username).join(', ')}
                    </div>
                  )}
                </div>
                
                <Button 
                  className="w-full mt-4 bg-purple-600 hover:bg-purple-700"
                  size="sm"
                >
                  Accéder
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Bannière 2026 */}
        <div className="mt-8">
          <div className="bg-gradient-to-r from-purple-600 via-indigo-600 to-purple-700 rounded-2xl p-6 text-center text-white shadow-xl">
            <h2 className="text-2xl md:text-3xl font-bold mb-2">
              🎯 2026, année du discipolat
            </h2>
            <p className="text-sm md:text-base font-medium opacity-95">
              Objectif <span className="text-yellow-300 font-bold text-xl">1000</span> disciples affermis du Christ
              en Bourgogne Franche-Comté en 2026
            </p>
          </div>
        </div>
      </div>
    </Layout>
  );
};

export default SelectBergeriePage;
