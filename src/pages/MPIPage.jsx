import React, { useState, useEffect, useCallback } from 'react';
import { villeFixe } from '../lib/session';
import { useNavigate } from 'react-router-dom';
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
import { toast } from 'sonner';
import { 
  BookOpen, Plus, ArrowLeft, Trash2, Edit, 
  Download, Users, Clock, ChevronRight, Loader2, 
  MapPin, Calendar, Filter, BarChart3, Check, Save
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const API = import.meta.env.VITE_BACKEND_URL;

const SUJETS_PRIERE = Array.from({length: 20}, (_, i) => i + 1);

const SUJETS_CHAINE_IMAGES = {
  1: '/sujets-priere/sujet-famille-1.png',
  2: '/sujets-priere/sujet-famille-2.png',
  3: '/sujets-priere/sujet-famille-3.png',
  4: '/sujets-priere/sujet-famille-4.png',
  5: '/sujets-priere/sujet-famille-5.png'
};

const extractFamilyNumber = (familleNom) => {
  if (!familleNom) return null;
  const match = familleNom.match(/(\d+)/);
  return match ? parseInt(match[1]) : null;
};

// Clean conducteur name: replace __manual__ with readable text
const cleanConducteur = (name) => {
  if (!name || name === '__manual__') return 'Non renseigné';
  return name;
};

// Helper: get ISO week number
const getISOWeek = (dateStr) => {
  const d = new Date(dateStr);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + 3 - (d.getDay() + 6) % 7);
  const week1 = new Date(d.getFullYear(), 0, 4);
  return 1 + Math.round(((d - week1) / 86400000 - 3 + (week1.getDay() + 6) % 7) / 7);
};

// Helper: get next Saturday from today
const getNextSaturday = () => {
  const today = new Date();
  const dayOfWeek = today.getDay();
  const daysUntilSaturday = (6 - dayOfWeek + 7) % 7 || 7;
  const saturday = new Date(today);
  saturday.setDate(today.getDate() + daysUntilSaturday);
  return saturday.toISOString().split('T')[0];
};

// Helper: get Sunday from Saturday
const getSunday = (saturdayStr) => {
  const d = new Date(saturdayStr);
  d.setDate(d.getDate() + 1);
  return d.toISOString().split('T')[0];
};

// Semaines S1 a S52
const WEEKS = Array.from({length: 52}, (_, i) => i + 1);
const MONTHS = [
  { value: '1', label: 'Janvier' }, { value: '2', label: 'Février' },
  { value: '3', label: 'Mars' }, { value: '4', label: 'Avril' },
  { value: '5', label: 'Mai' }, { value: '6', label: 'Juin' },
  { value: '7', label: 'Juillet' }, { value: '8', label: 'Août' },
  { value: '9', label: 'Septembre' }, { value: '10', label: 'Octobre' },
  { value: '11', label: 'Novembre' }, { value: '12', label: 'Décembre' }
];

