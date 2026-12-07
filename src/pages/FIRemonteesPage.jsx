import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Checkbox } from '../components/ui/checkbox';
import { Home, MapPin, Users, Calendar, Plus, Trash2, Check, UserPlus } from 'lucide-react';
import { toast } from 'sonner';

const FIRemonteesPage = () => {
  const navigate = useNavigate();
  const [cities, setCities] = useState([]);
  const [familles, setFamilles] = useState([]);
  const [membres, setMembres] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  
  const [step, setStep] = useState(1); // 1: ville, 2: FI, 3: présences
  const [selectedCity, setSelectedCity] = useState('');
  const [selectedFI, setSelectedFI] = useState('');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [presents, setPresents] = useState([]);
  const [hasNouveaux, setHasNouveaux] = useState(false);
  const [nouveaux, setNouveaux] = useState([{ nom: '', prenom: '', telephone: '' }]);

  useEffect(() => {
    loadCities();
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
    }
  };

  const loadFamilles = async (ville) => {
    try {
      const response = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/api/fi-module/villes/${encodeURIComponent(ville)}/familles`
      );
      if (response.ok) {
        const data = await response.json();
        setFamilles(data.familles || []);
      }
    } catch (error) {
      console.error('Erreur chargement FI:', error);
    }
  };

  const loadMembres = async (fiId) => {
    try {
      const response = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/api/fi-module/familles/${fiId}`
      );
      if (response.ok) {
        const data = await response.json();
        setMembres(data.membres || []);
      }
    } catch (error) {
      console.error('Erreur chargement membres:', error);
    }
  };

  const handleCitySelect = (ville) => {
    setSelectedCity(ville);
    loadFamilles(ville);
    setStep(2);
  };

  const handleFISelect = (fiId) => {
    setSelectedFI(fiId);
    loadMembres(fiId);
    setStep(3);
  };

  const togglePresent = (membreId) => {
    if (presents.includes(membreId)) {
      setPresents(presents.filter(id => id !== membreId));
    } else {
      setPresents([...presents, membreId]);
    }
  };

  const addNouveau = () => {
    setNouveaux([...nouveaux, { nom: '', prenom: '', telephone: '' }]);
  };

  const removeNouveau = (index) => {
    if (nouveaux.length > 1) {
      setNouveaux(nouveaux.filter((_, i) => i !== index));
    }
  };

  const updateNouveau = (index, field, value) => {
    const updated = [...nouveaux];
    updated[index][field] = value;
    setNouveaux(updated);
  };

  const handleSubmit = async () => {
    if (presents.length === 0 && !hasNouveaux) {
      toast.error('Veuillez cocher au moins un membre présent');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/fi-module/presences`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fi_id: selectedFI,
          date: selectedDate,
          presents: presents,
          nouveaux: hasNouveaux ? nouveaux.filter(n => n.nom || n.prenom) : []
        })
      });

      if (response.ok) {
        setSubmitted(true);
        toast.success('Présences enregistrées !');
      } else {
        toast.error('Erreur lors de l\'enregistrement');
      }
    } catch (error) {
      console.error('Erreur:', error);
      toast.error('Erreur lors de l\'enregistrement');
    } finally {
      setLoading(false);
    }
  };

  const formatCityWithCountry = (city) => {
    const country = city.country || 'France';
    return `${city.name} (${country})`;
  };

  if (submitted) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardContent className="p-8 text-center">
            <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Check className="h-8 w-8 text-emerald-600" />
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">Présences enregistrées !</h2>
            <p className="text-gray-600 mb-6">
              {presents.length} membre(s) présent(s)
              {hasNouveaux && nouveaux.filter(n => n.nom).length > 0 && 
                ` + ${nouveaux.filter(n => n.nom).length} nouveau(x)`}
            </p>
            <div className="space-y-3">
              <Button 
                onClick={() => {
                  setSubmitted(false);
                  setPresents([]);
                  setHasNouveaux(false);
                  setNouveaux([{ nom: '', prenom: '', telephone: '' }]);
                }}
                className="w-full bg-teal-600 hover:bg-teal-700 text-white"
              >
                Nouvelle saisie
              </Button>
              <Button 
                onClick={() => navigate('/familles-impact')}
                variant="outline"
                className="w-full"
              >
                Retour aux FI
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm">
        <div className="max-w-2xl mx-auto px-4 py-4">
          <Button 
            variant="ghost" 
            onClick={() => navigate('/')} 
            className="text-gray-600 hover:text-gray-900"
          >
            <Home className="h-4 w-4 mr-2" />
            Accueil
          </Button>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-8">
        {/* Title */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-teal-100 rounded-full mb-4">
            <Users className="h-8 w-8 text-teal-600" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Remontées Stats FI</h1>
          <p className="text-gray-600">Enregistrez les présences de la réunion</p>
        </div>

        {/* Step 1: Ville */}
        {step === 1 && (
          <Card>
            <CardHeader className="bg-teal-50 border-b">
              <CardTitle className="text-teal-900 flex items-center gap-2">
                <MapPin className="h-5 w-5 text-teal-600" />
                Étape 1: Choisir la ville
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-6">
              <Select value={selectedCity} onValueChange={handleCitySelect}>
                <SelectTrigger>
                  <SelectValue placeholder="Sélectionnez votre ville" />
                </SelectTrigger>
                <SelectContent>
                  {cities.map(city => (
                    <SelectItem key={city.id || city.name} value={city.name}>
                      {formatCityWithCountry(city)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </CardContent>
          </Card>
        )}

        {/* Step 2: FI */}
        {step === 2 && (
          <Card>
            <CardHeader className="bg-teal-50 border-b">
              <CardTitle className="text-teal-900 flex items-center gap-2">
                <Users className="h-5 w-5 text-teal-600" />
                Étape 2: Choisir la Famille d'Impact
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-6 space-y-3">
              <Button 
                variant="ghost" 
                onClick={() => setStep(1)}
                className="text-gray-500 hover:text-gray-700 mb-2"
              >
                ← Retour au choix de la ville
              </Button>
              
              {familles.length === 0 ? (
                <p className="text-gray-500">Aucune FI dans cette ville</p>
              ) : (
                familles.map(fi => (
                  <div 
                    key={fi.id}
                    onClick={() => handleFISelect(fi.id)}
                    className="bg-gray-50 p-4 rounded-lg cursor-pointer hover:bg-teal-50 hover:border-teal-200 border border-transparent transition-all"
                  >
                    <p className="font-medium text-gray-900">{fi.nom}</p>
                    <p className="text-gray-500 text-sm">{fi.adresse?.split(',')[0]}</p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        )}

        {/* Step 3: Présences */}
        {step === 3 && (
          <Card>
            <CardHeader className="bg-teal-50 border-b">
              <CardTitle className="text-teal-900 flex items-center gap-2">
                <Calendar className="h-5 w-5 text-teal-600" />
                Étape 3: Marquer les présences
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-6 space-y-6">
              <Button 
                variant="ghost" 
                onClick={() => setStep(2)}
                className="text-gray-500 hover:text-gray-700"
              >
                ← Retour au choix de la FI
              </Button>

              {/* Date */}
              <div>
                <Label>Date de la réunion</Label>
                <Input 
                  type="date"
                  className="mt-1"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                />
              </div>

              {/* Liste des membres */}
              <div>
                <Label className="mb-3 block">Cochez les membres présents</Label>
                
                {membres.length === 0 ? (
                  <p className="text-gray-500 text-sm">Aucun membre enregistré dans cette FI</p>
                ) : (
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {membres.map(membre => (
                      <div 
                        key={membre.id}
                        onClick={() => togglePresent(membre.id)}
                        className={`flex items-center gap-3 p-3 rounded-lg cursor-pointer transition-all ${
                          presents.includes(membre.id) 
                            ? 'bg-emerald-50 border border-emerald-300' 
                            : 'bg-gray-50 hover:bg-gray-100 border border-transparent'
                        }`}
                      >
                        <Checkbox 
                          checked={presents.includes(membre.id)}
                          className="data-[state=checked]:bg-emerald-500"
                        />
                        <span className="text-gray-900">{membre.prenom} {membre.nom}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Nouveaux */}
              <div className="border-t pt-6">
                <div className="flex items-center gap-3 mb-4">
                  <Checkbox 
                    id="hasNouveaux"
                    checked={hasNouveaux}
                    onCheckedChange={setHasNouveaux}
                    className="data-[state=checked]:bg-teal-500"
                  />
                  <Label htmlFor="hasNouveaux" className="cursor-pointer">
                    Y a-t-il des nouvelles personnes aujourd'hui ?
                  </Label>
                </div>

                {hasNouveaux && (
                  <div className="space-y-3">
                    <div className="flex justify-between items-center flex-wrap gap-3">
                      <span className="text-gray-600 text-sm flex items-center gap-1">
                        <UserPlus className="h-4 w-4" />
                        Ajouter les nouveaux
                      </span>
                      <Button 
                        type="button" 
                        variant="outline" 
                        size="sm"
                        onClick={addNouveau}
                      >
                        <Plus className="h-4 w-4 mr-1" />
                        Ajouter
                      </Button>
                    </div>

                    {nouveaux.map((nouveau, index) => (
                      <div key={index} className="bg-gray-50 p-3 rounded-lg">
                        <div className="flex justify-between items-center mb-2">
                          <span className="text-gray-500 text-xs">Nouveau {index + 1}</span>
                          {nouveaux.length > 1 && (
                            <Button 
                              type="button" 
                              variant="ghost" 
                              size="sm"
                              onClick={() => removeNouveau(index)}
                              className="text-red-500 hover:text-red-600 h-6 w-6 p-0"
                            >
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          )}
                        </div>
                        <div className="grid grid-cols-2 gap-2 mb-2">
                          <Input 
                            className="text-sm"
                            value={nouveau.prenom}
                            onChange={(e) => updateNouveau(index, 'prenom', e.target.value)}
                            placeholder="Prénom"
                          />
                          <Input 
                            className="text-sm"
                            value={nouveau.nom}
                            onChange={(e) => updateNouveau(index, 'nom', e.target.value)}
                            placeholder="Nom"
                          />
                        </div>
                        <Input 
                          className="text-sm"
                          value={nouveau.telephone}
                          onChange={(e) => updateNouveau(index, 'telephone', e.target.value)}
                          placeholder="Téléphone"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Submit */}
              <Button 
                onClick={handleSubmit}
                disabled={loading}
                className="w-full bg-teal-600 hover:bg-teal-700 text-white py-6"
              >
                {loading ? 'Enregistrement...' : `Enregistrer (${presents.length} présent(s))`}
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
};

export default FIRemonteesPage;
