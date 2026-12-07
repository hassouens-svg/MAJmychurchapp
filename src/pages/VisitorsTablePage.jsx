import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { getVisitors, getUser, deleteVisitor, addPresence, updateVisitor, getReferentFidelisation } from '../utils/api';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Textarea } from '../components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '../components/ui/alert-dialog';
import { Checkbox } from '../components/ui/checkbox';
import { Trash2, Filter, X, Pencil, TrendingUp, RefreshCw, Eye, Share2, CheckSquare, Square } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../components/ui/dialog';
import { toast } from 'sonner';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, Cell } from 'recharts';

const VisitorsTablePage = () => {
  const navigate = useNavigate();
  const user = getUser();
  const [visitors, setVisitors] = useState([]);
  const [filteredVisitors, setFilteredVisitors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedVisitor, setSelectedVisitor] = useState(null);
  
  // Edit presence modal state
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editingVisitor, setEditingVisitor] = useState(null);
  const [editPresence, setEditPresence] = useState(null); // true, false, or null
  const [editComment, setEditComment] = useState('');
  
  // Edit visitor info modal state
  const [editVisitorDialogOpen, setEditVisitorDialogOpen] = useState(false);
  const [visitorToEdit, setVisitorToEdit] = useState(null);
  
  // Filters
  const [filters, setFilters] = useState({
    date: '',
    presence: 'all', // present, absent, all
    category: 'all', // Nouveau Arrivant, Nouveau Converti, De Passage, all
    status: 'actif', // actif, arrete, all
    search: '',
    promo: 'all', // filter by promo
    city: 'all' // NEW: filter by city for super_admin and pasteur
  });

  // Liste des villes disponibles
  const [cities, setCities] = useState([]);

  // Fidélisation state
  const [tauxFidelisation, setTauxFidelisation] = useState(0);
  const [uniquePromos, setUniquePromos] = useState([]);
  const [fidelisationData, setFidelisationData] = useState(null);
  const [loadingFidelisation, setLoadingFidelisation] = useState(false);
  
  // État pour la fiche contact détaillée
  const [detailDialogOpen, setDetailDialogOpen] = useState(false);
  const [selectedVisitorDetail, setSelectedVisitorDetail] = useState(null);
  
  // État pour la sélection multiple et le partage
  const [selectedVisitorIds, setSelectedVisitorIds] = useState([]);
  const [selectMode, setSelectMode] = useState(false);

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }
    loadVisitors();
    
    // Charger les villes pour super_admin et pasteur
    if (['super_admin', 'pasteur'].includes(user?.role)) {
      const loadCities = async () => {
        try {
          const response = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/cities`);
          if (response.ok) {
            const data = await response.json();
            setCities(data);
          }
        } catch (error) {
          console.error('Erreur chargement villes:', error);
        }
      };
      loadCities();
    }
  }, []);

  useEffect(() => {
    applyFilters();
  }, [visitors, filters]);

  // Recalculate fidelisation rate when data or date filter changes
  useEffect(() => {
    if (fidelisationData) {
      const rate = calculateFidelisationRate();
      setTauxFidelisation(rate);
      console.log('📊 Taux de fidélisation recalculé:', rate);
    }
  }, [fidelisationData, filters.date]);

  const loadFidelisationData = async () => {
    if (loadingFidelisation) return;
    
    console.log('🔄 Loading fidelisation data...');
    try {
      setLoadingFidelisation(true);
      const data = await getReferentFidelisation();
      console.log('📊 Fidelisation data received:', data);
      
      if (data && data.weekly_rates) {
        setFidelisationData(data);
        console.log('✅ Fidelisation data set in state');
      } else {
        console.warn('⚠️ No weekly_rates in data:', data);
      }
    } catch (error) {
      console.log('Error in VisitorsTablePage.loadFidelisationData');
      console.error('❌ Erreur chargement fidélisation:', error);
    } finally {
      setLoadingFidelisation(false);
    }
  };

  // Calculer le taux de fidélisation en fonction de la date sélectionnée
  const calculateFidelisationRate = () => {
    // Si on filtre par promo, utiliser le taux calculé à partir des visiteurs filtrés
    if (filters.promo !== 'all') {
      return tauxFidelisation;
    }

    if (!fidelisationData) return 0;

    // Si une date est sélectionnée, calculer pour cette semaine uniquement
    if (filters.date) {
      const selectedDate = new Date(filters.date);
      const weekNumber = getWeekNumber(filters.date);
      
      const weekData = fidelisationData.weekly_rates?.find(w => w.week === weekNumber);
      return weekData ? weekData.rate : 0;
    }

    // Sinon, retourner la moyenne mensuelle globale
    return fidelisationData.monthly_average || 0;
  };

  // Obtenir les données du graphique filtrées par date ET par promo
  const getChartData = () => {
    if (!fidelisationData || !fidelisationData.weekly_rates) return [];

    // Si on filtre par promo, recalculer les données à partir des visiteurs filtrés
    if (filters.promo !== 'all') {
      // Calculer les données hebdomadaires pour les visiteurs de cette promo uniquement
      const promoVisitors = visitors.filter(v => {
        if (!v.assigned_month) return false;
        const parts = v.assigned_month.split('-');
        const month = parts.length === 2 ? parts[1] : null;
        return month === filters.promo && !v.tracking_stopped;
      });

      if (promoVisitors.length === 0) return [];

      // Grouper les présences par semaine
      const weeklyData = {};
      promoVisitors.forEach(visitor => {
        const allPresences = [
          ...(visitor.presences_dimanche || []),
          ...(visitor.presences_jeudi || [])
        ];
        
        allPresences.forEach(presence => {
          if (presence.date) {
            const weekNum = getWeekNumber(presence.date);
            if (!weeklyData[weekNum]) {
              weeklyData[weekNum] = { present: 0, total: 0 };
            }
            weeklyData[weekNum].total++;
            if (presence.present === true) {
              weeklyData[weekNum].present++;
            }
          }
        });
      });

      // Convertir en format de graphique
      const chartData = Object.entries(weeklyData).map(([week, data]) => ({
        week: parseInt(week),
        rate: data.total > 0 ? Math.round((data.present / data.total) * 100) : 0
      })).sort((a, b) => a.week - b.week);

      // Si une date spécifique est sélectionnée
      if (filters.date) {
        const weekNumber = getWeekNumber(filters.date);
        const weekData = chartData.find(w => w.week === weekNumber);
        return weekData ? [weekData] : [];
      }

      return chartData;
    }

    // Sinon, utiliser les données globales
    // Si une date est sélectionnée, ne montrer que cette semaine
    if (filters.date) {
      const weekNumber = getWeekNumber(filters.date);
      const weekData = fidelisationData.weekly_rates.find(w => w.week === weekNumber);
      return weekData ? [weekData] : [];
    }

    // Sinon, montrer toutes les 52 semaines
    return fidelisationData.weekly_rates;
  };

  const getWeekNumber = (dateStr) => {
    // Use ISO week number calculation to match backend
    const date = new Date(dateStr);
    // Set to nearest Thursday (current date + 4 - current day number) to get ISO week
    const dayNum = date.getDay() || 7; // Sunday = 7 instead of 0
    date.setDate(date.getDate() + 4 - dayNum);
    // Get first day of year
    const yearStart = new Date(date.getFullYear(), 0, 1);
    // Calculate full weeks to nearest Thursday
    const weekNo = Math.ceil((((date - yearStart) / 86400000) + 1) / 7);
    return weekNo;
  };

  const loadVisitors = async () => {
    try {
      // Include stopped visitors if filter allows it
      const includeStopped = filters.status === 'arrete' || filters.status === 'all';
      const data = await getVisitors(includeStopped);
      setVisitors(data);
      
      // Load fidelisation data after visitors - always refresh to get latest presences
      setTimeout(() => loadFidelisationData(), 500);
    } catch (error) {
      console.log('Error in VisitorsTablePage.loadVisitors');
      toast.error('Erreur lors du chargement des nouveaux arrivants et nouveaux convertis');
    } finally {
      setLoading(false);
    }
  };

  const applyFilters = () => {
    let filtered = [...visitors];

    // Extract unique months from assigned_month (show only month part, e.g., "11" from "2025-11")
    const uniqueMonths = [...new Set(visitors.map(v => {
      if (!v.assigned_month) return null;
      const parts = v.assigned_month.split('-');
      return parts.length === 2 ? parts[1] : null; // Extract month part only
    }).filter(Boolean))];
    setUniquePromos(uniqueMonths);

    // Filter by status
    if (filters.status === 'actif') {
      filtered = filtered.filter(v => !v.tracking_stopped);
    } else if (filters.status === 'arrete') {
      filtered = filtered.filter(v => v.tracking_stopped);
    }

    // Filter by city (for super_admin and pasteur only)
    if (filters.city !== 'all') {
      filtered = filtered.filter(v => v.city === filters.city);
    }

    // Filter by promo (month only)
    if (filters.promo !== 'all') {
      filtered = filtered.filter(v => {
        if (!v.assigned_month) return false;
        const parts = v.assigned_month.split('-');
        const month = parts.length === 2 ? parts[1] : null;
        return month === filters.promo;
      });
    }

    // Filter by category
    if (filters.category !== 'all') {
      filtered = filtered.filter(v => v.types.includes(filters.category));
    }

    // Filter by search (name)
    if (filters.search) {
      const searchLower = filters.search.toLowerCase();
      filtered = filtered.filter(v => 
        v.firstname.toLowerCase().includes(searchLower) ||
        v.lastname.toLowerCase().includes(searchLower)
      );
    }

    // Filter by date and presence
    if (filters.date) {
      filtered = filtered.map(v => {
        // Combiner toutes les présences
        const allPresences = [
          ...(v.presences_dimanche || []),
          ...(v.presences_jeudi || [])
        ];

        const presenceOnDate = allPresences.find(p => p.date === filters.date);
        
        if (filters.presence === 'present') {
          // Inclure si présent coché OU si commentaire existe (même sans cocher)
          return presenceOnDate && (presenceOnDate.present === true || (presenceOnDate.commentaire && presenceOnDate.present === null)) ? v : null;
        } else if (filters.presence === 'absent') {
          return presenceOnDate && presenceOnDate.present === false ? v : null;
        }
        return v;
      }).filter(v => v !== null);
    }

    setFilteredVisitors(filtered);
    calculateFidelisation(filtered);
  };

  const calculateFidelisation = (visitorsList) => {
    if (visitorsList.length === 0) {
      setTauxFidelisation(0);
      return;
    }

    let totalPresences = 0;
    let totalMembers = visitorsList.length;

    visitorsList.forEach(visitor => {
      const allPresences = [
        ...(visitor.presences_dimanche || []),
        ...(visitor.presences_jeudi || [])
      ];
      // Count only present (not absent)
      const presentCount = allPresences.filter(p => p.present === true).length;
      totalPresences += presentCount;
    });

    // Average presences per member
    const avgPresencesPerMember = totalMembers > 0 ? totalPresences / totalMembers : 0;
    // Assume 8 expected presences per month (2 per week * 4 weeks)
    const expectedPresences = 8;
    const taux = Math.round((avgPresencesPerMember / expectedPresences) * 100);
    
    setTauxFidelisation(Math.min(taux, 100)); // Cap at 100%
  };

  const handleDeleteVisitor = async () => {
    try {
      await deleteVisitor(selectedVisitor.id);
      toast.success('Visiteur supprimé avec succès');
      setDeleteDialogOpen(false);
      loadVisitors();
    } catch (error) {
      console.log('Error in VisitorsTablePage.handleDeleteVisitor');
      toast.error(error.response?.data?.detail || 'Erreur lors de la suppression');
    }
  };

  const resetFilters = () => {
    setFilters({
      date: '',
      presence: 'all',
      category: 'all',
      status: 'actif',
      search: '',
      promo: 'all',
      city: 'all'
    });
  };

  const getPresenceInfoForDate = (visitor, date) => {
    if (!date) return { present: null, absent: null, commentaire: '-' };
    
    // Combiner toutes les présences
    const allPresences = [
      ...(visitor.presences_dimanche || []),
      ...(visitor.presences_jeudi || [])
    ];
    
    const presence = allPresences.find(p => p.date === date);
    
    if (!presence) {
      return { present: null, absent: null, commentaire: '-' };
    }
    
    return {
      present: presence.present === true ? '✅' : null,
      absent: presence.present === false ? '❌' : null,
      commentaire: presence.commentaire || '-'
    };
  };

  // Ouvrir la fiche contact détaillée
  const openDetailDialog = (visitor) => {
    setSelectedVisitorDetail(visitor);
    setDetailDialogOpen(true);
  };

  // Toggle sélection d'un visiteur
  const toggleSelectVisitor = (visitorId) => {
    setSelectedVisitorIds(prev => 
      prev.includes(visitorId) 
        ? prev.filter(id => id !== visitorId)
        : [...prev, visitorId]
    );
  };

  // Sélectionner/désélectionner tout
  const toggleSelectAll = () => {
    if (selectedVisitorIds.length === filteredVisitors.length) {
      setSelectedVisitorIds([]);
    } else {
      setSelectedVisitorIds(filteredVisitors.map(v => v.id));
    }
  };

  // Générer le texte de la fiche contact pour partage
  const generateContactText = (visitor) => {
    const lines = [
      `📋 FICHE CONTACT - ${visitor.firstname} ${visitor.lastname}`,
      `━━━━━━━━━━━━━━━━━━━━━`,
      `👤 Nom: ${visitor.lastname}`,
      `👤 Prénom: ${visitor.firstname}`,
      visitor.email ? `📧 Email: ${visitor.email}` : '',
      visitor.phone ? `📱 Téléphone: ${visitor.phone}` : '',
      visitor.age ? `🎂 Âge: ${visitor.age} ans` : '',
      visitor.date_arrivee ? `📅 Date d'arrivée: ${new Date(visitor.date_arrivee).toLocaleDateString('fr-FR')}` : '',
      visitor.canal ? `📣 Canal: ${visitor.canal}` : '',
      visitor.types?.length ? `📌 Catégories: ${visitor.types.join(', ')}` : '',
      visitor.comment ? `💬 Commentaire: ${visitor.comment}` : '',
      visitor.city ? `📍 Ville: ${visitor.city}` : '',
      visitor.assigned_bergerie ? `🏠 Bergerie: ${visitor.assigned_bergerie}` : '',
      `━━━━━━━━━━━━━━━━━━━━━`,
      `🔗 ICC - Impact Centre Chrétien`
    ].filter(Boolean);
    return lines.join('\n');
  };

  // Partager une fiche contact
  const shareContact = async (visitor) => {
    const text = generateContactText(visitor);
    
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Fiche Contact - ${visitor.firstname} ${visitor.lastname}`,
          text: text
        });
        toast.success('Partage réussi !');
      } catch (error) {
        if (error.name !== 'AbortError') {
          // Fallback: copier dans le presse-papier
          await navigator.clipboard.writeText(text);
          toast.success('Fiche copiée dans le presse-papier !');
        }
      }
    } else {
      // Fallback: copier dans le presse-papier
      await navigator.clipboard.writeText(text);
      toast.success('Fiche copiée dans le presse-papier !');
    }
  };

  // Partager plusieurs fiches contacts
  const shareSelectedContacts = async () => {
    if (selectedVisitorIds.length === 0) {
      toast.error('Sélectionnez au moins un contact');
      return;
    }

    const selectedVisitors = filteredVisitors.filter(v => selectedVisitorIds.includes(v.id));
    const allTexts = selectedVisitors.map(v => generateContactText(v)).join('\n\n');
    
    const header = `📋 FICHES CONTACTS (${selectedVisitors.length} personnes)\n${'═'.repeat(40)}\n\n`;
    const fullText = header + allTexts;

    if (navigator.share) {
      try {
        await navigator.share({
          title: `Fiches Contacts - ${selectedVisitors.length} personnes`,
          text: fullText
        });
        toast.success('Partage réussi !');
        setSelectedVisitorIds([]);
        setSelectMode(false);
      } catch (error) {
        if (error.name !== 'AbortError') {
          await navigator.clipboard.writeText(fullText);
          toast.success('Fiches copiées dans le presse-papier !');
        }
      }
    } else {
      await navigator.clipboard.writeText(fullText);
      toast.success('Fiches copiées dans le presse-papier !');
    }
  };

  const handleEditPresence = (visitor) => {
    const presenceInfo = getPresenceInfoForDate(visitor, filters.date);
    setEditingVisitor(visitor);
    
    // Déterminer la présence actuelle (true, false, ou null)
    if (presenceInfo.present === '✅') {
      setEditPresence(true);
    } else if (presenceInfo.absent === '❌') {
      setEditPresence(false);
    } else {
      setEditPresence(null);
    }
    
    setEditComment(presenceInfo.commentaire === '-' ? '' : presenceInfo.commentaire);
    setEditDialogOpen(true);
  };

  const handleEditVisitorInfo = (visitor) => {
    setVisitorToEdit({...visitor});
    setEditVisitorDialogOpen(true);
  };

  const handleSaveVisitorEdit = async () => {
    if (!visitorToEdit) return;

    try {
      const updateData = {
        firstname: visitorToEdit.firstname,
        lastname: visitorToEdit.lastname,
        phone: visitorToEdit.phone,
        email: visitorToEdit.email || null,
        city: visitorToEdit.city,
        type: visitorToEdit.type,
        formation_pcnc: visitorToEdit.formation_pcnc || false,
        formation_au_coeur_bible: visitorToEdit.formation_au_coeur_bible || false,
        formation_star: visitorToEdit.formation_star || false
      };

      await updateVisitor(visitorToEdit.id, updateData);
      toast.success('Informations mises à jour avec succès');
      setEditVisitorDialogOpen(false);
      loadVisitors();
    } catch (error) {
      console.log('Error in VisitorsTablePage.handleSaveVisitorEdit');
      toast.error('Erreur lors de la mise à jour');
    }
  };

  const handleSavePresenceEdit = async () => {
    if (!editingVisitor || !filters.date) {
      toast.error('Erreur: Aucune date sélectionnée');
      return;
    }

    if (editPresence === null) {
      toast.error('Veuillez sélectionner Présent ou Absent');
      return;
    }

    try {
      await addPresence(
        editingVisitor.id,
        filters.date,
        editPresence,
        'dimanche',
        editComment || null
      );
      
      toast.success('Présence mise à jour avec succès');
      setEditDialogOpen(false);
      loadVisitors();
    } catch (error) {
      console.log('Error in VisitorsTablePage.handleSavePresenceEdit');
      toast.error('Erreur lors de la mise à jour');
      console.error(error);
    }
  };

  if (loading) {
    return (
      <Layout>
        <div className="flex justify-center items-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="space-y-6">
        {/* Navigation rapide pour mobile - TOUJOURS visible sur mobile */}
        <div className="flex overflow-x-auto gap-2 pb-2 -mx-4 px-4 md:hidden bg-white sticky top-0 z-50 pt-2 border-b">
          <Button 
            variant="outline" 
            size="sm"
            className="flex-shrink-0"
            onClick={() => navigate('/dashboard')}
          >
            Dashboard
          </Button>
          <Button 
            variant="outline" 
            size="sm"
            className="flex-shrink-0"
            onClick={() => navigate('/visitors')}
          >
            Nouveaux
          </Button>
          <Button 
            variant="default" 
            size="sm"
            className="flex-shrink-0 bg-indigo-600"
            onClick={() => navigate('/visitors-table')}
          >
            Vue Tableau
          </Button>
          <Button 
            variant="outline" 
            size="sm"
            className="flex-shrink-0"
            onClick={() => navigate('/suivi-disciples')}
          >
            Disciples
          </Button>
          <Button 
            variant="outline" 
            size="sm"
            className="flex-shrink-0 bg-green-50 text-green-700 border-green-200"
            onClick={() => navigate('/reproduction')}
          >
            Reproduction
          </Button>
        </div>

        <div className="flex justify-between items-center flex-wrap gap-3">
          <div>
            <h2 className="text-3xl font-bold text-gray-900">Nouveaux Arrivants - Vue Tableau</h2>
            <p className="text-gray-500 mt-1">
              {filteredVisitors.length} nouveaux arrivants et nouveaux convertis(s) 
              {user.role === 'referent' && ` - Mois: ${user.assigned_month}`}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {!selectMode ? (
              <Button 
                variant="outline" 
                onClick={() => setSelectMode(true)}
                className="flex items-center gap-2"
              >
                <CheckSquare className="h-4 w-4" />
                Sélectionner
              </Button>
            ) : (
              <Button 
                variant="outline" 
                onClick={() => { setSelectMode(false); setSelectedVisitorIds([]); }}
              >
                Annuler sélection
              </Button>
            )}
          </div>
        </div>

        {/* KPI Fidélisation */}
        <Card className="bg-gradient-to-r from-green-500 to-emerald-600 text-white">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div className="flex-1">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-green-100 text-sm font-medium">Taux de Fidélisation</p>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      loadFidelisationData();
                      toast.success('Données actualisées');
                    }}
                    className="text-white hover:bg-white/20 h-8"
                    title="Actualiser les données"
                  >
                    <RefreshCw className="h-4 w-4" />
                  </Button>
                </div>
                <h3 className="text-4xl font-bold mt-2">
                  {fidelisationData ? `${calculateFidelisationRate().toFixed(1)}%` : '0.0%'}
                </h3>
                <p className="text-green-100 text-sm mt-1">
                  {filters.promo !== 'all'
                    ? `Bergerie ${filters.promo}`
                    : filters.date 
                      ? `Semaine du ${filters.date}` 
                      : 'Moyenne globale (toutes les semaines)'
                  }
                </p>
                <p className="text-green-50 text-xs mt-1">
                  Calcul pondéré: Dimanche x2, Jeudi x1
                </p>
              </div>
              <div className="text-6xl opacity-20">
                <TrendingUp className="h-16 w-16" />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Filters */}
        <Card>
          <CardHeader>
            <div className="flex justify-between items-center flex-wrap gap-3">
              <CardTitle className="flex items-center">
                <Filter className="h-5 w-5 mr-2" />
                Filtres
              </CardTitle>
              <Button onClick={resetFilters} variant="outline" size="sm">
                <X className="h-4 w-4 mr-2" />
                Réinitialiser
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4">
              {/* City Filter - Only for super_admin and pasteur */}
              {['super_admin', 'pasteur'].includes(user?.role) && (
                <div className="space-y-2">
                  <Label>Ville</Label>
                  <Select value={filters.city} onValueChange={(value) => setFilters({...filters, city: value})}>
                    <SelectTrigger>
                      <SelectValue placeholder="Toutes les villes" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Toutes les villes</SelectItem>
                      {cities.map(city => (
                        <SelectItem key={city.name || city} value={city.name || city}>
                          {city.name || city}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              
              {/* Search */}
              <div className="space-y-2">
                <Label>Recherche</Label>
                <Input
                  placeholder="Nom..."
                  value={filters.search}
                  onChange={(e) => setFilters({...filters, search: e.target.value})}
                />
              </div>

              {/* Bergerie Filter */}
              <div className="space-y-2">
                <Label>Bergerie</Label>
                <Select value={filters.promo} onValueChange={(value) => setFilters({...filters, promo: value})}>
                  <SelectTrigger>
                    <SelectValue placeholder="Toutes" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Toutes les bergeries</SelectItem>
                    {uniquePromos.map(promo => (
                      <SelectItem key={promo} value={promo}>
                        Bergerie {promo}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Status */}
              <div className="space-y-2">
                <Label>Statut</Label>
                <Select value={filters.status} onValueChange={(value) => setFilters({...filters, status: value})}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="actif">Actifs</SelectItem>
                    <SelectItem value="arrete">Arrêtés</SelectItem>
                    <SelectItem value="all">Tous</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Category */}
              <div className="space-y-2">
                <Label>Catégorie</Label>
                <Select value={filters.category} onValueChange={(value) => setFilters({...filters, category: value})}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tous</SelectItem>
                    <SelectItem value="Nouveau Arrivant">Nouveau Arrivant</SelectItem>
                    <SelectItem value="Nouveau Converti">Nouveau Converti</SelectItem>
                    <SelectItem value="De Passage">De Passage</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Date */}
              <div className="space-y-2">
                <Label>Date</Label>
                <Input
                  type="date"
                  value={filters.date}
                  onChange={(e) => setFilters({...filters, date: e.target.value})}
                />
              </div>

              {/* Presence */}
              <div className="space-y-2">
                <Label>Présence</Label>
                <Select value={filters.presence} onValueChange={(value) => setFilters({...filters, presence: value})}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tous</SelectItem>
                    <SelectItem value="present">Présents</SelectItem>
                    <SelectItem value="absent">Absents</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Toolbar pour sélection */}
        {selectMode && (
          <Card className="mb-4 bg-indigo-50 border-indigo-200">
            <CardContent className="py-3 flex items-center justify-between">
              <div className="flex items-center gap-4">
                <span className="text-sm font-medium text-indigo-700">
                  {selectedVisitorIds.length} sélectionné(s)
                </span>
                <Button variant="ghost" size="sm" onClick={toggleSelectAll} className="text-indigo-600">
                  {selectedVisitorIds.length === filteredVisitors.length ? 'Tout désélectionner' : 'Tout sélectionner'}
                </Button>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button onClick={shareSelectedContacts} className="bg-indigo-600 hover:bg-indigo-700">
                  <Share2 className="h-4 w-4 mr-2" />
                  Partager ({selectedVisitorIds.length})
                </Button>
                <Button variant="outline" onClick={() => { setSelectMode(false); setSelectedVisitorIds([]); }}>
                  Annuler
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Table */}
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 border-b">
                  <tr>
                    {selectMode && (
                      <th className="px-3 py-3 text-center w-10">
                        <Checkbox 
                          checked={selectedVisitorIds.length === filteredVisitors.length && filteredVisitors.length > 0}
                          onCheckedChange={toggleSelectAll}
                        />
                      </th>
                    )}
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Promo</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Nom</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Prénom</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Catégorie</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Canal d'arrivée</th>
                    {filters.date && (
                      <>
                        <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase">Présent</th>
                        <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase">Absent</th>
                      </>
                    )}
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Commentaire</th>
                    <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {filteredVisitors.length === 0 ? (
                    <tr>
                      <td colSpan={selectMode ? 10 : 9} className="px-4 py-8 text-center text-gray-500">
                        Aucun nouveaux arrivants et nouveaux convertis trouvé
                      </td>
                    </tr>
                  ) : (
                    filteredVisitors.map((visitor) => {
                      const presenceInfo = getPresenceInfoForDate(visitor, filters.date);
                      const isSelected = selectedVisitorIds.includes(visitor.id);
                      return (
                        <tr key={visitor.id} className={`hover:bg-gray-50 ${isSelected ? 'bg-indigo-50' : ''}`}>
                          {selectMode && (
                            <td className="px-3 py-3 text-center">
                              <Checkbox 
                                checked={isSelected}
                                onCheckedChange={() => toggleSelectVisitor(visitor.id)}
                              />
                            </td>
                          )}
                          <td className="px-4 py-3 text-sm">
                            <span className="px-2 py-1 bg-indigo-100 text-indigo-700 rounded text-xs font-medium">
                              {visitor.assigned_month || '-'}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-sm font-medium">{visitor.lastname}</td>
                          <td className="px-4 py-3 text-sm">
                            <div className="flex items-center gap-2">
                              <span>{visitor.firstname}</span>
                              {visitor.ejp && (
                                <span className="px-2 py-0.5 bg-purple-600 text-white rounded-full text-xs font-bold">
                                  EJP
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-sm">
                            {visitor.types.join(', ')}
                          </td>
                          <td className="px-4 py-3 text-sm">{visitor.arrival_channel}</td>
                          {filters.date && (
                            <>
                              <td className="px-4 py-3 text-center text-lg">
                                {presenceInfo.present || '-'}
                              </td>
                              <td className="px-4 py-3 text-center text-lg">
                                {presenceInfo.absent || '-'}
                              </td>
                            </>
                          )}
                          <td className="px-4 py-3 text-sm">
                            <span className={presenceInfo.commentaire !== '-' ? 'text-gray-700 italic' : 'text-gray-400'}>
                              {presenceInfo.commentaire}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-center">
                            <div className="flex justify-center space-x-1">
                              <Button
                                onClick={() => openDetailDialog(visitor)}
                                variant="outline"
                                size="sm"
                                className="text-indigo-600 hover:text-indigo-700"
                                title="Voir la fiche"
                              >
                                <Eye className="h-4 w-4" />
                              </Button>
                              <Button
                                onClick={() => shareContact(visitor)}
                                variant="outline"
                                size="sm"
                                className="text-green-600 hover:text-green-700"
                                title="Partager"
                              >
                                <Share2 className="h-4 w-4" />
                              </Button>
                              {['promotions', 'accueil', 'admin', 'super_admin'].includes(user.role) && (
                                <Button
                                  onClick={() => handleEditVisitorInfo(visitor)}
                                  variant="outline"
                                  size="sm"
                                  className="text-amber-600 hover:text-amber-700"
                                  title="Modifier"
                                >
                                  <Pencil className="h-4 w-4" />
                                </Button>
                              )}
                              {filters.date && (
                                <Button
                                  onClick={() => handleEditPresence(visitor)}
                                  variant="outline"
                                  size="sm"
                                  className="text-blue-600 hover:text-blue-700"
                                  title="Modifier la présence"
                                >
                                  <Pencil className="h-4 w-4" />
                                </Button>
                              )}
                              {['super_admin', 'responsable_eglise', 'admin', 'referent'].includes(user.role) && (
                                <Button
                                  onClick={() => {
                                    setSelectedVisitor(visitor);
                                    setDeleteDialogOpen(true);
                                  }}
                                  variant="destructive"
                                  size="sm"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* Fidelisation Chart */}
        <Card className="mt-6">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-indigo-600" />
                {filters.date 
                  ? `Fidélisation - Semaine du ${filters.date}${filters.promo !== 'all' ? ` (Promo ${filters.promo})` : ''}` 
                  : filters.promo !== 'all'
                    ? `Taux de Fidélisation - Promo ${filters.promo}`
                    : 'Taux de Fidélisation par Semaine (52 semaines)'}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {loadingFidelisation ? (
                <div className="flex justify-center items-center h-64">
                  <div className="text-gray-500">Chargement des données de fidélisation...</div>
                </div>
              ) : fidelisationData && fidelisationData.weekly_rates && fidelisationData.weekly_rates.length > 0 ? (
                <div>
                  <div className="mb-4 grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div className="bg-blue-50 p-4 rounded-lg">
                      <p className="text-sm text-gray-600">Total Visiteurs {filters.promo !== 'all' && '(filtrés)'}</p>
                      <p className="text-2xl font-bold text-blue-600">
                        {filters.promo !== 'all' ? filteredVisitors.length : fidelisationData.total_visitors}
                      </p>
                    </div>
                    <div className="bg-green-50 p-4 rounded-lg">
                      <p className="text-sm text-gray-600">Visiteurs Actifs</p>
                      <p className="text-2xl font-bold text-green-600">
                        {filters.promo !== 'all' 
                          ? filteredVisitors.filter(v => !v.tracking_stopped).length 
                          : fidelisationData.total_visitors_actifs}
                      </p>
                    </div>
                    <div className="bg-purple-50 p-4 rounded-lg">
                      <p className="text-sm text-gray-600">Nouveaux Arrivants</p>
                      <p className="text-2xl font-bold text-purple-600">
                        {filters.promo !== 'all' 
                          ? filteredVisitors.filter(v => v.types?.includes('Nouveau Arrivant')).length 
                          : fidelisationData.total_na}
                      </p>
                    </div>
                    <div className="bg-orange-50 p-4 rounded-lg">
                      <p className="text-sm text-gray-600">Nouveaux Convertis</p>
                      <p className="text-2xl font-bold text-orange-600">
                        {filters.promo !== 'all' 
                          ? filteredVisitors.filter(v => v.types?.includes('Nouveau Converti')).length 
                          : fidelisationData.total_nc}
                      </p>
                    </div>
                  </div>
                  <div className="h-96 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={getChartData()}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis 
                          dataKey="week" 
                          label={{ value: 'Semaine', position: 'insideBottom', offset: -5 }}
                        />
                        <YAxis 
                          label={{ value: 'Taux de Fidélisation (%)', angle: -90, position: 'insideLeft' }}
                          domain={[0, 100]}
                        />
                        <Tooltip 
                          formatter={(value) => `${value}%`}
                          labelFormatter={(label) => `Semaine ${label}`}
                        />
                        <Legend />
                        <Bar 
                          dataKey="rate" 
                          fill="#4f46e5"
                          name="Taux de Fidélisation"
                          radius={[8, 8, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="mt-4 text-center">
                    {!filters.date && (
                      <p className="text-sm text-gray-600">
                        {filters.promo !== 'all' 
                          ? `Moyenne bergerie ${filters.promo}: `
                          : 'Moyenne globale: '}
                        <span className="font-bold text-indigo-600 text-lg">
                          {filters.promo !== 'all' 
                            ? `${tauxFidelisation}%`
                            : `${fidelisationData.monthly_average}%`}
                        </span>
                      </p>
                    )}
                    <p className="text-xs text-gray-500 mt-1">
                      {getChartData().length === 1 
                        ? `1 semaine affichée` 
                        : `${getChartData().length} semaines affichées`}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col justify-center items-center h-64 space-y-4">
                  <div className="text-gray-500 text-center">
                    <p className="font-medium text-lg">Aucune donnée de fidélisation disponible</p>
                    <p className="text-sm mt-2 text-gray-400">
                      {fidelisationData 
                        ? "Pas de données de présences pour calculer la fidélisation"
                        : "Les données n'ont pas pu être chargées"}
                    </p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

        {/* Edit Presence Dialog */}
        <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Modifier la présence</DialogTitle>
            </DialogHeader>
            {editingVisitor && (
              <div className="space-y-4">
                <div>
                  <p className="font-medium">{editingVisitor.firstname} {editingVisitor.lastname}</p>
                  <p className="text-sm text-gray-500">Date: {filters.date}</p>
                </div>

                <div className="space-y-3">
                  <Label>Présence</Label>
                  <div className="flex space-x-4">
                    <button
                      type="button"
                      onClick={() => setEditPresence(true)}
                      className={`px-4 py-2 rounded border-2 flex items-center space-x-2 transition-colors ${
                        editPresence === true
                          ? 'bg-green-500 border-green-600 text-white'
                          : 'bg-white border-gray-300 text-gray-700 hover:border-green-400'
                      }`}
                    >
                      <span className="text-lg">✓</span>
                      <span>Présent</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditPresence(false)}
                      className={`px-4 py-2 rounded border-2 flex items-center space-x-2 transition-colors ${
                        editPresence === false
                          ? 'bg-red-500 border-red-600 text-white'
                          : 'bg-white border-gray-300 text-gray-700 hover:border-red-400'
                      }`}
                    >
                      <span className="text-lg">✗</span>
                      <span>Absent</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Commentaire</Label>
                  <Textarea
                    value={editComment}
                    onChange={(e) => setEditComment(e.target.value)}
                    placeholder="Ajouter un commentaire..."
                    rows={3}
                  />
                </div>
              </div>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setEditDialogOpen(false)}>
                Annuler
              </Button>
              <Button onClick={handleSavePresenceEdit} className="bg-indigo-600 hover:bg-indigo-700">
                Enregistrer
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Delete Confirmation */}
        <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Confirmer la suppression</AlertDialogTitle>
              <AlertDialogDescription>
                Êtes-vous sûr de vouloir supprimer {selectedVisitor?.firstname} {selectedVisitor?.lastname} ?
                Cette action est irréversible.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Annuler</AlertDialogCancel>
              <AlertDialogAction onClick={handleDeleteVisitor} className="bg-red-600 hover:bg-red-700">
                Supprimer
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Edit Visitor Info Dialog */}
        <Dialog open={editVisitorDialogOpen} onOpenChange={setEditVisitorDialogOpen}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Modifier les informations du visiteur</DialogTitle>
            </DialogHeader>
            {visitorToEdit && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Nom *</Label>
                    <Input
                      value={visitorToEdit.lastname}
                      onChange={(e) => setVisitorToEdit({...visitorToEdit, lastname: e.target.value})}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Prénom *</Label>
                    <Input
                      value={visitorToEdit.firstname}
                      onChange={(e) => setVisitorToEdit({...visitorToEdit, firstname: e.target.value})}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Téléphone *</Label>
                  <Input
                    value={visitorToEdit.phone}
                    onChange={(e) => setVisitorToEdit({...visitorToEdit, phone: e.target.value})}
                    placeholder="+33..."
                  />
                </div>

                <div className="space-y-2">
                  <Label>Email (optionnel)</Label>
                  <Input
                    type="email"
                    value={visitorToEdit.email || ''}
                    onChange={(e) => setVisitorToEdit({...visitorToEdit, email: e.target.value})}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Ville *</Label>
                  <Input
                    value={visitorToEdit.city}
                    onChange={(e) => setVisitorToEdit({...visitorToEdit, city: e.target.value})}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Type de visiteur *</Label>
                  <Select 
                    value={visitorToEdit.type} 
                    onValueChange={(value) => setVisitorToEdit({...visitorToEdit, type: value})}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Nouveau Arrivant">Nouveau Arrivant</SelectItem>
                      <SelectItem value="Nouveau Converti">Nouveau Converti</SelectItem>
                      <SelectItem value="De Passage">De Passage</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-3 pt-4 border-t">
                  <Label>Formations complétées</Label>
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="formation_pcnc"
                      checked={visitorToEdit.formation_pcnc || false}
                      onCheckedChange={(checked) => setVisitorToEdit({...visitorToEdit, formation_pcnc: checked})}
                    />
                    <label htmlFor="formation_pcnc" className="text-sm cursor-pointer">
                      Formation PCNC
                    </label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="formation_au_coeur_bible"
                      checked={visitorToEdit.formation_au_coeur_bible || false}
                      onCheckedChange={(checked) => setVisitorToEdit({...visitorToEdit, formation_au_coeur_bible: checked})}
                    />
                    <label htmlFor="formation_au_coeur_bible" className="text-sm cursor-pointer">
                      Formation Au Cœur de la Bible
                    </label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="formation_star"
                      checked={visitorToEdit.formation_star || false}
                      onCheckedChange={(checked) => setVisitorToEdit({...visitorToEdit, formation_star: checked})}
                    />
                    <label htmlFor="formation_star" className="text-sm cursor-pointer">
                      Formation STAR
                    </label>
                  </div>
                  <div className="flex items-center space-x-2 pt-2 border-t">
                    <Checkbox
                      id="ejp"
                      checked={visitorToEdit.ejp || false}
                      onCheckedChange={(checked) => setVisitorToEdit({...visitorToEdit, ejp: checked})}
                    />
                    <label htmlFor="ejp" className="text-sm cursor-pointer font-medium text-purple-900">
                      Église des Jeunes Prodiges (EJP)
                    </label>
                  </div>
                </div>
              </div>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setEditVisitorDialogOpen(false)}>
                Annuler
              </Button>
              <Button onClick={handleSaveVisitorEdit}>
                Enregistrer
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Dialog Fiche Contact Détaillée */}
        <Dialog open={detailDialogOpen} onOpenChange={setDetailDialogOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Eye className="h-5 w-5 text-indigo-600" />
                Fiche Contact
              </DialogTitle>
            </DialogHeader>
            {selectedVisitorDetail && (
              <div className="space-y-4">
                {/* Nom et prénom */}
                <div className="text-center border-b pb-4">
                  <h3 className="text-2xl font-bold text-gray-900">
                    {selectedVisitorDetail.firstname} {selectedVisitorDetail.lastname}
                  </h3>
                  {selectedVisitorDetail.assigned_month && (
                    <span className="inline-block mt-2 px-3 py-1 bg-indigo-100 text-indigo-700 rounded-full text-sm">
                      Promo {selectedVisitorDetail.assigned_month}
                    </span>
                  )}
                </div>

                {/* Informations */}
                <div className="space-y-3">
                  {selectedVisitorDetail.email && (
                    <div className="flex items-center gap-3">
                      <span className="text-lg">📧</span>
                      <div>
                        <p className="text-xs text-gray-500">Email</p>
                        <p className="font-medium">{selectedVisitorDetail.email}</p>
                      </div>
                    </div>
                  )}
                  {selectedVisitorDetail.phone && (
                    <div className="flex items-center gap-3">
                      <span className="text-lg">📱</span>
                      <div>
                        <p className="text-xs text-gray-500">Téléphone</p>
                        <p className="font-medium">{selectedVisitorDetail.phone}</p>
                      </div>
                    </div>
                  )}
                  {selectedVisitorDetail.age && (
                    <div className="flex items-center gap-3">
                      <span className="text-lg">🎂</span>
                      <div>
                        <p className="text-xs text-gray-500">Âge</p>
                        <p className="font-medium">{selectedVisitorDetail.age} ans</p>
                      </div>
                    </div>
                  )}
                  {selectedVisitorDetail.date_arrivee && (
                    <div className="flex items-center gap-3">
                      <span className="text-lg">📅</span>
                      <div>
                        <p className="text-xs text-gray-500">Date d'arrivée</p>
                        <p className="font-medium">{new Date(selectedVisitorDetail.date_arrivee).toLocaleDateString('fr-FR')}</p>
                      </div>
                    </div>
                  )}
                  {selectedVisitorDetail.canal && (
                    <div className="flex items-center gap-3">
                      <span className="text-lg">📣</span>
                      <div>
                        <p className="text-xs text-gray-500">Canal d'arrivée</p>
                        <p className="font-medium">{selectedVisitorDetail.canal}</p>
                      </div>
                    </div>
                  )}
                  {selectedVisitorDetail.types?.length > 0 && (
                    <div className="flex items-center gap-3">
                      <span className="text-lg">📌</span>
                      <div>
                        <p className="text-xs text-gray-500">Catégories</p>
                        <p className="font-medium">{selectedVisitorDetail.types.join(', ')}</p>
                      </div>
                    </div>
                  )}
                  {selectedVisitorDetail.city && (
                    <div className="flex items-center gap-3">
                      <span className="text-lg">📍</span>
                      <div>
                        <p className="text-xs text-gray-500">Ville</p>
                        <p className="font-medium">{selectedVisitorDetail.city}</p>
                      </div>
                    </div>
                  )}
                  {selectedVisitorDetail.assigned_bergerie && (
                    <div className="flex items-center gap-3">
                      <span className="text-lg">🏠</span>
                      <div>
                        <p className="text-xs text-gray-500">Bergerie</p>
                        <p className="font-medium">{selectedVisitorDetail.assigned_bergerie}</p>
                      </div>
                    </div>
                  )}
                  {selectedVisitorDetail.comment && (
                    <div className="flex items-start gap-3">
                      <span className="text-lg">💬</span>
                      <div>
                        <p className="text-xs text-gray-500">Commentaire</p>
                        <p className="font-medium text-gray-700">{selectedVisitorDetail.comment}</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
            <DialogFooter className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => setDetailDialogOpen(false)}>
                Fermer
              </Button>
              <Button 
                onClick={() => selectedVisitorDetail && shareContact(selectedVisitorDetail)}
                className="bg-indigo-600 hover:bg-indigo-700"
              >
                <Share2 className="h-4 w-4 mr-2" />
                Partager
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
};

export default VisitorsTablePage;
