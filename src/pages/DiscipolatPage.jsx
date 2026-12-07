import React, { useState, useEffect } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/select';
import { Checkbox } from '../components/ui/checkbox';
import { toast } from 'sonner';
import { 
  Users, Plus, ArrowLeft, ChevronRight, Home, Trash2, 
  Edit, Building2, UserPlus, UserMinus, Search, MapPin, Pencil, Loader2, ClipboardList
} from 'lucide-react';
import { formatCityWithCountry } from '../utils/cityUtils';

const API = import.meta.env.VITE_BACKEND_URL;

export default function DiscipolatPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { ville: villeParam, familleId } = useParams();
  const [citiesData, setCitiesData] = useState([]); // Objets complets {name, country}
  const [selectedCity, setSelectedCity] = useState(villeParam ? decodeURIComponent(villeParam) : '');
  const [familles, setFamilles] = useState([]);
  const [faiseurs, setFaiseurs] = useState([]);
  const [loading, setLoading] = useState(false);
  
  // Vue actuelle: 'familles' ou 'famille-detail'
  const [currentView, setCurrentView] = useState('familles');
  const [selectedFamilleDetail, setSelectedFamilleDetail] = useState(null);
  
  // États pour les modals
  const [showCreateFamille, setShowCreateFamille] = useState(false);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [showCreateFaiseur, setShowCreateFaiseur] = useState(false);
  const [selectedFamille, setSelectedFamille] = useState(null);
  const [newFamille, setNewFamille] = useState({ nom: '', responsable: '', description: '' });
  const [newFaiseur, setNewFaiseur] = useState({ nom: '', responsable: '' });
  const [selectedFaiseurs, setSelectedFaiseurs] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [creatingFaiseur, setCreatingFaiseur] = useState(false);
  
  // Stats de discipolat par famille
  const [familleStats, setFamilleStats] = useState({});
  
  // Charger les villes
  useEffect(() => {
    const loadCities = async () => {
      try {
        const response = await fetch(`${API}/api/cities/public`);
        if (response.ok) {
          const data = await response.json();
          // L'API retourne soit un tableau direct soit {cities: [...]}
          const cityList = Array.isArray(data) ? data : (data.cities || []);
          // Garder les objets complets avec name et country
          setCitiesData(cityList.filter(c => c && c.name));
        }
      } catch (error) {
        console.error('Erreur chargement villes:', error);
      }
    };
    loadCities();
  }, []);
  
  // Récupérer le state de navigation (retour depuis un groupe)
  useEffect(() => {
    if (location.state?.ville) {
      setSelectedCity(location.state.ville);
    }
    if (location.state?.openFamilleDetail && location.state?.familleId) {
      // On doit attendre que les données soient chargées pour ouvrir la famille
      const openFamilleAfterLoad = async () => {
        // Attendre un peu que les données se chargent
        await new Promise(resolve => setTimeout(resolve, 500));
        const famille = familles.find(f => f.id === location.state.familleId);
        if (famille) {
          openFamilleDetail(famille);
        }
      };
      if (familles.length > 0) {
        openFamilleAfterLoad();
      }
    }
  }, [location.state, familles]);
  
  // Charger les données quand une ville est sélectionnée
  useEffect(() => {
    if (selectedCity) {
      loadData();
    }
  }, [selectedCity]);
  
  const loadData = async () => {
    setLoading(true);
    try {
      const encodedCity = encodeURIComponent(selectedCity);
      
      // Charger les familles de disciple
      const famillesRes = await fetch(`${API}/api/discipolat/familles/${encodedCity}`);
      if (famillesRes.ok) {
        const data = await famillesRes.json();
        setFamilles(data.familles || []);
      }
      
      // Charger tous les faiseurs de disciple (groupes)
      const faiseursRes = await fetch(`${API}/api/discipolat/faiseurs/${encodedCity}`);
      if (faiseursRes.ok) {
        const data = await faiseursRes.json();
        setFaiseurs(data.faiseurs || []);
      }
      
      // Charger les stats de discipolat par famille
      const statsRes = await fetch(`${API}/api/discipolat/familles/${encodedCity}/stats`);
      if (statsRes.ok) {
        const data = await statsRes.json();
        setFamilleStats(data.stats || {});
      }
    } catch (error) {
      console.error('Erreur chargement données:', error);
      toast.error('Erreur lors du chargement des données');
    } finally {
      setLoading(false);
    }
  };
  
  // Calcul des totaux
  const totalMembres = faiseurs.reduce((sum, f) => sum + (f.effectif || f.membres_count || 0), 0);
  const faiseursNonAssignes = faiseurs.filter(f => !f.famille_disciple_id);
  
  // Helper pour formater la ville avec le pays
  const getFormattedCity = (cityName) => {
    if (!cityName) return '';
    const cityObj = citiesData.find(c => c.name === cityName);
    return formatCityWithCountry(cityObj || cityName, citiesData);
  };
  
  // Faiseurs assignés à la famille sélectionnée
  const getFaiseursForFamille = (familleId) => {
    return faiseurs.filter(f => f.famille_disciple_id === familleId);
  };
  
  // Créer une famille
  const handleCreateFamille = async () => {
    if (!newFamille.nom.trim()) {
      toast.error('Le nom de la famille est requis');
      return;
    }
    
    try {
      const response = await fetch(`${API}/api/discipolat/familles`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...newFamille,
          ville: selectedCity
        })
      });
      
      if (response.ok) {
        toast.success('Famille de Disciple créée');
        setShowCreateFamille(false);
        setNewFamille({ nom: '', responsable: '', description: '' });
        loadData();
      } else {
        toast.error('Erreur lors de la création');
      }
    } catch (error) {
      toast.error('Erreur réseau');
    }
  };
  
  // Supprimer une famille
  const handleDeleteFamille = async (familleId, e) => {
    e?.stopPropagation();
    if (!window.confirm('Supprimer cette famille ? Les groupes seront détachés.')) return;
    
    try {
      const response = await fetch(`${API}/api/discipolat/familles/${familleId}`, {
        method: 'DELETE'
      });
      
      if (response.ok) {
        toast.success('Famille supprimée');
        loadData();
        if (currentView === 'famille-detail') {
          setCurrentView('familles');
        }
      } else {
        toast.error('Erreur lors de la suppression');
      }
    } catch (error) {
      toast.error('Erreur réseau');
    }
  };
  
  // Ouvrir le modal d'assignation
  const openAssignModal = (famille, e) => {
    e?.stopPropagation();
    setSelectedFamille(famille);
    setSelectedFaiseurs([]);
    setShowAssignModal(true);
  };
  
  // Assigner les faiseurs sélectionnés
  const handleAssignFaiseurs = async () => {
    if (selectedFaiseurs.length === 0) {
      toast.error('Sélectionnez au moins un groupe');
      return;
    }
    
    try {
      for (const faiseurId of selectedFaiseurs) {
        // Trouver le faiseur pour avoir ses infos
        const faiseur = faiseursNonAssignes.find(f => f.id === faiseurId);
        
        await fetch(`${API}/api/discipolat/faiseurs/${faiseurId}/assign`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ 
            famille_disciple_id: selectedFamille.id,
            type: faiseur?.type || 'groupe_disciple',
            nom: faiseur?.nom,
            ville: selectedCity
          })
        });
      }
      
      toast.success(`${selectedFaiseurs.length} groupe(s) assigné(s)`);
      setShowAssignModal(false);
      loadData();
    } catch (error) {
      toast.error('Erreur lors de l\'assignation');
    }
  };
  
  // Retirer un faiseur d'une famille
  const handleUnassignFaiseur = async (faiseurId, e) => {
    e?.stopPropagation();
    try {
      const response = await fetch(`${API}/api/discipolat/faiseurs/${faiseurId}/unassign`, {
        method: 'PUT'
      });
      
      if (response.ok) {
        toast.success('Groupe retiré de la famille');
        loadData();
      }
    } catch (error) {
      toast.error('Erreur réseau');
    }
  };
  
  // Créer un nouveau Faiseur de Disciple
  const handleCreateFaiseur = async () => {
    if (!newFaiseur.nom?.trim() || !newFaiseur.responsable?.trim()) {
      toast.error('Veuillez remplir le nom et le responsable');
      return;
    }
    
    setCreatingFaiseur(true);
    try {
      const response = await fetch(`${API}/api/bergeries-disciples`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nom: newFaiseur.nom,
          responsable: newFaiseur.responsable,
          ville: selectedCity,
          famille_disciple_id: selectedFamilleDetail?.id || null
        })
      });
      
      if (response.ok) {
        const data = await response.json();
        toast.success('Faiseur de Disciple créé avec succès!');
        setShowCreateFaiseur(false);
        setNewFaiseur({ nom: '', responsable: '' });
        loadData();
        
        // Si créé depuis une famille, le groupe est automatiquement assigné
        if (selectedFamilleDetail) {
          // Rafraîchir la famille sélectionnée
          const updatedFamilles = await fetch(`${API}/api/discipolat/familles/${encodeURIComponent(selectedCity)}`);
          if (updatedFamilles.ok) {
            const famillesData = await updatedFamilles.json();
            const updatedFamille = famillesData.familles?.find(f => f.id === selectedFamilleDetail.id);
            if (updatedFamille) {
              setSelectedFamilleDetail(updatedFamille);
            }
          }
        }
      } else {
        toast.error('Erreur lors de la création');
      }
    } catch (error) {
      console.error('Erreur:', error);
      toast.error('Erreur de connexion');
    } finally {
      setCreatingFaiseur(false);
    }
  };
  
  // Naviguer vers le détail d'un faiseur (groupe) - avec contexte pour le retour
  const navigateToFaiseur = (faiseur) => {
    if (faiseur.type === 'promotion' && faiseur.needs_password) {
      // For promotions, redirect to login page with pre-filled bergerie username
      const monthName = faiseur.nom?.replace('Bergerie ', '') || '';
      const bergerUsername = `Bergerie de ${monthName}`;
      
      // Save return context
      const returnContext = {
        page: 'discipolat',
        ville: selectedCity,
        familleId: selectedFamilleDetail?.id,
        familleNom: selectedFamilleDetail?.nom,
        view: currentView
      };
      localStorage.setItem('discipolat_return_context', JSON.stringify(returnContext));
      
      navigate('/login', { 
        state: { 
          returnTo: '/bergerie/dashboard',
          prefillUsername: bergerUsername
        } 
      });
      return;
    }
    
    // For regular groupes de disciple
    const returnContext = {
      page: 'discipolat',
      ville: selectedCity,
      familleId: selectedFamilleDetail?.id,
      familleNom: selectedFamilleDetail?.nom,
      view: currentView
    };
    localStorage.setItem('discipolat_return_context', JSON.stringify(returnContext));
    navigate(`/bergerie-disciple/${faiseur.id}`);
  };
  
  // Ouvrir le détail d'une famille
  const openFamilleDetail = (famille) => {
    setSelectedFamilleDetail(famille);
    setCurrentView('famille-detail');
  };
  
  // Retour à la liste des familles
  const backToFamilles = () => {
    setCurrentView('familles');
    setSelectedFamilleDetail(null);
  };
  
  // Filtrer les faiseurs non assignés par recherche
  const filteredNonAssignes = faiseursNonAssignes.filter(f => 
    f.nom?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    f.responsable?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // ==================== COMPOSANT MODAL ASSIGNATION ====================
  const AssignModal = () => (
    <Dialog open={showAssignModal} onOpenChange={setShowAssignModal}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Assigner des Faiseurs à {selectedFamille?.nom}</DialogTitle>
          <DialogDescription>
            Sélectionnez les groupes Faiseurs de Disciple à ajouter à cette famille
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 max-h-96 overflow-y-auto">
          {faiseursNonAssignes.length === 0 ? (
            <p className="text-center text-gray-500 py-8">
              Tous les groupes sont déjà assignés à une famille
            </p>
          ) : (
            faiseursNonAssignes.map(faiseur => {
              const isSelected = selectedFaiseurs.includes(faiseur.id);
              return (
                <div
                  key={faiseur.id}
                  className={`flex items-center gap-3 p-3 rounded-lg cursor-pointer border transition-colors ${
                    isSelected ? 'bg-indigo-50 border-indigo-300' : 'bg-gray-50 border-gray-200 hover:bg-gray-100'
                  }`}
                  onClick={() => {
                    if (isSelected) {
                      setSelectedFaiseurs(prev => prev.filter(id => id !== faiseur.id));
                    } else {
                      setSelectedFaiseurs(prev => [...prev, faiseur.id]);
                    }
                  }}
                >
                  <Checkbox checked={isSelected} className="pointer-events-none" />
                  <div className="flex-1">
                    <div className="font-medium">{faiseur.nom}</div>
                    <div className="text-sm text-gray-500">
                      {faiseur.effectif || faiseur.membres_count || 0} membres • Resp: {faiseur.responsable || 'Non défini'}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setShowAssignModal(false)}>
            Annuler
          </Button>
          <Button 
            onClick={handleAssignFaiseurs}
            disabled={selectedFaiseurs.length === 0}
            className="bg-indigo-600 hover:bg-indigo-700"
          >
            Assigner {selectedFaiseurs.length > 0 && `(${selectedFaiseurs.length})`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );

  // ==================== RENDU ====================
  
  // Vue: Détail d'une Famille (afficher les Faiseurs dedans)
  const [editFamille, setEditFamille] = useState(null);
  const [editFamNom, setEditFamNom] = useState('');
  const [editFamResp, setEditFamResp] = useState('');

  const handleSaveFamille = async () => {
    if (!editFamille) return;
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/discipolat/familles/${editFamille.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ nom: editFamNom, responsable: editFamResp })
      });
      if (res.ok) {
        toast.success('Famille mise à jour');
        setEditFamille(null);
        loadData();
      } else { toast.error('Erreur'); }
    } catch { toast.error('Erreur réseau'); }
  };

  if (currentView === 'famille-detail' && selectedFamilleDetail) {
    const faiseursInFamille = getFaiseursForFamille(selectedFamilleDetail.id);
    const totalMembresFamille = faiseursInFamille.reduce((sum, f) => sum + (f.effectif || f.membres_count || 0), 0);
    const stats = familleStats[selectedFamilleDetail.id] || {};
    
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-50 via-emerald-50 to-teal-50">
        {/* Header */}
        <div className="bg-gradient-to-r from-green-600 to-emerald-600 text-white p-6 shadow-lg">
          <div className="max-w-7xl mx-auto">
            <div className="flex items-center gap-4 mb-2">
              <Button 
                variant="ghost" 
                size="icon"
                className="text-white hover:bg-white/20"
                onClick={backToFamilles}
              >
                <ArrowLeft className="h-6 w-6" />
              </Button>
              <div className="flex-1">
                <h1 className="text-2xl font-bold">{selectedFamilleDetail.nom}</h1>
                <p className="text-green-100 text-sm">
                  {selectedFamilleDetail.responsable && `Responsable: ${selectedFamilleDetail.responsable} • `}
                  {getFormattedCity(selectedCity)}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button 
                  variant="ghost" 
                  size="sm"
                  className="text-white hover:bg-white/20"
                  onClick={() => setShowCreateFaiseur(true)}
                >
                  <Plus className="h-4 w-4 mr-1" />
                  Nouveau groupe
                </Button>
                <Button 
                  variant="ghost" 
                  size="sm"
                  className="text-white hover:bg-white/20"
                  onClick={(e) => openAssignModal(selectedFamilleDetail, e)}
                >
                  <UserPlus className="h-4 w-4 mr-1" />
                  Assigner existant
                </Button>
              </div>
            </div>
          </div>
        </div>
        
        {/* Contenu */}
        <div className="max-w-7xl mx-auto p-6">
          {/* KPIs */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
            <Card className="bg-green-50 border-green-200">
              <CardContent className="py-4 text-center">
                <p className="text-3xl font-bold text-green-600">{faiseursInFamille.length}</p>
                <p className="text-sm text-green-700">Groupes de Faiseurs de Disciple</p>
              </CardContent>
            </Card>
            <Card className="bg-blue-50 border-blue-200">
              <CardContent className="py-4 text-center">
                <p className="text-3xl font-bold text-blue-600">{totalMembresFamille}</p>
                <p className="text-sm text-blue-700">Membres</p>
              </CardContent>
            </Card>
            <Card className="bg-purple-50 border-purple-200">
              <CardContent className="py-4 text-center">
                <p className="text-3xl font-bold text-purple-600">{getFormattedCity(selectedCity)}</p>
                <p className="text-sm text-purple-700">Ville</p>
              </CardContent>
            </Card>
          </div>
          
          {/* Status Breakdown */}
          {stats.total > 0 && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
              <Card className="border-green-300 bg-green-50">
                <CardContent className="py-3 text-center">
                  <p className="text-2xl font-bold text-green-700">{stats.confirme || 0}</p>
                  <p className="text-xs text-green-600">Confirmé</p>
                </CardContent>
              </Card>
              <Card className="border-yellow-300 bg-yellow-50">
                <CardContent className="py-3 text-center">
                  <p className="text-2xl font-bold text-yellow-700">{stats.intermediaire || 0}</p>
                  <p className="text-xs text-yellow-600">Intermédiaire</p>
                </CardContent>
              </Card>
              <Card className="border-blue-300 bg-blue-50">
                <CardContent className="py-3 text-center">
                  <p className="text-2xl font-bold text-blue-700">{stats.debutant || 0}</p>
                  <p className="text-xs text-blue-600">Débutant</p>
                </CardContent>
              </Card>
              <Card className="border-gray-300 bg-gray-50">
                <CardContent className="py-3 text-center">
                  <p className="text-2xl font-bold text-gray-600">{stats.non_classe || 0}</p>
                  <p className="text-xs text-gray-500">Non classé</p>
                </CardContent>
              </Card>
            </div>
          )}
          
          {/* Grille des Faiseurs - même design que BergeriesDisciplesPage */}
          {faiseursInFamille.length === 0 ? (
            <Card className="border-dashed border-2 border-gray-300">
              <CardContent className="py-10 text-center">
                <Users className="h-12 w-12 mx-auto text-gray-300 mb-4" />
                <p className="text-gray-500 mb-4">Aucun groupe Faiseur de Disciple dans cette famille</p>
                <Button onClick={(e) => openAssignModal(selectedFamilleDetail, e)} variant="outline">
                  <UserPlus className="h-4 w-4 mr-2" />
                  Ajouter des groupes
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {faiseursInFamille.map((faiseur) => (
                <Card 
                  key={faiseur.id}
                  className={`cursor-pointer hover:shadow-lg transition-all group relative ${
                    faiseur.type === 'promotion'
                      ? 'hover:border-blue-400 hover:bg-blue-50 border-blue-200'
                      : 'hover:border-green-400 hover:bg-green-50'
                  }`}
                  onClick={() => navigateToFaiseur(faiseur)}
                >
                  {/* Badge type for promotions */}
                  {faiseur.type === 'promotion' && (
                    <div className="absolute top-2 left-2 text-xs px-2 py-0.5 rounded-full bg-blue-500 text-white">
                      Promotion
                    </div>
                  )}
                  
                  {/* Bouton Retirer */}
                  <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity z-10">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 w-7 p-0 bg-white/80 hover:bg-red-100"
                      onClick={(e) => handleUnassignFaiseur(faiseur.id, e)}
                      title="Retirer de la famille"
                    >
                      <UserMinus className="h-3.5 w-3.5 text-red-600" />
                    </Button>
                  </div>
                  
                  <CardHeader className={`pb-2 ${faiseur.type === 'promotion' ? 'pt-8' : ''}`}>
                    <CardTitle className={`text-base leading-tight line-clamp-2 pr-10 ${
                      faiseur.type === 'promotion' ? 'text-blue-700' : ''
                    }`}>
                      {faiseur.nom}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-sm text-gray-600">
                        <Users className="h-4 w-4" />
                        <span>{faiseur.total_personnes || faiseur.effectif || faiseur.membres_count || 0} personne(s)</span>
                      </div>
                      <div className="text-xs text-gray-500">
                        {faiseur.responsable || 'Non défini'}
                      </div>
                      {faiseur.bergers && faiseur.bergers.length > 0 && (
                        <div className="text-xs text-gray-400">
                          {faiseur.bergers.join(', ')}
                        </div>
                      )}
                    </div>
                    
                    <Button 
                      className={`w-full mt-3 ${
                        faiseur.type === 'promotion'
                          ? 'bg-blue-600 hover:bg-blue-700'
                          : 'bg-green-600 hover:bg-green-700 group-hover:bg-green-700'
                      }`}
                      size="sm"
                    >
                      Accéder
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
        
        {/* Modal Assigner */}
        <AssignModal />
        
        {/* Modal Créer Faiseur de Disciple */}
        <Dialog open={showCreateFaiseur} onOpenChange={setShowCreateFaiseur}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>🌿 Créer un Faiseur de Disciple</DialogTitle>
              <DialogDescription>
                Créer un nouveau groupe dans la famille "{selectedFamilleDetail?.nom}"
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Nom du groupe *</Label>
                <Input 
                  value={newFaiseur.nom} 
                  onChange={(e) => setNewFaiseur({...newFaiseur, nom: e.target.value})}
                  placeholder="Ex: Les Conquérants de Dieu"
                />
              </div>
              <div>
                <Label>Nom du Responsable *</Label>
                <Input 
                  value={newFaiseur.responsable} 
                  onChange={(e) => setNewFaiseur({...newFaiseur, responsable: e.target.value})}
                  placeholder="Ex: Jean-Pierre"
                />
              </div>
              <div>
                <Label>Ville</Label>
                <Input value={getFormattedCity(selectedCity)} disabled className="bg-gray-100" />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowCreateFaiseur(false)}>
                Annuler
              </Button>
              <Button 
                onClick={handleCreateFaiseur} 
                className="bg-green-600 hover:bg-green-700"
                disabled={creatingFaiseur}
              >
                {creatingFaiseur ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    Création...
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4 mr-2" />
                    Créer le groupe
                  </>
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    );
  }
  
  // Vue principale: Liste des Familles
  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-purple-50 to-pink-50">
      {/* Header */}
      <div className="bg-gradient-to-r from-indigo-600 to-purple-600 text-white p-6 shadow-lg">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center gap-4 mb-4">
            <Button 
              variant="ghost" 
              size="icon"
              className="text-white hover:bg-white/20"
              onClick={() => navigate('/bergeries')}
            >
              <ArrowLeft className="h-6 w-6" />
            </Button>
            <div>
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <Users className="h-7 w-7" />
                Discipolat
              </h1>
              <p className="text-indigo-100 text-sm">Familles de Disciple & Faiseurs de Disciple</p>
            </div>
            <Button 
              variant="ghost" 
              className="text-white hover:bg-white/20 ml-auto"
              onClick={() => navigate('/discipolat/presence')}
              data-testid="presence-culte-btn"
            >
              <ClipboardList className="h-4 w-4 mr-2" />
              Présence Culte
            </Button>
          </div>
          
          {/* Sélecteur de ville */}
          <div className="max-w-xs">
            <Select value={selectedCity} onValueChange={setSelectedCity}>
              <SelectTrigger className="bg-white/10 border-white/30 text-white">
                <SelectValue placeholder="Sélectionner une ville" />
              </SelectTrigger>
              <SelectContent>
                {citiesData.map(city => (
                  <SelectItem key={city.name} value={city.name}>
                    {formatCityWithCountry(city)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>
      
      {/* Contenu principal */}
      <div className="max-w-7xl mx-auto p-6">
        {!selectedCity ? (
          <div className="text-center py-20">
            <Building2 className="h-16 w-16 mx-auto text-gray-300 mb-4" />
            <p className="text-gray-500">Sélectionnez une ville pour voir les Familles de Disciple</p>
          </div>
        ) : loading ? (
          <div className="text-center py-20">
            <div className="animate-spin h-10 w-10 border-4 border-indigo-500 border-t-transparent rounded-full mx-auto mb-4"></div>
            <p className="text-gray-500">Chargement...</p>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Statistiques - AJOUT DU KPI MEMBRES */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <Card className="bg-gradient-to-br from-indigo-500 to-indigo-600 text-white">
                <CardContent className="pt-6">
                  <div className="text-3xl font-bold">{familles.length}</div>
                  <div className="text-indigo-100">Familles de Disciple</div>
                </CardContent>
              </Card>
              <Card className="bg-gradient-to-br from-purple-500 to-purple-600 text-white">
                <CardContent className="pt-6">
                  <div className="text-3xl font-bold">{faiseurs.length}</div>
                  <div className="text-purple-100">Groupes de Faiseurs de Disciple</div>
                </CardContent>
              </Card>
              <Card className="bg-gradient-to-br from-blue-500 to-blue-600 text-white">
                <CardContent className="pt-6">
                  <div className="text-3xl font-bold">{totalMembres}</div>
                  <div className="text-blue-100">Membres total</div>
                </CardContent>
              </Card>
              <Card className="bg-gradient-to-br from-pink-500 to-pink-600 text-white">
                <CardContent className="pt-6">
                  <div className="text-3xl font-bold">{faiseursNonAssignes.length}</div>
                  <div className="text-pink-100">Non assignés</div>
                </CardContent>
              </Card>
            </div>
            
            {/* Bouton créer famille */}
            <div className="flex justify-between items-center flex-wrap gap-3">
              <h2 className="text-xl font-semibold text-gray-800">Familles de Disciple</h2>
              <Button 
                onClick={() => setShowCreateFamille(true)}
                className="bg-indigo-600 hover:bg-indigo-700"
              >
                <Plus className="h-4 w-4 mr-2" />
                Créer une Famille
              </Button>
            </div>
            
            {/* Liste des Familles en cartes cliquables */}
            {familles.length === 0 ? (
              <Card className="border-dashed border-2 border-gray-300">
                <CardContent className="py-10 text-center">
                  <Users className="h-12 w-12 mx-auto text-gray-300 mb-4" />
                  <p className="text-gray-500 mb-4">Aucune Famille de Disciple créée</p>
                  <Button onClick={() => setShowCreateFamille(true)} variant="outline">
                    <Plus className="h-4 w-4 mr-2" />
                    Créer la première famille
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {familles.map(famille => (
                  <Card 
                    key={famille.id}
                    className="cursor-pointer hover:shadow-lg transition-all hover:border-indigo-400 hover:bg-indigo-50 group relative"
                    onClick={() => openFamilleDetail(famille)}
                  >
                    {/* Boutons Modifier/Supprimer */}
                    <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity z-10">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 w-7 p-0 bg-white/80 hover:bg-blue-100"
                        onClick={(e) => openAssignModal(famille, e)}
                        title="Ajouter des groupes"
                      >
                        <UserPlus className="h-3.5 w-3.5 text-blue-600" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 w-7 p-0 bg-white/80 hover:bg-red-100"
                        onClick={(e) => handleDeleteFamille(famille.id, e)}
                        title="Supprimer"
                      >
                        <Trash2 className="h-3.5 w-3.5 text-red-600" />
                      </Button>
                    </div>
                    
                    <CardHeader className="pb-2">
                      <CardTitle className="text-base leading-tight line-clamp-2 pr-16 text-indigo-700">
                        {famille.nom}
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 text-sm text-gray-600">
                          <Users className="h-4 w-4" />
                          <span>{famille.nombre_groupes || 0} groupe(s)</span>
                        </div>
                        <div className="flex items-center gap-2 text-sm text-blue-600 font-medium">
                          <Users className="h-4 w-4" />
                          <span>{famille.effectif_total || 0} membre(s)</span>
                        </div>
                        {famille.responsable && (
                          <div className="text-xs text-gray-500">
                            {famille.responsable}
                          </div>
                        )}
                        {/* Stats de discipolat par famille */}
                        {familleStats[famille.id] && familleStats[famille.id].total > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1">
                            {familleStats[famille.id].confirme > 0 && (
                              <span className="px-1.5 py-0.5 text-[10px] rounded bg-green-100 text-green-700">{familleStats[famille.id].confirme} Conf.</span>
                            )}
                            {familleStats[famille.id].intermediaire > 0 && (
                              <span className="px-1.5 py-0.5 text-[10px] rounded bg-yellow-100 text-yellow-700">{familleStats[famille.id].intermediaire} Inter.</span>
                            )}
                            {familleStats[famille.id].debutant > 0 && (
                              <span className="px-1.5 py-0.5 text-[10px] rounded bg-blue-100 text-blue-700">{familleStats[famille.id].debutant} Déb.</span>
                            )}
                            {familleStats[famille.id].non_classe > 0 && (
                              <span className="px-1.5 py-0.5 text-[10px] rounded bg-gray-100 text-gray-600">{familleStats[famille.id].non_classe} N/C</span>
                            )}
                          </div>
                        )}
                      </div>
                      
                      <div className="flex gap-2 mt-3">
                        <Button 
                          className="flex-1 bg-indigo-600 hover:bg-indigo-700"
                          size="sm"
                        >
                          Voir les groupes
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="px-2"
                          onClick={(e) => { e.stopPropagation(); setEditFamille(famille); setEditFamNom(famille.nom); setEditFamResp(famille.responsable || ''); }}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
            
            {/* Section: Faiseurs non assignés */}
            {faiseursNonAssignes.length > 0 && (
              <div className="mt-8">
                <h2 className="text-xl font-semibold text-gray-800 mb-4">
                  Faiseurs de Disciple non assignés ({faiseursNonAssignes.length})
                </h2>
                
                {/* Grille des Faiseurs non assignés - même design que les groupes */}
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  {filteredNonAssignes.map((faiseur) => (
                    <Card 
                      key={faiseur.id}
                      className={`cursor-pointer hover:shadow-lg transition-all group relative ${
                        faiseur.type === 'promotion' 
                          ? 'border-blue-200 bg-blue-50/50 hover:border-blue-400 hover:bg-blue-50' 
                          : 'border-orange-200 bg-orange-50/50 hover:border-orange-400 hover:bg-orange-50'
                      }`}
                      onClick={() => navigateToFaiseur(faiseur)}
                    >
                      {/* Badge type */}
                      <div className={`absolute top-2 right-2 text-xs px-2 py-0.5 rounded-full ${
                        faiseur.type === 'promotion' 
                          ? 'bg-blue-500 text-white' 
                          : 'bg-orange-500 text-white'
                      }`}>
                        {faiseur.type === 'promotion' ? 'Promotion' : 'Groupe'}
                      </div>
                      
                      <CardHeader className="pb-2 pt-8">
                        <CardTitle className={`text-base leading-tight line-clamp-2 ${
                          faiseur.type === 'promotion' ? 'text-blue-700' : 'text-orange-700'
                        }`}>
                          {faiseur.nom}
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-2">
                          <div className="flex items-center gap-2 text-sm text-gray-600">
                            <Users className="h-4 w-4" />
                            <span>{faiseur.total_personnes || faiseur.effectif || faiseur.membres_count || 0} personne(s)</span>
                          </div>
                          <div className="text-xs text-gray-500">
                            {faiseur.responsable || 'Non défini'}
                          </div>
                          {faiseur.bergers && faiseur.bergers.length > 0 && (
                            <div className="text-xs text-gray-400">
                              {faiseur.bergers.join(', ')}
                            </div>
                          )}
                        </div>
                        
                        <Button 
                          className={`w-full mt-3 ${
                            faiseur.type === 'promotion' 
                              ? 'bg-blue-600 hover:bg-blue-700' 
                              : 'bg-orange-600 hover:bg-orange-700'
                          }`}
                          size="sm"
                        >
                          Accéder
                        </Button>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            )}
            
            {/* Bannière 2026 */}
            <div className="mt-12">
              <div className="bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-700 rounded-2xl p-6 text-center text-white shadow-xl">
                <h2 className="text-2xl md:text-3xl font-bold mb-2">
                  🎯 2026, année du discipolat
                </h2>
                <p className="text-sm md:text-base font-medium opacity-95">
                  Objectif <span className="text-yellow-300 font-bold text-xl">1000</span> disciples affermis du Christ
                  en Bourgogne Franche-Comté en 2026
                </p>
                <p className="text-sm mt-2 opacity-80">🙏 La BFC pour Christ</p>
              </div>
            </div>
          </div>
        )}
      </div>
      
      {/* Modal: Créer une Famille */}
      <Dialog open={showCreateFamille} onOpenChange={setShowCreateFamille}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Créer une Famille de Disciple</DialogTitle>
            <DialogDescription>
              Une Famille de Disciple regroupe plusieurs Faiseurs de Disciple
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Nom de la famille *</Label>
              <Input
                value={newFamille.nom}
                onChange={(e) => setNewFamille(prev => ({ ...prev, nom: e.target.value }))}
                placeholder="Ex: Famille Alpha"
              />
            </div>
            <div>
              <Label>Responsable</Label>
              <Input
                value={newFamille.responsable}
                onChange={(e) => setNewFamille(prev => ({ ...prev, responsable: e.target.value }))}
                placeholder="Nom du responsable"
              />
            </div>
            <div>
              <Label>Description</Label>
              <Input
                value={newFamille.description}
                onChange={(e) => setNewFamille(prev => ({ ...prev, description: e.target.value }))}
                placeholder="Description optionnelle"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateFamille(false)}>
              Annuler
            </Button>
            <Button onClick={handleCreateFamille} className="bg-indigo-600 hover:bg-indigo-700">
              Créer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* Modal: Assigner des Faiseurs */}
      <AssignModal />

      {/* Modal: Modifier Famille */}
      <Dialog open={!!editFamille} onOpenChange={(open) => !open && setEditFamille(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Modifier la famille</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-2"><Label>Nom de la famille</Label><Input value={editFamNom} onChange={e => setEditFamNom(e.target.value)} /></div>
            <div className="space-y-2"><Label>Responsable</Label><Input value={editFamResp} onChange={e => setEditFamResp(e.target.value)} /></div>
            <div className="flex flex-wrap gap-2">
              <Button onClick={handleSaveFamille} className="flex-1 bg-indigo-600 hover:bg-indigo-700">Enregistrer</Button>
              <Button variant="outline" onClick={() => setEditFamille(null)}>Annuler</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
