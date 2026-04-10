import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapContainer, TileLayer, Marker, Popup, Circle, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Custom marker icons with animation
const createCustomIcon = (color, symbol) => {
  return L.divIcon({
    className: 'custom-marker',
    html: `
      <div class="marker-wrapper">
        <div class="marker-pulse" style="background: ${color}"></div>
        <div class="marker-pin" style="background: ${color};">
          <span class="marker-symbol">${symbol}</span>
        </div>
      </div>
    `,
    iconSize: [36, 36],
    iconAnchor: [18, 36],
    popupAnchor: [0, -36]
  });
};

const icons = {
  police: createCustomIcon('#1e40af', '🚓'),
  lawyer: createCustomIcon('#7c3aed', '⚖️'),
  firm: createCustomIcon('#059669', '🏢')
};

// Map controller with click handler
function MapController({ center, zoom, onMapClick }) {
  const map = useMap();
  
  useMapEvents({
    click: (e) => {
      if (onMapClick) {
        onMapClick(e.latlng);
      }
    }
  });
  
  useEffect(() => {
    if (center) {
      map.flyTo(center, zoom, { duration: 1.5 });
    }
  }, [center, zoom, map]);
  
  return null;
}

// Calculate distance
function calculateDistance(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return (R * c).toFixed(2);
}

