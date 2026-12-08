import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../components/ui/dialog';
import { Input } from '../components/ui/input';
import { 
  Home, Users, BarChart3, ArrowLeft, TrendingUp, Calendar, 
  MapPin, Percent, Search, LineChart, FileText, Download, UserPlus, UserMinus
} from 'lucide-react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
  LineChart as RechartsLineChart, Line, Legend
} from 'recharts';
import { toast } from 'sonner';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const FIDashboardPage = () => {
  const navigate = useNavigate();
  const { ville: villeParam } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedVille, setSelectedVille] = useState(villeParam || 'all');
  const [showPresencesModal, setShowPresencesModal] = useState(false);
  const [selectedDate, setSelectedDate] = useState('');
  const [presencesByDate, setPresencesByDate] = useState([]);
  const [presencesStats, setPresencesStats] = useState(null);
  const [searchDate, setSearchDate] = useState('');
  const [filteredData, setFilteredData] = useState(null);
  const [isFiltered, setIsFiltered] = useState(false);
  
  // Stats mensuelles
  const [statsMenuelles, setStatsMenuelles] = useState([]);
  const [listeFI, setListeFI] = useState([]);
  const [selectedFIFilter, setSelectedFIFilter] = useState('all');
  
  // Liste des villes dynamique
  const [cities, setCities] = useState([]);

  useEffect(() => {
    loadCities();
  }, []);

  useEffect(() => {
    if (villeParam) {
      setSelectedVille(villeParam);
    }
  }, [villeParam]);

  useEffect(() => {
    loadDashboard();
    loadStatsMensuelles();
  }, [selectedVille]);

  useEffect(() => {
    loadStatsMensuelles();
  }, [selectedFIFilter]);

  const loadCities = async () => {
    try {
      const response = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/cities/public`);
      if (response.ok) {
        const data = await response.json();
        setCities(data);
      }
    } catch (error) {
      console.error('Erreur chargement villes:', error);
    }
  };

  const formatCityWithCountry = (city) => {
    if (typeof city === 'string') return city;
    return `${city.name} (${city.country || 'France'})`;
  };

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const url = selectedVille && selectedVille !== 'all'
        ? `${import.meta.env.VITE_BACKEND_URL}/api/fi-module/dashboard?ville=${encodeURIComponent(selectedVille)}`
        : `${import.meta.env.VITE_BACKEND_URL}/api/fi-module/dashboard`;
      
      const response = await fetch(url);
      if (response.ok) {
        const result = await response.json();
        setData(result);
        setFilteredData(null);
        setIsFiltered(false);
      }
    } catch (error) {
      console.error('Erreur chargement dashboard:', error);
      toast.error('Erreur lors du chargement');
    } finally {
      setLoading(false);
    }
  };

  const loadStatsMensuelles = async () => {
    try {
      let url = `${import.meta.env.VITE_BACKEND_URL}/api/fi-module/stats-mensuelles`;
      const params = new URLSearchParams();
      
      if (selectedVille && selectedVille !== 'all') {
        params.append('ville', selectedVille);
      }
      if (selectedFIFilter && selectedFIFilter !== 'all') {
        params.append('fi_id', selectedFIFilter);
      }
      
      if (params.toString()) {
        url += `?${params.toString()}`;
      }
      
      const response = await fetch(url);
      if (response.ok) {
        const result = await response.json();
        setStatsMenuelles(result.stats_mensuelles || []);
        if (!listeFI.length || selectedFIFilter === 'all') {
          setListeFI(result.liste_fi || []);
        }
      }
    } catch (error) {
      console.error('Erreur stats mensuelles:', error);
    }
  };

  const loadPresencesByDate = async (date) => {
    try {
      let url = `${import.meta.env.VITE_BACKEND_URL}/api/fi-module/presences/date/${date}`;
      if (selectedVille && selectedVille !== 'all') {
        url += `?ville=${encodeURIComponent(selectedVille)}`;
      }
      
      const response = await fetch(url);
      if (response.ok) {
        const result = await response.json();
        setPresencesByDate(result.presences || []);
        setPresencesStats(result.stats || null);
        setSelectedDate(date);
        
        // Mettre à jour le tableau avec les données filtrées
        if (result.presences && result.presences.length > 0) {
          const filteredStats = result.presences.map(p => ({
            fi_id: p.fi_id,
            nom: p.fi_nom,
            ville: p.fi_ville,
            membres_count: p.membres_total,
            total_presents: p.nombre_presents,
            total_absents: p.nombre_absents,
            nouveaux: p.nouveaux || [],
            taux_presence_moyen: p.membres_total > 0 ? Math.round((p.nombre_presents / p.membres_total) * 100) : 0
          }));
          setFilteredData({
            stats_globales: result.stats,
            stats_par_fi: filteredStats
          });
          setIsFiltered(true);
        }
        
        setShowPresencesModal(true);
      }
    } catch (error) {
      console.error('Erreur:', error);
      toast.error('Erreur lors du chargement des présences');
    }
  };

  const handleSearchDate = () => {
    if (searchDate) {
      loadPresencesByDate(searchDate);
    }
  };

  const clearDateFilter = () => {
    setFilteredData(null);
    setIsFiltered(false);
    setSearchDate('');
    setSelectedDate('');
    setPresencesStats(null);
  };

  // Export PDF
  const exportPDF = async () => {
    if (!searchDate) {
      toast.error('Veuillez sélectionner une date pour exporter');
      return;
    }

    try {
      // Utiliser les données déjà chargées ou les recharger
      let stats = presencesStats;
      let presences = presencesByDate;
      
      // Si pas de données en mémoire, les charger
      if (!stats || !presences || presences.length === 0) {
        let url = `${import.meta.env.VITE_BACKEND_URL}/api/fi-module/presences/date/${searchDate}`;
        if (selectedVille && selectedVille !== 'all') {
          url += `?ville=${encodeURIComponent(selectedVille)}`;
        }
        
        const response = await fetch(url);
        if (!response.ok) {
          toast.error('Erreur lors du chargement des données');
          return;
        }
        
        const result = await response.json();
        stats = result.stats;
        presences = result.presences;
      }

      const pdf = new jsPDF('p', 'mm', 'a4');
      const pageWidth = pdf.internal.pageSize.width;
      const pageHeight = pdf.internal.pageSize.height;
      
      // === BANDE BLEUE EN HAUT ===
      pdf.setFillColor(75, 0, 130); // Violet
      pdf.rect(0, 0, pageWidth, 50, 'F');
      
      // Logo ICC (essayer de le charger)
      try {
        const logoResponse = await fetch('/icc-logo.png');
        if (logoResponse.ok) {
          const logoBlob = await logoResponse.blob();
          const logoBase64 = await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(reader.result);
            reader.readAsDataURL(logoBlob);
          });
          pdf.addImage(logoBase64, 'PNG', 10, 5, 35, 35);
        }
      } catch (e) {
        console.log('Logo non chargé:', e);
      }

      // Titre dans la bande
      pdf.setTextColor(255, 255, 255);
      pdf.setFontSize(22);
      pdf.setFont('helvetica', 'bold');
      pdf.text('Rapport Familles d\'Impact', pageWidth / 2 + 10, 22, { align: 'center' });
      
      pdf.setFontSize(12);
      pdf.setFont('helvetica', 'normal');
      const dateFormatted = new Date(searchDate).toLocaleDateString('fr-FR', { 
        weekday: 'long', 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric' 
      });
      pdf.text(dateFormatted, pageWidth / 2 + 10, 35, { align: 'center' });
      
      if (selectedVille && selectedVille !== 'all') {
        pdf.text(`Ville: ${selectedVille}`, pageWidth / 2 + 10, 45, { align: 'center' });
      }

      let yPos = 60;

      // === KPIs en ligne ===
      const cardWidth = 35;
      const cardHeight = 22;
      const cardSpacing = 3;
      const totalCardsWidth = 5 * cardWidth + 4 * cardSpacing;
      const startX = (pageWidth - totalCardsWidth) / 2;

      // Couleurs bleu/violet pour chaque KPI
      const kpiColors = [
        [75, 0, 130],    // Violet foncé
        [65, 105, 225],  // Bleu royal
        [138, 43, 226],  // Violet
        [100, 149, 237], // Bleu clair
        [106, 90, 205],  // Slate blue
      ];

      // Calculer le taux de présence
      const tauxPresence = stats?.total_membres > 0 
        ? Math.round((stats?.total_presents / stats?.total_membres) * 100) 
        : 0;

      const kpis = [
        { label: 'FI', value: stats?.nombre_fi || 0 },
        { label: 'Membres', value: stats?.total_membres || 0 },
        { label: 'Présents', value: stats?.total_presents || 0 },
        { label: 'Absents', value: stats?.total_absents || 0 },
        { label: '% Présence', value: `${tauxPresence}%` },
      ];

      kpis.forEach((kpi, index) => {
        const x = startX + index * (cardWidth + cardSpacing);
        
        // Fond de la carte avec coins arrondis
        pdf.setFillColor(...kpiColors[index]);
        pdf.roundedRect(x, yPos, cardWidth, cardHeight, 2, 2, 'F');
        
        // Valeur
        pdf.setTextColor(255, 255, 255);
        pdf.setFontSize(14);
        pdf.setFont('helvetica', 'bold');
        pdf.text(String(kpi.value), x + cardWidth / 2, yPos + 10, { align: 'center' });
        
        // Label
        pdf.setFontSize(7);
        pdf.setFont('helvetica', 'normal');
        pdf.text(kpi.label, x + cardWidth / 2, yPos + 17, { align: 'center' });
      });

      yPos += cardHeight + 15;

      // === SECTION NOUVEAUX (si présents) ===
      if (stats?.total_nouveaux > 0) {
        pdf.setFillColor(106, 90, 205); // Violet
        pdf.roundedRect(15, yPos, pageWidth - 30, 8 + (stats.fi_avec_nouveaux?.length || 0) * 5, 2, 2, 'F');
        
        pdf.setTextColor(255, 255, 255);
        pdf.setFontSize(10);
        pdf.setFont('helvetica', 'bold');
        pdf.text(`${stats.total_nouveaux} Nouveau(x)`, 20, yPos + 6);
        
        if (stats.fi_avec_nouveaux && stats.fi_avec_nouveaux.length > 0) {
          pdf.setFontSize(8);
          pdf.setFont('helvetica', 'normal');
          let newY = yPos + 6;
          stats.fi_avec_nouveaux.forEach(fi => {
            newY += 5;
            const nouveauxNoms = fi.nouveaux.map(n => `${n.prenom || ''} ${n.nom || ''}`).join(', ');
            pdf.text(`• ${fi.fi_nom}: ${nouveauxNoms}`, 25, newY);
          });
        }
        
        yPos += 15 + (stats.fi_avec_nouveaux?.length || 0) * 5;
      }

      // === TABLEAU DES FI ===
      if (presences && presences.length > 0) {
        // Préparer les données du tableau
        const tableData = presences.map(p => {
          const taux = p.membres_total > 0 
            ? Math.round((p.nombre_presents / p.membres_total) * 100) 
            : 0;
          return [
            p.fi_nom || 'N/A',
            p.fi_ville || '-',
            p.membres_total || 0,
            p.nombre_presents || 0,
            p.nombre_absents || 0,
            `${taux}%`
          ];
        });

        autoTable(pdf, {
          startY: yPos,
          head: [['Famille d\'Impact', 'Ville', 'Membres', 'Présents', 'Absents', '% Présence']],
          body: tableData,
          theme: 'grid',
          headStyles: { 
            fillColor: [75, 0, 130],
            textColor: [255, 255, 255],
            fontSize: 9,
            fontStyle: 'bold',
            halign: 'center'
          },
          bodyStyles: { 
            fontSize: 8,
            textColor: [50, 50, 50]
          },
          alternateRowStyles: {
            fillColor: [240, 240, 255]
          },
          columnStyles: {
            0: { cellWidth: 55 },
            1: { cellWidth: 30, halign: 'center' },
            2: { cellWidth: 20, halign: 'center' },
            3: { cellWidth: 20, halign: 'center' },
            4: { cellWidth: 20, halign: 'center' },
            5: { cellWidth: 25, halign: 'center' }
          },
          margin: { left: 15, right: 15 },
          styles: {
            lineColor: [200, 200, 200],
            lineWidth: 0.1
          }
        });
      } else {
        // Message si pas de données
        pdf.setTextColor(100, 100, 100);
        pdf.setFontSize(12);
        pdf.text('Aucune présence enregistrée pour cette date', pageWidth / 2, yPos + 20, { align: 'center' });
      }

      // === BANDE BLEUE EN BAS ===
      pdf.setFillColor(75, 0, 130);
      pdf.rect(0, pageHeight - 25, pageWidth, 25, 'F');
      
      pdf.setTextColor(255, 255, 255);
      pdf.setFontSize(11);
      pdf.setFont('helvetica', 'bold');
      pdf.text('Ministère des Familles d\'Impact', pageWidth / 2, pageHeight - 15, { align: 'center' });
      
      pdf.setFontSize(9);
      pdf.setFont('helvetica', 'normal');
      pdf.text('Impact Centre Chrétien BFC-ITALIE', pageWidth / 2, pageHeight - 8, { align: 'center' });

      // Sauvegarder
      const fileName = `Rapport_FI_${searchDate}.pdf`;
      pdf.save(fileName);
      toast.success('PDF exporté avec succès !');

    } catch (error) {
      console.error('Erreur export PDF:', error);
      toast.error(`Erreur: ${error.message || 'Export PDF échoué'}`);
    }
  };

  // Préparer les données pour le graphique membres par FI
  const displayData = isFiltered && filteredData ? filteredData : data;
  const chartData = displayData?.stats_par_fi?.map(fi => ({
    name: fi.nom?.length > 15 ? fi.nom.substring(0, 15) + '...' : fi.nom,
    membres: fi.membres_count,
    taux: fi.taux_presence_moyen
  })) || [];

  // Couleurs pour le graphique
  const COLORS = ['#6366f1', '#8b5cf6', '#3b82f6', '#14b8a6', '#22c55e', '#eab308', '#f97316', '#ef4444'];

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
            onClick={() => navigate(villeParam ? `/familles-impact/${villeParam}` : '/familles-impact')} 
            className="text-gray-600 hover:text-gray-900"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Retour
          </Button>
          <div className="flex items-center gap-2">
            <Button
              onClick={() => navigate(`/familles-impact/affectations${villeParam ? `?ville=${encodeURIComponent(villeParam)}` : ''}`)}
              className="bg-indigo-600 text-white hover:bg-indigo-700"
            >
              <MapPin className="h-4 w-4 mr-2" />
              Orienter les nouveaux
            </Button>
            <Button
              variant="ghost"
              onClick={() => navigate('/')}
              className="text-gray-600 hover:text-gray-900"
            >
              <Home className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* Title */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-indigo-100 rounded-full mb-4">
            <BarChart3 className="h-8 w-8 text-indigo-600" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            Dashboard FI {villeParam ? `- ${villeParam}` : ''}
          </h1>
          <p className="text-gray-600">Statistiques des Familles d'Impact</p>
          {isFiltered && (
            <div className="mt-2 inline-flex items-center gap-2 bg-amber-100 text-amber-800 px-3 py-1 rounded-full text-sm">
              <Calendar className="h-4 w-4" />
              Filtré par date: {new Date(selectedDate).toLocaleDateString('fr-FR')}
              <Button variant="ghost" size="sm" onClick={clearDateFilter} className="h-5 w-5 p-0 ml-2">
                ✕
              </Button>
            </div>
          )}
        </div>

        {/* Filtre ville (seulement si pas de ville dans l'URL) */}
        {!villeParam && (
          <div className="mb-6">
            <div className="flex items-center gap-4">
              <MapPin className="h-5 w-5 text-indigo-600" />
              <Select value={selectedVille} onValueChange={setSelectedVille}>
                <SelectTrigger className="w-64">
                  <SelectValue placeholder="Toutes les villes" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Toutes les villes</SelectItem>
                  {cities.map((city, idx) => (
                    <SelectItem key={idx} value={typeof city === 'string' ? city : city.name}>
                      {formatCityWithCountry(city)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        )}

        {/* KPIs globaux */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8">
          <Card className="bg-gradient-to-br from-indigo-500 to-purple-600 text-white">
            <CardContent className="p-4">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div>
                  <p className="text-indigo-100 text-sm">Familles d'Impact</p>
                  <h3 className="text-2xl font-bold mt-1">
                    {isFiltered ? presencesStats?.nombre_fi : displayData?.stats_globales?.nombre_fi || 0}
                  </h3>
                </div>
                <Home className="h-8 w-8 text-indigo-200 opacity-50" />
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-blue-500 to-blue-700 text-white">
            <CardContent className="p-4">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div>
                  <p className="text-blue-100 text-sm">Total Membres</p>
                  <h3 className="text-2xl font-bold mt-1">
                    {isFiltered ? presencesStats?.total_membres : displayData?.stats_globales?.total_membres || 0}
                  </h3>
                </div>
                <Users className="h-8 w-8 text-blue-200 opacity-50" />
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-violet-500 to-purple-700 text-white">
            <CardContent className="p-4">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div>
                  <p className="text-violet-100 text-sm">Présents</p>
                  <h3 className="text-2xl font-bold mt-1">
                    {isFiltered ? presencesStats?.total_presents : (displayData?.stats_par_fi?.reduce((sum, fi) => sum + (fi.total_presents || 0), 0) || 0)}
                  </h3>
                </div>
                <UserPlus className="h-8 w-8 text-violet-200 opacity-50" />
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-blue-600 to-indigo-700 text-white">
            <CardContent className="p-4">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div>
                  <p className="text-blue-100 text-sm">Absents</p>
                  <h3 className="text-2xl font-bold mt-1">
                    {isFiltered ? presencesStats?.total_absents : '-'}
                  </h3>
                </div>
                <UserMinus className="h-8 w-8 text-blue-200 opacity-50" />
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-purple-600 to-violet-800 text-white">
            <CardContent className="p-4">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div>
                  <p className="text-purple-100 text-sm">% Présence</p>
                  <h3 className="text-2xl font-bold mt-1">
                    {isFiltered 
                      ? (presencesStats?.total_membres > 0 
                          ? Math.round((presencesStats?.total_presents / presencesStats?.total_membres) * 100) 
                          : 0)
                      : displayData?.stats_globales?.taux_presence_moyen || 0}%
                  </h3>
                </div>
                <Percent className="h-8 w-8 text-purple-200 opacity-50" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Carte nouveaux si filtré */}
        {isFiltered && presencesStats?.total_nouveaux > 0 && (
          <Card className="mb-8 bg-gradient-to-r from-indigo-500 to-purple-600 text-white">
            <CardContent className="p-4">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div>
                  <p className="text-indigo-100 text-sm flex items-center gap-2">
                    <UserPlus className="h-4 w-4" />
                    Nouveaux membres
                  </p>
                  <h3 className="text-3xl font-bold mt-1">{presencesStats.total_nouveaux}</h3>
                </div>
                <div className="text-right text-sm">
                  {presencesStats.fi_avec_nouveaux?.map((fi, idx) => (
                    <div key={idx} className="text-amber-100">
                      {fi.fi_nom}: {fi.nouveaux.length} nouveau(x)
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Recherche par date + Export PDF */}
        <Card className="mb-8 border-indigo-100">
          <CardHeader className="bg-indigo-50 border-b border-indigo-100">
            <CardTitle className="text-indigo-900 flex items-center gap-2">
              <Calendar className="h-5 w-5 text-indigo-600" />
              Voir les présences par date
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            <div className="flex flex-wrap gap-4">
              <Input 
                type="date"
                className="flex-1 min-w-48"
                value={searchDate}
                onChange={(e) => setSearchDate(e.target.value)}
              />
              <Button 
                onClick={handleSearchDate}
                className="bg-indigo-600 hover:bg-indigo-700 text-white"
              >
                <Search className="h-4 w-4 mr-2" />
                Rechercher
              </Button>
              <Button 
                onClick={exportPDF}
                disabled={!searchDate}
                className="bg-purple-600 hover:bg-purple-700 text-white"
              >
                <Download className="h-4 w-4 mr-2" />
                Exporter PDF
              </Button>
              {isFiltered && (
                <Button 
                  onClick={clearDateFilter}
                  variant="outline"
                  className="border-gray-300"
                >
                  Réinitialiser
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Graphique */}
        {chartData.length > 0 && (
          <Card className="mb-8">
            <CardHeader className="bg-gray-50 border-b">
              <CardTitle className="text-gray-900 flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-indigo-600" />
                Membres par FI
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-6">
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis type="number" />
                    <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="membres" radius={[0, 4, 4, 0]}>
                      {chartData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Tableau des FI */}
        <Card>
          <CardHeader className="bg-gray-50 border-b">
            <CardTitle className="text-gray-900">
              {isFiltered ? `Présences du ${new Date(selectedDate).toLocaleDateString('fr-FR')}` : 'Détail par FI'}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b bg-gray-50">
                    <th className="text-left text-gray-600 py-3 px-4 font-medium">Nom</th>
                    <th className="text-center text-gray-600 py-3 px-4 font-medium">Ville</th>
                    <th className="text-center text-gray-600 py-3 px-4 font-medium">Membres</th>
                    <th className="text-center text-gray-600 py-3 px-4 font-medium">Présents</th>
                    {isFiltered && (
                      <th className="text-center text-gray-600 py-3 px-4 font-medium">Absents</th>
                    )}
                    <th className="text-center text-gray-600 py-3 px-4 font-medium">Taux</th>
                    {isFiltered && (
                      <th className="text-center text-gray-600 py-3 px-4 font-medium">Nouveaux</th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {displayData?.stats_par_fi?.map((fi, index) => (
                    <tr key={fi.fi_id} className="border-b hover:bg-gray-50">
                      <td className="text-gray-900 py-3 px-4">{fi.nom}</td>
                      <td className="text-gray-600 text-center py-3 px-4">{fi.ville}</td>
                      <td className="text-center py-3 px-4">
                        <span className="bg-blue-100 text-blue-700 px-2 py-1 rounded">
                          {fi.membres_count}
                        </span>
                      </td>
                      <td className="text-center py-3 px-4">
                        <span className="bg-emerald-100 text-emerald-700 px-2 py-1 rounded">
                          {fi.total_presents || 0}
                        </span>
                      </td>
                      {isFiltered && (
                        <td className="text-center py-3 px-4">
                          <span className="bg-red-100 text-red-700 px-2 py-1 rounded">
                            {fi.total_absents || 0}
                          </span>
                        </td>
                      )}
                      <td className="text-center py-3 px-4">
                        <span className={`px-2 py-1 rounded ${
                          fi.taux_presence_moyen >= 70 
                            ? 'bg-emerald-100 text-emerald-700' 
                            : fi.taux_presence_moyen >= 50 
                              ? 'bg-yellow-100 text-yellow-700'
                              : 'bg-red-100 text-red-700'
                        }`}>
                          {fi.taux_presence_moyen}%
                        </span>
                      </td>
                      {isFiltered && (
                        <td className="text-center py-3 px-4">
                          {fi.nouveaux && fi.nouveaux.length > 0 ? (
                            <span className="bg-amber-100 text-amber-700 px-2 py-1 rounded">
                              {fi.nouveaux.length}
                            </span>
                          ) : (
                            <span className="text-gray-400">-</span>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Modal présences par date */}
      <Dialog open={showPresencesModal} onOpenChange={setShowPresencesModal}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-indigo-600" />
              Présences du {selectedDate ? new Date(selectedDate).toLocaleDateString('fr-FR') : ''}
            </DialogTitle>
          </DialogHeader>
          
          {/* Stats résumées */}
          {presencesStats && (
            <div className="grid grid-cols-4 gap-2 mb-4">
              <div className="bg-indigo-100 p-2 rounded text-center">
                <div className="text-lg font-bold text-indigo-800">{presencesStats.nombre_fi}</div>
                <div className="text-xs text-indigo-600">FI</div>
              </div>
              <div className="bg-emerald-100 p-2 rounded text-center">
                <div className="text-lg font-bold text-emerald-800">{presencesStats.total_presents}</div>
                <div className="text-xs text-emerald-600">Présents</div>
              </div>
              <div className="bg-red-100 p-2 rounded text-center">
                <div className="text-lg font-bold text-red-800">{presencesStats.total_absents}</div>
                <div className="text-xs text-red-600">Absents</div>
              </div>
              <div className="bg-amber-100 p-2 rounded text-center">
                <div className="text-lg font-bold text-amber-800">{presencesStats.total_nouveaux}</div>
                <div className="text-xs text-amber-600">Nouveaux</div>
              </div>
            </div>
          )}
          
          <div className="space-y-4 max-h-96 overflow-y-auto">
            {presencesByDate.length === 0 ? (
              <p className="text-gray-500 text-center py-8">Aucune présence enregistrée pour cette date</p>
            ) : (
              presencesByDate.map((p, idx) => (
                <div key={idx} className="bg-gray-50 p-4 rounded-lg">
                  <div className="flex justify-between items-start flex-wrap gap-3">
                    <h4 className="font-semibold text-indigo-800">{p.fi_nom}</h4>
                    <div className="text-right text-sm">
                      <span className="bg-emerald-100 text-emerald-700 px-2 py-1 rounded mr-2">
                        {p.nombre_presents} présent(s)
                      </span>
                      <span className="bg-red-100 text-red-700 px-2 py-1 rounded">
                        {p.nombre_absents || 0} absent(s)
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {p.membres_presents?.map((nom, i) => (
                      <span key={i} className="bg-emerald-100 text-emerald-700 text-xs px-2 py-1 rounded">
                        {nom}
                      </span>
                    ))}
                  </div>
                  {p.nouveaux && p.nouveaux.length > 0 && (
                    <div className="mt-2 pt-2 border-t">
                      <span className="text-amber-600 text-sm font-medium">Nouveaux: </span>
                      {p.nouveaux.map((n, i) => (
                        <span key={i} className="bg-amber-100 text-amber-700 text-xs px-2 py-1 rounded ml-1">
                          {n.prenom} {n.nom}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default FIDashboardPage;
