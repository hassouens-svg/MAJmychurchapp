import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Checkbox } from '../components/ui/checkbox';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '../components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../components/ui/dialog';
import { toast } from 'sonner';
import { ArrowLeft, Users, Check, Calendar, Target, BarChart3, Copy, ClipboardList, FileDown } from 'lucide-react';
import { formatCityWithCountry } from '../utils/cityUtils';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const API = import.meta.env.VITE_BACKEND_URL;

export default function PresenceCultePage() {
  const navigate = useNavigate();
  const [citiesData, setCitiesData] = useState([]);
  const [selectedCity, setSelectedCity] = useState('');
  const [familles, setFamilles] = useState([]);
  const [faiseurs, setFaiseurs] = useState([]);
  const [selectedFamille, setSelectedFamille] = useState(null);
  const [selectedGroupe, setSelectedGroupe] = useState(null);
  const [membres, setMembres] = useState([]);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [presentIds, setPresentIds] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [presenceHistory, setPresenceHistory] = useState([]);
  const [objectifs, setObjectifs] = useState({});
  const [objectifInput, setObjectifInput] = useState('');
  const [view, setView] = useState('select'); // select, mark, history
  const [historyLevel, setHistoryLevel] = useState('famille'); // famille or groupe
  const [showExportDialog, setShowExportDialog] = useState(false);
  const [exportDateFrom, setExportDateFrom] = useState('');
  const [exportDateTo, setExportDateTo] = useState('');

  // Load cities
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`${API}/api/cities`);
        if (res.ok) setCitiesData(await res.json());
      } catch {}
    })();
  }, []);

  // Load familles when city selected
  useEffect(() => {
    if (!selectedCity) return;
    (async () => {
      setLoading(true);
      try {
        const enc = encodeURIComponent(selectedCity);
        const [famRes, faisRes, objRes] = await Promise.all([
          fetch(`${API}/api/discipolat/familles/${enc}`),
          fetch(`${API}/api/discipolat/faiseurs/${enc}`),
          fetch(`${API}/api/discipolat/objectifs/${enc}`)
        ]);
        if (famRes.ok) setFamilles((await famRes.json()).familles || []);
        if (faisRes.ok) setFaiseurs((await faisRes.json()).faiseurs || []);
        if (objRes.ok) {
          const objData = (await objRes.json()).objectifs || [];
          const map = {};
          objData.forEach(o => {
            const key = o.date 
              ? `${o.groupe_id || o.famille_id}_${o.date}` 
              : (o.groupe_id || o.famille_id);
            map[key] = o.objectif;
          });
          setObjectifs(map);
        }
      } catch {} finally { setLoading(false); }
    })();
  }, [selectedCity]);

  // Load membres when group selected
  useEffect(() => {
    if (!selectedGroupe) return;
    (async () => {
      setLoading(true);
      try {
        // For promotions, load visitors via dedicated endpoint
        if (selectedGroupe.type === 'promotion') {
          const ville = encodeURIComponent(selectedCity);
          const res = await fetch(`${API}/api/discipolat/promotion-membres/${selectedGroupe.id}?ville=${ville}`);
          if (res.ok) {
            const data = await res.json();
            setMembres(data.membres || []);
          } else {
            setMembres([]);
          }
        } else {
          const res = await fetch(`${API}/api/bergeries-disciples/${selectedGroupe.id}/membres`);
          if (res.ok) {
            const data = await res.json();
            setMembres(data.membres || data || []);
          }
        }
        // Load existing presence for this date
        const presRes = await fetch(`${API}/api/discipolat/presences/${selectedGroupe.id}`);
        if (presRes.ok) {
          const presData = await presRes.json();
          const allPres = presData.presences || [];
          setPresenceHistory(allPres);
          const todayPres = allPres.find(p => p.date === selectedDate);
          if (todayPres) setPresentIds(todayPres.present_member_ids || []);
          else setPresentIds([]);
        }
      } catch {} finally { setLoading(false); }
    })();
  }, [selectedGroupe]);

  // Update present IDs when date changes
  useEffect(() => {
    if (!presenceHistory.length) return;
    const dayPres = presenceHistory.find(p => p.date === selectedDate);
    setPresentIds(dayPres ? dayPres.present_member_ids || [] : []);
  }, [selectedDate, presenceHistory]);

  const groupesForFamille = selectedFamille
    ? faiseurs.filter(f => f.famille_disciple_id === selectedFamille.id)
    : [];

  const toggleMember = (id) => {
    setPresentIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const selectAll = () => setPresentIds(membres.map(m => m.id));
  const deselectAll = () => setPresentIds([]);

  const savePresence = async () => {
    if (!selectedGroupe) return;
    setSaving(true);
    try {
      const res = await fetch(`${API}/api/discipolat/presences`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          famille_id: selectedFamille?.id,
          groupe_id: selectedGroupe.id,
          ville: selectedCity,
          date: selectedDate,
          present_member_ids: presentIds
        })
      });
      if (res.ok) {
        toast.success(`Présence enregistrée: ${presentIds.length}/${membres.length}`);
        // Refresh history
        const presRes = await fetch(`${API}/api/discipolat/presences/${selectedGroupe.id}`);
        if (presRes.ok) setPresenceHistory((await presRes.json()).presences || []);
      }
    } catch { toast.error('Erreur'); } finally { setSaving(false); }
  };

  const saveObjectif = async (targetId, isFamille = false, forDate = null) => {
    const val = parseInt(objectifInput);
    if (isNaN(val) || val < 0) { toast.error('Objectif invalide'); return; }
    try {
      await fetch(`${API}/api/discipolat/objectifs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          famille_id: isFamille ? targetId : selectedFamille?.id,
          groupe_id: isFamille ? null : targetId,
          ville: selectedCity,
          objectif: val,
          date: forDate || null
        })
      });
      const key = forDate ? `${targetId}_${forDate}` : targetId;
      setObjectifs(prev => ({ ...prev, [key]: val }));
      toast.success('Objectif enregistré');
      setObjectifInput('');
    } catch { toast.error('Erreur'); }
  };

  const getShareLink = () => {
    return `${window.location.origin}/discipolat/presence`;
  };

  const copyLink = () => {
    navigator.clipboard.writeText(getShareLink());
    toast.success('Lien copié !');
  };

  const exportPresencePDF = async () => {
    if (!selectedFamille) { toast.error('Sélectionnez une famille'); return; }
    try {
      // Load all presence data for the family
      const res = await fetch(`${API}/api/discipolat/presences/famille/${selectedFamille.id}`);
      if (!res.ok) return;
      const data = await res.json();
      let allPresences = data.presences || [];
      
      if (exportDateFrom) allPresences = allPresences.filter(p => p.date >= exportDateFrom);
      if (exportDateTo) allPresences = allPresences.filter(p => p.date <= exportDateTo);
      allPresences.sort((a, b) => a.date.localeCompare(b.date));
      if (allPresences.length === 0) { toast.error('Aucune présence sur cette période'); return; }
      
      const doc = new jsPDF('l', 'mm', 'a4');
      const purple = [88, 28, 135];
      const violet = [139, 92, 246];
      
      // Header
      doc.setFillColor(...purple);
      doc.rect(0, 0, 297, 25, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(16);
      doc.setFont('helvetica', 'bold');
      doc.text(`Présence Culte - ${selectedFamille.nom}`, 14, 12);
      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      const periodStr = exportDateFrom || exportDateTo ? `Du ${exportDateFrom || '...'} au ${exportDateTo || '...'}` : 'Toutes les dates';
      doc.text(`${selectedCity} | ${periodStr}`, 14, 20);
      doc.text(`Exporté le ${new Date().toLocaleDateString('fr-FR')}`, 250, 12);
      
      let y = 30;
      
      // Summary by date
      const dates = [...new Set(allPresences.map(p => p.date))];
      const totalByDate = dates.map(d => {
        const entries = allPresences.filter(p => p.date === d);
        const totalP = entries.reduce((s, e) => s + (e.present_member_ids?.length || 0), 0);
        return [new Date(d).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }), totalP];
      });
      
      doc.setTextColor(0, 0, 0);
      doc.setFontSize(12);
      doc.setFont('helvetica', 'bold');
      doc.text('Résumé par dimanche', 14, y);
      y += 5;
      
      autoTable(doc, {
        startY: y,
        head: [['Date', 'Présents']],
        body: totalByDate,
        margin: { left: 14, right: 14 },
        styles: { fontSize: 9 },
        headStyles: { fillColor: violet },
        columnStyles: { 0: { cellWidth: 60 } }
      });
      y = doc.lastAutoTable.finalY + 10;
      
      // Detail by group per date
      for (const date of dates) {
        if (y > 180) { doc.addPage(); y = 15; }
        const dateEntries = allPresences.filter(p => p.date === date);
        doc.setFillColor(...violet);
        doc.rect(14, y, 269, 7, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(9);
        doc.setFont('helvetica', 'bold');
        doc.text(`${new Date(date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}`, 16, y + 5);
        y += 10;
        
        const rows = dateEntries.map(e => {
          const grp = groupesForFamille.find(g => g.id === e.groupe_id);
          return [grp?.nom || e.groupe_id, (e.present_member_ids?.length || 0)];
        });
        autoTable(doc, {
          startY: y,
          head: [['Groupe', 'Présents']],
          body: rows,
          margin: { left: 14, right: 14 },
          styles: { fontSize: 8 },
          headStyles: { fillColor: [233, 213, 255], textColor: [88, 28, 135] }
        });
        y = doc.lastAutoTable.finalY + 8;
      }
      
      doc.save(`Presence_Culte_${selectedFamille.nom}_${new Date().toISOString().split('T')[0]}.pdf`);
      toast.success('PDF exporté !');
      setShowExportDialog(false);
    } catch (e) { console.error(e); toast.error('Erreur export'); }
  };

  // Load family-level history
  const loadFamilleHistory = async () => {
    if (!selectedFamille) return;
    setLoading(true);
    try {
      const res = await fetch(`${API}/api/discipolat/presences/famille/${selectedFamille.id}`);
      if (res.ok) setPresenceHistory((await res.json()).presences || []);
    } catch {} finally { setLoading(false); }
  };

  // Get unique dates from history, sorted
  const historyDates = [...new Set(presenceHistory.map(p => p.date))].sort().reverse();

  // Compute stats for history view
  const getDateStats = (date) => {
    const entries = presenceHistory.filter(p => p.date === date);
    const totalPresent = entries.reduce((s, e) => s + (e.present_member_ids?.length || 0), 0);
    return totalPresent;
  };

  const totalMembres = historyLevel === 'famille'
    ? groupesForFamille.reduce((s, g) => s + (g.effectif || g.membres_count || 0), 0)
    : membres.length;

  // Get objectif for current context (per-date first, then global fallback)
  const getObjectifForDate = (targetId, date) => {
    return objectifs[`${targetId}_${date}`] ?? objectifs[targetId] ?? null;
  };

  const currentObjectif = selectedGroupe
    ? getObjectifForDate(selectedGroupe.id, selectedDate)
    : selectedFamille
      ? getObjectifForDate(selectedFamille.id, selectedDate)
      : null;

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-purple-50 to-blue-50">
      {/* Header */}
      <div className="bg-gradient-to-r from-indigo-600 to-purple-600 text-white p-4 shadow-lg">
        <div className="max-w-7xl mx-auto flex items-center gap-3">
          <Button variant="ghost" size="icon" className="text-white hover:bg-white/20" onClick={() => {
            if (view === 'history') { setView('select'); return; }
            if (view === 'mark') { setSelectedGroupe(null); setView('select'); return; }
            navigate(-1);
          }}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex-1">
            <h1 className="text-xl font-bold flex items-center gap-2">
              <ClipboardList className="h-5 w-5" />
              Présence Culte Dimanche
            </h1>
            <p className="text-indigo-200 text-xs">Remontée de présence par famille et groupe</p>
          </div>
          <Button variant="ghost" size="sm" className="text-white hover:bg-white/20" onClick={copyLink}>
            <Copy className="h-4 w-4 mr-1" /> Copier lien
          </Button>
        </div>
      </div>

      <div className="max-w-7xl mx-auto p-4 space-y-4">
        {/* City selector */}
        {!selectedCity && (
          <Card>
            <CardContent className="pt-6">
              <Label className="text-base font-semibold mb-3 block">Sélectionnez une ville</Label>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                {citiesData.filter(c => c.name).map(c => (
                  <Button key={c.name} variant="outline" className="justify-start" onClick={() => setSelectedCity(c.name)}>
                    {formatCityWithCountry(c, citiesData)}
                  </Button>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Family selector */}
        {selectedCity && !selectedFamille && view === 'select' && (
          <>
            <div className="flex items-center justify-between flex-wrap gap-3">
              <h2 className="text-lg font-bold">Familles de Disciple - {selectedCity}</h2>
              <Button variant="ghost" size="sm" onClick={() => setSelectedCity('')}>
                Changer de ville
              </Button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {familles.map(f => (
                <Card key={f.id} className="cursor-pointer hover:shadow-md hover:border-indigo-300 transition" 
                  onClick={() => { setSelectedFamille(f); }}
                  data-testid={`famille-card-${f.id}`}>
                  <CardContent className="pt-4 pb-4">
                    <h3 className="font-bold text-indigo-700">{f.nom}</h3>
                    <p className="text-sm text-gray-500">{f.nombre_groupes || 0} groupe(s) - {f.effectif_total || 0} membre(s)</p>
                    {f.responsable && <p className="text-xs text-gray-400">{f.responsable}</p>}
                  </CardContent>
                </Card>
              ))}
            </div>
          </>
        )}

        {/* Group selector + actions */}
        {selectedFamille && !selectedGroupe && view === 'select' && (
          <>
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h2 className="text-lg font-bold">{selectedFamille.nom}</h2>
                <p className="text-sm text-gray-500">{selectedFamille.responsable}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={() => { setSelectedFamille(null); }}>
                  <ArrowLeft className="h-4 w-4 mr-1" /> Familles
                </Button>
                <Button variant="outline" size="sm" onClick={() => { loadFamilleHistory(); setHistoryLevel('famille'); setView('history'); }}>
                  <BarChart3 className="h-4 w-4 mr-1" /> Historique famille
                </Button>
                <Button variant="outline" size="sm" onClick={() => setShowExportDialog(true)} data-testid="export-presence-pdf-btn">
                  <FileDown className="h-4 w-4 mr-1" /> Exporter PDF
                </Button>
              </div>
            </div>

            {/* Objectif famille */}
            <Card className="bg-indigo-50 border-indigo-200">
              <CardContent className="pt-4 pb-4">
                <div className="flex items-center gap-3 flex-wrap">
                  <Target className="h-5 w-5 text-indigo-600" />
                  <span className="font-semibold text-sm">Objectif famille (global):</span>
                  {objectifs[selectedFamille.id] ? (
                    <span className="text-indigo-700 font-bold">{objectifs[selectedFamille.id]} présences</span>
                  ) : (
                    <span className="text-gray-400 text-sm">Non défini</span>
                  )}
                  <div className="flex gap-1 ml-auto">
                    <Input
                      type="number" min="0" placeholder="Objectif"
                      className="w-24 h-8 text-sm"
                      value={objectifInput}
                      onChange={e => setObjectifInput(e.target.value)}
                    />
                    <Button size="sm" className="h-8" onClick={() => saveObjectif(selectedFamille.id, true)}>
                      <Check className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {groupesForFamille.map(g => (
                <Card key={g.id} className="cursor-pointer hover:shadow-md hover:border-green-300 transition"
                  onClick={() => { setSelectedGroupe(g); setView('mark'); }}
                  data-testid={`groupe-card-${g.id}`}>
                  <CardContent className="pt-4 pb-4">
                    <h3 className="font-bold">{g.nom}</h3>
                    <p className="text-sm text-gray-500">{g.effectif || g.membres_count || 0} membre(s)</p>
                    {g.responsable && <p className="text-xs text-gray-400">{g.responsable}</p>}
                    {objectifs[g.id] && (
                      <div className="mt-1 text-xs text-indigo-600">Objectif: {objectifs[g.id]}</div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          </>
        )}

        {/* Mark presence view */}
        {view === 'mark' && selectedGroupe && (
          <>
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h2 className="text-lg font-bold">{selectedGroupe.nom}</h2>
                <p className="text-sm text-gray-500">{selectedFamille?.nom} - {membres.length} membre(s)</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={() => { setSelectedGroupe(null); setView('select'); }}>
                  <ArrowLeft className="h-4 w-4 mr-1" /> Groupes
                </Button>
                <Button variant="outline" size="sm" onClick={() => { setHistoryLevel('groupe'); setView('history'); }}>
                  <BarChart3 className="h-4 w-4 mr-1" /> Historique
                </Button>
              </div>
            </div>

            {/* Date + objectif */}
            <div className="flex gap-3 flex-wrap items-end">
              <div className="space-y-1">
                <Label className="text-xs">Date du culte</Label>
                <Input type="date" value={selectedDate} onChange={e => setSelectedDate(e.target.value)} className="w-44" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Objectif cette semaine</Label>
                <div className="flex gap-1">
                  <Input type="number" min="0" placeholder={currentObjectif || 'Objectif'}
                    className="w-24 h-9 text-sm"
                    value={objectifInput}
                    onChange={e => setObjectifInput(e.target.value)} />
                  <Button size="sm" className="h-9" onClick={() => saveObjectif(selectedGroupe.id, false, selectedDate)}>
                    <Check className="h-3 w-3" />
                  </Button>
                </div>
              </div>
              {currentObjectif && (
                <span className="text-xs text-indigo-600 font-medium pb-2">
                  Objectif: {currentObjectif}
                </span>
              )}
              <div className="flex gap-2 ml-auto">
                <Button variant="outline" size="sm" onClick={selectAll}>Tout cocher</Button>
                <Button variant="outline" size="sm" onClick={deselectAll}>Tout décocher</Button>
              </div>
            </div>

            {/* Stats bar */}
            <Card className="bg-green-50 border-green-200">
              <CardContent className="py-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-semibold text-green-800">
                    {presentIds.length} / {membres.length} présent(s)
                  </span>
                  {currentObjectif && (
                    <span className={`font-bold ${presentIds.length >= currentObjectif ? 'text-green-600' : 'text-orange-600'}`}>
                      Objectif: {presentIds.length}/{currentObjectif} ({Math.round(presentIds.length / currentObjectif * 100)}%)
                    </span>
                  )}
                </div>
                {membres.length > 0 && (
                  <div className="w-full bg-gray-200 rounded-full h-2 mt-2">
                    <div className="bg-green-500 h-2 rounded-full transition-all" style={{ width: `${Math.min(100, (presentIds.length / membres.length) * 100)}%` }} />
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Members list */}
            {loading ? (
              <p className="text-center text-gray-500 py-8">Chargement...</p>
            ) : membres.length === 0 ? (
              <Card><CardContent className="py-8 text-center text-gray-500">Aucun membre trouvé dans ce groupe</CardContent></Card>
            ) : (
              <Card>
                <CardContent className="pt-4 divide-y">
                  {membres.map(m => {
                    const isPresent = presentIds.includes(m.id);
                    const name = `${m.prenom || m.firstname || ''} ${m.nom || m.lastname || ''}`.trim() || m.id;
                    return (
                      <div key={m.id}
                        className={`flex items-center gap-3 py-2.5 px-2 rounded cursor-pointer transition ${isPresent ? 'bg-green-50' : 'hover:bg-gray-50'}`}
                        onClick={() => toggleMember(m.id)}
                        data-testid={`member-${m.id}`}>
                        <Checkbox checked={isPresent} onCheckedChange={() => toggleMember(m.id)} />
                        <span className={`flex-1 text-sm ${isPresent ? 'font-semibold text-green-800' : ''}`}>{name}</span>
                        {isPresent && <Check className="h-4 w-4 text-green-600" />}
                      </div>
                    );
                  })}
                </CardContent>
              </Card>
            )}

            {/* Save button */}
            <Button className="w-full bg-green-600 hover:bg-green-700 text-lg py-6" onClick={savePresence} disabled={saving} data-testid="save-presence-btn">
              {saving ? 'Enregistrement...' : `Enregistrer la présence (${presentIds.length})`}
            </Button>
          </>
        )}

        {/* History view */}
        {view === 'history' && (
          <>
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h2 className="text-lg font-bold">
                Historique - {historyLevel === 'famille' ? selectedFamille?.nom : selectedGroupe?.nom}
              </h2>
              <Button variant="outline" size="sm" onClick={() => setView(selectedGroupe ? 'mark' : 'select')}>
                <ArrowLeft className="h-4 w-4 mr-1" /> Retour
              </Button>
            </div>

            {/* Summary cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <Card className="bg-blue-50 border-blue-200">
                <CardContent className="py-3 text-center">
                  <p className="text-2xl font-bold text-blue-700">{totalMembres}</p>
                  <p className="text-xs text-blue-600">Total membres</p>
                </CardContent>
              </Card>
              <Card className="bg-green-50 border-green-200">
                <CardContent className="py-3 text-center">
                  <p className="text-2xl font-bold text-green-700">{historyDates.length}</p>
                  <p className="text-xs text-green-600">Dimanches enregistrés</p>
                </CardContent>
              </Card>
              {currentObjectif && (
                <Card className="bg-indigo-50 border-indigo-200">
                  <CardContent className="py-3 text-center">
                    <p className="text-2xl font-bold text-indigo-700">{currentObjectif}</p>
                    <p className="text-xs text-indigo-600">Objectif</p>
                  </CardContent>
                </Card>
              )}
              {historyDates.length > 0 && (
                <Card className="bg-purple-50 border-purple-200">
                  <CardContent className="py-3 text-center">
                    <p className="text-2xl font-bold text-purple-700">
                      {Math.round(historyDates.reduce((s, d) => s + getDateStats(d), 0) / historyDates.length)}
                    </p>
                    <p className="text-xs text-purple-600">Moy. présences</p>
                  </CardContent>
                </Card>
              )}
            </div>

            {/* History table */}
            {historyDates.length === 0 ? (
              <Card><CardContent className="py-8 text-center text-gray-500">Aucun historique enregistré</CardContent></Card>
            ) : (
              <Card>
                <CardContent className="pt-4">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b bg-gray-50">
                          <th className="text-left p-2 font-semibold">Date</th>
                          <th className="text-center p-2 font-semibold">Présents</th>
                          <th className="text-center p-2 font-semibold">Total</th>
                          <th className="text-center p-2 font-semibold">%</th>
                          <th className="text-center p-2 font-semibold">Objectif</th>
                          <th className="text-center p-2 font-semibold">Atteinte</th>
                        </tr>
                      </thead>
                      <tbody>
                        {historyDates.map(date => {
                          const present = getDateStats(date);
                          const pct = totalMembres > 0 ? Math.round(present / totalMembres * 100) : 0;
                          const targetId = historyLevel === 'groupe' ? selectedGroupe?.id : selectedFamille?.id;
                          const dateObj = targetId ? getObjectifForDate(targetId, date) : null;
                          const objPct = dateObj ? Math.round(present / dateObj * 100) : null;
                          return (
                            <tr key={date} className="border-b hover:bg-gray-50">
                              <td className="p-2 font-medium">{new Date(date).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })}</td>
                              <td className="p-2 text-center font-bold text-green-700">{present}</td>
                              <td className="p-2 text-center text-gray-500">{totalMembres}</td>
                              <td className="p-2 text-center">
                                <span className={`px-2 py-0.5 rounded text-xs font-semibold ${pct >= 80 ? 'bg-green-100 text-green-800' : pct >= 50 ? 'bg-yellow-100 text-yellow-800' : 'bg-red-100 text-red-800'}`}>
                                  {pct}%
                                </span>
                              </td>
                              <td className="p-2 text-center text-indigo-600">{dateObj || '-'}</td>
                              <td className="p-2 text-center">
                                {objPct !== null ? (
                                  <span className={`px-2 py-0.5 rounded text-xs font-semibold ${objPct >= 100 ? 'bg-green-100 text-green-800' : objPct >= 75 ? 'bg-yellow-100 text-yellow-800' : 'bg-red-100 text-red-800'}`}>
                                    {objPct}%
                                  </span>
                                ) : <span className="text-gray-400">-</span>}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            )}
          </>
        )}
      </div>

      <Dialog open={showExportDialog} onOpenChange={setShowExportDialog}>
        <DialogContent data-testid="export-presence-dialog">
          <DialogHeader>
            <DialogTitle>Exporter les présences en PDF</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-gray-500">Choisissez une date ou une période (laisser vide pour toutes les dates). Pour un seul dimanche, mettez la même date dans les deux champs.</p>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Du</Label>
              <Input type="date" value={exportDateFrom} onChange={e => setExportDateFrom(e.target.value)} data-testid="export-date-from" />
            </div>
            <div>
              <Label>Au</Label>
              <Input type="date" value={exportDateTo} onChange={e => setExportDateTo(e.target.value)} data-testid="export-date-to" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowExportDialog(false)} data-testid="export-cancel-btn">Annuler</Button>
            <Button className="bg-indigo-600 hover:bg-indigo-700" onClick={exportPresencePDF} data-testid="export-confirm-btn">
              <FileDown className="h-4 w-4 mr-1" /> Télécharger
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
