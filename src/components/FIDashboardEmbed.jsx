import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Users, Home, BarChart3, TrendingUp, Percent, ExternalLink } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, LineChart, Line } from 'recharts';

const FIDashboardEmbed = ({ selectedCity }) => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [statsMenuelles, setStatsMenuelles] = useState([]);

  useEffect(() => {
    loadData();
  }, [selectedCity]);

  const loadData = async () => {
    setLoading(true);
    try {
      const villeParam = selectedCity && selectedCity !== 'all' ? `?ville=${selectedCity}` : '';
      
      const [dashboardRes, statsRes] = await Promise.all([
        fetch(`${import.meta.env.VITE_BACKEND_URL}/api/fi-module/dashboard${villeParam}`),
        fetch(`${import.meta.env.VITE_BACKEND_URL}/api/fi-module/stats-mensuelles${villeParam}`)
      ]);
      
      if (dashboardRes.ok) {
        const result = await dashboardRes.json();
        setData(result);
      }
      
      if (statsRes.ok) {
        const statsResult = await statsRes.json();
        setStatsMenuelles(statsResult.stats_mensuelles || []);
      }
    } catch (error) {
      console.error('Erreur chargement FI:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center py-20">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="border-indigo-100">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Familles d'Impact</CardTitle>
            <Home className="h-4 w-4 text-indigo-600" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-indigo-600">
              {data?.stats_globales?.nombre_fi || 0}
            </div>
          </CardContent>
        </Card>

        <Card className="border-emerald-100">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Membres</CardTitle>
            <Users className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-emerald-600">
              {data?.stats_globales?.total_membres || 0}
            </div>
          </CardContent>
        </Card>

        <Card className="border-blue-100">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Taux de Présence Moyen</CardTitle>
            <Percent className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-blue-600">
              {data?.stats_globales?.taux_presence_moyen || 0}%
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Graphique FI par mois */}
      {statsMenuelles.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-indigo-600" />
              Évolution mensuelle
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={statsMenuelles}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="mois" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="nb_fi" name="FI créées" fill="#6366f1" />
                  <Bar dataKey="nb_membres" name="Nouveaux membres" fill="#10b981" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Tableau des FI */}
      {data?.stats_par_fi?.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Détail par FI</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b bg-gray-50">
                    <th className="text-left py-3 px-4 font-medium">Nom</th>
                    <th className="text-center py-3 px-4 font-medium">Ville</th>
                    <th className="text-center py-3 px-4 font-medium">Membres</th>
                    <th className="text-center py-3 px-4 font-medium">Présents</th>
                    <th className="text-center py-3 px-4 font-medium">Taux</th>
                  </tr>
                </thead>
                <tbody>
                  {data.stats_par_fi.map((fi) => (
                    <tr key={fi.fi_id} className="border-b hover:bg-gray-50">
                      <td className="py-3 px-4">{fi.nom}</td>
                      <td className="text-center py-3 px-4">{fi.ville}</td>
                      <td className="text-center py-3 px-4">
                        <span className="bg-emerald-100 text-emerald-700 px-2 py-1 rounded">
                          {fi.membres_count}
                        </span>
                      </td>
                      <td className="text-center py-3 px-4">
                        <span className="bg-indigo-100 text-indigo-700 px-2 py-1 rounded">
                          {fi.total_presents || 0}
                        </span>
                      </td>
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
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Bouton vers le dashboard complet */}
      <div className="flex justify-center">
        <Button
          onClick={() => navigate(selectedCity && selectedCity !== 'all' 
            ? `/familles-impact/dashboard/${selectedCity}` 
            : '/familles-impact/dashboard'
          )}
          className="bg-indigo-600 hover:bg-indigo-700"
        >
          <BarChart3 className="h-4 w-4 mr-2" />
          Voir le Dashboard FI complet
          <ExternalLink className="h-4 w-4 ml-2" />
        </Button>
      </div>
    </div>
  );
};

export default FIDashboardEmbed;
