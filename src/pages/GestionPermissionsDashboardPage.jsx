import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { getUsers, updateUser, getUser } from '../utils/api';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Checkbox } from '../components/ui/checkbox';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { 
  Shield, Save, X, Eye, BarChart3, Users, TrendingUp, Calendar, FileText, Download
} from 'lucide-react';
import { toast } from 'sonner';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

// Default dashboard permissions per role
const DEFAULT_PERMISSIONS = {
  superviseur_promos: {
    can_see_kpis: true,
    can_see_visitors_table: true,
    can_see_analytics: true,
    can_see_fidelisation: true,
    can_see_charts: true,
    can_see_referents_list: true,
    can_export_data: true
  },
  superviseur_fi: {
    can_see_kpis: true,
    can_see_secteurs_table: true,
    can_see_fi_table: true,
    can_see_membres_table: true,
    can_see_charts: true,
    can_see_fidelisation_fi: true,
    can_export_data: true
  },
  referent: {
    can_see_own_visitors: true,
    can_see_own_stats: true,
    can_see_own_fidelisation: true,
    can_add_comments: true,
    can_mark_presence: true,
    can_see_charts: false
  },
  accueil: {
    can_see_visitors_list: true,
    can_see_limited_info: true
  },
  promotions: {
    can_see_all_visitors: true,
    can_see_analytics: true,
    can_see_charts: true,
    can_export_data: true
  },
  pilote_fi: {
    can_see_own_fi: true,
    can_see_membres: true,
    can_mark_presences: true,
    can_see_presences_table: true,
    can_add_membres: true
  },
  responsable_secteur: {
    can_see_secteur_fi: true,
    can_see_secteur_stats: true,
    can_see_membres: true
  }
};

const PERMISSION_LABELS = {
  // Promotions
  can_see_kpis: 'Voir les KPIs',
  can_see_visitors_table: 'Voir le tableau des visiteurs',
  can_see_analytics: 'Voir les analytics',
  can_see_fidelisation: 'Voir la fidélisation',
  can_see_charts: 'Voir les graphiques',
  can_see_referents_list: 'Voir la liste des référents',
  can_export_data: 'Exporter les données',
  can_see_own_visitors: 'Voir ses propres visiteurs',
  can_see_own_stats: 'Voir ses propres stats',
  can_see_own_fidelisation: 'Voir sa propre fidélisation',
  can_add_comments: 'Ajouter des commentaires',
  can_mark_presence: 'Marquer les présences',
  can_see_visitors_list: 'Voir la liste des visiteurs',
  can_see_limited_info: 'Vue limitée (lecture seule)',
  can_see_all_visitors: 'Voir tous les visiteurs',
  
  // FI
  can_see_secteurs_table: 'Voir le tableau des secteurs',
  can_see_fi_table: 'Voir le tableau des FI',
  can_see_membres_table: 'Voir le tableau des membres',
  can_see_fidelisation_fi: 'Voir la fidélisation FI',
  can_see_own_fi: 'Voir sa propre FI',
  can_see_membres: 'Voir les membres',
  can_mark_presences: 'Marquer les présences',
  can_see_presences_table: 'Voir le tableau des présences',
  can_add_membres: 'Ajouter des membres',
  can_see_secteur_fi: 'Voir les FI du secteur',
  can_see_secteur_stats: 'Voir les stats du secteur'
};

