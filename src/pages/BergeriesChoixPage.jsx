import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Users, UserPlus, ArrowLeft, Target, BookOpen, HelpCircle, BarChart3, ChevronRight } from 'lucide-react';

const BergeriesChoixPage = () => {
  const navigate = useNavigate();
  const [showInfoModal, setShowInfoModal] = useState(false);
  const [showStatsModal, setShowStatsModal] = useState(false);
  const [statsGlobal, setStatsGlobal] = useState(null);
  const [loadingStats, setLoadingStats] = useState(false);
  const [selectedCity, setSelectedCity] = useState('all');

  const loadStatsGlobal = async (city = 'all') => {
    setLoadingStats(true);
    try {
      const url = city && city !== 'all' 
        ? `${import.meta.env.VITE_BACKEND_URL}/api/discipolat/stats-global?ville=${encodeURIComponent(city)}`
        : `${import.meta.env.VITE_BACKEND_URL}/api/discipolat/stats-global`;
      const response = await fetch(url);
      if (response.ok) {
        const data = await response.json();
        setStatsGlobal(data);
      }
    } catch (error) {
      console.error('Erreur chargement stats:', error);
    } finally {
      setLoadingStats(false);
    }
  };

  const handleOpenStats = () => {
    setShowStatsModal(true);
    loadStatsGlobal(selectedCity);
  };

  const handleCityChange = (city) => {
    setSelectedCity(city);
    loadStatsGlobal(city);
  };

  // Composant pour afficher les stats d'un type de bergerie
  const StatsCard = ({ title, icon: Icon, stats, bgColor, textColor }) => {
    if (!stats) return null;
    
    return (
      <div className={`${bgColor} p-4 rounded-xl border`}>
        <h4 className={`font-bold ${textColor} mb-3 flex items-center gap-2 text-lg`}>
          <Icon className="h-5 w-5" />
          {title}
        </h4>
        
        <div className="space-y-2">
          <div className="flex justify-between items-center bg-green-100 p-2 rounded-lg">
            <span className="text-sm">🟢 Confirmé</span>
            <span className="font-bold text-green-700">{stats["Confirmé"] || 0}</span>
          </div>
          <div className="flex justify-between items-center bg-yellow-100 p-2 rounded-lg">
            <span className="text-sm">🟡 Intermédiaire</span>
            <span className="font-bold text-yellow-700">{stats["Intermédiaire"] || 0}</span>
          </div>
          <div className="flex justify-between items-center bg-blue-100 p-2 rounded-lg">
            <span className="text-sm">🔵 Débutant</span>
            <span className="font-bold text-blue-700">{stats["Débutant"] || 0}</span>
          </div>
          <div className="flex justify-between items-center bg-gray-100 p-2 rounded-lg">
            <span className="text-sm">⚪ Non classé</span>
            <span className="font-bold text-gray-700">{stats["Non classé"] || 0}</span>
          </div>
          <div className={`flex justify-between items-center border-t pt-2 mt-2 ${textColor}`}>
            <span className="font-semibold">Total personnes suivies</span>
            <span className="font-bold text-xl">{stats.total || 0}</span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 to-indigo-100">
      {/* Header */}
      <div className="p-4">
        <Button variant="ghost" onClick={() => navigate('/')} className="text-gray-600 hover:text-gray-900">
          <ArrowLeft className="h-4 w-4 mr-2" />
          Retour à l'accueil
        </Button>
      </div>

      <div className="max-w-4xl mx-auto px-4 pb-8">
        {/* Title */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900">🌿 Promotions & Discipolat</h1>
          <p className="text-gray-600 mt-2">Gérez les promotions et le discipolat</p>
        </div>

        {/* Bouton C'est quoi les familles de disciple ? */}
        <div className="mb-4">
          <Dialog open={showInfoModal} onOpenChange={setShowInfoModal}>
            <DialogTrigger asChild>
              <Button 
                variant="outline"
                className="w-full border-2 border-amber-400 bg-amber-50 hover:bg-amber-100 text-amber-800 py-5 text-lg shadow-md"
              >
                <HelpCircle className="h-5 w-5 mr-3" />
                C'est quoi les familles de disciple ?
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle className="text-2xl font-bold text-purple-800 flex items-center gap-2">
                  🌿 C'est quoi les familles de disciple ?
                </DialogTitle>
              </DialogHeader>
              
              <div className="space-y-6 text-gray-700 leading-relaxed">
                {/* Introduction */}
                <div className="bg-purple-50 p-4 rounded-lg border-l-4 border-purple-500">
                  <p>
                    Les familles de disciple sont de petits groupes au sein des Églises ICC en Bourgogne Franche Comté.
                    Chaque groupe est dirigé par un berger (leader). Leur vision principale est :
                  </p>
                  <ul className="list-disc ml-6 mt-2 space-y-1">
                    <li>Éviter que les membres de l'église soient isolés</li>
                    <li>Favoriser un sentiment d'appartenance</li>
                    <li>Aider chaque membre à grandir spirituellement et demeurer dans la maison ICC</li>
                    <li>Former des disciples solides du Christ</li>
                    <li>La multiplication par l'évangélisation</li>
                  </ul>
                  <p className="mt-3 font-medium text-purple-700">
                    Les bergeries fonctionnent comme des sous-communautés relationnelles et spirituelles à l'intérieur de l'église globale.
                  </p>
                </div>

                <p className="text-center text-lg font-semibold text-gray-800">
                  Aujourd'hui, nous avons <span className="text-purple-600">deux types</span> de bergeries :
                </p>

                {/* Type 1 - Ex Groupes de disciples */}
                <div className="bg-green-50 p-5 rounded-xl border border-green-200">
                  <h3 className="font-bold text-green-800 text-xl mb-3 flex items-center gap-2">
                    <div className="w-8 h-8 bg-green-600 rounded-full flex items-center justify-center">
                      <UserPlus className="h-4 w-4 text-white" />
                    </div>
                    1. Les bergeries « ex-groupes de disciples »
                  </h3>
                  
                  <div className="space-y-4">
                    <div>
                      <h4 className="font-semibold text-green-700">📌 Cible :</h4>
                      <ul className="list-disc ml-6 mt-1 space-y-1">
                        <li>Les membres déjà présents dans l'église</li>
                        <li>Ceux qui viennent au culte puis repartent sans relation</li>
                        <li>Les personnes isolées ou peu intégrées</li>
                      </ul>
                    </div>
                    
                    <div>
                      <h4 className="font-semibold text-green-700">🙋 Rôle du berger :</h4>
                      <p className="mb-1">Le berger doit :</p>
                      <ul className="list-disc ml-6 space-y-1">
                        <li>Apprendre à connaître les membres du groupe</li>
                        <li>Identifier leurs centres d'intérêt</li>
                        <li>Créer des activités relationnelles selon les différents centres d'intérêt</li>
                        <li>Passer du temps avec eux</li>
                        <li>Organiser des moments de prière et d'édification spirituelle</li>
                        <li>Les accompagner pour devenir des disciples de christ matures et affermis</li>
                        <li>Encourager et organiser l'évangélisation pour la multiplication</li>
                      </ul>
                    </div>
                    
                    <div className="bg-green-100 p-3 rounded-lg">
                      <h4 className="font-semibold text-green-800">🎯 Objectif spirituel et numérique :</h4>
                      <ul className="list-disc ml-6 mt-1">
                        <li>Faire grandir les membres dans la foi</li>
                        <li><strong>Atteindre au moins 50 disciples par bergerie d'ici fin 2026</strong></li>
                      </ul>
                    </div>
                  </div>
                </div>

                {/* Type 2 - Type Promotion */}
                <div className="bg-purple-50 p-5 rounded-xl border border-purple-200">
                  <h3 className="font-bold text-purple-800 text-xl mb-3 flex items-center gap-2">
                    <div className="w-8 h-8 bg-purple-600 rounded-full flex items-center justify-center">
                      <Users className="h-4 w-4 text-white" />
                    </div>
                    2. Les bergeries « type promotion »
                  </h3>
                  
                  <div className="space-y-4">
                    <div>
                      <h4 className="font-semibold text-purple-700">📌 Cible :</h4>
                      <ul className="list-disc ml-6 mt-1 space-y-1">
                        <li>Les nouveaux arrivants à l'église</li>
                        <li>Les visiteurs accueillis chaque dimanche</li>
                      </ul>
                      <p className="mt-2 italic text-purple-600">
                        Ces groupes sont organisés selon les 12 mois de l'année (12 promotions).
                      </p>
                    </div>
                    
                    <div>
                      <h4 className="font-semibold text-purple-700">🙋 Mission du berger :</h4>
                      <p className="mb-1">Deux mots clés : <strong>Fidélisation et Discipolat</strong></p>
                      <p className="mb-1">Le berger doit :</p>
                      <ul className="list-disc ml-6 space-y-1">
                        <li>Accueillir les nouveaux arrivants</li>
                        <li>Maintenir le contact et suivre leur évolution</li>
                        <li>Les intégrer dans la vie de l'église</li>
                        <li>Identifier leurs centres d'intérêt</li>
                        <li>Créer des activités relationnelles selon les différents centres d'intérêt</li>
                        <li>Passer du temps avec eux</li>
                        <li>Organiser des moments de prière et d'édification spirituelle</li>
                        <li>Les accompagner pour devenir des disciples de christ matures et affermis</li>
                        <li>Encourager et organiser l'évangélisation pour la multiplication</li>
                      </ul>
                    </div>
                    
                    <div className="bg-purple-100 p-3 rounded-lg">
                      <h4 className="font-semibold text-purple-800">🎯 Objectif :</h4>
                      <ul className="list-disc ml-6 mt-1">
                        <li>Fidéliser les nouveaux</li>
                        <li>Les transformer en disciples affermis du Christ et engagés dans l'église local</li>
                        <li><strong>Atteindre également 50 disciples par bergerie avant fin 2026</strong></li>
                      </ul>
                    </div>
                  </div>
                </div>

                {/* Vision globale */}
                <div className="bg-gradient-to-r from-amber-50 to-yellow-50 p-5 rounded-xl border border-amber-200">
                  <h3 className="font-bold text-amber-800 text-xl mb-3 flex items-center gap-2">
                    ⭐ Vision globale des bergeries
                  </h3>
                  <p className="mb-2">La vision générale est :</p>
                  <ul className="list-disc ml-6 space-y-1">
                    <li>Assurer que chaque personne dans l'église soit connue, suivie et accompagnée</li>
                    <li>Développer des relations fraternelles fortes</li>
                    <li>Favoriser la croissance spirituelle</li>
                    <li>Multiplier les disciples du Christ</li>
                    <li className="font-semibold text-amber-700">Construire une église où personne ne reste seul, car chacun est confié à un berger</li>
                  </ul>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {/* Bouton Stratégies */}
        <div className="mb-8">
          <Button 
            onClick={() => navigate('/bergeries/strategies')}
            className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white py-6 text-lg shadow-lg"
          >
            <BookOpen className="h-6 w-6 mr-3" />
            <span className="hidden sm:inline">Voir les différentes stratégies pour attirer et fidéliser les âmes</span>
            <span className="sm:hidden">Stratégies</span>
            <Target className="h-6 w-6 ml-3" />
          </Button>
        </div>

        {/* Choix des familles de disciple */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Promotions (mois d'arrivée) */}
          <Card 
            className="cursor-pointer hover:shadow-xl transition-all hover:border-purple-400 hover:bg-purple-50 group"
            onClick={() => navigate('/bergeries-promotions')}
          >
            <CardHeader className="text-center pb-4">
              <div className="mx-auto w-16 h-16 bg-purple-600 rounded-full flex items-center justify-center mb-4 group-hover:bg-purple-700 transition-colors">
                <Users className="h-8 w-8 text-white" />
              </div>
              <CardTitle className="text-xl">Promotions</CardTitle>
              <p className="text-sm text-gray-500">(Bergeries par mois d'arrivée)</p>
            </CardHeader>
            <CardContent className="text-center">
              <Button className="w-full bg-purple-600 hover:bg-purple-700">
                Accéder
              </Button>
            </CardContent>
          </Card>

          {/* Discipolat (Familles de Disciple & Faiseurs) */}
          <Card 
            className="cursor-pointer hover:shadow-xl transition-all hover:border-indigo-400 hover:bg-indigo-50 group"
            onClick={() => navigate('/discipolat')}
          >
            <CardHeader className="text-center pb-4">
              <div className="mx-auto w-16 h-16 bg-indigo-600 rounded-full flex items-center justify-center mb-4 group-hover:bg-indigo-700 transition-colors">
                <UserPlus className="h-8 w-8 text-white" />
              </div>
              <CardTitle className="text-xl">Discipolat</CardTitle>
              <p className="text-sm text-gray-500">(Familles & Faiseurs de Disciple)</p>
            </CardHeader>
            <CardContent className="text-center">
              <Button className="w-full bg-indigo-600 hover:bg-indigo-700">
                Accéder
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Bannière 2026 */}
        <div className="mt-12">
          <div className="bg-gradient-to-r from-purple-600 via-indigo-600 to-purple-700 rounded-2xl p-6 text-center text-white shadow-xl">
            <h2 className="text-2xl md:text-3xl font-bold mb-2">
              🎯 2026, année du discipolat
            </h2>
            <p className="text-sm md:text-base font-medium opacity-95">
              Objectif <span className="text-yellow-300 font-bold text-xl">1000</span> disciples affermis du Christ
              en Bourgogne Franche-Comté en 2026
            </p>
            <p className="text-sm mt-2 opacity-80">🙏 La BFC pour Christ</p>
          </div>
        </div>

        {/* Bouton Voir statut global */}
        <div className="mt-6">
          <Dialog open={showStatsModal} onOpenChange={setShowStatsModal}>
            <DialogTrigger asChild>
              <Button 
                onClick={handleOpenStats}
                className="w-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white py-5 text-lg shadow-lg"
              >
                <BarChart3 className="h-5 w-5 mr-3" />
                Voir statut global
                <ChevronRight className="h-5 w-5 ml-2" />
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle className="text-2xl font-bold text-emerald-800 flex items-center gap-2">
                  📊 Statut Global du Discipolat
                </DialogTitle>
              </DialogHeader>
              
              {loadingStats ? (
                <div className="flex justify-center items-center py-12">
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600"></div>
                </div>
              ) : statsGlobal ? (
                <div className="space-y-6">
                  {/* Filtre par ville */}
                  <div className="flex items-center gap-4">
                    <label className="font-semibold text-gray-700">Filtrer par ville :</label>
                    <Select value={selectedCity} onValueChange={handleCityChange}>
                      <SelectTrigger className="w-64">
                        <SelectValue placeholder="Toutes les villes" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Toutes les villes</SelectItem>
                        {statsGlobal.cities?.map(city => (
                          <SelectItem key={city} value={city}>{city}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Résumé global */}
                  <div className="bg-gradient-to-r from-emerald-50 to-teal-50 p-4 rounded-xl border border-emerald-200">
                    <div className="flex justify-between items-center flex-wrap gap-3">
                      <div>
                        <h3 className="font-bold text-emerald-800 text-lg">Total personnes suivies</h3>
                        <p className="text-sm text-emerald-600">
                          {selectedCity === 'all' ? 'Toutes les villes' : selectedCity}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-3xl font-bold text-emerald-700">{statsGlobal.total_personnes || 0}</p>
                        <p className="text-sm text-emerald-600">
                          dont <strong>{statsGlobal.total_disciples || 0}</strong> disciples (Intermédiaire + Confirmé)
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Stats par type - UN SEUL CADRE qui change */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <StatsCard 
                      title="Promotions"
                      icon={Users}
                      stats={statsGlobal.bergeries_promotions?.stats}
                      bgColor="bg-purple-50 border-purple-200"
                      textColor="text-purple-800"
                    />
                    <StatsCard 
                      title="Famille de Disciple"
                      icon={UserPlus}
                      stats={statsGlobal.bergeries_disciples?.stats}
                      bgColor="bg-green-50 border-green-200"
                      textColor="text-green-800"
                    />
                  </div>
                </div>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  <p>Impossible de charger les statistiques</p>
                </div>
              )}
            </DialogContent>
          </Dialog>
        </div>

        {/* Bouton Comptes Rendus */}
        <div className="mt-4">
          <Button 
            onClick={() => navigate('/comptes-rendus-bergerie')}
            className="w-full bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white py-5 text-lg shadow-lg"
          >
            <BookOpen className="h-5 w-5 mr-3" />
            Comptes Rendus Hebdomadaires
            <ChevronRight className="h-5 w-5 ml-2" />
          </Button>
        </div>
      </div>
    </div>
  );
};

export default BergeriesChoixPage;
