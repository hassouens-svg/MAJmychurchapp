import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Layout from '../components/Layout';
import { getVisitors, getUser, deleteVisitor, registerVisitor, getCities as getCitiesApi } from '../utils/api';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '../components/ui/alert-dialog';
import { Label } from '../components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Checkbox } from '../components/ui/checkbox';
import { Plus, Search, Trash2, Zap, RefreshCw, Eye, Share2, CheckSquare, FileDown } from 'lucide-react';
import { toast } from 'sonner';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const VisitorsPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const cityParam = searchParams.get('city');
  const user = getUser();
  const [visitors, setVisitors] = useState([]);
  const [filteredVisitors, setFilteredVisitors] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterDate, setFilterDate] = useState('');
  const [filterDateFrom, setFilterDateFrom] = useState('');
  const [filterDateTo, setFilterDateTo] = useState('');
  const [filterCity, setFilterCity] = useState(cityParam || (user?.city || ''));
  const [filterStatus, setFilterStatus] = useState('actif');
  const [filterPromo, setFilterPromo] = useState('all');
  const [sortOrder, setSortOrder] = useState('date_arrivee'); // 'date_arrivee' ou 'date_creation'
  const [loading, setLoading] = useState(true);
  const [isBulkDialogOpen, setIsBulkDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedVisitor, setSelectedVisitor] = useState(null);
  const [cities, setCities] = useState([]);
  
  // État pour la fiche contact détaillée (Accueil et Intégration)
  const [detailDialogOpen, setDetailDialogOpen] = useState(false);
  const [selectedVisitorDetail, setSelectedVisitorDetail] = useState(null);
  
  // État pour la sélection multiple (Accueil et Intégration)
  const [selectMode, setSelectMode] = useState(false);
  const [selectedVisitorIds, setSelectedVisitorIds] = useState([]);
  
  // État pour la correction automatique (Bergerie Septembre)
  const [fixingAll, setFixingAll] = useState(false);

  // État pour le formulaire d'ajout d'un nouveau arrivant (Accueil)
  const [showAddVisitorModal, setShowAddVisitorModal] = useState(false);
  const [addVisitorLoading, setAddVisitorLoading] = useState(false);
  const [addVisitorForm, setAddVisitorForm] = useState({
    firstname: '', lastname: '', city: user?.city || '', types: [], phone: '', email: '', address: '',
    arrival_channel: '', age_range: '', visit_date: new Date().toISOString().split('T')[0], ejp: false, culte_type: ''
  });
  const [citiesForModal, setCitiesForModal] = useState([]);

  // Charger les villes
  useEffect(() => {
    const loadCities = async () => {
      try {
        const response = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/cities`);
        if (response.ok) {
          const data = await response.json();
          setCities(data);
          setCitiesForModal(data);
        }
      } catch (error) {
        console.error('Erreur chargement villes:', error);
      }
    };
    loadCities();
  }, []);

  // Handler pour soumettre le formulaire d'ajout (Accueil)
  const handleAddVisitorSubmit = async () => {
    if (!addVisitorForm.firstname) {
      toast.error('Veuillez remplir le prénom');
      return;
    }
    setAddVisitorLoading(true);
    try {
      const dataToSend = {
        ...addVisitorForm,
        email: addVisitorForm.email.trim() || null,
        address: addVisitorForm.address.trim() || null,
        city: addVisitorForm.city || user?.city || '',
      };
      await registerVisitor(dataToSend);
      toast.success('Nouveau arrivant ajouté avec succès !');
      setShowAddVisitorModal(false);
      setAddVisitorForm({
        firstname: '', lastname: '', city: user?.city || '', types: [], phone: '', email: '', address: '',
        arrival_channel: '', age_range: '', visit_date: new Date().toISOString().split('T')[0], ejp: false, culte_type: ''
      });
      loadVisitors();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Erreur lors de l\'ajout');
    } finally {
      setAddVisitorLoading(false);
    }
  };

  const handleAddVisitorTypeToggle = (type) => {
    setAddVisitorForm(prev => ({
      ...prev,
      types: prev.types.includes(type)
        ? prev.types.filter(t => t !== type)
        : [...prev.types, type]
    }));
  };

  // Bulk ancien visitors
  const [bulkVisitors, setBulkVisitors] = useState([
    { firstname: '', lastname: '', phone: '', visit_date: new Date().toISOString().split('T')[0], types: ['Nouveau Arrivant'] }
  ]);

  const visitorTypes = ['Nouveau Arrivant', 'Nouveau Converti', 'De Passage'];
  
  // Vérifier si l'utilisateur est un berger de Septembre
  const isBergerSeptembre = user?.assigned_month?.includes('09') || user?.assigned_month?.includes('-09');


  const exportBergerieVisitorsPDF = () => {
    const monthNamesMap = {
      '01': 'Janvier', '02': 'Février', '03': 'Mars', '04': 'Avril',
      '05': 'Mai', '06': 'Juin', '07': 'Juillet', '08': 'Août',
      '09': 'Septembre', '10': 'Octobre', '11': 'Novembre', '12': 'Décembre'
    };
    const monthNum = user?.assigned_month?.split('-')[1] || '';
    const bergerieName = `Bergerie ${monthNamesMap[monthNum] || monthNum}`;
    const doc = new jsPDF('l', 'mm', 'a4');
    
    doc.setFillColor(37, 99, 235);
    doc.rect(0, 0, 297, 25, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    doc.text(`${bergerieName} - ${user?.city || ''}`, 14, 12);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text(`Liste des nouveaux arrivants (${filteredVisitors.length})`, 14, 20);
    doc.text(`Export du ${new Date().toLocaleDateString('fr-FR')}`, 250, 12);
    
    const tableData = filteredVisitors.map((v, i) => [
      i + 1,
      `${v.firstname || ''} ${v.lastname || ''}`.trim(),
      v.phone || '-',
      (v.types || []).join(', ') || '-',
      v.arrival_channel || '-',
      v.visit_date || '-'
    ]);
    
    autoTable(doc, {
      startY: 30,
      head: [['#', 'Nom Prénom', 'Téléphone', 'Type', "Canal d'arrivée", "Date d'arrivée"]],
      body: tableData,
      styles: { fontSize: 9, cellPadding: 3 },
      headStyles: { fillColor: [37, 99, 235], textColor: [255, 255, 255], fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [245, 247, 255] },
      columnStyles: {
        0: { cellWidth: 10 },
        1: { cellWidth: 55 },
        2: { cellWidth: 40 },
        3: { cellWidth: 50 },
        4: { cellWidth: 60 },
        5: { cellWidth: 30 }
      }
    });
    
    doc.save(`${bergerieName}_${user?.city || ''}_${new Date().toISOString().split('T')[0]}.pdf`);
    toast.success('PDF exporté !');
  };

  // Fonction de correction automatique pour Bergerie Septembre
  const handleFixAllVisitors = async () => {
    if (!window.confirm(`🔧 Voulez-vous corriger TOUS les visiteurs pour qu'ils s'affichent correctement ?\n\nCette action va synchroniser tous les visiteurs avec le bon format de mois.`)) {
      return;
    }
    
    setFixingAll(true);
    
    try {
      const token = localStorage.getItem('token');
      // Extraire le mois de l'assigned_month de l'utilisateur (ex: "2024-09" -> "09")
      const userMonth = user?.assigned_month?.split(',')[0] || '';
      const monthNum = userMonth.includes('-') ? userMonth.split('-')[1] : userMonth;
      const year = userMonth.includes('-') ? userMonth.split('-')[0] : new Date().getFullYear();
      
      const response = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/api/admin/bergerie/fix-all?ville=${encodeURIComponent(user?.city || 'Dijon')}&bergerie_month=${monthNum}&target_year=${year}`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        }
      );
      
      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.detail || 'Erreur lors de la correction');
      }
      
      const result = await response.json();
      
      if (result.status === 'success') {
        toast.success(`✅ ${result.fixed_count} visiteurs corrigés ! Total: ${result.total_correct_now}`);
      } else {
        toast.info(result.message);
      }
      
      // Recharger les données
      loadVisitors();
      
    } catch (error) {
      console.error('Erreur fix-all:', error);
      toast.error(error.message || 'Erreur lors de la correction');
    } finally {
      setFixingAll(false);
    }
  };

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }
    loadVisitors();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    // Filter visitors based on search term, date, and status
    let filtered = [...visitors];
    
    // Filter by search term
    // Filter by city
    if (filterCity && filterCity !== 'all') {
      filtered = filtered.filter(v => v.city === filterCity);
    }
    
    // IMPORTANT: Pour un berger/referent, filtrer automatiquement par sa bergerie (assigned_month)
    const currentUser = getUser();
    if (currentUser?.role === 'referent' || currentUser?.role === 'berger') {
      const userAssignedMonth = currentUser?.assigned_month;
      if (userAssignedMonth) {
        // Extraire le mois (ex: "2024-09" -> "09" ou "2024-09,2024-10" -> ["2024-09", "2024-10"])
        const allowedMonths = userAssignedMonth.split(',').map(m => m.trim());
        filtered = filtered.filter(v => {
          if (!v.assigned_month) return false;
          return allowedMonths.some(am => v.assigned_month === am || v.assigned_month.endsWith(am.split('-')[1]));
        });
      }
    }
    
    // Filter by promo (assigned_month) - seulement si l'utilisateur a sélectionné une promo
    if (filterPromo && filterPromo !== 'all') {
      filtered = filtered.filter(v => v.assigned_month === filterPromo);
    }
    
    if (searchTerm) {
      filtered = filtered.filter(v =>
        (v.firstname && v.firstname.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (v.lastname && v.lastname.toLowerCase().includes(searchTerm.toLowerCase()))
      );
    }
    
    // Filter by status (for accueil role)
    if (currentUser?.role === 'accueil') {
      if (filterStatus === 'actif') {
        filtered = filtered.filter(v => !v.tracking_stopped);
      } else if (filterStatus === 'arrete') {
        filtered = filtered.filter(v => v.tracking_stopped);
      }
      
      // Filter by date (exact or range)
      if (filterDate) {
        filtered = filtered.filter(v => v.visit_date && v.visit_date === filterDate);
      }
      if (filterDateFrom) {
        filtered = filtered.filter(v => v.visit_date && v.visit_date >= filterDateFrom);
      }
      if (filterDateTo) {
        filtered = filtered.filter(v => v.visit_date && v.visit_date <= filterDateTo);
      }
    }
    
    // Sort based on sortOrder
    if (sortOrder === 'date_arrivee') {
      filtered.sort((a, b) => {
        const dateA = new Date(a.visit_date || 0);
        const dateB = new Date(b.visit_date || 0);
        return dateB - dateA;
      });
    } else if (sortOrder === 'date_creation') {
      filtered.sort((a, b) => {
        const dateA = new Date(a.created_at || 0);
        const dateB = new Date(b.created_at || 0);
        return dateB - dateA;
      });
    }
    
    setFilteredVisitors(filtered);
  }, [searchTerm, filterDate, filterDateFrom, filterDateTo, filterCity, filterStatus, filterPromo, visitors, sortOrder]);

  const loadVisitors = async () => {
    try {
      // Load all visitors including stopped ones for accueil role
      const includeStopped = user?.role === 'accueil';
      const data = await getVisitors(includeStopped);
      setVisitors(data);
      // Don't set filteredVisitors here, let useEffect handle it
    } catch (error) {
      console.error('Erreur lors du chargement des visiteurs:', error);
      // Don't show error toast to avoid infinite loop
      setVisitors([]);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteVisitor = async () => {
    try {
      await deleteVisitor(selectedVisitor.id);
      toast.success('Visiteur supprimé avec succès');
      setDeleteDialogOpen(false);
      loadVisitors();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Erreur lors de la suppression');
    }
  };

  // Ouvrir la fiche contact (pour rôle Accueil et Intégration)
  const openDetailDialog = (visitor) => {
    setSelectedVisitorDetail(visitor);
    setDetailDialogOpen(true);
  };

  // Logo ICC en base64 (sera chargé dynamiquement)
  const [iccLogoBase64, setIccLogoBase64] = useState(null);
  
  // Charger le logo ICC au montage
  useEffect(() => {
    const loadLogo = async () => {
      try {
        const response = await fetch('/icc-logo.png');
        const blob = await response.blob();
        const reader = new FileReader();
        reader.onloadend = () => {
          setIccLogoBase64(reader.result);
        };
        reader.readAsDataURL(blob);
      } catch (error) {
        console.log('Logo ICC non chargé');
      }
    };
    loadLogo();
  }, []);

  // Générer un PDF pour UNE fiche contact (propre et lisible)
  const generateSingleContactPDF = (visitor) => {
    const pdf = new jsPDF();
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const userCity = user?.city || 'BFC-ITALIE';
    
    // ===== HEADER INDIGO =====
    pdf.setFillColor(79, 70, 229);
    pdf.rect(0, 0, pageWidth, 50, 'F');
    
    // Logo ICC (image si disponible, sinon texte)
    if (iccLogoBase64) {
      try {
        pdf.addImage(iccLogoBase64, 'PNG', 15, 8, 35, 35);
      } catch (e) {
        // Fallback texte
        pdf.setTextColor(255, 255, 255);
        pdf.setFontSize(24);
        pdf.setFont('helvetica', 'bold');
        pdf.text('ICC', 25, 25);
      }
    } else {
      pdf.setTextColor(255, 255, 255);
      pdf.setFontSize(24);
      pdf.setFont('helvetica', 'bold');
      pdf.text('ICC', 25, 25);
    }
    
    // Titre et sous-titre
    pdf.setTextColor(255, 255, 255);
    pdf.setFontSize(18);
    pdf.setFont('helvetica', 'bold');
    pdf.text('FICHE CONTACT', pageWidth - 20, 20, { align: 'right' });
    pdf.setFontSize(11);
    pdf.setFont('helvetica', 'normal');
    pdf.text(`Impact Centre Chretien - Campus de ${userCity}`, pageWidth - 20, 32, { align: 'right' });
    pdf.setFontSize(9);
    pdf.text('Accueil et Integration', pageWidth - 20, 42, { align: 'right' });
    
    let y = 65;
    
    // ===== NOM + BADGE EJP =====
    pdf.setTextColor(30, 30, 30);
    pdf.setFontSize(22);
    pdf.setFont('helvetica', 'bold');
    const fullName = `${visitor.firstname || ''} ${visitor.lastname || ''}`.trim();
    pdf.text(fullName, pageWidth / 2, y, { align: 'center' });
    y += 12;
    
    // Badge EJP bien visible
    if (visitor.ejp) {
      pdf.setFillColor(147, 51, 234);
      pdf.roundedRect(pageWidth / 2 - 30, y - 6, 60, 14, 5, 5, 'F');
      pdf.setTextColor(255, 255, 255);
      pdf.setFontSize(11);
      pdf.setFont('helvetica', 'bold');
      pdf.text('MEMBRE EJP', pageWidth / 2, y + 3, { align: 'center' });
      y += 22;
    } else {
      y += 10;
    }
    
    // ===== LIGNE SEPARATION =====
    pdf.setDrawColor(79, 70, 229);
    pdf.setLineWidth(1);
    pdf.line(25, y, pageWidth - 25, y);
    y += 18;
    
    // ===== INFORMATIONS - STYLE FORMULAIRE =====
    pdf.setFontSize(11);
    
    const addInfoRow = (label, value, yPos) => {
      // Label en gras gris
      pdf.setFont('helvetica', 'bold');
      pdf.setTextColor(100, 100, 100);
      pdf.text(label, 30, yPos);
      
      // Valeur en noir
      pdf.setFont('helvetica', 'normal');
      pdf.setTextColor(30, 30, 30);
      const displayValue = value || '-';
      pdf.text(String(displayValue), 85, yPos);
      
      // Ligne sous la valeur
      pdf.setDrawColor(220, 220, 220);
      pdf.setLineWidth(0.3);
      pdf.line(85, yPos + 2, pageWidth - 30, yPos + 2);
    };
    
    // Toutes les informations du formulaire
    addInfoRow('Telephone', visitor.phone, y);
    addInfoRow('Email', visitor.email, y + 14);
    addInfoRow('Age', visitor.age ? `${visitor.age} ans` : null, y + 28);
    addInfoRow('Ville', visitor.city, y + 42);
    addInfoRow('Date arrivee', visitor.visit_date ? new Date(visitor.visit_date).toLocaleDateString('fr-FR') : null, y + 56);
    addInfoRow('Canal arrivee', visitor.arrival_channel, y + 70);
    addInfoRow('Categorie', visitor.types?.join(', '), y + 84);
    
    // Date/heure d'enregistrement
    const createdAtStr = visitor.created_at 
      ? new Date(visitor.created_at).toLocaleString('fr-FR', {
          day: '2-digit', month: '2-digit', year: 'numeric',
          hour: '2-digit', minute: '2-digit'
        })
      : null;
    addInfoRow('Enregistre le', createdAtStr, y + 98);
    
    y += 119;
    
    // ===== COMMENTAIRE =====
    if (visitor.comment) {
      pdf.setDrawColor(79, 70, 229);
      pdf.setLineWidth(0.5);
      pdf.line(30, y, pageWidth - 30, y);
      y += 12;
      
      pdf.setFont('helvetica', 'bold');
      pdf.setTextColor(100, 100, 100);
      pdf.text('Commentaire:', 30, y);
      y += 10;
      
      pdf.setFont('helvetica', 'normal');
      pdf.setTextColor(30, 30, 30);
      const commentLines = pdf.splitTextToSize(visitor.comment, pageWidth - 60);
      pdf.text(commentLines, 30, y);
    }
    
    // ===== FOOTER =====
    pdf.setFontSize(9);
    pdf.setTextColor(150, 150, 150);
    pdf.text(`Document genere le ${new Date().toLocaleDateString('fr-FR')} - ICC Campus de ${userCity}`, pageWidth / 2, pageHeight - 15, { align: 'center' });
    
    return pdf;
  };

  // Générer un PDF LISTE pour plusieurs contacts avec graphiques compacts
  const generateMultiContactPDF = (visitors) => {
    const pdf = new jsPDF('landscape');
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const userCity = user?.city || 'BFC-ITALIE';
    
    // ===== HEADER =====
    pdf.setFillColor(79, 70, 229);
    pdf.rect(0, 0, pageWidth, 28, 'F');
    
    if (iccLogoBase64) {
      try {
        pdf.addImage(iccLogoBase64, 'PNG', 8, 2, 24, 24);
      } catch (e) {}
    }
    
    pdf.setTextColor(255, 255, 255);
    pdf.setFontSize(14);
    pdf.setFont('helvetica', 'bold');
    pdf.text(`LISTE CONTACTS - ${visitors.length} personne(s)`, pageWidth / 2, 12, { align: 'center' });
    pdf.setFontSize(9);
    pdf.setFont('helvetica', 'normal');
    pdf.text(`Impact Centre Chretien - Campus de ${userCity}`, pageWidth / 2, 21, { align: 'center' });
    pdf.text(`${new Date().toLocaleDateString('fr-FR')}`, pageWidth - 12, 14, { align: 'right' });
    
    // ===== RECAP COMPACT (mini graphiques côte à côte) =====
    let y = 35;
    
    // Calcul des stats
    const channelCounts = {};
    const ageRanges = { '0-17': 0, '18-25': 0, '26-35': 0, '36-45': 0, '46+': 0, 'N/A': 0 };
    let ejpCount = 0;
    
    visitors.forEach(v => {
      const channel = v.arrival_channel || 'Autre';
      channelCounts[channel] = (channelCounts[channel] || 0) + 1;
      
      const age = parseInt(v.age) || 0;
      if (age === 0) ageRanges['N/A']++;
      else if (age <= 17) ageRanges['0-17']++;
      else if (age <= 25) ageRanges['18-25']++;
      else if (age <= 35) ageRanges['26-35']++;
      else if (age <= 45) ageRanges['36-45']++;
      else ageRanges['46+']++;
      
      if (v.ejp) ejpCount++;
    });
    
    const channels = Object.entries(channelCounts).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const colors = [[79, 70, 229], [16, 185, 129], [245, 158, 11], [239, 68, 68], [139, 92, 246], [107, 114, 128]];
    
    // --- Mini Camembert Canal (gauche) ---
    pdf.setFontSize(8);
    pdf.setFont('helvetica', 'bold');
    pdf.setTextColor(60, 60, 60);
    pdf.text('Canaux d\'arrivee', 35, y);
    
    const pieX = 35, pieY = y + 18, pieR = 12;
    let angle = 0;
    channels.forEach((ch, i) => {
      const pct = ch[1] / visitors.length;
      const endAngle = angle + pct * 2 * Math.PI;
      pdf.setFillColor(colors[i][0], colors[i][1], colors[i][2]);
      
      // Arc simple
      for (let a = angle; a <= endAngle; a += 0.1) {
        pdf.lineTo(pieX + pieR * Math.cos(a), pieY + pieR * Math.sin(a));
      }
      pdf.lineTo(pieX, pieY);
      pdf.fill();
      angle = endAngle;
    });
    
    // Légende mini
    let ly = y + 3;
    channels.forEach((ch, i) => {
      pdf.setFillColor(colors[i][0], colors[i][1], colors[i][2]);
      pdf.rect(55, ly - 2, 4, 3, 'F');
      pdf.setFontSize(6);
      pdf.setFont('helvetica', 'normal');
      pdf.setTextColor(80, 80, 80);
      const label = ch[0].length > 15 ? ch[0].substring(0, 15) + '...' : ch[0];
      pdf.text(`${label}: ${ch[1]}`, 61, ly);
      ly += 5;
    });
    
    // --- Mini Histogramme Age (centre) ---
    pdf.setFontSize(8);
    pdf.setFont('helvetica', 'bold');
    pdf.setTextColor(60, 60, 60);
    pdf.text('Tranches d\'age', 130, y);
    
    const barX = 115, barW = 8, barH = 20, maxAge = Math.max(...Object.values(ageRanges), 1);
    Object.entries(ageRanges).forEach(([range, count], i) => {
      const h = (count / maxAge) * barH;
      const x = barX + i * (barW + 2);
      
      pdf.setFillColor(79, 70, 229);
      pdf.rect(x, y + 28 - h, barW, h, 'F');
      
      pdf.setFontSize(5);
      pdf.setTextColor(79, 70, 229);
      if (count > 0) pdf.text(String(count), x + barW/2, y + 25 - h, { align: 'center' });
      
      pdf.setTextColor(100, 100, 100);
      pdf.text(range, x + barW/2, y + 32, { align: 'center' });
    });
    
    // --- Stats EJP (droite) ---
    pdf.setFontSize(8);
    pdf.setFont('helvetica', 'bold');
    pdf.setTextColor(60, 60, 60);
    pdf.text('Membres EJP', 200, y);
    
    pdf.setFillColor(147, 51, 234);
    pdf.roundedRect(195, y + 5, 30, 18, 3, 3, 'F');
    pdf.setTextColor(255, 255, 255);
    pdf.setFontSize(14);
    pdf.setFont('helvetica', 'bold');
    pdf.text(String(ejpCount), 210, y + 16, { align: 'center' });
    pdf.setFontSize(7);
    pdf.text(`sur ${visitors.length}`, 210, y + 21, { align: 'center' });
    
    // --- Total (extrême droite) ---
    pdf.setFontSize(8);
    pdf.setFont('helvetica', 'bold');
    pdf.setTextColor(60, 60, 60);
    pdf.text('Total', 260, y);
    
    pdf.setFillColor(79, 70, 229);
    pdf.roundedRect(250, y + 5, 30, 18, 3, 3, 'F');
    pdf.setTextColor(255, 255, 255);
    pdf.setFontSize(16);
    pdf.text(String(visitors.length), 265, y + 17, { align: 'center' });
    
    // ===== LIGNE SEPARATION =====
    y = 72;
    pdf.setDrawColor(200, 200, 200);
    pdf.setLineWidth(0.3);
    pdf.line(10, y, pageWidth - 10, y);
    y += 5;
    
    // ===== GROUPER PAR MOIS =====
    // FIX: Toujours utiliser visit_date pour déterminer le mois (pas assigned_month qui peut être incorrect)
    const getMonthKey = (v) => {
      if (v.visit_date) {
        const d = new Date(v.visit_date);
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      }
      // Fallback vers assigned_month seulement si visit_date n'existe pas
      if (v.assigned_month) return v.assigned_month;
      return 'Non assigné';
    };
    
    const monthNames = {
      '01': 'Janvier', '02': 'Février', '03': 'Mars', '04': 'Avril',
      '05': 'Mai', '06': 'Juin', '07': 'Juillet', '08': 'Août',
      '09': 'Septembre', '10': 'Octobre', '11': 'Novembre', '12': 'Décembre'
    };
    
    const formatMonthLabel = (monthKey) => {
      if (monthKey === 'Non assigné') return monthKey;
      const parts = monthKey.split('-');
      if (parts.length === 2) {
        return `${monthNames[parts[1]] || parts[1]} ${parts[0]}`;
      }
      return monthKey;
    };
    
    // Grouper les visiteurs par mois
    const visitorsByMonth = {};
    visitors.forEach(v => {
      const key = getMonthKey(v);
      if (!visitorsByMonth[key]) visitorsByMonth[key] = [];
      visitorsByMonth[key].push(v);
    });
    
    // Trier les mois (plus récent en premier)
    const sortedMonths = Object.keys(visitorsByMonth).sort((a, b) => b.localeCompare(a));
    
    // ===== TABLEAU AVEC COLONNES =====
    const cols = [12, 42, 72, 100, 145, 178, 218, 255, 272];
    const colHeaders = ['NOM', 'PRENOM', 'TELEPHONE', 'EMAIL', 'DATE', 'HEURE', 'CANAL', 'EJP'];
    
    const drawTableHeader = (yPos) => {
      pdf.setFillColor(240, 240, 240);
      pdf.rect(10, yPos - 3, pageWidth - 20, 8, 'F');
      pdf.setTextColor(60, 60, 60);
      pdf.setFontSize(6);
      pdf.setFont('helvetica', 'bold');
      colHeaders.forEach((h, i) => pdf.text(h, cols[i], yPos + 2));
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7);
      return yPos + 10;
    };
    
    // Parcourir chaque mois
    sortedMonths.forEach((monthKey, monthIdx) => {
      const monthVisitors = visitorsByMonth[monthKey];
      
      // En-tête du mois (sauf si un seul mois)
      if (sortedMonths.length > 1) {
        // Nouvelle page si pas assez de place
        if (y > pageHeight - 35) {
          pdf.addPage('landscape');
          y = 15;
        }
        
        // Bandeau du mois
        pdf.setFillColor(79, 70, 229);
        pdf.rect(10, y - 2, pageWidth - 20, 10, 'F');
        pdf.setTextColor(255, 255, 255);
        pdf.setFontSize(9);
        pdf.setFont('helvetica', 'bold');
        pdf.text(`${formatMonthLabel(monthKey)} - ${monthVisitors.length} personne(s)`, 15, y + 5);
        y += 14;
      }
      
      // En-tête du tableau
      y = drawTableHeader(y);
      
      // Lignes du tableau pour ce mois
      monthVisitors.forEach((v, idx) => {
        if (idx % 2 === 0) {
          pdf.setFillColor(252, 252, 252);
          pdf.rect(10, y - 3, pageWidth - 20, 8, 'F');
        }
        
        pdf.setTextColor(30, 30, 30);
        pdf.setFontSize(7);
        pdf.text((v.lastname || '-').substring(0, 14), cols[0], y + 2);
        pdf.text((v.firstname || '-').substring(0, 14), cols[1], y + 2);
        pdf.text((v.phone || '-').substring(0, 12), cols[2], y + 2);
        pdf.text((v.email || '-').substring(0, 20), cols[3], y + 2);
        pdf.text(v.visit_date ? new Date(v.visit_date).toLocaleDateString('fr-FR') : '-', cols[4], y + 2);
        
        // Colonne HEURE
        const heureStr = v.created_at 
          ? new Date(v.created_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
          : '-';
        pdf.text(heureStr, cols[5], y + 2);
        
        pdf.text((v.arrival_channel || '-').substring(0, 16), cols[6], y + 2);
        
        // Badge EJP
        if (v.ejp) {
          pdf.setFillColor(147, 51, 234);
          pdf.roundedRect(cols[7], y - 2, 14, 6, 2, 2, 'F');
          pdf.setTextColor(255, 255, 255);
          pdf.setFontSize(5);
          pdf.setFont('helvetica', 'bold');
          pdf.text('EJP', cols[7] + 3, y + 2);
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(7);
        }
        
        y += 8;
        
        // Nouvelle page si nécessaire
        if (y > pageHeight - 15) {
          pdf.addPage('landscape');
          y = 15;
          
          // Ré-afficher l'en-tête du mois si plusieurs mois
          if (sortedMonths.length > 1) {
            pdf.setFillColor(79, 70, 229);
            pdf.rect(10, y - 2, pageWidth - 20, 8, 'F');
            pdf.setTextColor(255, 255, 255);
            pdf.setFontSize(8);
            pdf.setFont('helvetica', 'bold');
            pdf.text(`${formatMonthLabel(monthKey)} (suite)`, 15, y + 4);
            y += 12;
          }
          
          y = drawTableHeader(y);
        }
      });
      
      // Espace entre les mois
      if (monthIdx < sortedMonths.length - 1) {
        y += 5;
      }
    });
    
    // Footer
    pdf.setFontSize(7);
    pdf.setTextColor(150, 150, 150);
    pdf.text(`ICC Campus de ${userCity} - ${visitors.length} contact(s)`, pageWidth / 2, pageHeight - 5, { align: 'center' });
    
    return pdf;
  };

  // Partager la fiche contact en PDF
  const shareContact = async (visitor) => {
    try {
      const pdf = generateSingleContactPDF(visitor);
      const pdfBlob = pdf.output('blob');
      const fileName = `Fiche_${visitor.firstname}_${visitor.lastname}.pdf`;
      const file = new File([pdfBlob], fileName, { type: 'application/pdf' });
      
      // Essayer le partage natif avec le fichier PDF
      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `Fiche Contact - ${visitor.firstname} ${visitor.lastname}`,
          files: [file]
        });
        toast.success('Partage réussi !');
      } else {
        // Fallback: télécharger le PDF
        pdf.save(fileName);
        toast.success('PDF téléchargé !');
      }
    } catch (error) {
      if (error.name !== 'AbortError') {
        // Fallback: télécharger le PDF
        try {
          const pdf = generateSingleContactPDF(visitor);
          pdf.save(`Fiche_${visitor.firstname}_${visitor.lastname}.pdf`);
          toast.success('PDF téléchargé !');
        } catch (pdfError) {
          toast.error('Erreur lors de la génération du PDF');
        }
      }
    }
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

  // Partager plusieurs fiches en PDF (format tableau)
  const shareSelectedContacts = async () => {
    if (selectedVisitorIds.length === 0) {
      toast.error('Sélectionnez au moins un contact');
      return;
    }

    const selectedVisitors = filteredVisitors.filter(v => selectedVisitorIds.includes(v.id));
    
    try {
      const pdf = generateMultiContactPDF(selectedVisitors);
      const pdfBlob = pdf.output('blob');
      const fileName = `Liste_Contacts_${selectedVisitors.length}_personnes.pdf`;
      const file = new File([pdfBlob], fileName, { type: 'application/pdf' });
      
      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `Liste Contacts - ${selectedVisitors.length} personnes`,
          files: [file]
        });
        toast.success('Partage réussi !');
        setSelectedVisitorIds([]);
        setSelectMode(false);
      } else {
        pdf.save(fileName);
        toast.success('PDF téléchargé !');
        setSelectedVisitorIds([]);
        setSelectMode(false);
      }
    } catch (error) {
      if (error.name !== 'AbortError') {
        try {
          const pdf = generateMultiContactPDF(selectedVisitors);
          pdf.save(`Liste_Contacts_${selectedVisitors.length}_personnes.pdf`);
          toast.success('PDF téléchargé !');
          setSelectedVisitorIds([]);
          setSelectMode(false);
        } catch (pdfError) {
          toast.error('Erreur lors de la génération du PDF');
        }
      }
    }
  };

  const shareSelectedAsText = async () => {
    if (selectedVisitorIds.length === 0) {
      toast.error('Sélectionnez au moins un contact');
      return;
    }
    const selectedVisitors = filteredVisitors.filter(v => selectedVisitorIds.includes(v.id));
    const dateRange = (filterDateFrom && filterDateTo) 
      ? `du ${new Date(filterDateFrom).toLocaleDateString('fr-FR')} au ${new Date(filterDateTo).toLocaleDateString('fr-FR')}`
      : filterDate 
        ? `le ${new Date(filterDate).toLocaleDateString('fr-FR')}`
        : '';
    
    let message = `Personnes reçues ${dateRange} (${selectedVisitors.length})\n\n`;
    selectedVisitors.forEach((v, i) => {
      const name = `${v.firstname || ''} ${v.lastname || ''}`.trim();
      const phone = v.phone || '-';
      const canal = v.arrival_channel || '-';
      const dt = v.visit_date ? new Date(v.visit_date).toLocaleDateString('fr-FR') : '-';
      message += `${i+1}. ${name} | Tel: ${phone} | Canal: ${canal} | Date: ${dt}\n`;
    });

    if (navigator.share) {
      try {
        await navigator.share({ title: 'Liste des personnes reçues', text: message });
        toast.success('Partagé !');
      } catch (e) {
        if (e.name !== 'AbortError') {
          navigator.clipboard.writeText(message);
          toast.success('Texte copié !');
        }
      }
    } else {
      navigator.clipboard.writeText(message);
      toast.success('Texte copié dans le presse-papier !');
    }
  };

  const addBulkRow = () => {
    if (bulkVisitors.length < 40) {
      setBulkVisitors([...bulkVisitors, { 
        firstname: '', 
        lastname: '', 
        phone: '', 
        visit_date: new Date().toISOString().split('T')[0], 
        types: ['Nouveau Arrivant'] 
      }]);
    } else {
      toast.error('Maximum 40 visiteurs à la fois');
    }
  };

  const removeBulkRow = (index) => {
    setBulkVisitors(bulkVisitors.filter((_, i) => i !== index));
  };

  const updateBulkRow = (index, field, value) => {
    const updated = [...bulkVisitors];
    updated[index][field] = value;
    setBulkVisitors(updated);
  };

  const handleBulkCreate = async (e) => {
    e.preventDefault();
    
    // Validation
    const invalidRows = bulkVisitors.filter(v => !v.firstname || !v.lastname || !v.phone);
    if (invalidRows.length > 0) {
      toast.error('Tous les champs (Prénom, Nom, Téléphone) sont obligatoires');
      return;
    }

    try {
      const visitorsToCreate = bulkVisitors.map(v => ({
        firstname: v.firstname,
        lastname: v.lastname,
        city: user?.city || '',
        types: v.types,
        phone: v.phone,
        email: 'ancien@egliseconnect.com',
        address: '',
        arrival_channel: 'Ancien Visiteur',
        visit_date: v.visit_date,
        is_ancien: true
      }));

      const response = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/visitors/bulk-ancien`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify(visitorsToCreate)
      });

      if (!response.ok) {
        throw new Error('Erreur lors de la création en masse');
      }

      const data = await response.json();
      
      // Close dialog and reset form first
      setIsBulkDialogOpen(false);
      setBulkVisitors([{ firstname: '', lastname: '', phone: '', visit_date: new Date().toISOString().split('T')[0], types: ['Nouveau Arrivant'] }]);
      
      // Show success message
      toast.success(data.message || 'Visiteurs créés avec succès!');
      
      // Reload visitors immediately
      await loadVisitors();
    } catch (error) {
      toast.error(error.message || 'Erreur lors de la création en masse');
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

  // For "accueil" role, show simplified list
  if (user?.role === 'accueil') {
    return (
      <Layout>
        <div className="space-y-6">
          <div>
            <h2 className="text-3xl font-bold text-gray-900" data-testid="visitors-title">Liste des nouveaux arrivants et nouveaux convertis</h2>
            <p className="text-gray-500 mt-1">Accueil et Intégration - Consultation uniquement</p>
          </div>

          {/* Filters */}
          <Card>
            <CardContent className="pt-6">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                {/* City Filter - Only for super_admin and pasteur */}
                {['super_admin', 'pasteur'].includes(user?.role) && (
                  <div className="space-y-2">
                    <Label>Ville</Label>
                    <Select value={filterCity} onValueChange={setFilterCity}>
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
                  <div className="relative">
                    <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                    <Input
                      placeholder="Nom ou prénom..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pl-10"
                      data-testid="search-input"
                    />
                  </div>
                </div>

                {/* Promo Filter - Show for roles that can see multiple promos */}
                {['super_admin', 'pasteur', 'superviseur_promos', 'responsable_eglise'].includes(user?.role) && (
                  <div className="space-y-2">
                    <Label>Promo</Label>
                    <Select value={filterPromo} onValueChange={setFilterPromo}>
                      <SelectTrigger>
                        <SelectValue placeholder="Toutes les promos" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Toutes les promos</SelectItem>
                        {Array.from(new Set(visitors.map(v => v.assigned_month).filter(Boolean)))
                          .sort((a, b) => b.localeCompare(a))
                          .map(month => {
                            const [year, monthNum] = month.split('-');
                            const monthNames = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc'];
                            const monthName = monthNames[parseInt(monthNum) - 1];
                            return (
                              <SelectItem key={month} value={month}>
                                {monthName} {year}
                              </SelectItem>
                            );
                          })}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {/* Date Filter */}
                <div className="space-y-2">
                  <Label>Date exacte</Label>
                  <Input
                    type="date"
                    value={filterDate}
                    onChange={(e) => { setFilterDate(e.target.value); setFilterDateFrom(''); setFilterDateTo(''); }}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Du (période)</Label>
                  <Input
                    type="date"
                    value={filterDateFrom}
                    onChange={(e) => { setFilterDateFrom(e.target.value); setFilterDate(''); }}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Au</Label>
                  <Input
                    type="date"
                    value={filterDateTo}
                    onChange={(e) => { setFilterDateTo(e.target.value); setFilterDate(''); }}
                  />
                </div>

                {/* Status Filter */}
                <div className="space-y-2">
                  <Label>Statut</Label>
                  <Select value={filterStatus} onValueChange={setFilterStatus}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="actif">Actifs</SelectItem>
                      <SelectItem value="arrete">Arrêtés</SelectItem>
                      <SelectItem value="tous">Tous</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Sort Order Filter */}
                <div className="space-y-2">
                  <Label>Tri</Label>
                  <Select value={sortOrder} onValueChange={setSortOrder}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="date_arrivee">Date d'arrivée (récent)</SelectItem>
                      <SelectItem value="date_creation">Ordre d'enregistrement (récent)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Bouton Ajouter un nouveau arrivant */}
          <Button 
            onClick={() => setShowAddVisitorModal(true)}
            className="w-full sm:w-auto bg-indigo-600 hover:bg-indigo-700"
            data-testid="add-visitor-btn"
          >
            <Plus className="h-4 w-4 mr-2" />
            Ajouter un nouveau arrivant
          </Button>

          <Card>
            <CardHeader>
              <div className="flex justify-between items-center flex-wrap gap-3">
                <CardTitle>Nouveaux Arrivants ({filteredVisitors.length})</CardTitle>
                <div className="flex flex-wrap gap-2">
                  {!selectMode ? (
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => setSelectMode(true)}
                      className="flex items-center gap-2"
                    >
                      <CheckSquare className="h-4 w-4" />
                      Sélectionner
                    </Button>
                  ) : (
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => { setSelectMode(false); setSelectedVisitorIds([]); }}
                    >
                      Annuler
                    </Button>
                  )}
                </div>
              </div>
            </CardHeader>
            
            {/* Toolbar de sélection */}
            {selectMode && (
              <div className="mx-6 mb-4 p-3 bg-indigo-50 border border-indigo-200 rounded-lg flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <span className="text-sm font-medium text-indigo-700">
                    {selectedVisitorIds.length} sélectionné(s)
                  </span>
                  <Button variant="ghost" size="sm" onClick={toggleSelectAll} className="text-indigo-600">
                    {selectedVisitorIds.length === filteredVisitors.length ? 'Tout désélectionner' : 'Tout sélectionner'}
                  </Button>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button 
                    onClick={shareSelectedContacts} 
                    disabled={selectedVisitorIds.length === 0}
                    className="bg-indigo-600 hover:bg-indigo-700"
                    size="sm"
                  >
                    <Share2 className="h-4 w-4 mr-1" />
                    PDF ({selectedVisitorIds.length})
                  </Button>
                  <Button 
                    onClick={shareSelectedAsText} 
                    disabled={selectedVisitorIds.length === 0}
                    variant="outline"
                    size="sm"
                  >
                    <Share2 className="h-4 w-4 mr-1" />
                    Texte ({selectedVisitorIds.length})
                  </Button>
                </div>
              </div>
            )}
            
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b">
                      {selectMode && (
                        <th className="py-3 px-2 w-10">
                          <Checkbox 
                            checked={selectedVisitorIds.length === filteredVisitors.length && filteredVisitors.length > 0}
                            onCheckedChange={toggleSelectAll}
                          />
                        </th>
                      )}
                      <th className="text-left py-3 px-4">Nom</th>
                      <th className="text-left py-3 px-4">Prénom</th>
                      <th className="text-left py-3 px-4">Canal d'arrivée</th>
                      <th className="text-left py-3 px-4">Date d'arrivée</th>
                      <th className="text-center py-3 px-4">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredVisitors.length === 0 ? (
                      <tr>
                        <td colSpan={selectMode ? 6 : 5} className="text-center text-gray-500 py-8">Aucun nouveaux arrivants et nouveaux convertis trouvé</td>
                      </tr>
                    ) : (
                      filteredVisitors.map((visitor) => {
                        const isSelected = selectedVisitorIds.includes(visitor.id);
                        return (
                          <tr
                            key={visitor.id}
                            className={`border-b hover:bg-gray-50 ${isSelected ? 'bg-indigo-50' : ''}`}
                            data-testid={`visitor-item-${visitor.id}`}
                          >
                            {selectMode && (
                              <td className="py-3 px-2">
                                <Checkbox 
                                  checked={isSelected}
                                  onCheckedChange={() => toggleSelectVisitor(visitor.id)}
                                />
                              </td>
                            )}
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-2">
                                {visitor.ejp && (
                                  <span className="inline-flex items-center justify-center w-10 h-10 rounded-full text-sm font-bold bg-purple-600 text-white shadow-lg flex-shrink-0" title="EJP - Église des Jeunes Prodiges">
                                    EJP
                                  </span>
                                )}
                                <span className="font-medium">{visitor.lastname}</span>
                              </div>
                            </td>
                            <td className="py-3 px-4">{visitor.firstname}</td>
                            <td className="py-3 px-4">{visitor.arrival_channel}</td>
                            <td className="py-3 px-4">
                              {visitor.visit_date ? new Date(visitor.visit_date).toLocaleDateString('fr-FR') : '-'}
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex justify-center space-x-2">
                                <Button 
                                  variant="outline" 
                                  size="sm"
                                  onClick={() => openDetailDialog(visitor)}
                                  className="text-indigo-600 hover:text-indigo-700"
                                  title="Voir la fiche"
                                  data-testid={`voir-btn-${visitor.id}`}
                                >
                                  <Eye className="h-4 w-4" />
                                </Button>
                                <Button 
                                  variant="outline" 
                                  size="sm"
                                  onClick={() => shareContact(visitor)}
                                  className="text-green-600 hover:text-green-700"
                                  title="Partager en PDF"
                                  data-testid={`share-btn-${visitor.id}`}
                                >
                                  <Share2 className="h-4 w-4" />
                                </Button>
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

          {/* Dialog Fiche Contact */}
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
                  {/* Nom */}
                  <div className="text-center border-b pb-4">
                    <h3 className="text-2xl font-bold text-gray-900">
                      {selectedVisitorDetail.firstname} {selectedVisitorDetail.lastname}
                    </h3>
                    {selectedVisitorDetail.ejp && (
                      <span className="inline-block mt-2 px-3 py-1 bg-purple-600 text-white rounded-full text-sm font-bold">
                        EJP
                      </span>
                    )}
                  </div>

                  {/* Infos - Toujours afficher toutes les infos */}
                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      <span className="text-lg">📱</span>
                      <div>
                        <p className="text-xs text-gray-500">Téléphone</p>
                        <p className="font-medium">{selectedVisitorDetail.phone || '-'}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-lg">📧</span>
                      <div>
                        <p className="text-xs text-gray-500">Email</p>
                        <p className="font-medium">{selectedVisitorDetail.email || '-'}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-lg">🎂</span>
                      <div>
                        <p className="text-xs text-gray-500">Âge</p>
                        <p className="font-medium">{selectedVisitorDetail.age ? `${selectedVisitorDetail.age} ans` : '-'}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-lg">📅</span>
                      <div>
                        <p className="text-xs text-gray-500">Date d'arrivée</p>
                        <p className="font-medium">
                          {selectedVisitorDetail.visit_date ? new Date(selectedVisitorDetail.visit_date).toLocaleDateString('fr-FR') : '-'}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-lg">📣</span>
                      <div>
                        <p className="text-xs text-gray-500">Canal d'arrivée</p>
                        <p className="font-medium">{selectedVisitorDetail.arrival_channel || '-'}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-lg">📌</span>
                      <div>
                        <p className="text-xs text-gray-500">Catégories</p>
                        <p className="font-medium">{selectedVisitorDetail.types?.length > 0 ? selectedVisitorDetail.types.join(', ') : '-'}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-lg">📍</span>
                      <div>
                        <p className="text-xs text-gray-500">Ville</p>
                        <p className="font-medium">{selectedVisitorDetail.city || '-'}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-lg">🕐</span>
                      <div>
                        <p className="text-xs text-gray-500">Date/heure d'enregistrement</p>
                        <p className="font-medium">
                          {selectedVisitorDetail.created_at 
                            ? new Date(selectedVisitorDetail.created_at).toLocaleString('fr-FR', {
                                day: '2-digit',
                                month: '2-digit',
                                year: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit'
                              })
                            : '-'}
                        </p>
                      </div>
                    </div>
                    {selectedVisitorDetail.comment && (
                      <div className="flex items-start gap-3 pt-2 border-t">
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
              <div className="flex justify-end gap-2 mt-4">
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
              </div>
            </DialogContent>
          </Dialog>

          {/* Modal Ajouter un nouveau arrivant */}
          <Dialog open={showAddVisitorModal} onOpenChange={setShowAddVisitorModal}>
            <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Ajouter un nouveau arrivant</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Prénom *</Label>
                  <Input
                    value={addVisitorForm.firstname}
                    onChange={(e) => setAddVisitorForm({...addVisitorForm, firstname: e.target.value})}
                    placeholder="Prénom"
                    data-testid="modal-firstname-input"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Nom</Label>
                  <Input
                    value={addVisitorForm.lastname}
                    onChange={(e) => setAddVisitorForm({...addVisitorForm, lastname: e.target.value})}
                    placeholder="Nom"
                    data-testid="modal-lastname-input"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Ville ICC</Label>
                  <Select value={addVisitorForm.city} onValueChange={(value) => setAddVisitorForm({...addVisitorForm, city: value})}>
                    <SelectTrigger data-testid="modal-city-select">
                      <SelectValue placeholder="Sélectionnez une ville" />
                    </SelectTrigger>
                    <SelectContent>
                      {citiesForModal.filter(c => c.name && c.name.trim() !== '').map((c) => (
                        <SelectItem key={c.id || c.name} value={c.name}>
                          {c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Type</Label>
                  <div className="space-y-2">
                    {['Nouveau Arrivant', 'Nouveau Converti', 'De Passage'].map((type) => (
                      <div key={type} className="flex items-center space-x-2">
                        <Checkbox
                          id={`modal-type-${type}`}
                          checked={addVisitorForm.types.includes(type)}
                          onCheckedChange={() => handleAddVisitorTypeToggle(type)}
                        />
                        <Label htmlFor={`modal-type-${type}`} className="font-normal cursor-pointer">{type}</Label>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Téléphone</Label>
                  <Input
                    type="tel"
                    value={addVisitorForm.phone}
                    onChange={(e) => setAddVisitorForm({...addVisitorForm, phone: e.target.value})}
                    placeholder="Téléphone"
                    data-testid="modal-phone-input"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Email (optionnel)</Label>
                  <Input
                    type="email"
                    value={addVisitorForm.email}
                    onChange={(e) => setAddVisitorForm({...addVisitorForm, email: e.target.value})}
                    placeholder="Email"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Adresse (optionnel)</Label>
                  <Input
                    value={addVisitorForm.address}
                    onChange={(e) => setAddVisitorForm({...addVisitorForm, address: e.target.value})}
                    placeholder="Adresse"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Comment avez-vous connu ICC?</Label>
                  <Select value={addVisitorForm.arrival_channel} onValueChange={(value) => setAddVisitorForm({...addVisitorForm, arrival_channel: value})}>
                    <SelectTrigger>
                      <SelectValue placeholder="Sélectionnez" />
                    </SelectTrigger>
                    <SelectContent>
                      {['Evangelisation', 'Réseaux sociaux', 'Invitation par un membre (hors evangelisation)', 'Par soi même'].map((ch) => (
                        <SelectItem key={ch} value={ch}>{ch}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Tranche d'âge (optionnel)</Label>
                  <Select value={addVisitorForm.age_range} onValueChange={(value) => setAddVisitorForm({...addVisitorForm, age_range: value})}>
                    <SelectTrigger>
                      <SelectValue placeholder="Sélectionnez" />
                    </SelectTrigger>
                    <SelectContent>
                      {['13-18 ans', '18-25 ans', '25-35 ans', '35-50 ans', '+50 ans'].map((r) => (
                        <SelectItem key={r} value={r}>{r}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Date de visite</Label>
                  <Input
                    type="date"
                    value={addVisitorForm.visit_date}
                    onChange={(e) => setAddVisitorForm({...addVisitorForm, visit_date: e.target.value})}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Service</Label>
                  <div className="space-y-2">
                    {['Culte 1', 'Culte 2', 'EJP existe déjà'].map((option) => (
                      <div key={option} className="flex items-center space-x-2">
                        <Checkbox
                          id={`modal-culte-${option}`}
                          checked={addVisitorForm.culte_type === option}
                          onCheckedChange={(checked) => setAddVisitorForm({...addVisitorForm, culte_type: checked ? option : ''})}
                        />
                        <Label htmlFor={`modal-culte-${option}`} className="font-normal cursor-pointer">{option}</Label>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="flex items-center space-x-2 p-3 border rounded-lg bg-purple-50 border-purple-200">
                  <Checkbox
                    id="modal-ejp"
                    checked={addVisitorForm.ejp}
                    onCheckedChange={(checked) => setAddVisitorForm({...addVisitorForm, ejp: checked})}
                  />
                  <Label htmlFor="modal-ejp" className="font-medium cursor-pointer text-purple-900">
                    Église des Jeunes Prodiges (EJP)
                  </Label>
                </div>
                <div className="flex gap-2 pt-2">
                  <Button 
                    onClick={handleAddVisitorSubmit} 
                    className="flex-1 bg-indigo-600 hover:bg-indigo-700"
                    disabled={addVisitorLoading}
                    data-testid="modal-submit-btn"
                  >
                    {addVisitorLoading ? 'Ajout en cours...' : 'Ajouter'}
                  </Button>
                  <Button variant="outline" onClick={() => setShowAddVisitorModal(false)}>
                    Annuler
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </Layout>
    );
  }

  // Full view for other roles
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
            variant="default" 
            size="sm"
            className="flex-shrink-0 bg-indigo-600"
            onClick={() => navigate('/visitors')}
          >
            Nouveaux
          </Button>
          <Button 
            variant="outline" 
            size="sm"
            className="flex-shrink-0"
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

        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
          <div>
            <h2 className="text-3xl font-bold text-gray-900" data-testid="visitors-title">Nouveaux Arrivants</h2>
            <p className="text-gray-500 mt-1">Gérez vos nouveaux arrivants et nouveaux convertis</p>
          </div>
          {(user?.role !== 'accueil') && (
            <div className="flex flex-wrap gap-2">
            
            {/* Bouton Corriger Tout - uniquement pour Bergers Septembre */}
            {isBergerSeptembre && (
              <Button 
                onClick={handleFixAllVisitors}
                disabled={fixingAll}
                className="bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white"
              >
                {fixingAll ? (
                  <>
                    <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                    Correction...
                  </>
                ) : (
                  <>
                    <Zap className="h-4 w-4 mr-2" />
                    🔧 Corriger Tout
                  </>
                )}
              </Button>
            )}
            
            {/* Ajouter une personne Dialog */}
            <Dialog open={isBulkDialogOpen} onOpenChange={setIsBulkDialogOpen}>
              <DialogTrigger asChild>
                <Button variant="outline">
                  <Plus className="h-4 w-4 mr-2" />
                  Ajouter une personne
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Ajouter des personnes (jusqu'à 40)</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleBulkCreate} className="space-y-4">
                  <div className="max-h-96 overflow-y-auto border rounded p-2">
                    {bulkVisitors.map((visitor, index) => (
                      <div key={index} className="grid grid-cols-6 gap-2 mb-2 items-center border-b pb-2">
                        <Input
                          placeholder="Prénom *"
                          value={visitor.firstname}
                          onChange={(e) => updateBulkRow(index, 'firstname', e.target.value)}
                          required
                        />
                        <Input
                          placeholder="Nom *"
                          value={visitor.lastname}
                          onChange={(e) => updateBulkRow(index, 'lastname', e.target.value)}
                          required
                        />
                        <Input
                          placeholder="Téléphone *"
                          value={visitor.phone}
                          onChange={(e) => updateBulkRow(index, 'phone', e.target.value)}
                          required
                        />
                        <Input
                          type="date"
                          value={visitor.visit_date}
                          onChange={(e) => updateBulkRow(index, 'visit_date', e.target.value)}
                        />
                        <Select 
                          value={visitor.types?.[0] || 'Nouveau Arrivant'} 
                          onValueChange={(value) => updateBulkRow(index, 'types', [value])}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Type" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Nouveau Arrivant">NA</SelectItem>
                            <SelectItem value="Nouveau Converti">NC</SelectItem>
                            <SelectItem value="De Passage">DP</SelectItem>
                          </SelectContent>
                        </Select>
                        <Button 
                          type="button"
                          variant="ghost" 
                          size="sm"
                          onClick={() => removeBulkRow(index)}
                          disabled={bulkVisitors.length === 1}
                        >
                          <Trash2 className="h-4 w-4 text-red-500" />
                        </Button>
                      </div>
                    ))}
                  </div>
                  
                  <div className="flex justify-between items-center flex-wrap gap-3">
                    <Button 
                      type="button"
                      variant="outline" 
                      onClick={addBulkRow}
                      disabled={bulkVisitors.length >= 40}
                    >
                      <Plus className="h-4 w-4 mr-2" />
                      Ajouter une ligne ({bulkVisitors.length}/40)
                    </Button>
                    <Button type="submit">
                      Enregistrer tous ({bulkVisitors.length})
                    </Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
            <Button variant="outline" onClick={exportBergerieVisitorsPDF} data-testid="export-visitors-pdf-btn">
              <FileDown className="h-4 w-4 mr-2" />
              Exporter PDF
            </Button>
            </div>
          )}
        </div>

        {/* Filters */}
        <Card>
          <CardContent className="pt-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Search */}
              <div className="space-y-2">
                <Label>Recherche</Label>
                <div className="relative">
                  <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                  <Input
                    placeholder="Nom ou prénom..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10"
                    data-testid="search-input"
                  />
                </div>
              </div>

              {/* Promo Filter - Show for roles that can see multiple promos */}
              {['super_admin', 'pasteur', 'superviseur_promos', 'responsable_eglise'].includes(user?.role) && (
                <div className="space-y-2">
                  <Label>Promo</Label>
                  <Select value={filterPromo} onValueChange={setFilterPromo}>
                    <SelectTrigger>
                      <SelectValue placeholder="Toutes les promos" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Toutes les promos</SelectItem>
                      {Array.from(new Set(visitors.map(v => v.assigned_month).filter(Boolean)))
                        .sort((a, b) => b.localeCompare(a))
                        .map(month => {
                          const [year, monthNum] = month.split('-');
                          const monthNames = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc'];
                          const monthName = monthNames[parseInt(monthNum) - 1];
                          return (
                            <SelectItem key={month} value={month}>
                              {monthName} {year}
                            </SelectItem>
                          );
                        })}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {/* City Filter - Only for super_admin and pasteur */}
              {['super_admin', 'pasteur'].includes(user?.role) && (
                <div className="space-y-2">
                  <Label>Ville</Label>
                  <Select value={filterCity} onValueChange={setFilterCity}>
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
            </div>
          </CardContent>
        </Card>

        {/* Visitors List */}
        <Card>
          <CardHeader>
            <CardTitle>Liste des nouveaux arrivants et nouveaux convertis ({filteredVisitors.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {filteredVisitors.length === 0 ? (
                <p className="text-center text-gray-500 py-8" data-testid="no-visitors">Aucun nouveaux arrivants et nouveaux convertis trouvé</p>
              ) : (
                filteredVisitors.map((visitor) => (
                  <div
                    key={visitor.id}
                    className="flex justify-between items-center p-4 border rounded-lg hover:bg-gray-50 transition"
                    data-testid={`visitor-item-${visitor.id}`}
                  >
                    <div className="flex-1 cursor-pointer" onClick={() => navigate(`/visitor/${visitor.id}`)}>
                      <div className="flex items-center gap-2">
                        {visitor.ejp && (
                          <span className="inline-flex items-center justify-center w-10 h-10 rounded-full text-sm font-bold bg-purple-600 text-white shadow-lg flex-shrink-0" title="EJP - Église des Jeunes Prodiges">
                            EJP
                          </span>
                        )}
                        <p className="font-medium text-lg">{visitor.firstname} {visitor.lastname}</p>
                      </div>
                      <div className="flex flex-wrap gap-2 mt-2">
                        {visitor.types.map((type, idx) => (
                          <span key={idx} className="px-2 py-1 bg-blue-100 text-blue-700 text-xs rounded">
                            {type}
                          </span>
                        ))}
                      </div>
                      <p className="text-sm text-gray-500 mt-1">
                        {visitor.arrival_channel} • {visitor.visit_date}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {['super_admin', 'responsable_eglise', 'admin', 'promotions', 'referent'].includes(user.role) && (
                        <Button 
                          variant="ghost" 
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedVisitor(visitor);
                            setDeleteDialogOpen(true);
                          }}
                        >
                          <Trash2 className="h-4 w-4 text-red-500" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        {/* Delete Confirmation Dialog */}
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
      </div>
    </Layout>
  );
};

export default VisitorsPage;
