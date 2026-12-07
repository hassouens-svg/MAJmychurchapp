import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { getStats, getUser, exportExcel, updateUser } from '../utils/api';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '../components/ui/dialog';
import { Users, UserPlus, TrendingUp, Download, BarChart3, Calendar, Edit } from 'lucide-react';
import { toast } from 'sonner';
import { Checkbox } from '../components/ui/checkbox';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

// Fonction pour obtenir le nom de la bergerie avec le mois
const getBergerieName = (assignedMonth) => {
  if (!assignedMonth) return 'Ma Bergerie';
  
  // Convertir en string si ce n'est pas une string
  const monthStr = String(assignedMonth);
  
  const monthNames = {
    '01': 'Janvier', '02': 'Février', '03': 'Mars', '04': 'Avril',
    '05': 'Mai', '06': 'Juin', '07': 'Juillet', '08': 'Août',
    '09': 'Septembre', '10': 'Octobre', '11': 'Novembre', '12': 'Décembre'
  };
  
  // assignedMonth est au format "2024-01" ou juste "01"
  const parts = monthStr.split('-');
  const monthNum = parts.length > 1 ? parts[1] : parts[0];
  const monthName = monthNames[monthNum] || monthStr;
  
  return `Bergerie ${monthName}`;
};

const DashboardPage = () => {
  const navigate = useNavigate();
  const user = getUser();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isRenameDialogOpen, setIsRenameDialogOpen] = useState(false);
  const [newPromoName, setNewPromoName] = useState('');
  const [selectedMonths, setSelectedMonths] = useState([]);
  
  // Rapport État des lieux
  const [showRapportDialog, setShowRapportDialog] = useState(false);
  const [rapportDateFrom, setRapportDateFrom] = useState('');
  const [rapportDateTo, setRapportDateTo] = useState('');
  const [generatingRapport, setGeneratingRapport] = useState(false);
  const [rapportVille, setRapportVille] = useState('');
  const [rapportCities, setRapportCities] = useState([]);

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }

    loadStats();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]); // Ne pas inclure navigate pour éviter la boucle infinie

  const loadStats = async () => {
    try {
      const data = await getStats();
      setStats(data);
    } catch (error) {
      // Pas de message d'erreur affiché
      console.error('Erreur lors du chargement des statistiques:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleExport = async () => {
    try {
      await exportExcel();
      toast.success('Export Excel réussi!');
    } catch (error) {
      toast.error('Erreur lors de l\'export');
    }
  };

  const handleRenamePromo = async () => {
    if (!newPromoName.trim() && selectedMonths.length === 0) {
      toast.error('Veuillez entrer un nom ou sélectionner au moins un mois');
      return;
    }

    try {
      const updateData = {};
      if (newPromoName.trim()) {
        updateData.promo_name = newPromoName;
      }
      if (selectedMonths.length > 0) {
        updateData.assigned_month = selectedMonths.length > 1 ? selectedMonths : selectedMonths[0];
      }
      
      await updateUser(user.id, updateData);
      toast.success('Modifications enregistrées avec succès!');
      setIsRenameDialogOpen(false);
      // Update local user data
      const updatedUser = { ...user, ...updateData };
      localStorage.setItem('user', JSON.stringify(updatedUser));
      window.location.reload(); // Reload to update all displays
    } catch (error) {
      console.error('Erreur modification:', error);
      let errorMsg = 'Erreur lors de la modification';
      
      if (error?.response?.data?.detail) {
        const detail = error.response.data.detail;
        if (typeof detail === 'string') {
          errorMsg = detail;
        } else if (Array.isArray(detail)) {
          errorMsg = detail.map(e => e.msg || JSON.stringify(e)).join(', ');
        } else if (typeof detail === 'object') {
          errorMsg = JSON.stringify(detail);
        }
      } else if (error?.message) {
        errorMsg = error.message;
      }
      
      toast.error(errorMsg);
    }
  };

  const openRenameDialog = () => {
    setNewPromoName(user?.promo_name || '');
    // Initialize selected months from user's assigned_month
    if (user?.assigned_month) {
      const months = Array.isArray(user.assigned_month) 
        ? user.assigned_month 
        : [user.assigned_month];
      console.log('Initializing months:', months, 'from user:', user.assigned_month);
      setSelectedMonths(months);
    } else {
      console.log('No assigned_month found for user');
      setSelectedMonths([]);
    }
    setIsRenameDialogOpen(true);
  };

  const generateMonths = () => {
    const months = [];
    const currentYear = new Date().getFullYear();
    const monthNames = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 
                       'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
    
    // Generate months for previous year, current year, next year, and year after
    for (let year = currentYear - 1; year <= currentYear + 2; year++) {
      for (let month = 1; month <= 12; month++) {
        const monthStr = month < 10 ? `0${month}` : `${month}`;
        months.push({
          value: `${year}-${monthStr}`,
          label: `${monthNames[month - 1]} ${year}`
        });
      }
    }
    return months;
  };

  const toggleMonth = (monthValue) => {
    setSelectedMonths(prev => {
      if (prev.includes(monthValue)) {
        return prev.filter(m => m !== monthValue);
      } else {
        return [...prev, monthValue];
      }
    });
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


  const generateRapportPDF = async () => {
    const ville = rapportVille || localStorage.getItem('selected_city_view') || user?.city || '';
    if (!ville) { toast.error('Sélectionnez une ville'); return; }
    setGeneratingRapport(true);
    try {
      const token = localStorage.getItem('token');
      let url = `${import.meta.env.VITE_BACKEND_URL}/api/rapport/etat-lieux?ville=${encodeURIComponent(ville)}`;
      if (rapportDateFrom) url += `&date_from=${rapportDateFrom}`;
      if (rapportDateTo) url += `&date_to=${rapportDateTo}`;
      
      const res = await fetch(url, { headers: { 'Authorization': `Bearer ${token}` } });
      if (!res.ok) { toast.error('Erreur récupération données'); return; }
      const data = await res.json();
      
      const doc = new jsPDF('p', 'mm', 'a4');
      const W = 210;
      const M = 16; // margin
      let y = 0;
      
      const purple = [88, 28, 135];
      const violet = [139, 92, 246];
      const green = [34, 197, 94];
      const blue = [59, 130, 246];
      const orange = [249, 115, 22];
      const red = [239, 68, 68];
      const gray = [156, 163, 175];
      
      const checkPage = (needed) => { if (y + needed > 280) { doc.addPage(); y = 15; } };
      
      const addHeader = () => {
        doc.setFillColor(...purple);
        doc.rect(0, 0, W, 32, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(22);
        doc.setFont('helvetica', 'bold');
        doc.text('Etat des Lieux de l\'Eglise', M, 15);
        doc.setFontSize(11);
        doc.setFont('helvetica', 'normal');
        doc.text(`${data.ville}`, M, 24);
        doc.setFontSize(9);
        const period = `${rapportDateFrom ? new Date(rapportDateFrom).toLocaleDateString('fr-FR') : 'Debut'} - ${rapportDateTo ? new Date(rapportDateTo).toLocaleDateString('fr-FR') : 'Aujourd\'hui'}`;
        doc.text(`Periode: ${period} | Genere le ${new Date().toLocaleDateString('fr-FR')}`, M, 29);
        return 40;
      };
      
      const addSection = (title) => {
        checkPage(15);
        doc.setFillColor(...violet);
        doc.rect(M, y, W - M * 2, 9, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(13);
        doc.setFont('helvetica', 'bold');
        doc.text(title, M + 3, y + 6.5);
        doc.setTextColor(0, 0, 0);
        doc.setFont('helvetica', 'normal');
        y += 14;
      };
      
      const addKPI = (label, value, color, x, w) => {
        doc.setFillColor(...color);
        doc.roundedRect(x, y, w, 18, 2, 2, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(16);
        doc.setFont('helvetica', 'bold');
        doc.text(String(value), x + w / 2, y + 8, { align: 'center' });
        doc.setFontSize(7);
        doc.setFont('helvetica', 'normal');
        doc.text(label, x + w / 2, y + 14, { align: 'center' });
      };
      
      const drawBar = (x, barY, w, maxW, color, label, value) => {
        doc.setFillColor(230, 230, 230);
        doc.roundedRect(x, barY, maxW, 6, 1, 1, 'F');
        if (w > 0) {
          doc.setFillColor(...color);
          doc.roundedRect(x, barY, Math.max(w, 2), 6, 1, 1, 'F');
        }
        doc.setTextColor(60, 60, 60);
        doc.setFontSize(7);
        doc.text(label, x - 2, barY + 4.5, { align: 'right' });
        doc.text(String(value), x + maxW + 3, barY + 4.5);
      };
      
      // ===== PAGE 1: PERSONNES RECUES =====
      y = addHeader();
      addSection('1. Personnes Recues');
      
      // KPI cards
      const total = data.personnes_recues.total;
      const canalEntries = Object.entries(data.personnes_recues.par_canal || {}).sort((a, b) => b[1] - a[1]);
      const typeEntries = Object.entries(data.personnes_recues.par_type || {}).sort((a, b) => b[1] - a[1]);
      
      addKPI('Total Personnes', total, violet, M, 40);
      addKPI('Canaux', canalEntries.length, blue, M + 44, 40);
      addKPI('Types', typeEntries.length, orange, M + 88, 40);
      y += 24;
      
      // Bar chart canaux d'arrivée
      if (canalEntries.length > 0) {
        checkPage(10 + canalEntries.length * 10);
        doc.setFontSize(10);
        doc.setFont('helvetica', 'bold');
        doc.text('Canaux d\'arrivee', M, y);
        y += 6;
        const maxVal = Math.max(...canalEntries.map(e => e[1]));
        const barMax = 90;
        canalEntries.forEach(([canal, count]) => {
          const barW = maxVal > 0 ? (count / maxVal) * barMax : 0;
          const pct = Math.round(count / Math.max(total, 1) * 100);
          drawBar(M + 58, y, barW, barMax, violet, canal.substring(0, 25), `${count} (${pct}%)`);
          y += 9;
        });
        y += 5;
      }
      
      // Evolution mensuelle bar chart
      const moisEntries = Object.entries(data.personnes_recues.par_mois || {}).sort();
      if (moisEntries.length > 0) {
        checkPage(10 + moisEntries.length * 9);
        doc.setFontSize(10);
        doc.setFont('helvetica', 'bold');
        doc.text('Evolution mensuelle', M, y);
        y += 6;
        const maxM = Math.max(...moisEntries.map(e => e[1]));
        moisEntries.forEach(([mois, count]) => {
          const barW = maxM > 0 ? (count / maxM) * 90 : 0;
          drawBar(M + 58, y, barW, 90, blue, mois, count);
          y += 9;
        });
        y += 5;
      }
      
      // ===== PAGE 2: DISCIPOLAT =====
      doc.addPage();
      y = 15;
      addSection('2. Discipolat');
      
      const ds = data.discipolat.stats;
      const totalDisc = ds.confirme + ds.intermediaire + ds.debutant + ds.non_classe;
      
      addKPI('Familles', data.discipolat.familles, purple, M, 35);
      addKPI('Membres', data.discipolat.total_membres, blue, M + 39, 35);
      addKPI('Confirmes', ds.confirme, green, M + 78, 30);
      addKPI('Intermediaires', ds.intermediaire, orange, M + 112, 30);
      addKPI('Debutants', ds.debutant, blue, M + 146, 30);
      y += 24;
      
      // Discipolat status bars
      if (totalDisc > 0) {
        checkPage(30);
        doc.setFontSize(10);
        doc.setFont('helvetica', 'bold');
        doc.text('Repartition des statuts', M, y);
        y += 6;
        const barMax = 100;
        [['Confirmes', ds.confirme, green], ['Intermediaires', ds.intermediaire, orange], ['Debutants', ds.debutant, blue], ['Non classes', ds.non_classe, gray]].forEach(([label, val, color]) => {
          drawBar(M + 58, y, totalDisc > 0 ? (val / totalDisc) * barMax : 0, barMax, color, label, `${val} (${Math.round(val / totalDisc * 100)}%)`);
          y += 9;
        });
        y += 8;
      }
      
      // Familles detail table
      const famData = (data.discipolat.familles_detail || []).map(f => [f.nom, f.responsable || '-', f.groupes, f.membres]);
      if (famData.length > 0) {
        checkPage(20 + famData.length * 8);
        autoTable(doc, { startY: y, head: [['Famille', 'Responsable', 'Groupes', 'Membres']], body: famData, margin: { left: M, right: M }, styles: { fontSize: 8 }, headStyles: { fillColor: violet } });
        y = doc.lastAutoTable.finalY + 10;
      }
      
      // ===== PAGE 3: PRIERES =====
      checkPage(80);
      addSection('3. Ministere de la Priere');
      
      const pr = data.prieres;
      addKPI('Tour (h)', pr.total_tour_heures.toFixed(1), purple, M, 40);
      addKPI('Chaine (h)', pr.total_chaine_heures.toFixed(1), blue, M + 44, 40);
      addKPI('Total (h)', pr.total_heures.toFixed(1), green, M + 88, 40);
      y += 24;
      
      // Monthly prayer bars
      const prDetails = pr.details_mensuels || [];
      if (prDetails.length > 0) {
        const moisN = ['', 'Jan', 'Fev', 'Mar', 'Avr', 'Mai', 'Jun', 'Jul', 'Aou', 'Sep', 'Oct', 'Nov', 'Dec'];
        checkPage(10 + prDetails.length * 9);
        doc.setFontSize(10);
        doc.setFont('helvetica', 'bold');
        doc.text('Heures de priere par mois', M, y);
        y += 6;
        const maxPr = Math.max(...prDetails.map(s => s.total_heures || 0), 1);
        prDetails.forEach(s => {
          const barW = (s.total_heures || 0) / maxPr * 90;
          const label = moisN[s.mois] || String(s.mois);
          drawBar(M + 58, y, barW, 90, violet, label, `${(s.total_heures || 0).toFixed(1)}h`);
          y += 9;
        });
        y += 8;
        
        // Prayer table
        checkPage(20 + prDetails.length * 8);
        const prData = prDetails.map(s => [moisN[s.mois], s.tour_heures || 0, s.chaine_heures || 0, (s.total_heures || 0).toFixed(1), s.creneaux_tour_ok ? 'Oui' : 'Non', s.creneaux_chaine_ok ? 'Oui' : 'Non']);
        autoTable(doc, { startY: y, head: [['Mois', 'Tour', 'Chaine', 'Total', 'Tour OK', 'Chaine OK']], body: prData, margin: { left: M, right: M }, styles: { fontSize: 8 }, headStyles: { fillColor: violet } });
        y = doc.lastAutoTable.finalY + 10;
      }
      
      // ===== SECTIONS 4-6 =====
      checkPage(60);
      addSection('4. Familles d\'Impact');
      addKPI('Total FI', data.familles_impact.total, green, M, 50);
      y += 24;
      
      addSection('5. Evangelisation');
      addKPI('Sorties', data.evangelisation.total_sorties, orange, M, 50);
      y += 24;
      
      addSection('6. Ministere des Stars');
      addKPI('Stars Actifs', data.stars.total_actifs, purple, M, 50);
      y += 30;
      
      // Footer
      checkPage(20);
      doc.setDrawColor(200, 200, 200);
      doc.line(M, y, W - M, y);
      y += 6;
      doc.setFontSize(8);
      doc.setTextColor(150, 150, 150);
      doc.text('Impact Centre Chretien - Rapport genere automatiquement par MyChurchApp', W / 2, y, { align: 'center' });
      
      doc.save(`Etat_Lieux_${data.ville}_${new Date().toISOString().split('T')[0]}.pdf`);
      toast.success('Rapport PDF généré !');
      setShowRapportDialog(false);
    } catch (e) {
      console.error(e);
      toast.error('Erreur lors de la génération');
    } finally {
      setGeneratingRapport(false);
    }
  };


  return (
    <Layout>
      <div className="space-y-6">
        {/* Navigation rapide pour mobile - TOUJOURS visible sur mobile */}
        <div className="flex overflow-x-auto gap-2 pb-2 -mx-4 px-4 md:hidden bg-white sticky top-0 z-50 pt-2 border-b">
          <Button 
            variant="default" 
            size="sm"
            className="flex-shrink-0 bg-indigo-600"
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

        {/* Verset biblique pour les Bergers */}
        {(user?.role === 'berger' || user?.role === 'referent') && (
          <Card className="bg-gradient-to-r from-purple-50 to-indigo-50 border-purple-200">
            <CardContent className="pt-6">
              <div className="flex items-start gap-4">
                <div className="text-4xl">📖</div>
                <div>
                  <p className="text-sm font-semibold text-purple-800 mb-2">Jérémie 3:15</p>
                  <p className="text-base italic text-gray-700 leading-relaxed">
                    "Je vous donnerai des bergers selon mon cœur, qui vous paîtront avec intelligence et avec sagesse."
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Header */}
        <div className="flex justify-between items-center flex-wrap gap-3">
          <div>
            <div className="flex items-center space-x-3">
              <h2 className="text-3xl font-bold text-gray-900" data-testid="dashboard-title">
                Dashboard {getBergerieName(user?.assigned_month)}
              </h2>
              {(['promotions', 'responsable_promos', 'referent', 'berger'].includes(user?.role)) && (
                <Button 
                  onClick={openRenameDialog} 
                  variant="outline" 
                  size="sm"
                  title="Modifier les informations"
                >
                  <Edit className="h-4 w-4" />
                </Button>
              )}
            </div>
            <p className="text-gray-500 mt-1">
              {['super_admin', 'pasteur'].includes(user?.role) && localStorage.getItem('selected_city_view') 
                ? localStorage.getItem('selected_city_view') 
                : 'Vue d\'ensemble de votre activité'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {(user?.role === 'admin' || user?.role === 'promotions') && (
              <Button onClick={handleExport} data-testid="export-excel-button">
                <Download className="h-4 w-4 mr-2" />
                Exporter Excel
              </Button>
            )}
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Nouveaux Arrivants</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold" data-testid="total-visitors">
                {stats?.total_visitors || 0}
              </div>
              <p className="text-xs text-muted-foreground">Nouveaux Arrivants actifs</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Bergers</CardTitle>
              <UserPlus className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              {user?.role === 'berger' || user?.role === 'referent' ? (
                <div className="space-y-2">
                  <div className="flex justify-between items-center mb-3">
                    <p className="text-sm font-medium text-gray-700">Saisir les responsables (max 5)</p>
                    <button
                      onClick={() => {
                        const modal = document.getElementById('team-members-modal');
                        if (modal) modal.showModal();
                      }}
                      className="text-xs bg-blue-500 text-white px-2 py-1 rounded hover:bg-blue-600"
                    >
                      Gérer
                    </button>
                  </div>
                  <div className="text-sm space-y-1">
                    {user?.team_members && user.team_members.length > 0 ? (
                      user.team_members.map((member, idx) => (
                        <div key={idx} className="text-gray-700">
                          {idx + 1}. {member.firstname} {member.lastname}
                        </div>
                      ))
                    ) : (
                      <p className="text-xs text-gray-500 italic">Aucun responsable ajouté</p>
                    )}
                  </div>
                </div>
              ) : (
                <>
                  <div className="text-2xl font-bold" data-testid="total-referents">
                    {stats?.total_referents || 0}
                  </div>
                  <p className="text-xs text-muted-foreground">Membres de l'équipe</p>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Canaux</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold" data-testid="total-channels">
                {stats?.by_channel?.length || 0}
              </div>
              <p className="text-xs text-muted-foreground">Sources d'arrivée</p>
            </CardContent>
          </Card>
        </div>

        {/* KPIs Formations */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <BarChart3 className="h-5 w-5 mr-2" />
              KPIs Formations
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 border rounded-lg bg-blue-50">
                <p className="text-sm text-gray-600">Formation PCNC</p>
                <p className="text-3xl font-bold text-blue-600">{stats?.formation_pcnc || 0}</p>
                <p className="text-xs text-gray-500 mt-1">personnes formées</p>
              </div>
              <div className="p-4 border rounded-lg bg-green-50">
                <p className="text-sm text-gray-600">Au Cœur de la Bible</p>
                <p className="text-3xl font-bold text-green-600">{stats?.formation_au_coeur_bible || 0}</p>
                <p className="text-xs text-gray-500 mt-1">personnes formées</p>
              </div>
              <div className="p-4 border rounded-lg bg-purple-50">
                <p className="text-sm text-gray-600">Formation STAR</p>
                <p className="text-3xl font-bold text-purple-600">{stats?.formation_star || 0}</p>
                <p className="text-xs text-gray-500 mt-1">personnes devenues stars</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Quick Actions */}
        <Card>
          <CardHeader>
            <CardTitle>Actions rapides</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <Button 
                variant="outline" 
                className="h-20"
                onClick={() => navigate('/visitors')}
                data-testid="quick-action-visitors"
              >
                <Users className="h-6 w-6 mr-2" />
                Voir les nouveaux arrivants et nouveaux convertis
              </Button>
              {(user?.role === 'admin' || user?.role === 'promotions') && (
                <>
                  <Button 
                    variant="outline" 
                    className="h-20"
                    onClick={() => navigate('/referents')}
                    data-testid="quick-action-referents"
                  >
                    <UserPlus className="h-6 w-6 mr-2" />
                    Gérer les bergers
                  </Button>
                  <Button 
                    variant="outline" 
                    className="h-20"
                    onClick={() => navigate('/analytics')}
                    data-testid="quick-action-analytics"
                  >
                    <BarChart3 className="h-6 w-6 mr-2" />
                    Voir les analytics
                  </Button>
                </>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Recent Activity by Month */}
        {stats?.by_month && stats.by_month.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Nouveaux Arrivants par mois</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {stats.by_month.slice(-6).reverse().map((item) => (
                  <div key={item._id} className="flex justify-between items-center p-2 hover:bg-gray-50 rounded">
                    <span className="font-medium">{item._id}</span>
                    <span className="text-gray-600">{item.count} nouveaux arrivants et nouveaux convertis</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* By Type */}
        {stats?.by_type && stats.by_type.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Par type de nouveaux arrivants et nouveaux convertis</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {stats.by_type.map((item) => (
                  <div key={item._id} className="flex justify-between items-center p-2 hover:bg-gray-50 rounded">
                    <span className="font-medium">{item._id}</span>
                    <span className="text-gray-600">{item.count} nouveaux arrivants et nouveaux convertis</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Rename Bergerie Dialog */}
        <Dialog open={isRenameDialogOpen} onOpenChange={setIsRenameDialogOpen}>
          <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Modifier les informations de la Bergerie</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Nom de la Bergerie (optionnel)</Label>
                <Input
                  value={newPromoName}
                  onChange={(e) => setNewPromoName(e.target.value)}
                  placeholder="Ex: Bergerie Excellence, Bergerie de Novembre..."
                />
                <p className="text-xs text-gray-500">
                  Ce nom remplacera l'affichage du mois dans l'application
                </p>
              </div>

              <div className="space-y-2">
                <Label>Mois assignés (sélection multiple)</Label>
                <div className="border rounded-md p-3 max-h-64 overflow-y-auto">
                  <div className="grid grid-cols-2 gap-2">
                    {generateMonths().map((month) => (
                      <label key={month.value} className="flex items-center space-x-2 cursor-pointer hover:bg-gray-50 p-2 rounded">
                        <Checkbox
                          checked={selectedMonths.includes(month.value)}
                          onCheckedChange={() => toggleMonth(month.value)}
                        />
                        <span className="text-sm">{month.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
                <p className="text-xs text-gray-500">
                  {selectedMonths.length > 0
                    ? `${selectedMonths.length} mois sélectionné(s)`
                    : 'Aucun mois sélectionné'}
                </p>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsRenameDialogOpen(false)}>
                Annuler
              </Button>
              <Button onClick={handleRenamePromo}>
                Enregistrer
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Team Members Modal */}
        <dialog id="team-members-modal" className="modal bg-black bg-opacity-50 fixed inset-0 z-50">
          <div className="modal-box bg-white p-6 rounded-lg shadow-lg max-w-md mx-auto mt-20">
            <h3 className="font-bold text-lg mb-4">Gérer les Bergers</h3>
            <p className="text-sm text-gray-500 mb-4">Maximum 5 personnes</p>
            
            <div className="space-y-3">
              {[0, 1, 2, 3, 4].map((idx) => (
                <div key={idx} className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    placeholder={`Prénom ${idx + 1}`}
                    className="input input-bordered w-full text-sm border rounded px-3 py-2"
                    id={`firstname-${idx}`}
                    defaultValue={user?.team_members?.[idx]?.firstname || ''}
                  />
                  <input
                    type="text"
                    placeholder={`Nom ${idx + 1}`}
                    className="input input-bordered w-full text-sm border rounded px-3 py-2"
                    id={`lastname-${idx}`}
                    defaultValue={user?.team_members?.[idx]?.lastname || ''}
                  />
                </div>
              ))}
            </div>

            <div className="modal-action mt-6 flex gap-2">
              <button
                className="btn btn-outline px-4 py-2 border rounded"
                onClick={() => document.getElementById('team-members-modal').close()}
              >
                Annuler
              </button>
              <button
                className="btn btn-primary px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
                onClick={async () => {
                  const teamMembers = [];
                  for (let i = 0; i < 5; i++) {
                    const firstname = document.getElementById(`firstname-${i}`).value.trim();
                    const lastname = document.getElementById(`lastname-${i}`).value.trim();
                    if (firstname && lastname) {
                      teamMembers.push({ firstname, lastname });
                    }
                  }

                  try {
                    // Update user with team_members
                    console.log('Updating user:', user.id, 'with team_members:', teamMembers);
                    await updateUser(user.id, { team_members: teamMembers });
                    
                    // Mettre à jour le localStorage avec les nouvelles données
                    const updatedUser = { ...user, team_members: teamMembers };
                    localStorage.setItem('user', JSON.stringify(updatedUser));
                    
                    toast.success('Équipe mise à jour avec succès');
                    document.getElementById('team-members-modal').close();
                    
                    // Reload to refresh user data
                    setTimeout(() => window.location.reload(), 500);
                  } catch (error) {
                    console.error('Error updating team members:', error);
                    toast.error(`Erreur: ${error.response?.data?.detail || error.message || 'Mise à jour échouée'}`);
                  }
                }}
              >
                Enregistrer
              </button>
            </div>
          </div>
        </dialog>

        {/* Dialog Rapport État des lieux */}
        <Dialog open={showRapportDialog} onOpenChange={setShowRapportDialog}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-purple-600" />
                Rapport État des Lieux
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <p className="text-sm text-gray-600">Générer un PDF détaillé avec toutes les statistiques de l'église.</p>
              <div className="space-y-2">
                <Label>Ville</Label>
                <Select value={rapportVille} onValueChange={setRapportVille}>
                  <SelectTrigger><SelectValue placeholder="Choisir une ville..." /></SelectTrigger>
                  <SelectContent>
                    {rapportCities.filter(c => c.name).map(c => (
                      <SelectItem key={c.name} value={c.name}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Date début</Label>
                  <Input type="date" value={rapportDateFrom} onChange={e => setRapportDateFrom(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>Date fin</Label>
                  <Input type="date" value={rapportDateTo} onChange={e => setRapportDateTo(e.target.value)} />
                </div>
              </div>
              <p className="text-xs text-gray-400">Laissez vide pour inclure toutes les données</p>
              <Button onClick={generateRapportPDF} disabled={generatingRapport || !rapportVille} className="w-full bg-purple-600 hover:bg-purple-700">
                <Download className="h-4 w-4 mr-2" />
                {generatingRapport ? 'Génération en cours...' : 'Générer le PDF'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
};

export default DashboardPage;
