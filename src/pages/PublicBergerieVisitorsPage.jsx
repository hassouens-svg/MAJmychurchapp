import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import PublicBergerieLayout from '../components/PublicBergerieLayout';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from '../components/ui/dialog';
import { Plus, Search, Trash2, Eye, Share2, FileDown } from 'lucide-react';
import { toast } from 'sonner';
import jsPDF from 'jspdf';
import 'jspdf-autotable';

const monthNames = {
  '01': 'Janvier', '02': 'Février', '03': 'Mars', '04': 'Avril',
  '05': 'Mai', '06': 'Juin', '07': 'Juillet', '08': 'Août',
  '09': 'Septembre', '10': 'Octobre', '11': 'Novembre', '12': 'Décembre'
};

const PublicBergerieVisitorsPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  
  const ville = searchParams.get('ville') || '';
  const monthNum = searchParams.get('month') || '01';
  
  const guestContextStr = localStorage.getItem('guest_bergerie_context');
  const guestContext = guestContextStr ? JSON.parse(guestContextStr) : {
    ville,
    month_num: monthNum,
    month_name: monthNames[monthNum] || monthNum,
    nom: `Bergerie ${monthNames[monthNum] || monthNum}`
  };

  const [visitors, setVisitors] = useState([]);
  const [filteredVisitors, setFilteredVisitors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  
  // État pour la fiche contact
  const [detailDialogOpen, setDetailDialogOpen] = useState(false);
  const [selectedVisitor, setSelectedVisitor] = useState(null);
  
  const [isBulkDialogOpen, setIsBulkDialogOpen] = useState(false);
  const [bulkVisitors, setBulkVisitors] = useState([
    { firstname: '', lastname: '', phone: '', visit_date: new Date().toISOString().split('T')[0], types: ['Nouveau Arrivant'] }
  ]);

  useEffect(() => {
    if (!ville || !monthNum) {
      navigate('/bergeries');
      return;
    }
    loadVisitors();
  }, [ville, monthNum]);

  useEffect(() => {
    const filtered = visitors.filter(v => 
      !v.tracking_stopped && 
      (`${v.firstname} ${v.lastname}`.toLowerCase().includes(searchTerm.toLowerCase()) ||
       v.phone?.includes(searchTerm))
    );
    setFilteredVisitors(filtered);
  }, [visitors, searchTerm]);

  // Ouvrir la fiche contact
  const openDetailDialog = (visitor) => {
    setSelectedVisitor(visitor);
    setDetailDialogOpen(true);
  };

  // Générer le texte pour le partage
  const generateContactText = (visitor) => {
    const lines = [
      `📋 FICHE CONTACT`,
      `━━━━━━━━━━━━━━━━━━━━━`,
      `👤 ${visitor.firstname} ${visitor.lastname}`,
      visitor.phone ? `📱 ${visitor.phone}` : '',
      visitor.email ? `📧 ${visitor.email}` : '',
      visitor.age ? `🎂 ${visitor.age} ans` : '',
      visitor.date_arrivee ? `📅 Arrivée: ${new Date(visitor.date_arrivee).toLocaleDateString('fr-FR')}` : '',
      visitor.canal || visitor.arrival_channel ? `📣 Canal: ${visitor.canal || visitor.arrival_channel}` : '',
      visitor.types?.length ? `📌 ${visitor.types.join(', ')}` : '',
      visitor.comment ? `💬 ${visitor.comment}` : '',
      `━━━━━━━━━━━━━━━━━━━━━`,
      `🔗 ICC - ${ville}`
    ].filter(Boolean);
    return lines.join('\n');
  };

  // Partager la fiche contact
  const shareContact = async (visitor) => {
    const text = generateContactText(visitor);
    
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${visitor.firstname} ${visitor.lastname}`,
          text: text
        });
      } catch (error) {
        if (error.name !== 'AbortError') {
          await navigator.clipboard.writeText(text);
          toast.success('Fiche copiée !');
        }
      }
    } else {
      await navigator.clipboard.writeText(text);
      toast.success('Fiche copiée !');
    }
  };

  const loadVisitors = async () => {
    try {
      const response = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/api/bergerie/public/reproduction/${encodeURIComponent(ville)}/${monthNum}`
      );
      if (response.ok) {
        const data = await response.json();
        setVisitors((data.visitors || []).filter(v => !v.tracking_stopped && !v.deleted));
      }
    } catch (error) {
      console.error('Erreur:', error);
      toast.error('Erreur lors du chargement');
    } finally {
      setLoading(false);
    }
  };


  const exportVisitorsPDF = () => {
    const doc = new jsPDF('l', 'mm', 'a4');
    const bergerieName = `Bergerie ${monthNames[monthNum] || monthNum}`;
    
    // Bandeau bleu en haut
    doc.setFillColor(37, 99, 235);
    doc.rect(0, 0, 297, 25, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    doc.text(`${bergerieName} - ${ville}`, 14, 12);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text(`Liste des nouveaux arrivants et nouveaux convertis (${visitors.length})`, 14, 20);
    doc.text(`Export du ${new Date().toLocaleDateString('fr-FR')}`, 250, 12);
    
    const tableData = visitors.map((v, i) => [
      i + 1,
      `${v.firstname || ''} ${v.lastname || ''}`.trim(),
      v.phone || '-',
      (v.types || []).join(', ') || '-',
      v.arrival_channel || '-',
      v.visit_date || '-'
    ]);
    
    doc.autoTable({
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
    
    doc.save(`${bergerieName}_${ville}_${new Date().toISOString().split('T')[0]}.pdf`);
    toast.success('PDF exporté !');
  };

  const handleDeleteVisitor = async (visitorId) => {
    if (!window.confirm('Êtes-vous sûr de vouloir supprimer ce visiteur ?')) return;
    
    try {
      const response = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/api/visitors/public/${visitorId}`,
        { method: 'DELETE' }
      );
      if (response.ok) {
        toast.success('Visiteur supprimé');
        loadVisitors();
      } else {
        toast.error('Erreur lors de la suppression');
      }
    } catch (error) {
      toast.error('Erreur');
    }
  };

  const addBulkRow = () => {
    if (bulkVisitors.length < 40) {
      setBulkVisitors([...bulkVisitors, { 
        firstname: '', lastname: '', phone: '', 
        visit_date: new Date().toISOString().split('T')[0], 
        types: ['Nouveau Arrivant'] 
      }]);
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
    const validVisitors = bulkVisitors.filter(v => v.firstname && v.lastname);
    
    if (validVisitors.length === 0) {
      toast.error('Veuillez remplir au moins un visiteur');
      return;
    }

    try {
      for (const visitor of validVisitors) {
        await fetch(
          `${import.meta.env.VITE_BACKEND_URL}/api/visitors/public`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              ...visitor,
              city: ville,
              assigned_month: `${new Date().getFullYear()}-${monthNum}`,
              arrival_channel: 'Ancien Visiteur'
            })
          }
        );
      }
      
      toast.success(`${validVisitors.length} visiteur(s) ajouté(s)`);
      setIsBulkDialogOpen(false);
      setBulkVisitors([{ firstname: '', lastname: '', phone: '', visit_date: new Date().toISOString().split('T')[0], types: ['Nouveau Arrivant'] }]);
      loadVisitors();
    } catch (error) {
      toast.error('Erreur lors de l\'ajout');
    }
  };

  if (loading) {
    return (
      <PublicBergerieLayout guestContext={guestContext}>
        <div className="flex justify-center items-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
        </div>
      </PublicBergerieLayout>
    );
  }

  return (
    <PublicBergerieLayout guestContext={guestContext}>
      <div className="space-y-6">
        {/* Header - identique à VisitorsPage.jsx */}
        <div className="flex justify-between items-center flex-wrap gap-3">
          <div>
            <h2 className="text-3xl font-bold text-gray-900">Nouveaux Arrivants</h2>
            <p className="text-gray-500 mt-1">Gérez vos nouveaux arrivants et nouveaux convertis</p>
          </div>
          <div className="flex flex-wrap gap-2">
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
                          placeholder="Téléphone"
                          value={visitor.phone}
                          onChange={(e) => updateBulkRow(index, 'phone', e.target.value)}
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
            <Button variant="outline" onClick={exportVisitorsPDF} data-testid="export-pdf-btn">
              <FileDown className="h-4 w-4 mr-2" />
              Exporter PDF
            </Button>
          </div>
        </div>

        {/* Filters - identique à VisitorsPage.jsx */}
        <Card>
          <CardContent className="pt-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>Recherche</Label>
                <div className="relative">
                  <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                  <Input
                    placeholder="Nom ou prénom..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Visitors List - identique à VisitorsPage.jsx avec icône poubelle */}
        <Card>
          <CardHeader>
            <CardTitle>Liste des nouveaux arrivants et nouveaux convertis ({filteredVisitors.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {filteredVisitors.length === 0 ? (
                <p className="text-center text-gray-500 py-8">Aucun nouveaux arrivants et nouveaux convertis trouvé</p>
              ) : (
                filteredVisitors.map((visitor) => (
                  <div
                    key={visitor.id}
                    className="flex justify-between items-center p-4 border rounded-lg hover:bg-gray-50 transition"
                  >
                    <div 
                      className="flex-1 cursor-pointer" 
                      onClick={() => navigate(`/bergerie/visitor/${visitor.id}?ville=${encodeURIComponent(ville)}&month=${monthNum}`)}
                    >
                      <div className="flex items-center gap-2">
                        {visitor.ejp && (
                          <span className="inline-flex items-center justify-center w-10 h-10 rounded-full text-sm font-bold bg-purple-600 text-white shadow-lg flex-shrink-0" title="EJP">
                            EJP
                          </span>
                        )}
                        <p className="font-medium text-lg">{visitor.firstname} {visitor.lastname}</p>
                      </div>
                      <div className="flex flex-wrap gap-2 mt-2">
                        {(visitor.types || [visitor.visitor_type]).filter(Boolean).map((type, idx) => (
                          <span key={idx} className="px-2 py-1 bg-blue-100 text-blue-700 text-xs rounded">
                            {type}
                          </span>
                        ))}
                      </div>
                      <p className="text-sm text-gray-500 mt-1">
                        {visitor.arrival_channel || 'Non défini'} • {visitor.visit_date || '-'}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          openDetailDialog(visitor);
                        }}
                        className="text-indigo-600"
                        title="Voir la fiche"
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          shareContact(visitor);
                        }}
                        className="text-green-600"
                        title="Partager"
                      >
                        <Share2 className="h-4 w-4" />
                      </Button>
                      <Button 
                        variant="ghost" 
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteVisitor(visitor.id);
                        }}
                      >
                        <Trash2 className="h-4 w-4 text-red-500" />
                      </Button>
                    </div>
                  </div>
                ))
              )}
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
            {selectedVisitor && (
              <div className="space-y-4">
                {/* Nom */}
                <div className="text-center border-b pb-4">
                  <h3 className="text-2xl font-bold text-gray-900">
                    {selectedVisitor.firstname} {selectedVisitor.lastname}
                  </h3>
                  {selectedVisitor.ejp && (
                    <span className="inline-block mt-2 px-3 py-1 bg-purple-600 text-white rounded-full text-sm font-bold">
                      EJP
                    </span>
                  )}
                </div>

                {/* Infos */}
                <div className="space-y-3">
                  {selectedVisitor.phone && (
                    <div className="flex items-center gap-3">
                      <span className="text-lg">📱</span>
                      <div>
                        <p className="text-xs text-gray-500">Téléphone</p>
                        <p className="font-medium">{selectedVisitor.phone}</p>
                      </div>
                    </div>
                  )}
                  {selectedVisitor.email && (
                    <div className="flex items-center gap-3">
                      <span className="text-lg">📧</span>
                      <div>
                        <p className="text-xs text-gray-500">Email</p>
                        <p className="font-medium">{selectedVisitor.email}</p>
                      </div>
                    </div>
                  )}
                  {selectedVisitor.age && (
                    <div className="flex items-center gap-3">
                      <span className="text-lg">🎂</span>
                      <div>
                        <p className="text-xs text-gray-500">Âge</p>
                        <p className="font-medium">{selectedVisitor.age} ans</p>
                      </div>
                    </div>
                  )}
                  {(selectedVisitor.date_arrivee || selectedVisitor.visit_date) && (
                    <div className="flex items-center gap-3">
                      <span className="text-lg">📅</span>
                      <div>
                        <p className="text-xs text-gray-500">Date d'arrivée</p>
                        <p className="font-medium">
                          {new Date(selectedVisitor.date_arrivee || selectedVisitor.visit_date).toLocaleDateString('fr-FR')}
                        </p>
                      </div>
                    </div>
                  )}
                  {(selectedVisitor.canal || selectedVisitor.arrival_channel) && (
                    <div className="flex items-center gap-3">
                      <span className="text-lg">📣</span>
                      <div>
                        <p className="text-xs text-gray-500">Canal d'arrivée</p>
                        <p className="font-medium">{selectedVisitor.canal || selectedVisitor.arrival_channel}</p>
                      </div>
                    </div>
                  )}
                  {selectedVisitor.types?.length > 0 && (
                    <div className="flex items-center gap-3">
                      <span className="text-lg">📌</span>
                      <div>
                        <p className="text-xs text-gray-500">Catégories</p>
                        <p className="font-medium">{selectedVisitor.types.join(', ')}</p>
                      </div>
                    </div>
                  )}
                  {selectedVisitor.comment && (
                    <div className="flex items-start gap-3">
                      <span className="text-lg">💬</span>
                      <div>
                        <p className="text-xs text-gray-500">Commentaire</p>
                        <p className="font-medium text-gray-700">{selectedVisitor.comment}</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
            <DialogFooter className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => setDetailDialogOpen(false)}>
                Fermer
              </Button>
              <Button 
                onClick={() => selectedVisitor && shareContact(selectedVisitor)}
                className="bg-indigo-600 hover:bg-indigo-700"
              >
                <Share2 className="h-4 w-4 mr-2" />
                Partager
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </PublicBergerieLayout>
  );
};

export default PublicBergerieVisitorsPage;
