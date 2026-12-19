import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import './MapPanel.scss';

export interface MapMarkerItem {
  id: string;
  lat: number;
  lng: number;
  title: string;
  subtitle?: string;
  status?: 'Moving' | 'Stopped' | 'Warning' | 'Offline' | 'Pickup' | 'Delivery' | 'Warehouse' | 'Port';
  heading?: number; // 0 - 360
  popupContent?: string;
  onClick?: () => void;
}

export interface MapPolylineItem {
  id: string;
  points: [number, number][];
  color?: string;
  weight?: number;
  dashArray?: string;
  opacity?: number;
}

export interface MapCircleItem {
  id: string;
  center: [number, number];
  radiusMeters: number;
  name: string;
  color?: string;
}

export interface VDBusMapProps {
  center?: [number, number];
  zoom?: number;
  markers?: MapMarkerItem[];
  polylines?: MapPolylineItem[];
  circles?: MapCircleItem[];
  height?: string | number;
  className?: string;
  selectedMarkerId?: string;
  onMarkerClick?: (marker: MapMarkerItem) => void;
}

export const VDBusMap: React.FC<VDBusMapProps> = ({
  center = [16.074, 108.182], // Danang default center
  zoom = 12,
  markers = [],
  polylines = [],
  circles = [],
  height = 420,
  className = '',
  selectedMarkerId,
  onMarkerClick,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const polylinesLayerRef = useRef<L.LayerGroup | null>(null);
  const circlesLayerRef = useRef<L.LayerGroup | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const tileFallbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tileFallbackIndexRef = useRef(0);
  const clearTileFallbackTimer = () => {
    if (tileFallbackTimerRef.current) {
      clearTimeout(tileFallbackTimerRef.current);
      tileFallbackTimerRef.current = null;
    }
  };
  const [mapLayerMode, setMapLayerMode] = React.useState<'roadmap' | 'hybrid'>('roadmap');

  // Nguon ban do mac dinh: Esri World Street Map (khong can API key).
  // Fallback: OpenStreetMap chunk. CARTO da bi loai bo vi tra anh
  // "API KEY REQUIRED" voi HTTP 200 -> fallback tileerror khong kich hoat.
  const TILE_SOURCES = [
    {
      url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
      subdomains: [] as string[],
      attribution: 'Tiles &copy; Esri | VDBus TMS',
      maxZoom: 18,
    },
    {
      url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
      subdomains: [] as string[],
      attribution: '&copy; OpenStreetMap contributors | VDBus TMS',
      maxZoom: 19,
    },
  ];

  const SATELLITE_SOURCE = {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    subdomains: [] as string[],
    attribution: 'Imagery &copy; Esri, Maxar, Earthstar Geographics | VDBus TMS',
    maxZoom: 18,
  };

  // 1. Initialize Map instance + ResizeObserver chong loi trang khung ban do
  useEffect(() => {
    if (!mapContainerRef.current) return;

    let resizeObserver: ResizeObserver | null = null;
    let initTimer: ReturnType<typeof setTimeout> | null = null;

    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, {
        center: center,
        zoom: zoom,
        zoomControl: true,
      });

      // Tile layer voi auto-fallback: neu tile loi, chuyen sang server du phong ke tiep.
      let sourceIndex = 0;
      const addTileLayer = () => {
        clearTileFallbackTimer();
        if (tileLayerRef.current) {
          map.removeLayer(tileLayerRef.current);
          tileLayerRef.current = null;
        }
        const src = TILE_SOURCES[sourceIndex];
        const layer = L.tileLayer(src.url, {
          maxZoom: src.maxZoom,
          subdomains: src.subdomains,
          attribution: src.attribution,
        });
        let errorCount = 0;
        let hasLoadedTile = false;
        const useNextSource = () => {
          if (sourceIndex < TILE_SOURCES.length - 1) {
            sourceIndex += 1;
            addTileLayer();
          }
        };
        layer.on('tileload', () => { hasLoadedTile = true; clearTileFallbackTimer(); });
        layer.on('tileerror', () => {
          errorCount += 1;
          if (errorCount >= 3) useNextSource();
        });
        // Mot so mang/chu chan tile khong tra error ma treo vien: doi 8s roi
        // tu dong chuyen server khac de ban do van hien thi duoc.
        tileFallbackTimerRef.current = setTimeout(() => {
          if (!hasLoadedTile) useNextSource();
        }, 8000);
        layer.addTo(map);
        tileLayerRef.current = layer;
      };
      addTileLayer();

      markersLayerRef.current = L.layerGroup().addTo(map);
      polylinesLayerRef.current = L.layerGroup().addTo(map);
      circlesLayerRef.current = L.layerGroup().addTo(map);

      mapInstanceRef.current = map;

      initTimer = setTimeout(() => map.invalidateSize(), 150);
      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(() => map.invalidateSize());
        resizeObserver.observe(mapContainerRef.current);
      }
    }

    return () => {
      if (initTimer) clearTimeout(initTimer);
      clearTileFallbackTimer();
      if (resizeObserver) resizeObserver.disconnect();
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  // 1b. Chuyen giua lop duong pho (CARTO/Esri) va anh ve tinh (Esri World Imagery)
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    clearTileFallbackTimer();
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
      tileLayerRef.current = null;
    }

    const addLayer = (src: (typeof TILE_SOURCES)[number], allowFallback: boolean) => {
      clearTileFallbackTimer();
      let errorCount = 0;
      let hasLoadedTile = false;
      const layer = L.tileLayer(src.url, {
        maxZoom: src.maxZoom,
        subdomains: src.subdomains,
        attribution: src.attribution,
      });
      const useNextSource = () => {
        if (!allowFallback) return;
        const next = TILE_SOURCES[1 + (tileFallbackIndexRef.current++) % (TILE_SOURCES.length - 1)];
        addLayer(next, false);
      };
      layer.on('tileload', () => { hasLoadedTile = true; clearTileFallbackTimer(); });
      layer.on('tileerror', () => {
        errorCount += 1;
        if (errorCount >= 3) useNextSource();
      });
      tileFallbackTimerRef.current = setTimeout(() => {
        if (!hasLoadedTile) useNextSource();
      }, 8000);
      layer.addTo(map);
      tileLayerRef.current = layer;
    };

    tileFallbackIndexRef.current = 0;
    addLayer(mapLayerMode === 'hybrid' ? SATELLITE_SOURCE : TILE_SOURCES[0], true);
  }, [mapLayerMode]);

  // 2. Pan / Recenter when center prop changes.
  // Telemetry realtime update center liên tục: chi setView khi vi tri doi
  // dang ke (> ~30m) va khong animate de ban do khong bi giật/khong click duoc.
  const lastCenteredRef = useRef<[number, number] | null>(null);
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !center) return;
    const last = lastCenteredRef.current;
    if (last) {
      const dLat = Math.abs(center[0] - last[0]);
      const dLng = Math.abs(center[1] - last[1]);
      if (dLat < 0.0003 && dLng < 0.0003 && map.getZoom() === zoom) return;
    }
    lastCenteredRef.current = [center[0], center[1]];
    map.whenReady(() => {
      map.invalidateSize();
      map.setView(center, zoom, { animate: false });
    });
  }, [center[0], center[1], zoom]);

  // 3. Render Markers
  useEffect(() => {
    if (!mapInstanceRef.current || !markersLayerRef.current) return;

    markersLayerRef.current.clearLayers();

    markers.forEach((item) => {
      let pinColor = 'var(--vdbus-color-primary, #2563eb)';
      let badgeLabel = item.title;

      if (item.status === 'Moving') pinColor = 'var(--vdbus-color-success, #16a34a)';
      else if (item.status === 'Stopped') pinColor = 'var(--vdbus-color-warning-text)';
      else if (item.status === 'Warning') pinColor = 'var(--vdbus-color-error, #dc2626)';
      else if (item.status === 'Offline') pinColor = 'var(--vdbus-color-text-muted, #64748b)';
      else if (item.status === 'Pickup') pinColor = 'var(--vdbus-color-info-text)';
      else if (item.status === 'Delivery') pinColor = 'var(--vdbus-color-info)';

      const isSelected = selectedMarkerId === item.id;
      const heading = item.heading || 0;

      // Custom HTML Marker Icon
      const iconHtml = `
        <div style="
          display: flex;
          flex-direction: column;
          align-items: center;
          transform: translate(-50%, -50%);
          cursor: pointer;
        ">
          <div style="
            background-color: ${pinColor};
            color: var(--vdbus-color-text-inverse, #ffffff);
            font-size: 11px;
            font-weight: 600;
            padding: 2px 6px;
            border-radius: var(--vdbus-radius-sm);
            box-shadow: var(--vdbus-shadow-sm);
            white-space: nowrap;
            border: ${isSelected ? '2px solid var(--vdbus-color-text-inverse, #ffffff)' : '1px solid var(--vdbus-color-border-subtle)'};
            margin-bottom: 2px;
          ">
            ${badgeLabel}
          </div>
          <div style="
            width: 24px;
            height: 24px;
            background-color: ${pinColor};
            border-radius: 50%;
            border: 2px solid var(--vdbus-color-text-inverse, #ffffff);
            display: flex;
            align-items: center;
            justify-content: center;
            box-shadow: var(--vdbus-shadow-md);
            transform: rotate(${heading}deg);
          ">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="var(--vdbus-color-text-inverse, #ffffff)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
              <polygon points="12 2 19 21 12 17 5 21 12 2"></polygon>
            </svg>
          </div>
        </div>
      `;

      const divIcon = L.divIcon({
        className: 'vdbus-custom-marker',
        html: iconHtml,
        iconSize: [60, 48],
        iconAnchor: [30, 24],
      });

      const marker = L.marker([item.lat, item.lng], { icon: divIcon });

      if (item.popupContent) {
        marker.bindPopup(item.popupContent);
      } else {
        marker.bindPopup(`
          <div style="font-family: inherit; font-size: 12px; line-height: 1.4;">
            <strong>${item.title}</strong>
            ${item.subtitle ? `<br/><span style="color: var(--vdbus-color-text-muted);">${item.subtitle}</span>` : ''}
            <br/><span>Trạng thái: <strong>${item.status || 'Hoạt động'}</strong></span>
          </div>
        `);
      }

      marker.on('click', () => {
        if (onMarkerClick) onMarkerClick(item);
        if (item.onClick) item.onClick();
      });

      markersLayerRef.current?.addLayer(marker);
    });
  }, [markers, selectedMarkerId]);

  // 4. Render Polylines
  useEffect(() => {
    if (!mapInstanceRef.current || !polylinesLayerRef.current) return;

    polylinesLayerRef.current.clearLayers();

    polylines.forEach((line) => {
      const polyline = L.polyline(line.points, {
        color: line.color || 'var(--vdbus-color-primary, #2563eb)',
        weight: line.weight || 4,
        dashArray: line.dashArray,
        opacity: line.opacity || 0.85,
      });
      polylinesLayerRef.current?.addLayer(polyline);
    });
  }, [polylines]);

  // 5. Render Circles (Geofences)
  useEffect(() => {
    if (!mapInstanceRef.current || !circlesLayerRef.current) return;

    circlesLayerRef.current.clearLayers();

    circles.forEach((c) => {
      const circle = L.circle(c.center, {
        radius: c.radiusMeters,
        color: c.color || 'var(--vdbus-color-info-text)',
        fillColor: c.color || 'var(--vdbus-color-info-text)',
        fillOpacity: 0.12,
        weight: 1.5,
      });

      circle.bindTooltip(c.name, {
        permanent: false,
        direction: 'top',
        className: 'vdbus-geofence-tooltip',
      });

      circlesLayerRef.current?.addLayer(circle);
    });
  }, [circles]);

  return (
    <div
      className={['vdbus-map-container', className].filter(Boolean).join(' ')}
      style={{
        width: '100%',
        height: typeof height === 'number' ? `${height}px` : height,
        borderRadius: 'var(--vdbus-radius-md)',
        overflow: 'hidden',
        position: 'relative',
        zIndex: 1,
      }}
    >
      <div
        ref={mapContainerRef}
        style={{ width: '100%', height: '100%' }}
      />
      <div
        style={{
          position: 'absolute',
          left: 10,
          bottom: 10,
          zIndex: 450,
          display: 'flex',
          gap: '4px',
          background: 'var(--vdbus-color-bg-surface)',
          border: 'var(--vdbus-border-width) solid var(--vdbus-color-border-subtle)',
          borderRadius: 'var(--vdbus-radius-sm)',
          padding: '2px',
          boxShadow: 'var(--vdbus-shadow-sm)',
        }}
      >
        <button
          type="button"
          onClick={() => setMapLayerMode('roadmap')}
          style={{
            border: 'none',
            borderRadius: 'var(--vdbus-radius-sm)',
            padding: '3px 8px',
            fontSize: '11px',
            fontWeight: 600,
            cursor: 'pointer',
            background: mapLayerMode === 'roadmap' ? 'var(--vdbus-color-primary)' : 'transparent',
            color: mapLayerMode === 'roadmap' ? 'var(--vdbus-color-text-inverse)' : 'var(--vdbus-color-text-primary)',
          }}
        >
          Google Đường phố
        </button>
        <button
          type="button"
          onClick={() => setMapLayerMode('hybrid')}
          style={{
            border: 'none',
            borderRadius: 'var(--vdbus-radius-sm)',
            padding: '3px 8px',
            fontSize: '11px',
            fontWeight: 600,
            cursor: 'pointer',
            background: mapLayerMode === 'hybrid' ? 'var(--vdbus-color-primary)' : 'transparent',
            color: mapLayerMode === 'hybrid' ? 'var(--vdbus-color-text-inverse)' : 'var(--vdbus-color-text-primary)',
          }}
        >
          Vệ tinh
        </button>
      </div>
    </div>
  );
};
