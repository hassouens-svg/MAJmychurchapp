import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useCities } from '../contexts/CitiesContext';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { 
  getPromotionsDetailed, 
  getVisitorsTable, 
  getFIDetailed, 
  getMembresTable,
  getPresencesDimanche,
  getCulteStatsSummary,
  getUser,
  getFamillesImpact,
  getMembresFI,
  getPresencesFI,
  getAgeDistribution,
  getArrivalChannelDistribution,
  migratePresences,
  getStatsPasteur,
  getDeletedVisitors
} from '../utils/api';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../components/ui/dialog';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '../components/ui/collapsible';
import * as XLSX from 'xlsx';
import { 
  Users, 
  MapPin, 
  TrendingUp, 
  Percent, 
  BarChart3, 
  UserPlus, 
  Building2,
  Heart,
  Calendar,
  Filter,
  Download,
  UserCheck,
  UserX,
  Trash2,
  ChevronDown,
  ChevronUp,
  GraduationCap,
  Home,
  ExternalLink
} from 'lucide-react';
import { toast } from 'sonner';
import DepartmentAlert from '../components/DepartmentAlert';
import FIDashboardEmbed from '../components/FIDashboardEmbed';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell
} from 'recharts';

const DashboardSuperAdminCompletPage = () => {
  const navigate = useNavigate();
  const user = getUser();
  
  // Redirect if not authenticated
  useEffect(() => {
    if (!user) {
      navigate('/login');
    }
  }, [user, navigate]);
  
  // Check permissions - Pasteur a les mêmes droits que Super Admin
  const canEdit = ['super_admin', 'pasteur', 'responsable_eglise'].includes(user?.role);
  const isReadOnly = false; // Pasteur n'est plus en lecture seule
  const isResponsableEglise = user?.role === 'responsable_eglise';
  
  // Fonction Export CSV
  const exportToCSV = (data, filename) => {
    if (!data || data.length === 0) {
      toast.error('Aucune donnée à exporter');
      return;
    }
    
    const headers = Object.keys(data[0]);
    const csvContent = [
      headers.join(','),
      ...data.map(row => headers.map(key => {
        const value = row[key];
        // Échapper les virgules et guillemets
        if (typeof value === 'string' && (value.includes(',') || value.includes('"'))) {
          return `"${value.replace(/"/g, '""')}"`;
        }
        return value || '';
      }).join(','))
    ].join('\n');
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `${filename}_${new Date().toISOString().slice(0,10)}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('Export réussi !');
  };
  
  const [selectedView, setSelectedView] = useState('promotions'); // 'promotions' or 'fi' or 'presences' or 'cultes'
  const [selectedPromoFilter, setSelectedPromoFilter] = useState('all'); // Filter for "Fidélisation par Promo" table
  const [selectedCity, setSelectedCity] = useState(() => {
    // Pour responsable_eglise, forcer sa ville
    if (user?.role === 'responsable_eglise') {
      return user.city;
    }
    // Récupérer la ville sélectionnée depuis localStorage
    const savedCity = localStorage.getItem('selected_city_view');
    return savedCity || 'all';
  });
  const [selectedMonth, setSelectedMonth] = useState('all'); // Filtre Mois (1-12)
  const [selectedYear, setSelectedYear] = useState('all'); // Filtre Année (2024-2030)
  const [selectedPromo, setSelectedPromo] = useState('all'); // Filtre Promo pour tableau visiteurs
  const [loading, setLoading] = useState(true);
  
  // Data states
  // Use shared cities from Context - NO MORE DUPLICATE getCities() CALLS
  const { cities } = useCities();
  const [ageDistribution, setAgeDistribution] = useState([]);
  const [arrivalChannelDist, setArrivalChannelDist] = useState([]);
  const [promosData, setPromosData] = useState(null);
  const [visitorsTable, setVisitorsTable] = useState([]);
  const [fiData, setFiData] = useState(null);
  const [membresTable, setMembresTable] = useState([]);
  const [presencesDimancheData, setPresencesDimancheData] = useState(null);
  const [culteStatsData, setCulteStatsData] = useState(null);
  const [evangelisationStats, setEvangelisationStats] = useState(null);
  const [deletedVisitorsCount, setDeletedVisitorsCount] = useState(0);
  
  // Filters for tables
  const [visitorsFilter, setVisitorsFilter] = useState('');
  const [membresFilter, setMembresFilter] = useState('');
  
  // Filters for presences dimanche
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  
  // KPIs FI par date
  const [selectedDateFI, setSelectedDateFI] = useState('');
  const [kpisFI, setKpisFI] = useState(null);
  
  // Filters for culte stats
  const [culteTypeFilter, setCulteTypeFilter] = useState('all');
  const [fideleTypeFilter, setFideleTypeFilter] = useState('all');
  
  // NEW: Collapsible state for tables
  const [isPersonnesRecuesOpen, setIsPersonnesRecuesOpen] = useState(false);
  
  // NEW: Modal for suivis arrêtés
  const [showSuivisArretesModal, setShowSuivisArretesModal] = useState(false);
  const [suivisArretesList, setSuivisArretesList] = useState([]);
  const [loadingSuivisArretes, setLoadingSuivisArretes] = useState(false);
  
  // NEW: Stats disciples (from bergeries global stats)
  const [disciplesStats, setDisciplesStats] = useState(null);
  
  // NEW: Liste des bergeries par type
  const [bergeriesList, setBergeriesList] = useState([]);
  const [isBergeriesListOpen, setIsBergeriesListOpen] = useState(false);
  
  // Use refs to prevent race conditions
  const abortControllerRef = useRef(null);
  const loadingTimeoutRef = useRef(null);
  // Cities now loaded from Context - no need for local loading

  const loadData = useCallback(async () => {
    // Cancel any pending requests
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    
    // Clear any pending loading timeout
    if (loadingTimeoutRef.current) {
      clearTimeout(loadingTimeoutRef.current);
    }
    
    // Create new abort controller
    abortControllerRef.current = new AbortController();
    
    setLoading(true);
    
    try {
      if (selectedView === 'promotions') {
        await loadPromotionsData();
      } else if (selectedView === 'fi') {
        await loadFIData();
      } else if (selectedView === 'presences') {
        await loadPresencesDimancheData();
      } else if (selectedView === 'cultes') {
        // Redirection automatique vers la page de gestion des statistiques de culte
        localStorage.setItem('culte_stats_filter_city', selectedCity);
        navigate('/culte-stats');
        return;
      }
    } catch (error) {
      if (error.name === 'AbortError') {
        console.log('Request cancelled');
        return;
      }
      console.error('Error loading data:', error);
      toast.error('Erreur lors du chargement');
    } finally {
      // Set loading to false immediately, the timeout was causing issues
      setLoading(false);
    }
  }, [selectedView, selectedCity, selectedMonth, selectedYear]);

  useEffect(() => {
    if (!user || !['super_admin', 'pasteur', 'responsable_eglise'].includes(user.role)) {
      navigate('/dashboard');
      return;
    }
    
    loadData();
    
    // Load disciples stats and bergeries list when viewing bergeries
    if (selectedView === 'promotions') {
      loadDisciplesStats();
      loadBergeriesList();
    }
    
    // Cleanup function
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      if (loadingTimeoutRef.current) {
        clearTimeout(loadingTimeoutRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedView, selectedCity, selectedMonth, selectedYear, startDate, endDate]); // FIXED: Removed loadData to break circular dependency

  const loadPromotionsData = async () => {
    try {
      // Pass filters directly to backend
      const cityFilter = selectedCity !== 'all' ? selectedCity : null;
      const monthFilter = selectedMonth !== 'all' ? selectedMonth : null;
      const yearFilter = selectedYear !== 'all' ? selectedYear : null;
      
      // Load all data with proper error handling for each
      const results = await Promise.allSettled([
        getAgeDistribution(cityFilter, monthFilter, yearFilter),
        getArrivalChannelDistribution(cityFilter, monthFilter, yearFilter),
        getPromotionsDetailed(cityFilter, monthFilter, yearFilter),
        getVisitorsTable(cityFilter),
        getDeletedVisitors()
      ]);
      
      // Process results
      if (results[0].status === 'fulfilled') {
        setAgeDistribution(results[0].value || []);
      } else {
        console.error('Error loading age distribution:', results[0].reason);
        setAgeDistribution([]);
      }
      
      if (results[1].status === 'fulfilled') {
        setArrivalChannelDist(results[1].value || []);
      } else {
        console.error('Error loading arrival channel:', results[1].reason);
        setArrivalChannelDist([]);
      }
      
      if (results[2].status === 'fulfilled') {
        setPromosData(results[2].value);
      } else {
        console.error('Error loading promos:', results[2].reason);
        setPromosData(null);
      }
      
      if (results[3].status === 'fulfilled') {
        let filteredVisitors = results[3].value || [];
        
        // Filtrer les visiteurs par mois/année si sélectionnés côté frontend (pour le tableau)
        if (selectedMonth !== 'all' || selectedYear !== 'all') {
          filteredVisitors = filteredVisitors.filter(v => {
            const assignedMonth = v.assigned_month; // Format: "2025-01"
            if (!assignedMonth) return false;
            
            // Assurer que c'est une string
            const monthStr = String(assignedMonth);
            const [year, month] = monthStr.split('-');
            
            const monthMatch = selectedMonth === 'all' || month === selectedMonth;
            const yearMatch = selectedYear === 'all' || year === selectedYear;
            
            return monthMatch && yearMatch;
          });
        }
        
        setVisitorsTable(filteredVisitors);
      } else {
        console.error('Error loading visitors:', results[3].reason);
        setVisitorsTable([]);
      }
      
      // Load deleted visitors count
      if (results[4].status === 'fulfilled') {
        const deletedVisitors = results[4].value || [];
        setDeletedVisitorsCount(deletedVisitors.length);
      } else {
        console.error('Error loading deleted visitors:', results[4].reason);
        setDeletedVisitorsCount(0);
      }
    } catch (error) {
      console.error('Error loading promotions:', error);
      // Set default empty values to prevent undefined errors
      setAgeDistribution([]);
      setArrivalChannelDist([]);
      setPromosData(null);
      setVisitorsTable([]);
      setDeletedVisitorsCount(0);
    }
  };

  const loadFIData = async (dateFilter = null) => {
    try {
      // Filtrer par ville si une ville spécifique est sélectionnée
      const cityFilter = selectedCity !== 'all' ? selectedCity : null;
      const yearFilter = selectedYear !== 'all' ? parseInt(selectedYear) : null;
      const monthFilter = selectedMonth !== 'all' ? parseInt(selectedMonth) : null;
      
      console.log(`🔄 loadFIData appelé avec dateFilter: ${dateFilter}, cityFilter: ${cityFilter}`);
      
      const results = await Promise.allSettled([
        getFIDetailed(cityFilter, dateFilter || selectedDateFI),
        getMembresTable(cityFilter),
        getStatsPasteur(yearFilter, monthFilter)
      ]);
      
      if (results[0].status === 'fulfilled') {
        console.log('✅ FI data loaded:', results[0].value);
        setFiData(results[0].value);
      } else {
        console.error('❌ Error loading FI detailed:', results[0].reason);
        setFiData(null);
      }
      
      if (results[1].status === 'fulfilled') {
        setMembresTable(results[1].value || []);
      } else {
        console.error('Error loading membres:', results[1].reason);
        setMembresTable([]);
      }
      
      if (results[2].status === 'fulfilled') {
        console.log('✅ Stats pasteur loaded:', results[2].value);
        setEvangelisationStats(results[2].value);
      } else {
        console.error('❌ Error loading stats pasteur:', results[2].reason);
        setEvangelisationStats(null);
      }
    } catch (error) {
      console.error('Error loading FI:', error);
      setFiData(null);
      setMembresTable([]);
      setEvangelisationStats(null);
    }
  };

  // NEW: Load disciples stats from discipolat/stats-global
  const loadDisciplesStats = async () => {
    try {
      const cityFilter = selectedCity !== 'all' ? selectedCity : null;
      const params = new URLSearchParams();
      if (cityFilter) params.append('ville', cityFilter);
      
      const url = `${import.meta.env.VITE_BACKEND_URL}/api/discipolat/stats-global${params.toString() ? '?' + params.toString() : ''}`;
      const response = await fetch(url);
      if (response.ok) {
        const data = await response.json();
        setDisciplesStats(data);
      }
    } catch (error) {
      console.error('Error loading disciples stats:', error);
    }
  };

  // NEW: Load bergeries list
  const loadBergeriesList = async () => {
    try {
      const cityFilter = selectedCity !== 'all' ? selectedCity : null;
      if (!cityFilter) {
        // Charger pour toutes les villes - aggreger
        const response = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/cities`);
        if (response.ok) {
          const cities = await response.json();
          let allBergeries = [];
          for (const city of cities) {
            const bergResponse = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/bergerie/list-public/${encodeURIComponent(city.name)}`);
            if (bergResponse.ok) {
              const bergData = await bergResponse.json();
              allBergeries = [...allBergeries, ...bergData.map(b => ({...b, ville: city.name}))];
            }
          }
          setBergeriesList(allBergeries);
        }
      } else {
        const url = `${import.meta.env.VITE_BACKEND_URL}/api/bergerie/list-public/${encodeURIComponent(cityFilter)}`;
        const response = await fetch(url);
        if (response.ok) {
          const data = await response.json();
          setBergeriesList(data.map(b => ({...b, ville: cityFilter})));
        }
      }
    } catch (error) {
      console.error('Error loading bergeries list:', error);
    }
  };

  // NEW: Load suivis arrêtés list
  const loadSuivisArretes = async () => {
    setLoadingSuivisArretes(true);
    try {
      const cityFilter = selectedCity !== 'all' ? selectedCity : null;
      const params = new URLSearchParams();
      if (cityFilter) params.append('ville', cityFilter);
      params.append('statut', 'suivi_arrete');
      
      const url = `${import.meta.env.VITE_BACKEND_URL}/api/visitors?${params.toString()}`;
      const response = await fetch(url);
      if (response.ok) {
        const data = await response.json();
        setSuivisArretesList(data);
      }
    } catch (error) {
      console.error('Error loading suivis arrêtés:', error);
    } finally {
      setLoadingSuivisArretes(false);
    }
  };

  // Handle click on "Suivis Arrêtés" card
  const handleSuivisArretesClick = () => {
    loadSuivisArretes();
    setShowSuivisArretesModal(true);
  };

  const loadPresencesDimancheData = async () => {
    try {
      // Filtrer par ville si une ville spécifique est sélectionnée
      const cityFilter = selectedCity !== 'all' ? selectedCity : null;
      const data = await getPresencesDimanche(
        startDate || null, 
        endDate || null, 
        selectedCity !== 'all' ? selectedCity : null
      );
      setPresencesDimancheData(data);
    } catch (error) {
      console.error('Error loading presences dimanche:', error);
    }
  };

  const loadCulteStatsData = async () => {
    try {
      const data = await getCulteStatsSummary(
        selectedCity !== 'all' ? selectedCity : null,
        startDate || null,
        endDate || null
      );
      setCulteStatsData(data || { summary: [], global_stats: { total_dimanches: 0, avg_fideles_per_dimanche: 0, avg_stars_per_dimanche: 0, avg_total_per_dimanche: 0 } });
    } catch (error) {
      console.error('Error loading culte stats:', error);
      setCulteStatsData({ summary: [], global_stats: { total_dimanches: 0, avg_fideles_per_dimanche: 0, avg_stars_per_dimanche: 0, avg_total_per_dimanche: 0 } });
    }
  };

  const loadFIKPIsByDate = async (date) => {
    try {
      const ville = selectedCity !== 'all' ? selectedCity : null;
      
      // Charger toutes les FIs de la ville
      const fisData = await getFamillesImpact(ville);
      
      let allMembres = [];
      let allPresences = [];
      let fiDetailsForTable = []; // Pour le tableau

      for (const fi of fisData) {
        try {
          const membres = await getMembresFI(fi.id);
          const presences = await getPresencesFI(fi.id, date);
          
          allMembres = [...allMembres, ...membres];
          allPresences = [...allPresences, ...presences];
          
          // Calculer les stats pour chaque FI individuellement pour le tableau
          const fiMembresCount = membres.length;
          const fiPresents = presences.filter(p => p.present === true).length;
          const fiFidelisation = fiMembresCount > 0 ? (fiPresents / fiMembresCount) * 100 : 0;
          
          fiDetailsForTable.push({
            fi_id: fi.id,
            fi_nom: fi.nom || fi.name,
            ville: fi.ville,
            secteur_id: fi.secteur_id,
            total_membres: fiMembresCount,
            total_presences: fiPresents,
            fidelisation: Math.round(fiFidelisation * 10) / 10 // Arrondi à 1 décimale
          });
        } catch (error) {
          console.error(`Erreur chargement FI ${fi.name}:`, error);
        }
      }

      const totalMembres = allMembres.length;
      const presents = allPresences.filter(p => p.present === true).length;
      const absents = allPresences.filter(p => p.present === false).length;

      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
      const nouveaux = allMembres.filter(m => {
        const dateAjout = new Date(m.date_ajout);
        return dateAjout >= sevenDaysAgo;
      }).length;

      const tauxFidelisation = totalMembres > 0 ? (presents / totalMembres) * 100 : 0;

      setKpisFI({
        totalMembres,
        presents,
        absents,
        nouveaux,
        tauxFidelisation: tauxFidelisation.toFixed(1)
      });
      
      // Mettre à jour aussi fiData avec les données calculées pour le tableau
      if (fiData) {
        setFiData({
          ...fiData,
          fi_fidelisation: fiDetailsForTable
        });
      }

    } catch (error) {
      console.error('Erreur calcul KPIs FI:', error);
    }
  };

  // Filter data by city
  const filterByCity = (data, cityField = 'city') => {
    if (selectedCity === 'all') return data;
    return data.filter(item => item[cityField] === selectedCity);
  };

  // Handle migration of presences
  const handleMigratePresences = async () => {
    const confirmMigration = window.confirm(
      "⚠️ MIGRATION DES PRÉSENCES\n\n" +
      "Cette action va corriger l'attribution des présences jeudi/dimanche.\n\n" +
      "Les présences marquées un jeudi seront déplacées de 'presences_dimanche' vers 'presences_jeudi'.\n\n" +
      "Voulez-vous continuer?"
    );
    
    if (!confirmMigration) return;
    
    try {
      toast.loading('Migration en cours...', { id: 'migration' });
      
      const result = await migratePresences();
      
      toast.success(
        `✅ Migration terminée!\n\n` +
        `Visiteurs mis à jour: ${result.visitors_updated}\n` +
        `Présences déplacées: ${result.presences_moved}`,
        { id: 'migration', duration: 10000 }
      );
      
      // Afficher les détails si disponibles
      if (result.details && result.details.length > 0) {
        console.log('📋 Détails de la migration:', result.details);
      }
      
      // Recharger les données
      await loadData();
      
    } catch (error) {
      console.error('Erreur migration:', error);
      toast.error(
        `❌ Erreur lors de la migration: ${error.response?.data?.detail || error.message}`,
        { id: 'migration', duration: 8000 }
      );
    }
  };

  // Filter visitors table
  const filteredVisitors = visitorsTable.filter(v => {
    if (selectedCity !== 'all' && v.city !== selectedCity) return false;
    if (selectedPromo !== 'all' && v.assigned_month !== selectedPromo) return false;
    if (!visitorsFilter) return true;
    
    const searchLower = visitorsFilter.toLowerCase();
    return (
      v.firstname?.toLowerCase().includes(searchLower) ||
      v.lastname?.toLowerCase().includes(searchLower) ||
      v.email?.toLowerCase().includes(searchLower) ||
      v.phone?.includes(searchLower) ||
      v.assigned_fi?.toLowerCase().includes(searchLower)
    );
  });

  // Filter membres table
  const filteredMembres = membresTable.filter(m => {
    if (selectedCity !== 'all' && m.ville !== selectedCity) return false;
    if (!membresFilter) return true;
    
    const searchLower = membresFilter.toLowerCase();
    return (
      m.firstname?.toLowerCase().includes(searchLower) ||
      m.lastname?.toLowerCase().includes(searchLower) ||
      m.fi_nom?.toLowerCase().includes(searchLower) ||
      m.secteur_nom?.toLowerCase().includes(searchLower)
    );
  });

  if (loading) {
    return (
      <Layout>
        <div className="flex flex-col justify-center items-center h-64 space-y-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
          <p className="text-gray-600">Chargement du dashboard...</p>
          <p className="text-sm text-gray-400">Préparation des données</p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex justify-between items-start flex-wrap gap-3">
          <div>
            <h2 className="text-3xl font-bold text-gray-900">
              {user?.role === 'super_admin' 
                ? 'Tableau de Bord - Super Administrateur' 
                : user?.role === 'responsable_eglise'
                ? 'Tableau de bord Responsable d\'église'
                : 'Tableau de Bord - Pasteur'}
            </h2>
            <p className="text-gray-500 mt-1">
              {user?.role === 'super_admin' 
                ? 'Gestion complète multi-villes' 
                : user?.role === 'responsable_eglise'
                ? `Gestion complète de ${selectedCity}`
                : 'Gestion complète multi-villes'}
            </p>
          </div>
          
          {canEdit && (
            <div className="flex flex-wrap gap-2">
              {/* Gérer Villes - Pour Super Admin et Pasteur */}
              {['super_admin', 'pasteur'].includes(user?.role) && (
                <Button onClick={() => navigate('/cities')} variant="outline">
                  <MapPin className="h-4 w-4 mr-2" />
                  Gérer Villes
                </Button>
              )}
              <Button onClick={() => navigate('/gestion-acces')} variant="outline">
                <UserPlus className="h-4 w-4 mr-2" />
                Gérer Accès
              </Button>
              {/* Gérer Permissions Dashboard - Pour Super Admin et Pasteur */}
              {['super_admin', 'pasteur'].includes(user?.role) && (
                <Button 
                  onClick={() => navigate('/gestion-permissions-dashboard')} 
                  className="bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white border-0 shadow-lg"
                >
                  <Filter className="h-4 w-4 mr-2" />
                  🔐 Gérer les Permissions Dashboard
                </Button>
              )}
              {/* Migration Présences - Pour Super Admin uniquement */}
              {user?.role === 'super_admin' && (
                <Button 
                  onClick={handleMigratePresences} 
                  className="bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-700 hover:to-red-700 text-white border-0 shadow-lg"
                >
                  <TrendingUp className="h-4 w-4 mr-2" />
                  🔧 Migrer Présences Jeudi
                </Button>
              )}
              {/* Explorateur Base de Données - Pour Super Admin uniquement */}
              {user?.role === 'super_admin' && (
                <Button 
                  onClick={() => navigate('/admin/database')} 
                  className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white border-0 shadow-lg"
                >
                  <BarChart3 className="h-4 w-4 mr-2" />
                  🗄️ Explorer Base de Données
                </Button>
              )}
            </div>
          )}
        </div>

        {/* Filters */}
        <Card>
          <CardContent className="pt-6">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Vue</label>
                <Select value={selectedView} onValueChange={setSelectedView}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="promotions">Bergeries</SelectItem>
                    <SelectItem value="fi">Familles d'Impact</SelectItem>
                    <SelectItem value="evangelisation">Évangélisation</SelectItem>
                    <SelectItem value="cultes">Statistiques des Cultes</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Ville</label>
                {isResponsableEglise ? (
                  <div className="px-3 py-2 border rounded-md bg-gray-50">
                    <p className="text-sm font-medium text-gray-700">{selectedCity}</p>
                    <p className="text-xs text-gray-500">Votre ville assignée</p>
                  </div>
                ) : (
                  <Select 
                    value={selectedCity} 
                    onValueChange={setSelectedCity}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Toutes les villes</SelectItem>
                      {[...cities]
                        .sort((a, b) => {
                          const nameA = a?.name || '';
                          const nameB = b?.name || '';
                          return nameA.localeCompare(nameB);
                        })
                        .map((city) => (
                          <SelectItem key={city.id} value={city.name}>
                            {city.name} ({city.country || 'France'})
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                )}
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Mois</label>
                <Select value={selectedMonth} onValueChange={setSelectedMonth}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tous les mois</SelectItem>
                    <SelectItem value="01">Janvier</SelectItem>
                    <SelectItem value="02">Février</SelectItem>
                    <SelectItem value="03">Mars</SelectItem>
                    <SelectItem value="04">Avril</SelectItem>
                    <SelectItem value="05">Mai</SelectItem>
                    <SelectItem value="06">Juin</SelectItem>
                    <SelectItem value="07">Juillet</SelectItem>
                    <SelectItem value="08">Août</SelectItem>
                    <SelectItem value="09">Septembre</SelectItem>
                    <SelectItem value="10">Octobre</SelectItem>
                    <SelectItem value="11">Novembre</SelectItem>
                    <SelectItem value="12">Décembre</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Année</label>
                <Select value={selectedYear} onValueChange={setSelectedYear}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Toutes les années</SelectItem>
                    <SelectItem value="2024">2024</SelectItem>
                    <SelectItem value="2025">2025</SelectItem>
                    <SelectItem value="2026">2026</SelectItem>
                    <SelectItem value="2027">2027</SelectItem>
                    <SelectItem value="2028">2028</SelectItem>
                    <SelectItem value="2029">2029</SelectItem>
                    <SelectItem value="2030">2030</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* BERGERIES VIEW */}
        {selectedView === 'promotions' && promosData && (
          <>
            <DepartmentAlert view="Bergeries" />
            {/* Global KPIs - 5 cartes (NA et NC supprimées car peuvent être mêmes personnes) */}
            <div className="grid grid-cols-1 md:grid-cols-6 gap-4">
              {/* 1. Total Personnes Reçues (toutes sont NA) */}
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Pers. Reçues (NA)</CardTitle>
                  <Users className="h-4 w-4 text-green-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-green-600">{promosData.summary.total_personnes_recues || 0}</div>
                  <p className="text-xs text-muted-foreground">Toutes = NA, dont {promosData.summary.total_nc || 0} NC</p>
                </CardContent>
              </Card>

              {/* 2. Nombre "De Passage" */}
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">De Passage</CardTitle>
                  <Users className="h-4 w-4 text-orange-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-orange-600">{promosData.summary.total_dp || 0}</div>
                  <p className="text-xs text-muted-foreground">Personnes</p>
                </CardContent>
              </Card>

              {/* 3. Nombre Suivis Arrêtés - CLIQUABLE */}
              <Card 
                className="cursor-pointer hover:shadow-lg transition-shadow border-gray-300 hover:border-gray-400"
                onClick={handleSuivisArretesClick}
              >
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Suivis Arrêtés</CardTitle>
                  <UserX className="h-4 w-4 text-gray-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-gray-600">{promosData.summary.total_suivis_arretes || 0}</div>
                  <p className="text-xs text-muted-foreground">Cliquez pour voir la liste</p>
                </CardContent>
              </Card>

              {/* 4. Nombre Personnes Suivies = Total - Suivis Arrêtés */}
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Pers. Suivies</CardTitle>
                  <Users className="h-4 w-4 text-blue-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-blue-600">{promosData.summary.total_personnes_suivies || 0}</div>
                  <p className="text-xs text-muted-foreground">Total - Arrêtés</p>
                </CardContent>
              </Card>

              {/* 5. Stats Disciples - Remplace Fidélisation */}
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Disciples</CardTitle>
                  <GraduationCap className="h-4 w-4 text-indigo-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-indigo-600">
                    {disciplesStats?.total_disciples || 0}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Sur {disciplesStats?.total_membres || 0} membres
                  </p>
                </CardContent>
              </Card>

              {/* 6. Visiteurs Supprimés */}
              <Card 
                className="cursor-pointer hover:shadow-lg transition-shadow"
                onClick={() => navigate('/deleted-visitors')}
              >
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Supprimés</CardTitle>
                  <Trash2 className="h-4 w-4 text-red-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-red-600">{deletedVisitorsCount}</div>
                  <p className="text-xs text-muted-foreground">Voir liste complète</p>
                </CardContent>
              </Card>
            </div>

            {/* Graphiques */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Répartition NA / NC / DP */}
              <Card>
                <CardHeader>
                  <CardTitle>Répartition NA / NC / DP</CardTitle>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie
                        data={[
                          { name: 'Nouveaux Arrivants', value: promosData.summary.total_na, color: '#10b981' },
                          { name: 'Nouveaux Convertis', value: promosData.summary.total_nc, color: '#ef4444' },
                          { name: 'De Passage', value: promosData.summary.total_dp || 0, color: '#f59e0b' }
                        ]}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        label={({ name, value, percent }) => `${name}: ${value} (${(percent * 100).toFixed(0)}%)`}
                        outerRadius={90}
                        fill="#8884d8"
                        dataKey="value"
                      >
                        <Cell fill="#10b981" />
                        <Cell fill="#ef4444" />
                        <Cell fill="#f59e0b" />
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              {/* Canal d'arrivée */}
              <Card>
                <CardHeader>
                  <CardTitle>Canal d'Arrivée</CardTitle>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie
                        data={arrivalChannelDist}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        label={({ name, value, percent }) => `${name}: ${value} (${(percent * 100).toFixed(0)}%)`}
                        outerRadius={90}
                        fill="#8884d8"
                        dataKey="value"
                      >
                        <Cell fill="#6366f1" />
                        <Cell fill="#8b5cf6" />
                        <Cell fill="#ec4899" />
                        <Cell fill="#f59e0b" />
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </div>

            {/* Répartition par tranche d'âge - HISTOGRAMME PLEINE LARGEUR */}
            <Card className="mt-4">
              <CardHeader>
                <CardTitle>Répartition par Tranche d&apos;Âge</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={ageDistribution}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="value" fill="#3b82f6" radius={[8, 8, 0, 0]}>
                      {ageDistribution.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#6366f1'][index % 6]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* NOUVEAU: Statut Global du Discipolat */}
            {disciplesStats && (
              <Card className="mt-4 border-2 border-emerald-200">
                <CardHeader className="bg-gradient-to-r from-emerald-50 to-teal-50">
                  <CardTitle className="text-emerald-800 flex items-center gap-2">
                    <GraduationCap className="h-5 w-5" />
                    Statut Global du Discipolat
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-4">
                  {/* Résumé global */}
                  <div className="bg-gradient-to-r from-emerald-50 to-teal-50 p-4 rounded-xl border border-emerald-200 mb-4">
                    <div className="flex justify-between items-center flex-wrap gap-3">
                      <div>
                        <h3 className="font-bold text-emerald-800 text-lg">Total personnes suivies</h3>
                        <p className="text-sm text-emerald-600">
                          {selectedCity === 'all' ? 'Toutes les villes' : selectedCity}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-3xl font-bold text-emerald-700">{disciplesStats.total_personnes || 0}</p>
                        <p className="text-sm text-emerald-600">
                          dont <strong>{disciplesStats.total_disciples || 0}</strong> disciples (Intermédiaire + Confirmé)
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Stats par type de bergerie */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Bergerie Promo */}
                    <div className="bg-purple-50 border border-purple-200 rounded-xl p-4">
                      <div className="flex items-center gap-2 mb-3">
                        <Users className="h-5 w-5 text-purple-600" />
                        <h4 className="font-bold text-purple-800">Bergerie Promo</h4>
                      </div>
                      {disciplesStats.bergeries_promotions?.stats && (
                        <div className="space-y-2">
                          <div className="flex justify-between">
                            <span className="text-gray-600">Confirmé</span>
                            <span className="font-bold text-green-600">{disciplesStats.bergeries_promotions.stats.Confirmé || 0}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-600">Intermédiaire</span>
                            <span className="font-bold text-blue-600">{disciplesStats.bergeries_promotions.stats.Intermédiaire || 0}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-600">Débutant</span>
                            <span className="font-bold text-orange-600">{disciplesStats.bergeries_promotions.stats.Débutant || 0}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-600">Non classé</span>
                            <span className="font-bold text-gray-500">{disciplesStats.bergeries_promotions.stats['Non classé'] || 0}</span>
                          </div>
                          <div className="border-t pt-2 flex justify-between">
                            <span className="font-semibold text-purple-700">Total</span>
                            <span className="font-bold text-purple-700">{disciplesStats.bergeries_promotions.stats.total || 0}</span>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Ex Groupe Disciples */}
                    <div className="bg-green-50 border border-green-200 rounded-xl p-4">
                      <div className="flex items-center gap-2 mb-3">
                        <UserPlus className="h-5 w-5 text-green-600" />
                        <h4 className="font-bold text-green-800">Ex Groupe Disciples</h4>
                      </div>
                      {disciplesStats.bergeries_disciples?.stats && (
                        <div className="space-y-2">
                          <div className="flex justify-between">
                            <span className="text-gray-600">Confirmé</span>
                            <span className="font-bold text-green-600">{disciplesStats.bergeries_disciples.stats.Confirmé || 0}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-600">Intermédiaire</span>
                            <span className="font-bold text-blue-600">{disciplesStats.bergeries_disciples.stats.Intermédiaire || 0}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-600">Débutant</span>
                            <span className="font-bold text-orange-600">{disciplesStats.bergeries_disciples.stats.Débutant || 0}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-600">Non classé</span>
                            <span className="font-bold text-gray-500">{disciplesStats.bergeries_disciples.stats['Non classé'] || 0}</span>
                          </div>
                          <div className="border-t pt-2 flex justify-between">
                            <span className="font-semibold text-green-700">Total</span>
                            <span className="font-bold text-green-700">{disciplesStats.bergeries_disciples.stats.total || 0}</span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* NOUVEAU: Détail des personnes reçues par jour - DÉPLIABLE */}
            {promosData.daily_details && (
              <Collapsible open={isPersonnesRecuesOpen} onOpenChange={setIsPersonnesRecuesOpen}>
                <Card>
                  <CollapsibleTrigger className="w-full">
                    <CardHeader className="flex flex-row items-center justify-between cursor-pointer hover:bg-gray-50">
                      <CardTitle className="flex items-center gap-2">
                        <Users className="h-5 w-5" />
                        Personnes Reçues ({promosData.daily_details.length} jours)
                      </CardTitle>
                      {isPersonnesRecuesOpen ? (
                        <ChevronUp className="h-5 w-5 text-gray-500" />
                      ) : (
                        <ChevronDown className="h-5 w-5 text-gray-500" />
                      )}
                    </CardHeader>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <CardContent>
                      <div className="overflow-x-auto">
                        <table className="w-full">
                          <thead>
                            <tr className="border-b">
                              <th className="text-left py-3 px-4">Date</th>
                              <th className="text-center py-3 px-4">Nombre total de personnes reçues</th>
                              <th className="text-center py-3 px-4">Nbre de "de passage"</th>
                              <th className="text-center py-3 px-4">Nbre de résident</th>
                              <th className="text-center py-3 px-4">Nbre de NA</th>
                              <th className="text-center py-3 px-4">Nbre de NC</th>
                            </tr>
                          </thead>
                          <tbody>
                            {promosData.daily_details.length > 0 ? (
                              promosData.daily_details.map((day, index) => (
                                <tr key={index} className="border-b hover:bg-gray-50">
                                  <td className="py-3 px-4">{day.date}</td>
                                  <td className="text-center py-3 px-4 font-medium">{day.total_personnes_recues}</td>
                                  <td className="text-center py-3 px-4 text-orange-600">{day.nbre_de_passage}</td>
                                  <td className="text-center py-3 px-4 text-blue-600">{day.nbre_residents}</td>
                                  <td className="text-center py-3 px-4 text-green-600">{day.nbre_na}</td>
                                  <td className="text-center py-3 px-4 text-red-600">{day.nbre_nc}</td>
                                </tr>
                              ))
                            ) : (
                              <tr>
                                <td colSpan="6" className="text-center py-8 text-gray-500">
                                  Aucune donnée disponible. Sélectionnez une ville et/ou une période.
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </CardContent>
                  </CollapsibleContent>
                </Card>
              </Collapsible>
            )}

            {/* NOUVEAU: Liste des Bergeries par Type - DÉPLIABLE */}
            {bergeriesList.length > 0 && (
              <Collapsible open={isBergeriesListOpen} onOpenChange={setIsBergeriesListOpen}>
                <Card className="mt-4">
                  <CollapsibleTrigger className="w-full">
                    <CardHeader className="flex flex-row items-center justify-between cursor-pointer hover:bg-gray-50">
                      <CardTitle className="flex items-center gap-2">
                        <Building2 className="h-5 w-5 text-purple-600" />
                        Liste des Bergeries ({bergeriesList.length})
                      </CardTitle>
                      {isBergeriesListOpen ? (
                        <ChevronUp className="h-5 w-5 text-gray-500" />
                      ) : (
                        <ChevronDown className="h-5 w-5 text-gray-500" />
                      )}
                    </CardHeader>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <CardContent>
                      <div className="overflow-x-auto">
                        <table className="w-full">
                          <thead>
                            <tr className="border-b bg-gray-50">
                              <th className="text-left py-3 px-4 font-semibold">Nom de la Bergerie</th>
                              {selectedCity === 'all' && (
                                <th className="text-center py-3 px-4 font-semibold">Ville</th>
                              )}
                              <th className="text-center py-3 px-4 font-semibold">Mois</th>
                              <th className="text-center py-3 px-4 font-semibold">Nombre de Membres</th>
                              <th className="text-center py-3 px-4 font-semibold">Bergers</th>
                            </tr>
                          </thead>
                          <tbody>
                            {bergeriesList.map((bergerie, index) => (
                              <tr key={`${bergerie.ville}-${bergerie.month_num}-${index}`} className="border-b hover:bg-gray-50">
                                <td className="py-3 px-4 font-medium">{bergerie.nom}</td>
                                {selectedCity === 'all' && (
                                  <td className="text-center py-3 px-4 text-gray-600">{bergerie.ville}</td>
                                )}
                                <td className="text-center py-3 px-4 text-purple-600">{bergerie.month_name}</td>
                                <td className="text-center py-3 px-4">
                                  <span className={`px-2 py-1 rounded-full text-sm font-medium ${
                                    bergerie.total_personnes > 0 ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'
                                  }`}>
                                    {bergerie.total_personnes}
                                  </span>
                                </td>
                                <td className="text-center py-3 px-4">
                                  {bergerie.bergers?.length > 0 ? (
                                    <span className="text-sm text-blue-600">
                                      {bergerie.bergers.map(b => b.username).join(', ')}
                                    </span>
                                  ) : (
                                    <span className="text-sm text-gray-400">Non assigné</span>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                          <tfoot className="bg-gray-50">
                            <tr>
                              <td className="py-3 px-4 font-bold">Total</td>
                              {selectedCity === 'all' && <td></td>}
                              <td></td>
                              <td className="text-center py-3 px-4 font-bold text-purple-700">
                                {bergeriesList.reduce((sum, b) => sum + (b.total_personnes || 0), 0)}
                              </td>
                              <td></td>
                            </tr>
                          </tfoot>
                        </table>
                      </div>
                    </CardContent>
                  </CollapsibleContent>
                </Card>
              </Collapsible>
            )}

            {/* Tableau Visiteurs Complet */}
            <Card>
              <CardHeader>
                <div className="flex flex-row items-center justify-between mb-4">
                  <CardTitle>Tous les Visiteurs - Vue Tableau Complète</CardTitle>
                  {canEdit && (
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => exportToCSV(filteredVisitors, 'visiteurs')}
                    >
                      <Download className="h-4 w-4 mr-2" />
                      Export CSV
                    </Button>
                  )}
                </div>
                <div className="flex items-center space-x-2">
                  <input
                    type="text"
                    placeholder="Rechercher..."
                    className="border rounded px-3 py-1 text-sm"
                    value={visitorsFilter}
                    onChange={(e) => setVisitorsFilter(e.target.value)}
                  />
                  <Select value={selectedPromo} onValueChange={setSelectedPromo}>
                    <SelectTrigger className="w-48">
                      <SelectValue placeholder="Filtrer par Promo" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Toutes les Promos</SelectItem>
                      {promosData?.promos?.map((promo) => (
                        <SelectItem key={promo.month} value={promo.month}>
                          {promo.month}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto max-h-96 overflow-y-auto">
                  <table className="w-full text-sm">
                    <thead className="sticky top-0 bg-gray-50">
                      <tr className="border-b">
                        <th className="text-left py-2 px-2">Nom</th>
                        <th className="text-left py-2 px-2">Ville</th>
                        <th className="text-left py-2 px-2">Types</th>
                        <th className="text-left py-2 px-2">Téléphone</th>
                        <th className="text-left py-2 px-2">Email</th>
                        <th className="text-center py-2 px-2">Mois</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredVisitors.map((visitor) => (
                        <tr key={visitor.id} className="border-b hover:bg-gray-50">
                          <td className="py-2 px-2">{visitor.firstname} {visitor.lastname}</td>
                          <td className="py-2 px-2">{visitor.city}</td>
                          <td className="py-2 px-2">
                            <span className="text-xs">
                              {visitor.types?.includes('Nouveau Arrivant') && <span className="bg-green-100 text-green-800 px-1 py-0.5 rounded mr-1">NA</span>}
                              {visitor.types?.includes('Nouveau Converti') && <span className="bg-red-100 text-red-800 px-1 py-0.5 rounded mr-1">NC</span>}
                              {visitor.types?.includes('De Passage') && <span className="bg-orange-100 text-orange-800 px-1 py-0.5 rounded">DP</span>}
                            </span>
                          </td>
                          <td className="py-2 px-2">{visitor.phone}</td>
                          <td className="py-2 px-2 text-xs">{visitor.email || '-'}</td>
                          <td className="text-center py-2 px-2">{visitor.assigned_month}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="text-sm text-gray-500 mt-2">
                  {filteredVisitors.length} visiteurs affichés
                </p>
              </CardContent>
            </Card>

            {/* Actions Rapides Bergeries */}
            {canEdit && (
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <Button onClick={() => navigate(`/visitors${selectedCity !== 'all' ? `?city=${selectedCity}` : ''}`)} variant="outline" className="h-20">
                  <div className="text-center">
                    <Users className="h-6 w-6 mx-auto mb-2" />
                    <p>Gérer Visiteurs</p>
                  </div>
                </Button>
                <Button onClick={() => navigate('/referents')} variant="outline" className="h-20">
                  <div className="text-center">
                    <UserPlus className="h-6 w-6 mx-auto mb-2" />
                    <p>Gérer Responsables</p>
                  </div>
                </Button>
                <Button onClick={() => navigate('/analytics')} variant="outline" className="h-20">
                  <div className="text-center">
                    <BarChart3 className="h-6 w-6 mx-auto mb-2" />
                    <p>Analytics Détaillés</p>
                  </div>
                </Button>
              </div>
            )}
          </>
        )}

        {/* FAMILLES D'IMPACT VIEW - Nouveau Module */}
        {selectedView === 'fi' && (
          <>
            <DepartmentAlert view="Familles d'Impact" />
            <FIDashboardEmbed selectedCity={selectedCity} />
          </>
        )}

        {/* PRESENCES DIMANCHE VIEW - SUPPRIMÉE (pas pertinent) */}

        {/* CULTE STATISTICS VIEW - Redirection automatique vers /culte-stats */}
        {selectedView === 'cultes' && (
          <div className="flex flex-col items-center justify-center py-20">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mb-4"></div>
            <p className="text-gray-600">Redirection vers la gestion des statistiques...</p>
          </div>
        )}

        {/* Vue Évangélisation */}
        {selectedView === 'evangelisation' && (
          <>
            <DepartmentAlert view="Évangélisation" />
            <EvangelisationDashboardEmbed 
              selectedCity={selectedCity} 
              selectedMonth={selectedMonth}
              selectedYear={selectedYear}
            />
          </>
        )}
      </div>
    </Layout>
  );
};

// Composant Dashboard Évangélisation Embarqué
const EvangelisationDashboardEmbed = ({ selectedCity, selectedMonth, selectedYear }) => {
  const [loading, setLoading] = React.useState(false);
  const [dashboardData, setDashboardData] = React.useState(null);
  const [selectedSemaine, setSelectedSemaine] = React.useState('');
  const [selectedMoisLocal, setSelectedMoisLocal] = React.useState(selectedMonth === 'all' ? '' : selectedMonth);
  
  const moisOptions = [
    { value: '01', label: 'Janvier' },
    { value: '02', label: 'Février' },
    { value: '03', label: 'Mars' },
    { value: '04', label: 'Avril' },
    { value: '05', label: 'Mai' },
    { value: '06', label: 'Juin' },
    { value: '07', label: 'Juillet' },
    { value: '08', label: 'Août' },
    { value: '09', label: 'Septembre' },
    { value: '10', label: 'Octobre' },
    { value: '11', label: 'Novembre' },
    { value: '12', label: 'Décembre' }
  ];
  const semainesOptions = Array.from({ length: 52 }, (_, i) => ({
    value: (i + 1).toString(),
    label: `S${(i + 1).toString().padStart(2, '0')}`
  }));

  React.useEffect(() => {
    if (selectedCity && selectedCity !== 'all') {
      loadDashboard();
    }
  }, [selectedCity, selectedYear, selectedMoisLocal, selectedSemaine]);

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (selectedYear && selectedYear !== 'all') params.append('annee', selectedYear);
      if (selectedMoisLocal && selectedMoisLocal !== 'all') params.append('mois', selectedMoisLocal);
      if (selectedSemaine && selectedSemaine !== 'all') params.append('semaine', selectedSemaine);
      
      const response = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/api/evangelisation/dashboard/${encodeURIComponent(selectedCity)}?${params.toString()}`
      );
      if (response.ok) {
        const data = await response.json();
        setDashboardData(data);
      }
    } catch (error) {
      console.error('Error loading dashboard:', error);
    } finally {
      setLoading(false);
    }
  };

  const exportToExcel = () => {
    if (!dashboardData?.records?.length) {
      toast.error('Aucune donnée à exporter');
      return;
    }
    
    // Créer les données pour Excel
    const excelData = dashboardData.records.map(r => {
      const eff = r.nombre_gagneurs_ames > 0 
        ? ((r.nombre_nouvelles_naissances / r.nombre_gagneurs_ames) * 100).toFixed(1) 
        : 0;
      return {
        'Date': new Date(r.date_evangelisation).toLocaleDateString('fr-FR'),
        'Ville': r.ville || selectedCity,
        'Type': r.type_evangelisation === 'eglise' ? 'Église' : r.type_evangelisation === 'bergerie' ? 'Bergerie' : 'Famille',
        'Détail': r.bergerie_nom || r.famille_impact_nom || '-',
        'Gagneurs d\'âmes': r.nombre_gagneurs_ames,
        'Évangélisés': r.nombre_personnes_evangelisees,
        'Naissances': r.nombre_nouvelles_naissances,
        'Efficacité %': parseFloat(eff)
      };
    });
    
    // Créer le workbook Excel
    const ws = XLSX.utils.json_to_sheet(excelData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Évangélisation');
    
    // Ajuster la largeur des colonnes
    ws['!cols'] = [
      { wch: 12 }, { wch: 15 }, { wch: 10 }, { wch: 20 }, 
      { wch: 15 }, { wch: 12 }, { wch: 12 }, { wch: 12 }
    ];
    
    // Télécharger le fichier
    XLSX.writeFile(wb, `Evangelisation_${selectedCity}_${new Date().toISOString().split('T')[0]}.xlsx`);
    toast.success('Export Excel téléchargé !');
  };

  if (selectedCity === 'all') {
    return (
      <Card className="bg-blue-50">
        <CardContent className="p-8 text-center">
          <p className="text-blue-700">Veuillez sélectionner une ville spécifique pour voir les statistiques d'évangélisation</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Filtres supplémentaires */}
      <Card className="border-blue-200">
        <CardHeader className="bg-blue-50 py-3">
          <CardTitle className="text-blue-900 flex items-center gap-2 text-base">
            <Filter className="h-5 w-5" />
            Filtres Évangélisation
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <label className="text-sm font-medium text-slate-700 mb-1 block">Mois</label>
              <Select value={selectedMoisLocal || 'all'} onValueChange={(v) => setSelectedMoisLocal(v === 'all' ? '' : v)}>
                <SelectTrigger className="border-blue-200">
                  <SelectValue placeholder="Tous" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tous les mois</SelectItem>
                  {moisOptions.map(m => (
                    <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm font-medium text-slate-700 mb-1 block">Semaine</label>
              <Select value={selectedSemaine || 'all'} onValueChange={(v) => setSelectedSemaine(v === 'all' ? '' : v)}>
                <SelectTrigger className="border-blue-200">
                  <SelectValue placeholder="Toutes" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Toutes</SelectItem>
                  {semainesOptions.map(s => (
                    <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-end">
              <Button onClick={loadDashboard} variant="outline" className="border-blue-300">
                Actualiser
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <div className="flex justify-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
        </div>
      ) : dashboardData ? (
        <>
          {/* KPIs Globaux - Palette bleu/violet */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            <Card className="bg-gradient-to-br from-blue-600 to-blue-700 text-white">
              <CardContent className="p-4 text-center">
                <div className="text-3xl font-bold">{dashboardData.stats?.total?.nombre_evangelisations || 0}</div>
                <div className="text-sm opacity-90">Évangélisations</div>
              </CardContent>
            </Card>
            <Card className="bg-gradient-to-br from-indigo-600 to-indigo-700 text-white">
              <CardContent className="p-4 text-center">
                <div className="text-3xl font-bold">{dashboardData.stats?.total?.nombre_gagneurs_ames || 0}</div>
                <div className="text-sm opacity-90">Gagneurs d'âmes</div>
              </CardContent>
            </Card>
            <Card className="bg-gradient-to-br from-violet-600 to-violet-700 text-white">
              <CardContent className="p-4 text-center">
                <div className="text-3xl font-bold">{dashboardData.stats?.total?.nombre_personnes_evangelisees || 0}</div>
                <div className="text-sm opacity-90">Évangélisés</div>
              </CardContent>
            </Card>
            <Card className="bg-gradient-to-br from-purple-600 to-purple-700 text-white">
              <CardContent className="p-4 text-center">
                <div className="text-3xl font-bold">{dashboardData.stats?.total?.nombre_nouvelles_naissances || 0}</div>
                <div className="text-sm opacity-90">Naissances</div>
              </CardContent>
            </Card>
            <Card className="bg-gradient-to-br from-blue-800 to-blue-900 text-white">
              <CardContent className="p-4 text-center">
                <div className="text-3xl font-bold">{dashboardData.stats?.total?.total_personnes || 0}</div>
                <div className="text-sm opacity-90">Total personnes</div>
              </CardContent>
            </Card>
            <Card className="bg-gradient-to-br from-indigo-800 to-indigo-900 text-white">
              <CardContent className="p-4 text-center">
                <div className="text-3xl font-bold">{dashboardData.stats?.total?.efficacite || 0}%</div>
                <div className="text-sm opacity-90">Efficacité</div>
              </CardContent>
            </Card>
          </div>

          {/* Détail par type - 4 cartes */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="border-blue-200">
              <CardHeader className="bg-blue-50 py-3">
                <CardTitle className="text-blue-800 flex items-center gap-2 text-base">
                  <Building2 className="h-5 w-5" />
                  Église
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-4">
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between"><span>Évangélisations:</span><span className="font-bold">{dashboardData.stats?.eglise?.nombre_evangelisations || 0}</span></div>
                  <div className="flex justify-between"><span>Gagneurs:</span><span className="font-bold">{dashboardData.stats?.eglise?.nombre_gagneurs_ames || 0}</span></div>
                  <div className="flex justify-between"><span>Évangélisés:</span><span className="font-bold">{dashboardData.stats?.eglise?.nombre_personnes_evangelisees || 0}</span></div>
                  <div className="flex justify-between"><span>Naissances:</span><span className="font-bold text-blue-600">{dashboardData.stats?.eglise?.nombre_nouvelles_naissances || 0}</span></div>
                </div>
              </CardContent>
            </Card>

            <Card className="border-indigo-200">
              <CardHeader className="bg-indigo-50 py-3">
                <CardTitle className="text-indigo-800 flex items-center gap-2 text-base">
                  <Users className="h-5 w-5" />
                  Bergeries Promotion
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-4">
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between"><span>Évangélisations:</span><span className="font-bold">{dashboardData.stats?.bergerie_promotion?.nombre_evangelisations || 0}</span></div>
                  <div className="flex justify-between"><span>Gagneurs:</span><span className="font-bold">{dashboardData.stats?.bergerie_promotion?.nombre_gagneurs_ames || 0}</span></div>
                  <div className="flex justify-between"><span>Évangélisés:</span><span className="font-bold">{dashboardData.stats?.bergerie_promotion?.nombre_personnes_evangelisees || 0}</span></div>
                  <div className="flex justify-between"><span>Naissances:</span><span className="font-bold text-indigo-600">{dashboardData.stats?.bergerie_promotion?.nombre_nouvelles_naissances || 0}</span></div>
                </div>
              </CardContent>
            </Card>

            <Card className="border-violet-200">
              <CardHeader className="bg-violet-50 py-3">
                <CardTitle className="text-violet-800 flex items-center gap-2 text-base">
                  <Users className="h-5 w-5" />
                  Berg. Groupes Disciples
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-4">
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between"><span>Évangélisations:</span><span className="font-bold">{dashboardData.stats?.bergerie_groupe?.nombre_evangelisations || 0}</span></div>
                  <div className="flex justify-between"><span>Gagneurs:</span><span className="font-bold">{dashboardData.stats?.bergerie_groupe?.nombre_gagneurs_ames || 0}</span></div>
                  <div className="flex justify-between"><span>Évangélisés:</span><span className="font-bold">{dashboardData.stats?.bergerie_groupe?.nombre_personnes_evangelisees || 0}</span></div>
                  <div className="flex justify-between"><span>Naissances:</span><span className="font-bold text-violet-600">{dashboardData.stats?.bergerie_groupe?.nombre_nouvelles_naissances || 0}</span></div>
                </div>
              </CardContent>
            </Card>

            <Card className="border-purple-200">
              <CardHeader className="bg-purple-50 py-3">
                <CardTitle className="text-purple-800 flex items-center gap-2 text-base">
                  <Heart className="h-5 w-5" />
                  Familles d'Impact
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-4">
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between"><span>Évangélisations:</span><span className="font-bold">{dashboardData.stats?.famille_impact?.nombre_evangelisations || 0}</span></div>
                  <div className="flex justify-between"><span>Gagneurs:</span><span className="font-bold">{dashboardData.stats?.famille_impact?.nombre_gagneurs_ames || 0}</span></div>
                  <div className="flex justify-between"><span>Évangélisés:</span><span className="font-bold">{dashboardData.stats?.famille_impact?.nombre_personnes_evangelisees || 0}</span></div>
                  <div className="flex justify-between"><span>Naissances:</span><span className="font-bold text-purple-600">{dashboardData.stats?.famille_impact?.nombre_nouvelles_naissances || 0}</span></div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Tableau */}
          <Card className="border-blue-200">
            <CardHeader className="flex flex-row items-center justify-between bg-slate-50">
              <CardTitle className="text-blue-900">Toutes les évangélisations</CardTitle>
              <Button onClick={exportToExcel} variant="outline" className="border-blue-300 text-blue-700">
                <Download className="h-4 w-4 mr-2" />
                Exporter Excel
              </Button>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto max-h-96">
                <table className="w-full text-sm">
                  <thead className="bg-blue-50 sticky top-0">
                    <tr>
                      <th className="text-left p-2 text-blue-900">Date</th>
                      <th className="text-left p-2 text-blue-900">Type</th>
                      <th className="text-left p-2 text-blue-900">Détail</th>
                      <th className="text-center p-2 text-blue-900">Gagneurs</th>
                      <th className="text-center p-2 text-blue-900">Évangélisés</th>
                      <th className="text-center p-2 text-blue-900">Naissances</th>
                      <th className="text-center p-2 text-blue-900">Efficacité</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(dashboardData.records || []).slice(0, 50).map((record) => {
                      const eff = record.nombre_gagneurs_ames > 0 
                        ? ((record.nombre_nouvelles_naissances / record.nombre_gagneurs_ames) * 100).toFixed(1) 
                        : 0;
                      return (
                        <tr key={record.id} className="border-b hover:bg-blue-50/50">
                          <td className="p-2">{new Date(record.date_evangelisation).toLocaleDateString('fr-FR')}</td>
                          <td className="p-2">
                            <span className={`px-2 py-1 rounded text-xs font-medium ${
                              record.type_evangelisation === 'eglise' ? 'bg-blue-100 text-blue-800' :
                              record.type_evangelisation === 'bergerie' ? 'bg-indigo-100 text-indigo-800' : 'bg-purple-100 text-purple-800'
                            }`}>
                              {record.type_evangelisation === 'eglise' ? 'Église' :
                               record.type_evangelisation === 'bergerie' ? 'Bergerie' : 'Famille'}
                            </span>
                          </td>
                          <td className="p-2">{record.bergerie_nom || record.famille_impact_nom || '-'}</td>
                          <td className="text-center p-2">{record.nombre_gagneurs_ames}</td>
                          <td className="text-center p-2">{record.nombre_personnes_evangelisees}</td>
                          <td className="text-center p-2 font-bold text-blue-700">{record.nombre_nouvelles_naissances}</td>
                          <td className="text-center p-2">
                            <span className={`px-2 py-1 rounded text-xs ${
                              parseFloat(eff) >= 50 ? 'bg-blue-100 text-blue-800' : 
                              parseFloat(eff) >= 25 ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-100 text-slate-600'
                            }`}>{eff}%</span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {(!dashboardData.records || dashboardData.records.length === 0) && (
                <div className="text-center py-8 text-slate-500">
                  Aucune donnée pour les filtres sélectionnés
                </div>
              )}
            </CardContent>
          </Card>
        </>
      ) : (
        <Card className="bg-blue-50">
          <CardContent className="p-8 text-center">
            <p className="text-blue-700">Chargement des données...</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default DashboardSuperAdminCompletPage;
