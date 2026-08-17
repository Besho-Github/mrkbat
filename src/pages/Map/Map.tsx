import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { Map as LeafletMap } from 'leaflet';
import { tripAPI, vehicleAPI } from '../../services/api';

interface Vehicle {
  id: string;
  plate_number: string;
  model?: string;
}

interface Trip {
  id: string;
  vehicle_id: string;
  status: 'scheduled' | 'in-progress' | 'completed' | 'cancelled' | string;
  start_location: string;
  end_location: string | null;
  start_time: string;
  end_time: string | null;
  purpose?: string;
}

const MapPage: React.FC = () => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const leafletRef = useRef<typeof import('leaflet') | null>(null);
  const markerRef = useRef<any | null>(null);
  const mapInitializingRef = useRef(false);

  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [loading, setLoading] = useState(true);

  const [searchText, setSearchText] = useState('');
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const debounceTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (mapInitializingRef.current || mapRef.current || !mapContainerRef.current) return;
    let cancelled = false;
    mapInitializingRef.current = true;

    (async () => {
      try {
        await import('leaflet/dist/leaflet.css');
        const L = await import('leaflet');

        if (cancelled || !mapContainerRef.current || mapRef.current) return;

        leafletRef.current = L;
        const container = mapContainerRef.current;
        const map = L.map(container, {
          center: [30.0444, 31.2357],
          zoom: 11,
          preferCanvas: true,
          zoomAnimation: false,
          markerZoomAnimation: false,
          fadeAnimation: true,
          attributionControl: false,
        } as any);

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '',
        }).addTo(map);

        mapRef.current = map;
        window.setTimeout(() => map.invalidateSize(), 0);
      } catch (error) {
        console.error('Failed to initialize map', error);
      } finally {
        mapInitializingRef.current = false;
      }
    })();

    return () => {
      cancelled = true;
      mapInitializingRef.current = false;
      if (markerRef.current) {
        markerRef.current.remove();
        markerRef.current = null;
      }
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        window.clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [vehiclesData, tripsData] = await Promise.all([
          vehicleAPI.getAll(),
          tripAPI.getAll(),
        ]);
        setVehicles(vehiclesData || []);
        setTrips(tripsData || []);
      } catch (error) {
        console.error('Failed to load vehicles or trips', error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const activeTripByVehicleId = useMemo(() => {
    const nowTs = Date.now();
    const isActive = (t: Trip) => {
      const startTs = new Date(t.start_time).getTime();
      const noEnd = !t.end_time;
      if (!noEnd) return false;
      if (t.status === 'in-progress') return true;
      // اعتبر المجدولة نشطة إذا حان وقتها ولم تُغلق
      if (t.status === 'scheduled' && startTs <= nowTs) return true;
      // أي حالات أخرى غير ملغاة بلا end_time تعتبر نشطة احتياطيًا
      return t.status !== 'cancelled';
    };

    const map: Record<string, Trip | undefined> = {};
    for (const trip of trips) {
      if (!isActive(trip)) continue;
      const current = map[trip.vehicle_id];
      if (!current) {
        map[trip.vehicle_id] = trip;
      } else {
        const currentStart = new Date(current.start_time).getTime();
        const candidateStart = new Date(trip.start_time).getTime();
        if (candidateStart > currentStart) {
          map[trip.vehicle_id] = trip;
        }
      }
    }
    return map;
  }, [trips]);

  const placeMarker = (lat: number, lon: number, popupText?: string) => {
    if (!mapRef.current || !leafletRef.current) return;
    const L = leafletRef.current;
    if (markerRef.current) {
      markerRef.current.remove();
    }
    markerRef.current = L.circleMarker([lat, lon], {
      radius: 8,
      color: '#1f2937',
      weight: 2,
      fillColor: '#111827',
      fillOpacity: 0.9,
    }).addTo(mapRef.current);
    if (popupText) {
      markerRef.current.bindPopup(popupText).openPopup();
    }
    mapRef.current.setView([lat, lon], 15);
  };

  const geocodeAddress = async (address: string): Promise<{ lat: number; lon: number; display_name: string } | null> => {
    if (!address) return null;
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address)}&addressdetails=1&limit=1`;
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'HY2A-VehicleMap/1.0 (contact@example.com)',
        },
      });
      const data = await response.json();
      if (Array.isArray(data) && data.length > 0) {
        const item = data[0];
        return { lat: parseFloat(item.lat), lon: parseFloat(item.lon), display_name: item.display_name };
      }
      return null;
    } catch (e) {
      console.error('Geocode failed', e);
      return null;
    }
  };

  const handleVehicleClick = async (vehicle: Vehicle) => {
    const activeTrip = activeTripByVehicleId[vehicle.id];
    if (!activeTrip || !activeTrip.end_location) return;
    const result = await geocodeAddress(activeTrip.end_location);
    if (result) {
      placeMarker(result.lat, result.lon, `${vehicle.plate_number} — ${activeTrip.end_location}`);
    }
  };

  const handleSearchChange = (value: string) => {
    setSearchText(value);
    if (debounceTimerRef.current) {
      window.clearTimeout(debounceTimerRef.current);
    }
    if (value.trim().length < 2) {
      setSuggestions([]);
      return;
    }
    debounceTimerRef.current = window.setTimeout(async () => {
      try {
        const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(value)}&addressdetails=1&limit=5`;
        const response = await fetch(url, {
          headers: { 'User-Agent': 'HY2A-VehicleMap/1.0 (contact@example.com)' },
        });
        const data = await response.json();
        setSuggestions(Array.isArray(data) ? data : []);
      } catch (e) {
        console.error('Autocomplete failed', e);
      }
    }, 400);
  };

  const handleSuggestionSelect = (place: any) => {
    setSearchText(place.display_name || '');
    setSuggestions([]);
    const lat = parseFloat(place.lat);
    const lon = parseFloat(place.lon);
    placeMarker(lat, lon, place.display_name);
  };

  return (
    <div className="space-y-4 animate-fade-in">
      <div className="flex items-center justify-between mb-2">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">الخريطة</h1>
      </div>

      <div className="relative card-bg rounded-lg shadow border-0 dark:border-0">
        {/* Search Bar */}
        <div className="absolute z-[1000] left-1/2 -translate-x-1/2 top-3 w-[92%] sm:w-[480px]">
          <div className="flex gap-2 items-center bg-white dark:bg-[#0f0f0f] border border-gray-200 dark:border-[#1f1f1f] rounded-xl px-2 py-2 shadow">
            <input
              className="flex-1 bg-transparent outline-none px-2 text-sm"
              placeholder="اكتب عنوان المكان..."
              value={searchText}
              onChange={(e) => handleSearchChange(e.target.value)}
            />
            <button
              className="px-3 py-1.5 rounded-md bg-black text-white text-sm"
              onClick={() => handleSearchChange(searchText)}
            >
              بحث
            </button>
          </div>
          {suggestions.length > 0 && (
            <div className="mt-1 max-h-60 overflow-y-auto bg-white dark:bg-[#0f0f0f] border border-gray-200 dark:border-[#1f1f1f] rounded-md shadow">
              {suggestions.map((place: any, idx: number) => (
                <div
                  key={idx}
                  className="px-3 py-2 text-sm cursor-pointer hover:bg-gray-100 dark:hover:bg-[#1f1f1f]"
                  onClick={() => handleSuggestionSelect(place)}
                >
                  {place.display_name}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-5">
          {/* Map */}
          <div className="lg:col-span-4">
            <div ref={mapContainerRef} className="w-full h-[70vh] lg:h-[78vh]" />
          </div>
          {/* Vehicles Panel */}
          <div className="lg:col-span-1 border-t lg:border-t-0 lg:border-r border-gray-200 dark:border-[#1f1f1f] h-[40vh] lg:h-[78vh] overflow-y-auto">
            <div className="p-3">
              <div className="text-sm font-semibold mb-2">جميع المركبات</div>
              {!loading && vehicles.length === 0 && (
                <div className="text-xs text-gray-500 dark:text-gray-400">لا توجد مركبات</div>
              )}
              {loading && (
                <div className="space-y-2">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div key={i} className="h-10 rounded-md bg-gray-100 dark:bg-[#141414] animate-pulse" />
                  ))}
                </div>
              )}
              <ul className="space-y-2 mt-2">
                {(vehicles.slice(0, 200)).map((vehicle) => {
                  const activeTrip = activeTripByVehicleId[vehicle.id];
                  return (
                    <li key={vehicle.id}>
                      <button
                        className={`w-full text-right px-3 py-2 rounded-md transition-colors ${
                          activeTrip
                            ? 'bg-[#0f0f0f] text-white hover:bg-[#1c1c1c]'
                            : 'bg-gray-100 hover:bg-gray-200 text-gray-800 dark:bg-[#141414] dark:hover:bg-[#1b1b1b] dark:text-gray-200'
                        }`}
                        onClick={() => activeTrip && handleVehicleClick(vehicle)}
                        disabled={!activeTrip}
                      >
                        <div className="text-sm font-medium">{vehicle.plate_number}{vehicle.model ? ` — ${vehicle.model}` : ''}</div>
                        <div className="text-xs opacity-80 mt-0.5">
                          {activeTrip ? `في رحلة إلى: ${activeTrip.end_location || 'غير محدد'}` : 'ليست في رحلة'}
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MapPage;


