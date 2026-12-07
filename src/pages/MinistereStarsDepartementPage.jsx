import React, { useState, useEffect } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import LayoutMinistereStars from '../components/LayoutMinistereStars';
import { getUser } from '../utils/api';
import { formatCityWithCountry } from '../utils/cityUtils';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../components/ui/dialog';
import { Checkbox } from '../components/ui/checkbox';
import { ArrowLeft, Users, CheckCircle, XCircle, Plus, Trash2, Calendar, Eye, Edit, UserCheck, FileDown, Lock } from 'lucide-react';
import { toast } from 'sonner';
import jsPDF from 'jspdf';
import 'jspdf-autotable';
import { useSelectedCity } from '../contexts/SelectedCityContext';

const MinistereStarsDepartementPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { departement } = useParams();
  const user = getUser();
  const { selectedCity } = useSelectedCity();
  
  // Détecter le mode public (venant de /select-ville-stars ou accès direct sans login)
  const isPublicMode = location.state?.publicMode || !user;
  const publicVille = location.state?.ville;
  
  const [stars, setStars] = useState([]);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showPlanningDialog, setShowPlanningDialog] = useState(false);
  const [showWeekPlanningDialog, setShowWeekPlanningDialog] = useState(false);
  const [selectedWeek, setSelectedWeek] = useState(null);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [cities, setCities] = useState([]);
  const [plannings, setPlannings] = useState([]);
  const [currentPlanning, setCurrentPlanning] = useState({ entries: [] });
  const [isEditMode, setIsEditMode] = useState(false);
  const [showCodeDialog, setShowCodeDialog] = useState(false);
  const [codeInput, setCodeInput] = useState('');
  const [showExportDialog, setShowExportDialog] = useState(false);
  const [exportFromWeek, setExportFromWeek] = useState(1);
  const [exportToWeek, setExportToWeek] = useState(52);
  const [exportMonth, setExportMonth] = useState('');
  const [newStar, setNewStar] = useState({
    prenom: '',
    nom: '',
    jour_naissance: '',
    mois_naissance: '',
    ville: ''
  });
  const [loading, setLoading] = useState(true);
  
  // États pour la gestion des conflits de planning
  const [showConflictDialog, setShowConflictDialog] = useState(false);
  const [conflictInfo, setConflictInfo] = useState(null);
  const [pendingSelection, setPendingSelection] = useState(null);

  const mois = [
    { value: 1, label: 'Janvier' },
    { value: 2, label: 'Février' },
    { value: 3, label: 'Mars' },
    { value: 4, label: 'Avril' },
    { value: 5, label: 'Mai' },
    { value: 6, label: 'Juin' },
    { value: 7, label: 'Juillet' },
    { value: 8, label: 'Août' },
    { value: 9, label: 'Septembre' },
    { value: 10, label: 'Octobre' },
    { value: 11, label: 'Novembre' },
    { value: 12, label: 'Décembre' }
  ];

  const typesCulte = [
    'Culte 1', 
    'Culte 2', 
    'EJP', 
    'Tous les cultes',
    'Événements spéciaux'
  ];

  const years = [2025, 2026, 2027, 2028, 2029, 2030];

  // Permissions: pasteur/superadmin = tout, responsable_eglise = sa ville, respo_departement = tout, star = lecture
  // En mode public, permettre l'édition du planning (demande utilisateur)
  const canEditPlanning = true; // Modification du planning rendue publique
  const canEdit = !isPublicMode && user?.role && ['super_admin', 'pasteur', 'responsable_eglise', 'respo_departement'].includes(user.role);
  const canView = isPublicMode || (user?.role && ['super_admin', 'pasteur', 'responsable_eglise', 'respo_departement', 'star'].includes(user.role));

  // Déterminer la ville effective pour le filtrage
  const getEffectiveCity = () => {
    // Mode public: utiliser la ville passée en state
    if (isPublicMode && publicVille) {
      return publicVille;
    }
    // responsable_eglise voit seulement sa ville
    if (user?.role === 'responsable_eglise') {
      return user.city;
    }
    // pasteur/superadmin/respo_departement utilisent le filtre global selectedCity
    if (['super_admin', 'pasteur', 'respo_departement'].includes(user?.role)) {
      return selectedCity && selectedCity !== 'all' ? selectedCity : null;
    }
    // star: utilise aussi le filtre global
    if (user?.role === 'star') {
      return selectedCity && selectedCity !== 'all' ? selectedCity : null;
    }
    return null;
  };

  // Recharger quand selectedCity change
  useEffect(() => {
    // En mode public, toujours autoriser l'accès
    if (!isPublicMode && !user) {
      navigate('/');
      return;
    }
    setLoading(true);
    loadStars();
    loadCities();
  }, [departement, selectedCity, isPublicMode, publicVille]);

  useEffect(() => {
    if (showPlanningDialog) {
      loadPlannings();
    }
  }, [selectedYear, showPlanningDialog]);

  const loadCities = async () => {
    try {
      const response = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/cities`);
      const data = await response.json();
      setCities(data || []);
    } catch (error) {
      console.error('Error loading cities:', error);
    }
  };

  const loadPlannings = async () => {
    try {
      // Essayer d'abord avec auth, sinon public
      const token = localStorage.getItem('token');
      let response;
      if (token) {
        response = await fetch(
          `${import.meta.env.VITE_BACKEND_URL}/api/stars/planning/${encodeURIComponent(departement)}?annee=${selectedYear}`,
          { headers: { 'Authorization': `Bearer ${token}` } }
        );
      }
      if (!response || !response.ok) {
        response = await fetch(
          `${import.meta.env.VITE_BACKEND_URL}/api/stars/planning-public/${encodeURIComponent(departement)}?annee=${selectedYear}`
        );
      }
      const data = await response.json();
      setPlannings(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Error loading plannings:', error);
      setPlannings([]);
    }
  };

  const loadStars = async () => {
    try {
      const effectiveCity = getEffectiveCity();
      
      // Utiliser l'endpoint public en mode public, sinon l'endpoint authentifié
      let url;
      let headers = {};
      
      if (isPublicMode) {
        url = `${import.meta.env.VITE_BACKEND_URL}/api/stars/public/departement/${encodeURIComponent(departement)}`;
        if (effectiveCity) {
          url += `?ville=${encodeURIComponent(effectiveCity)}`;
        }
      } else {
        url = `${import.meta.env.VITE_BACKEND_URL}/api/stars/departement/${encodeURIComponent(departement)}`;
        if (effectiveCity) {
          url += `?ville=${encodeURIComponent(effectiveCity)}`;
        }
        headers = { 'Authorization': `Bearer ${localStorage.getItem('token')}` };
      }
      
      const response = await fetch(url, { headers });
      const data = await response.json();
      if (!response.ok || !Array.isArray(data)) {
        setStars([]);
        if (response.status === 401 || response.status === 403) toast.error("Accès refusé à ce département");
        return;
      }
      setStars(data);
    } catch (error) {
      toast.error('Erreur de chargement');
    } finally {
      setLoading(false);
    }
  };

  const handleStatutChange = async (starId, newStatut) => {
    // Si pas connecté, rediriger vers login
    if (!user) {
      toast.info('Connectez-vous pour modifier le statut');
      navigate('/login', { state: { returnTo: window.location.pathname } });
      return;
    }
    
    if (!canEdit) {
      toast.error('Vous n\'avez pas les droits pour modifier');
      return;
    }
    try {
      const response = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/api/stars/${starId}`,
        {
          method: 'PUT',
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ statut: newStatut })
        }
      );
      if (!response.ok) throw new Error('Erreur');
      toast.success('Statut mis à jour');
      loadStars();
    } catch (error) {
      toast.error('Erreur de mise à jour');
    }
  };

  const handleAddStar = async (e) => {
    e.preventDefault();
    if (!newStar.prenom || !newStar.nom || !newStar.jour_naissance || !newStar.mois_naissance || !newStar.ville) {
      toast.error('Veuillez remplir tous les champs');
      return;
    }
    const jour = parseInt(newStar.jour_naissance);
    const moisVal = parseInt(newStar.mois_naissance);
    if (jour < 1 || jour > 31) {
      toast.error('Jour invalide (1-31)');
      return;
    }
    try {
      const token = localStorage.getItem('token');
      const headers = { 'Content-Type': 'application/json' };
      let url = `${import.meta.env.VITE_BACKEND_URL}/api/stars/public/register`;
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
        url = `${import.meta.env.VITE_BACKEND_URL}/api/stars`;
      }
      const response = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          prenom: newStar.prenom,
          nom: newStar.nom,
          jour_naissance: jour,
          mois_naissance: moisVal,
          departements: [decodeURIComponent(departement)],
          ville: newStar.ville
        })
      });
      if (!response.ok) throw new Error('Erreur');
      toast.success('⭐ Star ajoutée avec succès !');
      setShowAddDialog(false);
      setNewStar({ prenom: '', nom: '', jour_naissance: '', mois_naissance: '', ville: '' });
      loadStars();
    } catch (error) {
      toast.error('Erreur lors de l\'ajout');
    }
  };

  const handleDeleteStar = async (starId, starName) => {
    if (!window.confirm(`Êtes-vous sûr de vouloir supprimer ${starName} ?`)) return;
    try {
      const token = localStorage.getItem('token');
      let url = `${import.meta.env.VITE_BACKEND_URL}/api/stars/public/${starId}`;
      const headers = {};
      if (token) {
        url = `${import.meta.env.VITE_BACKEND_URL}/api/stars/${starId}`;
        headers['Authorization'] = `Bearer ${token}`;
      }
      const response = await fetch(url, {
        method: 'DELETE',
        headers
      });
      if (!response.ok) throw new Error('Erreur');
      toast.success('Star supprimée');
      loadStars();
    } catch (error) {
      toast.error('Erreur lors de la suppression');
    }
  };

  // Planning functions
  const openWeekPlanning = async (week) => {
    setSelectedWeek(week);
    try {
      const response = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/api/stars/planning/${encodeURIComponent(departement)}/${week}/${selectedYear}`,
        { headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` } }
      );
      const data = await response.json();
      setCurrentPlanning(data || { entries: [] });
      setIsEditMode(false);
    } catch (error) {
      setCurrentPlanning({ entries: [] });
      setIsEditMode(false);
    }
    setShowWeekPlanningDialog(true);
  };

  const addPlanningEntry = () => {
    if (!canEditPlanning || !isEditMode) return;
    setCurrentPlanning(prev => ({
      ...prev,
      entries: [...(prev.entries || []), { 
        type_culte: '', 
        role: '', // Rôle libre (saisie manuelle)
        membre_ids: [], 
        membres_noms: [],
        commentaire: '' 
      }]
    }));
  };

  const updatePlanningEntry = (index, field, value) => {
    if (!canEditPlanning || !isEditMode) return;
    setCurrentPlanning(prev => {
      const newEntries = [...prev.entries];
      newEntries[index] = { ...newEntries[index], [field]: value };
      return { ...prev, entries: newEntries };
    });
  };

  // Vérifier si une star a un conflit de planning
  const checkScheduleConflict = async (starId, starName) => {
    try {
      const headers = user ? { 'Authorization': `Bearer ${localStorage.getItem('token')}` } : {};
      const response = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/api/stars/check-conflict?star_id=${starId}&semaine=${selectedWeek}&annee=${selectedYear}&departement=${encodeURIComponent(decodeURIComponent(departement))}`,
        { headers }
      );
      if (response.ok) {
        const data = await response.json();
        return data; // { has_conflict: bool, conflict_department: string }
      }
    } catch (error) {
      console.error('Error checking conflict:', error);
    }
    return { has_conflict: false };
  };

  const toggleMemberSelection = async (index, starId, starName) => {
    if (!canEditPlanning || !isEditMode) return;
    
    // Vérifier si on ajoute (pas de suppression)
    const entry = currentPlanning.entries[index];
    const memberIds = entry.membre_ids || [];
    const isAdding = !memberIds.includes(starId);
    
    if (isAdding) {
      // Vérifier les conflits
      const conflict = await checkScheduleConflict(starId, starName);
      
      if (conflict.has_conflict) {
        // Afficher le dialog de conflit
        setConflictInfo({
          starName,
          conflictDepartment: conflict.conflict_department,
          culte: conflict.conflict_culte || ''
        });
        setPendingSelection({ index, starId, starName });
        setShowConflictDialog(true);
        return;
      }
    }
    
    // Pas de conflit ou suppression, continuer normalement
    performMemberSelection(index, starId, starName);
  };

  const performMemberSelection = (index, starId, starName) => {
    setCurrentPlanning(prev => {
      const newEntries = [...prev.entries];
      const entry = newEntries[index];
      const memberIds = [...(entry.membre_ids || [])];
      const memberNames = [...(entry.membres_noms || [])];
      
      const existingIndex = memberIds.indexOf(starId);
      if (existingIndex > -1) {
        memberIds.splice(existingIndex, 1);
        memberNames.splice(existingIndex, 1);
      } else {
        memberIds.push(starId);
        memberNames.push(starName);
      }
      
      newEntries[index] = { 
        ...entry, 
        membre_ids: memberIds,
        membres_noms: memberNames
      };
      return { ...prev, entries: newEntries };
    });
  };

  const handleForceSchedule = () => {
    if (pendingSelection) {
      performMemberSelection(pendingSelection.index, pendingSelection.starId, pendingSelection.starName);
      toast.info(`${pendingSelection.starName} programmé(e) malgré le conflit`);
    }
    setShowConflictDialog(false);
    setConflictInfo(null);
    setPendingSelection(null);
  };

  const handleCancelConflict = () => {
    setShowConflictDialog(false);
    setConflictInfo(null);
    setPendingSelection(null);
  };

  const removePlanningEntry = (index) => {
    if (!canEditPlanning || !isEditMode) return;
    setCurrentPlanning(prev => ({
      ...prev,
      entries: prev.entries.filter((_, i) => i !== index)
    }));
  };

  const savePlanning = async () => {
    try {
      // Utiliser l'endpoint public si pas connecté, sinon l'endpoint authentifié
      let url, headers;
      if (user) {
        url = `${import.meta.env.VITE_BACKEND_URL}/api/stars/planning`;
        headers = {
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
          'Content-Type': 'application/json'
        };
      } else {
        // Endpoint public pour modification sans authentification
        url = `${import.meta.env.VITE_BACKEND_URL}/api/stars/planning-public/${encodeURIComponent(departement)}/${selectedWeek}/${selectedYear}`;
        headers = { 'Content-Type': 'application/json' };
      }
      
      const response = await fetch(url, {
        method: user ? 'POST' : 'PUT',
        headers,
        body: JSON.stringify(user ? {
          departement: decodeURIComponent(departement),
          semaine: selectedWeek,
          annee: selectedYear,
          entries: currentPlanning.entries
        } : {
          entries: currentPlanning.entries
        })
      });
      if (!response.ok) throw new Error('Erreur');
      toast.success('Planning enregistré !');
      loadPlannings();
      setIsEditMode(false);
    } catch (error) {
      toast.error('Erreur lors de l\'enregistrement');
    }
  };

  const deletePlanning = async (week) => {
    if (!canEdit) {
      toast.error('Vous n\'avez pas les droits pour supprimer');
      return;
    }
    if (!window.confirm(`Supprimer le planning de la semaine ${week} ?`)) return;
    try {
      const response = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/api/stars/planning/${encodeURIComponent(departement)}/${week}/${selectedYear}`,
        {
          method: 'DELETE',
          headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
        }
      );
      if (!response.ok) throw new Error('Erreur');
      toast.success('Planning supprimé');
      loadPlannings();
    } catch (error) {
      toast.error('Erreur lors de la suppression');
    }
  };

  const hasPlanning = (week) => {
    return plannings.some(p => p.semaine === week && p.annee === selectedYear);
  };

  // Vérification du code pour modifier
  const handleRequestEdit = () => {
    setCodeInput('');
    setShowCodeDialog(true);
  };

  const verifyCode = async () => {
    try {
      const res = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/stars/verify-planning-code`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: codeInput })
      });
      const data = await res.json();
      if (data.valid) {
        setShowCodeDialog(false);
        setIsEditMode(true);
        toast.success('Code validé');
      } else {
        toast.error('Code incorrect');
      }
    } catch { toast.error('Erreur de vérification'); }
  };

  // Export PDF du planning
  const getWeekDateRange = (week, year) => {
    const jan1 = new Date(year, 0, 1);
    const days = (week - 1) * 7;
    const start = new Date(jan1.getTime() + days * 86400000);
    // Adjust to Monday
    const day = start.getDay();
    const diff = start.getDate() - day + (day === 0 ? -6 : 1);
    start.setDate(diff);
    const end = new Date(start);
    end.setDate(end.getDate() + 6);
    return `${start.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })} - ${end.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })}`;
  };

  const monthToWeeks = (month, year) => {
    const firstDay = new Date(year, month - 1, 1);
    const lastDay = new Date(year, month, 0);
    const getWeek = (d) => {
      const oneJan = new Date(d.getFullYear(), 0, 1);
      return Math.ceil(((d - oneJan) / 86400000 + oneJan.getDay() + 1) / 7);
    };
    return { from: getWeek(firstDay), to: getWeek(lastDay) };
  };

  const handleMonthChange = (m) => {
    setExportMonth(m);
    if (m) {
      const { from, to } = monthToWeeks(parseInt(m), selectedYear);
      setExportFromWeek(from);
      setExportToWeek(to);
    }
  };

  const exportPlanningPDF = () => {
    const doc = new jsPDF('l', 'mm', 'a4');
    const deptName = decodeURIComponent(departement);
    const filteredPlannings = plannings.filter(p => p.annee === selectedYear && p.semaine >= exportFromWeek && p.semaine <= exportToWeek);
    filteredPlannings.sort((a, b) => a.semaine - b.semaine);

    // Header
    doc.setFillColor(88, 28, 135); // purple-900
    doc.rect(0, 0, 297, 28, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(18);
    doc.setFont('helvetica', 'bold');
    doc.text(`Planning - ${deptName}`, 14, 13);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text(`Semaines ${exportFromWeek} à ${exportToWeek} - ${selectedYear}`, 14, 22);
    doc.text(`Exporté le ${new Date().toLocaleDateString('fr-FR')}`, 240, 13);

    let yPos = 34;

    if (filteredPlannings.length === 0) {
      doc.setTextColor(100, 100, 100);
      doc.setFontSize(12);
      doc.text('Aucun planning pour cette période', 14, yPos);
    } else {
      filteredPlannings.forEach((p, idx) => {
        if (yPos > 180) { doc.addPage(); yPos = 15; }

        // Semaine header
        doc.setFillColor(139, 92, 246); // purple-500
        doc.rect(14, yPos, 269, 7, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(9);
        doc.setFont('helvetica', 'bold');
        doc.text(`Semaine ${p.semaine} (${getWeekDateRange(p.semaine, p.annee)})`, 16, yPos + 5);
        yPos += 9;

        const entries = p.entries || [];
        if (entries.length > 0) {
          const rows = entries.map(e => [
            e.type_culte || '-',
            e.role_service || '-',
            (e.membres || []).join(', ') || '-',
            e.note || '-'
          ]);

          doc.autoTable({
            startY: yPos,
            head: [['Type Culte', 'Rôle/Service', 'Membres', 'Note']],
            body: rows,
            styles: { fontSize: 8, cellPadding: 2 },
            headStyles: { fillColor: [233, 213, 255], textColor: [88, 28, 135], fontStyle: 'bold' },
            margin: { left: 14, right: 14 },
            columnStyles: { 0: { cellWidth: 35 }, 1: { cellWidth: 45 }, 2: { cellWidth: 130 }, 3: { cellWidth: 55 } }
          });
          yPos = doc.lastAutoTable.finalY + 6;
        } else {
          doc.setTextColor(150, 150, 150);
          doc.setFontSize(8);
          doc.text('  Aucune entrée', 16, yPos + 4);
          yPos += 8;
        }
      });
    }

    doc.save(`Planning_${deptName}_S${exportFromWeek}-S${exportToWeek}_${selectedYear}.pdf`);
    toast.success('PDF exporté !');
    setShowExportDialog(false);
  };


  // Calculer les KPIs du planning
  const calculatePlanningKPIs = () => {
    const entries = currentPlanning.entries || [];
    const kpisByType = {};
    let totalStarsEnService = 0;
    const uniqueMembers = new Set();

    typesCulte.forEach(type => {
      kpisByType[type] = { count: 0, membres: new Set() };
    });

    entries.forEach(entry => {
      const type = entry.type_culte;
      const members = entry.membre_ids || [];
      
      if (type && kpisByType[type]) {
        members.forEach(m => {
          kpisByType[type].membres.add(m);
          uniqueMembers.add(m);
        });
        kpisByType[type].count = kpisByType[type].membres.size;
      }
    });

    totalStarsEnService = uniqueMembers.size;

    return { kpisByType, totalStarsEnService };
  };

  const actifs = stars.filter(s => s.statut === 'actif').length;
  const nonActifs = stars.filter(s => s.statut === 'non_actif').length;

  // Ville affichée
  const effectiveCity = getEffectiveCity();
  const cityDisplay = user?.role === 'responsable_eglise' ? user.city : effectiveCity;

  if (loading) {
    return (
      <LayoutMinistereStars>
        <div className="flex justify-center items-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-600"></div>
        </div>
      </LayoutMinistereStars>
    );
  }

  const planningKPIs = calculatePlanningKPIs();

  return (
    <LayoutMinistereStars>
      <div className="space-y-6 p-6">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">⭐ {decodeURIComponent(departement)}</h1>
            <p className="text-gray-500 mt-1">
              Liste des stars du département
              {cityDisplay && (
                <span className="ml-2 text-indigo-600 font-medium">({cityDisplay})</span>
              )}
            </p>
            {user?.role === 'star' && (
              <p className="text-amber-600 text-sm mt-1 flex items-center gap-1">
                <Eye className="h-4 w-4" /> Mode lecture seule
              </p>
            )}
          </div>
          <Button variant="outline" onClick={() => navigate('/ministere-stars/dashboard')}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Retour
          </Button>
        </div>

        {/* Bouton Voir Planning et Agenda */}
        <div className="flex flex-wrap gap-2">
          <Button 
            onClick={() => setShowPlanningDialog(true)} 
            className="bg-purple-600 hover:bg-purple-700"
          >
            <Calendar className="h-4 w-4 mr-2" />
            📅 {canEdit ? 'Gérer le Planning' : 'Voir le Planning'}
          </Button>
          <Button 
            onClick={() => navigate(`/agenda-departement/${encodeURIComponent(departement)}`, {
              state: { publicMode: isPublicMode, ville: effectiveCity }
            })} 
            variant="outline"
            className="border-orange-500 text-orange-600 hover:bg-orange-50"
          >
            <Calendar className="h-4 w-4 mr-2" />
            📆 Voir l&apos;Agenda Annuel
          </Button>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="bg-gradient-to-br from-blue-500 to-blue-600 text-white">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div>
                  <p className="text-blue-100 text-sm">Total</p>
                  <h3 className="text-3xl font-bold mt-2">{stars.length}</h3>
                </div>
                <Users className="h-12 w-12 text-blue-200 opacity-50" />
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-green-500 to-green-600 text-white">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div>
                  <p className="text-green-100 text-sm">Actifs</p>
                  <h3 className="text-3xl font-bold mt-2">{actifs}</h3>
                </div>
                <CheckCircle className="h-12 w-12 text-green-200 opacity-50" />
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-red-500 to-red-600 text-white">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div>
                  <p className="text-red-100 text-sm">Non Actifs</p>
                  <h3 className="text-3xl font-bold mt-2">{nonActifs}</h3>
                </div>
                <XCircle className="h-12 w-12 text-red-200 opacity-50" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Tableau des stars */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Liste des Stars</CardTitle>
            <Button onClick={() => setShowAddDialog(true)} className="bg-orange-600 hover:bg-orange-700">
              <Plus className="h-4 w-4 mr-2" />
              Ajouter
            </Button>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b bg-gray-50">
                    <th className="text-center py-3 px-4 bg-gray-50"></th>
                    <th className="text-left py-3 px-4">Prénom</th>
                    <th className="text-left py-3 px-4">Nom</th>
                    <th className="text-center py-3 px-4">Anniversaire</th>
                    <th className="text-left py-3 px-4">Ville</th>
                    <th className="text-left py-3 px-4">Autres Dép.</th>
                    <th className="text-center py-3 px-4">Statut</th>
                  </tr>
                </thead>
                <tbody>
                  {stars.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-center py-8 text-gray-500">
                        Aucune star dans ce département {cityDisplay && `pour ${cityDisplay}`}
                      </td>
                    </tr>
                  ) : (
                    stars.map((star, idx) => (
                      <tr key={idx} className="border-b hover:bg-gray-50">
                        <td className="text-center py-3 px-4">
                          <Button
                            onClick={() => handleDeleteStar(star.id, `${star.prenom} ${star.nom}`)}
                            variant="ghost"
                            size="sm"
                            className="text-red-500 hover:text-red-700 hover:bg-red-100 p-2"
                          >
                            <Trash2 className="h-5 w-5" />
                          </Button>
                        </td>
                        <td className="py-3 px-4 font-medium">{star.prenom}</td>
                        <td className="py-3 px-4">{star.nom}</td>
                        <td className="text-center py-3 px-4">
                          {String(star.jour_naissance).padStart(2, '0')}/{String(star.mois_naissance).padStart(2, '0')}
                        </td>
                        <td className="py-3 px-4">
                          <span className="text-xs bg-indigo-100 text-indigo-700 px-2 py-1 rounded">
                            {star.ville || '-'}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex flex-wrap gap-1">
                            {star.departements.filter(d => d !== decodeURIComponent(departement)).map((dept, i) => (
                              <span key={i} className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded">
                                {dept}
                              </span>
                            ))}
                            {star.departements.filter(d => d !== decodeURIComponent(departement)).length === 0 && '-'}
                          </div>
                        </td>
                        <td className="text-center py-3 px-4">
                          {canEdit ? (
                            <Select value={star.statut} onValueChange={(value) => handleStatutChange(star.id, value)}>
                              <SelectTrigger className={`w-28 ${star.statut === 'actif' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="actif">✅ Actif</SelectItem>
                                <SelectItem value="non_actif">❌ Non Actif</SelectItem>
                              </SelectContent>
                            </Select>
                          ) : (
                            <span className={`px-2 py-1 rounded text-xs ${star.statut === 'actif' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                              {star.statut === 'actif' ? '✅ Actif' : '❌ Non Actif'}
                            </span>
                          )}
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

      {/* Dialog pour ajouter une star */}
      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>⭐ Ajouter une Star</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleAddStar} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Prénom *</Label>
                  <Input value={newStar.prenom} onChange={(e) => setNewStar({...newStar, prenom: e.target.value})} />
                </div>
                <div className="space-y-2">
                  <Label>Nom *</Label>
                  <Input value={newStar.nom} onChange={(e) => setNewStar({...newStar, nom: e.target.value})} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Jour *</Label>
                  <Input type="number" min="1" max="31" value={newStar.jour_naissance} onChange={(e) => setNewStar({...newStar, jour_naissance: e.target.value})} />
                </div>
                <div className="space-y-2">
                  <Label>Mois *</Label>
                  <select value={newStar.mois_naissance} onChange={(e) => setNewStar({...newStar, mois_naissance: e.target.value})} className="w-full px-3 py-2 border rounded-md">
                    <option value="">...</option>
                    {mois.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
                  </select>
                </div>
              </div>
              <div className="space-y-2">
                <Label>Ville *</Label>
                <select value={newStar.ville} onChange={(e) => setNewStar({...newStar, ville: e.target.value})} className="w-full px-3 py-2 border rounded-md">
                  <option value="">...</option>
                  {cities.map(city => <option key={city.id} value={city.name}>{formatCityWithCountry(city)}</option>)}
                </select>
              </div>
              <div className="flex gap-2 pt-4">
                <Button type="button" variant="outline" onClick={() => setShowAddDialog(false)} className="flex-1">Annuler</Button>
                <Button type="submit" className="flex-1 bg-orange-600 hover:bg-orange-700">Enregistrer</Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>

      {/* Dialog Planning - Sélection des semaines */}
      <Dialog open={showPlanningDialog} onOpenChange={setShowPlanningDialog}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between flex-wrap gap-3">
              <span>📅 Planning - {decodeURIComponent(departement)}</span>
              <Select value={selectedYear.toString()} onValueChange={(v) => setSelectedYear(parseInt(v))}>
                <SelectTrigger className="w-28">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {years.map(y => <SelectItem key={y} value={y.toString()}>{y}</SelectItem>)}
                </SelectContent>
              </Select>
            </DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p className="text-gray-600 mb-4">
              {canEdit ? 'Sélectionnez une semaine :' : 'Consultez le planning :'}
            </p>
            <div className="grid grid-cols-8 md:grid-cols-13 gap-2">
              {Array.from({ length: 52 }, (_, i) => i + 1).map(week => (
                <div key={week} className="relative group">
                  {canEdit && hasPlanning(week) && (
                    <button
                      onClick={() => deletePlanning(week)}
                      className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs opacity-0 group-hover:opacity-100 z-10"
                    >
                      ×
                    </button>
                  )}
                  <Button
                    onClick={() => openWeekPlanning(week)}
                    variant={hasPlanning(week) ? "default" : "outline"}
                    className={`w-12 h-12 text-sm ${hasPlanning(week) ? 'bg-purple-600 hover:bg-purple-700' : ''}`}
                  >
                    {week}
                  </Button>
                </div>
              ))}
            </div>
            <div className="flex gap-4 mt-4 text-sm">
              <span className="flex items-center gap-2"><span className="w-4 h-4 bg-purple-600 rounded"></span> Planning existant</span>
              <span className="flex items-center gap-2"><span className="w-4 h-4 border rounded"></span> Pas de planning</span>
              <Button size="sm" variant="outline" className="ml-auto" onClick={() => setShowExportDialog(true)}>
                <FileDown className="h-4 w-4 mr-1" /> Exporter PDF
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog Planning - Affichage/Édition */}
      <Dialog open={showWeekPlanningDialog} onOpenChange={(open) => {
        setShowWeekPlanningDialog(open);
        if (!open) setIsEditMode(false);
      }}>
        <DialogContent className="max-w-5xl max-h-[95vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between flex-wrap gap-3">
              <span>📅 Semaine {selectedWeek} / {selectedYear} - {decodeURIComponent(departement)}</span>
              {canEditPlanning && !isEditMode && (
                <Button onClick={handleRequestEdit} size="sm" className="bg-blue-600 hover:bg-blue-700">
                  <Lock className="h-4 w-4 mr-2" /> Modifier
                </Button>
              )}
            </DialogTitle>
          </DialogHeader>

          {/* KPIs compacts */}
          <div className="flex flex-wrap gap-2 mb-3">
            {typesCulte.map(type => (
              <div key={type} className="bg-purple-50 border border-purple-200 rounded px-3 py-1 text-center min-w-[70px]">
                <p className="text-[10px] text-purple-600 truncate">{type}</p>
                <p className="text-lg font-bold text-purple-800">{planningKPIs.kpisByType[type]?.count || 0}</p>
              </div>
            ))}
            <div className="bg-orange-100 border border-orange-300 rounded px-3 py-1 text-center min-w-[80px]">
              <p className="text-[10px] text-orange-700 flex items-center justify-center gap-1">
                <UserCheck className="h-3 w-3" /> Total
              </p>
              <p className="text-lg font-bold text-orange-800">{planningKPIs.totalStarsEnService}</p>
            </div>
          </div>

          <div className="space-y-4">
            {/* Mode Visualisation */}
            {!isEditMode && (
              <div className="border rounded-lg overflow-hidden">
                <table className="w-full">
                  <thead className="bg-purple-50">
                    <tr>
                      <th className="p-2 text-left font-semibold text-purple-800 text-sm">Type Culte</th>
                      <th className="p-2 text-left font-semibold text-purple-800 text-sm">Rôle/Service</th>
                      <th className="p-2 text-left font-semibold text-purple-800 text-sm">Membres assignés</th>
                      <th className="p-2 text-left font-semibold text-purple-800 text-sm">Note</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(currentPlanning.entries || []).length === 0 ? (
                      <tr>
                        <td colSpan={4} className="p-6 text-center text-gray-500">
                          Aucune entrée {canEditPlanning && '- Cliquez sur "Modifier" pour ajouter'}
                        </td>
                      </tr>
                    ) : (
                      (currentPlanning.entries || []).map((entry, idx) => (
                        <tr key={idx} className="border-t hover:bg-gray-50">
                          <td className="p-2">
                            <span className="bg-purple-100 text-purple-700 px-2 py-1 rounded text-xs">
                              {entry.type_culte || '-'}
                            </span>
                          </td>
                          <td className="p-2 text-sm font-medium">{entry.role || '-'}</td>
                          <td className="p-2">
                            <div className="flex flex-wrap gap-1">
                              {(entry.membres_noms || []).length > 0 ? (
                                entry.membres_noms.map((nom, i) => (
                                  <span key={i} className="bg-green-100 text-green-700 px-2 py-0.5 rounded-full text-xs">
                                    {nom}
                                  </span>
                                ))
                              ) : '-'}
                            </div>
                          </td>
                          <td className="p-2 text-xs text-gray-600">{entry.commentaire || '-'}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* Mode Édition */}
            {isEditMode && canEditPlanning && (
              <>
                <div className="border rounded-lg overflow-hidden">
                  <table className="w-full">
                    <thead className="bg-purple-50">
                      <tr>
                        <th className="p-2 text-left font-semibold text-purple-800 text-xs">Type Culte</th>
                        <th className="p-2 text-left font-semibold text-purple-800 text-xs">Rôle/Service (saisie libre)</th>
                        <th className="p-2 text-left font-semibold text-purple-800 text-xs">Membres</th>
                        <th className="p-2 text-left font-semibold text-purple-800 text-xs">Note</th>
                        <th className="p-2 w-10">🗑️</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(currentPlanning.entries || []).length === 0 ? (
                        <tr>
                          <td colSpan={5} className="p-6 text-center text-gray-500">
                            Cliquez sur &quot;Ajouter une ligne&quot;
                          </td>
                        </tr>
                      ) : (
                        (currentPlanning.entries || []).map((entry, idx) => (
                          <tr key={idx} className="border-t">
                            <td className="p-1">
                              <Select
                                value={entry.type_culte || ''}
                                onValueChange={(val) => updatePlanningEntry(idx, 'type_culte', val)}
                              >
                                <SelectTrigger className="w-full text-xs h-8">
                                  <SelectValue placeholder="Type..." />
                                </SelectTrigger>
                                <SelectContent>
                                  {typesCulte.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                                </SelectContent>
                              </Select>
                            </td>
                            <td className="p-1">
                              <Input
                                value={entry.role || ''}
                                onChange={(e) => updatePlanningEntry(idx, 'role', e.target.value)}
                                placeholder="Saisissez le rôle..."
                                className="text-xs h-8"
                              />
                            </td>
                            <td className="p-1">
                              <div className="space-y-1">
                                <div className="flex flex-wrap gap-1 mb-1">
                                  {(entry.membres_noms || []).map((nom, i) => (
                                    <span key={i} className="bg-green-100 text-green-700 px-1 py-0.5 rounded-full text-[10px] flex items-center">
                                      {nom}
                                      <button onClick={() => {
                                        const star = stars.find(s => `${s.prenom} ${s.nom}` === nom);
                                        if (star) toggleMemberSelection(idx, star.id, nom);
                                      }} className="ml-1">×</button>
                                    </span>
                                  ))}
                                </div>
                                <div className="max-h-20 overflow-y-auto border rounded p-1 bg-gray-50">
                                  {stars.filter(s => s.statut === 'actif').map(s => {
                                    const fullName = `${s.prenom} ${s.nom}`;
                                    const isSelected = (entry.membre_ids || []).includes(s.id);
                                    return (
                                      <label key={s.id} className="flex items-center gap-1 py-0.5 px-1 hover:bg-gray-100 rounded cursor-pointer">
                                        <Checkbox checked={isSelected} onCheckedChange={() => toggleMemberSelection(idx, s.id, fullName)} className="h-3 w-3" />
                                        <span className="text-[10px]">{fullName}</span>
                                      </label>
                                    );
                                  })}
                                </div>
                              </div>
                            </td>
                            <td className="p-1">
                              <Input
                                value={entry.commentaire || ''}
                                onChange={(e) => updatePlanningEntry(idx, 'commentaire', e.target.value)}
                                placeholder="Note..."
                                className="text-xs h-8"
                              />
                            </td>
                            <td className="p-1 text-center">
                              <Button variant="ghost" size="sm" onClick={() => removePlanningEntry(idx)} className="text-red-500 h-7 w-7 p-0">
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
                
                <Button onClick={addPlanningEntry} variant="outline" className="w-full border-dashed">
                  <Plus className="h-4 w-4 mr-2" /> Ajouter une ligne
                </Button>
              </>
            )}

            <div className="flex gap-2 pt-4 border-t">
              <Button variant="outline" onClick={() => {
                if (isEditMode) {
                  setIsEditMode(false);
                  openWeekPlanning(selectedWeek);
                } else {
                  setShowWeekPlanningDialog(false);
                }
              }} className="flex-1">
                {isEditMode ? 'Annuler' : 'Fermer'}
              </Button>
              {isEditMode && canEditPlanning && (
                <Button onClick={savePlanning} className="flex-1 bg-purple-600 hover:bg-purple-700">
                  Enregistrer
                </Button>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog de conflit de planning */}
      <Dialog open={showConflictDialog} onOpenChange={setShowConflictDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-orange-600">
              ⚠️ Conflit de planning détecté
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {conflictInfo && (
              <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
                <p className="text-gray-700">
                  <strong>{conflictInfo.starName}</strong> est déjà programmé(e) pour servir dans le département 
                  <strong className="text-orange-600"> {conflictInfo.conflictDepartment}</strong> 
                  {conflictInfo.culte && <> ({conflictInfo.culte})</>} cette même semaine.
                </p>
              </div>
            )}
            <p className="text-sm text-gray-500">
              Voulez-vous quand même programmer cette personne dans ce département ?
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={handleCancelConflict} className="flex-1">
                Annuler
              </Button>
              <Button onClick={handleForceSchedule} className="flex-1 bg-orange-600 hover:bg-orange-700">
                Programmer quand même
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog Code de modification */}
      <Dialog open={showCodeDialog} onOpenChange={setShowCodeDialog}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Lock className="h-5 w-5 text-purple-600" />
              Code de modification
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-gray-600">Entrez le code pour modifier le planning</p>
            <Input
              type="password"
              value={codeInput}
              onChange={e => setCodeInput(e.target.value)}
              placeholder="Code..."
              onKeyDown={e => e.key === 'Enter' && verifyCode()}
              data-testid="planning-code-input"
            />
            <div className="flex flex-wrap gap-2">
              <Button onClick={verifyCode} className="flex-1 bg-purple-600 hover:bg-purple-700">Valider</Button>
              <Button variant="outline" onClick={() => setShowCodeDialog(false)}>Annuler</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog Exporter PDF Planning */}
      <Dialog open={showExportDialog} onOpenChange={setShowExportDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileDown className="h-5 w-5 text-purple-600" />
              Exporter le planning en PDF
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Par mois (optionnel)</Label>
              <Select value={exportMonth} onValueChange={handleMonthChange}>
                <SelectTrigger>
                  <SelectValue placeholder="Sélectionner un mois..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">-- Personnalisé --</SelectItem>
                  {['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'].map((m, i) => (
                    <SelectItem key={i+1} value={(i+1).toString()}>{m}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>De la semaine</Label>
                <Input type="number" min={1} max={52} value={exportFromWeek} onChange={e => { setExportFromWeek(parseInt(e.target.value) || 1); setExportMonth(''); }} />
              </div>
              <div className="space-y-2">
                <Label>À la semaine</Label>
                <Input type="number" min={1} max={52} value={exportToWeek} onChange={e => { setExportToWeek(parseInt(e.target.value) || 52); setExportMonth(''); }} />
              </div>
            </div>
            <p className="text-xs text-gray-500">
              Année: {selectedYear} — Semaines {exportFromWeek} à {exportToWeek}
            </p>
            <Button onClick={exportPlanningPDF} className="w-full bg-purple-600 hover:bg-purple-700">
              <FileDown className="h-4 w-4 mr-2" /> Générer le PDF
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </LayoutMinistereStars>
  );
};

export default MinistereStarsDepartementPage;