export default function MPIPage() {
  const navigate = useNavigate();
  
  const [currentView, setCurrentView] = useState('home');
  const [typePriere, setTypePriere] = useState('chaine');
  
  const [cities, setCities] = useState([]);
  // Ville fixée par l'accès (accès ville ou compte rattaché) : pas d'écran de choix
  const [selectedCity, setSelectedCity] = useState(() => villeFixe() || '');
  const [famillesDisciple, setFamillesDisciple] = useState([]);
  const [selectedFamille, setSelectedFamille] = useState(null);
  const [groupesDisciple, setGroupesDisciple] = useState([]);
  const [loading, setLoading] = useState(false);
  
  const [planning, setPlanning] = useState([]);
  const [showAddSlot, setShowAddSlot] = useState(false);
  const [editingSlot, setEditingSlot] = useState(null);
  const [manualConducteur, setManualConducteur] = useState('');
  const [isManualMode, setIsManualMode] = useState(false);
  const [newSlot, setNewSlot] = useState({
    groupe_id: '',
    groupe_nom: '',
    conducteur: '',
    heure_debut: '06:00',
    heure_fin: '06:30',
    sujet: '1',
    weekend_start: getNextSaturday()
  });
  const [membresGroupe, setMembresGroupe] = useState([]);
  
  // Filtres
  const [filterYear, setFilterYear] = useState(String(new Date().getFullYear()));
  const [filterMonth, setFilterMonth] = useState('');
  const [filterWeek, setFilterWeek] = useState('');
  
  // Export PDF
  const [weekendsDisponibles, setWeekendsDisponibles] = useState([]);
  const [showExportModal, setShowExportModal] = useState(false);
  const [selectedExportWeekend, setSelectedExportWeekend] = useState('');

  // Stats Prières
  const [statsCity, setStatsCity] = useState(() => villeFixe() || '');
  const [statsYear, setStatsYear] = useState(new Date().getFullYear());
  const [statsData, setStatsData] = useState([]);
  const [statsSaving, setStatsSaving] = useState(false);

  useEffect(() => { loadCities(); }, []);

  useEffect(() => {
    if (selectedCity && currentView === 'familles') {
      loadFamillesDisciple();
    }
  }, [selectedCity, currentView]);

  useEffect(() => {
    if (selectedFamille) {
      loadGroupesDisciple();
      loadPlanning();
    }
  }, [selectedFamille, typePriere, filterYear, filterMonth, filterWeek]);

  useEffect(() => {
    if (newSlot.groupe_id) {
      loadMembresGroupe(newSlot.groupe_id);
    }
  }, [newSlot.groupe_id]);

  useEffect(() => {
    if (selectedFamille) {
      const match = selectedFamille.nom?.match(/(\d+)/);
      const defaultSujet = match ? match[1] : '1';
      setNewSlot(prev => ({ ...prev, sujet: defaultSujet }));
    }
  }, [selectedFamille]);

  const loadCities = async () => {
    try {
      const response = await fetch(`${API}/api/cities/public`);
      if (response.ok) {
        const data = await response.json();
        const fixe = villeFixe();
        setCities(fixe ? (data || []).filter((c) => c.name === fixe) : (data || []));
      }
    } catch (error) {
      console.error('Erreur chargement villes:', error);
    }
  };

  const loadFamillesDisciple = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API}/api/discipolat/familles/${encodeURIComponent(selectedCity)}`);
      if (response.ok) {
        const data = await response.json();
        setFamillesDisciple(data.familles || []);
      }
    } catch (error) {
      console.error('Erreur chargement familles:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadGroupesDisciple = async () => {
    try {
      const response = await fetch(`${API}/api/discipolat/faiseurs/${encodeURIComponent(selectedCity)}`);
      if (response.ok) {
        const data = await response.json();
        const groupesFamille = (data.faiseurs || []).filter(
          g => g.famille_disciple_id === selectedFamille.id
        );
        setGroupesDisciple(groupesFamille);
      }
    } catch (error) {
      console.error('Erreur chargement groupes:', error);
    }
  };

  const loadMembresGroupe = async (groupeId) => {
    try {
      let response = await fetch(`${API}/api/bergeries-disciples/${groupeId}/membres`);
      if (response.ok) {
        const data = await response.json();
        if (data.membres && data.membres.length > 0) {
          setMembresGroupe(data.membres);
          return;
        }
      }
      
      response = await fetch(`${API}/api/bergeries/${groupeId}/membres`);
      if (response.ok) {
        const data = await response.json();
        setMembresGroupe(data.membres || []);
      } else {
        setMembresGroupe([]);
      }
    } catch (error) {
      console.error('Erreur chargement membres:', error);
      setMembresGroupe([]);
    }
  };

  // === Stats Prières ===
  const OBJECTIF_TOUR = 6.25; // 23h à 5h15 = 6h15
  const OBJECTIF_CHAINE = 24; // 6h à 6h = 24h
  const OBJECTIF_TOTAL = OBJECTIF_TOUR + OBJECTIF_CHAINE; // 30.25h par weekend

  const loadStats = async (city, year) => {
    try {
      const res = await fetch(`${API}/api/mpi/stats-prieres/${encodeURIComponent(city)}?annee=${year}`);
      if (res.ok) {
        const data = await res.json();
        const existing = data.stats || [];
        // Create full 12 months array
        const full = MONTHS.map(m => {
          const found = existing.find(s => s.mois === parseInt(m.value));
          return found || {
            mois: parseInt(m.value),
            tour_heures: 0,
            chaine_heures: 0,
            total_heures: 0,
            creneaux_tour_ok: false,
            creneaux_chaine_ok: false,
            commentaire: ''
          };
        });
        setStatsData(full);
      }
    } catch (e) { console.error(e); }
  };

  const updateStatMonth = (moisIdx, field, value) => {
    setStatsData(prev => {
      const updated = [...prev];
      updated[moisIdx] = { ...updated[moisIdx], [field]: value };
      if (field === 'tour_heures' || field === 'chaine_heures') {
        const t = field === 'tour_heures' ? parseFloat(value) || 0 : parseFloat(updated[moisIdx].tour_heures) || 0;
        const c = field === 'chaine_heures' ? parseFloat(value) || 0 : parseFloat(updated[moisIdx].chaine_heures) || 0;
        updated[moisIdx].total_heures = t + c;
      }
      return updated;
    });
  };

  const updateStatWeek = (moisIdx, weekIdx, field, value) => {
    setStatsData(prev => {
      const updated = [...prev];
      const semaines = [...(updated[moisIdx].semaines || [])];
      while (semaines.length <= weekIdx) semaines.push({ num: 0, tour: 0, chaine: 0 });
      semaines[weekIdx] = { ...semaines[weekIdx], [field]: parseFloat(value) || 0 };
      // Recalculate month totals from weeks
      const tourTotal = semaines.reduce((s, w) => s + (w.tour || 0), 0);
      const chaineTotal = semaines.reduce((s, w) => s + (w.chaine || 0), 0);
      updated[moisIdx] = { ...updated[moisIdx], semaines, tour_heures: tourTotal, chaine_heures: chaineTotal, total_heures: tourTotal + chaineTotal };
      return updated;
    });
  };

  const getWeeksForMonth = (monthNum, year) => {
    const firstDay = new Date(year, monthNum - 1, 1);
    const lastDay = new Date(year, monthNum, 0);
    const getWeekNum = (d) => {
      const oneJan = new Date(d.getFullYear(), 0, 1);
      return Math.ceil(((d - oneJan) / 86400000 + oneJan.getDay() + 1) / 7);
    };
    const weeks = [];
    const seen = new Set();
    for (let d = new Date(firstDay); d <= lastDay; d.setDate(d.getDate() + 1)) {
      const w = getWeekNum(d);
      if (!seen.has(w)) { seen.add(w); weeks.push(w); }
    }
    return weeks;
  };

  const saveStatMonth = async (moisIdx) => {
    const s = statsData[moisIdx];
    setStatsSaving(true);
    try {
      await fetch(`${API}/api/mpi/stats-prieres`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ville: statsCity,
          annee: statsYear,
          mois: s.mois,
          tour_heures: s.tour_heures,
          chaine_heures: s.chaine_heures,
          semaines: s.semaines || [],
          creneaux_tour_ok: s.creneaux_tour_ok,
          creneaux_chaine_ok: s.creneaux_chaine_ok,
          commentaire: s.commentaire
        })
      });
      toast.success(`Stats ${MONTHS[moisIdx].label} enregistrées`);
    } catch (e) { toast.error('Erreur'); }
    finally { setStatsSaving(false); }
  };

  const exportStatsPDF = () => {
    if (!statsCity) { toast.error('Sélectionnez une ville'); return; }
    const doc = new jsPDF('p', 'mm', 'a4');
    const W = 210;
    const M = 16;
    const violet = [139, 92, 246];
    const purple = [88, 28, 135];
    const green = [34, 197, 94];
    const blue = [59, 130, 246];
    let ys = 0;

    // Header
    doc.setFillColor(...purple);
    doc.rect(0, 0, W, 30, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(20);
    doc.setFont('helvetica', 'bold');
    doc.text('Stats Prieres - Ministere de la Priere', M, 14);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text(`${statsCity} | Annee ${statsYear}`, M, 23);
    doc.text(`Exporte le ${new Date().toLocaleDateString('fr-FR')}`, W - M, 23, { align: 'right' });
    ys = 38;

    // Explication
    doc.setTextColor(80, 80, 80);
    doc.setFontSize(9);
    doc.text('Tour de Priere: Vendredi 23h - Samedi 5h15 (6.25h/weekend)', M, ys);
    doc.text('Chaine de Priere: Samedi 6h - Dimanche 6h (24h/weekend)', M, ys + 5);
    doc.text(`Objectif par weekend: ${OBJECTIF_TOTAL}h (Tour + Chaine)`, M, ys + 10);
    ys += 18;

    // KPI
    const weekendsPerMonth = 4.33;
    const totalTour = statsData.reduce((s, m) => s + (parseFloat(m.tour_heures) || 0), 0);
    const totalChaine = statsData.reduce((s, m) => s + (parseFloat(m.chaine_heures) || 0), 0);
    const totalGlobal = totalTour + totalChaine;
    const monthsWithData = statsData.filter(m => m.total_heures > 0).length;
    const objAnnuel = monthsWithData * weekendsPerMonth * OBJECTIF_TOTAL;
    const pctGlobal = objAnnuel > 0 ? Math.round(totalGlobal / objAnnuel * 100) : 0;

    const drawKpi = (x, label, val, color) => {
      doc.setFillColor(...color);
      doc.roundedRect(x, ys, 38, 18, 2, 2, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(14);
      doc.setFont('helvetica', 'bold');
      doc.text(String(val), x + 19, ys + 8, { align: 'center' });
      doc.setFontSize(7);
      doc.setFont('helvetica', 'normal');
      doc.text(label, x + 19, ys + 14, { align: 'center' });
    };
    drawKpi(M, 'Tour (h)', totalTour.toFixed(1), purple);
    drawKpi(M + 42, 'Chaine (h)', totalChaine.toFixed(1), blue);
    drawKpi(M + 84, 'Total (h)', totalGlobal.toFixed(1), green);
    drawKpi(M + 126, 'Realisation', `${pctGlobal}%`, pctGlobal >= 90 ? green : pctGlobal >= 70 ? [234, 179, 8] : [239, 68, 68]);
    ys += 26;

    // Bar chart mensuel
    doc.setTextColor(0, 0, 0);
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text('Heures de priere par mois', M, ys);
    ys += 6;
    const maxH = Math.max(...statsData.map(s => s.total_heures || 0), 1);
    statsData.forEach((s, idx) => {
      const barW = (s.total_heures || 0) / maxH * 90;
      doc.setFillColor(230, 230, 230);
      doc.roundedRect(M + 58, ys, 90, 6, 1, 1, 'F');
      if (barW > 0) {
        doc.setFillColor(...violet);
        doc.roundedRect(M + 58, ys, Math.max(barW, 2), 6, 1, 1, 'F');
      }
      doc.setTextColor(60, 60, 60);
      doc.setFontSize(7);
      doc.text(MONTHS[idx].label.substring(0, 3), M + 56, ys + 4.5, { align: 'right' });
      doc.text(`${(s.total_heures || 0).toFixed(1)}h`, M + 151, ys + 4.5);
      ys += 9;
    });
    ys += 6;

    // Tableau détaillé
    const prRows = statsData.map((s, idx) => {
      const objM = weekendsPerMonth * OBJECTIF_TOTAL;
      const pct = objM > 0 ? Math.round((s.total_heures || 0) / objM * 100) : 0;
      return [MONTHS[idx].label, s.tour_heures || 0, s.chaine_heures || 0, (s.total_heures || 0).toFixed(1), s.creneaux_tour_ok ? 'Oui' : 'Non', s.creneaux_chaine_ok ? 'Oui' : 'Non', `${pct}%`];
    });
    autoTable(doc, { startY: ys, head: [['Mois', 'Tour', 'Chaine', 'Total', 'Tour OK', 'Chaine OK', '%']], body: prRows, margin: { left: M, right: M }, styles: { fontSize: 8 }, headStyles: { fillColor: violet } });

    doc.save(`Stats_Prieres_${statsCity}_${statsYear}.pdf`);
    toast.success('PDF Stats Prières exporté !');
  };



  const loadWeekendsDisponibles = async () => {
    try {
      const response = await fetch(
        `${API}/api/mpi/weekends-disponibles/${encodeURIComponent(selectedCity)}?type_priere=${typePriere}`
      );
      if (response.ok) {
        const data = await response.json();
        setWeekendsDisponibles(data.weekends || []);
        if (data.weekends && data.weekends.length > 0) {
          setSelectedExportWeekend(data.weekends[0]);
        }
      }
    } catch (error) {
      console.error('Erreur chargement weekends:', error);
      setWeekendsDisponibles([]);
    }
  };

  const loadPlanning = async () => {
    if (!selectedFamille) return;
    
    try {
      // Fetch ALL slots for this family and type_priere (no weekend filter for viewing)
      const response = await fetch(
        `${API}/api/mpi/chaine-priere/${selectedFamille.id}?type_priere=${typePriere}`
      );
      if (response.ok) {
        const data = await response.json();
        let slots = data.planning || [];
        
        // Apply frontend filters
        if (filterYear) {
          slots = slots.filter(s => s.weekend_start && s.weekend_start.startsWith(filterYear));
        }
        if (filterMonth) {
          slots = slots.filter(s => {
            if (!s.weekend_start) return false;
            const month = new Date(s.weekend_start).getMonth() + 1;
            return month === parseInt(filterMonth);
          });
        }
        if (filterWeek) {
          slots = slots.filter(s => {
            if (!s.weekend_start) return false;
            const week = getISOWeek(s.weekend_start);
            return week === parseInt(filterWeek);
          });
        }
        
        setPlanning(slots);
      }
    } catch (error) {
      console.error('Erreur chargement planning:', error);
      setPlanning([]);
    }
  };

  const handleAddSlot = async () => {
    // Get the actual conducteur name
    const conducteurName = isManualMode ? manualConducteur : newSlot.conducteur;
    
    if (!newSlot.groupe_id || !conducteurName || !newSlot.heure_debut || !newSlot.heure_fin) {
      toast.error('Veuillez remplir tous les champs requis');
      return;
    }

    const [h1, m1] = newSlot.heure_debut.split(':').map(Number);
    const [h2, m2] = newSlot.heure_fin.split(':').map(Number);
    let dureeMinutes = (h2 * 60 + m2) - (h1 * 60 + m1);
    if (dureeMinutes < 0) dureeMinutes += 24 * 60;
    const dureeStr = dureeMinutes >= 60 
      ? `${Math.floor(dureeMinutes / 60)}h${dureeMinutes % 60 > 0 ? dureeMinutes % 60 : ''}` 
      : `${dureeMinutes} min`;

    const familyNum = extractFamilyNumber(selectedFamille?.nom);
    const sujetChaine = familyNum && SUJETS_CHAINE_IMAGES[familyNum] 
      ? `Sujet Famille ${familyNum}`
      : 'voir doc chaîne de prière';

    try {
      const url = editingSlot 
        ? `${API}/api/mpi/chaine-priere/slot/${editingSlot.id}`
        : `${API}/api/mpi/chaine-priere/slot`;
      
      const response = await fetch(url, {
        method: editingSlot ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          famille_disciple_id: selectedFamille.id,
          famille_disciple_nom: selectedFamille.nom,
          responsable_famille: selectedFamille.responsable,
          groupe_disciple_id: newSlot.groupe_id,
          groupe_disciple_nom: newSlot.groupe_nom,
          conducteur: conducteurName,
          horaire: `${newSlot.heure_debut}-${newSlot.heure_fin}`,
          heure_debut: newSlot.heure_debut,
          heure_fin: newSlot.heure_fin,
          duree: dureeStr,
          sujet: typePriere === 'tour' ? `Recueil de prière - Sujet ${newSlot.sujet}` : sujetChaine,
          sujet_image: typePriere === 'chaine' && familyNum ? SUJETS_CHAINE_IMAGES[familyNum] : null,
          type_priere: typePriere,
          weekend_start: newSlot.weekend_start
        })
      });

      if (response.ok) {
        toast.success(editingSlot ? 'Créneau modifié' : 'Créneau ajouté');
        resetSlotForm();
        loadPlanning();
      } else {
        toast.error('Erreur lors de l\'opération');
      }
    } catch (error) {
      toast.error('Erreur réseau');
    }
  };

  const resetSlotForm = () => {
    setShowAddSlot(false);
    setEditingSlot(null);
    setIsManualMode(false);
    setManualConducteur('');
    setNewSlot({ 
      groupe_id: '', groupe_nom: '', conducteur: '', 
      heure_debut: '06:00', heure_fin: '06:30', sujet: '1',
      weekend_start: getNextSaturday()
    });
  };

  const handleEditSlot = (slot) => {
    setEditingSlot(slot);
    // If conducteur was "__manual__" or empty, start in manual mode
    const isBadManual = !slot.conducteur || slot.conducteur === '__manual__';
    setIsManualMode(isBadManual);
    setManualConducteur(isBadManual ? '' : '');
    setNewSlot({
      groupe_id: slot.groupe_disciple_id || '',
      groupe_nom: slot.groupe_disciple_nom || '',
      conducteur: isBadManual ? '' : (slot.conducteur || ''),
      heure_debut: slot.heure_debut || slot.horaire?.split('-')[0] || '06:00',
      heure_fin: slot.heure_fin || slot.horaire?.split('-')[1] || '06:30',
      sujet: slot.sujet?.match(/Sujet (\d+)/)?.[1] || '1',
      weekend_start: slot.weekend_start || getNextSaturday()
    });
    if (slot.groupe_disciple_id) {
      loadMembresGroupe(slot.groupe_disciple_id);
    }
    setShowAddSlot(true);
  };

  const handleDeleteSlot = async (slotId) => {
    if (!window.confirm('Supprimer ce créneau ?')) return;

    try {
      const response = await fetch(`${API}/api/mpi/chaine-priere/slot/${slotId}`, {
        method: 'DELETE'
      });

      if (response.ok) {
        toast.success('Créneau supprimé');
        loadPlanning();
      }
    } catch (error) {
      toast.error('Erreur réseau');
    }
  };

  const formatMembreName = (membre) => {
    if (typeof membre === 'string') return membre;
    const nom = membre.nom || '';
    const prenom = membre.prenom || '';
    return `${nom} ${prenom}`.trim() || 'Membre inconnu';
  };

  const openExportModal = () => {
    loadWeekendsDisponibles();
    setShowExportModal(true);
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    return date.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' });
  };

  const formatDateFull = (dateStr) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    return date.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  };

  // Group planning by weekend for display
  const planningByWeekend = planning.reduce((acc, slot) => {
    const key = slot.weekend_start || 'sans-date';
    if (!acc[key]) acc[key] = [];
    acc[key].push(slot);
    return acc;
  }, {});

  // Export PDF
  const exportPDFGlobal = async (weekendToExport) => {
    const exportWeekend = weekendToExport;
    if (!exportWeekend) {
      toast.error('Veuillez sélectionner un weekend');
      return;
    }
    
    try {
      setLoading(true);
      
      const allPlannings = [];
      
      for (const famille of famillesDisciple) {
        const response = await fetch(
          `${API}/api/mpi/chaine-priere/${famille.id}?weekend=${exportWeekend}&type_priere=${typePriere}`
        );
        if (response.ok) {
          const data = await response.json();
          if (data.planning && data.planning.length > 0) {
            allPlannings.push({
              famille: famille,
              slots: data.planning
            });
          }
        }
      }

      if (allPlannings.length === 0) {
        toast.error('Aucun planning à exporter pour ce weekend');
        return;
      }
      
      const weekendEnd = getSunday(exportWeekend);

      const doc = new jsPDF('landscape');
      const pageWidth = doc.internal.pageSize.getWidth();
      
      // Logo ICC - maintain aspect ratio
      const logoUrl = '/logo-icc-pdf.png';
      try {
        const img = new Image();
        await new Promise((resolve, reject) => {
          img.onload = resolve;
          img.onerror = reject;
          img.src = logoUrl;
        });
        // Preserve aspect ratio: use natural dimensions
        const maxH = 22;
        const ratio = img.naturalWidth / img.naturalHeight;
        const logoW = maxH * ratio;
        const logoH = maxH;
        doc.addImage(img, 'PNG', (pageWidth - logoW) / 2, 4, logoW, logoH);
      } catch (e) {
        doc.setFontSize(14);
        doc.setTextColor(75, 0, 130);
        doc.text('ICC', pageWidth / 2, 15, { align: 'center' });
      }

      // Title bar
      doc.setFillColor(75, 0, 130);
      doc.rect(0, 28, pageWidth, 22, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(14);
      doc.text(`Week end du ${formatDate(exportWeekend)} au ${formatDate(weekendEnd)}`, pageWidth / 2, 38, { align: 'center' });
      doc.setFontSize(11);
      doc.text(`${typePriere === 'tour' ? 'Tour de prière : de 23h (vendredi) à 05h (samedi)' : 'Chaîne de prière : de 06h (samedi) à 06h (dimanche)'}`, pageWidth / 2, 46, { align: 'center' });

      // Build table data with proper row span info
      const tableData = [];
      const mergeMap = {}; // Track which rows need merging
      
      allPlannings.forEach(({ famille, slots }) => {
        const sortedSlots = [...slots].sort((a, b) => {
          const timeA = (a.heure_debut || a.horaire?.split('-')[0] || '');
          const timeB = (b.heure_debut || b.horaire?.split('-')[0] || '');
          return timeA.localeCompare(timeB);
        });

        const familyNum = extractFamilyNumber(famille.nom);
        
        // Build sujet text and link based on type
        let sujetText = '';
        let sujetLinkUrl = null;
        
        if (typePriere === 'tour') {
          // Tour de prière: "Sujet X du recueil de prière" + link to PDF
          const sujetNum = familyNum && familyNum <= 20 ? familyNum : '';
          sujetText = sujetNum 
            ? `Sujet ${sujetNum} du recueil de prière\nCliquer ici pour voir le recueil`
            : 'Recueil de prière\nCliquer ici pour voir le recueil';
          sujetLinkUrl = `${window.location.origin}/recueil-sujets-prieres.pdf`;
        } else {
          // Chaîne de prière: "Sujet X" + link to image
          if (familyNum && familyNum <= 5 && SUJETS_CHAINE_IMAGES[familyNum]) {
            sujetText = `Sujet ${familyNum}\nCliquer ici pour voir le sujet`;
            sujetLinkUrl = `${window.location.origin}${SUJETS_CHAINE_IMAGES[familyNum]}`;
          } else {
            sujetText = 'voir doc chaîne de prière';
          }
        }

        const startRowIndex = tableData.length;
        const rowCount = sortedSlots.length;

        sortedSlots.forEach((slot, index) => {
          tableData.push([
            index === 0 ? famille.nom : '',
            index === 0 ? (famille.responsable || '-') : '',
            slot.horaire || `${slot.heure_debut}-${slot.heure_fin}`,
            slot.duree || '30 min',
            cleanConducteur(slot.conducteur),
            slot.groupe_disciple_nom || '-',
            index === 0 ? sujetText : ''
          ]);
        });

        // Store merge info for columns 0 (famille), 1 (responsable), 6 (sujet)
        if (rowCount > 1) {
          mergeMap[startRowIndex] = {
            rowSpan: rowCount,
            sujetUrl: sujetLinkUrl
          };
        } else if (sujetLinkUrl) {
          mergeMap[startRowIndex] = {
            rowSpan: 1,
            sujetUrl: sujetLinkUrl
          };
        }
      });

      // Generate table with proper row merging via willDrawCell
      autoTable(doc, {
        startY: 55,
        head: [['Famille de Disciple', 'Responsable', 'Heure', 'Durée', 'Intervenant', 'Groupe de faiseurs', 'Sujet']],
        body: tableData,
        theme: 'grid',
        headStyles: {
          fillColor: [75, 0, 130],
          textColor: 255,
          fontSize: 9,
          fontStyle: 'bold',
          halign: 'center',
          valign: 'middle'
        },
        bodyStyles: {
          fontSize: 8,
          valign: 'middle'
        },
        columnStyles: {
          0: { cellWidth: 35, halign: 'center', valign: 'middle' },
          1: { cellWidth: 30, halign: 'center', valign: 'middle' },
          2: { cellWidth: 25, halign: 'center' },
          3: { cellWidth: 18, halign: 'center' },
          4: { cellWidth: 40 },
          5: { cellWidth: 45 },
          6: { cellWidth: 45, textColor: [75, 0, 130], fontStyle: 'italic', halign: 'center', valign: 'middle' }
        },
        alternateRowStyles: {
          fillColor: [245, 245, 255]
        },
        didParseCell: function(data) {
          // Hide cells that should be merged (empty cells following a merge start)
          if (data.section === 'body') {
            const colIdx = data.column.index;
            // Columns 0 (Famille), 1 (Responsable), 6 (Sujet) are merged
            if (colIdx === 0 || colIdx === 1 || colIdx === 6) {
              const cellText = data.cell.raw || '';
              if (cellText === '') {
                // This row is part of a merge - hide it
                data.cell.styles.minCellHeight = 0;
              }
            }
          }
        },
        willDrawCell: function(data) {
          if (data.section === 'body') {
            const colIdx = data.column.index;
            // Skip drawing empty merged cells (columns 0, 1, 6)
            if ((colIdx === 0 || colIdx === 1 || colIdx === 6) && (data.cell.raw === '')) {
              return false;
            }
            // For merge start cells, extend their height to cover merged rows
            if ((colIdx === 0 || colIdx === 1 || colIdx === 6) && mergeMap[data.row.index]) {
              const info = mergeMap[data.row.index];
              if (info.rowSpan > 1) {
                // Calculate total height of merged rows
                let totalH = data.cell.height;
                for (let r = 1; r < info.rowSpan; r++) {
                  const nextRowIdx = data.row.index + r;
                  if (data.table.body[nextRowIdx]) {
                    totalH += data.table.body[nextRowIdx].height;
                  }
                }
                data.cell.height = totalH;
              }
            }
          }
        },
        didDrawCell: function(data) {
          if (data.section === 'body' && data.column.index === 6) {
            const info = mergeMap[data.row.index];
            if (info && info.sujetUrl && data.cell.text && data.cell.text.length > 0 && data.cell.text[0] !== '') {
              doc.link(data.cell.x, data.cell.y, data.cell.width, data.cell.height, { url: info.sujetUrl });
            }
          }
        }
      });

      doc.save(`${typePriere === 'tour' ? 'tour' : 'chaine'}-priere-${selectedCity}-${exportWeekend}.pdf`);
      toast.success('PDF exporté avec succès');
      setShowExportModal(false);
    } catch (error) {
      console.error('Erreur export PDF:', error);
      toast.error('Erreur lors de l\'export');
    } finally {
      setLoading(false);
    }
  };

  // ===== VIEWS =====

  // Home view
  if (currentView === 'home') {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="bg-gradient-to-r from-indigo-700 to-violet-700 text-white p-4 shadow-lg">
          <div className="max-w-6xl mx-auto flex items-center gap-4">
            <Button variant="ghost" size="icon" className="text-white hover:bg-white/20" onClick={() => navigate('/')}>
              <ArrowLeft className="h-6 w-6" />
            </Button>
            <div>
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <BookOpen className="h-7 w-7" />
                MPI - Ministère de la Prière
              </h1>
              <p className="text-indigo-100 text-sm">Tour de prière & Chaîne de prière</p>
            </div>
          </div>
        </div>

        <div className="max-w-4xl mx-auto p-6">
          <div className="text-center mb-8">
            <h2 className="text-2xl font-bold text-gray-800 mb-2">Choisir le type de planning</h2>
            <p className="text-gray-600">Sélectionnez le type d'organisation de prière</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card 
              data-testid="tour-priere-card"
              className="cursor-pointer hover:shadow-xl transition-all border-2 border-transparent hover:border-indigo-400 bg-white"
              onClick={() => { setTypePriere('tour'); setCurrentView(villeFixe() ? 'familles' : 'select-city'); }}
            >
              <CardContent className="pt-8 pb-8 text-center">
                <div className="w-20 h-20 bg-gradient-to-br from-indigo-500 to-violet-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
                  <Clock className="h-10 w-10 text-white" />
                </div>
                <h3 className="text-xl font-bold text-gray-800 mb-2">Tour de Prière</h3>
                <p className="text-gray-600 text-sm">Recueil de prière avec sujets numérotés (1-20) par famille</p>
                <Button className="mt-4 bg-indigo-600 hover:bg-indigo-700">
                  Accéder <ChevronRight className="h-4 w-4 ml-1" />
                </Button>
              </CardContent>
            </Card>

            <Card 
              data-testid="chaine-priere-card"
              className="cursor-pointer hover:shadow-xl transition-all border-2 border-transparent hover:border-indigo-400 bg-white"
              onClick={() => { setTypePriere('chaine'); setCurrentView(villeFixe() ? 'familles' : 'select-city'); }}
            >
              <CardContent className="pt-8 pb-8 text-center">
                <div className="w-20 h-20 bg-gradient-to-br from-indigo-500 to-violet-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
                  <Users className="h-10 w-10 text-white" />
                </div>
                <h3 className="text-xl font-bold text-gray-800 mb-2">Chaîne de Prière</h3>
                <p className="text-gray-600 text-sm">Organisation par Famille de Disciple avec document de référence</p>
                <Button className="mt-4 bg-indigo-600 hover:bg-indigo-700">
                  Accéder <ChevronRight className="h-4 w-4 ml-1" />
                </Button>
              </CardContent>
            </Card>
          </div>

          {/* Bouton Stats Prières */}
          <div className="mt-6 text-center">
            <Button 
              onClick={() => setCurrentView('stats')}
              variant="outline"
              className="border-indigo-300 text-indigo-700 hover:bg-indigo-50"
              data-testid="stats-prieres-btn"
            >
              <BarChart3 className="h-4 w-4 mr-2" />
              Stats Prières
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Stats Prières view
  if (currentView === 'stats') {
    const weekendsPerMonth = 4.33;
    const totalTour = statsData.reduce((s, m) => s + (parseFloat(m.tour_heures) || 0), 0);
    const totalChaine = statsData.reduce((s, m) => s + (parseFloat(m.chaine_heures) || 0), 0);
    const totalGlobal = totalTour + totalChaine;
    const monthsWithData = statsData.filter(m => m.total_heures > 0).length;
    const objectifAnnuel = monthsWithData * weekendsPerMonth * OBJECTIF_TOTAL;
    const pctGlobal = objectifAnnuel > 0 ? Math.round(totalGlobal / objectifAnnuel * 100) : 0;

    return (
      <div className="min-h-screen bg-gray-50">
        <div className="bg-gradient-to-r from-indigo-700 to-violet-700 text-white p-4 shadow-lg">
          <div className="max-w-6xl mx-auto flex items-center gap-4">
            <Button variant="ghost" size="icon" className="text-white hover:bg-white/20" onClick={() => setCurrentView('home')}>
              <ArrowLeft className="h-6 w-6" />
            </Button>
            <div className="flex-1">
              <h1 className="text-2xl font-bold flex items-center gap-2"><BarChart3 className="h-6 w-6" /> Stats Prières</h1>
              <p className="text-indigo-200 text-sm">Suivi mensuel Tour + Chaîne de Prière</p>
            </div>
            {statsCity && statsData.length > 0 && (
              <Button variant="ghost" size="sm" className="text-white hover:bg-white/20" onClick={exportStatsPDF}>
                <Download className="h-4 w-4 mr-1" /> Exporter PDF
              </Button>
            )}
          </div>
        </div>

        <div className="max-w-6xl mx-auto p-4 space-y-4">
          {/* Explication */}
          <Card className="bg-indigo-50 border-indigo-200">
            <CardContent className="pt-4 text-sm text-indigo-900 space-y-1">
              <p className="font-semibold">Tour de Prière : Vendredi 23h → Samedi 5h15 ({OBJECTIF_TOUR}h/weekend)</p>
              <p className="font-semibold">Chaîne de Prière : Samedi 6h → Dimanche 6h ({OBJECTIF_CHAINE}h/weekend)</p>
              <p className="text-indigo-600">Objectif par weekend : {OBJECTIF_TOTAL}h (Tour + Chaîne)</p>
            </CardContent>
          </Card>

          {/* Sélection ville + année */}
          <div className="flex gap-3 flex-wrap items-end">
            <div className="space-y-1 flex-1 min-w-[150px]">
              <Label className="text-xs">Ville</Label>
              <Select value={statsCity} onValueChange={v => { setStatsCity(v); loadStats(v, statsYear); }}>
                <SelectTrigger><SelectValue placeholder="Choisir..." /></SelectTrigger>
                <SelectContent>
                  {cities.filter(c => c.name).map(c => (
                    <SelectItem key={c.name} value={c.name}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Année</Label>
              <Select value={String(statsYear)} onValueChange={v => { setStatsYear(parseInt(v)); if (statsCity) loadStats(statsCity, parseInt(v)); }}>
                <SelectTrigger className="w-24"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {[2024, 2025, 2026, 2027].map(y => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          {statsCity && (
            <>
              {/* KPI globaux */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <Card className="bg-purple-50 border-purple-200">
                  <CardContent className="py-3 text-center">
                    <p className="text-2xl font-bold text-purple-700">{totalTour.toFixed(1)}h</p>
                    <p className="text-xs text-purple-600">Tour (total)</p>
                  </CardContent>
                </Card>
                <Card className="bg-blue-50 border-blue-200">
                  <CardContent className="py-3 text-center">
                    <p className="text-2xl font-bold text-blue-700">{totalChaine.toFixed(1)}h</p>
                    <p className="text-xs text-blue-600">Chaîne (total)</p>
                  </CardContent>
                </Card>
                <Card className="bg-green-50 border-green-200">
                  <CardContent className="py-3 text-center">
                    <p className="text-2xl font-bold text-green-700">{totalGlobal.toFixed(1)}h</p>
                    <p className="text-xs text-green-600">Total prié</p>
                  </CardContent>
                </Card>
                <Card className={`${pctGlobal >= 90 ? 'bg-green-50 border-green-200' : pctGlobal >= 70 ? 'bg-yellow-50 border-yellow-200' : 'bg-red-50 border-red-200'}`}>
                  <CardContent className="py-3 text-center">
                    <p className={`text-2xl font-bold ${pctGlobal >= 90 ? 'text-green-700' : pctGlobal >= 70 ? 'text-yellow-700' : 'text-red-700'}`}>{pctGlobal}%</p>
                    <p className="text-xs text-gray-600">Réalisation</p>
                  </CardContent>
                </Card>
              </div>

              {/* Tableau mensuel avec semaines */}
              <Card>
                <CardContent className="pt-4">
                  <div className="overflow-x-auto">
                    {statsData.map((s, idx) => {
                      const weeks = getWeeksForMonth(idx + 1, statsYear);
                      const semaines = s.semaines || [];
                      const objMois = weekendsPerMonth * OBJECTIF_TOTAL;
                      const pctMois = objMois > 0 ? Math.round((s.total_heures || 0) / objMois * 100) : 0;
                      return (
                        <div key={idx} className="mb-4 border rounded-lg overflow-hidden">
                          <div className={`flex items-center justify-between px-3 py-2 ${pctMois >= 90 ? 'bg-green-100' : pctMois >= 70 ? 'bg-yellow-100' : 'bg-red-50'}`}>
                            <span className="font-bold text-sm">{MONTHS[idx].label}</span>
                            <div className="flex items-center gap-3 text-xs">
                              <span>Tour: <b>{(s.tour_heures || 0).toFixed(1)}h</b></span>
                              <span>Chaîne: <b>{(s.chaine_heures || 0).toFixed(1)}h</b></span>
                              <span>Total: <b>{(s.total_heures || 0).toFixed(1)}h</b></span>
                              <span className={`px-2 py-0.5 rounded font-semibold ${pctMois >= 90 ? 'bg-green-200 text-green-800' : pctMois >= 70 ? 'bg-yellow-200 text-yellow-800' : 'bg-red-200 text-red-800'}`}>{pctMois}%</span>
                              <div className="flex items-center gap-1">
                                <input type="checkbox" checked={s.creneaux_tour_ok || false} onChange={e => updateStatMonth(idx, 'creneaux_tour_ok', e.target.checked)} className="h-3 w-3 accent-green-600" />
                                <span>T</span>
                                <input type="checkbox" checked={s.creneaux_chaine_ok || false} onChange={e => updateStatMonth(idx, 'creneaux_chaine_ok', e.target.checked)} className="h-3 w-3 accent-green-600" />
                                <span>C</span>
                              </div>
                              <Button size="sm" variant="ghost" className="h-6 w-6 p-0" onClick={() => saveStatMonth(idx)} disabled={statsSaving}>
                                <Save className="h-3 w-3" />
                              </Button>
                            </div>
                          </div>
                          <table className="w-full text-xs">
                            <thead>
                              <tr className="bg-gray-50 border-b">
                                <th className="text-left p-1.5 pl-3">Semaine</th>
                                <th className="text-center p-1.5">Tour (h)</th>
                                <th className="text-center p-1.5">Chaîne (h)</th>
                                <th className="text-center p-1.5">Total</th>
                              </tr>
                            </thead>
                            <tbody>
                              {weeks.map((wNum, wIdx) => {
                                const wData = semaines[wIdx] || { num: wNum, tour: 0, chaine: 0 };
                                return (
                                  <tr key={wIdx} className="border-b hover:bg-gray-50">
                                    <td className="p-1.5 pl-3 text-gray-600">S{wNum}</td>
                                    <td className="p-1.5 text-center">
                                      <Input type="number" step="0.25" min="0" className="w-16 h-6 text-xs text-center mx-auto"
                                        value={wData.tour || ''} onChange={e => updateStatWeek(idx, wIdx, 'tour', e.target.value)} />
                                    </td>
                                    <td className="p-1.5 text-center">
                                      <Input type="number" step="0.25" min="0" className="w-16 h-6 text-xs text-center mx-auto"
                                        value={wData.chaine || ''} onChange={e => updateStatWeek(idx, wIdx, 'chaine', e.target.value)} />
                                    </td>
                                    <td className="p-1.5 text-center font-medium">{((wData.tour || 0) + (wData.chaine || 0)).toFixed(1)}</td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </div>
      </div>
    );
  }


  // City selection view
  if (currentView === 'select-city') {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="bg-gradient-to-r from-indigo-700 to-violet-700 text-white p-4 shadow-lg">
          <div className="max-w-6xl mx-auto flex items-center gap-4">
            <Button variant="ghost" size="icon" className="text-white hover:bg-white/20" onClick={() => setCurrentView('home')}>
              <ArrowLeft className="h-6 w-6" />
            </Button>
            <div>
              <h1 className="text-2xl font-bold">{typePriere === 'tour' ? 'Tour de Prière' : 'Chaîne de Prière'}</h1>
              <p className="text-indigo-100 text-sm">Sélectionner une ville</p>
            </div>
          </div>
        </div>

        <div className="max-w-lg mx-auto p-6">
          <Card className="bg-white shadow-lg">
            <CardHeader>
              <CardTitle className="text-gray-800 flex items-center gap-2">
                <MapPin className="h-5 w-5 text-indigo-600" />
                Choisir la ville
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Select value={selectedCity} onValueChange={setSelectedCity}>
                <SelectTrigger data-testid="city-select">
                  <SelectValue placeholder="Sélectionner une ville" />
                </SelectTrigger>
                <SelectContent>
                  {cities.map(city => (
                    <SelectItem key={city.id || city.name} value={city.name}>
                      {city.name} {city.country && `(${city.country})`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Button 
                data-testid="voir-familles-btn"
                className="w-full bg-indigo-600 hover:bg-indigo-700 mt-4"
                disabled={!selectedCity}
                onClick={() => setCurrentView('familles')}
              >
                Voir les Familles de Disciple <ChevronRight className="h-4 w-4 ml-1" />
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // Familles list view
  if (currentView === 'familles') {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="bg-gradient-to-r from-indigo-700 to-violet-700 text-white p-4 shadow-lg">
          <div className="max-w-6xl mx-auto flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button variant="ghost" size="icon" className="text-white hover:bg-white/20"
                onClick={() => { if (villeFixe()) { setCurrentView('home'); return; } setSelectedCity(''); setCurrentView('select-city'); }}>
                <ArrowLeft className="h-6 w-6" />
              </Button>
              <div>
                <h1 className="text-2xl font-bold">{typePriere === 'tour' ? 'Tour de Prière' : 'Chaîne de Prière'}</h1>
                <p className="text-indigo-100 text-sm">{selectedCity}</p>
              </div>
            </div>
            <Button onClick={openExportModal} disabled={loading || famillesDisciple.length === 0} className="bg-green-600 hover:bg-green-700">
              {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Download className="h-4 w-4 mr-2" />}
              Export PDF
            </Button>
          </div>
        </div>

        <div className="max-w-6xl mx-auto p-6">
          {loading ? (
            <div className="text-center py-20">
              <Loader2 className="h-10 w-10 animate-spin text-indigo-600 mx-auto" />
              <p className="text-gray-600 mt-4">Chargement...</p>
            </div>
          ) : famillesDisciple.length === 0 ? (
            <Card className="bg-white text-center py-10">
              <CardContent>
                <Users className="h-16 w-16 text-gray-300 mx-auto mb-4" />
                <p className="text-gray-500">Aucune Famille de Disciple pour cette ville</p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {famillesDisciple.map(famille => (
                <Card 
                  key={famille.id}
                  data-testid={`famille-card-${famille.id}`}
                  className="cursor-pointer hover:shadow-xl transition-all border-2 border-transparent hover:border-indigo-400 bg-white"
                  onClick={() => { setSelectedFamille(famille); setCurrentView('planning'); }}
                >
                  <CardHeader className="pb-2">
                    <CardTitle className="text-gray-800 text-lg">{famille.nom}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2 text-gray-600 text-sm">
                      <div className="flex items-center gap-2">
                        <Users className="h-4 w-4 text-indigo-600" />
                        <span>{famille.groupes_count || 0} groupe(s)</span>
                      </div>
                      {famille.responsable && (
                        <div className="flex items-center gap-2">
                          <span className="text-indigo-600 font-medium">{famille.responsable}</span>
                        </div>
                      )}
                    </div>
                    <Button className="w-full mt-4 bg-indigo-600 hover:bg-indigo-700">
                      Faire le planning <ChevronRight className="h-4 w-4 ml-1" />
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
        
        {/* Export Modal */}
        <Dialog open={showExportModal} onOpenChange={setShowExportModal}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Exporter le planning PDF</DialogTitle>
              <DialogDescription>Choisissez le weekend à exporter</DialogDescription>
            </DialogHeader>
            
            <div className="space-y-4">
              {weekendsDisponibles.length === 0 ? (
                <div className="text-center py-4">
                  <p className="text-gray-500">Aucun planning disponible pour ce type</p>
                </div>
              ) : (
                <div className="space-y-2">
                  <Label>Sélectionner le weekend</Label>
                  <Select value={selectedExportWeekend} onValueChange={setSelectedExportWeekend}>
                    <SelectTrigger data-testid="export-weekend-select">
                      <SelectValue placeholder="Choisir un weekend" />
                    </SelectTrigger>
                    <SelectContent>
                      {weekendsDisponibles.map(weekend => (
                        <SelectItem key={weekend} value={weekend}>
                          S{getISOWeek(weekend)} - Week-end du {formatDate(weekend)} au {formatDate(getSunday(weekend))}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setShowExportModal(false)}>Annuler</Button>
              {weekendsDisponibles.length > 0 && (
                <Button onClick={() => exportPDFGlobal(selectedExportWeekend)} className="bg-green-600 hover:bg-green-700" disabled={!selectedExportWeekend}>
                  <Download className="h-4 w-4 mr-2" /> Exporter
                </Button>
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  // Planning view for a family
  if (currentView === 'planning') {
    const sortedWeekends = Object.keys(planningByWeekend).sort();
    
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="bg-gradient-to-r from-indigo-700 to-violet-700 text-white p-4 shadow-lg">
          <div className="max-w-6xl mx-auto flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button variant="ghost" size="icon" className="text-white hover:bg-white/20"
                onClick={() => { setSelectedFamille(null); setPlanning([]); setCurrentView('familles'); }}>
                <ArrowLeft className="h-6 w-6" />
              </Button>
              <div>
                <h1 className="text-2xl font-bold">{selectedFamille?.nom}</h1>
                <p className="text-indigo-100 text-sm">
                  {typePriere === 'tour' ? 'Tour de Prière' : 'Chaîne de Prière'} | Responsable: {selectedFamille?.responsable || 'Non défini'} | {groupesDisciple.length} groupe(s)
                </p>
              </div>
            </div>
            <Button data-testid="add-slot-btn" onClick={() => setShowAddSlot(true)} className="bg-green-600 hover:bg-green-700">
              <Plus className="h-4 w-4 mr-2" /> Ajouter un créneau
            </Button>
          </div>
        </div>

        <div className="max-w-6xl mx-auto p-6">
          {/* Filters */}
          <Card className="bg-white shadow mb-4" data-testid="planning-filters">
            <CardContent className="py-3">
              <div className="flex items-center gap-3 flex-wrap">
                <div className="flex items-center gap-2 text-gray-600">
                  <Filter className="h-4 w-4" />
                  <span className="text-sm font-medium">Filtres :</span>
                </div>
                <Select value={filterYear} onValueChange={setFilterYear}>
                  <SelectTrigger className="w-[100px]" data-testid="filter-year">
                    <SelectValue placeholder="Année" />
                  </SelectTrigger>
                  <SelectContent>
                    {[2024, 2025, 2026, 2027].map(y => (
                      <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={filterMonth} onValueChange={(v) => { setFilterMonth(v); setFilterWeek(''); }}>
                  <SelectTrigger className="w-[130px]" data-testid="filter-month">
                    <SelectValue placeholder="Tous les mois" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tous les mois</SelectItem>
                    {MONTHS.map(m => (
                      <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={filterWeek} onValueChange={setFilterWeek}>
                  <SelectTrigger className="w-[100px]" data-testid="filter-week">
                    <SelectValue placeholder="Semaine" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Toutes</SelectItem>
                    {WEEKS.map(w => (
                      <SelectItem key={w} value={String(w)}>S{w}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {(filterMonth || filterWeek) && (
                  <Button variant="ghost" size="sm" className="text-gray-500" onClick={() => { setFilterMonth(''); setFilterWeek(''); }}>
                    Effacer filtres
                  </Button>
                )}
                <div className="ml-auto text-right">
                  <span className="text-2xl font-bold text-indigo-600">{planning.length}</span>
                  <span className="text-sm text-gray-500 ml-1">créneaux</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Planning grouped by weekend */}
          {planning.length === 0 ? (
            <Card className="bg-white text-center py-10">
              <CardContent>
                <Clock className="h-16 w-16 text-gray-300 mx-auto mb-4" />
                <p className="text-gray-500">Aucun créneau programmé</p>
                <Button onClick={() => setShowAddSlot(true)} className="mt-4 bg-indigo-600 hover:bg-indigo-700">
                  <Plus className="h-4 w-4 mr-2" /> Ajouter le premier créneau
                </Button>
              </CardContent>
            </Card>
          ) : (
            sortedWeekends.map(weekendKey => {
              const weekSlots = planningByWeekend[weekendKey] || [];
              const weekNum = weekendKey !== 'sans-date' ? getISOWeek(weekendKey) : '?';
              const sorted = [...weekSlots].sort((a, b) => {
                const timeA = (a.heure_debut || a.horaire?.split('-')[0] || '');
                const timeB = (b.heure_debut || b.horaire?.split('-')[0] || '');
                return timeA.localeCompare(timeB);
              });

              return (
                <Card key={weekendKey} className="bg-white shadow overflow-hidden mb-4" data-testid={`weekend-${weekendKey}`}>
                  <div className="bg-indigo-50 px-4 py-2 border-b flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Calendar className="h-4 w-4 text-indigo-600" />
                      <span className="font-medium text-indigo-800">
                        {weekendKey !== 'sans-date' 
                          ? `S${weekNum} - Week-end du ${formatDate(weekendKey)} au ${formatDate(getSunday(weekendKey))}`
                          : 'Sans date'}
                      </span>
                    </div>
                    <span className="text-sm text-indigo-600">{sorted.length} créneau(x)</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[800px]">
                      <thead className="bg-indigo-600 text-white">
                        <tr>
                          <th className="px-4 py-3 text-left whitespace-nowrap">Heure</th>
                          <th className="px-4 py-3 text-left whitespace-nowrap">Durée</th>
                          <th className="px-4 py-3 text-left whitespace-nowrap">Intervenant</th>
                          <th className="px-4 py-3 text-left whitespace-nowrap">Groupe de Faiseurs</th>
                          <th className="px-4 py-3 text-left whitespace-nowrap">Sujet</th>
                          <th className="px-4 py-3 text-center whitespace-nowrap">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {sorted.map((slot, index) => {
                          const familyNum = extractFamilyNumber(selectedFamille?.nom);
                          
                          return (
                            <tr key={slot.id || index} className="border-t hover:bg-gray-50">
                              <td className="px-4 py-3 font-medium whitespace-nowrap">{slot.horaire}</td>
                              <td className="px-4 py-3 text-gray-600 whitespace-nowrap">{slot.duree || '30 min'}</td>
                              <td className="px-4 py-3 whitespace-nowrap">{cleanConducteur(slot.conducteur)}</td>
                              <td className="px-4 py-3 text-gray-600">{slot.groupe_disciple_nom}</td>
                              <td className="px-4 py-3 text-sm">
                                {typePriere === 'tour' ? (
                                  <div>
                                    <div className="text-gray-700 font-medium">Sujet {familyNum || '?'} du recueil de prière</div>
                                    <a href="/recueil-sujets-prieres.pdf" target="_blank" rel="noopener noreferrer" className="text-indigo-600 hover:text-indigo-800 underline text-xs">
                                      Cliquer ici pour voir le recueil
                                    </a>
                                  </div>
                                ) : typePriere === 'chaine' && familyNum && familyNum <= 5 && SUJETS_CHAINE_IMAGES[familyNum] ? (
                                  <div>
                                    <div className="text-gray-700 font-medium">Sujet {familyNum}</div>
                                    <a href={SUJETS_CHAINE_IMAGES[familyNum]} target="_blank" rel="noopener noreferrer" className="text-indigo-600 hover:text-indigo-800 underline text-xs">
                                      Cliquer ici pour voir le sujet
                                    </a>
                                  </div>
                                ) : (
                                  <span className="text-gray-600">{slot.sujet || '-'}</span>
                                )}
                              </td>
                              <td className="px-4 py-3 text-center flex gap-1 justify-center">
                                <Button variant="ghost" size="sm" className="text-indigo-500 hover:text-indigo-700 hover:bg-indigo-50" onClick={() => handleEditSlot(slot)}>
                                  <Edit className="h-4 w-4" />
                                </Button>
                                <Button variant="ghost" size="sm" className="text-red-500 hover:text-red-700 hover:bg-red-50" onClick={() => handleDeleteSlot(slot.id)}>
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </Card>
              );
            })
          )}
        </div>

        {/* Add/Edit Slot Modal */}
        <Dialog open={showAddSlot} onOpenChange={(open) => { if (!open) resetSlotForm(); else setShowAddSlot(true); }}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>{editingSlot ? 'Modifier le créneau' : 'Ajouter un créneau'}</DialogTitle>
              <DialogDescription>
                {editingSlot ? 'Modifier les informations du créneau' : `Programmer un intervenant pour ${typePriere === 'tour' ? 'le tour' : 'la chaîne'} de prière`}
              </DialogDescription>
            </DialogHeader>
            
            <div className="space-y-4">
              {/* Weekend date picker */}
              <div>
                <Label>Date du weekend (samedi) *</Label>
                <Input
                  data-testid="slot-weekend-date"
                  type="date"
                  value={newSlot.weekend_start}
                  onChange={(e) => setNewSlot(prev => ({ ...prev, weekend_start: e.target.value }))}
                />
                <p className="text-xs text-gray-500 mt-1">
                  S{newSlot.weekend_start ? getISOWeek(newSlot.weekend_start) : '?'} - 
                  {newSlot.weekend_start ? ` ${formatDateFull(newSlot.weekend_start)} au ${formatDateFull(getSunday(newSlot.weekend_start))}` : ''}
                </p>
              </div>

              <div>
                <Label>Groupe de Faiseurs de Disciple *</Label>
                <Select 
                  value={newSlot.groupe_id} 
                  onValueChange={(v) => {
                    const groupe = groupesDisciple.find(g => g.id === v);
                    setNewSlot(prev => ({ ...prev, groupe_id: v, groupe_nom: groupe?.nom || '' }));
                    setIsManualMode(false);
                    setManualConducteur('');
                  }}
                >
                  <SelectTrigger data-testid="slot-groupe-select">
                    <SelectValue placeholder="Choisir un groupe" />
                  </SelectTrigger>
                  <SelectContent>
                    {groupesDisciple.map(groupe => (
                      <SelectItem key={groupe.id} value={groupe.id}>
                        {groupe.nom} ({groupe.effectif || groupe.membres_count || 0} membres)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>Intervenant (Conducteur) *</Label>
                {!isManualMode && membresGroupe.length > 0 ? (
                  <Select 
                    value={newSlot.conducteur} 
                    onValueChange={(v) => {
                      if (v === '__manual__') {
                        setIsManualMode(true);
                        setNewSlot(prev => ({ ...prev, conducteur: '' }));
                      } else {
                        setNewSlot(prev => ({ ...prev, conducteur: v }));
                      }
                    }}
                  >
                    <SelectTrigger data-testid="slot-conducteur-select">
                      <SelectValue placeholder="Choisir parmi les membres" />
                    </SelectTrigger>
                    <SelectContent>
                      {membresGroupe.map((membre, idx) => (
                        <SelectItem key={idx} value={formatMembreName(membre)}>
                          {formatMembreName(membre)}
                        </SelectItem>
                      ))}
                      <SelectItem value="__manual__">Saisir manuellement</SelectItem>
                    </SelectContent>
                  </Select>
                ) : (
                  <div>
                    <Input
                      data-testid="slot-conducteur-manual"
                      placeholder="Nom Prénom de l'intervenant"
                      value={isManualMode ? manualConducteur : newSlot.conducteur}
                      onChange={(e) => {
                        if (isManualMode) {
                          setManualConducteur(e.target.value);
                        } else {
                          setNewSlot(prev => ({ ...prev, conducteur: e.target.value }));
                        }
                      }}
                    />
                    {isManualMode && membresGroupe.length > 0 && (
                      <Button variant="link" size="sm" className="text-xs p-0 mt-1" onClick={() => { setIsManualMode(false); setManualConducteur(''); }}>
                        Revenir à la liste
                      </Button>
                    )}
                  </div>
                )}
              </div>

              <div>
                <Label>Horaire *</Label>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs text-gray-500">Heure de début</Label>
                    <Input type="time" value={newSlot.heure_debut} data-testid="slot-heure-debut"
                      onChange={(e) => setNewSlot(prev => ({ ...prev, heure_debut: e.target.value }))} className="text-lg" />
                  </div>
                  <div>
                    <Label className="text-xs text-gray-500">Heure de fin</Label>
                    <Input type="time" value={newSlot.heure_fin} data-testid="slot-heure-fin"
                      onChange={(e) => setNewSlot(prev => ({ ...prev, heure_fin: e.target.value }))} className="text-lg" />
                  </div>
                </div>
              </div>

              {typePriere === 'tour' ? (
                <div>
                  <Label>Sujet de prière (Recueil de prière)</Label>
                  <Select value={newSlot.sujet} onValueChange={(v) => setNewSlot(prev => ({ ...prev, sujet: v }))}>
                    <SelectTrigger data-testid="slot-sujet-select">
                      <SelectValue placeholder="Choisir un sujet" />
                    </SelectTrigger>
                    <SelectContent>
                      {SUJETS_PRIERE.map(num => (
                        <SelectItem key={num} value={String(num)}>Sujet {num}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : (
                <div className="p-3 bg-indigo-50 rounded-lg">
                  <Label className="text-sm text-indigo-700">Sujet de prière</Label>
                  <p className="text-indigo-600 font-medium">
                    {(() => {
                      const familyNum = extractFamilyNumber(selectedFamille?.nom);
                      return familyNum && SUJETS_CHAINE_IMAGES[familyNum] 
                        ? `Sujet Famille ${familyNum} (image automatique)`
                        : 'voir doc chaîne de prière';
                    })()}
                  </p>
                </div>
              )}
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={resetSlotForm}>Annuler</Button>
              <Button data-testid="save-slot-btn" onClick={handleAddSlot} className="bg-indigo-600 hover:bg-indigo-700">
                {editingSlot ? 'Modifier' : 'Ajouter'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  return null;
}
