/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members (Group 32):
 *   32 LAU Yiu Yeung Jamie 1155233901
 *   32 RIDWAN Arib 1155229420
 *   32 WICKLINE Gabriel John Niswonger 1155284084
 *
 * Interactive Leaflet + OpenStreetMap Map Component
 * - Renders official Sports Centre markers using crisp inline SVG icons
 * - Displays marker popups with venue details and SPA links to /locations/:id
 * - Synchronizes dynamically with filtered locations without page reloads
 * - Includes mandatory OpenStreetMap attribution
 */
import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { Coordinates, LocationItem } from '../types';

interface LocationMapProps {
  locations: LocationItem[];
  userCoords?: Coordinates | null;
  height?: number | string;
  singleFocus?: boolean;
  onSelectLocation?: (locationId: string) => void;
}

const HK_DEFAULT_CENTER: [number, number] = [22.3193, 114.1694];
const HK_DEFAULT_ZOOM = 11;

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function createVenueIcon(isFavourite: boolean): L.DivIcon {
  const fill = isFavourite ? '#d97706' : '#0f766e';
  const stroke = '#ffffff';
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="32" height="40" viewBox="0 0 32 40" aria-hidden="true">
      <path d="M16 1C8.8 1 3 6.8 3 14c0 9.8 13 24 13 24s13-14.2 13-24C29 6.8 23.2 1 16 1z" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
      <circle cx="16" cy="14" r="5" fill="#ffffff"/>
    </svg>
  `.trim();

  return L.divIcon({
    html: svg,
    className: 'custom-venue-pin',
    iconSize: [32, 40],
    iconAnchor: [16, 40],
    popupAnchor: [0, -36],
  });
}

function createUserLocationIcon(): L.DivIcon {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="10" fill="#2563eb" fill-opacity="0.25"/>
      <circle cx="12" cy="12" r="6" fill="#2563eb" stroke="#ffffff" stroke-width="2"/>
    </svg>
  `.trim();

  return L.divIcon({
    html: svg,
    className: 'custom-venue-pin',
    iconSize: [24, 24],
    iconAnchor: [12, 12],
    popupAnchor: [0, -12],
  });
}

export function LocationMap({
  locations,
  userCoords = null,
  height = 420,
  singleFocus = false,
  onSelectLocation,
}: LocationMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const onSelectRef = useRef(onSelectLocation);
  onSelectRef.current = onSelectLocation;

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: HK_DEFAULT_CENTER,
      zoom: HK_DEFAULT_ZOOM,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
    }).addTo(map);

    const layerGroup = L.layerGroup().addTo(map);
    mapRef.current = map;
    markersLayerRef.current = layerGroup;

    return () => {
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
    };
  }, []);

  // Synchronize markers whenever locations or user coordinates update
  useEffect(() => {
    const map = mapRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    const boundsPoints: L.LatLngExpression[] = [];

    if (userCoords) {
      const userMarker = L.marker([userCoords.lat, userCoords.lng], {
        icon: createUserLocationIcon(),
        title: 'Your current location',
      }).bindPopup('<strong>Your Current Location</strong>');
      userMarker.addTo(layer);
      boundsPoints.push([userCoords.lat, userCoords.lng]);
    }

    for (const loc of locations) {
      if (
        typeof loc.latitude !== 'number' ||
        typeof loc.longitude !== 'number' ||
        !Number.isFinite(loc.latitude) ||
        !Number.isFinite(loc.longitude)
      ) {
        continue;
      }

      const distanceLine =
        loc.distanceKm !== null && loc.distanceKm !== undefined
          ? `<div style="font-size:12px;color:#475569;margin-top:2px;">Distance: <strong>${loc.distanceKm.toFixed(2)} km</strong></div>`
          : '';

      const actionHtml = !singleFocus
        ? `<div style="margin-top:8px;">
             <a href="/locations/${encodeURIComponent(loc._id)}"
                data-location-id="${escapeHtml(loc._id)}"
                class="leaflet-spa-link"
                style="display:inline-block;background:#0f766e;color:#ffffff;padding:4px 10px;border-radius:6px;text-decoration:none;font-size:12px;font-weight:600;">
                View Venue &amp; Events &rarr;
             </a>
           </div>`
        : '';

      const popupHtml = `
        <div style="min-width:190px;line-height:1.4;">
          <div style="font-weight:700;font-size:14px;color:#0f172a;">${escapeHtml(loc.name)}</div>
          <div style="font-size:12px;color:#475569;">District: ${escapeHtml(loc.district)}</div>
          <div style="font-size:12px;color:#0f766e;font-weight:600;margin-top:2px;">${loc.eventCount} stored event(s)</div>
          ${distanceLine}
          ${actionHtml}
        </div>
      `;

      const marker = L.marker([loc.latitude, loc.longitude], {
        icon: createVenueIcon(Boolean(loc.isFavourite)),
        title: loc.name,
      }).bindPopup(popupHtml);

      marker.on('popupopen', (e) => {
        const popupEl = e.popup.getElement();
        const link = popupEl?.querySelector<HTMLAnchorElement>('.leaflet-spa-link');
        if (link && onSelectRef.current) {
          link.onclick = (evt) => {
            evt.preventDefault();
            const id = link.getAttribute('data-location-id');
            if (id && onSelectRef.current) {
              onSelectRef.current(id);
            }
          };
        }
      });

      marker.addTo(layer);
      boundsPoints.push([loc.latitude, loc.longitude]);

      if (singleFocus) {
        marker.openPopup();
      }
    }

    if (singleFocus && locations.length === 1) {
      map.setView([locations[0].latitude, locations[0].longitude], 15);
    } else if (boundsPoints.length === 1) {
      map.setView(boundsPoints[0], 14);
    } else if (boundsPoints.length > 1) {
      map.fitBounds(L.latLngBounds(boundsPoints), { padding: [36, 36], maxZoom: 14 });
    } else {
      map.setView(HK_DEFAULT_CENTER, HK_DEFAULT_ZOOM);
    }

    // Ensure proper map sizing after layout paints
    window.setTimeout(() => {
      map.invalidateSize();
    }, 100);
  }, [locations, userCoords, singleFocus]);

  return (
    <div
      className="map-wrapper"
      style={{ height: typeof height === 'number' ? `${height}px` : height }}
      aria-label="Interactive Hong Kong Sports Centres map"
    >
      <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
    </div>
  );
}
