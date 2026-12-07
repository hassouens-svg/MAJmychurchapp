import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { MapPin, Star, ArrowLeft } from 'lucide-react';
import { formatCityWithCountry } from '../utils/cityUtils';

const SelectVilleStarsPage = () => {
  const navigate = useNavigate();
  const [cities, setCities] = useState([]);
  const [selectedCity, setSelectedCity] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadCities();
  }, []);

  const loadCities = async () => {
    try {
      const response = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/cities/public`);
      if (response.ok) {
        const citiesData = await response.json();
        // Garder les objets complets pour avoir accès au pays
        setCities(citiesData.filter(c => c && c.name));
      } else {
        setCities([{ name: 'Dijon', country: 'France' }, { name: 'Paris', country: 'France' }, { name: 'Lyon', country: 'France' }]);
      }
    } catch (error) {
      console.error('Error loading cities:', error);
      setCities([{ name: 'Dijon', country: 'France' }, { name: 'Paris', country: 'France' }, { name: 'Lyon', country: 'France' }]);
    } finally {
      setLoading(false);
    }
  };

  const handleAccess = () => {
    if (!selectedCity) return;
    localStorage.setItem('selected_city', selectedCity);
    navigate(`/ministere-stars/dashboard?ville=${encodeURIComponent(selectedCity)}`);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-yellow-50 to-orange-100">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-yellow-50 to-orange-100 p-4">
      <div className="max-w-md mx-auto pt-12">
        {/* Header */}
        <div className="mb-8">
          <Button variant="ghost" onClick={() => navigate('/')} className="mb-4">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Retour à l'accueil
          </Button>
          
          <div className="text-center">
            <Star className="h-16 w-16 text-yellow-500 mx-auto mb-4" />
            <h1 className="text-3xl font-bold text-gray-900 mb-2">Ministère des STARS</h1>
            <p className="text-gray-600">Sélectionnez votre ville pour accéder au dashboard</p>
          </div>
        </div>

        {/* Sélection de la ville */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MapPin className="h-5 w-5 text-orange-600" />
              Choisissez votre ville
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Select value={selectedCity} onValueChange={setSelectedCity}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Sélectionnez une ville" />
              </SelectTrigger>
              <SelectContent>
                {cities.map((city) => (
                  <SelectItem key={city.name || city} value={city.name || city}>
                    {formatCityWithCountry(city)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            
            <Button 
              className="w-full bg-gradient-to-r from-yellow-500 to-orange-500 hover:from-yellow-600 hover:to-orange-600"
              onClick={handleAccess}
              disabled={!selectedCity}
            >
              Accéder au Dashboard
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default SelectVilleStarsPage;
