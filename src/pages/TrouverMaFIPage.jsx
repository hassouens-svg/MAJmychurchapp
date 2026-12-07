import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { MapPin, Navigation, ArrowLeft, ExternalLink } from 'lucide-react';
import { toast } from 'sonner';

// Fix Leaflet default icon issue
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

// Fonction pour ouvrir Google Maps / Plans
const openInMaps = (adresse) => {
  const encodedAddress = encodeURIComponent(adresse);
  window.open(`https://maps.google.com/maps?q=${encodedAddress}`, '_blank');
};

const TrouverMaFIPage = () => {
  const navigate = useNavigate();
  const [userAddress, setUserAddress] = useState('');
  const [loading, setLoading] = useState(false);
  const [fisWithCoords, setFisWithCoords] = useState([]);
  const [userCoords, setUserCoords] = useState(null);
  const [nearestFIs, setNearestFIs] = useState([]);

  // Fonction pour géocoder une adresse avec Nominatim
  const geocodeAddress = async (address) => {
    try {
      // Ajouter countrycodes=fr pour améliorer la recherche en France
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address)}&countrycodes=fr&limit=5`,
        {
          headers: {
            'User-Agent': 'ChurchApp/1.0'
          }
        }
      );
      const data = await response.json();
      
      if (data && data.length > 0) {
        // Prendre le premier résultat qui correspond le mieux
        return {
          lat: parseFloat(data[0].lat),
          lon: parseFloat(data[0].lon),
          display_name: data[0].display_name
        };
      }
      return null;
    } catch (error) {
      console.log('Error in TrouverMaFIPage.geocodeAddress');
      console.error('Erreur géocodage:', error);
      return null;
    }
  };

  // Calculer la distance entre deux points (formule Haversine)
  const calculateDistance = (lat1, lon1, lat2, lon2) => {
    const R = 6371; // Rayon de la Terre en km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = 
      Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
      Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
  };

  const handleSearch = async () => {
    if (!userAddress.trim()) {
      toast.error('Veuillez entrer votre adresse');
      return;
    }

    setLoading(true);
    
    try {
      // 1. Géocoder l'adresse utilisateur
      toast.info('Recherche de votre position...');
      
      // Essayer d'abord l'adresse telle quelle
      let userGeo = await geocodeAddress(userAddress);
      
      // Si pas trouvé et semble être juste code postal + ville, essayer avec ", France"
      if (!userGeo && /^\d{5}\s+\w+/.test(userAddress.trim())) {
        console.log('Tentative avec France ajouté...');
        userGeo = await geocodeAddress(userAddress + ', France');
      }
      
      if (!userGeo) {
        toast.error('Adresse introuvable. Veuillez entrer une adresse complète (numéro + rue + code postal + ville)');
        setLoading(false);
        return;
      }
      
      setUserCoords(userGeo);
      
      // 2. Récupérer toutes les FI avec coordonnées depuis le nouvel endpoint enrichi
      const backendUrl = import.meta.env.VITE_BACKEND_URL;
      const response = await fetch(`${backendUrl}/api/fi-module/carte`);
      const result = await response.json();
      let fis = result.familles || [];
      
      if (fis.length === 0) {
        toast.warning('Aucune Famille d\'Impact enregistrée');
        setLoading(false);
        return;
      }
      
      // 3. Extraire la ville de l'adresse recherchée depuis display_name
      // Exemple display_name: "Place de la République, Besançon, Doubs, Bourgogne-Franche-Comté, France"
      const displayParts = userGeo.display_name?.split(',').map(s => s.trim().toLowerCase()) || [];
      const searchTermLower = userAddress.toLowerCase().trim();
      
      // Liste des villes où nous avons des FI
      const villesAvecFI = [...new Set(fis.map(fi => fi.ville?.toLowerCase()).filter(Boolean))];
      
      // Chercher si l'utilisateur a recherché une ville où nous avons des FI
      let matchedCity = null;
      
      // D'abord, vérifier si le terme de recherche correspond exactement à une ville
      for (const villeDisponible of villesAvecFI) {
        if (searchTermLower.includes(villeDisponible) || 
            displayParts.some(part => part.includes(villeDisponible))) {
          matchedCity = fis.find(fi => fi.ville?.toLowerCase() === villeDisponible)?.ville;
          break;
        }
      }
      
      // 4. Filtrer les FI par ville
      let filteredFIs = fis;
      if (matchedCity) {
        // Si on a trouvé une ville correspondante, filtrer
        filteredFIs = fis.filter(fi => fi.ville?.toLowerCase() === matchedCity.toLowerCase());
        toast.info(`Recherche dans ${matchedCity}...`);
      } else {
        // Si pas de correspondance, chercher dans un rayon de 30km maximum
        const MAX_DISTANCE_KM = 30;
        filteredFIs = [];
        
        for (const fi of fis) {
          if (fi.latitude && fi.longitude) {
            const distance = calculateDistance(
              userGeo.lat, userGeo.lon,
              fi.latitude, fi.longitude
            );
            if (distance <= MAX_DISTANCE_KM) {
              filteredFIs.push({...fi, distance});
            }
          }
        }
        
        if (filteredFIs.length === 0) {
          // Extraire le nom de la ville recherchée pour le message
          const searchedCityName = displayParts[1] || displayParts[0] || userAddress;
          toast.warning(`Aucune Famille d'Impact trouvée à proximité de ${searchedCityName.charAt(0).toUpperCase() + searchedCityName.slice(1)}`);
          setFisWithCoords([]);
          setNearestFIs([]);
          setLoading(false);
          return;
        }
      }
      
      // 5. Les FI ont déjà leurs coordonnées - calculer les distances si pas déjà fait
      const fisWithDistance = filteredFIs.map(fi => {
        if (fi.distance !== undefined) return fi;
        
        const distance = (fi.latitude && fi.longitude) 
          ? calculateDistance(userGeo.lat, userGeo.lon, fi.latitude, fi.longitude)
          : 999;
        
        return {
          ...fi,
          lat: fi.latitude,
          lon: fi.longitude,
          distance: distance
        };
      });
      
      // 6. Trier par distance
      fisWithDistance.sort((a, b) => a.distance - b.distance);
      
      // 7. Afficher les FI de la ville
      setFisWithCoords(fisWithDistance);
      setNearestFIs(fisWithDistance);
      
      toast.success(`${fisWithDistance.length} Famille(s) d'Impact trouvée(s)${matchedCity ? ` à ${matchedCity}` : ''} !`);
      
    } catch (error) {
      console.log('Error in TrouverMaFIPage.handleSearch');
      console.error('Erreur:', error);
      toast.error('Erreur lors de la recherche');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Trouver ma Famille d'Impact</h1>
            <p className="text-gray-600 mt-1">Localisez la FI la plus proche de chez vous</p>
          </div>
          <Button onClick={() => navigate('/login')} variant="outline">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Retour
          </Button>
        </div>

        {/* Search Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <MapPin className="h-5 w-5" />
              <span>Entrez votre adresse</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Adresse complète</Label>
                <Input
                  placeholder="Ex: 10 Rue de la Paix, 21000 Dijon"
                  value={userAddress}
                  onChange={(e) => setUserAddress(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
                />
                <p className="text-xs text-gray-500">
                  Saisissez: numéro + rue + code postal + ville
                </p>
              </div>
              <Button 
                onClick={handleSearch} 
                disabled={loading}
                className="w-full bg-indigo-600 hover:bg-indigo-700"
              >
                <Navigation className="h-4 w-4 mr-2" />
                {loading ? 'Recherche en cours...' : 'Trouver les FI proches'}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Results */}
        {nearestFIs.length > 0 && (
          <>
            {/* List of all FIs */}
            <Card>
              <CardHeader>
                <CardTitle>📍 Toutes les Familles d'Impact ({nearestFIs.length})</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3 max-h-96 overflow-y-auto">
                  {nearestFIs.map((fi, index) => (
                    <div 
                      key={fi.id} 
                      className="p-4 border rounded-lg hover:bg-gray-50 transition-colors"
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center space-x-2">
                            <span className="flex items-center justify-center w-8 h-8 rounded-full bg-indigo-600 text-white font-bold text-sm">
                              {index + 1}
                            </span>
                            <div>
                              <h3 className="font-semibold text-lg">{fi.nom}</h3>
                              <button 
                                onClick={() => openInMaps(fi.adresse)}
                                className="text-sm text-indigo-600 hover:text-indigo-800 flex items-center gap-1 underline"
                              >
                                {fi.adresse}
                                <ExternalLink className="h-3 w-3" />
                              </button>
                              <p className="text-sm text-gray-500">{fi.ville}</p>
                            </div>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-2xl font-bold text-indigo-600">
                            {fi.distance.toFixed(1)} km
                          </p>
                          <p className="text-xs text-gray-500">de chez vous</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Map */}
            <Card>
              <CardHeader>
                <CardTitle>🗺️ Carte interactive</CardTitle>
              </CardHeader>
              <CardContent>
                <div style={{ height: '500px', width: '100%' }}>
                  <MapContainer
                    center={userCoords ? [userCoords.lat, userCoords.lon] : [47.3220, 5.0415]}
                    zoom={12}
                    style={{ height: '100%', width: '100%' }}
                  >
                    <TileLayer
                      attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                      url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    />
                    
                    {/* User location marker */}
                    {userCoords && (
                      <Marker 
                        position={[userCoords.lat, userCoords.lon]}
                        icon={L.divIcon({
                          className: 'custom-marker',
                          html: '<div style="background-color: #ef4444; width: 30px; height: 30px; border-radius: 50%; border: 3px solid white; box-shadow: 0 2px 5px rgba(0,0,0,0.3);"></div>',
                          iconSize: [30, 30]
                        })}
                      >
                        <Popup>
                          <strong>Votre position</strong>
                          <br />
                          {userAddress}
                        </Popup>
                      </Marker>
                    )}
                    
                    {/* FI markers */}
                    {fisWithCoords.map((fi) => (
                      <Marker 
                        key={fi.id} 
                        position={[fi.lat, fi.lon]}
                        icon={L.divIcon({
                          className: 'custom-marker',
                          html: '<div style="font-size: 32px; text-shadow: 2px 2px 4px rgba(0,0,0,0.3);">🏠</div>',
                          iconSize: [32, 32],
                          iconAnchor: [16, 32]
                        })}
                      >
                        <Popup maxWidth={250}>
                          <div style={{padding: '8px'}}>
                            <h3 style={{fontWeight: 'bold', fontSize: '16px', marginBottom: '8px', color: '#4f46e5'}}>
                              {fi.nom}
                            </h3>
                            
                            {/* Photos en miniature */}
                            {fi.photos && fi.photos.length > 0 && (
                              <div style={{marginBottom: '8px', display: 'flex', gap: '4px', overflowX: 'auto'}}>
                                {fi.photos.slice(0, 3).map((photo, idx) => (
                                  <img 
                                    key={idx}
                                    src={photo} 
                                    alt={`Photo ${idx + 1}`}
                                    style={{width: '60px', height: '45px', objectFit: 'cover', borderRadius: '4px'}}
                                  />
                                ))}
                              </div>
                            )}
                            
                            <div style={{marginBottom: '6px'}}>
                              <strong>📍 Adresse :</strong><br />
                              <a 
                                href={`https://maps.google.com/maps?q=${encodeURIComponent(fi.adresse)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                style={{color: '#4f46e5', textDecoration: 'underline'}}
                              >
                                {fi.adresse} ↗
                              </a>
                            </div>
                            
                            {/* Pilotes */}
                            {fi.pilotes && fi.pilotes.length > 0 && (
                              <div style={{marginBottom: '6px'}}>
                                <strong>👤 Pilote(s) :</strong><br />
                                {fi.pilotes.map((p, idx) => (
                                  <div key={idx}>
                                    {p.prenom} {p.nom}
                                    {p.telephone && (
                                      <a href={`tel:${p.telephone}`} style={{marginLeft: '8px', color: '#4f46e5'}}>
                                        📞 {p.telephone}
                                      </a>
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}
                            
                            {/* Horaires */}
                            {fi.horaires && (
                              <div style={{marginBottom: '6px'}}>
                                <strong>🕐 Horaires :</strong><br />
                                {fi.horaires}
                              </div>
                            )}
                            
                            {/* Tranche d'âge */}
                            {fi.tranche_age && (
                              <div style={{marginBottom: '6px'}}>
                                <strong>👥 Tranche d'âge :</strong><br />
                                {fi.tranche_age}
                              </div>
                            )}
                            
                            {/* Nombre de membres */}
                            {fi.membres_count > 0 && (
                              <div style={{marginBottom: '6px'}}>
                                <strong>👪 Membres :</strong> {fi.membres_count}
                              </div>
                            )}
                            
                            <div style={{marginTop: '8px', paddingTop: '8px', borderTop: '1px solid #e5e7eb'}}>
                              <span style={{color: '#4f46e5', fontWeight: 600}}>
                                📏 À {fi.distance.toFixed(1)} km
                              </span>
                            </div>
                          </div>
                        </Popup>
                      </Marker>
                    ))}
                  </MapContainer>
                </div>
                <div className="mt-4 flex items-center justify-center space-x-6 text-sm">
                  <div className="flex items-center space-x-2">
                    <div className="w-5 h-5 rounded-full bg-red-500 border-2 border-white"></div>
                    <span>Votre position</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <span className="text-2xl">🏠</span>
                    <span>Familles d'Impact (cliquez pour voir les détails)</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </div>
  );
};

export default TrouverMaFIPage;
