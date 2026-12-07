import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/dialog';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Home, Users, MapPin, Plus, Clock, ChevronRight, ArrowLeft, Copy, Link, ClipboardCheck, BarChart3 } from 'lucide-react';
import { toast } from 'sonner';

const FamillesImpactListePage = () => {
  const navigate = useNavigate();
  const { ville } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newFI, setNewFI] = useState({
    nom: '',
    adresse: '',
    horaires: 'Jeudi 19h-21h',
    pilote_nom: '',
    pilote_prenom: '',
    pilote_telephone: ''
  });

  useEffect(() => {
    loadFamilles();
  }, [ville]);

  const loadFamilles = async () => {
    try {
      const response = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/api/fi-module/villes/${encodeURIComponent(ville)}/familles`
      );
      if (response.ok) {
        const result = await response.json();
        setData(result);
      }
    } catch (error) {
      console.error('Erreur chargement FI:', error);
      toast.error('Erreur lors du chargement des familles');
    } finally {
      setLoading(false);
    }
  };

  const handleAddFI = async () => {
    if (!newFI.nom || !newFI.adresse) {
      toast.error('Veuillez remplir le nom et l\'adresse');
      return;
    }

    try {
      const response = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/fi-module/recensement`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ville: ville,
          nom: newFI.nom,
          adresse: newFI.adresse,
          horaires: newFI.horaires,
          pilotes: newFI.pilote_nom ? [{
            nom: newFI.pilote_nom,
            prenom: newFI.pilote_prenom,
            telephone: newFI.pilote_telephone
          }] : [],
          nombre_membres: 0,
          membres: []
        })
      });

      if (response.ok) {
        toast.success('Famille d\'Impact créée avec succès');
        setShowAddModal(false);
        setNewFI({
          nom: '',
          adresse: '',
          horaires: 'Jeudi 19h-21h',
          pilote_nom: '',
          pilote_prenom: '',
          pilote_telephone: ''
        });
        loadFamilles();
      } else {
        toast.error('Erreur lors de la création');
      }
    } catch (error) {
      console.error('Erreur:', error);
      toast.error('Erreur lors de la création');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm">
        <div className="max-w-6xl mx-auto px-4 py-4 flex justify-between items-center">
          <Button 
            variant="ghost" 
            onClick={() => navigate('/familles-impact')} 
            className="text-gray-600 hover:text-gray-900"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Retour
          </Button>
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

      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* Title & City */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 bg-indigo-100 text-indigo-800 px-4 py-2 rounded-full mb-4">
            <MapPin className="h-4 w-4" />
            <span className="font-medium">{ville}</span>
          </div>
          <h1 className="text-3xl font-bold text-gray-900">Familles d'Impact</h1>
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-2 gap-4 mb-6">
          <Card className="border-indigo-100">
            <CardContent className="p-6 text-center">
              <p className="text-4xl font-bold text-indigo-600">{data?.kpis?.nombre_fi || 0}</p>
              <p className="text-gray-600 text-sm mt-1">Familles d'Impact</p>
            </CardContent>
          </Card>
          <Card className="border-emerald-100">
            <CardContent className="p-6 text-center">
              <p className="text-4xl font-bold text-emerald-600">{data?.kpis?.total_membres || 0}</p>
              <p className="text-gray-600 text-sm mt-1">Total Membres</p>
            </CardContent>
          </Card>
        </div>

        {/* Bouton Dashboard */}
        <Button
          onClick={() => navigate(`/familles-impact/dashboard/${ville}`)}
          className="w-full bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white py-5 mb-6"
        >
          <BarChart3 className="h-5 w-5 mr-2" />
          Voir le Dashboard - Statistiques
        </Button>

        {/* Boutons Copier les liens publics */}
        <div className="grid grid-cols-2 gap-3 mb-6">
          <Button
            variant="outline"
            className="border-indigo-200 text-indigo-700 hover:bg-indigo-50 py-5"
            onClick={() => {
              const baseUrl = window.location.origin;
              navigator.clipboard.writeText(`${baseUrl}/fi/recensement`);
              toast.success('Lien du formulaire Recensement copié !');
            }}
          >
            <Copy className="h-4 w-4 mr-2" />
            Copier lien Recensement
          </Button>
          <Button
            variant="outline"
            className="border-emerald-200 text-emerald-700 hover:bg-emerald-50 py-5"
            onClick={() => {
              const baseUrl = window.location.origin;
              navigator.clipboard.writeText(`${baseUrl}/fi/remontees`);
              toast.success('Lien du formulaire Remontées copié !');
            }}
          >
            <Copy className="h-4 w-4 mr-2" />
            Copier lien Remontées
          </Button>
        </div>

        {/* Add Button */}
        <div className="mb-6">
          <Dialog open={showAddModal} onOpenChange={setShowAddModal}>
            <DialogTrigger asChild>
              <Button className="w-full bg-indigo-600 hover:bg-indigo-700 text-white py-6">
                <Plus className="h-5 w-5 mr-2" />
                Ajouter une Famille d'Impact
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>Nouvelle Famille d'Impact</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label>Nom de la FI *</Label>
                  <Input 
                    value={newFI.nom}
                    onChange={(e) => setNewFI({...newFI, nom: e.target.value})}
                    placeholder="Ex: FI République"
                  />
                </div>
                <div>
                  <Label>Adresse *</Label>
                  <Input 
                    value={newFI.adresse}
                    onChange={(e) => setNewFI({...newFI, adresse: e.target.value})}
                    placeholder="Ex: 49 rue Charles de Gaulle, 21000 Dijon"
                  />
                </div>
                <div>
                  <Label>Horaires</Label>
                  <Input 
                    value={newFI.horaires}
                    onChange={(e) => setNewFI({...newFI, horaires: e.target.value})}
                    placeholder="Ex: Jeudi 19h-21h"
                  />
                </div>
                <div className="border-t pt-4">
                  <p className="text-sm font-medium mb-2">Pilote (optionnel)</p>
                  <div className="grid grid-cols-2 gap-2">
                    <Input 
                      value={newFI.pilote_prenom}
                      onChange={(e) => setNewFI({...newFI, pilote_prenom: e.target.value})}
                      placeholder="Prénom"
                    />
                    <Input 
                      value={newFI.pilote_nom}
                      onChange={(e) => setNewFI({...newFI, pilote_nom: e.target.value})}
                      placeholder="Nom"
                    />
                  </div>
                  <Input 
                    className="mt-2"
                    value={newFI.pilote_telephone}
                    onChange={(e) => setNewFI({...newFI, pilote_telephone: e.target.value})}
                    placeholder="Téléphone"
                  />
                </div>
                <Button onClick={handleAddFI} className="w-full bg-indigo-600 hover:bg-indigo-700">
                  Créer la Famille d'Impact
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {/* List of FI */}
        <div className="space-y-4">
          {data?.familles?.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center">
                <Users className="h-12 w-12 text-gray-300 mx-auto mb-4" />
                <p className="text-gray-500">Aucune Famille d'Impact dans cette ville</p>
                <p className="text-gray-400 text-sm mt-1">Cliquez sur le bouton ci-dessus pour en créer une</p>
              </CardContent>
            </Card>
          ) : (
            data?.familles?.map((fi) => (
              <Card 
                key={fi.id}
                className="cursor-pointer hover:shadow-lg hover:border-indigo-300 transition-all"
                onClick={() => navigate(`/familles-impact/${encodeURIComponent(ville)}/${fi.id}`)}
              >
                <CardContent className="p-4">
                  <div className="flex items-center justify-between flex-wrap gap-3">
                    <div className="flex-1">
                      <h3 className="font-semibold text-gray-900 text-lg">{fi.nom}</h3>
                      <div className="flex items-center gap-4 mt-2 text-gray-500 text-sm">
                        <span className="flex items-center gap-1">
                          <MapPin className="h-3 w-3" />
                          {fi.adresse?.split(',')[0] || 'Adresse non renseignée'}
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {fi.horaires || fi.heure_debut ? `${fi.heure_debut || '19h'} - ${fi.heure_fin || '21h'}` : 'Jeudi'}
                        </span>
                      </div>
                      <div className="flex items-center gap-4 mt-2">
                        <span className="bg-emerald-100 text-emerald-700 px-2 py-1 rounded text-xs font-medium">
                          {fi.membres_count || 0} membre(s)
                        </span>
                        {fi.pilotes?.length > 0 && (
                          <span className="text-gray-500 text-xs">
                            Pilote: {fi.pilotes[0]?.prenom} {fi.pilotes[0]?.nom}
                          </span>
                        )}
                      </div>
                    </div>
                    <ChevronRight className="h-6 w-6 text-gray-400" />
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default FamillesImpactListePage;
