import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Home, MapPin, Plus, Trash2, Users, Check, Clock, Camera, X } from 'lucide-react';
import { toast } from 'sonner';
import { compresserImage } from '../lib/images';

const FIRecensementPage = () => {
  const navigate = useNavigate();
  const [cities, setCities] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const fileInputRef = useRef(null);
  
  const [formData, setFormData] = useState({
    ville: '',
    nom: '',
    adresse: '',
    horaires: 'Jeudi 19h-21h',
    tranche_age: '',
    pilotes: [{ nom: '', prenom: '', telephone: '' }],
    nombre_membres: '',
    membres: [{ nom: '', prenom: '', telephone: '' }],
    photos: []
  });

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

  const addPilote = () => {
    setFormData({
      ...formData,
      pilotes: [...formData.pilotes, { nom: '', prenom: '', telephone: '' }]
    });
  };

  const removePilote = (index) => {
    if (formData.pilotes.length > 1) {
      setFormData({
        ...formData,
        pilotes: formData.pilotes.filter((_, i) => i !== index)
      });
    }
  };

  const updatePilote = (index, field, value) => {
    const updated = [...formData.pilotes];
    updated[index][field] = value;
    setFormData({ ...formData, pilotes: updated });
  };

  const addMembre = () => {
    setFormData({
      ...formData,
      membres: [...formData.membres, { nom: '', prenom: '', telephone: '' }]
    });
  };

  const removeMembre = (index) => {
    if (formData.membres.length > 1) {
      setFormData({
        ...formData,
        membres: formData.membres.filter((_, i) => i !== index)
      });
    }
  };

  const updateMembre = (index, field, value) => {
    const updated = [...formData.membres];
    updated[index][field] = value;
    setFormData({ ...formData, membres: updated });
  };

  const handlePhotoUpload = async (e) => {
    const files = Array.from(e.target.files);
    if (files.length === 0) return;
    
    setUploadingPhotos(true);
    const newPhotos = [];
    
    for (const file of files) {
      // Photo réduite avant envoi (le serveur la dépose ensuite dans le stockage)
      try {
        newPhotos.push(await compresserImage(file));
      } catch {
        toast.error(`${file.name} : image illisible`);
      }
    }
    
    setFormData({
      ...formData,
      photos: [...formData.photos, ...newPhotos]
    });
    setUploadingPhotos(false);
    toast.success(`${files.length} photo(s) ajoutée(s)`);
  };

  const removePhoto = (index) => {
    setFormData({
      ...formData,
      photos: formData.photos.filter((_, i) => i !== index)
    });
  };

  const handleSubmit = async () => {
    if (!formData.ville || !formData.nom || !formData.adresse) {
      toast.error('Veuillez remplir les champs obligatoires');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/fi-module/recensement`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          pilotes: formData.pilotes.filter(p => p.nom || p.prenom),
          membres: formData.membres.filter(m => m.nom || m.prenom),
          nombre_membres: parseInt(formData.nombre_membres) || formData.membres.filter(m => m.nom).length
        })
      });

      if (response.ok) {
        setSubmitted(true);
        toast.success('Famille d\'Impact enregistrée avec succès !');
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
            <h2 className="text-2xl font-bold text-gray-900 mb-2">Merci !</h2>
            <p className="text-gray-600 mb-6">
              Votre Famille d'Impact a été enregistrée avec succès.
            </p>
            <Button 
              onClick={() => navigate('/familles-impact')}
              className="bg-indigo-600 hover:bg-indigo-700 text-white"
            >
              Retour aux Familles d'Impact
            </Button>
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
          <div className="inline-flex items-center justify-center w-16 h-16 bg-indigo-100 rounded-full mb-4">
            <Users className="h-8 w-8 text-indigo-600" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Recensement FI</h1>
          <p className="text-gray-600">Enregistrez votre Famille d'Impact</p>
        </div>

        <Card>
          <CardContent className="p-6 space-y-6">
            {/* Ville */}
            <div>
              <Label>Ville *</Label>
              <Select value={formData.ville} onValueChange={(v) => setFormData({...formData, ville: v})}>
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="Sélectionnez une ville" />
                </SelectTrigger>
                <SelectContent>
                  {cities.map(city => (
                    <SelectItem key={city.id || city.name} value={city.name}>
                      {formatCityWithCountry(city)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Nom de la FI */}
            <div>
              <Label>Nom de la Famille d'Impact *</Label>
              <Input 
                className="mt-1"
                value={formData.nom}
                onChange={(e) => setFormData({...formData, nom: e.target.value})}
                placeholder="Ex: FI République"
              />
            </div>

            {/* Adresse */}
            <div>
              <Label>Adresse exacte *</Label>
              <Input 
                className="mt-1"
                value={formData.adresse}
                onChange={(e) => setFormData({...formData, adresse: e.target.value})}
                placeholder="Ex: 49 rue Charles de Gaulle, 21000 Dijon"
              />
              <p className="text-gray-500 text-xs mt-1">Format: Numéro + Rue, Code postal + Ville</p>
            </div>

            {/* Horaires */}
            <div>
              <Label className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-gray-500" />
                Horaires
              </Label>
              <Input 
                className="mt-1"
                value={formData.horaires}
                onChange={(e) => setFormData({...formData, horaires: e.target.value})}
                placeholder="Ex: Jeudi 19h-21h"
              />
            </div>

            {/* Tranche d'âge */}
            <div>
              <Label>Tranche d'âge moyenne</Label>
              <Input 
                className="mt-1"
                value={formData.tranche_age}
                onChange={(e) => setFormData({...formData, tranche_age: e.target.value})}
                placeholder="Ex: 25-40 ans"
              />
            </div>

            {/* Photos */}
            <div className="border-t pt-6">
              <Label className="flex items-center gap-2 mb-3">
                <Camera className="h-4 w-4 text-gray-500" />
                Photos de votre FI
              </Label>
              
              <input
                type="file"
                ref={fileInputRef}
                accept="image/*"
                multiple
                onChange={handlePhotoUpload}
                className="hidden"
              />
              
              <Button
                type="button"
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingPhotos}
                className="w-full border-dashed border-2 py-8"
              >
                {uploadingPhotos ? (
                  'Chargement...'
                ) : (
                  <>
                    <Camera className="h-5 w-5 mr-2" />
                    Ajouter des photos
                  </>
                )}
              </Button>
              
              {formData.photos.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-4">
                  {formData.photos.map((photo, index) => (
                    <div key={index} className="relative">
                      <img 
                        src={photo} 
                        alt={`Photo ${index + 1}`}
                        className="w-20 h-20 object-cover rounded-lg"
                      />
                      <button
                        type="button"
                        onClick={() => removePhoto(index)}
                        className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 text-white rounded-full flex items-center justify-center hover:bg-red-600"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <p className="text-gray-500 text-xs mt-2">Vous pouvez ajouter plusieurs photos</p>
            </div>

            {/* Pilotes */}
            <div className="border-t pt-6">
              <div className="flex justify-between items-center mb-3">
                <Label className="text-lg">Pilotes</Label>
                <Button 
                  type="button" 
                  variant="outline" 
                  size="sm"
                  onClick={addPilote}
                >
                  <Plus className="h-4 w-4 mr-1" />
                  Ajouter
                </Button>
              </div>
              
              {formData.pilotes.map((pilote, index) => (
                <div key={index} className="bg-gray-50 p-4 rounded-lg mb-3">
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-gray-500 text-sm">Pilote {index + 1}</span>
                    {formData.pilotes.length > 1 && (
                      <Button 
                        type="button" 
                        variant="ghost" 
                        size="sm"
                        onClick={() => removePilote(index)}
                        className="text-red-500 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2 mb-2">
                    <Input 
                      value={pilote.prenom}
                      onChange={(e) => updatePilote(index, 'prenom', e.target.value)}
                      placeholder="Prénom"
                    />
                    <Input 
                      value={pilote.nom}
                      onChange={(e) => updatePilote(index, 'nom', e.target.value)}
                      placeholder="Nom"
                    />
                  </div>
                  <Input 
                    value={pilote.telephone}
                    onChange={(e) => updatePilote(index, 'telephone', e.target.value)}
                    placeholder="Numéro de téléphone"
                  />
                </div>
              ))}
            </div>

            {/* Nombre de membres */}
            <div>
              <Label>Nombre total de membres</Label>
              <Input 
                type="number"
                className="mt-1"
                value={formData.nombre_membres}
                onChange={(e) => setFormData({...formData, nombre_membres: e.target.value})}
                placeholder="Ex: 15"
              />
            </div>

            {/* Membres */}
            <div className="border-t pt-6">
              <div className="flex justify-between items-center mb-3">
                <Label className="text-lg">Liste des membres</Label>
                <Button 
                  type="button" 
                  variant="outline" 
                  size="sm"
                  onClick={addMembre}
                >
                  <Plus className="h-4 w-4 mr-1" />
                  Ajouter
                </Button>
              </div>
              
              {formData.membres.map((membre, index) => (
                <div key={index} className="bg-gray-50 p-4 rounded-lg mb-3">
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-gray-500 text-sm">Membre {index + 1}</span>
                    {formData.membres.length > 1 && (
                      <Button 
                        type="button" 
                        variant="ghost" 
                        size="sm"
                        onClick={() => removeMembre(index)}
                        className="text-red-500 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2 mb-2">
                    <Input 
                      value={membre.prenom}
                      onChange={(e) => updateMembre(index, 'prenom', e.target.value)}
                      placeholder="Prénom"
                    />
                    <Input 
                      value={membre.nom}
                      onChange={(e) => updateMembre(index, 'nom', e.target.value)}
                      placeholder="Nom"
                    />
                  </div>
                  <Input 
                    value={membre.telephone}
                    onChange={(e) => updateMembre(index, 'telephone', e.target.value)}
                    placeholder="Numéro de téléphone"
                  />
                </div>
              ))}
            </div>

            {/* Submit */}
            <Button 
              onClick={handleSubmit}
              disabled={loading}
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white py-6"
            >
              {loading ? 'Enregistrement...' : 'Enregistrer la Famille d\'Impact'}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default FIRecensementPage;
