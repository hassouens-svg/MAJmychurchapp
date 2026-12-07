import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../components/ui/dialog';
import { toast } from 'sonner';
import { 
  Church, Users, Home, BarChart3, Plus, Trash2, Save, ArrowLeft, 
  Calendar, Heart, TrendingUp, Target, CheckCircle, XCircle, RefreshCw, Download, FileText, Pencil, Info, Stethoscope
} from 'lucide-react';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '../components/ui/tooltip';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const EvangelisationWorkspacePage = () => {
  const { ville } = useParams();
  const navigate = useNavigate();
  const villeDecodee = decodeURIComponent(ville);
  
  const [activeTab, setActiveTab] = useState('eglise');
  const [loading, setLoading] = useState(false);
  
  // États pour les données
  const [bergeries, setBergeries] = useState([]);
  const [famillesImpact, setFamillesImpact] = useState([]);
  const [records, setRecords] = useState([]);
  const [dashboardData, setDashboardData] = useState(null);
  const [dashboardPeriode, setDashboardPeriode] = useState('tout');
  
  // Nouveaux filtres avancés
  const [selectedAnnee, setSelectedAnnee] = useState(new Date().getFullYear().toString());
  const [selectedMois, setSelectedMois] = useState('');
  const [selectedSemaine, setSelectedSemaine] = useState('');
  
  // États pour le PDF
  const [showPdfDialog, setShowPdfDialog] = useState(false);
  const [selectedPdfDate, setSelectedPdfDate] = useState('');
  const [pdfDateFrom, setPdfDateFrom] = useState('');
  const [pdfDateTo, setPdfDateTo] = useState('');
  const [pdfMode, setPdfMode] = useState('single'); // 'single', 'range', 'all'
  const [availableDates, setAvailableDates] = useState([]);
  
  // États pour le formulaire
  const [formData, setFormData] = useState({
    type_evangelisation: 'eglise',
    type_bergerie: '',
    bergerie_id: '',
    bergerie_nom: '',
    famille_disciple_id: '',
    famille_disciple_nom: '',
    famille_impact_id: '',
    famille_impact_nom: '',
    date_evangelisation: new Date().toISOString().split('T')[0],
    nombre_gagneurs_ames: 0,
    nombre_personnes_evangelisees: 0,
    nombre_personnes_receptifs: 0,
    nombre_prieres_salut: 0,
    nombre_guerisons: 0,
    personnes: []
  });
  
  // États pour les Familles de Disciple
  const [famillesDisciple, setFamillesDisciple] = useState([]);
  const [groupesFaiseurs, setGroupesFaiseurs] = useState([]);
  
  // Nouvelle personne à ajouter
  const [nouvellePersonne, setNouvellePersonne] = useState({
    nom: '',
    prenom: '',
    contact: '',
    priere_salut: false,
    commentaire: ''
  });
  
  // Filtres pour bergeries
  const [filterTypeBergerie, setFilterTypeBergerie] = useState('');
  const [filterBergerieId, setFilterBergerieId] = useState('');
  
  // Filtre date pour le tableau
  const [filterMois, setFilterMois] = useState('');
  const [filterAnnee, setFilterAnnee] = useState(new Date().getFullYear().toString());
  const [filterPriereSalut, setFilterPriereSalut] = useState('');
  
  // États pour l'édition
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);
  const [editFormData, setEditFormData] = useState({
    date_evangelisation: '',
    nombre_gagneurs_ames: 0,
    nombre_personnes_evangelisees: 0,
    nombre_personnes_receptifs: 0,
    nombre_prieres_salut: 0,
    nombre_guerisons: 0,
    personnes: []
  });
  const [editNouvellePersonne, setEditNouvellePersonne] = useState({
    nom: '',
    prenom: '',
    contact: '',
    priere_salut: false,
    commentaire: ''
  });

  useEffect(() => {
    loadInitialData();
  }, [villeDecodee]);

  useEffect(() => {
    if (activeTab === 'dashboard') {
      loadDashboard();
    } else {
      loadRecords();
    }
  }, [activeTab, villeDecodee, selectedAnnee, selectedMois, selectedSemaine]);

  const loadInitialData = async () => {
    await Promise.all([
      loadRecords(),
      loadBergeries(),
      loadFamillesImpact(),
      loadFamillesDisciple(),
      loadGroupesFaiseurs()
    ]);
  };

  const loadBergeries = async () => {
    try {
      const response = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/api/evangelisation/public/bergeries/${encodeURIComponent(villeDecodee)}`
      );
      if (response.ok) {
        const data = await response.json();
        setBergeries(data);
      }
    } catch (error) {
      console.error('Error loading bergeries:', error);
    }
  };

  const loadFamillesDisciple = async () => {
    try {
      const response = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/api/discipolat/familles/${encodeURIComponent(villeDecodee)}`
      );
      if (response.ok) {
        const data = await response.json();
        setFamillesDisciple(data.familles || []);
      }
    } catch (error) {
      console.error('Error loading familles disciple:', error);
    }
  };

  const loadGroupesFaiseurs = async () => {
    try {
      const response = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/api/discipolat/faiseurs/${encodeURIComponent(villeDecodee)}`
      );
      if (response.ok) {
        const data = await response.json();
        setGroupesFaiseurs(data.faiseurs || []);
      }
    } catch (error) {
      console.error('Error loading groupes faiseurs:', error);
    }
  };

  const loadFamillesImpact = async () => {
    try {
      const response = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/api/evangelisation/public/familles/${encodeURIComponent(villeDecodee)}`
      );
      if (response.ok) {
        const data = await response.json();
        setFamillesImpact(data);
      }
    } catch (error) {
      console.error('Error loading familles:', error);
    }
  };

  const loadRecords = async () => {
    try {
      let typeFilter = '';
      if (activeTab === 'eglise') typeFilter = 'eglise';
      else if (activeTab === 'bergeries') typeFilter = 'bergerie';
      else if (activeTab === 'familles') typeFilter = 'famille_impact';
      
      const url = `${import.meta.env.VITE_BACKEND_URL}/api/evangelisation/data/${encodeURIComponent(villeDecodee)}?type_evangelisation=${typeFilter}`;
      const response = await fetch(url);
      if (response.ok) {
        const data = await response.json();
        setRecords(data);
      }
    } catch (error) {
      console.error('Error loading records:', error);
    }
  };

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (selectedAnnee && selectedAnnee !== 'all') params.append('annee', selectedAnnee);
      if (selectedMois && selectedMois !== 'all') params.append('mois', selectedMois);
      if (selectedSemaine && selectedSemaine !== 'all') params.append('semaine', selectedSemaine);
      
      const response = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/api/evangelisation/dashboard/${encodeURIComponent(villeDecodee)}?${params.toString()}`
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

  const resetForm = () => {
    setFormData({
      type_evangelisation: activeTab === 'bergeries' ? 'bergerie' : (activeTab === 'familles' ? 'famille_impact' : 'eglise'),
      type_bergerie: '',
      bergerie_id: '',
      bergerie_nom: '',
      famille_impact_id: '',
      famille_impact_nom: '',
      date_evangelisation: new Date().toISOString().split('T')[0],
      nombre_gagneurs_ames: 0,
      nombre_personnes_evangelisees: 0,
      nombre_personnes_receptifs: 0,
      nombre_prieres_salut: 0,
      nombre_guerisons: 0,
      personnes: []
    });
    setNouvellePersonne({ nom: '', prenom: '', contact: '', priere_salut: false, commentaire: '' });
  };

  const addPersonne = () => {
    if (!nouvellePersonne.nom || !nouvellePersonne.prenom) {
      toast.error('Veuillez renseigner le nom et prénom');
      return;
    }
    setFormData(prev => ({
      ...prev,
      personnes: [...prev.personnes, { ...nouvellePersonne }]
    }));
    setNouvellePersonne({ nom: '', prenom: '', contact: '', priere_salut: false, commentaire: '' });
  };

  const removePersonne = (index) => {
    setFormData(prev => ({
      ...prev,
      personnes: prev.personnes.filter((_, i) => i !== index)
    }));
  };

  const handleSubmit = async () => {
    // Validation
    if (activeTab === 'bergeries' && !formData.bergerie_id) {
      toast.error('Veuillez sélectionner une bergerie');
      return;
    }
    if (activeTab === 'familles' && !formData.famille_impact_id) {
      toast.error('Veuillez sélectionner une famille d\'impact');
      return;
    }

    setLoading(true);
    try {
      const submitData = {
        ...formData,
        ville: villeDecodee,
        type_evangelisation: activeTab === 'bergeries' ? 'bergerie' : (activeTab === 'familles' ? 'famille_impact' : 'eglise')
      };

      const response = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/evangelisation/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(submitData)
      });

      if (response.ok) {
        toast.success('Données enregistrées avec succès !');
        resetForm();
        loadRecords();
      } else {
        throw new Error('Erreur');
      }
    } catch (error) {
      toast.error('Erreur lors de l\'enregistrement');
    } finally {
      setLoading(false);
    }
  };

  const deleteRecord = async (recordId) => {
    if (!confirm('Supprimer cet enregistrement ?')) return;
    
    try {
      const response = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/api/evangelisation/record/${recordId}`,
        { method: 'DELETE' }
      );
      if (response.ok) {
        toast.success('Supprimé');
        loadRecords();
      }
    } catch (error) {
      toast.error('Erreur lors de la suppression');
    }
  };

  // Ouvrir le modal d'édition
  const openEditDialog = (record) => {
    setEditingRecord(record);
    setEditFormData({
      date_evangelisation: record.date_evangelisation || '',
      nombre_gagneurs_ames: record.nombre_gagneurs_ames || 0,
      nombre_personnes_evangelisees: record.nombre_personnes_evangelisees || 0,
      nombre_nouvelles_naissances: record.nombre_nouvelles_naissances || 0,
      personnes: record.personnes || []
    });
    setEditNouvellePersonne({ nom: '', prenom: '', contact: '', priere_salut: false, commentaire: '' });
    setShowEditDialog(true);
  };

  // Ajouter une personne dans le formulaire d'édition
  const addEditPersonne = () => {
    if (!editNouvellePersonne.nom || !editNouvellePersonne.prenom) {
      toast.error('Veuillez renseigner le nom et prénom');
      return;
    }
    setEditFormData(prev => ({
      ...prev,
      personnes: [...prev.personnes, { ...editNouvellePersonne }]
    }));
    setEditNouvellePersonne({ nom: '', prenom: '', contact: '', priere_salut: false, commentaire: '' });
  };

  // Supprimer une personne du formulaire d'édition
  const removeEditPersonne = (index) => {
    setEditFormData(prev => ({
      ...prev,
      personnes: prev.personnes.filter((_, i) => i !== index)
    }));
  };

  // Soumettre l'édition
  const handleEditSubmit = async () => {
    if (!editingRecord) return;
    
    setLoading(true);
    try {
      const response = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/api/evangelisation/record/${editingRecord.id}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(editFormData)
        }
      );

      if (response.ok) {
        toast.success('Enregistrement modifié avec succès !');
        setShowEditDialog(false);
        setEditingRecord(null);
        loadRecords();
      } else {
        const errorData = await response.json();
        throw new Error(errorData.detail || 'Erreur lors de la modification');
      }
    } catch (error) {
      toast.error(error.message || 'Erreur lors de la modification');
    } finally {
      setLoading(false);
    }
  };

  // Calcul efficacité prières du salut (ex nouvelles naissances)
  const efficacitePrieresSalut = useMemo(() => {
    if (formData.nombre_gagneurs_ames > 0) {
      return ((formData.nombre_prieres_salut / formData.nombre_gagneurs_ames) * 100).toFixed(1);
    }
    return 0;
  }, [formData.nombre_gagneurs_ames, formData.nombre_prieres_salut]);

  // Calcul efficacité évangélisation
  const efficaciteEvangelisation = useMemo(() => {
    if (formData.nombre_gagneurs_ames > 0) {
      return ((formData.nombre_personnes_evangelisees / formData.nombre_gagneurs_ames) * 100).toFixed(1);
    }
    return 0;
  }, [formData.nombre_gagneurs_ames, formData.nombre_personnes_evangelisees]);
  
  // Calcul du nombre de personnes réceptifs (= contacts pris)
  const nombreReceptifsCalcule = useMemo(() => {
    return formData.personnes.filter(p => p.contact && p.contact.trim().length > 0).length;
  }, [formData.personnes]);

  // Charger les dates disponibles pour le PDF
  const loadAvailableDates = async () => {
    try {
      const response = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/api/evangelisation/dates/${villeDecodee}`
      );
      if (response.ok) {
        const dates = await response.json();
        setAvailableDates(dates);
      }
    } catch (error) {
      console.error('Erreur chargement dates:', error);
    }
  };

  // Générer le PDF
  const generatePDF = async () => {
    // Validation selon le mode
    if (pdfMode === 'single' && !selectedPdfDate) {
      toast.error('Veuillez sélectionner une date');
      return;
    }
    if (pdfMode === 'range' && (!pdfDateFrom || !pdfDateTo)) {
      toast.error('Veuillez sélectionner les dates de début et de fin');
      return;
    }

    try {
      // Mode "Toutes les dates"
      if (pdfMode === 'all') {
        await generateAllDatesPDF();
        return;
      }

      // Mode "Plage de dates"
      if (pdfMode === 'range') {
        await generateRangePDF();
        return;
      }

      // Mode date unique - Charger les données pour la date sélectionnée
      const response = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/api/evangelisation/stats/${villeDecodee}?date=${selectedPdfDate}`
      );
      
      if (!response.ok) throw new Error('Erreur chargement données');
      
      const data = await response.json();
      
      // Créer le PDF
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pageWidth = pdf.internal.pageSize.getWidth();
      const centerX = pageWidth / 2;
      
      // Couleurs ICC
      const primaryColor = [79, 70, 229]; // Indigo
      
      // En-tête avec fond gradient violet/indigo
      pdf.setFillColor(75, 40, 130); // Violet foncé
      pdf.rect(0, 0, pageWidth, 55, 'F');
      
      // Charger et ajouter le logo ICC
      const logoUrl = '/logo-icc-pdf.png'; // Logo local pour éviter CORS
      
      // Ajouter le logo centré en haut
      try {
        const img = new Image();
        await new Promise((resolve, reject) => {
          img.onload = resolve;
          img.onerror = reject;
          img.src = logoUrl;
        });
        
        const logoWidth = 30;
        const logoHeight = 30;
        const logoX = centerX - (logoWidth / 2);
        pdf.addImage(img, 'PNG', logoX, 5, logoWidth, logoHeight);
      } catch (logoError) {
        // Fallback: dessiner un cercle avec texte ICC si le logo ne charge pas
        console.log('Logo fallback used:', logoError);
        pdf.setFillColor(255, 255, 255);
        pdf.circle(centerX, 18, 12, 'F');
        pdf.setFontSize(10);
        pdf.setTextColor(79, 70, 229);
        pdf.text('ICC', centerX, 20, { align: 'center' });
      }
      
      // Titre centré
      pdf.setTextColor(255, 255, 255);
      pdf.setFontSize(16);
      pdf.setFont('helvetica', 'bold');
      pdf.text('Impact Centre Chrétien', centerX, 42, { align: 'center' });
      
      // Sous-titre ville centré
      pdf.setFontSize(11);
      pdf.setFont('helvetica', 'normal');
      pdf.text(`Campus de ${villeDecodee}`, centerX, 50, { align: 'center' });
      
      // Date d'évangélisation centrée
      const dateFormatted = new Date(selectedPdfDate).toLocaleDateString('fr-FR', {
        weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
      });
      pdf.setFontSize(12);
      pdf.setFont('helvetica', 'bold');
      pdf.setTextColor(0, 0, 0);
      pdf.text(`Sortie d'évangélisation du ${dateFormatted}`, centerX, 65, { align: 'center' });
      
      // KPIs - 2 lignes de 3 cartes centrées
      let yPos = 75;
      
      // Calculer les efficacités
      const stats = data.stats?.total || {};
      const effEvangelisation = stats.nombre_personnes_evangelisees > 0 
        ? ((stats.nombre_personnes_receptifs / stats.nombre_personnes_evangelisees) * 100).toFixed(1) 
        : 0;
      const effPrieresSalut = stats.nombre_gagneurs_ames > 0 
        ? ((stats.nombre_prieres_salut / stats.nombre_gagneurs_ames) * 100).toFixed(1) 
        : 0;
      
      // Dessiner les KPIs
      const kpis = [
        { label: 'Gagneurs d\'âmes', value: stats.nombre_gagneurs_ames || 0, color: [99, 102, 241] },
        { label: 'Évangélisés', value: stats.nombre_personnes_evangelisees || 0, color: [139, 92, 246] },
        { label: 'Réceptifs', value: stats.nombre_personnes_receptifs || 0, color: [168, 85, 247] },
        { label: 'Prières du salut', value: stats.nombre_prieres_salut || 0, color: [79, 70, 229] },
        { label: 'Guérisons', value: stats.nombre_guerisons || 0, color: [34, 197, 94] },
        { label: 'Efficacité prières', value: `${effPrieresSalut}%`, color: [109, 40, 217] },
      ];
      
      const cardWidth = 60;
      const cardHeight = 25;
      const cardMargin = 5;
      const startX = (pageWidth - (cardWidth * 3 + cardMargin * 2)) / 2;
      
      kpis.forEach((kpi, idx) => {
        const row = Math.floor(idx / 3);
        const col = idx % 3;
        const x = startX + col * (cardWidth + cardMargin);
        const y = yPos + row * (cardHeight + cardMargin);
        
        // Card background
        pdf.setFillColor(...kpi.color);
        pdf.roundedRect(x, y, cardWidth, cardHeight, 3, 3, 'F');
        
        // Value centré
        pdf.setTextColor(255, 255, 255);
        pdf.setFontSize(16);
        pdf.setFont('helvetica', 'bold');
        pdf.text(String(kpi.value), x + cardWidth / 2, y + 12, { align: 'center' });
        
        // Label centré
        pdf.setFontSize(7);
        pdf.setFont('helvetica', 'normal');
        pdf.text(kpi.label, x + cardWidth / 2, y + 20, { align: 'center' });
      });
      
      yPos += (cardHeight + cardMargin) * 2 + 15;
      
      // Titre tableau centré
      pdf.setTextColor(0, 0, 0);
      pdf.setFontSize(12);
      pdf.setFont('helvetica', 'bold');
      pdf.text('Détail par type d\'évangélisation', centerX, yPos, { align: 'center' });
      
      yPos += 5;
      
      // Préparer les données du tableau
      const tableData = [];
      
      // Ajouter les données de chaque type
      if (data.records) {
        data.records.forEach(record => {
          let responsable = '-';
          if (record.type_evangelisation === 'bergerie' && record.bergerie_id) {
            const bergerie = bergeries.find(b => b.id === record.bergerie_id);
            responsable = bergerie?.responsable || '-';
          }
          tableData.push([
            record.type_evangelisation === 'eglise' ? 'Église' : 
              record.type_evangelisation === 'bergerie' ? 'Famille de Disciple' : 'Famille d\'Impact',
            record.type_bergerie === 'promotion' ? 'Promotion' : 
              record.type_bergerie === 'groupe_disciple' ? 'Groupe Disciple' : '-',
            record.bergerie_nom || record.famille_impact_nom || '-',
            responsable,
            record.nombre_gagneurs_ames || 0,
            record.nombre_personnes_evangelisees || 0,
            record.nombre_personnes_receptifs || 0,
            record.nombre_prieres_salut || 0,
            record.nombre_guerisons || 0
          ]);
        });
      }
      
      // Si pas de données, ajouter des lignes récapitulatives par type
      if (tableData.length === 0) {
        const types = ['eglise', 'bergerie_promotion', 'bergerie_groupe', 'famille_impact'];
        const typeLabels = {
          eglise: ['Église', '-', '-'],
          bergerie_promotion: ['Famille de Disciple', 'Promotion', '-'],
          bergerie_groupe: ['Famille de Disciple', 'Groupe Disciple', '-'],
          famille_impact: ['Famille d\'Impact', '-', '-']
        };
        
        types.forEach(type => {
          const typeStats = data.stats?.[type] || {};
          if (typeStats.nombre_evangelisations > 0) {
            tableData.push([
              ...typeLabels[type],
              '-',
              typeStats.nombre_gagneurs_ames || 0,
              typeStats.nombre_personnes_evangelisees || 0,
              typeStats.nombre_personnes_receptifs || 0,
              typeStats.nombre_prieres_salut || 0,
              typeStats.nombre_guerisons || 0
            ]);
          }
        });
      }
      
      // Créer le tableau centré avec autotable
      const tableWidth = 185; // Largeur totale du tableau
      const tableMargin = (pageWidth - tableWidth) / 2;
      
      autoTable(pdf, {
        startY: yPos,
        margin: { left: tableMargin, right: tableMargin },
        head: [['Type', 'Sous-type', 'Famille/Groupe', 'Responsable', 'Gagneurs', 'Évangélisés', 'Réceptifs', 'Prières', 'Guérisons']],
        body: tableData.length > 0 ? tableData : [['Aucune donnée', '-', '-', '-', 0, 0, 0, 0, 0]],
        theme: 'grid',
        headStyles: {
          fillColor: primaryColor,
          textColor: 255,
          fontStyle: 'bold',
          fontSize: 6,
          halign: 'center'
        },
        bodyStyles: {
          fontSize: 6,
          halign: 'center'
        },
        alternateRowStyles: {
          fillColor: [245, 245, 255]
        },
        columnStyles: {
          0: { cellWidth: 24, halign: 'center' },
          1: { cellWidth: 20, halign: 'center' },
          2: { cellWidth: 28, halign: 'center' },
          3: { cellWidth: 24, halign: 'center' },
          4: { cellWidth: 16, halign: 'center' },
          5: { cellWidth: 20, halign: 'center' },
          6: { cellWidth: 16, halign: 'center' },
          7: { cellWidth: 16, halign: 'center' },
          8: { cellWidth: 20, halign: 'center' }
        }
      });
      
      // Footer centré
      const finalY = (pdf.lastAutoTable?.finalY || yPos + 50) + 15;
      pdf.setFontSize(8);
      pdf.setTextColor(128, 128, 128);
      pdf.text(`Généré le ${new Date().toLocaleDateString('fr-FR')} - ICC BFC-ITALIE`, centerX, finalY, { align: 'center' });
      
      // Télécharger le PDF
      pdf.save(`Evangelisation_${villeDecodee}_${selectedPdfDate}.pdf`);
      toast.success('PDF téléchargé avec succès !');
      setShowPdfDialog(false);
      
    } catch (error) {
      console.error('Erreur génération PDF:', error);
      toast.error('Erreur lors de la génération du PDF');
    }
  };

  // Fonction pour générer PDF avec toutes les dates groupées par mois
  const generateAllDatesPDF = async () => {
    try {
      // Charger tous les records
      const response = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/api/evangelisation/data/${villeDecodee}?type_evangelisation=`
      );
      
      if (!response.ok) throw new Error('Erreur chargement données');
      
      const allRecords = await response.json();
      
      // Grouper par mois
      const recordsByMonth = {};
      const monthNames = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 
                         'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
      
      allRecords.forEach(record => {
        const date = new Date(record.date_evangelisation);
        const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
        const monthLabel = `${monthNames[date.getMonth()]} ${date.getFullYear()}`;
        
        if (!recordsByMonth[monthKey]) {
          recordsByMonth[monthKey] = { label: monthLabel, records: [], stats: { gagneurs: 0, evangelises: 0, naissances: 0 } };
        }
        recordsByMonth[monthKey].records.push(record);
        recordsByMonth[monthKey].stats.gagneurs += record.nombre_gagneurs_ames || 0;
        recordsByMonth[monthKey].stats.evangelises += record.nombre_personnes_evangelisees || 0;
        recordsByMonth[monthKey].stats.naissances += record.nombre_nouvelles_naissances || 0;
      });
      
      // Trier les mois chronologiquement
      const sortedMonths = Object.keys(recordsByMonth).sort();
      
      // Créer le PDF
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pageWidth = pdf.internal.pageSize.getWidth();
      const centerX = pageWidth / 2;
      const primaryColor = [79, 70, 229];
      
      // En-tête
      pdf.setFillColor(75, 40, 130);
      pdf.rect(0, 0, pageWidth, 45, 'F');
      
      pdf.setTextColor(255, 255, 255);
      pdf.setFontSize(16);
      pdf.setFont('helvetica', 'bold');
      pdf.text('Impact Centre Chrétien', centerX, 20, { align: 'center' });
      
      pdf.setFontSize(11);
      pdf.setFont('helvetica', 'normal');
      pdf.text(`Campus de ${villeDecodee}`, centerX, 28, { align: 'center' });
      
      pdf.setFontSize(12);
      pdf.text('Rapport d\'évangélisation - Toutes les dates', centerX, 38, { align: 'center' });
      
      let yPos = 55;
      
      // Calculer les totaux globaux
      let totalGagneurs = 0, totalEvangelises = 0, totalNaissances = 0;
      sortedMonths.forEach(monthKey => {
        const monthData = recordsByMonth[monthKey];
        totalGagneurs += monthData.stats.gagneurs;
        totalEvangelises += monthData.stats.evangelises;
        totalNaissances += monthData.stats.naissances;
      });
      
      // Afficher les totaux globaux
      pdf.setTextColor(0, 0, 0);
      pdf.setFontSize(10);
      pdf.setFont('helvetica', 'bold');
      pdf.text(`Total: ${totalGagneurs} gagneurs | ${totalEvangelises} évangélisés | ${totalNaissances} naissances`, centerX, yPos, { align: 'center' });
      yPos += 10;
      
      // Pour chaque mois
      sortedMonths.forEach((monthKey, monthIdx) => {
        const monthData = recordsByMonth[monthKey];
        
        // Vérifier si on doit passer à une nouvelle page
        if (yPos > 250) {
          pdf.addPage();
          yPos = 20;
        }
        
        // Titre du mois avec fond coloré
        pdf.setFillColor(99, 102, 241);
        pdf.rect(15, yPos - 5, pageWidth - 30, 10, 'F');
        
        pdf.setTextColor(255, 255, 255);
        pdf.setFontSize(11);
        pdf.setFont('helvetica', 'bold');
        pdf.text(`${monthData.label} (${monthData.records.length} sorties)`, 20, yPos + 2);
        
        // Stats du mois à droite
        pdf.setFontSize(9);
        pdf.text(`Gagneurs: ${monthData.stats.gagneurs} | Évangélisés: ${monthData.stats.evangelises} | Naissances: ${monthData.stats.naissances}`, pageWidth - 20, yPos + 2, { align: 'right' });
        
        yPos += 10;
        
        // Tableau des sorties du mois
        const tableData = monthData.records.map(record => [
          new Date(record.date_evangelisation).toLocaleDateString('fr-FR'),
          record.type_evangelisation === 'eglise' ? 'Église' : 
            record.type_evangelisation === 'bergerie' ? 'FD' : 'FI',
          record.bergerie_nom || record.famille_impact_nom || '-',
          record.nombre_gagneurs_ames || 0,
          record.nombre_personnes_evangelisees || 0,
          record.nombre_nouvelles_naissances || 0
        ]);
        
        autoTable(pdf, {
          startY: yPos,
          margin: { left: 15, right: 15 },
          head: [['Date', 'Type', 'Famille/FI', 'Gagneurs', 'Évangélisés', 'Naissances']],
          body: tableData,
          theme: 'striped',
          headStyles: {
            fillColor: primaryColor,
            textColor: 255,
            fontStyle: 'bold',
            fontSize: 8
          },
          bodyStyles: {
            fontSize: 8
          },
          columnStyles: {
            0: { cellWidth: 25 },
            1: { cellWidth: 20 },
            2: { cellWidth: 50 },
            3: { cellWidth: 20, halign: 'center' },
            4: { cellWidth: 25, halign: 'center' },
            5: { cellWidth: 25, halign: 'center' }
          }
        });
        
        yPos = (pdf.lastAutoTable?.finalY || yPos) + 10;
      });
      
      // Footer
      pdf.setFontSize(8);
      pdf.setTextColor(128, 128, 128);
      pdf.text(`Généré le ${new Date().toLocaleDateString('fr-FR')} - ICC BFC-ITALIE`, centerX, pdf.internal.pageSize.getHeight() - 10, { align: 'center' });
      
      // Télécharger
      pdf.save(`Evangelisation_${villeDecodee}_Toutes_Dates.pdf`);
      toast.success('PDF téléchargé avec succès !');
      setShowPdfDialog(false);
      
    } catch (error) {
      console.error('Erreur génération PDF:', error);
      toast.error('Erreur lors de la génération du PDF');
    }
  };

  // Générer PDF pour plage de dates
  const generateRangePDF = async () => {
    try {
      // Charger tous les records
      const response = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/api/evangelisation/data/${villeDecodee}?type_evangelisation=`
      );
      
      if (!response.ok) throw new Error('Erreur chargement données');
      
      const allRecords = await response.json();
      
      // Filtrer par plage de dates
      const fromDate = new Date(pdfDateFrom);
      const toDate = new Date(pdfDateTo);
      toDate.setHours(23, 59, 59); // Inclure toute la journée de fin
      
      const filteredRecords = allRecords.filter(record => {
        const recordDate = new Date(record.date_evangelisation);
        return recordDate >= fromDate && recordDate <= toDate;
      });
      
      if (filteredRecords.length === 0) {
        toast.error('Aucune évangélisation trouvée pour cette période');
        return;
      }
      
      // Créer le PDF
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pageWidth = pdf.internal.pageSize.getWidth();
      const centerX = pageWidth / 2;
      const primaryColor = [79, 70, 229];
      
      // En-tête
      pdf.setFillColor(75, 40, 130);
      pdf.rect(0, 0, pageWidth, 50, 'F');
      
      pdf.setTextColor(255, 255, 255);
      pdf.setFontSize(16);
      pdf.setFont('helvetica', 'bold');
      pdf.text('Impact Centre Chrétien', centerX, 15, { align: 'center' });
      
      pdf.setFontSize(11);
      pdf.setFont('helvetica', 'normal');
      pdf.text(`Campus de ${villeDecodee}`, centerX, 24, { align: 'center' });
      
      // Période
      const fromFormatted = new Date(pdfDateFrom).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
      const toFormatted = new Date(pdfDateTo).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
      pdf.setFontSize(12);
      pdf.setFont('helvetica', 'bold');
      pdf.text(`Rapport d'évangélisation`, centerX, 35, { align: 'center' });
      pdf.setFontSize(10);
      pdf.text(`Du ${fromFormatted} au ${toFormatted}`, centerX, 44, { align: 'center' });
      
      let yPos = 60;
      
      // Calculer les totaux
      let totalGagneurs = 0, totalEvangelises = 0, totalNaissances = 0, totalConnectes = 0;
      filteredRecords.forEach(record => {
        totalGagneurs += record.nombre_gagneurs_ames || 0;
        totalEvangelises += record.nombre_personnes_evangelisees || 0;
        totalNaissances += record.nombre_nouvelles_naissances || 0;
        totalConnectes += record.connectes_eglise || 0;
      });
      
      // KPIs
      const kpiWidth = 42;
      const kpiSpacing = 4;
      const kpiStartX = (pageWidth - (4 * kpiWidth + 3 * kpiSpacing)) / 2;
      const kpiColors = [[75, 0, 130], [65, 105, 225], [138, 43, 226], [106, 90, 205]];
      const kpis = [
        { label: 'Sorties', value: filteredRecords.length },
        { label: 'Gagneurs', value: totalGagneurs },
        { label: 'Évangélisés', value: totalEvangelises },
        { label: 'Naissances', value: totalNaissances }
      ];
      
      kpis.forEach((kpi, idx) => {
        const x = kpiStartX + idx * (kpiWidth + kpiSpacing);
        pdf.setFillColor(...kpiColors[idx]);
        pdf.roundedRect(x, yPos, kpiWidth, 18, 2, 2, 'F');
        pdf.setTextColor(255, 255, 255);
        pdf.setFontSize(14);
        pdf.setFont('helvetica', 'bold');
        pdf.text(String(kpi.value), x + kpiWidth / 2, yPos + 8, { align: 'center' });
        pdf.setFontSize(7);
        pdf.setFont('helvetica', 'normal');
        pdf.text(kpi.label, x + kpiWidth / 2, yPos + 14, { align: 'center' });
      });
      
      yPos += 28;
      
      // Tableau détaillé avec colonne Responsable
      const tableData = filteredRecords.map(record => {
        // Trouver le responsable de la bergerie
        let responsable = '-';
        if (record.type_evangelisation === 'bergerie' && record.bergerie_id) {
          const bergerie = bergeries.find(b => b.id === record.bergerie_id);
          responsable = bergerie?.responsable || '-';
        }
        
        return [
          new Date(record.date_evangelisation).toLocaleDateString('fr-FR'),
          record.type_evangelisation === 'eglise' ? 'Église' : 
            record.type_evangelisation === 'bergerie' ? 'Fam. Disciple' : 'FI',
          record.bergerie_nom || record.famille_impact_nom || '-',
          responsable,
          record.nombre_gagneurs_ames || 0,
          record.nombre_personnes_evangelisees || 0,
          record.nombre_nouvelles_naissances || 0,
          record.connectes_eglise || 0
        ];
      });
      
      autoTable(pdf, {
        startY: yPos,
        margin: { left: 10, right: 10 },
        head: [['Date', 'Type', 'Groupe', 'Responsable', 'Gagneurs', 'Évangélisés', 'Naissances', 'Connectés']],
        body: tableData,
        theme: 'grid',
        headStyles: {
          fillColor: primaryColor,
          textColor: 255,
          fontStyle: 'bold',
          fontSize: 7,
          halign: 'center'
        },
        bodyStyles: {
          fontSize: 7,
          textColor: [50, 50, 50]
        },
        alternateRowStyles: {
          fillColor: [240, 240, 255]
        },
        columnStyles: {
          0: { cellWidth: 22 },
          1: { cellWidth: 22 },
          2: { cellWidth: 35 },
          3: { cellWidth: 30 },
          4: { cellWidth: 18, halign: 'center' },
          5: { cellWidth: 20, halign: 'center' },
          6: { cellWidth: 20, halign: 'center' },
          7: { cellWidth: 18, halign: 'center' }
        }
      });
      
      // Footer
      const pageHeight = pdf.internal.pageSize.getHeight();
      pdf.setFillColor(75, 40, 130);
      pdf.rect(0, pageHeight - 20, pageWidth, 20, 'F');
      
      pdf.setTextColor(255, 255, 255);
      pdf.setFontSize(9);
      pdf.setFont('helvetica', 'bold');
      pdf.text('Dynamique d\'Évangélisation - ICC BFC-ITALIE', centerX, pageHeight - 10, { align: 'center' });
      
      // Télécharger
      pdf.save(`Evangelisation_${villeDecodee}_${pdfDateFrom}_${pdfDateTo}.pdf`);
      toast.success('PDF téléchargé avec succès !');
      setShowPdfDialog(false);
      
    } catch (error) {
      console.error('Erreur génération PDF plage:', error);
      toast.error('Erreur lors de la génération du PDF');
    }
  };

  // Bergeries filtrées par type
  const bergeriesFiltrees = useMemo(() => {
    if (!formData.type_bergerie) return [];
    return bergeries.filter(b => b.type === formData.type_bergerie);
  }, [bergeries, formData.type_bergerie]);

  // Groupes de Faiseurs de Disciple filtrés par Famille sélectionnée
  const groupesFaiseursFiltres = useMemo(() => {
    if (formData.type_bergerie !== 'groupe_disciple') return [];
    if (formData.famille_disciple_id) {
      // Si une famille est sélectionnée, montrer uniquement les groupes de cette famille
      return groupesFaiseurs.filter(g => g.famille_disciple_id === formData.famille_disciple_id);
    }
    // Si pas de famille sélectionnée et qu'il n'y a pas de familles, montrer tous les groupes
    if (famillesDisciple.length === 0) {
      return groupesFaiseurs;
    }
    return [];
  }, [groupesFaiseurs, formData.type_bergerie, formData.famille_disciple_id, famillesDisciple]);

  // Helper pour obtenir le nom de la famille d'un groupe
  const getFamilleNomForGroupe = (groupeId) => {
    const groupe = groupesFaiseurs.find(g => g.id === groupeId);
    if (groupe?.famille_disciple_id) {
      const famille = famillesDisciple.find(f => f.id === groupe.famille_disciple_id);
      return famille?.nom || '';
    }
    return '';
  };

  // Composant Formulaire réutilisable
  const FormulaireSaisie = ({ showBergerieSelect = false, showFamilleSelect = false }) => (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <Plus className="h-5 w-5 text-orange-600" />
          Nouvelle saisie d&apos;évangélisation
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Sélection Bergerie */}
        {showBergerieSelect && (
          <div className="space-y-4 p-4 bg-orange-50 rounded-lg">
            <div>
              <Label>Type *</Label>
              <Select 
                value={formData.type_bergerie} 
                onValueChange={(v) => setFormData(prev => ({ 
                  ...prev, 
                  type_bergerie: v, 
                  bergerie_id: '', 
                  bergerie_nom: '',
                  famille_disciple_id: '',
                  famille_disciple_nom: ''
                }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Choisir le type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="promotion">Promotion (Bergerie de mois)</SelectItem>
                  <SelectItem value="groupe_disciple">Groupe de Faiseurs de Disciple</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Pour les Promotions - sélection directe */}
            {formData.type_bergerie === 'promotion' && (
              <div>
                <Label>Sélectionnez la promotion *</Label>
                <Select 
                  value={formData.bergerie_id} 
                  onValueChange={(v) => {
                    const bergerie = bergeriesFiltrees.find(b => b.id === v);
                    setFormData(prev => ({ ...prev, bergerie_id: v, bergerie_nom: bergerie?.nom || '' }));
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Choisir la promotion" />
                  </SelectTrigger>
                  <SelectContent>
                    {bergeriesFiltrees.map(b => (
                      <SelectItem key={b.id} value={b.id}>{b.nom}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Pour les Groupes de Faiseurs - d'abord la Famille, puis le Groupe */}
            {formData.type_bergerie === 'groupe_disciple' && (
              <>
                {/* Sélection de la Famille de Disciple si elles existent */}
                {famillesDisciple.length > 0 && (
                  <div>
                    <Label>Famille de Disciple *</Label>
                    <Select 
                      value={formData.famille_disciple_id} 
                      onValueChange={(v) => {
                        const famille = famillesDisciple.find(f => f.id === v);
                        setFormData(prev => ({ 
                          ...prev, 
                          famille_disciple_id: v, 
                          famille_disciple_nom: famille?.nom || '',
                          bergerie_id: '', 
                          bergerie_nom: ''
                        }));
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Choisir la Famille de Disciple" />
                      </SelectTrigger>
                      <SelectContent>
                        {famillesDisciple.map(f => (
                          <SelectItem key={f.id} value={f.id}>{f.nom} ({f.nombre_groupes || 0} groupe(s))</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {/* Sélection du Groupe de Faiseurs */}
                <div>
                  <Label>Groupe de Faiseurs de Disciple *</Label>
                  <Select 
                    value={formData.bergerie_id} 
                    onValueChange={(v) => {
                      const groupe = groupesFaiseursFiltres.find(g => g.id === v) || groupesFaiseurs.find(g => g.id === v);
                      // Si pas de famille sélectionnée, auto-sélectionner la famille du groupe
                      let familleId = formData.famille_disciple_id;
                      let familleNom = formData.famille_disciple_nom;
                      if (!familleId && groupe?.famille_disciple_id) {
                        const famille = famillesDisciple.find(f => f.id === groupe.famille_disciple_id);
                        familleId = groupe.famille_disciple_id;
                        familleNom = famille?.nom || '';
                      }
                      setFormData(prev => ({ 
                        ...prev, 
                        bergerie_id: v, 
                        bergerie_nom: groupe?.nom || '',
                        famille_disciple_id: familleId,
                        famille_disciple_nom: familleNom
                      }));
                    }}
                    disabled={famillesDisciple.length > 0 && !formData.famille_disciple_id}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={
                        famillesDisciple.length > 0 && !formData.famille_disciple_id 
                          ? "Choisissez d'abord une Famille" 
                          : "Choisir le groupe"
                      } />
                    </SelectTrigger>
                    <SelectContent>
                      {(famillesDisciple.length > 0 ? groupesFaiseursFiltres : groupesFaiseurs).map(g => (
                        <SelectItem key={g.id} value={g.id}>{g.nom}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}
          </div>
        )}

        {/* Sélection Famille d'Impact */}
        {showFamilleSelect && (
          <div className="p-4 bg-purple-50 rounded-lg">
            <Label>Sélectionnez votre Famille d&apos;Impact *</Label>
            <Select 
              value={formData.famille_impact_id} 
              onValueChange={(v) => {
                const famille = famillesImpact.find(f => f.id === v);
                setFormData(prev => ({ ...prev, famille_impact_id: v, famille_impact_nom: famille?.nom || '' }));
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Choisir la famille" />
              </SelectTrigger>
              <SelectContent>
                {famillesImpact.length === 0 ? (
                  <SelectItem value="none" disabled>Aucune famille disponible</SelectItem>
                ) : (
                  famillesImpact.map(f => (
                    <SelectItem key={f.id} value={f.id}>{f.nom}</SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
          </div>
        )}

        {/* Champs principaux */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          <div>
            <Label>Date *</Label>
            <Input
              type="date"
              value={formData.date_evangelisation}
              onChange={(e) => setFormData(prev => ({ ...prev, date_evangelisation: e.target.value }))}
            />
          </div>
          <div>
            <Label>Nb Gagneurs d&apos;âmes</Label>
            <Input
              type="number"
              min="0"
              value={formData.nombre_gagneurs_ames}
              onChange={(e) => setFormData(prev => ({ ...prev, nombre_gagneurs_ames: parseInt(e.target.value) || 0 }))}
            />
          </div>
          <div>
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Label className="flex items-center gap-1 cursor-help">
                    Nb Évangélisés
                    <Info className="h-3 w-3 text-gray-400" />
                  </Label>
                </TooltipTrigger>
                <TooltipContent className="max-w-xs">
                  <p>Personnes à qui des traités ont été donnés ou avec qui nous avons parlé de l&apos;évangile</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
            <Input
              type="number"
              min="0"
              value={formData.nombre_personnes_evangelisees}
              onChange={(e) => setFormData(prev => ({ ...prev, nombre_personnes_evangelisees: parseInt(e.target.value) || 0 }))}
            />
          </div>
        </div>
        
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mt-3">
          <div>
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Label className="flex items-center gap-1 cursor-help">
                    Nb Réceptifs
                    <Info className="h-3 w-3 text-gray-400" />
                  </Label>
                </TooltipTrigger>
                <TooltipContent className="max-w-xs">
                  <p>Personnes ayant donné leur nom et contact (= contacts enregistrés ci-dessous)</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
            <Input
              type="number"
              min="0"
              value={formData.nombre_personnes_receptifs}
              onChange={(e) => setFormData(prev => ({ ...prev, nombre_personnes_receptifs: parseInt(e.target.value) || 0 }))}
              placeholder={`Auto: ${nombreReceptifsCalcule}`}
            />
          </div>
          <div>
            <Label>Nb Prières du salut</Label>
            <Input
              type="number"
              min="0"
              value={formData.nombre_prieres_salut}
              onChange={(e) => setFormData(prev => ({ ...prev, nombre_prieres_salut: parseInt(e.target.value) || 0 }))}
            />
          </div>
          <div>
            <Label className="flex items-center gap-1">
              <Stethoscope className="h-3 w-3 text-green-600" />
              Nb Guérisons
            </Label>
            <Input
              type="number"
              min="0"
              value={formData.nombre_guerisons}
              onChange={(e) => setFormData(prev => ({ ...prev, nombre_guerisons: parseInt(e.target.value) || 0 }))}
            />
          </div>
        </div>
        
        {/* Affichage des deux efficacités */}
        <div className="grid grid-cols-2 gap-4 mt-3">
          <div>
            <Label className="text-xs">Efficacité évangélisation</Label>
            <div className={`h-10 flex items-center justify-center rounded-md font-bold text-lg ${
              parseFloat(efficaciteEvangelisation) >= 50 ? 'bg-green-100 text-green-700' : 
              parseFloat(efficaciteEvangelisation) >= 25 ? 'bg-yellow-100 text-yellow-700' : 
              'bg-red-100 text-red-700'
            }`}>
              {efficaciteEvangelisation}%
            </div>
          </div>
          <div>
            <Label className="text-xs">Efficacité prières du salut</Label>
            <div className={`h-10 flex items-center justify-center rounded-md font-bold text-lg ${
              parseFloat(efficacitePrieresSalut) >= 50 ? 'bg-green-100 text-green-700' : 
              parseFloat(efficacitePrieresSalut) >= 25 ? 'bg-yellow-100 text-yellow-700' : 
              'bg-red-100 text-red-700'
            }`}>
              {efficacitePrieresSalut}%
            </div>
          </div>
        </div>

        {/* Ajout de personnes */}
        <div className="border-t pt-4">
          <h4 className="font-medium mb-3 flex items-center gap-2">
            <Users className="h-4 w-4" />
            Personnes évangélisées
          </h4>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2 mb-2">
            <Input
              placeholder="Nom"
              value={nouvellePersonne.nom}
              onChange={(e) => setNouvellePersonne(prev => ({ ...prev, nom: e.target.value }))}
            />
            <Input
              placeholder="Prénom"
              value={nouvellePersonne.prenom}
              onChange={(e) => setNouvellePersonne(prev => ({ ...prev, prenom: e.target.value }))}
            />
            <Input
              placeholder="Contact"
              value={nouvellePersonne.contact}
              onChange={(e) => setNouvellePersonne(prev => ({ ...prev, contact: e.target.value }))}
            />
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2 mb-3">
            <Select 
              value={nouvellePersonne.priere_salut ? "oui" : "non"} 
              onValueChange={(v) => setNouvellePersonne(prev => ({ ...prev, priere_salut: v === "oui" }))}
            >
              <SelectTrigger>
                <SelectValue placeholder="Prière salut ?" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="oui">Prière salut: Oui</SelectItem>
                <SelectItem value="non">Prière salut: Non</SelectItem>
              </SelectContent>
            </Select>
            <Input
              placeholder="Commentaire"
              value={nouvellePersonne.commentaire}
              onChange={(e) => setNouvellePersonne(prev => ({ ...prev, commentaire: e.target.value }))}
            />
            <Button onClick={addPersonne} variant="outline" className="border-green-300 text-green-600">
              <Plus className="h-4 w-4 mr-1" /> Ajouter
            </Button>
          </div>

          {/* Liste des personnes ajoutées */}
          {formData.personnes.length > 0 && (
            <div className="border rounded-lg overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="bg-gray-50">
                    <TableHead>Nom</TableHead>
                    <TableHead>Prénom</TableHead>
                    <TableHead>Contact</TableHead>
                    <TableHead>Prière salut</TableHead>
                    <TableHead>Commentaire</TableHead>
                    <TableHead className="w-20">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {formData.personnes.map((p, idx) => (
                    <TableRow key={idx}>
                      <TableCell>{p.nom}</TableCell>
                      <TableCell>{p.prenom}</TableCell>
                      <TableCell>{p.contact || '-'}</TableCell>
                      <TableCell>
                        {p.priere_salut ? (
                          <span className="flex items-center text-green-600"><CheckCircle className="h-4 w-4 mr-1" /> Oui</span>
                        ) : (
                          <span className="flex items-center text-gray-500"><XCircle className="h-4 w-4 mr-1" /> Non</span>
                        )}
                      </TableCell>
                      <TableCell className="text-sm text-gray-600">{p.commentaire || '-'}</TableCell>
                      <TableCell>
                        <Button size="sm" variant="ghost" onClick={() => removePersonne(idx)} className="text-red-500">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </div>

        {/* Bouton Enregistrer */}
        <Button 
          onClick={handleSubmit} 
          disabled={loading}
          className="w-full bg-orange-600 hover:bg-orange-700"
        >
          <Save className="h-4 w-4 mr-2" />
          {loading ? 'Enregistrement...' : 'Enregistrer'}
        </Button>
      </CardContent>
    </Card>
  );

  // Bergeries Promo et Groupes filtrées
  const bergeriesPromo = useMemo(() => bergeries.filter(b => b.type === 'promotion'), [bergeries]);
  const bergeriesGroupesDisciples = useMemo(() => bergeries.filter(b => b.type === 'groupe_disciple'), [bergeries]);
  
  // Records filtrés pour le tableau
  const recordsFiltres = useMemo(() => {
    if (activeTab !== 'bergeries') return records;
    
    let filtered = [...records];
    
    // Filtre par type de bergerie
    if (filterTypeBergerie) {
      filtered = filtered.filter(r => r.type_bergerie === filterTypeBergerie);
    }
    
    // Filtre par bergerie spécifique
    if (filterBergerieId) {
      filtered = filtered.filter(r => r.bergerie_id === filterBergerieId);
    }
    
    // Filtre par mois
    if (filterMois) {
      filtered = filtered.filter(r => {
        const date = new Date(r.date_evangelisation);
        const mois = String(date.getMonth() + 1).padStart(2, '0');
        return mois === filterMois;
      });
    }
    
    // Filtre par année
    if (filterAnnee) {
      filtered = filtered.filter(r => {
        const date = new Date(r.date_evangelisation);
        return date.getFullYear().toString() === filterAnnee;
      });
    }
    
    // Filtre par prière du salut
    if (filterPriereSalut === 'oui') {
      filtered = filtered.filter(r => r.personnes?.some(p => p.priere_salut));
    } else if (filterPriereSalut === 'non') {
      filtered = filtered.filter(r => r.personnes?.some(p => !p.priere_salut));
    }
    
    return filtered;
  }, [records, activeTab, filterTypeBergerie, filterBergerieId, filterMois, filterAnnee, filterPriereSalut]);

  // Calcul du total de personnes pour le KPI
  const totalPersonnes = useMemo(() => {
    const dataToCount = activeTab === 'bergeries' ? recordsFiltres : records;
    return dataToCount.reduce((acc, r) => acc + (r.personnes?.length || 0), 0);
  }, [records, recordsFiltres, activeTab]);

  // Export Excel pour le tableau
  const exportTableauExcel = () => {
    const dataToExport = activeTab === 'bergeries' ? recordsFiltres : records;
    
    if (dataToExport.length === 0) {
      toast.error('Aucune donnée à exporter');
      return;
    }
    
    const excelData = dataToExport.map(r => {
      const eff = r.nombre_gagneurs_ames > 0 
        ? ((r.nombre_nouvelles_naissances / r.nombre_gagneurs_ames) * 100).toFixed(1) 
        : 0;
      
      // Ajouter les personnes évangélisées avec commentaires
      const personnesStr = r.personnes?.map(p => 
        `${p.nom} ${p.prenom}${p.priere_salut ? ' (Prière: Oui)' : ''}${p.commentaire ? ` - ${p.commentaire}` : ''}`
      ).join('; ') || '-';
      
      return {
        'Date': new Date(r.date_evangelisation).toLocaleDateString('fr-FR'),
        'Type': r.type_evangelisation === 'eglise' ? 'Église' : r.type_evangelisation === 'bergerie' ? 'Famille de Disciple' : 'Famille',
        'Détail': r.bergerie_nom || r.famille_impact_nom || '-',
        'Type Famille': r.type_bergerie === 'promotion' ? 'Promo' : r.type_bergerie === 'groupe_disciple' ? 'Groupe Disciple' : '-',
        'Gagneurs d\'âmes': r.nombre_gagneurs_ames,
        'Évangélisés': r.nombre_personnes_evangelisees,
        'Naissances': r.nombre_nouvelles_naissances,
        'Efficacité %': parseFloat(eff),
        'Nb Personnes': r.personnes?.length || 0,
        'Personnes (détails)': personnesStr
      };
    });
    
    const ws = XLSX.utils.json_to_sheet(excelData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Évangélisation');
    
    ws['!cols'] = [
      { wch: 12 }, { wch: 10 }, { wch: 20 }, { wch: 15 }, { wch: 12 },
      { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 50 }
    ];
    
    XLSX.writeFile(wb, `Evangelisation_${activeTab}_${villeDecodee}_${new Date().toISOString().split('T')[0]}.xlsx`);
    toast.success('Export Excel téléchargé !');
  };

  // Export contacts (personnes évangélisées) avec détails
  const exportContactsExcel = () => {
    const dataToExport = activeTab === 'bergeries' ? recordsFiltres : records;
    
    if (dataToExport.length === 0) {
      toast.error('Aucune donnée à exporter');
      return;
    }
    
    const contactRows = [];
    dataToExport.forEach(r => {
      const familleNom = r.famille_disciple_nom || getFamilleNomForGroupe(r.bergerie_id) || '-';
      const groupeNom = r.bergerie_nom || r.famille_impact_nom || '-';
      const personnes = r.personnes || [];
      
      personnes.forEach(p => {
        // Apply priere_salut filter at person level too
        if (filterPriereSalut === 'oui' && !p.priere_salut) return;
        if (filterPriereSalut === 'non' && p.priere_salut) return;
        
        contactRows.push({
          'Famille de Disciple': familleNom,
          'Groupe': groupeNom,
          'Nom': p.nom || '-',
          'Prénom': p.prenom || '-',
          'Contact': p.contact || '-',
          'Prière du salut': p.priere_salut ? 'Oui' : 'Non',
          'Commentaire': p.commentaire || '-',
          'Date': new Date(r.date_evangelisation).toLocaleDateString('fr-FR')
        });
      });
    });
    
    if (contactRows.length === 0) {
      toast.error('Aucun contact à exporter');
      return;
    }
    
    const ws = XLSX.utils.json_to_sheet(contactRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Contacts');
    
    ws['!cols'] = [
      { wch: 25 }, { wch: 25 }, { wch: 15 }, { wch: 15 }, { wch: 15 }, { wch: 12 }, { wch: 30 }, { wch: 12 }
    ];
    
    XLSX.writeFile(wb, `Contacts_Evangelisation_${villeDecodee}_${new Date().toISOString().split('T')[0]}.xlsx`);
    toast.success('Export contacts téléchargé !');
  };

  // Composant Tableau Récapitulatif
  const TableauRecap = () => {
    const displayRecords = activeTab === 'bergeries' ? recordsFiltres : records;
    
    return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center justify-between">
          <span className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-orange-600" />
            Données enregistrées
          </span>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={exportTableauExcel} className="border-green-300 text-green-700">
              <Download className="h-4 w-4 mr-1" /> Excel
            </Button>
            <Button variant="outline" size="sm" onClick={loadRecords}>
              <RefreshCw className="h-4 w-4" />
            </Button>
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {/* Carte KPI Total */}
        <div className="mb-4 p-4 bg-gradient-to-r from-blue-500 to-indigo-600 rounded-lg text-white">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <p className="text-sm opacity-90">Total Personnes Évangélisées</p>
              <p className="text-3xl font-bold">{totalPersonnes}</p>
            </div>
            <Users className="h-10 w-10 opacity-80" />
          </div>
          <p className="text-xs mt-2 opacity-75">
            {displayRecords.length} enregistrement(s) • Filtres actifs: {
              [filterTypeBergerie && 'Type', filterBergerieId && 'Famille', filterMois && 'Mois', filterAnnee && 'Année'].filter(Boolean).join(', ') || 'Aucun'
            }
          </p>
        </div>

        {/* Filtres pour familles de disciple */}
        {activeTab === 'bergeries' && (
          <div className="grid grid-cols-2 md:grid-cols-7 gap-3 mb-4 p-4 bg-orange-50 rounded-lg">
            <div>
              <Label className="text-xs font-medium">Type Famille</Label>
              <Select value={filterTypeBergerie || 'all'} onValueChange={(v) => { setFilterTypeBergerie(v === 'all' ? '' : v); setFilterBergerieId(''); }}>
                <SelectTrigger className="h-9">
                  <SelectValue placeholder="Tous" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tous les types</SelectItem>
                  <SelectItem value="promotion">Famille Promo</SelectItem>
                  <SelectItem value="groupe_disciple">Groupe Disciple</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs font-medium">Famille de Disciple</Label>
              <Select value={filterBergerieId || 'all'} onValueChange={(v) => setFilterBergerieId(v === 'all' ? '' : v)} disabled={!filterTypeBergerie}>
                <SelectTrigger className="h-9">
                  <SelectValue placeholder="Toutes" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Toutes</SelectItem>
                  {(filterTypeBergerie === 'promotion' ? bergeriesPromo : bergeriesGroupesDisciples).map(b => (
                    <SelectItem key={b.id} value={b.id}>{b.nom}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs font-medium">Mois</Label>
              <Select value={filterMois || 'all'} onValueChange={(v) => setFilterMois(v === 'all' ? '' : v)}>
                <SelectTrigger className="h-9">
                  <SelectValue placeholder="Tous" />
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
            <div>
              <Label className="text-xs font-medium">Année</Label>
              <Select value={filterAnnee || 'all'} onValueChange={(v) => setFilterAnnee(v === 'all' ? '' : v)}>
                <SelectTrigger className="h-9">
                  <SelectValue placeholder="Toutes" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Toutes</SelectItem>
                  {Array.from({ length: 5 }, (_, i) => (new Date().getFullYear() - i).toString()).map(y => (
                    <SelectItem key={y} value={y}>{y}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-end">
              <Button variant="outline" size="sm" className="h-9 w-full" onClick={() => { setFilterTypeBergerie(''); setFilterBergerieId(''); setFilterMois(''); setFilterAnnee(new Date().getFullYear().toString()); setFilterPriereSalut(''); }}>
                Reset
              </Button>
            </div>
            <div>
              <Label className="text-xs font-medium">Prière du salut</Label>
              <Select value={filterPriereSalut || 'all'} onValueChange={(v) => setFilterPriereSalut(v === 'all' ? '' : v)}>
                <SelectTrigger className="h-9" data-testid="filter-priere-salut">
                  <SelectValue placeholder="Tous" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tous</SelectItem>
                  <SelectItem value="oui">Oui</SelectItem>
                  <SelectItem value="non">Non</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-end">
              <Button variant="outline" size="sm" className="h-9 w-full border-blue-300 text-blue-700" onClick={exportContactsExcel} data-testid="export-contacts-btn">
                <Download className="h-3 w-3 mr-1" /> Contacts
              </Button>
            </div>
          </div>
        )}
        
        {displayRecords.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            Aucune donnée enregistrée pour cet onglet
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-orange-50">
                  <TableHead className="w-20">Date</TableHead>
                  {activeTab === 'bergeries' && <TableHead className="w-28">Famille de Disciple</TableHead>}
                  {activeTab === 'bergeries' && <TableHead className="w-28">Groupe Faiseurs</TableHead>}
                  {activeTab === 'familles' && <TableHead className="w-28">Famille</TableHead>}
                  <TableHead className="w-24">Nom</TableHead>
                  <TableHead className="w-24">Prénom</TableHead>
                  <TableHead className="w-24">Contact</TableHead>
                  <TableHead className="w-16 text-center">Prière</TableHead>
                  <TableHead className="w-32">Commentaire</TableHead>
                  <TableHead className="w-16 text-center">Act.</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {displayRecords.flatMap((record) => {
                  const personnes = record.personnes || [];
                  // Récupérer le nom de la famille pour ce record
                  const familleNom = record.famille_disciple_nom || getFamilleNomForGroupe(record.bergerie_id) || '-';
                  
                  if (personnes.length === 0) {
                    // Si pas de personnes, afficher une ligne avec les infos de base
                    return [(
                      <TableRow key={record.id}>
                        <TableCell className="text-xs">{new Date(record.date_evangelisation).toLocaleDateString('fr-FR')}</TableCell>
                        {activeTab === 'bergeries' && <TableCell className="text-xs font-medium text-indigo-600">{familleNom}</TableCell>}
                        {activeTab === 'bergeries' && <TableCell className="text-xs font-medium">{record.bergerie_nom || '-'}</TableCell>}
                        {activeTab === 'familles' && <TableCell className="text-xs font-medium">{record.famille_impact_nom || '-'}</TableCell>}
                        <TableCell className="text-xs text-gray-400">-</TableCell>
                        <TableCell className="text-xs text-gray-400">-</TableCell>
                        <TableCell className="text-xs text-gray-400">-</TableCell>
                        <TableCell className="text-center text-gray-400">-</TableCell>
                        <TableCell className="text-xs text-gray-400">-</TableCell>
                        <TableCell className="flex gap-1">
                          <Button size="sm" variant="ghost" onClick={() => openEditDialog(record)} className="text-blue-500 h-6 w-6 p-0" title="Modifier">
                            <Pencil className="h-3 w-3" />
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => deleteRecord(record.id)} className="text-red-500 h-6 w-6 p-0" title="Supprimer">
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    )];
                  }
                  // Afficher une ligne par personne
                  return personnes.map((p, idx) => (
                    <TableRow key={`${record.id}-${idx}`} className={idx > 0 ? 'bg-gray-50/50' : ''}>
                      <TableCell className="text-xs">{idx === 0 ? new Date(record.date_evangelisation).toLocaleDateString('fr-FR') : ''}</TableCell>
                      {activeTab === 'bergeries' && <TableCell className="text-xs font-medium text-indigo-600">{idx === 0 ? familleNom : ''}</TableCell>}
                      {activeTab === 'bergeries' && <TableCell className="text-xs font-medium">{idx === 0 ? (record.bergerie_nom || '-') : ''}</TableCell>}
                      {activeTab === 'familles' && <TableCell className="text-xs font-medium">{idx === 0 ? (record.famille_impact_nom || '-') : ''}</TableCell>}
                      <TableCell className="text-xs font-medium">{p.nom}</TableCell>
                      <TableCell className="text-xs">{p.prenom}</TableCell>
                      <TableCell className="text-xs text-gray-600">{p.contact || '-'}</TableCell>
                      <TableCell className="text-center">
                        {p.priere_salut ? (
                          <CheckCircle className="h-4 w-4 text-green-600 mx-auto" />
                        ) : (
                          <XCircle className="h-4 w-4 text-gray-400 mx-auto" />
                        )}
                      </TableCell>
                      <TableCell className="text-xs text-gray-600 max-w-[150px] truncate" title={p.commentaire}>{p.commentaire || '-'}</TableCell>
                      <TableCell>
                        {idx === 0 && (
                          <div className="flex gap-1">
                            <Button size="sm" variant="ghost" onClick={() => openEditDialog(record)} className="text-blue-500 h-6 w-6 p-0" title="Modifier">
                              <Pencil className="h-3 w-3" />
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => deleteRecord(record.id)} className="text-red-500 h-6 w-6 p-0" title="Supprimer">
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  ));
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
  };

  // Composant Dashboard
  const DashboardContent = () => {
    // Options pour les filtres
    const anneesOptions = Array.from({ length: 5 }, (_, i) => (new Date().getFullYear() - i).toString());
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

    // Fonction d'export Excel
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
          'Type': r.type_evangelisation === 'eglise' ? 'Église' : r.type_evangelisation === 'bergerie' ? 'Famille de Disciple' : 'Famille',
          'Détail': r.bergerie_nom || r.famille_impact_nom || '-',
          'Gagneurs d\'âmes': r.nombre_gagneurs_ames,
          'Évangélisés': r.nombre_personnes_evangelisees,
          'Naissances': r.nombre_nouvelles_naissances,
          'Efficacité %': parseFloat(eff),
          'Nb Personnes': r.personnes?.length || 0
        };
      });
      
      // Créer le workbook Excel
      const ws = XLSX.utils.json_to_sheet(excelData);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Évangélisation');
      
      // Ajuster la largeur des colonnes
      ws['!cols'] = [
        { wch: 12 }, // Date
        { wch: 10 }, // Type
        { wch: 20 }, // Détail
        { wch: 15 }, // Gagneurs
        { wch: 12 }, // Évangélisés
        { wch: 12 }, // Naissances
        { wch: 12 }, // Efficacité
        { wch: 12 }  // Nb Personnes
      ];
      
      // Télécharger le fichier
      XLSX.writeFile(wb, `Evangelisation_${villeDecodee}_${new Date().toISOString().split('T')[0]}.xlsx`);
      toast.success('Export Excel téléchargé !');
    };

    return (
    <div className="space-y-6">
      {/* Filtres par listes déroulantes */}
      <Card className="border-blue-200">
        <CardHeader className="bg-blue-50 py-3">
          <CardTitle className="text-blue-900 flex items-center gap-2 text-base">
            <BarChart3 className="h-5 w-5" />
            Filtres
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <Label className="text-sm font-medium text-slate-700">Année</Label>
              <Select value={selectedAnnee || 'all'} onValueChange={setSelectedAnnee}>
                <SelectTrigger className="border-blue-200">
                  <SelectValue placeholder="Année" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Toutes les années</SelectItem>
                  {anneesOptions.map(a => (
                    <SelectItem key={a} value={a}>{a}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-sm font-medium text-slate-700">Mois</Label>
              <Select value={selectedMois || 'all'} onValueChange={setSelectedMois}>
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
              <Label className="text-sm font-medium text-slate-700">Semaine</Label>
              <Select value={selectedSemaine || 'all'} onValueChange={setSelectedSemaine}>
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
              <Button 
                onClick={() => { setSelectedAnnee(new Date().getFullYear().toString()); setSelectedMois(''); setSelectedSemaine(''); }} 
                variant="outline" 
                className="border-blue-300 text-blue-700"
              >
                <RefreshCw className="h-4 w-4 mr-1" />
                Reset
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
          {/* Bouton Générer PDF */}
          <div className="flex justify-end mb-2">
            <Button 
              onClick={() => { loadAvailableDates(); setShowPdfDialog(true); }}
              className="bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700"
            >
              <FileText className="h-4 w-4 mr-2" />
              Générer le PDF
            </Button>
          </div>

          {/* KPIs Globaux - Palette bleu/violet - Mise à jour avec nouveaux champs */}
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-3 mb-3">
            <Card className="bg-gradient-to-br from-blue-600 to-blue-700 text-white">
              <CardContent className="p-3 text-center">
                <div className="text-2xl font-bold">{dashboardData.stats?.total?.nombre_gagneurs_ames || 0}</div>
                <div className="text-xs opacity-90">Gagneurs d&apos;âmes</div>
              </CardContent>
            </Card>
            <Card className="bg-gradient-to-br from-indigo-600 to-indigo-700 text-white">
              <CardContent className="p-3 text-center">
                <div className="text-2xl font-bold">{dashboardData.stats?.total?.nombre_personnes_evangelisees || 0}</div>
                <div className="text-xs opacity-90" title="Personnes ayant reçu des traités ou avec qui nous avons parlé">
                  Évangélisés <Info className="h-3 w-3 inline ml-1 opacity-70" />
                </div>
              </CardContent>
            </Card>
            <Card className="bg-gradient-to-br from-violet-600 to-violet-700 text-white">
              <CardContent className="p-3 text-center">
                <div className="text-2xl font-bold">{dashboardData.stats?.total?.nombre_personnes_receptifs || dashboardData.stats?.total?.total_personnes || 0}</div>
                <div className="text-xs opacity-90" title="Noms et contacts pris">
                  Réceptifs <Info className="h-3 w-3 inline ml-1 opacity-70" />
                </div>
              </CardContent>
            </Card>
            <Card className="bg-gradient-to-br from-purple-600 to-purple-700 text-white">
              <CardContent className="p-3 text-center">
                <div className="text-2xl font-bold">{dashboardData.stats?.total?.nombre_prieres_salut || dashboardData.stats?.total?.nombre_nouvelles_naissances || 0}</div>
                <div className="text-xs opacity-90">Prières du salut</div>
              </CardContent>
            </Card>
            <Card className="bg-gradient-to-br from-emerald-600 to-green-700 text-white">
              <CardContent className="p-3 text-center">
                <div className="text-2xl font-bold">{dashboardData.stats?.total?.nombre_guerisons || 0}</div>
                <div className="text-xs opacity-90 flex items-center justify-center gap-1">
                  <Stethoscope className="h-3 w-3" /> Guérisons
                </div>
              </CardContent>
            </Card>
          </div>
          
          {/* KPIs secondaires - efficacités et connectés */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Card className="bg-gradient-to-br from-blue-800 to-blue-900 text-white">
              <CardContent className="p-3 text-center">
                <div className="text-2xl font-bold">{dashboardData.stats?.total?.nombre_evangelisations || 0}</div>
                <div className="text-xs opacity-90">Remontées</div>
              </CardContent>
            </Card>
            <Card className="bg-gradient-to-br from-green-600 to-emerald-700 text-white">
              <CardContent className="p-3 text-center">
                <div className="text-2xl font-bold">
                  {dashboardData.stats?.total?.nombre_gagneurs_ames > 0 
                    ? ((dashboardData.stats?.total?.nombre_personnes_evangelisees / dashboardData.stats?.total?.nombre_gagneurs_ames) * 100).toFixed(1)
                    : 0}%
                </div>
                <div className="text-xs opacity-90">Efficacité évangélisation</div>
              </CardContent>
            </Card>
            <Card className="bg-gradient-to-br from-orange-600 to-amber-700 text-white">
              <CardContent className="p-3 text-center">
                <div className="text-2xl font-bold">{dashboardData.stats?.total?.efficacite || 0}%</div>
                <div className="text-xs opacity-90">Efficacité prières</div>
              </CardContent>
            </Card>
            <Card className="bg-gradient-to-br from-teal-600 to-cyan-700 text-white">
              <CardContent className="p-3 text-center">
                <div className="text-2xl font-bold">{dashboardData.connectes_eglise || 0}</div>
                <div className="text-xs opacity-90">Connectés à l'église</div>
              </CardContent>
            </Card>
          </div>

          {/* Détail par type - 4 cartes en bleu/violet */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Église */}
            <Card className="border-blue-200">
              <CardHeader className="bg-blue-50 py-3">
                <CardTitle className="text-blue-800 flex items-center gap-2 text-base">
                  <Church className="h-5 w-5" />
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

            {/* Promotions */}
            <Card className="border-indigo-200">
              <CardHeader className="bg-indigo-50 py-3">
                <CardTitle className="text-indigo-800 flex items-center gap-2 text-base">
                  <Users className="h-5 w-5" />
                  Promotions (mois)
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

            {/* Familles de Disciple */}
            <Card className="border-violet-200">
              <CardHeader className="bg-violet-50 py-3">
                <CardTitle className="text-violet-800 flex items-center gap-2 text-base">
                  <Users className="h-5 w-5" />
                  Familles de Disciple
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

            {/* Familles d'Impact */}
            <Card className="border-purple-200">
              <CardHeader className="bg-purple-50 py-3">
                <CardTitle className="text-purple-800 flex items-center gap-2 text-base">
                  <Home className="h-5 w-5" />
                  Familles d&apos;Impact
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

          {/* Tableau récapitulatif global */}
          <Card className="border-blue-200">
            <CardHeader className="flex flex-row items-center justify-between bg-slate-50">
              <CardTitle className="text-blue-900">Toutes les évangélisations</CardTitle>
              <Button onClick={exportToExcel} variant="outline" className="border-blue-300 text-blue-700">
                <Download className="h-4 w-4 mr-2" />
                Exporter Excel
              </Button>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-blue-50">
                      <TableHead className="text-blue-900">Date</TableHead>
                      <TableHead className="text-blue-900">Type</TableHead>
                      <TableHead className="text-blue-900">Détail</TableHead>
                      <TableHead className="text-center text-blue-900">Gagneurs</TableHead>
                      <TableHead className="text-center text-blue-900">Évangélisés</TableHead>
                      <TableHead className="text-center text-blue-900">Naissances</TableHead>
                      <TableHead className="text-center text-teal-900">Connectés</TableHead>
                      <TableHead className="text-center text-blue-900">Efficacité</TableHead>
                      <TableHead className="text-center text-blue-900">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(dashboardData.records || []).slice(0, 50).map((record) => {
                      const eff = record.nombre_gagneurs_ames > 0 
                        ? ((record.nombre_nouvelles_naissances / record.nombre_gagneurs_ames) * 100).toFixed(1) 
                        : 0;
                      return (
                        <TableRow key={record.id} className="hover:bg-blue-50/50">
                          <TableCell>{new Date(record.date_evangelisation).toLocaleDateString('fr-FR')}</TableCell>
                          <TableCell>
                            <span className={`px-2 py-1 rounded text-xs font-medium ${
                              record.type_evangelisation === 'eglise' ? 'bg-blue-100 text-blue-800' :
                              record.type_evangelisation === 'bergerie' ? (
                                record.type_bergerie === 'promotion' ? 'bg-indigo-100 text-indigo-800' : 'bg-violet-100 text-violet-800'
                              ) : 'bg-purple-100 text-purple-800'
                            }`}>
                              {record.type_evangelisation === 'eglise' ? 'Église' :
                               record.type_evangelisation === 'bergerie' ? (
                                 record.type_bergerie === 'promotion' ? 'Promo' : 'Fam. Disciple'
                               ) : 'FI'}
                            </span>
                          </TableCell>
                          <TableCell className="text-sm">
                            {record.bergerie_nom || record.famille_impact_nom || '-'}
                          </TableCell>
                          <TableCell className="text-center">{record.nombre_gagneurs_ames}</TableCell>
                          <TableCell className="text-center">{record.nombre_personnes_evangelisees}</TableCell>
                          <TableCell className="text-center font-bold text-blue-700">{record.nombre_nouvelles_naissances}</TableCell>
                          <TableCell className="text-center">
                            <span className={`px-2 py-1 rounded text-sm font-medium ${
                              record.connectes_eglise > 0 ? 'bg-teal-100 text-teal-800' : 'bg-slate-100 text-slate-500'
                            }`}>
                              {record.connectes_eglise || 0}
                            </span>
                          </TableCell>
                          <TableCell className="text-center">
                            <span className={`px-2 py-1 rounded text-sm font-medium ${
                              parseFloat(eff) >= 50 ? 'bg-blue-100 text-blue-800' : 
                              parseFloat(eff) >= 25 ? 'bg-indigo-100 text-indigo-700' : 
                              'bg-slate-100 text-slate-600'
                            }`}>
                              {eff}%
                            </span>
                          </TableCell>
                          <TableCell className="text-center">
                            <div className="flex justify-center gap-1">
                              <Button size="sm" variant="ghost" onClick={() => openEditDialog(record)} className="text-blue-500 h-7 w-7 p-0" title="Modifier">
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button size="sm" variant="ghost" onClick={() => deleteRecord(record.id)} className="text-red-500 h-7 w-7 p-0" title="Supprimer">
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </>
      ) : (
        <div className="text-center py-12 text-slate-500">Aucune donnée disponible</div>
      )}
    </div>
  )};

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-900 to-indigo-900 text-white py-4 px-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={() => navigate('/dynamique-evangelisation')} className="text-white hover:bg-white/20">
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <h1 className="text-xl md:text-2xl font-bold">Dynamique d&apos;Évangélisation</h1>
              <p className="text-orange-100 text-sm">{villeDecodee}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto p-4">
        <Tabs value={activeTab} onValueChange={(v) => { setActiveTab(v); resetForm(); }}>
          <TabsList className="grid w-full grid-cols-4 mb-6">
            <TabsTrigger value="eglise" className="flex items-center gap-2">
              <Church className="h-4 w-4" />
              <span className="hidden md:inline">Évang. Église</span>
              <span className="md:hidden">Église</span>
            </TabsTrigger>
            <TabsTrigger value="bergeries" className="flex items-center gap-2">
              <Users className="h-4 w-4" />
              <span className="hidden md:inline">Évang. Bergeries</span>
              <span className="md:hidden">Bergeries</span>
            </TabsTrigger>
            <TabsTrigger value="familles" className="flex items-center gap-2">
              <Home className="h-4 w-4" />
              <span className="hidden md:inline">Évang. Familles</span>
              <span className="md:hidden">Familles</span>
            </TabsTrigger>
            <TabsTrigger value="dashboard" className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4" />
              <span className="hidden md:inline">Dashboard</span>
              <span className="md:hidden">Stats</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="eglise">
            <FormulaireSaisie />
            <TableauRecap />
          </TabsContent>

          <TabsContent value="bergeries">
            <FormulaireSaisie showBergerieSelect={true} />
            <TableauRecap />
          </TabsContent>

          <TabsContent value="familles">
            <FormulaireSaisie showFamilleSelect={true} />
            <TableauRecap />
          </TabsContent>

          <TabsContent value="dashboard">
            <DashboardContent />
          </TabsContent>
        </Tabs>
      </div>

      {/* Dialog pour générer le PDF */}
      <Dialog open={showPdfDialog} onOpenChange={setShowPdfDialog}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-purple-600" />
              Générer le rapport PDF
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {/* Mode de sélection */}
            <div>
              <Label className="text-sm font-medium">Mode de sélection</Label>
              <div className="grid grid-cols-3 gap-2 mt-2">
                <Button 
                  variant={pdfMode === 'single' ? 'default' : 'outline'}
                  onClick={() => setPdfMode('single')}
                  className={pdfMode === 'single' ? 'bg-purple-600' : ''}
                  size="sm"
                >
                  Une date
                </Button>
                <Button 
                  variant={pdfMode === 'range' ? 'default' : 'outline'}
                  onClick={() => setPdfMode('range')}
                  className={pdfMode === 'range' ? 'bg-purple-600' : ''}
                  size="sm"
                >
                  Plage de dates
                </Button>
                <Button 
                  variant={pdfMode === 'all' ? 'default' : 'outline'}
                  onClick={() => setPdfMode('all')}
                  className={pdfMode === 'all' ? 'bg-purple-600' : ''}
                  size="sm"
                >
                  Toutes
                </Button>
              </div>
            </div>

            {/* Sélection date unique */}
            {pdfMode === 'single' && (
              <div>
                <Label className="text-sm font-medium">Sélectionnez une date</Label>
                <Select value={selectedPdfDate} onValueChange={setSelectedPdfDate}>
                  <SelectTrigger className="mt-2">
                    <SelectValue placeholder="Choisir une date..." />
                  </SelectTrigger>
                  <SelectContent>
                    {availableDates.length > 0 ? (
                      availableDates.map((date) => (
                        <SelectItem key={date} value={date}>
                          {new Date(date).toLocaleDateString('fr-FR', {
                            weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
                          })}
                        </SelectItem>
                      ))
                    ) : (
                      <SelectItem value="no-data" disabled>Aucune date disponible</SelectItem>
                    )}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Sélection plage de dates */}
            {pdfMode === 'range' && (
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-sm font-medium">Date de début</Label>
                  <Input 
                    type="date" 
                    value={pdfDateFrom} 
                    onChange={(e) => setPdfDateFrom(e.target.value)}
                    className="mt-2"
                  />
                </div>
                <div>
                  <Label className="text-sm font-medium">Date de fin</Label>
                  <Input 
                    type="date" 
                    value={pdfDateTo} 
                    onChange={(e) => setPdfDateTo(e.target.value)}
                    className="mt-2"
                  />
                </div>
              </div>
            )}

            <p className="text-sm text-gray-500">
              {pdfMode === 'all' 
                ? 'Le PDF contiendra toutes les évangélisations groupées par mois.'
                : pdfMode === 'range'
                  ? 'Le PDF contiendra les évangélisations de la période sélectionnée.'
                  : 'Le PDF contiendra les statistiques et le détail pour la date sélectionnée.'
              }
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowPdfDialog(false)}>
              Annuler
            </Button>
            <Button 
              onClick={generatePDF}
              disabled={
                (pdfMode === 'single' && (!selectedPdfDate || selectedPdfDate === 'no-data')) ||
                (pdfMode === 'range' && (!pdfDateFrom || !pdfDateTo))
              }
              className="bg-gradient-to-r from-purple-600 to-indigo-600"
            >
              <Download className="h-4 w-4 mr-2" />
              Télécharger
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog pour modifier un enregistrement */}
      <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Pencil className="h-5 w-5 text-blue-600" />
              Modifier l&apos;enregistrement
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {/* Infos de l'enregistrement */}
            {editingRecord && (
              <div className="p-3 bg-blue-50 rounded-lg text-sm">
                <p><strong>Type:</strong> {editingRecord.type_evangelisation === 'eglise' ? 'Église' : editingRecord.type_evangelisation === 'bergerie' ? 'Bergerie' : 'Famille'}</p>
                {editingRecord.bergerie_nom && <p><strong>Bergerie:</strong> {editingRecord.bergerie_nom}</p>}
                {editingRecord.famille_impact_nom && <p><strong>Famille:</strong> {editingRecord.famille_impact_nom}</p>}
              </div>
            )}
            
            {/* Champs modifiables */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <Label>Date</Label>
                <Input
                  type="date"
                  value={editFormData.date_evangelisation}
                  onChange={(e) => setEditFormData(prev => ({ ...prev, date_evangelisation: e.target.value }))}
                />
              </div>
              <div>
                <Label>Gagneurs d&apos;âmes</Label>
                <Input
                  type="number"
                  min="0"
                  value={editFormData.nombre_gagneurs_ames}
                  onChange={(e) => setEditFormData(prev => ({ ...prev, nombre_gagneurs_ames: parseInt(e.target.value) || 0 }))}
                />
              </div>
              <div>
                <Label>Évangélisés</Label>
                <Input
                  type="number"
                  min="0"
                  value={editFormData.nombre_personnes_evangelisees}
                  onChange={(e) => setEditFormData(prev => ({ ...prev, nombre_personnes_evangelisees: parseInt(e.target.value) || 0 }))}
                />
              </div>
              <div>
                <Label>Nouvelles naissances</Label>
                <Input
                  type="number"
                  min="0"
                  value={editFormData.nombre_nouvelles_naissances}
                  onChange={(e) => setEditFormData(prev => ({ ...prev, nombre_nouvelles_naissances: parseInt(e.target.value) || 0 }))}
                />
              </div>
            </div>

            {/* Liste des personnes */}
            <div className="border-t pt-4">
              <h4 className="font-medium mb-3 flex items-center gap-2">
                <Users className="h-4 w-4" />
                Personnes évangélisées ({editFormData.personnes.length})
              </h4>
              
              {/* Formulaire d'ajout */}
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2 mb-2">
                <Input
                  placeholder="Nom"
                  value={editNouvellePersonne.nom}
                  onChange={(e) => setEditNouvellePersonne(prev => ({ ...prev, nom: e.target.value }))}
                />
                <Input
                  placeholder="Prénom"
                  value={editNouvellePersonne.prenom}
                  onChange={(e) => setEditNouvellePersonne(prev => ({ ...prev, prenom: e.target.value }))}
                />
                <Input
                  placeholder="Contact"
                  value={editNouvellePersonne.contact}
                  onChange={(e) => setEditNouvellePersonne(prev => ({ ...prev, contact: e.target.value }))}
                />
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2 mb-3">
                <Select 
                  value={editNouvellePersonne.priere_salut ? "oui" : "non"} 
                  onValueChange={(v) => setEditNouvellePersonne(prev => ({ ...prev, priere_salut: v === "oui" }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Prière salut ?" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="oui">Prière salut: Oui</SelectItem>
                    <SelectItem value="non">Prière salut: Non</SelectItem>
                  </SelectContent>
                </Select>
                <Input
                  placeholder="Commentaire"
                  value={editNouvellePersonne.commentaire}
                  onChange={(e) => setEditNouvellePersonne(prev => ({ ...prev, commentaire: e.target.value }))}
                />
                <Button onClick={addEditPersonne} variant="outline" className="border-green-300 text-green-600">
                  <Plus className="h-4 w-4 mr-1" /> Ajouter
                </Button>
              </div>

              {/* Liste des personnes */}
              {editFormData.personnes.length > 0 && (
                <div className="border rounded-lg overflow-hidden max-h-48 overflow-y-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-gray-50">
                        <TableHead>Nom</TableHead>
                        <TableHead>Prénom</TableHead>
                        <TableHead>Contact</TableHead>
                        <TableHead>Prière</TableHead>
                        <TableHead className="w-16">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {editFormData.personnes.map((p, idx) => (
                        <TableRow key={idx}>
                          <TableCell className="text-sm">{p.nom}</TableCell>
                          <TableCell className="text-sm">{p.prenom}</TableCell>
                          <TableCell className="text-sm">{p.contact || '-'}</TableCell>
                          <TableCell>
                            {p.priere_salut ? (
                              <CheckCircle className="h-4 w-4 text-green-600" />
                            ) : (
                              <XCircle className="h-4 w-4 text-gray-400" />
                            )}
                          </TableCell>
                          <TableCell>
                            <Button size="sm" variant="ghost" onClick={() => removeEditPersonne(idx)} className="text-red-500 h-6 w-6 p-0">
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEditDialog(false)}>
              Annuler
            </Button>
            <Button 
              onClick={handleEditSubmit}
              disabled={loading}
              className="bg-blue-600 hover:bg-blue-700"
            >
              <Save className="h-4 w-4 mr-2" />
              {loading ? 'Enregistrement...' : 'Enregistrer'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default EvangelisationWorkspacePage;
