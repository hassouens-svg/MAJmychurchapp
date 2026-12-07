import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { toast } from 'sonner';
import { Database, Users, RefreshCw, Download, Search, ChevronDown, ChevronUp, ArrowLeft, FileText, Code } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const API = import.meta.env.VITE_BACKEND_URL;

const DatabaseExplorerPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [collections, setCollections] = useState([]);
  const [activeCollection, setActiveCollection] = useState('');
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadingCollections, setLoadingCollections] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedRows, setExpandedRows] = useState({});
  const [filterMonth, setFilterMonth] = useState('all');
  const [availableMonths, setAvailableMonths] = useState([]);
  const [exportingAll, setExportingAll] = useState(false);

  const downloadExport = async (path, fallbackName, label) => {
    setExportingAll(label);
    try {
      const res = await fetch(`${API}/api/admin/export/${path}`, { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } });
      if (!res.ok) throw new Error();
      const match = (res.headers.get('Content-Disposition') || '').match(/filename="([^"]+)"/);
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement('a');
      a.href = url;
      a.download = match ? match[1] : fallbackName;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Téléchargement terminé');
    } catch { toast.error("Erreur lors de l'export"); }
    finally { setExportingAll(false); }
  };

  // Load all collections on mount
  const loadCollections = async () => {
    setLoadingCollections(true);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API}/api/admin/database/collections/list`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (!response.ok) throw new Error('Erreur chargement collections');
      
      const result = await response.json();
      setCollections(result.collections || []);
      
      // Select first collection by default
      if (result.collections?.length > 0 && !activeCollection) {
        setActiveCollection(result.collections[0].name);
      }
    } catch (error) {
      console.error('Erreur:', error);
      toast.error('Erreur lors du chargement des collections');
    } finally {
      setLoadingCollections(false);
    }
  };

  const loadCollectionData = async (collection) => {
    if (!collection) return;
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API}/api/admin/database/${collection}?limit=1000`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (!response.ok) throw new Error('Erreur chargement');
      
      const result = await response.json();
      setData(result.data || []);
      
      // Extract unique months for visitors
      if (collection === 'visitors') {
        const months = [...new Set(result.data.map(v => v.assigned_month).filter(Boolean))].sort().reverse();
        setAvailableMonths(months);
      } else {
        setAvailableMonths([]);
        setFilterMonth('all');
      }
      
    } catch (error) {
      console.error('Erreur:', error);
      toast.error('Erreur lors du chargement des données');
      setData([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role === 'super_admin') {
      loadCollections();
    }
  }, [user]);

  useEffect(() => {
    if (activeCollection && user?.role === 'super_admin') {
      loadCollectionData(activeCollection);
    }
  }, [activeCollection, user]);

  const toggleRowExpand = (id) => {
    setExpandedRows(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const filteredData = data.filter(item => {
    const matchesSearch = searchTerm === '' || 
      JSON.stringify(item).toLowerCase().includes(searchTerm.toLowerCase());
    const matchesMonth = filterMonth === 'all' || item.assigned_month === filterMonth;
    return matchesSearch && matchesMonth;
  });

  const exportToJSON = () => {
    const dataStr = JSON.stringify(filteredData, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeCollection}_export_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Export JSON téléchargé');
  };

  const renderValue = (value, key) => {
    if (value === null || value === undefined) return <span className="text-gray-400">-</span>;
    if (typeof value === 'boolean') return value ? '✅ Oui' : '❌ Non';
    if (typeof value === 'object') {
      const jsonStr = JSON.stringify(value, null, 2);
      if (jsonStr.length > 100) {
        return <span className="text-xs text-gray-500">[Object]</span>;
      }
      return <pre className="text-xs bg-gray-100 p-1 rounded overflow-auto max-w-xs">{jsonStr}</pre>;
    }
    if (key?.includes('date') || key?.includes('created_at') || key?.includes('updated_at')) {
      try {
        return new Date(value).toLocaleDateString('fr-FR', { 
          year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' 
        });
      } catch { return String(value); }
    }
    const strValue = String(value);
    return strValue.length > 50 ? strValue.substring(0, 50) + '...' : strValue;
  };

  // Check if user is superadmin
  if (!user || user.role !== 'super_admin') {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <Card className="p-8">
          <CardContent className="text-center">
            <Database className="w-16 h-16 mx-auto text-red-500 mb-4" />
            <h2 className="text-xl font-bold text-red-600">Accès Refusé</h2>
            <p className="text-gray-600 mt-2">Cette page est réservée aux super administrateurs.</p>
            <Button className="mt-4" onClick={() => navigate('/login')}>Se connecter</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const totalDocuments = collections.reduce((sum, c) => sum + c.count, 0);

  return (
    <div className="min-h-screen bg-gray-100 p-4">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <Card className="mb-6 bg-gradient-to-r from-indigo-600 to-purple-600 text-white">
          <CardContent className="p-6">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center gap-4">
                <Button variant="ghost" size="sm" onClick={() => navigate(-1)} className="text-white hover:bg-white/20">
                  <ArrowLeft className="w-5 h-5" />
                </Button>
                <Database className="w-10 h-10" />
                <div>
                  <h1 className="text-2xl font-bold">🗄️ Explorateur Base de Données COMPLET</h1>
                  <p className="opacity-90">
                    {collections.length} collections • {totalDocuments.toLocaleString()} documents au total
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap justify-end gap-2">
              <Button
                className="bg-white text-indigo-700 hover:bg-indigo-50"
                onClick={() => downloadExport('full', 'export_complet.json', 'json')}
                disabled={!!exportingAll}
                data-testid="export-full-json-btn"
              >
                <Download className="w-4 h-4 mr-2" />
                {exportingAll === 'json' ? 'Export en cours...' : 'Export complet JSON (toutes les données)'}
              </Button>
              <Button
                className="bg-white text-indigo-700 hover:bg-indigo-50"
                onClick={() => downloadExport('documentation', 'README_COMPLET.md', 'doc')}
                disabled={!!exportingAll}
                data-testid="export-readme-btn"
              >
                <FileText className="w-4 h-4 mr-2" />
                {exportingAll === 'doc' ? 'Export en cours...' : 'README / Description complète'}
              </Button>
              <Button
                className="bg-white text-indigo-700 hover:bg-indigo-50"
                onClick={() => downloadExport('code', 'code_complet.zip', 'code')}
                disabled={!!exportingAll}
                data-testid="export-code-btn"
              >
                <Code className="w-4 h-4 mr-2" />
                {exportingAll === 'code' ? 'Préparation du zip...' : 'Code complet (frontend + backend)'}
              </Button>
              <Button 
                variant="outline" 
                className="bg-white/20 text-white border-white/50 hover:bg-white/30"
                onClick={() => { loadCollections(); if (activeCollection) loadCollectionData(activeCollection); }}
              >
                <RefreshCw className="w-4 h-4 mr-2" />
                Actualiser
              </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Main Content */}
        <div className="grid grid-cols-12 gap-6">
          {/* Sidebar - Collections */}
          <div className="col-span-12 md:col-span-3">
            <Card className="sticky top-4">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center justify-between">
                  <span>📂 Toutes les Collections ({collections.length})</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0 max-h-[70vh] overflow-y-auto">
                {loadingCollections ? (
                  <div className="flex items-center justify-center py-10">
                    <RefreshCw className="w-6 h-6 animate-spin text-indigo-500" />
                  </div>
                ) : (
                  collections.map(col => (
                    <button
                      key={col.name}
                      onClick={() => setActiveCollection(col.name)}
                      className={`w-full flex items-center justify-between p-3 hover:bg-gray-50 transition-colors border-b text-left ${
                        activeCollection === col.name ? 'bg-indigo-50 border-l-4 border-l-indigo-500' : ''
                      }`}
                    >
                      <span className="text-sm font-medium truncate flex-1">{col.name}</span>
                      <span className={`text-xs px-2 py-1 rounded ml-2 ${
                        col.count > 0 ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'
                      }`}>
                        {col.count}
                      </span>
                    </button>
                  ))
                )}
              </CardContent>
            </Card>
          </div>

          {/* Data Table */}
          <div className="col-span-12 md:col-span-9">
            <Card>
              <CardHeader className="border-b">
                <div className="flex items-center justify-between flex-wrap gap-4">
                  <CardTitle className="flex items-center gap-2">
                    <span className="text-indigo-600">{activeCollection}</span>
                    <span className="text-sm font-normal text-gray-500">
                      ({filteredData.length} / {data.length} documents)
                    </span>
                  </CardTitle>
                  <div className="flex gap-2 flex-wrap">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <Input
                        placeholder="Rechercher..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="pl-10 w-48"
                      />
                    </div>
                    {activeCollection === 'visitors' && availableMonths.length > 0 && (
                      <select
                        value={filterMonth}
                        onChange={(e) => setFilterMonth(e.target.value)}
                        className="border rounded px-3 py-2 text-sm"
                      >
                        <option value="all">Tous les mois</option>
                        {availableMonths.map(month => (
                          <option key={month} value={month}>{month}</option>
                        ))}
                      </select>
                    )}
                    <Button variant="outline" size="sm" onClick={exportToJSON} disabled={filteredData.length === 0}>
                      <Download className="w-4 h-4 mr-1" />
                      Export JSON
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                {loading ? (
                  <div className="flex items-center justify-center py-20">
                    <RefreshCw className="w-8 h-8 animate-spin text-indigo-500" />
                  </div>
                ) : filteredData.length === 0 ? (
                  <div className="text-center py-20 text-gray-500">
                    <Database className="w-12 h-12 mx-auto mb-4 opacity-50" />
                    <p>Aucune donnée trouvée dans <strong>{activeCollection}</strong></p>
                  </div>
                ) : (
                  <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-gray-50 sticky top-0">
                        <tr>
                          <th className="text-left p-3 font-medium">#</th>
                          {Object.keys(filteredData[0] || {}).slice(0, 6).map(key => (
                            <th key={key} className="text-left p-3 font-medium whitespace-nowrap">
                              {key}
                            </th>
                          ))}
                          <th className="text-left p-3 font-medium">Détails</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredData.map((item, idx) => {
                          const rowId = item.id || item._id || idx;
                          return (
                            <React.Fragment key={rowId}>
                              <tr className="border-b hover:bg-gray-50">
                                <td className="p-3 text-gray-500">{idx + 1}</td>
                                {Object.entries(item).slice(0, 6).map(([key, value]) => (
                                  <td key={key} className="p-3 max-w-[200px]">
                                    {renderValue(value, key)}
                                  </td>
                                ))}
                                <td className="p-3">
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => toggleRowExpand(rowId)}
                                  >
                                    {expandedRows[rowId] ? (
                                      <ChevronUp className="w-4 h-4" />
                                    ) : (
                                      <ChevronDown className="w-4 h-4" />
                                    )}
                                  </Button>
                                </td>
                              </tr>
                              {expandedRows[rowId] && (
                                <tr className="bg-gray-50">
                                  <td colSpan="8" className="p-4">
                                    <pre className="text-xs bg-white p-4 rounded border overflow-auto max-h-96">
                                      {JSON.stringify(item, null, 2)}
                                    </pre>
                                  </td>
                                </tr>
                              )}
                            </React.Fragment>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DatabaseExplorerPage;
