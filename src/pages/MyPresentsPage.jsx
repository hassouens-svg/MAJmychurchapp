import React, { useState, useEffect } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Button } from '../components/ui/button';
import { Card, CardContent } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '../components/ui/select';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from '../components/ui/dialog';
import { toast } from 'sonner';
import { Check, QrCode, Clock, ArrowLeft, Trash2, Lock, History } from 'lucide-react';
import { formatCityWithCountry } from '../utils/cityUtils';

const API = import.meta.env.VITE_BACKEND_URL;

const DEPARTEMENTS = [
  'MLA', 'Accueil', 'Soins pastoraux', 'Régie', 'Sono', 'Sainte cène',
  'Impact junior', 'Navette', 'Prière', 'Protocole', 'Sécurité',
  'Communication', 'Coordination', 'Bergeries', 'Formation', 'Finance',
  'Ministère des femmes (bureau)', 'Ministère des hommes (bureau)',
  'Impact santé', 'Évènementiel/Restauration', 'Modération',
  'EJP-Prière - Intercession', 'EJP-Coordination', 'EJP-MLA',
  'EJP-Sono', 'EJP-Modération', 'EJP-COM', 'EJP-Accueil',
  'EJP-Communion Fraternelle'
];

export default function MyPresentsPage() {
  const [cities, setCities] = useState([]);
  const [selectedCity, setSelectedCity] = useState('');
  const [selectedDept, setSelectedDept] = useState('');
  const [stars, setStars] = useState([]);
  const [selectedStar, setSelectedStar] = useState(null);
  const [loading, setLoading] = useState(false);
  const [badging, setBadging] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [successData, setSuccessData] = useState(null);
  const [view, setView] = useState('qr'); // qr, badge, history
  const [badges, setBadges] = useState([]);
  const [filterDate, setFilterDate] = useState(new Date().toISOString().split('T')[0]);
  const [showDeleteAuth, setShowDeleteAuth] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [adminUser, setAdminUser] = useState('');
  const [adminPass, setAdminPass] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  const publicUrl = `${window.location.origin}/my-presents`;

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`${API}/api/cities`);
        if (res.ok) setCities(await res.json());
      } catch {}
    })();
  }, []);

  // Load stars when city+dept selected
  useEffect(() => {
    if (!selectedCity || !selectedDept) { setStars([]); return; }
    (async () => {
      setLoading(true);
      try {
        const res = await fetch(`${API}/api/stars/public/list?ville=${encodeURIComponent(selectedCity)}&departement=${encodeURIComponent(selectedDept)}`);
        if (res.ok) {
          const data = await res.json();
          setStars(data.stars || []);
        }
      } catch {} finally { setLoading(false); }
    })();
  }, [selectedCity, selectedDept]);

  const handleBadge = async () => {
    if (!selectedStar) return;
    setBadging(true);
    try {
      const res = await fetch(`${API}/api/stars/badge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          star_id: selectedStar.id,
          ville: selectedCity,
          departement: selectedDept
        })
      });
      if (res.ok) {
        const data = await res.json();
        setSuccessData(data);
        setShowSuccess(true);
        toast.success(data.message);
      } else {
        const err = await res.json();
        toast.error(err.detail || 'Erreur');
      }
    } catch { toast.error('Erreur réseau'); }
    finally { setBadging(false); }
  };

  const loadHistory = async () => {
    try {
      let url = `${API}/api/stars/badges?`;
      if (selectedCity) url += `ville=${encodeURIComponent(selectedCity)}&`;
      if (filterDate) url += `date=${filterDate}&`;
      const res = await fetch(url);
      if (res.ok) setBadges((await res.json()).badges || []);
    } catch {}
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      // Login first to get token
      const loginRes = await fetch(`${API}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: adminUser, password: adminPass })
      });
      if (!loginRes.ok) { toast.error('Identifiants incorrects'); return; }
      const { token } = await loginRes.json();

      const delRes = await fetch(`${API}/api/stars/badges/${deleteTarget}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (delRes.ok) {
        toast.success('Badge supprimé');
        setBadges(prev => prev.filter(b => b.id !== deleteTarget));
      } else {
        const err = await delRes.json();
        toast.error(err.detail || 'Erreur');
      }
    } catch { toast.error('Erreur'); }
    finally {
      setShowDeleteAuth(false);
      setDeleteTarget(null);
      setAdminUser('');
      setAdminPass('');
    }
  };

  const resetBadge = () => {
    setShowSuccess(false);
    setSelectedStar(null);
    setSuccessData(null);
    setSearchTerm('');
  };

  const filteredStars = stars.filter(s => {
    if (!searchTerm) return true;
    const full = `${s.prenom} ${s.nom}`.toLowerCase();
    return full.includes(searchTerm.toLowerCase());
  });

  // Group badges by date for history
  const badgesByDate = {};
  badges.forEach(b => {
    if (!badgesByDate[b.date]) badgesByDate[b.date] = [];
    badgesByDate[b.date].push(b);
  });

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-purple-50 to-blue-50">
      {/* Header */}
      <div className="bg-gradient-to-r from-indigo-700 to-purple-700 text-white p-4 shadow-lg">
        <div className="max-w-3xl mx-auto flex items-center gap-3">
          <a href="/" className="text-white hover:bg-white/20 p-2 rounded-lg">
            <ArrowLeft className="h-5 w-5" />
          </a>
          <div className="flex-1">
            <h1 className="text-xl font-bold flex items-center gap-2">
              <QrCode className="h-5 w-5" />
              My Presents
            </h1>
            <p className="text-indigo-200 text-xs">Badgeage Ministère des Stars</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="ghost" size="sm"
              className={`text-white hover:bg-white/20 ${view === 'qr' ? 'bg-white/20' : ''}`}
              onClick={() => setView('qr')}>
              <QrCode className="h-4 w-4 mr-1" /> QR
            </Button>
            <Button variant="ghost" size="sm"
              className={`text-white hover:bg-white/20 ${view === 'badge' ? 'bg-white/20' : ''}`}
              onClick={() => setView('badge')}>
              <Check className="h-4 w-4 mr-1" /> Badger
            </Button>
            <Button variant="ghost" size="sm"
              className={`text-white hover:bg-white/20 ${view === 'history' ? 'bg-white/20' : ''}`}
              onClick={() => { setView('history'); loadHistory(); }}>
              <History className="h-4 w-4 mr-1" /> Historique
            </Button>
          </div>
        </div>
      </div>

      <div className="max-w-3xl mx-auto p-4 space-y-4">

        {/* QR CODE VIEW */}
        {view === 'qr' && (
          <div className="text-center space-y-6 py-8">
            <h2 className="text-2xl font-bold text-gray-800">Scannez pour badger votre présence</h2>
            <p className="text-gray-500">Ministère des Stars - Impact Centre Chrétien</p>
            <Card className="inline-block mx-auto shadow-xl">
              <CardContent className="p-8">
                <QRCodeSVG
                  value={publicUrl}
                  size={280}
                  bgColor="#ffffff"
                  fgColor="#000000"
                  level="H"
                  includeMargin
                  data-testid="qr-code"
                />
              </CardContent>
            </Card>
            <p className="text-sm text-gray-400 break-all">{publicUrl}</p>
            <Button onClick={() => setView('badge')} className="bg-indigo-600 hover:bg-indigo-700 text-lg px-8 py-6" data-testid="go-badge-btn">
              Badger ma présence
            </Button>
          </div>
        )}

        {/* BADGE VIEW */}
        {view === 'badge' && !showSuccess && (
          <>
            {/* Step 1: City */}
            <Card>
              <CardContent className="pt-4 space-y-3">
                <Label className="font-semibold">1. Sélectionnez votre ville</Label>
                <Select value={selectedCity} onValueChange={v => { setSelectedCity(v); setSelectedDept(''); setSelectedStar(null); setSearchTerm(''); }}>
                  <SelectTrigger data-testid="city-select">
                    <SelectValue placeholder="Choisir une ville..." />
                  </SelectTrigger>
                  <SelectContent>
                    {cities.filter(c => c.name).map(c => (
                      <SelectItem key={c.name} value={c.name}>
                        {formatCityWithCountry(c, cities)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </CardContent>
            </Card>

            {/* Step 2: Department */}
            {selectedCity && (
              <Card>
                <CardContent className="pt-4 space-y-3">
                  <Label className="font-semibold">2. Sélectionnez votre département</Label>
                  <Select value={selectedDept} onValueChange={v => { setSelectedDept(v); setSelectedStar(null); setSearchTerm(''); }}>
                    <SelectTrigger data-testid="dept-select">
                      <SelectValue placeholder="Choisir un département..." />
                    </SelectTrigger>
                    <SelectContent>
                      {DEPARTEMENTS.map(d => (
                        <SelectItem key={d} value={d}>{d}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </CardContent>
              </Card>
            )}

            {/* Step 3: Select star */}
            {selectedDept && (
              <Card>
                <CardContent className="pt-4 space-y-3">
                  <Label className="font-semibold">3. Sélectionnez votre nom</Label>
                  <Input
                    placeholder="Rechercher..."
                    value={searchTerm}
                    onChange={e => setSearchTerm(e.target.value)}
                    data-testid="search-star"
                  />
                  {loading ? (
                    <p className="text-center text-gray-500 py-4">Chargement...</p>
                  ) : filteredStars.length === 0 ? (
                    <p className="text-center text-gray-400 py-4">Aucun star trouvé pour ce département</p>
                  ) : (
                    <div className="max-h-64 overflow-y-auto divide-y">
                      {filteredStars.map(s => (
                        <div
                          key={s.id}
                          className={`flex items-center gap-3 py-3 px-2 cursor-pointer rounded transition ${selectedStar?.id === s.id ? 'bg-indigo-100 font-semibold' : 'hover:bg-gray-50'}`}
                          onClick={() => setSelectedStar(s)}
                          data-testid={`star-${s.id}`}
                        >
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${selectedStar?.id === s.id ? 'bg-indigo-600 text-white' : 'bg-gray-200 text-gray-600'}`}>
                            {s.prenom?.[0]}{s.nom?.[0]}
                          </div>
                          <span>{s.prenom} {s.nom}</span>
                          {selectedStar?.id === s.id && <Check className="h-4 w-4 text-indigo-600 ml-auto" />}
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Validate */}
            {selectedStar && (
              <Button
                className="w-full bg-green-600 hover:bg-green-700 text-lg py-6"
                onClick={handleBadge}
                disabled={badging}
                data-testid="validate-badge-btn"
              >
                {badging ? 'Enregistrement...' : `Valider ma présence - ${selectedStar.prenom} ${selectedStar.nom}`}
              </Button>
            )}
          </>
        )}

        {/* SUCCESS VIEW */}
        {view === 'badge' && showSuccess && (
          <div className="text-center space-y-6 py-12">
            <div className="w-24 h-24 mx-auto bg-green-100 rounded-full flex items-center justify-center">
              <Check className="h-12 w-12 text-green-600" />
            </div>
            <h2 className="text-2xl font-bold text-green-700">Présence enregistrée !</h2>
            <Card className="bg-green-50 border-green-200">
              <CardContent className="pt-4 space-y-2">
                <p className="text-lg font-semibold">{successData?.message}</p>
                <div className="flex items-center justify-center gap-2 text-gray-600">
                  <Clock className="h-4 w-4" />
                  <span>{successData?.date} à {successData?.heure}</span>
                </div>
              </CardContent>
            </Card>
            <Button onClick={resetBadge} className="bg-indigo-600 hover:bg-indigo-700 px-8" data-testid="badge-again-btn">
              Nouveau badgeage
            </Button>
          </div>
        )}

        {/* HISTORY VIEW */}
        {view === 'history' && (
          <>
            <div className="flex gap-3 flex-wrap items-end">
              <div className="space-y-1 flex-1">
                <Label className="text-xs">Ville</Label>
                <Select value={selectedCity} onValueChange={v => { setSelectedCity(v); }}>
                  <SelectTrigger>
                    <SelectValue placeholder="Toutes les villes" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Toutes</SelectItem>
                    {cities.filter(c => c.name).map(c => (
                      <SelectItem key={c.name} value={c.name}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Date</Label>
                <Input type="date" value={filterDate} onChange={e => setFilterDate(e.target.value)} className="w-40" />
              </div>
              <Button onClick={loadHistory} size="sm">Filtrer</Button>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 gap-3">
              <Card className="bg-indigo-50 border-indigo-200">
                <CardContent className="py-3 text-center">
                  <p className="text-3xl font-bold text-indigo-700">{badges.length}</p>
                  <p className="text-xs text-indigo-600">Badges enregistrés</p>
                </CardContent>
              </Card>
              <Card className="bg-green-50 border-green-200">
                <CardContent className="py-3 text-center">
                  <p className="text-3xl font-bold text-green-700">{new Set(badges.map(b => b.star_id)).size}</p>
                  <p className="text-xs text-green-600">Stars uniques</p>
                </CardContent>
              </Card>
            </div>

            {/* Badge list */}
            {badges.length === 0 ? (
              <Card><CardContent className="py-8 text-center text-gray-400">Aucun badge pour cette date</CardContent></Card>
            ) : (
              <Card>
                <CardContent className="pt-4">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b bg-gray-50">
                          <th className="text-left p-2">Nom</th>
                          <th className="text-left p-2">Département</th>
                          <th className="text-center p-2">Heure</th>
                          <th className="text-center p-2">Date</th>
                          <th className="text-center p-2 w-10"></th>
                        </tr>
                      </thead>
                      <tbody>
                        {badges.map(b => (
                          <tr key={b.id} className="border-b hover:bg-gray-50">
                            <td className="p-2 font-medium">{b.star_prenom} {b.star_nom}</td>
                            <td className="p-2 text-gray-600">{b.departement}</td>
                            <td className="p-2 text-center font-mono">{b.heure}</td>
                            <td className="p-2 text-center text-gray-500">{b.date}</td>
                            <td className="p-2 text-center">
                              <Button variant="ghost" size="sm" className="text-red-400 hover:text-red-600 h-7 w-7 p-0"
                                onClick={() => { setDeleteTarget(b.id); setShowDeleteAuth(true); }}>
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            )}
          </>
        )}
      </div>

      {/* Delete auth dialog */}
      <Dialog open={showDeleteAuth} onOpenChange={setShowDeleteAuth}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Lock className="h-5 w-5 text-red-600" />
              Authentification Super Admin
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-sm text-gray-600">Seul le super admin peut supprimer un badge.</p>
            <div className="space-y-2">
              <Label>Identifiant</Label>
              <Input value={adminUser} onChange={e => setAdminUser(e.target.value)} placeholder="Username" data-testid="admin-user" />
            </div>
            <div className="space-y-2">
              <Label>Mot de passe</Label>
              <Input type="password" value={adminPass} onChange={e => setAdminPass(e.target.value)} placeholder="Mot de passe" data-testid="admin-pass" />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button onClick={handleDelete} className="flex-1 bg-red-600 hover:bg-red-700" data-testid="confirm-delete-btn">
                Confirmer la suppression
              </Button>
              <Button variant="outline" onClick={() => { setShowDeleteAuth(false); setDeleteTarget(null); }}>
                Annuler
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