const GestionPermissionsDashboardPage = () => {
  const navigate = useNavigate();
  const currentUser = getUser();
  
  const [users, setUsers] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [permissions, setPermissions] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Rapport État des lieux
  const [showRapportDialog, setShowRapportDialog] = useState(false);
  const [rapportDateFrom, setRapportDateFrom] = useState('');
  const [rapportDateTo, setRapportDateTo] = useState('');
  const [rapportVille, setRapportVille] = useState('');
  const [rapportCities, setRapportCities] = useState([]);
  const [generatingRapport, setGeneratingRapport] = useState(false);

  useEffect(() => {
    if (!currentUser || !['super_admin', 'pasteur'].includes(currentUser.role)) {
      navigate('/dashboard');
      return;
    }
    loadUsers();
    // eslint-disable-next-line
  }, []);

  const loadUsers = async () => {
    setLoading(true);
    try {
      const data = await getUsers();
      // Exclude super_admin and pasteur from the list
      const filteredUsers = data.filter(u => !['super_admin', 'pasteur'].includes(u.role));
      setUsers(filteredUsers);
    } catch (error) {
      console.error('Error loading users:', error);
      toast.error('Erreur lors du chargement');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectUser = (user) => {
    setSelectedUser(user);
    // Load existing permissions or default
    const existing = user.dashboard_permissions || DEFAULT_PERMISSIONS[user.role] || {};
    setPermissions(existing);
  };

  const handleTogglePermission = (key) => {
    setPermissions(prev => ({
      ...prev,
      [key]: !prev[key]
    }));
  };

  const handleSave = async () => {
    if (!selectedUser) return;
    
    setSaving(true);
    try {
      await updateUser(selectedUser.id, {
        dashboard_permissions: permissions
      });
      
      toast.success('Permissions mises à jour avec succès!');
      
      // Reload users
      await loadUsers();
      setSelectedUser(null);
      setPermissions({});
    } catch (error) {
      console.error('Error saving permissions:', error);
      toast.error('Erreur lors de la sauvegarde');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    if (!selectedUser) return;
    const defaultPerms = DEFAULT_PERMISSIONS[selectedUser.role] || {};
    setPermissions(defaultPerms);
    toast.info('Permissions réinitialisées aux valeurs par défaut');
  };

  const getAvailablePermissions = (role) => {
    const defaults = DEFAULT_PERMISSIONS[role] || {};
    return Object.keys(defaults);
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


  const openRapportDialog = async () => {
    try {
      const res = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/cities`);
      if (res.ok) setRapportCities(await res.json());
    } catch {}
    setRapportVille('');
    setShowRapportDialog(true);
  };

  const generateRapportPDF = async () => {
    if (!rapportVille) { toast.error('Sélectionnez une ville'); return; }
    setGeneratingRapport(true);
    try {
      const token = localStorage.getItem('token');
      let url = `${import.meta.env.VITE_BACKEND_URL}/api/rapport/etat-lieux?ville=${encodeURIComponent(rapportVille)}`;
      if (rapportDateFrom) url += `&date_from=${rapportDateFrom}`;
      if (rapportDateTo) url += `&date_to=${rapportDateTo}`;
      const res = await fetch(url, { headers: { 'Authorization': `Bearer ${token}` } });
      if (!res.ok) { toast.error('Erreur'); return; }
      const data = await res.json();
      
      const doc = new jsPDF('p', 'mm', 'a4');
      const W = 210; const M = 16;
      const purple = [88, 28, 135]; const violet = [139, 92, 246];
      const green = [34, 197, 94]; const blue = [59, 130, 246]; const orange = [249, 115, 22]; const gray = [156, 163, 175];
      let y = 0;
      
      const checkPage = (n) => { if (y + n > 280) { doc.addPage(); y = 15; } };
      const addKPI = (label, val, color, x, w) => { doc.setFillColor(...color); doc.roundedRect(x, y, w, 18, 2, 2, 'F'); doc.setTextColor(255,255,255); doc.setFontSize(16); doc.setFont('helvetica','bold'); doc.text(String(val), x+w/2, y+8, {align:'center'}); doc.setFontSize(7); doc.setFont('helvetica','normal'); doc.text(label, x+w/2, y+14, {align:'center'}); };
      const drawBar = (x, bY, w, mW, color, label, val) => { doc.setFillColor(230,230,230); doc.roundedRect(x, bY, mW, 6, 1, 1, 'F'); if(w>0){doc.setFillColor(...color); doc.roundedRect(x, bY, Math.max(w,2), 6, 1, 1, 'F');} doc.setTextColor(60,60,60); doc.setFontSize(7); doc.text(label, x-2, bY+4.5, {align:'right'}); doc.text(String(val), x+mW+3, bY+4.5); };
      const addSection = (title) => { checkPage(15); doc.setFillColor(...violet); doc.rect(M, y, W-M*2, 9, 'F'); doc.setTextColor(255,255,255); doc.setFontSize(13); doc.setFont('helvetica','bold'); doc.text(title, M+3, y+6.5); doc.setTextColor(0,0,0); doc.setFont('helvetica','normal'); y += 14; };
      
      // Header
      doc.setFillColor(...purple); doc.rect(0,0,W,32,'F'); doc.setTextColor(255,255,255);
      doc.setFontSize(22); doc.setFont('helvetica','bold'); doc.text("Etat des Lieux de l'Eglise", M, 15);
      doc.setFontSize(11); doc.setFont('helvetica','normal'); doc.text(data.ville, M, 24);
      doc.setFontSize(9);
      const period = `${rapportDateFrom ? new Date(rapportDateFrom).toLocaleDateString('fr-FR') : 'Debut'} - ${rapportDateTo ? new Date(rapportDateTo).toLocaleDateString('fr-FR') : "Aujourd'hui"}`;
      doc.text(`Periode: ${period} | Genere le ${new Date().toLocaleDateString('fr-FR')}`, M, 29);
      y = 40;
      
      // 1. Personnes Reçues
      addSection('1. Personnes Recues');
      const total = data.personnes_recues.total;
      const canalEntries = Object.entries(data.personnes_recues.par_canal||{}).sort((a,b)=>b[1]-a[1]);
      addKPI('Total', total, violet, M, 40); addKPI('Canaux', canalEntries.length, blue, M+44, 40);
      y += 24;
      if (canalEntries.length > 0) { checkPage(10+canalEntries.length*10); doc.setFontSize(10); doc.setFont('helvetica','bold'); doc.text("Canaux d'arrivee", M, y); y+=6; const mx=Math.max(...canalEntries.map(e=>e[1])); canalEntries.forEach(([c,v])=>{ drawBar(M+58,y,(v/mx)*90,90,violet,c.substring(0,25),`${v} (${Math.round(v/Math.max(total,1)*100)}%)`); y+=9; }); y+=5; }
      const moisEntries = Object.entries(data.personnes_recues.par_mois||{}).sort();
      if (moisEntries.length > 0) { checkPage(10+moisEntries.length*9); doc.setFontSize(10); doc.setFont('helvetica','bold'); doc.text('Evolution mensuelle', M, y); y+=6; const mx=Math.max(...moisEntries.map(e=>e[1])); moisEntries.forEach(([m,v])=>{ drawBar(M+58,y,(v/mx)*90,90,blue,m,v); y+=9; }); y+=5; }
      
      // 2. Discipolat
      doc.addPage(); y=15;
      addSection('2. Discipolat');
      const ds = data.discipolat.stats; const totalD = ds.confirme+ds.intermediaire+ds.debutant+ds.non_classe;
      addKPI('Familles', data.discipolat.familles, purple, M, 35); addKPI('Membres', data.discipolat.total_membres, blue, M+39, 35);
      addKPI('Confirmes', ds.confirme, green, M+78, 30); addKPI('Interm.', ds.intermediaire, orange, M+112, 30); addKPI('Debut.', ds.debutant, blue, M+146, 30);
      y += 24;
      if (totalD>0) { checkPage(30); doc.setFontSize(10); doc.setFont('helvetica','bold'); doc.text('Repartition statuts', M, y); y+=6; [['Confirmes',ds.confirme,green],['Intermediaires',ds.intermediaire,orange],['Debutants',ds.debutant,blue],['Non classes',ds.non_classe,gray]].forEach(([l,v,c])=>{ drawBar(M+58,y,totalD>0?(v/totalD)*100:0,100,c,l,`${v} (${Math.round(v/totalD*100)}%)`); y+=9; }); y+=8; }
      const famData = (data.discipolat.familles_detail||[]).map(f=>[f.nom,f.responsable||'-',f.groupes,f.membres]);
      if (famData.length>0) { checkPage(20+famData.length*8); autoTable(doc,{startY:y,head:[['Famille','Responsable','Groupes','Membres']],body:famData,margin:{left:M,right:M},styles:{fontSize:8},headStyles:{fillColor:violet}}); y=doc.lastAutoTable.finalY+10; }
      
      // 3. Prières
      checkPage(80); addSection('3. Ministere de la Priere');
      const pr = data.prieres;
      addKPI('Tour (h)', pr.total_tour_heures.toFixed(1), purple, M, 40); addKPI('Chaine (h)', pr.total_chaine_heures.toFixed(1), blue, M+44, 40); addKPI('Total (h)', pr.total_heures.toFixed(1), green, M+88, 40);
      y += 24;
      const prDet = pr.details_mensuels||[];
      if (prDet.length>0) { const mN=['','Jan','Fev','Mar','Avr','Mai','Jun','Jul','Aou','Sep','Oct','Nov','Dec']; checkPage(10+prDet.length*9); doc.setFontSize(10); doc.setFont('helvetica','bold'); doc.text('Heures par mois', M, y); y+=6; const mx=Math.max(...prDet.map(s=>s.total_heures||0),1); prDet.forEach(s=>{ drawBar(M+58,y,((s.total_heures||0)/mx)*90,90,violet,mN[s.mois]||s.mois,`${(s.total_heures||0).toFixed(1)}h`); y+=9; }); y+=8; }
      
      // 4-6
      const fi = data.familles_impact;
      doc.addPage(); y=15; addSection("4. Familles d'Impact");
      addKPI('Total FI', fi.total, green, M, 32); addKPI('Secteurs', fi.secteurs||0, blue, M+36, 32); addKPI('Membres', fi.total_membres||0, purple, M+72, 32); addKPI('Reunions', fi.total_reunions||0, orange, M+108, 32); addKPI('Presences', fi.total_presences||0, violet, M+144, 34);
      y += 24;
      const fiDet = fi.detail||[];
      if (fiDet.length>0) {
        checkPage(10+Math.min(fiDet.length,15)*9); doc.setFontSize(10); doc.setFont('helvetica','bold'); doc.text('Membres par FI', M, y); y+=6;
        const mx=Math.max(...fiDet.map(f=>f.membres),1); fiDet.slice(0,15).forEach(f=>{ checkPage(9); drawBar(M+58,y,(f.membres/mx)*90,90,green,(f.nom||'').substring(0,25),f.membres); y+=9; }); y+=4;
        autoTable(doc,{startY:y,head:[['FI','Secteur','Pilotes','Membres','Reunions','Moy. presents']],body:fiDet.map(f=>[f.nom,f.secteur||'-',f.pilotes,f.membres,f.reunions,f.moyenne_presents]),margin:{left:M,right:M},styles:{fontSize:8},headStyles:{fillColor:green}}); y=doc.lastAutoTable.finalY+10;
      }
      const ev = data.evangelisation;
      doc.addPage(); y=15; addSection('5. Evangelisation');
      addKPI('Sorties', ev.total_sorties, orange, M, 42); addKPI("Gagneurs d'ames", ev.total_gagneurs||0, blue, M+45, 42); addKPI('Evangelisees', ev.total_evangelisees||0, violet, M+90, 42); addKPI('Nlles naissances', ev.total_naissances||0, green, M+135, 43);
      y += 24;
      const taux = ev.total_evangelisees>0 ? Math.round((ev.total_naissances||0)/ev.total_evangelisees*100) : 0;
      doc.setFontSize(9); doc.setTextColor(60,60,60); doc.text(`Taux de nouvelles naissances: ${taux}% des personnes evangelisees`, M, y); y+=8;
      const evMois = Object.entries(ev.par_mois||{});
      if (evMois.length>0) { checkPage(10+evMois.length*9); doc.setFontSize(10); doc.setFont('helvetica','bold'); doc.setTextColor(0,0,0); doc.text('Personnes evangelisees par mois', M, y); y+=6; const mx=Math.max(...evMois.map(e=>e[1].evangelisees),1); evMois.forEach(([m,v])=>{ checkPage(9); drawBar(M+58,y,(v.evangelisees/mx)*90,90,orange,m,`${v.evangelisees} (${v.naissances} NN, ${v.sorties} sorties)`); y+=9; }); y+=5; }
      const evType = Object.entries(ev.par_type||{});
      if (evType.length>0) { checkPage(10+evType.length*9); doc.setFontSize(10); doc.setFont('helvetica','bold'); doc.text('Sorties par type', M, y); y+=6; evType.forEach(([t,v])=>{ drawBar(M+58,y,(v/Math.max(ev.total_sorties,1))*90,90,blue,t,v); y+=9; }); y+=5; }
      const evGrp = ev.par_groupe||[];
      if (evGrp.length>0) { checkPage(30); autoTable(doc,{startY:y,head:[['Groupe / Bergerie','Sorties',"Gagneurs",'Evangelisees','Nlles naissances']],body:evGrp.map(g=>[g.nom,g.sorties,g.gagneurs,g.evangelisees,g.naissances]),margin:{left:M,right:M},styles:{fontSize:8},headStyles:{fillColor:orange}}); y=doc.lastAutoTable.finalY+10; }
      checkPage(40);
      addSection('6. Ministere des Stars'); addKPI('Stars Actifs', data.stars.total_actifs, purple, M, 50); y+=30;
      
      // Footer
      checkPage(20); doc.setDrawColor(200,200,200); doc.line(M,y,W-M,y); y+=6;
      doc.setFontSize(8); doc.setTextColor(150,150,150); doc.text('Impact Centre Chretien - MyChurchApp', W/2, y, {align:'center'});
      
      doc.save(`Etat_Lieux_${data.ville}_${new Date().toISOString().split('T')[0]}.pdf`);
      toast.success('Rapport PDF généré !');
      setShowRapportDialog(false);
    } catch(e) { console.error(e); toast.error('Erreur génération'); }
    finally { setGeneratingRapport(false); }
  };


  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex justify-between items-start flex-wrap gap-3">
          <div>
            <h2 className="text-3xl font-bold text-gray-900">Gestion des Permissions Dashboard</h2>
            <Button onClick={openRapportDialog} variant="outline" className="border-purple-300 text-purple-700 hover:bg-purple-50">
              <Download className="h-4 w-4 mr-2" /> État des lieux (PDF)
            </Button>
            <p className="text-gray-500 mt-1">
              Contrôlez ce que chaque utilisateur peut voir dans son dashboard
            </p>
          </div>
          <Button onClick={() => navigate(-1)} variant="outline">
            Retour
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Liste des utilisateurs */}
          <Card>
            <CardHeader>
              <CardTitle>Sélectionner un Utilisateur</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {users.map((user) => (
                  <div
                    key={user.id}
                    onClick={() => handleSelectUser(user)}
                    className={`p-3 border rounded-lg cursor-pointer hover:bg-gray-50 transition ${
                      selectedUser?.id === user.id ? 'border-indigo-500 bg-indigo-50' : ''
                    }`}
                  >
                    <div className="flex justify-between items-start flex-wrap gap-3">
                      <div>
                        <p className="font-medium">{user.username}</p>
                        <p className="text-sm text-gray-500">
                          Rôle: <span className="font-medium">{user.role}</span>
                        </p>
                        <p className="text-sm text-gray-500">Ville: {user.city}</p>
                      </div>
                      {user.dashboard_permissions && (
                        <Shield className="h-4 w-4 text-indigo-600" />
                      )}
                    </div>
                  </div>
                ))}
              </div>
              
              {users.length === 0 && (
                <p className="text-center text-gray-500 py-8">
                  Aucun utilisateur disponible
                </p>
              )}
            </CardContent>
          </Card>

          {/* Permissions */}
          <Card>
            <CardHeader>
              <CardTitle>
                {selectedUser ? `Permissions - ${selectedUser.username}` : 'Sélectionnez un utilisateur'}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {selectedUser ? (
                <div className="space-y-6">
                  {/* Role info */}
                  <div className="bg-gray-50 p-3 rounded-lg">
                    <p className="text-sm font-medium text-gray-700">
                      Rôle: <span className="text-indigo-600">{selectedUser.role}</span>
                    </p>
                    <p className="text-sm text-gray-500 mt-1">
                      Ville: {selectedUser.city}
                    </p>
                  </div>

                  {/* Permissions checkboxes */}
                  <div className="space-y-3 max-h-64 overflow-y-auto">
                    {getAvailablePermissions(selectedUser.role).map((key) => (
                      <div key={key} className="flex items-center space-x-2">
                        <Checkbox
                          id={key}
                          checked={permissions[key] || false}
                          onCheckedChange={() => handleTogglePermission(key)}
                        />
                        <label
                          htmlFor={key}
                          className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
                        >
                          {PERMISSION_LABELS[key] || key}
                        </label>
                      </div>
                    ))}
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap gap-2">
                    <Button 
                      onClick={handleSave} 
                      disabled={saving}
                      className="flex-1"
                    >
                      <Save className="h-4 w-4 mr-2" />
                      {saving ? 'Sauvegarde...' : 'Sauvegarder'}
                    </Button>
                    <Button 
                      onClick={handleReset} 
                      variant="outline"
                    >
                      Réinitialiser
                    </Button>
                    <Button 
                      onClick={() => {
                        setSelectedUser(null);
                        setPermissions({});
                      }} 
                      variant="outline"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="text-center py-12 text-gray-500">
                  <Eye className="h-12 w-12 mx-auto mb-3 text-gray-400" />
                  <p>Sélectionnez un utilisateur pour gérer ses permissions</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Légende */}
        <Card>
          <CardHeader>
            <CardTitle>Légende des Permissions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
              <div className="space-y-2">
                <h4 className="font-semibold flex items-center">
                  <BarChart3 className="h-4 w-4 mr-2 text-indigo-600" />
                  Promotions
                </h4>
                <ul className="space-y-1 text-gray-600">
                  <li>• Voir les KPIs globaux</li>
                  <li>• Tableau des visiteurs</li>
                  <li>• Analytics et graphiques</li>
                  <li>• Fidélisation</li>
                  <li>• Export des données</li>
                </ul>
              </div>
              
              <div className="space-y-2">
                <h4 className="font-semibold flex items-center">
                  <Users className="h-4 w-4 mr-2 text-green-600" />
                  Familles d'Impact
                </h4>
                <ul className="space-y-1 text-gray-600">
                  <li>• Tableau des secteurs</li>
                  <li>• Tableau des FI</li>
                  <li>• Tableau des membres</li>
                  <li>• Marquer les présences</li>
                  <li>• Fidélisation FI</li>
                </ul>
              </div>
              
              <div className="space-y-2">
                <h4 className="font-semibold flex items-center">
                  <FileText className="h-4 w-4 mr-2 text-orange-600" />
                  Gestion
                </h4>
                <ul className="space-y-1 text-gray-600">
                  <li>• Ajouter des commentaires</li>
                  <li>• Marquer les présences</li>
                  <li>• Ajouter des membres</li>
                  <li>• Voir ses propres stats</li>
                </ul>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Note */}
        <div className="bg-blue-50 p-4 rounded-lg">
          <p className="text-sm text-blue-800">
            <strong>💡 Note:</strong> Les permissions définies ici contrôlent ce que les utilisateurs peuvent voir
            dans leurs dashboards respectifs. Les permissions de base (accès aux pages) restent déterminées par
            leur rôle.
          </p>
        </div>

        {/* Dialog Rapport État des lieux */}
        <Dialog open={showRapportDialog} onOpenChange={setShowRapportDialog}>
          <DialogContent className="max-w-md">
            <DialogHeader><DialogTitle className="flex items-center gap-2"><Download className="h-5 w-5 text-purple-600" /> Rapport État des Lieux</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Ville</Label>
                <Select value={rapportVille} onValueChange={setRapportVille}>
                  <SelectTrigger><SelectValue placeholder="Choisir une ville..." /></SelectTrigger>
                  <SelectContent>{rapportCities.filter(c=>c.name).map(c=><SelectItem key={c.name} value={c.name}>{c.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2"><Label>Date début</Label><Input type="date" value={rapportDateFrom} onChange={e=>setRapportDateFrom(e.target.value)} /></div>
                <div className="space-y-2"><Label>Date fin</Label><Input type="date" value={rapportDateTo} onChange={e=>setRapportDateTo(e.target.value)} /></div>
              </div>
              <Button onClick={generateRapportPDF} disabled={generatingRapport||!rapportVille} className="w-full bg-purple-600 hover:bg-purple-700">
                <Download className="h-4 w-4 mr-2" /> {generatingRapport ? 'Génération...' : 'Générer le PDF'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
};

export default GestionPermissionsDashboardPage;