export default function LawMap() {
  const navigate = useNavigate();
  const [userLocation, setUserLocation] = useState(null);
  const [mapCenter, setMapCenter] = useState([11.0168, 76.9558]); // Coimbatore
  const [zoom, setZoom] = useState(13);
  const [places, setPlaces] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [radius, setRadius] = useState(5000);
  const [searchQuery, setSearchQuery] = useState('');
  const [filters, setFilters] = useState({
    police: true,
    lawyer: true,
    firm: true
  });
  const [selectedPlace, setSelectedPlace] = useState(null);
  const [showRadius, setShowRadius] = useState(true);
  const [sortBy, setSortBy] = useState('distance');
  const [viewMode, setViewMode] = useState('map'); // 'map' or 'list'
  const [hoveredPlace, setHoveredPlace] = useState(null);
  const [panelCollapsed, setPanelCollapsed] = useState(false);
  const mapRef = useRef(null);

  // Add CSS animations
  useEffect(() => {
    const style = document.createElement('style');
    style.textContent = `
      @keyframes spin {
        0% { transform: rotate(0deg); }
        100% { transform: rotate(360deg); }
      }
      
      @keyframes pulse {
        0%, 100% { transform: scale(1); opacity: 1; }
        50% { transform: scale(1.5); opacity: 0; }
      }
      
      @keyframes slideIn {
        from { transform: translateX(-100%); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
      }
      
      @keyframes fadeIn {
        from { opacity: 0; transform: translateY(10px); }
        to { opacity: 1; transform: translateY(0); }
      }
      
      @keyframes bounce {
        0%, 100% { transform: translateY(0); }
        50% { transform: translateY(-5px); }
      }
      
      .marker-wrapper {
        position: relative;
        width: 36px;
        height: 36px;
      }
      
      .marker-pulse {
        position: absolute;
        width: 36px;
        height: 36px;
        border-radius: 50%;
        opacity: 0.6;
        animation: pulse 2s infinite;
      }
      
      .marker-pin {
        position: absolute;
        width: 36px;
        height: 36px;
        border-radius: 50% 50% 50% 0;
        transform: rotate(-45deg);
        border: 3px solid white;
        box-shadow: 0 4px 12px rgba(0,0,0,0.3);
        display: flex;
        align-items: center;
        justify-content: center;
        transition: transform 0.3s;
      }
      
      .marker-pin:hover {
        transform: rotate(-45deg) scale(1.1);
      }
      
      .marker-symbol {
        transform: rotate(45deg);
        font-size: 18px;
      }
      
      .list-item {
        animation: fadeIn 0.3s ease-out;
      }
      
      .control-panel {
        animation: slideIn 0.5s ease-out;
      }
      
      @media (max-width: 768px) {
        .control-panel {
          width: 100% !important;
          max-height: 50vh;
        }
      }
    `;
    document.head.appendChild(style);
    return () => document.head.removeChild(style);
  }, []);

  // Get user location
  useEffect(() => {
    if (navigator.geolocation) {
      setLoading(true);
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const loc = [position.coords.latitude, position.coords.longitude];
          setUserLocation(loc);
          setMapCenter(loc);
          setError(null);
          setLoading(false);
        },
        (err) => {
          setError('Location access denied. Using default location.');
          setLoading(false);
        }
      );
    }
  }, []);

  // Fetch places
  useEffect(() => {
    if (!mapCenter) return;

    const fetchPlaces = async () => {
      setLoading(true);
      setError(null);
      
      try {
        const [lat, lon] = mapCenter;
        const query = `
          [out:json][timeout:25];
          (
            node["amenity"="police"](around:${radius},${lat},${lon});
            way["amenity"="police"](around:${radius},${lat},${lon});
            node["office"="lawyer"](around:${radius},${lat},${lon});
            way["office"="lawyer"](around:${radius},${lat},${lon});
            node["office"="law_firm"](around:${radius},${lat},${lon});
            way["office"="law_firm"](around:${radius},${lat},${lon});
          );
          out center;
        `;

        const response = await fetch('https://overpass-api.de/api/interpreter', {
          method: 'POST',
          body: query
        });

        if (!response.ok) throw new Error('Failed to fetch places');

        const data = await response.json();
        
        const processedPlaces = data.elements.map(element => {
          const latCoord = element.lat || element.center?.lat;
          const lonCoord = element.lon || element.center?.lon;
          
          let category = 'lawyer';
          if (element.tags?.amenity === 'police') category = 'police';
          else if (element.tags?.office === 'law_firm') category = 'firm';
          
          const distance = userLocation 
            ? calculateDistance(userLocation[0], userLocation[1], latCoord, lonCoord)
            : null;

          return {
            id: element.id,
            name: element.tags?.name || `${category.charAt(0).toUpperCase() + category.slice(1)} Location`,
            category,
            lat: latCoord,
            lon: lonCoord,
            address: element.tags?.['addr:street'] 
              ? `${element.tags['addr:street']}${element.tags['addr:housenumber'] ? ' ' + element.tags['addr:housenumber'] : ''}`
              : element.tags?.['addr:city'] || 'Address not available',
            phone: element.tags?.phone || element.tags?.['contact:phone'] || null,
            website: element.tags?.website || element.tags?.['contact:website'] || null,
            distance,
            email: element.tags?.email || element.tags?.['contact:email'] || null,
            opening_hours: element.tags?.opening_hours || null
          };
        });

        setPlaces(processedPlaces);
      } catch (err) {
        setError('Failed to load nearby places. Please try again.');
      } finally {
        setLoading(false);
      }
    };

    fetchPlaces();
  }, [mapCenter, radius, userLocation]);

  // Handle search with animation
  const handleSearch = async () => {
    if (!searchQuery.trim()) return;
    
    setLoading(true);
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchQuery)}`
      );
      const data = await response.json();
      
      if (data && data.length > 0) {
        const { lat, lon } = data[0];
        setMapCenter([parseFloat(lat), parseFloat(lon)]);
        setZoom(14);
        setError(null);
      } else {
        setError('Location not found');
        setTimeout(() => setError(null), 3000);
      }
    } catch (err) {
      setError('Search failed. Please try again.');
      setTimeout(() => setError(null), 3000);
    } finally {
      setLoading(false);
    }
  };

  const recenterToUser = () => {
    if (userLocation) {
      setMapCenter(userLocation);
      setZoom(14);
    } else {
      setError('Location not available. Please enable location access.');
      setTimeout(() => setError(null), 3000);
    }
  };

  const callEmergency = () => {
    if (window.confirm('Call emergency services (100)?')) {
      window.location.href = 'tel:100';
    }
  };

  // Filter and sort places
  const filteredPlaces = places
    .filter(place => filters[place.category])
    .sort((a, b) => {
      if (sortBy === 'distance') return (a.distance || 999) - (b.distance || 999);
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      return 0;
    });

  // Handle map click
  const handleMapClick = (latlng) => {
    setMapCenter([latlng.lat, latlng.lng]);
  };

  // Fly to location
  const flyToPlace = (place) => {
    setMapCenter([place.lat, place.lon]);
    setZoom(16);
    setSelectedPlace(place);
  };

  return (
    <div style={styles.container}>
      {/* Collapsible Control Panel */}
      <div 
        className="control-panel"
        style={{
          ...styles.controlPanel,
          width: panelCollapsed ? '60px' : '380px',
          transition: 'width 0.3s ease'
        }}
      >
        {/* Collapse Button */}
        <button
          onClick={() => setPanelCollapsed(!panelCollapsed)}
          style={styles.collapseButton}
        >
          {panelCollapsed ? '→' : '←'}
        </button>

        {!panelCollapsed && (
          <>
            <div style={styles.header}>
              <div style={styles.headerTop}>
                <button onClick={() => navigate('/')} style={styles.homeButton}>
                  🏠 Home
                </button>
              </div>
              <h1 style={styles.title}>⚖️ LawMap</h1>
              <p style={styles.subtitle}>Interactive Legal Services Locator</p>
            </div>

            {/* View Mode Toggle */}
            <div style={styles.viewToggle}>
              <button
                onClick={() => setViewMode('map')}
                style={{
                  ...styles.viewButton,
                  ...(viewMode === 'map' ? styles.viewButtonActive : {})
                }}
              >
                🗺️ Map
              </button>
              <button
                onClick={() => setViewMode('list')}
                style={{
                  ...styles.viewButton,
                  ...(viewMode === 'list' ? styles.viewButtonActive : {})
                }}
              >
                📋 List
              </button>
            </div>

            {/* Search */}
            <div style={styles.searchContainer}>
              <input
                type="text"
                placeholder="Search location..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
                style={styles.searchInput}
              />
              <button onClick={handleSearch} style={styles.searchButton}>
                🔍
              </button>
            </div>

            {/* Filters */}
            <div style={styles.filtersContainer}>
              <h3 style={styles.filterTitle}>Filter Categories</h3>
              <div style={styles.filterButtons}>
                {Object.entries({police: '🚓 Police', lawyer: '⚖️ Lawyers', firm: '🏢 Law Firms'}).map(([key, label]) => (
                  <button
                    key={key}
                    onClick={() => setFilters({...filters, [key]: !filters[key]})}
                    style={{
                      ...styles.filterButton,
                      ...(filters[key] ? styles.filterActive : {}),
                      transform: filters[key] ? 'scale(1.02)' : 'scale(1)'
                    }}
                  >
                    {label}
                    <span style={styles.filterCount}>
                      {places.filter(p => p.category === key).length}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Radius */}
            <div style={styles.radiusContainer}>
              <div style={styles.radiusHeader}>
                <h3 style={styles.filterTitle}>Search Radius</h3>
                <label style={styles.checkboxLabel}>
                  <input
                    type="checkbox"
                    checked={showRadius}
                    onChange={(e) => setShowRadius(e.target.checked)}
                    style={styles.checkbox}
                  />
                  Show circle
                </label>
              </div>
              <div style={styles.radiusButtons}>
                {[2000, 5000, 10000].map(r => (
                  <button
                    key={r}
                    onClick={() => setRadius(r)}
                    style={{
                      ...styles.radiusButton,
                      ...(radius === r ? styles.radiusActive : {})
                    }}
                  >
                    {r / 1000}km
                  </button>
                ))}
              </div>
            </div>

            {/* Sort */}
            <div style={styles.sortContainer}>
              <h3 style={styles.filterTitle}>Sort By</h3>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                style={styles.select}
              >
                <option value="distance">Distance</option>
                <option value="name">Name</option>
              </select>
            </div>

            {/* Quick Actions */}
            <div style={styles.actionsContainer}>
              <button onClick={recenterToUser} style={styles.actionButton}>
                📍 My Location
              </button>
              <button onClick={callEmergency} style={styles.emergencyButton}>
                🚨 Emergency Call
              </button>
            </div>

            {/* List View */}
            {viewMode === 'list' && (
              <div style={styles.listView}>
                <h3 style={styles.filterTitle}>
                  {filteredPlaces.length} Location{filteredPlaces.length !== 1 ? 's' : ''}
                </h3>
                <div style={styles.listScroll}>
                  {filteredPlaces.map((place, index) => (
                    <div
                      key={place.id}
                      className="list-item"
                      onClick={() => flyToPlace(place)}
                      onMouseEnter={() => setHoveredPlace(place.id)}
                      onMouseLeave={() => setHoveredPlace(null)}
                      style={{
                        ...styles.listItem,
                        ...(hoveredPlace === place.id ? styles.listItemHover : {}),
                        animationDelay: `${index * 0.05}s`
                      }}
                    >
                      <div style={styles.listItemHeader}>
                        <span style={styles.listItemIcon}>
                          {place.category === 'police' ? '🚓' : 
                           place.category === 'lawyer' ? '⚖️' : '🏢'}
                        </span>
                        <div style={{flex: 1}}>
                          <div style={styles.listItemName}>{place.name}</div>
                          <div style={styles.listItemAddress}>{place.address}</div>
                        </div>
                      </div>
                      {place.distance && (
                        <div style={styles.listItemDistance}>
                          📏 {place.distance} km
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Stats */}
            <div style={styles.stats}>
              <div style={styles.statItem}>
                <div style={styles.statValue}>{filteredPlaces.length}</div>
                <div style={styles.statLabel}>Locations</div>
              </div>
              <div style={styles.statItem}>
                <div style={styles.statValue}>{radius / 1000}km</div>
                <div style={styles.statLabel}>Radius</div>
              </div>
              <div style={styles.statItem}>
                <div style={styles.statValue}>
                  {Object.values(filters).filter(Boolean).length}
                </div>
                <div style={styles.statLabel}>Active Filters</div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Map */}
      <div style={styles.mapContainer}>
        {error && (
          <div style={styles.errorBanner}>
            ⚠️ {error}
          </div>
        )}
        
        <MapContainer
          center={mapCenter}
          zoom={zoom}
          style={styles.map}
          zoomControl={true}
          ref={mapRef}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          
          <MapController center={mapCenter} zoom={zoom} onMapClick={handleMapClick} />

          {/* Radius circle */}
          {showRadius && mapCenter && (
            <Circle
              center={mapCenter}
              radius={radius}
              pathOptions={{
                color: '#3b82f6',
                fillColor: '#3b82f6',
                fillOpacity: 0.1,
                weight: 2
              }}
            />
          )}

          {/* User location */}
          {userLocation && (
            <Marker 
              position={userLocation}
              icon={L.divIcon({
                className: 'user-marker',
                html: `
                  <div style="position: relative;">
                    <div style="
                      background: #ef4444;
                      width: 24px;
                      height: 24px;
                      border-radius: 50%;
                      border: 4px solid white;
                      box-shadow: 0 3px 10px rgba(239, 68, 68, 0.5);
                      animation: pulse 2s infinite;
                    "></div>
                  </div>
                `,
                iconSize: [24, 24],
                iconAnchor: [12, 12]
              })}
            >
              <Popup>
                <div style={styles.popup}>
                  <h3 style={styles.popupTitle}>📍 You Are Here</h3>
                  <p style={{margin: '8px 0 0 0', fontSize: '12px', color: '#64748b'}}>
                    Your current location
                  </p>
                </div>
              </Popup>
            </Marker>
          )}

          {/* Place markers */}
          {filteredPlaces.map(place => (
            <Marker
              key={place.id}
              position={[place.lat, place.lon]}
              icon={icons[place.category]}
              eventHandlers={{
                click: () => setSelectedPlace(place),
                mouseover: () => setHoveredPlace(place.id),
                mouseout: () => setHoveredPlace(null)
              }}
            >
              <Popup>
                <div style={styles.popup}>
                  <h3 style={styles.popupTitle}>{place.name}</h3>
                  <div style={styles.popupBadge}>
                    {place.category === 'police' ? '🚓 Police Station' :
                     place.category === 'lawyer' ? '⚖️ Lawyer' : '🏢 Law Firm'}
                  </div>
                  
                  <div style={styles.popupInfo}>
                    <p><strong>📍 Address:</strong><br/>{place.address}</p>
                    {place.phone && (
                      <p><strong>📞 Phone:</strong><br/>
                        <a href={`tel:${place.phone}`} style={styles.popupLink}>
                          {place.phone}
                        </a>
                      </p>
                    )}
                    {place.email && (
                      <p><strong>✉️ Email:</strong><br/>
                        <a href={`mailto:${place.email}`} style={styles.popupLink}>
                          {place.email}
                        </a>
                      </p>
                    )}
                    {place.website && (
                      <p><strong>🌐 Website:</strong><br/>
                        <a href={place.website} target="_blank" rel="noopener noreferrer" style={styles.popupLink}>
                          Visit Website
                        </a>
                      </p>
                    )}
                    {place.opening_hours && (
                      <p><strong>🕒 Hours:</strong><br/>{place.opening_hours}</p>
                    )}
                    {place.distance && (
                      <p><strong>📏 Distance:</strong> {place.distance} km away</p>
                    )}
                  </div>
                  
                  <div style={styles.popupActions}>
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lon}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={styles.popupButton}
                    >
                      🧭 Get Directions
                    </a>
                    {place.category === 'police' && (
                      <button onClick={callEmergency} style={{...styles.popupButton, background: '#ef4444'}}>
                        🚨 Emergency Call
                      </button>
                    )}
                  </div>
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>

        {loading && (
          <div style={styles.loadingOverlay}>
            <div style={styles.loader}></div>
            <p style={styles.loadingText}>Loading locations...</p>
          </div>
        )}
      </div>
    </div>
  );
}

const styles = {
  container: {
    display: 'flex',
    height: '100vh',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    background: '#0f172a',
    color: '#e2e8f0',
  },
  controlPanel: {
    position: 'relative',
    background: 'linear-gradient(180deg, #1e293b 0%, #0f172a 100%)',
    padding: '24px',
    overflowY: 'auto',
    boxShadow: '4px 0 24px rgba(0,0,0,0.3)',
    zIndex: 1000,
  },
  collapseButton: {
    position: 'absolute',
    top: '20px',
    right: '10px',
    width: '32px',
    height: '32px',
    border: 'none',
    borderRadius: '8px',
    background: '#334155',
    color: '#e2e8f0',
    cursor: 'pointer',
    fontSize: '16px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    transition: 'all 0.3s',
    zIndex: 10,
  },
  header: {
    marginBottom: '24px',
    textAlign: 'center',
  },
  headerTop: {
    display: 'flex',
    justifyContent: 'center',
    marginBottom: '16px',
  },
  homeButton: {
    padding: '10px 20px',
    border: '2px solid #334155',
    borderRadius: '10px',
    background: 'linear-gradient(135deg, #1e293b 0%, #334155 100%)',
    color: '#e2e8f0',
    cursor: 'pointer',
    fontSize: '14px',
    fontWeight: '600',
    transition: 'all 0.3s',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  },
  title: {
    fontSize: '28px',
    fontWeight: '700',
    margin: '0 0 8px 0',
    background: 'linear-gradient(135deg, #3b82f6 0%, #8b5cf6 100%)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent',
  },
  subtitle: {
    margin: 0,
    color: '#94a3b8',
    fontSize: '13px',
  },
  viewToggle: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '8px',
    marginBottom: '20px',
  },
  viewButton: {
    padding: '10px',
    border: '2px solid #334155',
    borderRadius: '10px',
    background: '#1e293b',
    color: '#94a3b8',
    cursor: 'pointer',
    fontSize: '13px',
    fontWeight: '500',
    transition: 'all 0.3s',
  },
  viewButtonActive: {
    background: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
    color: 'white',
    borderColor: '#3b82f6',
  },
  searchContainer: {
    display: 'flex',
    gap: '8px',
    marginBottom: '24px',
  },
  searchInput: {
    flex: 1,
    padding: '12px 16px',
    border: '2px solid #334155',
    borderRadius: '12px',
    background: '#1e293b',
    color: '#e2e8f0',
    fontSize: '14px',
    outline: 'none',
    transition: 'all 0.3s',
  },
  searchButton: {
    padding: '12px 20px',
    border: 'none',
    borderRadius: '12px',
    background: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
    color: 'white',
    cursor: 'pointer',
    fontSize: '16px',
    transition: 'transform 0.2s',
  },
  filtersContainer: {
    marginBottom: '24px',
  },
  filterTitle: {
    fontSize: '13px',
    fontWeight: '600',
    marginBottom: '12px',
    color: '#cbd5e1',
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
  },
  filterButtons: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  filterButton: {
    padding: '12px 16px',
    border: '2px solid #334155',
    borderRadius: '12px',
    background: '#1e293b',
    color: '#94a3b8',
    cursor: 'pointer',
    fontSize: '14px',
    fontWeight: '500',
    transition: 'all 0.3s',
    textAlign: 'left',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  filterActive: {
    background: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
    color: 'white',
    borderColor: '#3b82f6',
  },
  filterCount: {
    background: 'rgba(255,255,255,0.2)',
    padding: '2px 8px',
    borderRadius: '12px',
    fontSize: '12px',
    fontWeight: '600',
  },
  radiusContainer: {
    marginBottom: '24px',
  },
  radiusHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '12px',
  },
  checkboxLabel: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    fontSize: '12px',
    color: '#94a3b8',
    cursor: 'pointer',
  },
  checkbox: {
    cursor: 'pointer',
  },
  radiusButtons: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: '8px',
  },
  radiusButton: {
    padding: '10px',
    border: '2px solid #334155',
    borderRadius: '8px',
    background: '#1e293b',
    color: '#94a3b8',
    cursor: 'pointer',
    fontSize: '13px',
    fontWeight: '500',
    transition: 'all 0.3s',
  },
  radiusActive: {
    background: '#8b5cf6',
    color: 'white',
    borderColor: '#8b5cf6',
  },
  sortContainer: {
    marginBottom: '24px',
  },
  select: {
    width: '100%',
    padding: '12px',
    border: '2px solid #334155',
    borderRadius: '10px',
    background: '#1e293b',
    color: '#e2e8f0',
    fontSize: '14px',
    cursor: 'pointer',
    outline: 'none',
  },
  actionsContainer: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    marginBottom: '24px',
  },
  actionButton: {
    padding: '14px',
    border: 'none',
    borderRadius: '12px',
    background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
    color: 'white',
    cursor: 'pointer',
    fontSize: '14px',
    fontWeight: '600',
    transition: 'all 0.3s',
  },
  emergencyButton: {
    padding: '14px',
    border: 'none',
    borderRadius: '12px',
    background: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)',
    color: 'white',
    cursor: 'pointer',
    fontSize: '14px',
    fontWeight: '600',
    transition: 'all 0.3s',
    animation: 'bounce 2s infinite',
  },
  listView: {
    marginBottom: '24px',
  },
  listScroll: {
    maxHeight: '300px',
    overflowY: 'auto',
  },
  listItem: {
    background: '#1e293b',
    padding: '14px',
    borderRadius: '12px',
    marginBottom: '10px',
    cursor: 'pointer',
    border: '2px solid transparent',
    transition: 'all 0.3s',
  },
  listItemHover: {
    background: '#334155',
    borderColor: '#3b82f6',
    transform: 'translateX(4px)',
  },
  listItemHeader: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: '12px',
  },
  listItemIcon: {
    fontSize: '24px',
  },
  listItemName: {
    fontSize: '14px',
    fontWeight: '600',
    color: '#e2e8f0',
    marginBottom: '4px',
  },
  listItemAddress: {
    fontSize: '12px',
    color: '#94a3b8',
  },
  listItemDistance: {
    fontSize: '12px',
    color: '#3b82f6',
    marginTop: '8px',
    fontWeight: '500',
  },
  stats: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: '12px',
    background: 'rgba(59, 130, 246, 0.1)',
    borderRadius: '12px',
    padding: '16px',
  },
  statItem: {
    textAlign: 'center',
  },
  statValue: {
    fontSize: '20px',
    fontWeight: '700',
    color: '#3b82f6',
    marginBottom: '4px',
  },
  statLabel: {
    fontSize: '11px',
    color: '#94a3b8',
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
  },
  mapContainer: {
    flex: 1,
    position: 'relative',
  },
  map: {
    width: '100%',
    height: '100%',
  },
  errorBanner: {
    position: 'absolute',
    top: '20px',
    left: '50%',
    transform: 'translateX(-50%)',
    background: '#ef4444',
    color: 'white',
    padding: '12px 24px',
    borderRadius: '8px',
    zIndex: 1000,
    boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
    fontSize: '14px',
    fontWeight: '500',
    animation: 'fadeIn 0.3s',
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    background: 'rgba(15, 23, 42, 0.8)',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '16px',
    zIndex: 1001,
  },
  loader: {
    width: '50px',
    height: '50px',
    border: '5px solid #334155',
    borderTop: '5px solid #3b82f6',
    borderRadius: '50%',
    animation: 'spin 1s linear infinite',
  },
  loadingText: {
    color: '#e2e8f0',
    fontSize: '14px',
    fontWeight: '500',
  },
  popup: {
    minWidth: '280px',
    maxWidth: '320px',
  },
  popupTitle: {
    margin: '0 0 8px 0',
    fontSize: '16px',
    fontWeight: '700',
    color: '#1e293b',
  },
  popupBadge: {
    display: 'inline-block',
    padding: '6px 12px',
    background: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
    color: 'white',
    borderRadius: '8px',
    fontSize: '12px',
    fontWeight: '600',
    marginBottom: '16px',
  },
  popupInfo: {
    fontSize: '13px',
    lineHeight: '1.6',
    color: '#475569',
  },
  popupLink: {
    color: '#3b82f6',
    textDecoration: 'none',
    fontWeight: '500',
    transition: 'color 0.2s',
  },
  popupActions: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    marginTop: '16px',
  },
  popupButton: {
    padding: '10px 16px',
    border: 'none',
    borderRadius: '8px',
    background: '#10b981',
    color: 'white',
    cursor: 'pointer',
    fontSize: '13px',
    fontWeight: '600',
    textAlign: 'center',
    textDecoration: 'none',
    display: 'block',
    transition: 'all 0.2s',
  },
}