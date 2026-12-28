import React, { useState, useEffect, useMemo } from 'react';
import { lienPublic } from '../lib/eglise';
import { starsApi } from '../lib/stars';
import { useNavigate, useSearchParams, useParams } from 'react-router-dom';
import LayoutMinistereStars from '../components/LayoutMinistereStars';
import { getUser } from '../utils/api';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../components/ui/dialog';
import { Users, TrendingUp, Star, Calendar, Eye, UserCheck, ArrowLeft, Search, Plus, Table, Download, ClipboardList, CalendarDays, Link2, Trash2, RotateCcw, Pencil } from 'lucide-react';
import { toast } from 'sonner';
import { useSelectedCity } from '../contexts/SelectedCityContext';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const MinistereStarsDashboardPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { ville: villeParam } = useParams(); // Support pour /ministere-stars/:ville
  const user = getUser();
  const { selectedCity } = useSelectedCity();
  const [stats, setStats] = useState(null);
  const [multiDeptStars, setMultiDeptStars] = useState([]);
  const [singleDeptStars, setSingleDeptStars] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // Ville depuis URL param, query param ou contexte
  const villeFromUrl = villeParam || searchParams.get('ville');
  const isPublicMode = !!villeFromUrl;
  
  // États pour le dialog "Stars en service"
  const [showServiceDialog, setShowServiceDialog] = useState(false);
  const [showWeekDetailDialog, setShowWeekDetailDialog] = useState(false);
  const [serviceOverview, setServiceOverview] = useState([]);
  const [selectedWeekDetail, setSelectedWeekDetail] = useState(null);
  const [weekStats, setWeekStats] = useState(null);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  
  // États pour les dialogs Stars actifs/non actifs
  const [showActiveStarsDialog, setShowActiveStarsDialog] = useState(false);
  const [showInactiveStarsDialog, setShowInactiveStarsDialog] = useState(false);
  const [activeStarsList, setActiveStarsList] = useState([]);
  const [inactiveStarsList, setInactiveStarsList] = useState([]);
  const [activeSearchTerm, setActiveSearchTerm] = useState('');
  const [inactiveSearchTerm, setInactiveSearchTerm] = useState('');
  
  // États pour l'agenda global des départements (temps de prière + activités)
  const [showGlobalAgendaDialog, setShowGlobalAgendaDialog] = useState(false);
  const [globalAgendaData, setGlobalAgendaData] = useState([]);
  const [loadingGlobalAgenda, setLoadingGlobalAgenda] = useState(false);
  const [globalAgendaYear, setGlobalAgendaYear] = useState(new Date().getFullYear());
  const [globalAgendaMonth, setGlobalAgendaMonth] = useState(new Date().getMonth() + 1); // 1-12
  
  // États pour l'ajout de département
  const [showAddDeptDialog, setShowAddDeptDialog] = useState(false);
  const [newDeptName, setNewDeptName] = useState('');
  const [customDepartements, setCustomDepartements] = useState([]);
  
  const moisNoms = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 
                   'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];

  const baseDepartements = [
    'MLA',
    'Accueil',
    'Soins pastoraux',
    'Régie',
    'Sono',
    'Sainte cène',
    'Impact junior',
    'Navette',
    'Prière',
    'Protocole',
    'Sécurité',
    'Communication',
    'Coordination',
    'Bergeries',
    'Formation',
    'Finance',
    'Ministère des femmes (bureau)',
    'Ministère des hommes (bureau)',
    'Impact santé',
    'Évènementiel/Restauration',
    'Modération',
    // Départements EJP
    'EJP-Prière - Intercession',
    'EJP-Coordination',
    'EJP-MLA',
    'EJP-Sono',
    'EJP-Modération',
    'EJP-COM',
    'EJP-Accueil',
    'EJP-Communion Fraternelle'
  ];
  
  // Départements retirés de la liste de la ville (les fiches des STARS ne sont pas modifiées)
  const [masques, setMasques] = useState([]);
  const [voirMasques, setVoirMasques] = useState(false);
  const peutGererDepts = !!localStorage.getItem('token') && user?.role !== 'star';

  // Combiner les départements de base avec les départements personnalisés
  const tousDepartements = [...new Set([...baseDepartements, ...customDepartements])];
  const departements = tousDepartements.filter((d) => !masques.includes(d));

  const typesCulte = ['Culte 1', 'Culte 2', 'EJP', 'Tous les cultes', 'Événements spéciaux'];
  const years = [2025, 2026, 2027, 2028, 2029, 2030];

  // En mode public (avec ville dans l'URL), on autorise toujours l'accès
  // En mode connecté, on vérifie les permissions
  const canView = isPublicMode || (user?.role && ['super_admin', 'pasteur', 'responsable_eglise', 'respo_departement', 'star'].includes(user.role));

  // Déterminer la ville effective pour le filtrage
  const getEffectiveCity = () => {
    // Si ville dans l'URL, l'utiliser en priorité
    if (villeFromUrl) {
      return villeFromUrl;
    }
    // Mode connecté
    if (user?.role === 'responsable_eglise') {
      return user.city;
    }
    if (['super_admin', 'pasteur', 'respo_departement'].includes(user?.role)) {
      return selectedCity && selectedCity !== 'all' ? selectedCity : null;
    }
    return null;
  };

  const villeDepts = getEffectiveCity();
  useEffect(() => {
    if (!peutGererDepts || !villeDepts) return;
    starsApi('/departements-masques', { params: { ville: villeDepts } }).then(setMasques).catch(() => {});
  }, [peutGererDepts, villeDepts]);

  const retirerDepartement = async (dept) => {
    const n = stats?.par_departement?.[dept] || 0;
    const msg = n
      ? `Supprimer « ${dept} » de la liste de ${villeDepts} ?\n\n${n} STAR(S) y sont rattachées : leurs fiches ne sont pas modifiées et vous pourrez rétablir le département à tout moment.`
      : `Supprimer « ${dept} » de la liste de ${villeDepts} ? Vous pourrez le rétablir à tout moment.`;
    if (!window.confirm(msg)) return;
    try {
      await starsApi('/departements-masques', { method: 'POST', body: { ville: villeDepts, nom: dept } });
      setMasques((l) => [...l, dept]);
      toast.success(`« ${dept} » retiré de la liste.`);
    } catch (e) { toast.error(e.message); }
  };
  const renommerDepartement = async (dept) => {
    const nouveau = (window.prompt(`Nouveau nom pour « ${dept} » (${villeDepts}) :`, dept) || '').trim();
    if (!nouveau || nouveau === dept) return;
    try {
      const r = await starsApi('/departements/renommer', { method: 'POST', body: { ville: villeDepts, ancien: dept, nouveau } });
      toast.success(`Renommé en « ${nouveau} » : ${r.stars} fiche(s) mise(s) à jour.`);
      window.location.reload();
    } catch (e) { toast.error(e.message); }
  };
  const retablirDepartement = async (dept) => {
    try {
      await starsApi('/departements-masques', { method: 'DELETE', params: { ville: villeDepts, nom: dept } });
      setMasques((l) => l.filter((x) => x !== dept));
      toast.success(`« ${dept} » rétabli.`);
    } catch (e) { toast.error(e.message); }
  };

  useEffect(() => {
    // En mode public avec ville, toujours autoriser
    if (villeFromUrl) {
      loadData();
      return;
    }
    // En mode connecté, vérifier les permissions
    if (!canView) {
      navigate('/');
      return;
    }
    loadData();
  }, [selectedCity, villeFromUrl]);

  const loadData = async () => {
    try {
      const effectiveCity = getEffectiveCity();
      const villeParam = effectiveCity ? `?ville=${encodeURIComponent(effectiveCity)}` : '';
      
      // Utiliser les endpoints publics si mode public (pas d'utilisateur connecté)
      const usePublicEndpoint = !user;
      const headers = usePublicEndpoint ? {} : { 'Authorization': `Bearer ${localStorage.getItem('token')}` };
      
      // Les endpoints publics sont sous /api/stars/public/...
      const statsUrl = usePublicEndpoint 
        ? `${import.meta.env.VITE_BACKEND_URL}/api/stars/public/stats${villeParam}`
        : `${import.meta.env.VITE_BACKEND_URL}/api/stars/stats/overview${villeParam}`;
      const multiUrl = usePublicEndpoint 
        ? `${import.meta.env.VITE_BACKEND_URL}/api/stars/public/multi-departements${villeParam}`
        : `${import.meta.env.VITE_BACKEND_URL}/api/stars/multi-departements${villeParam}`;
      const singleUrl = usePublicEndpoint 
        ? `${import.meta.env.VITE_BACKEND_URL}/api/stars/public/single-departement${villeParam}`
        : `${import.meta.env.VITE_BACKEND_URL}/api/stars/single-departement${villeParam}`;
      
      const [statsRes, multiRes, singleRes] = await Promise.all([
        fetch(statsUrl, { headers }),
        fetch(multiUrl, { headers }),
        fetch(singleUrl, { headers })
      ]);

      if (statsRes.ok) setStats(await statsRes.json());
      if (multiRes.ok) setMultiDeptStars(await multiRes.json());
      if (singleRes.ok) setSingleDeptStars(await singleRes.json());
    } catch (error) {
      console.error('Erreur:', error);
      toast.error('Erreur de chargement');
    } finally {
      setLoading(false);
    }
  };

  // Charger la liste des stars actifs/inactifs (endpoint public)
  const loadActiveStars = async () => {
    try {
      const effectiveCity = getEffectiveCity();
      const params = new URLSearchParams();
      if (effectiveCity) params.append('ville', effectiveCity);
      params.append('statut', 'actif');
      const response = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/api/stars/public/list?${params.toString()}`
      );
      if (response.ok) {
        const data = await response.json();
        setActiveStarsList(data);
      }
    } catch (error) {
      console.error('Error loading active stars:', error);
    }
  };

  const loadInactiveStars = async () => {
    try {
      const effectiveCity = getEffectiveCity();
      const params = new URLSearchParams();
      if (effectiveCity) params.append('ville', effectiveCity);
      params.append('statut', 'non_actif');
      const response = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/api/stars/public/list?${params.toString()}`
      );
      if (response.ok) {
        const data = await response.json();
        setInactiveStarsList(data);
      }
    } catch (error) {
      console.error('Error loading inactive stars:', error);
    }
  };

  // Listes filtrées par recherche
  const filteredActiveStars = useMemo(() => {
    if (!activeSearchTerm) return activeStarsList;
    const term = activeSearchTerm.toLowerCase();
    return activeStarsList.filter(star => 
      `${star.prenom} ${star.nom}`.toLowerCase().includes(term) ||
      (star.departements || []).some(d => d.toLowerCase().includes(term))
    );
  }, [activeStarsList, activeSearchTerm]);

  const filteredInactiveStars = useMemo(() => {
    if (!inactiveSearchTerm) return inactiveStarsList;
    const term = inactiveSearchTerm.toLowerCase();
    return inactiveStarsList.filter(star => 
      `${star.prenom} ${star.nom}`.toLowerCase().includes(term) ||
      (star.departements || []).some(d => d.toLowerCase().includes(term))
    );
  }, [inactiveStarsList, inactiveSearchTerm]);

  const openActiveStarsDialog = () => {
    loadActiveStars();
    setActiveSearchTerm('');
    setShowActiveStarsDialog(true);
  };

  const openInactiveStarsDialog = () => {
    loadInactiveStars();
    setInactiveSearchTerm('');
    setShowInactiveStarsDialog(true);
  };

  // Export PDF Stars Actives
  const exportStarsPDF = () => {
    if (activeStarsList.length === 0) {
      toast.error('Aucune star à exporter');
      return;
    }

    const stars = activeStarsList;
    
    // KPI calculations
    const totalStars = stars.length;
    const starsPlus2 = stars.filter(s => (s.departements || [s.departement]).length >= 2).length;
    const starsPlus3 = stars.filter(s => (s.departements || [s.departement]).length >= 3).length;
    const starsPlus5 = stars.filter(s => (s.departements || [s.departement]).length >= 5).length;

    const doc = new jsPDF('portrait');
    const pageWidth = doc.internal.pageSize.getWidth();
    const primaryColor = [0, 51, 102]; // bleu marine

    // Logo ICC
    try {
      const logoUrl = '/logo-icc-pdf.png';
      const img = new Image();
      img.src = logoUrl;
      doc.addImage(img, 'PNG', (pageWidth - 25) / 2, 5, 25, 18);
    } catch (e) {
      doc.setFontSize(14);
      doc.setTextColor(...primaryColor);
      doc.text('ICC', pageWidth / 2, 15, { align: 'center' });
    }

    // Title bar
    doc.setFillColor(...primaryColor);
    doc.rect(0, 26, pageWidth, 14, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(13);
    doc.text(`Stars Actives - ${villeFromUrl || selectedCity || 'Toutes les villes'}`, pageWidth / 2, 35, { align: 'center' });

    // KPI Cards
    let yPos = 48;
    const cardW = (pageWidth - 30) / 4;
    const kpis = [
      { label: 'Total Stars', value: totalStars, color: [0, 102, 204] },
      { label: '2+ Départements', value: starsPlus2, color: [0, 128, 0] },
      { label: '3+ Départements', value: starsPlus3, color: [204, 102, 0] },
      { label: '5+ Départements', value: starsPlus5, color: [153, 0, 0] }
    ];

    kpis.forEach((kpi, i) => {
      const x = 10 + i * (cardW + 3);
      doc.setFillColor(...kpi.color);
      doc.roundedRect(x, yPos, cardW, 18, 2, 2, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(16);
      doc.text(String(kpi.value), x + cardW / 2, yPos + 10, { align: 'center' });
      doc.setFontSize(7);
      doc.text(kpi.label, x + cardW / 2, yPos + 15, { align: 'center' });
    });

    yPos += 25;

    // Table
    const tableData = stars.map((star, idx) => [
      idx + 1,
      star.nom || '-',
      star.prenom || '-',
      (star.departements || [star.departement]).join(', '),
      (star.departements || [star.departement]).length
    ]);

    autoTable(doc, {
      startY: yPos,
      head: [['#', 'Nom', 'Prénom', 'Département(s)', 'Nb Dept.']],
      body: tableData,
      theme: 'grid',
      headStyles: {
        fillColor: primaryColor,
        textColor: 255,
        fontSize: 9,
        fontStyle: 'bold',
        halign: 'center'
      },
      bodyStyles: {
        fontSize: 8
      },
      columnStyles: {
        0: { cellWidth: 10, halign: 'center' },
        1: { cellWidth: 35 },
        2: { cellWidth: 35 },
        3: { cellWidth: 75 },
        4: { cellWidth: 20, halign: 'center' }
      },
      alternateRowStyles: {
        fillColor: [235, 242, 250]
      }
    });

    doc.save(`Stars_Actives_${villeFromUrl || selectedCity || 'Toutes'}_${new Date().toISOString().split('T')[0]}.pdf`);
    toast.success('PDF exporté avec succès');
  };


  const openServiceDialog = async () => {
    setShowServiceDialog(true);
    loadServiceOverview(selectedYear);
  };

  const loadServiceOverview = async (year) => {
    try {
      const response = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/api/stars/service-overview/${year}`,
        { headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` } }
      );
      const data = await response.json();
      setServiceOverview(data || []);
    } catch (error) {
      console.error('Error loading service overview:', error);
      setServiceOverview([]);
    }
  };

  const handleYearChange = (year) => {
    setSelectedYear(parseInt(year));
    loadServiceOverview(parseInt(year));
  };

  const openWeekDetail = async (week) => {
    setSelectedWeekDetail(week);
    setShowWeekDetailDialog(true);
    try {
      const response = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/api/stars/service-stats/${week}/${selectedYear}`,
        { headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` } }
      );
      const data = await response.json();
      setWeekStats(data);
    } catch (error) {
      console.error('Error loading week stats:', error);
      setWeekStats(null);
    }
  };

  const openGlobalAgendaDialog = () => {
    setShowGlobalAgendaDialog(true);
    loadGlobalAgenda();
  };

  // Charger l'agenda global de tous les départements (temps de prière + activités)
  const loadGlobalAgenda = async () => {
    setLoadingGlobalAgenda(true);
    try {
      const effectiveCity = getEffectiveCity();
      const params = new URLSearchParams();
      params.append('annee', globalAgendaYear);
      params.append('mois', globalAgendaMonth);
      if (effectiveCity) params.append('ville', effectiveCity);
      
      const response = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/api/stars/agenda/global?${params.toString()}`
      );
      if (response.ok) {
        const data = await response.json();
        setGlobalAgendaData(data);
      } else {
        setGlobalAgendaData([]);
      }
    } catch (error) {
      console.error('Error loading global agenda:', error);
      setGlobalAgendaData([]);
    } finally {
      setLoadingGlobalAgenda(false);
    }
  };

  // Charger les départements personnalisés au démarrage (public)
  useEffect(() => {
    const loadCustomDepartements = async () => {
      try {
        const response = await fetch(
          `${import.meta.env.VITE_BACKEND_URL}/api/stars/departements-custom-public`
        );
        if (response.ok) {
          const data = await response.json();
          setCustomDepartements(data.map(d => d.nom));
        }
      } catch (error) {
        console.error('Error loading custom departements:', error);
      }
    };
    loadCustomDepartements();
  }, []);

  // Ajouter un nouveau département
  const handleAddDepartement = async () => {
    if (!newDeptName.trim()) {
      toast.error('Veuillez entrer un nom de département');
      return;
    }
    
    if (departements.includes(newDeptName.trim())) {
      toast.error('Ce département existe déjà');
      return;
    }
    
    try {
      // Utiliser l'endpoint public pour permettre l'ajout sans authentification
      const response = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/api/stars/departements-custom-public`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ nom: newDeptName.trim() })
        }
      );
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || errorData.message || 'Erreur lors de l\'ajout');
      }
      
      setCustomDepartements(prev => [...prev, newDeptName.trim()]);
      setNewDeptName('');
      setShowAddDeptDialog(false);
      toast.success('Département ajouté avec succès !');
    } catch (error) {
      toast.error(error.message || 'Erreur lors de l\'ajout du département');
    }
  };

  if (loading) {
    return (
      <LayoutMinistereStars ville={villeFromUrl}>
        <div className="flex justify-center items-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-600"></div>
        </div>
      </LayoutMinistereStars>
    );
  }

  // Affichage de la ville effective
  const effectiveCity = getEffectiveCity();
  const cityDisplay = user?.role === 'responsable_eglise' ? user.city : (selectedCity && selectedCity !== 'all' ? selectedCity : null);

  return (
    <LayoutMinistereStars ville={villeFromUrl}>
      <div className="space-y-6 p-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-2">
              <Star className="h-8 w-8 text-yellow-500" />
              Ministère des STARS
            </h1>
            <p className="text-gray-500 mt-1">
              Dashboard de suivi des stars
              {cityDisplay && (
                <span className="ml-2 text-indigo-600 font-medium">({cityDisplay})</span>
              )}
              {user?.role === 'star' && (
                <span className="ml-2 text-amber-600 flex items-center gap-1 inline-flex">
                  <Eye className="h-4 w-4" /> Mode lecture seule
                </span>
              )}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {peutGererDepts && (
              <Button variant="outline" onClick={() => navigate(`/ministere-stars/tableau-de-bord${(villeFromUrl || cityDisplay) ? `?ville=${encodeURIComponent(villeFromUrl || cityDisplay)}` : ''}`)} data-testid="stars-tableau-de-bord">
                <ArrowLeft className="h-4 w-4 mr-2" />Tableau de bord STARS
              </Button>
            )}
            <Button onClick={() => navigate(`/ministere-stars/planning${(villeFromUrl || cityDisplay) ? `?ville=${encodeURIComponent(villeFromUrl || cityDisplay)}` : ''}`)} className="bg-indigo-600 hover:bg-indigo-700" data-testid="stars-planning">
              <ClipboardList className="h-4 w-4 mr-2" />Planning de service
            </Button>
            <Button variant="outline" onClick={() => navigate(`/ministere-stars/agenda${(villeFromUrl || cityDisplay) ? `?ville=${encodeURIComponent(villeFromUrl || cityDisplay)}` : ''}`)} data-testid="stars-agenda">
              <CalendarDays className="h-4 w-4 mr-2" />Agenda annuel
            </Button>
            <Button variant="outline" onClick={() => navigate(`/ministere-stars/plannings-evenements${(villeFromUrl || cityDisplay) ? `?ville=${encodeURIComponent(villeFromUrl || cityDisplay)}` : ''}`)} className="border-indigo-200 text-indigo-700" data-testid="stars-plannings-evenements">
              <Link2 className="h-4 w-4 mr-2" />Plannings d&apos;événement (lien)
            </Button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card className="bg-gradient-to-br from-orange-500 to-orange-600 text-white">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div>
                  <p className="text-orange-100 text-sm">Total Stars</p>
                  <h3 className="text-3xl font-bold mt-2">{stats?.total || 0}</h3>
                </div>
                <Users className="h-12 w-12 text-orange-200 opacity-50" />
              </div>
            </CardContent>
          </Card>

          <Card 
            className="bg-gradient-to-br from-green-500 to-green-600 text-white cursor-pointer hover:from-green-600 hover:to-green-700 transition-all"
            onClick={openActiveStarsDialog}
          >
            <CardContent className="pt-6">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div>
                  <p className="text-green-100 text-sm">Stars Actives</p>
                  <h3 className="text-3xl font-bold mt-2">{stats?.actifs || 0}</h3>
                  <p className="text-green-200 text-xs mt-1">Cliquez pour voir la liste</p>
                </div>
                <TrendingUp className="h-12 w-12 text-green-200 opacity-50" />
              </div>
            </CardContent>
          </Card>

          <Card 
            className="bg-gradient-to-br from-red-500 to-red-600 text-white cursor-pointer hover:from-red-600 hover:to-red-700 transition-all"
            onClick={openInactiveStarsDialog}
          >
            <CardContent className="pt-6">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div>
                  <p className="text-red-100 text-sm">Non Actives</p>
                  <h3 className="text-3xl font-bold mt-2">{stats?.non_actifs || 0}</h3>
                  <p className="text-red-200 text-xs mt-1">Cliquez pour voir la liste</p>
                </div>
                <Calendar className="h-12 w-12 text-red-200 opacity-50" />
              </div>
            </CardContent>
          </Card>

          {/* Bouton Stars en service */}
          <Card 
            className="bg-gradient-to-br from-purple-500 to-purple-600 text-white cursor-pointer hover:from-purple-600 hover:to-purple-700 transition-all"
            onClick={() => navigate(`/ministere-stars/planning${(villeFromUrl || cityDisplay) ? `?ville=${encodeURIComponent(villeFromUrl || cityDisplay)}` : ''}`)}
          >
            <CardContent className="pt-6">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div>
                  <p className="text-purple-100 text-sm">Stars en service</p>
                  <h3 className="text-lg font-bold mt-2">Voir le planning</h3>
                </div>
                <UserCheck className="h-12 w-12 text-purple-200 opacity-50" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Lien recensement */}
        <Card>
          <CardHeader>
            <CardTitle>🔗 Lien de Recensement Public</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <p className="text-sm text-gray-600">Partagez ce lien pour permettre aux stars de s&apos;enregistrer</p>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  readOnly
                  value={lienPublic('/recensement-stars')}
                  className="flex-1 px-3 py-2 border rounded-md bg-gray-50"
                />
                <Button
                  onClick={() => {
                    navigator.clipboard.writeText(lienPublic('/recensement-stars'));
                    toast.success('Lien copié !');
                  }}
                >
                  Copier
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Lien remontées */}
        <Card>
          <CardHeader>
            <CardTitle>💬 Lien Remontées & Suggestions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <p className="text-sm text-gray-600">Partagez ce lien pour que les stars puissent faire des remontées (anonymes ou non)</p>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  readOnly
                  value={`${window.location.origin}/remontee-stars`}
                  className="flex-1 px-3 py-2 border rounded-md bg-gray-50"
                />
                <Button
                  onClick={() => {
                    navigator.clipboard.writeText(`${window.location.origin}/remontee-stars`);
                    toast.success('Lien copié !');
                  }}
                >
                  Copier
                </Button>
              </div>
              {/* Bouton pour voir les remontées - toujours visible mais redirige vers login si pas connecté */}
              <Button 
                variant="outline" 
                className="w-full mt-2 border-indigo-300 text-indigo-600 hover:bg-indigo-50"
                onClick={() => {
                  if (user && ['super_admin', 'pasteur'].includes(user.role)) {
                    navigate('/admin/remontees-stars');
                  } else {
                    // Rediriger vers login avec retour vers admin remontees
                    toast.info('Connectez-vous pour voir les remontées');
                    navigate('/login', { state: { returnTo: '/admin/remontees-stars' } });
                  }
                }}
              >
                📥 Voir les remontées reçues
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Lien Agenda Annuel */}
        <Card>
          <CardHeader>
            <CardTitle>📅 Lien Agenda Annuel des Départements</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <p className="text-sm text-gray-600">Partagez ce lien pour que les responsables de département puissent renseigner leur agenda annuel</p>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  readOnly
                  value={`${window.location.origin}/agenda-public`}
                  className="flex-1 px-3 py-2 border rounded-md bg-gray-50"
                />
                <Button
                  onClick={() => {
                    navigator.clipboard.writeText(`${window.location.origin}/agenda-public`);
                    toast.success('Lien copié !');
                  }}
                >
                  Copier
                </Button>
                <Button
                  variant="outline"
                  onClick={openGlobalAgendaDialog}
                  className="border-purple-300 text-purple-600 hover:bg-purple-50"
                >
                  <Eye className="h-4 w-4 mr-1" />
                  Voir
                </Button>
              </div>
              <p className="text-sm text-gray-500 mt-2">
                💡 Ce lien permet aux responsables de créer des événements ponctuels ou récurrents (tous les mardis, samedis, etc.)
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Liste des départements */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>📂 Départements</CardTitle>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowAddDeptDialog(true)}
              className="border-green-300 text-green-600 hover:bg-green-50"
            >
              <Plus className="h-4 w-4 mr-1" />
              Ajouter département
            </Button>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {departements.map((dept) => (
                <div key={dept} className="group relative">
                  <Button
                    onClick={() => navigate(`/ministere-stars/departement/${encodeURIComponent(dept)}`, {
                      state: { publicMode: isPublicMode, ville: getEffectiveCity() }
                    })}
                    variant="outline"
                    className={`h-auto w-full py-4 justify-between ${peutGererDepts && villeDepts ? 'pr-24' : ''}`}
                  >
                    <span className="font-medium text-left">{dept}</span>
                    <span className="text-sm bg-orange-100 text-orange-700 px-2 py-1 rounded">
                      {stats?.par_departement?.[dept] || 0}
                    </span>
                  </Button>
                  {peutGererDepts && villeDepts && (
                    <button type="button" onClick={() => renommerDepartement(dept)} aria-label={`Renommer le département ${dept}`} title="Renommer"
                      className="absolute right-10 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-slate-300 hover:bg-indigo-50 hover:text-indigo-600" data-testid={`renommer-dept-${dept}`}>
                      <Pencil className="h-4 w-4" />
                    </button>
                  )}
                  {peutGererDepts && villeDepts && (
                    <button type="button" onClick={() => retirerDepartement(dept)} aria-label={`Supprimer le département ${dept}`} title="Supprimer de la liste"
                      className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-slate-300 hover:bg-rose-50 hover:text-rose-600" data-testid={`retirer-dept-${dept}`}>
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
            {peutGererDepts && !!masques.length && (
              <div className="mt-4 border-t pt-3">
                <button type="button" onClick={() => setVoirMasques((v) => !v)} className="text-sm font-medium text-slate-500 hover:text-slate-800">
                  {voirMasques ? 'Masquer' : 'Voir'} les départements supprimés ({masques.length})
                </button>
                {voirMasques && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {masques.map((d) => (
                      <button key={d} type="button" onClick={() => retablirDepartement(d)} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-50">
                        <RotateCcw className="h-3.5 w-3.5" />Rétablir {d}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Stars multi-départements et single-département côte à côte */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Stars multi-départements */}
          <Card>
            <CardHeader>
              <CardTitle>👥 Stars servant dans plusieurs ministères</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto max-h-96">
                <table className="w-full">
                  <thead className="sticky top-0 bg-white">
                    <tr className="border-b">
                      <th className="text-left py-2 px-3 text-sm">Prénom</th>
                      <th className="text-left py-2 px-3 text-sm">Nom</th>
                      <th className="text-left py-2 px-3 text-sm">Départements</th>
                      <th className="text-center py-2 px-3 text-sm">Nb</th>
                    </tr>
                  </thead>
                  <tbody>
                    {multiDeptStars.length === 0 ? (
                      <tr>
                        <td colSpan="4" className="text-center py-8 text-gray-500">
                          Aucune star dans plusieurs ministères
                        </td>
                      </tr>
                    ) : (
                      multiDeptStars.map((star, idx) => (
                        <tr key={idx} className="border-b hover:bg-gray-50">
                          <td className="py-2 px-3 text-sm">{star.prenom}</td>
                          <td className="py-2 px-3 text-sm">{star.nom}</td>
                          <td className="py-2 px-3">
                            <div className="flex flex-wrap gap-1">
                              {star.departements.map((dept, i) => (
                                <span key={i} className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded">
                                  {dept}
                                </span>
                              ))}
                            </div>
                          </td>
                          <td className="text-center py-2 px-3">
                            <span className="font-bold text-orange-600">{star.departements.length}</span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          {/* Stars dans un seul département */}
          <Card>
            <CardHeader>
              <CardTitle>👤 Stars servant dans un seul ministère</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto max-h-96">
                <table className="w-full">
                  <thead className="sticky top-0 bg-white">
                    <tr className="border-b">
                      <th className="text-left py-2 px-3 text-sm">Prénom</th>
                      <th className="text-left py-2 px-3 text-sm">Nom</th>
                      <th className="text-left py-2 px-3 text-sm">Département</th>
                      <th className="text-center py-2 px-3 text-sm">Statut</th>
                    </tr>
                  </thead>
                  <tbody>
                    {singleDeptStars.length === 0 ? (
                      <tr>
                        <td colSpan="4" className="text-center py-8 text-gray-500">
                          Aucune star dans un seul ministère
                        </td>
                      </tr>
                    ) : (
                      singleDeptStars.map((star, idx) => (
                        <tr key={idx} className="border-b hover:bg-gray-50">
                          <td className="py-2 px-3 text-sm">{star.prenom}</td>
                          <td className="py-2 px-3 text-sm">{star.nom}</td>
                          <td className="py-2 px-3">
                            <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded">
                              {star.departement}
                            </span>
                          </td>
                          <td className="text-center py-2 px-3">
                            <span className={`text-xs px-2 py-0.5 rounded ${
                              star.statut === 'actif' 
                                ? 'bg-green-100 text-green-700' 
                                : 'bg-red-100 text-red-700'
                            }`}>
                              {star.statut === 'actif' ? 'Actif' : 'Inactif'}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Dialog - Liste Stars Actifs */}
      <Dialog open={showActiveStarsDialog} onOpenChange={setShowActiveStarsDialog}>
        <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between flex-wrap gap-3">
              <span className="flex items-center gap-2 text-green-600">
                <TrendingUp className="h-5 w-5" />
                Stars Actives ({activeStarsList.length})
              </span>
              <Button 
                data-testid="export-stars-pdf-btn"
                onClick={exportStarsPDF} 
                className="bg-[#003366] hover:bg-[#002244] text-white"
                size="sm"
              >
                <Download className="h-4 w-4 mr-1" /> Exporter PDF
              </Button>
            </DialogTitle>
          </DialogHeader>
          
          {/* KPI Cards */}
          <div className="grid grid-cols-4 gap-2 mb-4">
            <div className="bg-blue-700 text-white rounded-lg p-3 text-center">
              <div className="text-2xl font-bold">{activeStarsList.length}</div>
              <div className="text-xs opacity-90">Total Stars</div>
            </div>
            <div className="bg-green-700 text-white rounded-lg p-3 text-center">
              <div className="text-2xl font-bold">{activeStarsList.filter(s => (s.departements || [s.departement]).length >= 2).length}</div>
              <div className="text-xs opacity-90">2+ Depts</div>
            </div>
            <div className="bg-orange-600 text-white rounded-lg p-3 text-center">
              <div className="text-2xl font-bold">{activeStarsList.filter(s => (s.departements || [s.departement]).length >= 3).length}</div>
              <div className="text-xs opacity-90">3+ Depts</div>
            </div>
            <div className="bg-red-800 text-white rounded-lg p-3 text-center">
              <div className="text-2xl font-bold">{activeStarsList.filter(s => (s.departements || [s.departement]).length >= 5).length}</div>
              <div className="text-xs opacity-90">5+ Depts</div>
            </div>
          </div>
          
          {/* Barre de recherche */}
          <div className="relative mb-4">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              placeholder="Rechercher par nom ou département..."
              value={activeSearchTerm}
              onChange={(e) => setActiveSearchTerm(e.target.value)}
              className="pl-10"
              data-testid="active-stars-search"
            />
          </div>
          
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-2 px-3 text-sm">Prénom</th>
                  <th className="text-left py-2 px-3 text-sm">Nom</th>
                  <th className="text-left py-2 px-3 text-sm">Département(s)</th>
                </tr>
              </thead>
              <tbody>
                {filteredActiveStars.length === 0 ? (
                  <tr>
                    <td colSpan="3" className="text-center py-8 text-gray-500">
                      {activeSearchTerm ? 'Aucun résultat trouvé' : 'Aucune star active'}
                    </td>
                  </tr>
                ) : (
                  filteredActiveStars.map((star, idx) => (
                    <tr key={idx} className="border-b hover:bg-gray-50">
                      <td className="py-2 px-3">{star.prenom}</td>
                      <td className="py-2 px-3">{star.nom}</td>
                      <td className="py-2 px-3">
                        <div className="flex flex-wrap gap-1">
                          {(star.departements || [star.departement]).map((dept, i) => (
                            <span key={i} className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded">
                              {dept}
                            </span>
                          ))}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog - Liste Stars Non Actifs */}
      <Dialog open={showInactiveStarsDialog} onOpenChange={setShowInactiveStarsDialog}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600">
              <Calendar className="h-5 w-5" />
              Stars Non Actives ({inactiveStarsList.length})
            </DialogTitle>
          </DialogHeader>
          
          {/* Barre de recherche */}
          <div className="relative mb-4">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              placeholder="Rechercher par nom ou département..."
              value={inactiveSearchTerm}
              onChange={(e) => setInactiveSearchTerm(e.target.value)}
              className="pl-10"
              data-testid="inactive-stars-search"
            />
          </div>
          
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-2 px-3 text-sm">Prénom</th>
                  <th className="text-left py-2 px-3 text-sm">Nom</th>
                  <th className="text-left py-2 px-3 text-sm">Département(s)</th>
                </tr>
              </thead>
              <tbody>
                {filteredInactiveStars.length === 0 ? (
                  <tr>
                    <td colSpan="3" className="text-center py-8 text-gray-500">
                      {inactiveSearchTerm ? 'Aucun résultat trouvé' : 'Aucune star non active'}
                    </td>
                  </tr>
                ) : (
                  filteredInactiveStars.map((star, idx) => (
                    <tr key={idx} className="border-b hover:bg-gray-50">
                      <td className="py-2 px-3">{star.prenom}</td>
                      <td className="py-2 px-3">{star.nom}</td>
                      <td className="py-2 px-3">
                        <div className="flex flex-wrap gap-1">
                          {(star.departements || [star.departement]).map((dept, i) => (
                            <span key={i} className="text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded">
                              {dept}
                            </span>
                          ))}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog - Sélection des semaines (Stars en service) avec année */}
      <Dialog open={showServiceDialog} onOpenChange={setShowServiceDialog}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between flex-wrap gap-3">
              <span className="flex items-center gap-2">
                <UserCheck className="h-5 w-5 text-purple-600" />
                📅 Stars en service par semaine
              </span>
              <Select value={selectedYear.toString()} onValueChange={handleYearChange}>
                <SelectTrigger className="w-28">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {years.map(y => (
                    <SelectItem key={y} value={y.toString()}>{y}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p className="text-gray-600 mb-4">
              Sélectionnez une semaine pour voir les KPIs de stars en service (tous départements confondus) :
            </p>
            <div className="grid grid-cols-8 md:grid-cols-13 gap-2">
              {Array.from({ length: 52 }, (_, i) => i + 1).map(week => {
                const weekData = serviceOverview.find(w => w.semaine === week);
                const hasPlanning = weekData?.has_planning;
                const totalStars = weekData?.total_stars_en_service || 0;
                
                return (
                  <div key={week} className="relative">
                    <Button
                      onClick={() => openWeekDetail(week)}
                      variant={hasPlanning ? "default" : "outline"}
                      className={`w-12 h-12 text-sm flex flex-col p-0 ${
                        hasPlanning ? 'bg-purple-600 hover:bg-purple-700' : ''
                      }`}
                      title={`Semaine ${week}: ${totalStars} stars en service`}
                    >
                      <span className="text-xs font-bold">{week}</span>
                      {hasPlanning && (
                        <span className="text-[10px] opacity-75">{totalStars}</span>
                      )}
                    </Button>
                  </div>
                );
              })}
            </div>
            <div className="flex gap-4 mt-4 text-sm">
              <span className="flex items-center gap-2">
                <span className="w-4 h-4 bg-purple-600 rounded"></span> 
                Planning existant (nombre = stars en service)
              </span>
              <span className="flex items-center gap-2">
                <span className="w-4 h-4 border rounded"></span> 
                Pas de planning
              </span>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog - Détail d'une semaine */}
      <Dialog open={showWeekDetailDialog} onOpenChange={setShowWeekDetailDialog}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-purple-600" />
              📊 Stars en service - Semaine {selectedWeekDetail} / {selectedYear}
            </DialogTitle>
          </DialogHeader>
          
          {weekStats ? (
            <div className="space-y-4">
              {/* KPI Total */}
              <Card className="bg-gradient-to-br from-purple-100 to-purple-200 border-purple-300">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between flex-wrap gap-3">
                    <div>
                      <p className="text-purple-700 font-medium">Total Stars en service cette semaine</p>
                      <p className="text-4xl font-bold text-purple-800 mt-1">
                        {weekStats.total_stars_en_service}
                      </p>
                    </div>
                    <UserCheck className="h-16 w-16 text-purple-400" />
                  </div>
                </CardContent>
              </Card>

              {/* KPIs par type de culte - COMPACTS */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">📊 Stars par type de culte</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-2">
                    {typesCulte.map(type => {
                      const typeData = weekStats.par_type_culte?.[type] || { count: 0, membres: [] };
                      return (
                        <div key={type} className="bg-gray-50 border rounded px-3 py-2 text-center min-w-[90px]">
                          <p className="text-[10px] text-gray-600 font-medium truncate" title={type}>{type}</p>
                          <p className="text-xl font-bold text-purple-700">{typeData.count}</p>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>

              {/* Départements avec planning */}
              {weekStats.departements_avec_planning?.length > 0 && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">📂 Départements avec planning</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex flex-wrap gap-2">
                      {weekStats.departements_avec_planning.map((dept, idx) => (
                        <span 
                          key={idx} 
                          className="bg-blue-100 text-blue-700 px-3 py-1 rounded-full text-sm cursor-pointer hover:bg-blue-200"
                          onClick={() => {
                            setShowWeekDetailDialog(false);
                            setShowServiceDialog(false);
                            navigate(`/ministere-stars/departement/${encodeURIComponent(dept)}`, {
                              state: { publicMode: isPublicMode, ville: getEffectiveCity() }
                            });
                          }}
                        >
                          {dept}
                        </span>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Liste des membres en service */}
              {weekStats.membres_en_service?.length > 0 && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">👥 Membres en service ({weekStats.membres_en_service.length})</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto">
                      {weekStats.membres_en_service.sort().map((nom, idx) => (
                        <span key={idx} className="bg-green-100 text-green-700 px-2 py-1 rounded-full text-xs">
                          {nom}
                        </span>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              {weekStats.total_stars_en_service === 0 && (
                <div className="text-center py-8 text-gray-500">
                  <p>Aucune star planifiée pour cette semaine</p>
                  <p className="text-sm mt-2">Créez des plannings dans les différents départements</p>
                </div>
              )}
            </div>
          ) : (
            <div className="flex justify-center items-center h-32">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600"></div>
            </div>
          )}
          
          <div className="flex gap-2 mt-4">
            <Button variant="outline" onClick={() => setShowWeekDetailDialog(false)} className="flex-1">
              Fermer
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog - Agenda Global de tous les départements (temps de prière + activités) */}
      <Dialog open={showGlobalAgendaDialog} onOpenChange={setShowGlobalAgendaDialog}>
        <DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between flex-wrap gap-2">
              <span className="flex items-center gap-2">
                <Table className="h-5 w-5 text-purple-600" />
                📅 Agenda Global des Départements
              </span>
              <div className="flex flex-wrap gap-2">
                <Select value={globalAgendaMonth.toString()} onValueChange={(v) => {
                  setGlobalAgendaMonth(parseInt(v));
                  setTimeout(loadGlobalAgenda, 100);
                }}>
                  <SelectTrigger className="w-32">
                    <SelectValue placeholder="Mois" />
                  </SelectTrigger>
                  <SelectContent>
                    {moisNoms.map((nom, idx) => (
                      <SelectItem key={idx+1} value={(idx+1).toString()}>{nom}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={globalAgendaYear.toString()} onValueChange={(v) => {
                  setGlobalAgendaYear(parseInt(v));
                  setTimeout(loadGlobalAgenda, 100);
                }}>
                  <SelectTrigger className="w-24">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {years.map(y => (
                      <SelectItem key={y} value={y.toString()}>{y}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </DialogTitle>
          </DialogHeader>
          
          <div className="py-4">
            <p className="text-gray-600 mb-4 text-lg font-medium">
              📆 {moisNoms[globalAgendaMonth - 1]} {globalAgendaYear}
              {effectiveCity && <span className="text-indigo-600 ml-2">- {effectiveCity}</span>}
            </p>
            
            {loadingGlobalAgenda ? (
              <div className="flex justify-center items-center h-32">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600"></div>
              </div>
            ) : globalAgendaData.length === 0 ? (
              <div className="text-center py-12 text-gray-500">
                <Calendar className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>Aucune donnée trouvée pour ce mois</p>
                <p className="text-sm mt-2">Les départements n&apos;ont pas encore renseigné leur agenda</p>
              </div>
            ) : (
              <div className="border rounded-lg overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-purple-100">
                    <tr>
                      <th className="p-3 text-left font-bold text-purple-900 w-40">Département</th>
                      <th className="p-3 text-left font-bold text-purple-900">🙏 Temps de Prière</th>
                      <th className="p-3 text-left font-bold text-purple-900">📌 Activités</th>
                    </tr>
                  </thead>
                  <tbody>
                    {globalAgendaData.map((dept, idx) => (
                      <tr key={idx} className="border-t hover:bg-gray-50">
                        <td className="p-3 align-top">
                          <span className="bg-orange-100 text-orange-800 px-3 py-1.5 rounded font-semibold text-sm">
                            {dept.departement}
                          </span>
                        </td>
                        <td className="p-3 align-top">
                          {dept.temps_priere ? (
                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <span className="text-blue-600 font-medium">{dept.temps_priere.jour}</span>
                                {dept.temps_priere.heure && (
                                  <span className="text-gray-600">à {dept.temps_priere.heure}</span>
                                )}
                              </div>
                              <div className="text-xs text-gray-500">
                                {dept.temps_priere.frequence === 'hebdomadaire' && '📅 Chaque semaine'}
                                {dept.temps_priere.frequence === 'bimensuel' && '📅 2 fois par mois'}
                                {dept.temps_priere.frequence === 'mensuel' && '📅 1 fois par mois'}
                              </div>
                            </div>
                          ) : (
                            <span className="text-gray-400 italic text-xs">Non configuré</span>
                          )}
                        </td>
                        <td className="p-3 align-top">
                          {dept.activites && dept.activites.length > 0 ? (
                            <div className="space-y-2">
                              {/* Grouper les activités par titre pour éviter les doublons de récurrence */}
                              {Object.values(dept.activites.reduce((acc, act) => {
                                const key = act.titre || 'Sans titre';
                                if (!acc[key]) {
                                  acc[key] = { ...act, count: 1 };
                                } else {
                                  acc[key].count++;
                                }
                                return acc;
                              }, {})).map((act, actIdx) => (
                                <div key={actIdx} className="bg-gray-50 rounded p-2 border-l-3 border-purple-400">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="font-medium text-gray-800">{act.titre}</span>
                                    <span className={`px-2 py-0.5 rounded text-xs ${
                                      act.statut === 'Fait' ? 'bg-green-100 text-green-700' :
                                      act.statut === 'En retard' ? 'bg-red-100 text-red-700' :
                                      act.statut === 'Pas fait' ? 'bg-gray-100 text-gray-700' :
                                      'bg-blue-100 text-blue-700'
                                    }`}>
                                      {act.statut || 'Planifié'}
                                    </span>
                                    {/* Afficher la fréquence */}
                                    {act.count > 1 && (
                                      <span className="px-2 py-0.5 rounded text-xs bg-purple-100 text-purple-700">
                                        🔄 {act.count}x / mois
                                      </span>
                                    )}
                                    {act.frequence && (
                                      <span className="px-2 py-0.5 rounded text-xs bg-indigo-100 text-indigo-700">
                                        {act.frequence === 'hebdomadaire' ? '📅 Hebdo' :
                                         act.frequence === 'bimensuel' ? '📅 2x/mois' :
                                         act.frequence === 'mensuel' ? '📅 Mensuel' :
                                         act.frequence === 'ponctuel' ? '📅 Ponctuel' : act.frequence}
                                      </span>
                                    )}
                                  </div>
                                  {act.description && (
                                    <p className="text-xs text-gray-600 mt-1">{act.description}</p>
                                  )}
                                </div>
                              ))}
                            </div>
                          ) : (
                            <span className="text-gray-400 italic text-xs">Aucune activité ce mois</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          
          <div className="flex gap-2 pt-4 border-t">
            <Button variant="outline" onClick={() => setShowGlobalAgendaDialog(false)} className="flex-1">
              Fermer
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog - Ajouter un département */}
      <Dialog open={showAddDeptDialog} onOpenChange={setShowAddDeptDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Plus className="h-5 w-5 text-green-600" />
              Ajouter un nouveau département
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div>
              <label className="text-sm font-medium text-gray-700 mb-2 block">
                Nom du département
              </label>
              <Input
                value={newDeptName}
                onChange={(e) => setNewDeptName(e.target.value)}
                placeholder="Ex: Département Média"
                className="w-full"
              />
            </div>
            <p className="text-sm text-gray-500">
              💡 Ce département sera ajouté à la liste et disponible pour le recensement des stars.
            </p>
          </div>
          
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setShowAddDeptDialog(false)} className="flex-1">
              Annuler
            </Button>
            <Button onClick={handleAddDepartement} className="flex-1 bg-green-600 hover:bg-green-700">
              Ajouter
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </LayoutMinistereStars>
  );
};

export default MinistereStarsDashboardPage;
