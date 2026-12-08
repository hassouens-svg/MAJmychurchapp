import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/dialog';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { 
  Home, Users, MapPin, Plus, Clock, ArrowLeft, Pencil, Phone, 
  User, Calendar, ChevronDown, ChevronUp, Image as ImageIcon, Trash2, Camera, X,
  ChevronLeft, ChevronRight, ExternalLink
} from 'lucide-react';
import { toast } from 'sonner';
import { compresserImage } from '../lib/images';

const FamilleImpactDetailNewPage = () => {
  const navigate = useNavigate();
  const { ville, fiId } = useParams();
  const [fi, setFi] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showAddMembreModal, setShowAddMembreModal] = useState(false);
  const [showAddPiloteModal, setShowAddPiloteModal] = useState(false);
  const [showPresenceHistory, setShowPresenceHistory] = useState(null);
  const [membrePresences, setMembrePresences] = useState([]);
  const [editData, setEditData] = useState({});
  const [newMembres, setNewMembres] = useState([{ nom: '', prenom: '', telephone: '' }]);
  const [newPilotes, setNewPilotes] = useState([{ nom: '', prenom: '', telephone: '' }]);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [savingMembres, setSavingMembres] = useState(false);
  const [savingPilotes, setSavingPilotes] = useState(false);
  const [showPhotoCarousel, setShowPhotoCarousel] = useState(false);
  const [currentPhotoIndex, setCurrentPhotoIndex] = useState(0);
  const [deleting, setDeleting] = useState(false);
  const photoInputRef = useRef(null);

  useEffect(() => {
    loadFI();
  }, [fiId]);

  const loadFI = async () => {
    try {
      const response = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/api/fi-module/familles/${fiId}`
      );
      if (response.ok) {
        const data = await response.json();
        setFi(data);
        setEditData({
          nom: data.nom,
          adresse: data.adresse,
          horaires: data.horaires || `${data.heure_debut || '19h'} - ${data.heure_fin || '21h'}`,
          tranche_age: data.tranche_age || ''
        });
      }
    } catch (error) {
      console.error('Erreur chargement FI:', error);
      toast.error('Erreur lors du chargement');
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = async () => {
    try {
      const response = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/api/fi-module/familles/${fiId}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(editData)
        }
      );
      if (response.ok) {
        toast.success('FI mise à jour');
        setShowEditModal(false);
        loadFI();
      }
    } catch (error) {
      toast.error('Erreur lors de la mise à jour');
    }
  };

  // Fonctions pour gérer les listes de nouveaux membres
  const addMembreLine = () => {
    setNewMembres([...newMembres, { nom: '', prenom: '', telephone: '' }]);
  };

  const removeMembreLine = (index) => {
    if (newMembres.length > 1) {
      setNewMembres(newMembres.filter((_, i) => i !== index));
    }
  };

  const updateMembreLine = (index, field, value) => {
    const updated = [...newMembres];
    updated[index][field] = value;
    setNewMembres(updated);
  };

  // Fonctions pour gérer les listes de nouveaux pilotes
  const addPiloteLine = () => {
    setNewPilotes([...newPilotes, { nom: '', prenom: '', telephone: '' }]);
  };

  const removePiloteLine = (index) => {
    if (newPilotes.length > 1) {
      setNewPilotes(newPilotes.filter((_, i) => i !== index));
    }
  };

  const updatePiloteLine = (index, field, value) => {
    const updated = [...newPilotes];
    updated[index][field] = value;
    setNewPilotes(updated);
  };

  const handleAddMembres = async () => {
    // Filtrer les membres valides (avec au moins nom ou prénom)
    const validMembres = newMembres.filter(m => m.nom || m.prenom);
    
    if (validMembres.length === 0) {
      toast.error('Veuillez remplir au moins un membre');
      return;
    }

    setSavingMembres(true);
    let successCount = 0;
    
    for (const membre of validMembres) {
      try {
        const response = await fetch(
          `${import.meta.env.VITE_BACKEND_URL}/api/fi-module/membres`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ fi_id: fiId, ...membre })
          }
        );
        if (response.ok) {
          successCount++;
        }
      } catch (error) {
        console.error('Erreur ajout membre:', error);
      }
    }
    
    setSavingMembres(false);
    
    if (successCount > 0) {
      toast.success(`${successCount} membre(s) ajouté(s)`);
      setShowAddMembreModal(false);
      setNewMembres([{ nom: '', prenom: '', telephone: '' }]);
      loadFI();
    } else {
      toast.error('Erreur lors de l\'ajout');
    }
  };

  const handleAddPilotes = async () => {
    // Filtrer les pilotes valides
    const validPilotes = newPilotes.filter(p => p.nom || p.prenom);
    
    if (validPilotes.length === 0) {
      toast.error('Veuillez remplir au moins un pilote');
      return;
    }

    setSavingPilotes(true);
    let successCount = 0;
    
    for (const pilote of validPilotes) {
      try {
        const response = await fetch(
          `${import.meta.env.VITE_BACKEND_URL}/api/fi-module/familles/${fiId}/pilotes`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(pilote)
          }
        );
        if (response.ok) {
          successCount++;
        }
      } catch (error) {
        console.error('Erreur ajout pilote:', error);
      }
    }
    
    setSavingPilotes(false);
    
    if (successCount > 0) {
      toast.success(`${successCount} pilote(s) ajouté(s)`);
      setShowAddPiloteModal(false);
      setNewPilotes([{ nom: '', prenom: '', telephone: '' }]);
      loadFI();
    } else {
      toast.error('Erreur lors de l\'ajout');
    }
  };

  const handleAddMembre = async () => {
    // Legacy - redirige vers la nouvelle fonction
    handleAddMembres();
  };

  const handleAddPilote = async () => {
    // Legacy - redirige vers la nouvelle fonction
    handleAddPilotes();
  };

  const handleDeleteMembre = async (membreId) => {
    if (!window.confirm('Supprimer ce membre ?')) return;
    try {
      const response = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/api/fi-module/membres/${membreId}`,
        { method: 'DELETE' }
      );
      if (response.ok) {
        toast.success('Membre supprimé');
        loadFI();
      }
    } catch (error) {
      toast.error('Erreur lors de la suppression');
    }
  };

  const handleDeleteFI = async () => {
    if (!window.confirm('Êtes-vous sûr de vouloir supprimer cette Famille d\'Impact ? Cette action est irréversible.')) {
      return;
    }
    
    setDeleting(true);
    try {
      const response = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/api/fi-module/familles/${fiId}`,
        { method: 'DELETE' }
      );
      if (response.ok) {
        toast.success('Famille d\'Impact supprimée');
        navigate(`/familles-impact/${ville}`);
      } else {
        toast.error('Erreur lors de la suppression');
      }
    } catch (error) {
      toast.error('Erreur lors de la suppression');
    } finally {
      setDeleting(false);
    }
  };

  // Ouvrir l'adresse dans Google Maps / Plans
  const openInMaps = (adresse) => {
    const encodedAddress = encodeURIComponent(adresse);
    // Utilise un lien universel qui fonctionne sur iOS (Plans) et Android (Google Maps)
    const mapsUrl = `https://maps.google.com/maps?q=${encodedAddress}`;
    window.open(mapsUrl, '_blank');
  };

  // Carrousel photos
  const openCarousel = (index) => {
    setCurrentPhotoIndex(index);
    setShowPhotoCarousel(true);
  };

  const nextPhoto = () => {
    if (fi?.photos && currentPhotoIndex < fi.photos.length - 1) {
      setCurrentPhotoIndex(currentPhotoIndex + 1);
    }
  };

  const prevPhoto = () => {
    if (currentPhotoIndex > 0) {
      setCurrentPhotoIndex(currentPhotoIndex - 1);
    }
  };

  const loadMembrePresences = async (membreId) => {
    try {
      const response = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/api/fi-module/membres/${membreId}/presences`
      );
      if (response.ok) {
        const data = await response.json();
        setMembrePresences(data.presences || []);
        setShowPresenceHistory(membreId);
      }
    } catch (error) {
      console.error('Erreur:', error);
    }
  };

  const handlePhotoUpload = async (e) => {
    const files = Array.from(e.target.files);
    if (files.length === 0) return;
    
    setUploadingPhoto(true);
    const newPhotos = [];
    
    for (const file of files) {
      // Photo réduite avant envoi (le serveur la dépose ensuite dans le stockage)
      try {
        newPhotos.push(await compresserImage(file));
      } catch {
        toast.error(`${file.name} : image illisible`);
      }
    }
    
    // Mettre à jour les photos de la FI
    try {
      const currentPhotos = fi.photos || [];
      const response = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/api/fi-module/familles/${fiId}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ photos: [...currentPhotos, ...newPhotos] })
        }
      );
      if (response.ok) {
        toast.success(`${files.length} photo(s) ajoutée(s)`);
        loadFI();
      } else {
        toast.error('Erreur lors de l\'ajout des photos');
      }
    } catch (error) {
      toast.error('Erreur lors de l\'ajout des photos');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleRemovePhoto = async (index) => {
    const updatedPhotos = fi.photos.filter((_, i) => i !== index);
    try {
      const response = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/api/fi-module/familles/${fiId}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ photos: updatedPhotos })
        }
      );
      if (response.ok) {
        toast.success('Photo supprimée');
        loadFI();
      }
    } catch (error) {
      toast.error('Erreur lors de la suppression');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  if (!fi) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <p className="text-gray-500">FI non trouvée</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm">
        <div className="max-w-4xl mx-auto px-4 py-4 flex justify-between items-center">
          <Button 
            variant="ghost" 
            onClick={() => navigate(`/familles-impact/${encodeURIComponent(ville)}`)} 
            className="text-gray-600 hover:text-gray-900"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Retour
          </Button>
          <div className="flex flex-wrap gap-2">
            <Button 
              variant="ghost" 
              onClick={handleDeleteFI}
              disabled={deleting}
              className="text-red-600 hover:text-red-700 hover:bg-red-50"
            >
              {deleting ? (
                <div className="w-4 h-4 border-2 border-red-500 border-t-transparent rounded-full animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4" />
              )}
            </Button>
            <Button 
              variant="ghost" 
              onClick={() => navigate('/')} 
              className="text-gray-600 hover:text-gray-900"
            >
              <Home className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-8">
        {/* Header Card */}
        <Card className="mb-6 border-indigo-100">
          <CardContent className="p-6">
            <div className="flex justify-between items-start flex-wrap gap-3">
              <div>
                <h1 className="text-2xl font-bold text-gray-900 mb-2">{fi.nom}</h1>
                <div className="space-y-1 text-gray-600 text-sm">
                  <button 
                    onClick={() => fi.adresse && openInMaps(fi.adresse)}
                    className="flex items-center gap-2 hover:text-indigo-600 transition-colors text-left"
                  >
                    <MapPin className="h-4 w-4 text-indigo-600" />
                    <span className={fi.adresse ? 'underline' : ''}>{fi.adresse || 'Adresse non renseignée'}</span>
                    {fi.adresse && <ExternalLink className="h-3 w-3 text-indigo-400" />}
                  </button>
                  <p className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-indigo-600" />
                    {fi.horaires || `${fi.heure_debut || '19h'} - ${fi.heure_fin || '21h'}`}
                  </p>
                  {fi.tranche_age && (
                    <p className="flex items-center gap-2">
                      <Users className="h-4 w-4 text-indigo-600" />
                      Tranche d'âge: {fi.tranche_age}
                    </p>
                  )}
                </div>
              </div>
              <Dialog open={showEditModal} onOpenChange={setShowEditModal}>
                <DialogTrigger asChild>
                  <Button variant="outline" size="sm" className="border-indigo-200 text-indigo-700 hover:bg-indigo-50">
                    <Pencil className="h-4 w-4 mr-1" />
                    Modifier
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Modifier la FI</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div>
                      <Label>Nom</Label>
                      <Input 
                        value={editData.nom || ''}
                        onChange={(e) => setEditData({...editData, nom: e.target.value})}
                      />
                    </div>
                    <div>
                      <Label>Adresse</Label>
                      <Input 
                        value={editData.adresse || ''}
                        onChange={(e) => setEditData({...editData, adresse: e.target.value})}
                      />
                    </div>
                    <div>
                      <Label>Horaires</Label>
                      <Input 
                        value={editData.horaires || ''}
                        onChange={(e) => setEditData({...editData, horaires: e.target.value})}
                      />
                    </div>
                    <div>
                      <Label>Tranche d'âge</Label>
                      <Input 
                        value={editData.tranche_age || ''}
                        onChange={(e) => setEditData({...editData, tranche_age: e.target.value})}
                        placeholder="Ex: 25-40 ans"
                      />
                    </div>
                    <Button onClick={handleEdit} className="w-full bg-indigo-600 hover:bg-indigo-700">Enregistrer</Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          </CardContent>
        </Card>

        {/* Photos */}
        <Card className="mb-6">
          <CardHeader className="pb-2">
            <div className="flex justify-between items-center flex-wrap gap-3">
              <CardTitle className="text-gray-900 text-lg flex items-center gap-2">
                <ImageIcon className="h-5 w-5 text-indigo-600" />
                Photos ({fi.photos?.length || 0})
              </CardTitle>
              <div>
                <input
                  type="file"
                  ref={photoInputRef}
                  accept="image/*"
                  multiple
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
                <Button
                  size="sm"
                  className="bg-indigo-500 hover:bg-indigo-600 text-white"
                  onClick={() => photoInputRef.current?.click()}
                  disabled={uploadingPhoto}
                >
                  {uploadingPhoto ? (
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-1" />
                  ) : (
                    <Camera className="h-4 w-4 mr-1" />
                  )}
                  Ajouter
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {fi.photos && fi.photos.length > 0 ? (
              <div className="flex flex-wrap gap-3">
                {fi.photos.map((photo, idx) => (
                  <div key={idx} className="relative group cursor-pointer" onClick={() => openCarousel(idx)}>
                    <img 
                      src={photo} 
                      alt={`Photo ${idx + 1}`}
                      className="h-24 w-32 object-cover rounded-lg hover:opacity-90 transition-opacity"
                    />
                    <button
                      onClick={(e) => { e.stopPropagation(); handleRemovePhoto(idx); }}
                      className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-gray-400 text-sm text-center py-4">Aucune photo. Cliquez sur "Ajouter" pour en ajouter.</p>
            )}
          </CardContent>
        </Card>

        {/* Pilotes */}
        <Card className="mb-6 border-amber-100">
          <CardHeader className="pb-2 bg-amber-50">
            <div className="flex justify-between items-center flex-wrap gap-3">
              <CardTitle className="text-gray-900 text-lg flex items-center gap-2">
                <User className="h-5 w-5 text-amber-600" />
                Pilotes ({fi.pilotes?.length || 0})
              </CardTitle>
              <Dialog open={showAddPiloteModal} onOpenChange={(open) => {
                setShowAddPiloteModal(open);
                if (!open) setNewPilotes([{ nom: '', prenom: '', telephone: '' }]);
              }}>
                <DialogTrigger asChild>
                  <Button size="sm" className="bg-amber-500 hover:bg-amber-600 text-white">
                    <Plus className="h-4 w-4 mr-1" />
                    Ajouter
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle>Ajouter des pilotes</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4">
                    {newPilotes.map((pilote, index) => (
                      <div key={index} className="bg-amber-50 p-3 rounded-lg">
                        <div className="flex justify-between items-center mb-2">
                          <span className="text-gray-500 text-sm">Pilote {index + 1}</span>
                          {newPilotes.length > 1 && (
                            <Button 
                              type="button" 
                              variant="ghost" 
                              size="sm"
                              onClick={() => removePiloteLine(index)}
                              className="text-red-500 hover:text-red-600 h-6 w-6 p-0"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                        <div className="grid grid-cols-2 gap-2 mb-2">
                          <Input 
                            value={pilote.prenom}
                            onChange={(e) => updatePiloteLine(index, 'prenom', e.target.value)}
                            placeholder="Prénom"
                          />
                          <Input 
                            value={pilote.nom}
                            onChange={(e) => updatePiloteLine(index, 'nom', e.target.value)}
                            placeholder="Nom"
                          />
                        </div>
                        <Input 
                          value={pilote.telephone}
                          onChange={(e) => updatePiloteLine(index, 'telephone', e.target.value)}
                          placeholder="Téléphone"
                        />
                      </div>
                    ))}
                    
                    <Button 
                      type="button"
                      variant="outline"
                      onClick={addPiloteLine}
                      className="w-full border-dashed"
                    >
                      <Plus className="h-4 w-4 mr-2" />
                      Ajouter une ligne
                    </Button>
                    
                    <Button 
                      onClick={handleAddPilotes} 
                      disabled={savingPilotes}
                      className="w-full bg-amber-500 hover:bg-amber-600"
                    >
                      {savingPilotes ? (
                        <>
                          <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />
                          Enregistrement...
                        </>
                      ) : (
                        `Enregistrer ${newPilotes.filter(p => p.nom || p.prenom).length || ''} pilote(s)`
                      )}
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          </CardHeader>
          <CardContent className="pt-4">
            {fi.pilotes?.length === 0 ? (
              <p className="text-gray-500 text-sm">Aucun pilote enregistré</p>
            ) : (
              <div className="space-y-2">
                {fi.pilotes?.map((pilote) => (
                  <div key={pilote.id} className="flex items-center justify-between bg-gray-50 p-3 rounded-lg">
                    <div>
                      <p className="text-gray-900 font-medium">{pilote.prenom} {pilote.nom}</p>
                      {pilote.telephone && (
                        <p className="text-gray-500 text-sm flex items-center gap-1">
                          <Phone className="h-3 w-3" />
                          {pilote.telephone}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Membres */}
        <Card className="border-emerald-100">
          <CardHeader className="pb-2 bg-emerald-50">
            <div className="flex justify-between items-center flex-wrap gap-3">
              <CardTitle className="text-gray-900 text-lg flex items-center gap-2">
                <Users className="h-5 w-5 text-emerald-600" />
                Membres ({fi.membres?.length || 0})
              </CardTitle>
              <Dialog open={showAddMembreModal} onOpenChange={(open) => {
                setShowAddMembreModal(open);
                if (!open) setNewMembres([{ nom: '', prenom: '', telephone: '' }]);
              }}>
                <DialogTrigger asChild>
                  <Button size="sm" className="bg-emerald-500 hover:bg-emerald-600 text-white">
                    <Plus className="h-4 w-4 mr-1" />
                    Ajouter
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle>Ajouter des membres</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4">
                    {newMembres.map((membre, index) => (
                      <div key={index} className="bg-gray-50 p-3 rounded-lg">
                        <div className="flex justify-between items-center mb-2">
                          <span className="text-gray-500 text-sm">Membre {index + 1}</span>
                          {newMembres.length > 1 && (
                            <Button 
                              type="button" 
                              variant="ghost" 
                              size="sm"
                              onClick={() => removeMembreLine(index)}
                              className="text-red-500 hover:text-red-600 h-6 w-6 p-0"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                        <div className="grid grid-cols-2 gap-2 mb-2">
                          <Input 
                            value={membre.prenom}
                            onChange={(e) => updateMembreLine(index, 'prenom', e.target.value)}
                            placeholder="Prénom"
                          />
                          <Input 
                            value={membre.nom}
                            onChange={(e) => updateMembreLine(index, 'nom', e.target.value)}
                            placeholder="Nom"
                          />
                        </div>
                        <Input 
                          value={membre.telephone}
                          onChange={(e) => updateMembreLine(index, 'telephone', e.target.value)}
                          placeholder="Téléphone"
                        />
                      </div>
                    ))}
                    
                    <Button 
                      type="button"
                      variant="outline"
                      onClick={addMembreLine}
                      className="w-full border-dashed"
                    >
                      <Plus className="h-4 w-4 mr-2" />
                      Ajouter une ligne
                    </Button>
                    
                    <Button 
                      onClick={handleAddMembres} 
                      disabled={savingMembres}
                      className="w-full bg-emerald-500 hover:bg-emerald-600"
                    >
                      {savingMembres ? (
                        <>
                          <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />
                          Enregistrement...
                        </>
                      ) : (
                        `Enregistrer ${newMembres.filter(m => m.nom || m.prenom).length || ''} membre(s)`
                      )}
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          </CardHeader>
          <CardContent className="pt-4">
            {fi.membres?.length === 0 ? (
              <p className="text-gray-500 text-sm">Aucun membre enregistré</p>
            ) : (
              <div className="space-y-2">
                {fi.membres?.map((membre) => (
                  <div key={membre.id} className="bg-gray-50 rounded-lg">
                    <div 
                      className="flex items-center justify-between p-3 cursor-pointer hover:bg-gray-100"
                      onClick={() => loadMembrePresences(membre.id)}
                    >
                      <div className="flex-1">
                        <p className="text-gray-900 font-medium">{membre.prenom} {membre.nom}</p>
                        {membre.telephone && (
                          <p className="text-gray-500 text-sm flex items-center gap-1">
                            <Phone className="h-3 w-3" />
                            {membre.telephone}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <Button 
                          variant="ghost" 
                          size="sm"
                          className="text-red-500 hover:text-red-600 hover:bg-red-50"
                          onClick={(e) => { e.stopPropagation(); handleDeleteMembre(membre.id); }}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                        {showPresenceHistory === membre.id ? (
                          <ChevronUp className="h-5 w-5 text-gray-400" />
                        ) : (
                          <ChevronDown className="h-5 w-5 text-gray-400" />
                        )}
                      </div>
                    </div>
                    
                    {/* Historique présences */}
                    {showPresenceHistory === membre.id && (
                      <div className="border-t p-3 bg-white">
                        <p className="text-gray-600 text-sm mb-2 flex items-center gap-1">
                          <Calendar className="h-4 w-4" />
                          Historique des présences
                        </p>
                        {membrePresences.length === 0 ? (
                          <p className="text-gray-400 text-xs">Aucune présence enregistrée</p>
                        ) : (
                          <div className="flex flex-wrap gap-2">
                            {membrePresences.map((p, idx) => (
                              <span key={idx} className="bg-emerald-100 text-emerald-700 px-2 py-1 rounded text-xs">
                                {p.date}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Modal Carrousel Photos */}
      {showPhotoCarousel && fi?.photos?.length > 0 && (
        <div className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center">
          {/* Bouton fermer */}
          <button
            onClick={() => setShowPhotoCarousel(false)}
            className="absolute top-4 right-4 w-12 h-12 bg-white/10 hover:bg-white/20 rounded-full flex items-center justify-center text-white transition-colors"
          >
            <X className="h-8 w-8" />
          </button>

          {/* Compteur */}
          <div className="absolute top-4 left-4 text-white text-lg font-medium">
            {currentPhotoIndex + 1} / {fi.photos.length}
          </div>

          {/* Navigation gauche */}
          {currentPhotoIndex > 0 && (
            <button
              onClick={prevPhoto}
              className="absolute left-4 top-1/2 -translate-y-1/2 w-12 h-12 bg-white/10 hover:bg-white/20 rounded-full flex items-center justify-center text-white transition-colors"
            >
              <ChevronLeft className="h-8 w-8" />
            </button>
          )}

          {/* Image */}
          <img
            src={fi.photos[currentPhotoIndex]}
            alt={`Photo ${currentPhotoIndex + 1}`}
            className="max-h-[85vh] max-w-[90vw] object-contain rounded-lg"
          />

          {/* Navigation droite */}
          {currentPhotoIndex < fi.photos.length - 1 && (
            <button
              onClick={nextPhoto}
              className="absolute right-4 top-1/2 -translate-y-1/2 w-12 h-12 bg-white/10 hover:bg-white/20 rounded-full flex items-center justify-center text-white transition-colors"
            >
              <ChevronRight className="h-8 w-8" />
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default FamilleImpactDetailNewPage;
