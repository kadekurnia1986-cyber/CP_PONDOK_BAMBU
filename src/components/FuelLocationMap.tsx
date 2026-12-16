import { useEffect, useRef } from 'react';
import {
  AdvancedMarker,
  APILoadingStatus,
  Map as GoogleMap,
  Pin,
  useApiLoadingStatus,
  useMap,
  type MapMouseEvent,
} from '@vis.gl/react-google-maps';
import { MapPin } from 'lucide-react';

interface FuelLocationMapProps {
  latitude: number | null;
  longitude: number | null;
  interactive?: boolean;
  onSelectLocation?: (lat: number, lng: number) => void;
  heightClassName?: string;
}

const DEFAULT_CENTER = { lat: -6.2355, lng: 106.9005 };

function MapCameraSync({ lat, lng }: { lat: number | null; lng: number | null }) {
  const map = useMap();
  const lastCoordsRef = useRef<string>('');

  useEffect(() => {
    if (!map || lat === null || lng === null) return;
    const key = `${lat.toFixed(6)},${lng.toFixed(6)}`;
    if (lastCoordsRef.current === key) return;
    lastCoordsRef.current = key;
    map.panTo({ lat, lng });
    const currentZoom = map.getZoom();
    if (typeof currentZoom === 'number' && currentZoom < 15) {
      map.setZoom(16);
    }
  }, [map, lat, lng]);

  return null;
}

export function FuelLocationMap({
  latitude,
  longitude,
  interactive = false,
  onSelectLocation,
  heightClassName = 'h-56',
}: FuelLocationMapProps) {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
  const status = useApiLoadingStatus();

  const hasValidCoords =
    typeof latitude === 'number' &&
    Number.isFinite(latitude) &&
    typeof longitude === 'number' &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180;

  const activePosition = hasValidCoords
    ? { lat: latitude as number, lng: longitude as number }
    : null;

  const initialCenter = activePosition || DEFAULT_CENTER;

  if (!apiKey) {
    return (
      <div
        className={`${heightClassName} w-full rounded-lg border border-slate-200 bg-slate-50 flex flex-col items-center justify-center px-4 text-center`}
      >
        <MapPin className="w-5 h-5 text-slate-400 mb-1.5" />
        <p className="text-xs font-medium text-slate-700">
          Peta interaktif tidak aktif. Gunakan tombol GPS atau isi koordinat Long/Lat manual.
        </p>
      </div>
    );
  }

  if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
    return (
      <div
        className={`${heightClassName} w-full rounded-lg border border-amber-200 bg-amber-50 flex flex-col items-center justify-center px-4 text-center`}
      >
        <MapPin className="w-5 h-5 text-amber-700 mb-1.5" />
        <p className="text-xs font-medium text-amber-900">
          Peta Google Maps gagal dimuat saat ini. Koordinat Long/Lat tetap dapat diisi melalui GPS atau input angka.
        </p>
      </div>
    );
  }

  const handleMapClick = (ev: MapMouseEvent) => {
    if (!interactive || !onSelectLocation) return;
    const latLng = ev.detail.latLng;
    if (latLng) {
      onSelectLocation(Number(latLng.lat.toFixed(6)), Number(latLng.lng.toFixed(6)));
    }
  };

  return (
    <div className={`${heightClassName} w-full rounded-lg overflow-hidden border border-slate-300 bg-slate-100`}>
      <GoogleMap
        mapId="DEMO_MAP_ID"
        defaultCenter={initialCenter}
        defaultZoom={activePosition ? 16 : 13}
        gestureHandling="greedy"
        disableDefaultUI={!interactive}
        streetViewControl={false}
        mapTypeControl={false}
        onClick={handleMapClick}
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        style={{ width: '100%', height: '100%' }}
      >
        <MapCameraSync
          lat={activePosition ? activePosition.lat : null}
          lng={activePosition ? activePosition.lng : null}
        />
        {activePosition && (
          <AdvancedMarker
            position={activePosition}
            draggable={interactive}
            title="Titik Lokasi Pengisian BBM"
            onDragEnd={(ev) => {
              if (!interactive || !onSelectLocation) return;
              const latLng = ev.latLng;
              if (latLng) {
                onSelectLocation(Number(latLng.lat().toFixed(6)), Number(latLng.lng().toFixed(6)));
              }
            }}
          >
            <Pin background="#1d4ed8" borderColor="#1e3a8a" glyphColor="#ffffff" />
          </AdvancedMarker>
        )}
      </GoogleMap>
    </div>
  );
}
