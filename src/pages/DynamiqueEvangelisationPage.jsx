import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { toast } from 'sonner';
import { Heart, Link as LinkIcon, Copy, ArrowRight } from 'lucide-react';

const DynamiqueEvangelisationPage = () => {
  const navigate = useNavigate();
  const [cities, setCities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedCity, setSelectedCity] = useState('');
  
  const linkRemontees = `${window.location.origin}/evangelisation/remontees`;

  useEffect(() => {
    loadCities();
  }, []);

  const loadCities = async () => {
    try {
      const response = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/evangelisation/public/cities`);
      if (response.ok) {
        const data = await response.json();
        setCities(data);
      }
    } catch (error) {
      console.error('Error loading cities:', error);
      toast.error('Erreur lors du chargement des villes');
    } finally {
      setLoading(false);
    }
  };

  const copyLink = () => {
    navigator.clipboard.writeText(linkRemontees);
    toast.success('Lien copié !');
  };

  const handleContinue = () => {
    if (selectedCity) {
      navigate(`/evangelisation/workspace/${encodeURIComponent(selectedCity)}`);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-slate-100 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-700"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-slate-100">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-900 to-indigo-900 text-white py-8 px-4">
        <div className="max-w-md mx-auto text-center">
          <Heart className="h-12 w-12 mx-auto mb-4" />
          <h1 className="text-2xl md:text-3xl font-bold">Dynamique d&apos;Évangélisation</h1>
          <p className="text-blue-200 mt-2">
            Suivez et gérez les activités d&apos;évangélisation
          </p>
        </div>
      </div>

      <div className="max-w-md mx-auto p-4 space-y-6 -mt-4">
        {/* Sélection de ville */}
        <Card className="bg-white shadow-lg">
          <CardHeader>
            <CardTitle className="text-lg">Sélectionnez votre ville</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Select value={selectedCity} onValueChange={setSelectedCity}>
              <SelectTrigger className="w-full" data-testid="city-select">
                <SelectValue placeholder="Choisir une ville..." />
              </SelectTrigger>
              <SelectContent>
                {cities.map((city) => (
                  <SelectItem key={city.id} value={city.name}>
                    {city.name} {city.country && `(${city.country})`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Button 
              className="w-full bg-blue-700 hover:bg-blue-800"
              disabled={!selectedCity}
              onClick={handleContinue}
              data-testid="continue-btn"
            >
              Continuer <ArrowRight className="h-4 w-4 ml-2" />
            </Button>
          </CardContent>
        </Card>

        {/* Lien de remontées */}
        <Card className="bg-gradient-to-r from-blue-100 to-indigo-100 border-blue-200">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-blue-900 text-base">
              <LinkIcon className="h-5 w-5" />
              🔗 Lien de Remontées Évangélisation
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-blue-700 mb-3">
              Partagez ce lien avec les gagneurs d&apos;âmes pour qu&apos;ils puissent remonter leurs données.
            </p>
            <div className="flex flex-wrap gap-2">
              <Input
                readOnly
                value={linkRemontees}
                className="bg-white flex-1 text-sm"
                data-testid="link-remontees-input"
              />
              <Button 
                onClick={copyLink}
                className="bg-blue-700 hover:bg-blue-800"
                data-testid="copy-link-btn"
              >
                <Copy className="h-4 w-4" />
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Bouton retour */}
        <div className="text-center">
          <Button 
            variant="ghost" 
            onClick={() => navigate('/')}
            className="text-gray-600"
          >
            ← Retour à l&apos;accueil
          </Button>
        </div>
      </div>
    </div>
  );
};

export default DynamiqueEvangelisationPage;
