import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Home, MapPin, Users, ClipboardList, ArrowRight, Link as LinkIcon, Map, Search, ChevronRight } from 'lucide-react';
import { toast } from 'sonner';

const FamillesImpactSelectVillePage = () => {
  const navigate = useNavigate();
  const [cities, setCities] = useState([]);
  const [selectedCity, setSelectedCity] = useState('');
  const [loading, setLoading] = useState(true);
  const [allFIs, setAllFIs] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loadingFIs, setLoadingFIs] = useState(false);

  useEffect(() => {
    loadCities();
    loadAllFIs();
  }, []);

  const loadCities = async () => {
    try {
      const response = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/cities/public`);
      if (response.ok) {
        const data = await response.json();
        setCities(data);
      }
    } catch (error) {
      console.error('Erreur chargement villes:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadAllFIs = async () => {
    setLoadingFIs(true);
    try {
      const response = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/fi-module/toutes`);
      if (response.ok) {
        const data = await response.json();
        setAllFIs(data.familles || []);
      }
    } catch (error) {
      console.error('Erreur chargement FIs:', error);
    } finally {
      setLoadingFIs(false);
    }
  };

  const handleCitySelect = (city) => {
    setSelectedCity(city);
  };

  const handleContinue = () => {
    if (selectedCity) {
      navigate(`/familles-impact/${encodeURIComponent(selectedCity)}`);
    }
  };

  const formatCityWithCountry = (city) => {
    const country = city.country || 'France';
    return `${city.name} (${country})`;
  };

  // Filtrer les FI selon la recherche
  const filteredFIs = allFIs.filter(fi => {
    const query = searchQuery.toLowerCase();
    return (
      fi.nom?.toLowerCase().includes(query) ||
      fi.adresse?.toLowerCase().includes(query) ||
      fi.ville?.toLowerCase().includes(query)
    );
  });

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm">
        <div className="max-w-4xl mx-auto px-4 py-4">
          <Button 
            variant="ghost" 
            onClick={() => navigate('/')} 
            className="text-gray-600 hover:text-gray-900"
          >
            <Home className="h-4 w-4 mr-2" />
            Retour à l'accueil
          </Button>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-8">
        {/* Title */}
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-indigo-100 rounded-full mb-4">
            <Users className="h-10 w-10 text-indigo-600" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Familles d'Impact</h1>
          <p className="text-gray-600">Sélectionnez votre ville pour accéder aux FI</p>
        </div>

        {/* City Selector */}
        <Card className="mb-8 border-indigo-100">
          <CardHeader className="bg-indigo-50 border-b border-indigo-100">
            <CardTitle className="text-indigo-900 flex items-center gap-2">
              <MapPin className="h-5 w-5 text-indigo-600" />
              Choisir une ville
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            {loading ? (
              <div className="flex justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
              </div>
            ) : (
              <div className="space-y-4">
                <Select value={selectedCity} onValueChange={handleCitySelect}>
                  <SelectTrigger className="w-full border-gray-300">
                    <SelectValue placeholder="Sélectionnez une ville..." />
                  </SelectTrigger>
                  <SelectContent>
                    {cities.map(city => (
                      <SelectItem key={city.id || city.name} value={city.name}>
                        {formatCityWithCountry(city)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Button 
                  onClick={handleContinue}
                  disabled={!selectedCity}
                  className="w-full bg-indigo-600 hover:bg-indigo-700 text-white py-6 text-lg"
                >
                  Accéder aux Familles d'Impact
                  <ArrowRight className="ml-2 h-5 w-5" />
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recherche toutes les FI */}
        <Card className="mb-8 border-emerald-100">
          <CardHeader className="bg-emerald-50 border-b border-emerald-100">
            <CardTitle className="text-emerald-900 flex items-center gap-2">
              <Search className="h-5 w-5 text-emerald-600" />
              Rechercher parmi toutes les FI ({allFIs.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            <div className="space-y-4">
              <Input
                placeholder="Rechercher par nom, adresse ou ville..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="border-emerald-200 focus:border-emerald-400"
              />

              {loadingFIs ? (
                <div className="flex justify-center py-4">
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-emerald-600"></div>
                </div>
              ) : (
                <div className="max-h-80 overflow-y-auto space-y-2">
                  {filteredFIs.length === 0 ? (
                    <p className="text-gray-500 text-center py-4">
                      {searchQuery ? 'Aucune FI trouvée' : 'Aucune FI enregistrée'}
                    </p>
                  ) : (
                    filteredFIs.slice(0, 20).map(fi => (
                      <div 
                        key={fi.id}
                        onClick={() => navigate(`/familles-impact/${encodeURIComponent(fi.ville)}/${fi.id}`)}
                        className="p-3 bg-white border border-gray-200 rounded-lg hover:border-emerald-300 hover:bg-emerald-50 cursor-pointer transition-all flex justify-between items-center"
                      >
                        <div>
                          <h4 className="font-semibold text-gray-900">{fi.nom}</h4>
                          <p className="text-sm text-gray-500 flex items-center gap-1">
                            <MapPin className="h-3 w-3" />
                            {fi.adresse}
                          </p>
                          <span className="text-xs bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded">
                            {fi.ville}
                          </span>
                        </div>
                        <ChevronRight className="h-5 w-5 text-gray-400" />
                      </div>
                    ))
                  )}
                  {filteredFIs.length > 20 && (
                    <p className="text-center text-gray-500 text-sm py-2">
                      +{filteredFIs.length - 20} autres FI...
                    </p>
                  )}
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Quick Links - Carte Interactive seulement */}
        <div className="mb-8">
          {/* Carte Interactive */}
          <Card 
            className="cursor-pointer hover:shadow-lg transition-all border-blue-100 hover:border-blue-300"
            onClick={() => navigate('/trouver-ma-fi')}
          >
            <CardContent className="p-6 flex items-center gap-4">
              <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                <Map className="h-6 w-6 text-blue-600" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900">Carte Interactive</h3>
                <p className="text-gray-500 text-sm">Localiser les FI près de chez vous</p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Public Links */}
        <Card className="border-purple-100">
          <CardHeader className="bg-purple-50 border-b border-purple-100">
            <CardTitle className="text-purple-900 flex items-center gap-2">
              <LinkIcon className="h-5 w-5 text-purple-600" />
              Liens publics à partager
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Lien Recensement */}
            <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-4">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-indigo-200 rounded-full flex items-center justify-center">
                    <ClipboardList className="h-5 w-5 text-indigo-700" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-indigo-900">Recensement FI</h4>
                    <p className="text-indigo-600 text-xs">Enregistrer une nouvelle FI</p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-indigo-300 text-indigo-700 hover:bg-indigo-100"
                    onClick={() => {
                      const url = `${window.location.origin}/fi/recensement`;
                      navigator.clipboard.writeText(url);
                      toast.success('Lien copié !');
                    }}
                  >
                    Copier le lien
                  </Button>
                  <Link to="/fi/recensement">
                    <Button size="sm" className="bg-indigo-600 hover:bg-indigo-700 text-white">
                      Ouvrir
                    </Button>
                  </Link>
                </div>
              </div>
            </div>

            {/* Lien Remontées Stats */}
            <div className="bg-teal-50 border border-teal-200 rounded-lg p-4">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-teal-200 rounded-full flex items-center justify-center">
                    <Users className="h-5 w-5 text-teal-700" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-teal-900">Remontées Stats</h4>
                    <p className="text-teal-600 text-xs">Marquer les présences</p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-teal-300 text-teal-700 hover:bg-teal-100"
                    onClick={() => {
                      const url = `${window.location.origin}/fi/remontees`;
                      navigator.clipboard.writeText(url);
                      toast.success('Lien copié !');
                    }}
                  >
                    Copier le lien
                  </Button>
                  <Link to="/fi/remontees">
                    <Button size="sm" className="bg-teal-600 hover:bg-teal-700 text-white">
                      Ouvrir
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default FamillesImpactSelectVillePage;
