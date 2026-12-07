import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table';
import { toast } from 'sonner';
import { 
  Church, Users, Home, BarChart3, ArrowLeft, Download, RefreshCw
} from 'lucide-react';
import * as XLSX from 'xlsx';

const VueEvangelisationDashboardPage = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [dashboardData, setDashboardData] = useState(null);
  const [cities, setCities] = useState([]);
  const [selectedVille, setSelectedVille] = useState('');
  
  // Filtres avancés
  const [selectedAnnee, setSelectedAnnee] = useState(new Date().getFullYear().toString());
  const [selectedMois, setSelectedMois] = useState('');
  const [selectedSemaine, setSelectedSemaine] = useState('');
  
  // Générer les options
  const annees = Array.from({ length: 5 }, (_, i) => (new Date().getFullYear() - i).toString());
  const mois = [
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
  const semaines = Array.from({ length: 52 }, (_, i) => ({
    value: (i + 1).toString(),
    label: `S${(i + 1).toString().padStart(2, '0')}`
  }));

  useEffect(() => {
    loadCities();
  }, []);

  useEffect(() => {
    if (selectedVille) {
      loadDashboard();
    }
  }, [selectedVille, selectedAnnee, selectedMois, selectedSemaine]);

  const loadCities = async () => {
    try {
      const response = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/evangelisation/public/cities`);
      if (response.ok) {
        const data = await response.json();
        // L'API renvoie des objets {id, name, country} : on ne garde que les noms
        const names = [...new Set((data || []).map((c) => (typeof c === 'string' ? c : c?.name)).filter(Boolean))].sort();
        setCities(names);
        if (names.length > 0) {
          setSelectedVille(names[0]);
        }
      }
    } catch (error) {
      console.error('Error loading cities:', error);
    }
  };

  const loadDashboard = async () => {
    if (!selectedVille) return;
    
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (selectedAnnee) params.append('annee', selectedAnnee);
      if (selectedMois) params.append('mois', selectedMois);
      if (selectedSemaine) params.append('semaine', selectedSemaine);
      
      const response = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/api/evangelisation/dashboard/${encodeURIComponent(selectedVille)}?${params.toString()}`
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

  const resetFilters = () => {
    setSelectedAnnee(new Date().getFullYear().toString());
    setSelectedMois('');
    setSelectedSemaine('');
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
        'Ville': r.ville || selectedVille,
        'Type': r.type_evangelisation === 'eglise' ? 'Église' : r.type_evangelisation === 'bergerie' ? 'Bergerie' : 'Famille',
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
      { wch: 12 }, { wch: 15 }, { wch: 10 }, { wch: 20 }, 
      { wch: 15 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 12 }
    ];
    
    // Télécharger le fichier
    XLSX.writeFile(wb, `Evangelisation_${selectedVille}_${new Date().toISOString().split('T')[0]}.xlsx`);
    toast.success('Export Excel téléchargé !');
  };

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-900 to-indigo-900 text-white py-4 px-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={() => navigate(-1)} className="text-white hover:bg-white/20">
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <h1 className="text-xl md:text-2xl font-bold">Vue Évangélisation</h1>
              <p className="text-blue-200 text-sm">Dashboard consolidé</p>
            </div>
          </div>
          <BarChart3 className="h-8 w-8 text-blue-300" />
        </div>
      </div>

      <div className="max-w-7xl mx-auto p-4 space-y-6">
        {/* Filtres */}
        <Card className="border-blue-200">
          <CardHeader className="bg-blue-50 py-3">
            <CardTitle className="text-blue-900 flex items-center gap-2 text-base">
              <BarChart3 className="h-5 w-5" />
              Filtres
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              {/* Ville */}
              <div>
                <label className="text-sm font-medium text-slate-700 mb-1 block">Ville</label>
                <Select value={selectedVille} onValueChange={setSelectedVille}>
                  <SelectTrigger className="border-blue-200">
                    <SelectValue placeholder="Sélectionner une ville" />
                  </SelectTrigger>
                  <SelectContent>
                    {cities.map(city => (
                      <SelectItem key={city} value={city}>{city}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              {/* Année */}
              <div>
                <label className="text-sm font-medium text-slate-700 mb-1 block">Année</label>
                <Select value={selectedAnnee} onValueChange={setSelectedAnnee}>
                  <SelectTrigger className="border-blue-200">
                    <SelectValue placeholder="Année" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Toutes</SelectItem>
                    {annees.map(a => (
                      <SelectItem key={a} value={a}>{a}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              {/* Mois */}
              <div>
                <label className="text-sm font-medium text-slate-700 mb-1 block">Mois</label>
                <Select value={selectedMois} onValueChange={setSelectedMois}>
                  <SelectTrigger className="border-blue-200">
                    <SelectValue placeholder="Tous les mois" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tous les mois</SelectItem>
                    {mois.map(m => (
                      <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              {/* Semaine */}
              <div>
                <label className="text-sm font-medium text-slate-700 mb-1 block">Semaine</label>
                <Select value={selectedSemaine} onValueChange={setSelectedSemaine}>
                  <SelectTrigger className="border-blue-200">
                    <SelectValue placeholder="Toutes" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Toutes les semaines</SelectItem>
                    {semaines.map(s => (
                      <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              {/* Actions */}
              <div className="flex items-end gap-2">
                <Button onClick={resetFilters} variant="outline" className="border-slate-300">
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
                  <div className="text-sm opacity-90">Nouvelles naissances</div>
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

              {/* Bergeries Promotion */}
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

              {/* Bergeries Groupes de Disciples */}
              <Card className="border-violet-200">
                <CardHeader className="bg-violet-50 py-3">
                  <CardTitle className="text-violet-800 flex items-center gap-2 text-base">
                    <Users className="h-5 w-5" />
                    Bergeries Groupes Disciples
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

            {/* Tableau récapitulatif global */}
            <Card className="border-blue-200">
              <CardHeader className="flex flex-row items-center justify-between bg-slate-50">
                <CardTitle className="text-blue-900">Toutes les évangélisations</CardTitle>
                <Button onClick={exportToExcel} variant="outline" className="border-blue-300 text-blue-700 hover:bg-blue-50">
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
                        <TableHead className="text-center text-blue-900">Efficacité</TableHead>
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
                                   record.type_bergerie === 'promotion' ? 'Berg. Promo' : 'Berg. Groupe'
                                 ) : 'Famille'}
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
                                parseFloat(eff) >= 50 ? 'bg-blue-100 text-blue-800' : 
                                parseFloat(eff) >= 25 ? 'bg-indigo-100 text-indigo-700' : 
                                'bg-slate-100 text-slate-600'
                              }`}>
                                {eff}%
                              </span>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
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
          <div className="text-center py-12 text-slate-500">
            Sélectionnez une ville pour voir les données
          </div>
        )}
      </div>
    </div>
  );
};

export default VueEvangelisationDashboardPage;
