import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Textarea } from '../components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { Calendar } from '../components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '../components/ui/popover';
import { 
  ArrowLeft, 
  Calendar as CalendarIcon, 
  Save, 
  Users, 
  Church, 
  Sun, 
  Moon,
  CloudSun,
  Heart,
  MessageSquare,
  History,
  Plus,
  Filter,
  Trash2,
  Edit
} from 'lucide-react';
import { toast } from 'sonner';
import { format, getWeek, getYear } from 'date-fns';
import { fr } from 'date-fns/locale';
import { cn } from '../lib/utils';

const API_URL = import.meta.env.VITE_BACKEND_URL;

const ComptesRendusBergeriePage = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('nouveau');
  
  // State pour nouveau CR
  const [dateCompteRendu, setDateCompteRendu] = useState(new Date());
  const [semaine, setSemaine] = useState(getWeek(new Date(), { locale: fr }));
  const [annee, setAnnee] = useState(getYear(new Date()));
  const [selectedVille, setSelectedVille] = useState('');
  const [selectedTypeBergerie, setSelectedTypeBergerie] = useState('');
  const [selectedBergerieId, setSelectedBergerieId] = useState('');
  const [selectedBergerieNom, setSelectedBergerieNom] = useState('');
  const [nombrePersonnesBergerie, setNombrePersonnesBergerie] = useState(0);
  
  // Stats du CR
  const [statutPresence, setStatutPresence] = useState('present');
  const [nbrePersCulte, setNbrePersCulte] = useState(0);
  const [nbreSortiesEvangelisation, setNbreSortiesEvangelisation] = useState(0);
  const [statsPriereMatin, setStatsPriereMatin] = useState(0);
  const [statsPriereMidi, setStatsPriereMidi] = useState(0);
  const [statsPriereSoir, setStatsPriereSoir] = useState(0);
  const [participationReunion, setParticipationReunion] = useState(0);
  const [commentaire, setCommentaire] = useState('');
  
  // Data
  const [villes, setVilles] = useState([]);
  const [bergeriesPromo, setBergeriesPromo] = useState([]);
  const [bergeriesDisciples, setBergeriesDisciples] = useState([]);
  const [comptesRendus, setComptesRendus] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadingBergeries, setLoadingBergeries] = useState(false);
  
  // Filtres historique
  const [filterVille, setFilterVille] = useState('');
  const [filterSemaine, setFilterSemaine] = useState('');
  const [filterType, setFilterType] = useState('');
  const [filterBergerie, setFilterBergerie] = useState('');
  const [filterStatut, setFilterStatut] = useState('');
  const [filterDate, setFilterDate] = useState('');

  // Charger les villes
  useEffect(() => {
    const fetchVilles = async () => {
      try {
        const response = await fetch(`${API_URL}/api/cities`);
        if (response.ok) {
          const data = await response.json();
          setVilles(data);
        }
      } catch (error) {
        console.error('Erreur chargement villes:', error);
      }
    };
    fetchVilles();
  }, []);

  // Charger les bergeries quand la ville change
  useEffect(() => {
    if (!selectedVille) {
      setBergeriesPromo([]);
      setBergeriesDisciples([]);
      return;
    }

    const fetchBergeries = async () => {
      setLoadingBergeries(true);
      try {
        // Charger bergeries promo (Stars)
        const promoResponse = await fetch(`${API_URL}/api/bergerie/list-public/${encodeURIComponent(selectedVille)}`);
        if (promoResponse.ok) {
          const promoData = await promoResponse.json();
          setBergeriesPromo(promoData);
        }

        // Charger bergeries disciples
        const disciplesResponse = await fetch(`${API_URL}/api/bergeries-disciples/list`);
        if (disciplesResponse.ok) {
          const disciplesData = await disciplesResponse.json();
          // Filtrer par ville
          const filteredDisciples = disciplesData.filter(b => b.ville === selectedVille);
          setBergeriesDisciples(filteredDisciples);
        }
      } catch (error) {
        console.error('Erreur chargement bergeries:', error);
      } finally {
        setLoadingBergeries(false);
      }
    };

    fetchBergeries();
  }, [selectedVille]);

  // Mettre à jour le nombre de personnes quand on sélectionne une bergerie
  useEffect(() => {
    if (!selectedBergerieId || !selectedTypeBergerie) {
      setNombrePersonnesBergerie(0);
      setSelectedBergerieNom('');
      return;
    }

    if (selectedTypeBergerie === 'bergerie_promo') {
      const bergerie = bergeriesPromo.find(b => b.id === selectedBergerieId || `${b.month_num}` === selectedBergerieId);
      if (bergerie) {
        setNombrePersonnesBergerie(bergerie.total_personnes || 0);
        setSelectedBergerieNom(bergerie.nom || bergerie.month_name || '');
      }
    } else if (selectedTypeBergerie === 'ex_groupe_disciples') {
      const bergerie = bergeriesDisciples.find(b => b.id === selectedBergerieId);
      if (bergerie) {
        // Compter les membres
        const totalMembres = bergerie.membres?.length || 0;
        setNombrePersonnesBergerie(totalMembres);
        setSelectedBergerieNom(bergerie.nom || '');
      }
    }
  }, [selectedBergerieId, selectedTypeBergerie, bergeriesPromo, bergeriesDisciples]);

  // Mettre à jour la semaine quand la date change
  useEffect(() => {
    if (dateCompteRendu) {
      setSemaine(getWeek(dateCompteRendu, { locale: fr }));
      setAnnee(getYear(dateCompteRendu));
    }
  }, [dateCompteRendu]);

  // Charger les comptes rendus
  const loadComptesRendus = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filterVille) params.append('ville', filterVille);
      if (filterSemaine) params.append('semaine', filterSemaine);
      if (filterType) params.append('type_bergerie', filterType);
      if (filterBergerie) params.append('bergerie_id', filterBergerie);
      if (filterStatut) params.append('statut_presence', filterStatut);
      if (filterDate) params.append('date_exact', filterDate);

      const response = await fetch(`${API_URL}/api/comptes-rendus/bergerie?${params.toString()}`);
      
      if (response.ok) {
        const data = await response.json();
        setComptesRendus(data);
      }
    } catch (error) {
      console.error('Erreur chargement CR:', error);
      toast.error('Erreur lors du chargement des comptes rendus');
    } finally {
      setLoading(false);
    }
  }, [filterVille, filterSemaine, filterType, filterBergerie, filterStatut, filterDate]);

  useEffect(() => {
    if (activeTab === 'historique') {
      loadComptesRendus();
    }
  }, [activeTab, loadComptesRendus]);

  // Générer les options de semaine (1-52)
  const semaines = Array.from({ length: 52 }, (_, i) => i + 1);

  // Enregistrer le compte rendu
  const handleSubmit = async () => {
    if (!selectedVille || !selectedTypeBergerie || !selectedBergerieId) {
      toast.error('Veuillez remplir tous les champs obligatoires');
      return;
    }

    setLoading(true);
    try {
      const data = {
        date_compte_rendu: format(dateCompteRendu, 'yyyy-MM-dd'),
        semaine,
        annee,
        ville: selectedVille,
        type_bergerie: selectedTypeBergerie,
        bergerie_id: selectedBergerieId,
        bergerie_nom: selectedBergerieNom,
        nombre_personnes_bergerie: nombrePersonnesBergerie,
        statut_presence: statutPresence,
        nbre_pers_culte: parseInt(nbrePersCulte) || 0,
        nbre_sorties_evangelisation: parseInt(nbreSortiesEvangelisation) || 0,
        stats_priere_matin: parseInt(statsPriereMatin) || 0,
        stats_priere_midi: parseInt(statsPriereMidi) || 0,
        stats_priere_soir: parseInt(statsPriereSoir) || 0,
        participation_reunion_bergerie: parseInt(participationReunion) || 0,
        commentaire
      };

      const response = await fetch(`${API_URL}/api/comptes-rendus/bergerie`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(data)
      });

      if (response.ok) {
        toast.success('Compte rendu enregistré avec succès !');
        resetForm();
      } else {
        const error = await response.json();
        toast.error(error.detail || 'Erreur lors de l\'enregistrement');
      }
    } catch (error) {
      console.error('Erreur:', error);
      toast.error('Erreur de connexion au serveur');
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setSelectedTypeBergerie('');
    setSelectedBergerieId('');
    setSelectedBergerieNom('');
    setNombrePersonnesBergerie(0);
    setStatutPresence('present');
    setNbrePersCulte(0);
    setNbreSortiesEvangelisation(0);
    setStatsPriereMatin(0);
    setStatsPriereMidi(0);
    setStatsPriereSoir(0);
    setParticipationReunion(0);
    setCommentaire('');
  };

  // Supprimer un compte rendu
  const handleDelete = async (crId) => {
    if (!window.confirm('Êtes-vous sûr de vouloir supprimer ce compte rendu ?')) return;

    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_URL}/api/comptes-rendus/bergerie/${crId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (response.ok) {
        toast.success('Compte rendu supprimé');
        loadComptesRendus();
      } else {
        toast.error('Erreur lors de la suppression');
      }
    } catch (error) {
      toast.error('Erreur lors de la suppression');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50 via-orange-50 to-yellow-50">
      <div className="container mx-auto px-4 py-6 max-w-4xl">
        {/* Header */}
        <div className="flex items-center gap-4 mb-6">
          <Button 
            variant="outline" 
            onClick={() => navigate('/bergeries-choix')}
            className="flex items-center gap-2"
          >
            <ArrowLeft className="h-4 w-4" />
            Retour
          </Button>
          <h1 className="text-2xl font-bold text-amber-800">
            📋 Comptes Rendus Bergerie
          </h1>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-2 mb-6">
            <TabsTrigger value="nouveau" className="flex items-center gap-2">
              <Plus className="h-4 w-4" />
              Nouveau CR
            </TabsTrigger>
            <TabsTrigger value="historique" className="flex items-center gap-2">
              <History className="h-4 w-4" />
              Historique
            </TabsTrigger>
          </TabsList>

          {/* Tab Nouveau CR */}
          <TabsContent value="nouveau">
            <Card className="border-amber-200">
              <CardHeader className="bg-gradient-to-r from-amber-100 to-orange-100">
                <CardTitle className="text-amber-800 flex items-center gap-2">
                  <Plus className="h-5 w-5" />
                  Nouveau Compte Rendu
                </CardTitle>
                <CardDescription>
                  Renseignez les statistiques hebdomadaires de la bergerie
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6 pt-6">
                {/* Date et Semaine */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Date du CR */}
                  <div className="space-y-2">
                    <Label className="font-semibold">Date du Compte Rendu</Label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          className={cn(
                            "w-full justify-start text-left font-normal",
                            !dateCompteRendu && "text-muted-foreground"
                          )}
                        >
                          <CalendarIcon className="mr-2 h-4 w-4" />
                          {dateCompteRendu ? format(dateCompteRendu, "PPP", { locale: fr }) : "Sélectionner"}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0">
                        <Calendar
                          mode="single"
                          selected={dateCompteRendu}
                          onSelect={setDateCompteRendu}
                          autoFocus
                          locale={fr}
                        />
                      </PopoverContent>
                    </Popover>
                  </div>

                  {/* Semaine */}
                  <div className="space-y-2">
                    <Label className="font-semibold">Semaine</Label>
                    <Select value={String(semaine)} onValueChange={(v) => setSemaine(parseInt(v))}>
                      <SelectTrigger>
                        <SelectValue placeholder="Semaine" />
                      </SelectTrigger>
                      <SelectContent>
                        {semaines.map(s => (
                          <SelectItem key={s} value={String(s)}>Semaine {s}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Année */}
                  <div className="space-y-2">
                    <Label className="font-semibold">Année</Label>
                    <Select value={String(annee)} onValueChange={(v) => setAnnee(parseInt(v))}>
                      <SelectTrigger>
                        <SelectValue placeholder="Année" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="2024">2024</SelectItem>
                        <SelectItem value="2025">2025</SelectItem>
                        <SelectItem value="2026">2026</SelectItem>
                        <SelectItem value="2027">2027</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Sélection Ville et Bergerie */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Ville */}
                  <div className="space-y-2">
                    <Label className="font-semibold">Ville *</Label>
                    <Select value={selectedVille} onValueChange={setSelectedVille}>
                      <SelectTrigger>
                        <SelectValue placeholder="Sélectionner une ville" />
                      </SelectTrigger>
                      <SelectContent>
                        {villes.map(v => (
                          <SelectItem key={v.name} value={v.name}>{v.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Type de Bergerie */}
                  <div className="space-y-2">
                    <Label className="font-semibold">Type de Bergerie *</Label>
                    <Select 
                      value={selectedTypeBergerie} 
                      onValueChange={(v) => {
                        setSelectedTypeBergerie(v);
                        setSelectedBergerieId('');
                      }}
                      disabled={!selectedVille}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="bergerie_promo">Bergerie Promo</SelectItem>
                        <SelectItem value="ex_groupe_disciples">Ex Groupe Disciples</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Bergerie */}
                  <div className="space-y-2">
                    <Label className="font-semibold">Bergerie *</Label>
                    <Select 
                      value={selectedBergerieId} 
                      onValueChange={setSelectedBergerieId}
                      disabled={!selectedTypeBergerie || loadingBergeries}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder={loadingBergeries ? "Chargement..." : "Sélectionner"} />
                      </SelectTrigger>
                      <SelectContent>
                        {selectedTypeBergerie === 'bergerie_promo' && bergeriesPromo.map(b => (
                          <SelectItem key={b.id || b.month_num} value={b.id || String(b.month_num)}>
                            {b.nom || b.month_name}
                          </SelectItem>
                        ))}
                        {selectedTypeBergerie === 'ex_groupe_disciples' && bergeriesDisciples.map(b => (
                          <SelectItem key={b.id} value={b.id}>
                            {b.nom}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Info Bergerie */}
                {selectedBergerieId && (
                  <div className="bg-gradient-to-r from-amber-100 to-orange-100 p-4 rounded-xl border border-amber-200">
                    <div className="flex items-center justify-between flex-wrap gap-3">
                      <div>
                        <p className="font-semibold text-amber-800">{selectedBergerieNom}</p>
                        <p className="text-sm text-amber-600">{selectedTypeBergerie === 'bergerie_promo' ? 'Bergerie Promo' : 'Ex Groupe Disciples'}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-3xl font-bold text-amber-700">{nombrePersonnesBergerie}</p>
                        <p className="text-sm text-amber-600">personnes</p>
                      </div>
                    </div>
                    
                    {/* Statut Présence */}
                    <div className="mt-4 flex items-center justify-center gap-4">
                      <Label className="font-semibold text-amber-800">Statut :</Label>
                      <div className="flex flex-wrap gap-2">
                        <Button 
                          type="button"
                          variant={statutPresence === 'present' ? 'default' : 'outline'}
                          className={`${statutPresence === 'present' ? 'bg-green-600 hover:bg-green-700' : 'border-green-300 text-green-700 hover:bg-green-50'}`}
                          onClick={() => setStatutPresence('present')}
                        >
                          ✓ Présent
                        </Button>
                        <Button 
                          type="button"
                          variant={statutPresence === 'absent' ? 'default' : 'outline'}
                          className={`${statutPresence === 'absent' ? 'bg-red-600 hover:bg-red-700' : 'border-red-300 text-red-700 hover:bg-red-50'}`}
                          onClick={() => setStatutPresence('absent')}
                        >
                          ✗ Absent
                        </Button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Stats - Afficher uniquement si présent */}
                {statutPresence === 'present' && selectedBergerieId && (
                <div className="border-t pt-6">
                  <h3 className="font-bold text-lg text-amber-800 mb-4 flex items-center gap-2">
                    <Church className="h-5 w-5" />
                    Statistiques de la Semaine
                  </h3>
                  
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                    {/* Nbre au culte */}
                    <div className="space-y-2">
                      <Label className="flex items-center gap-2">
                        <Church className="h-4 w-4 text-purple-600" />
                        Nbre de pers. au culte
                      </Label>
                      <Input 
                        type="number" 
                        min="0"
                        value={nbrePersCulte}
                        onChange={(e) => setNbrePersCulte(e.target.value)}
                        className="border-purple-200 focus:border-purple-400"
                      />
                    </div>

                    {/* Sorties évangélisation */}
                    <div className="space-y-2">
                      <Label className="flex items-center gap-2">
                        <Heart className="h-4 w-4 text-red-500" />
                        Sorties évangélisation
                      </Label>
                      <Input 
                        type="number" 
                        min="0"
                        value={nbreSortiesEvangelisation}
                        onChange={(e) => setNbreSortiesEvangelisation(e.target.value)}
                        className="border-red-200 focus:border-red-400"
                      />
                    </div>

                    {/* Participation réunion */}
                    <div className="space-y-2">
                      <Label className="flex items-center gap-2">
                        <Users className="h-4 w-4 text-blue-600" />
                        Participation réunion
                      </Label>
                      <Input 
                        type="number" 
                        min="0"
                        value={participationReunion}
                        onChange={(e) => setParticipationReunion(e.target.value)}
                        className="border-blue-200 focus:border-blue-400"
                      />
                    </div>
                  </div>

                  {/* Stats Prière */}
                  <div className="mt-4">
                    <Label className="font-semibold mb-2 block">Stats Prière</Label>
                    <div className="grid grid-cols-3 gap-4">
                      <div className="space-y-2">
                        <Label className="flex items-center gap-2 text-sm">
                          <Sun className="h-4 w-4 text-yellow-500" />
                          Matin
                        </Label>
                        <Input 
                          type="number" 
                          min="0"
                          value={statsPriereMatin}
                          onChange={(e) => setStatsPriereMatin(e.target.value)}
                          className="border-yellow-200 focus:border-yellow-400"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label className="flex items-center gap-2 text-sm">
                          <CloudSun className="h-4 w-4 text-orange-500" />
                          Midi
                        </Label>
                        <Input 
                          type="number" 
                          min="0"
                          value={statsPriereMidi}
                          onChange={(e) => setStatsPriereMidi(e.target.value)}
                          className="border-orange-200 focus:border-orange-400"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label className="flex items-center gap-2 text-sm">
                          <Moon className="h-4 w-4 text-indigo-500" />
                          Soir
                        </Label>
                        <Input 
                          type="number" 
                          min="0"
                          value={statsPriereSoir}
                          onChange={(e) => setStatsPriereSoir(e.target.value)}
                          className="border-indigo-200 focus:border-indigo-400"
                        />
                      </div>
                    </div>
                  </div>
                </div>
                )}

                {/* Commentaire */}
                <div className="space-y-2">
                  <Label className="flex items-center gap-2 font-semibold">
                    <MessageSquare className="h-4 w-4" />
                    Commentaire
                  </Label>
                  <Textarea 
                    placeholder="Notes, observations, points de prière..."
                    value={commentaire}
                    onChange={(e) => setCommentaire(e.target.value)}
                    rows={4}
                    className="border-amber-200 focus:border-amber-400"
                  />
                </div>

                {/* Bouton Enregistrer */}
                <Button 
                  onClick={handleSubmit}
                  disabled={loading || !selectedVille || !selectedTypeBergerie || !selectedBergerieId}
                  className="w-full bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white py-6 text-lg"
                >
                  {loading ? (
                    <div className="flex items-center gap-2">
                      <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                      Enregistrement...
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <Save className="h-5 w-5" />
                      Enregistrer le Compte Rendu
                    </div>
                  )}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Tab Historique */}
          <TabsContent value="historique">
            <Card className="border-amber-200">
              <CardHeader className="bg-gradient-to-r from-amber-100 to-orange-100">
                <CardTitle className="text-amber-800 flex items-center gap-2">
                  <History className="h-5 w-5" />
                  Historique des Comptes Rendus
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-6">
                {/* Filtres */}
                <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-6">
                  <div className="space-y-1">
                    <Label className="text-xs flex items-center gap-1">
                      <Filter className="h-3 w-3" />
                      Date
                    </Label>
                    <Input
                      type="date"
                      value={filterDate}
                      onChange={(e) => setFilterDate(e.target.value)}
                      className="h-9 text-sm"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs">Ville</Label>
                    <Select value={filterVille || "all"} onValueChange={(v) => setFilterVille(v === "all" ? "" : v)}>
                      <SelectTrigger className="h-9 text-sm">
                        <SelectValue placeholder="Toutes" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Toutes</SelectItem>
                        {villes.map(v => (
                          <SelectItem key={v.name} value={v.name}>{v.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs">Type</Label>
                    <Select value={filterType || "all"} onValueChange={(v) => setFilterType(v === "all" ? "" : v)}>
                      <SelectTrigger className="h-9 text-sm">
                        <SelectValue placeholder="Tous" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Tous</SelectItem>
                        <SelectItem value="bergerie_promo">Bergerie Promo</SelectItem>
                        <SelectItem value="ex_groupe_disciples">Ex Groupe Disciples</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs">Statut</Label>
                    <Select value={filterStatut || "all"} onValueChange={(v) => setFilterStatut(v === "all" ? "" : v)}>
                      <SelectTrigger className="h-9 text-sm">
                        <SelectValue placeholder="Tous" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Tous</SelectItem>
                        <SelectItem value="present">✓ Présent</SelectItem>
                        <SelectItem value="absent">✗ Absent</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex items-end gap-2">
                    <Button 
                      variant="outline" 
                      onClick={loadComptesRendus}
                      className="flex-1 h-9 text-sm"
                    >
                      <Filter className="h-3 w-3 mr-1" />
                      Filtrer
                    </Button>
                    <Button 
                      variant="ghost" 
                      onClick={() => { setFilterDate(''); setFilterVille(''); setFilterType(''); setFilterStatut(''); }}
                      className="h-9 px-2"
                      title="Réinitialiser"
                    >
                      ✕
                    </Button>
                  </div>
                </div>

                {/* Liste des CR */}
                {loading ? (
                  <div className="flex justify-center py-12">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-amber-600"></div>
                  </div>
                ) : comptesRendus.length === 0 ? (
                  <div className="text-center py-12 text-gray-500">
                    <History className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>Aucun compte rendu trouvé</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {/* En-tête tableau */}
                    <div className="hidden md:grid md:grid-cols-12 gap-2 px-3 py-2 bg-amber-100 rounded-lg text-xs font-semibold text-amber-800">
                      <div className="col-span-2">Date</div>
                      <div className="col-span-3">Bergerie</div>
                      <div className="col-span-1 text-center">Statut</div>
                      <div className="col-span-1 text-center">Culte</div>
                      <div className="col-span-1 text-center">Évang.</div>
                      <div className="col-span-1 text-center">Réunion</div>
                      <div className="col-span-2">Commentaire</div>
                      <div className="col-span-1"></div>
                    </div>
                    
                    {comptesRendus.map(cr => (
                      <Card key={cr.id} className={`border ${cr.statut_presence === 'absent' ? 'border-red-200 bg-red-50/50' : 'border-green-200 bg-green-50/30'}`}>
                        <CardContent className="p-3">
                          <div className="md:grid md:grid-cols-12 gap-2 items-center">
                            {/* Date */}
                            <div className="col-span-2">
                              <p className="font-semibold text-sm">{new Date(cr.date_compte_rendu).toLocaleDateString('fr-FR')}</p>
                              <p className="text-xs text-gray-500">S{cr.semaine}</p>
                            </div>
                            
                            {/* Bergerie */}
                            <div className="col-span-3">
                              <p className="font-medium text-sm truncate" title={cr.bergerie_nom}>{cr.bergerie_nom}</p>
                              <p className="text-xs text-gray-500">{cr.nombre_personnes_bergerie} pers.</p>
                            </div>
                            
                            {/* Statut */}
                            <div className="col-span-1 text-center">
                              {cr.statut_presence === 'absent' ? (
                                <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-red-100 text-red-700">✗ Absent</span>
                              ) : (
                                <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-700">✓ Présent</span>
                              )}
                            </div>
                            
                            {/* Stats */}
                            <div className="col-span-1 text-center text-sm">{cr.nbre_pers_culte || '-'}</div>
                            <div className="col-span-1 text-center text-sm">{cr.nbre_sorties_evangelisation || '-'}</div>
                            <div className="col-span-1 text-center text-sm">{cr.participation_reunion_bergerie || '-'}</div>
                            
                            {/* Commentaire */}
                            <div className="col-span-2">
                              <p className="text-xs text-gray-600 truncate" title={cr.commentaire}>{cr.commentaire || '-'}</p>
                            </div>
                            
                            {/* Actions */}
                            <div className="col-span-1 flex justify-end">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleDelete(cr.id)}
                                className="text-red-500 hover:text-red-700 h-7 w-7 p-0"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default ComptesRendusBergeriePage;
