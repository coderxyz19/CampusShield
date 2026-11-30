import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import type { PanicButtonDevice, Incident } from '../types';
import { useEmergency } from '../context/EmergencyContext';
import { useAuth } from '../context/AuthContext';
import { Shield, Radio, Battery, Wifi, AlertTriangle, Crosshair, Check } from 'lucide-react';

interface CampusMapProps {
  devices: PanicButtonDevice[];
  activeIncidents: Incident[];
  onTriggerTest?: (deviceId: string) => void;
  onRegisterCoordinates?: (lat: number, lng: number) => void;
  focusCoords?: [number, number] | null;
  heightClass?: string;
}

export const CampusMap: React.FC<CampusMapProps> = ({
  devices,
  activeIncidents,
  onTriggerTest,
  onRegisterCoordinates,
  focusCoords,
  heightClass = 'h-[500px]'
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const { user } = useAuth();
  const { activeBuzzers } = useEmergency();

  const [isPickingCoords, setIsPickingCoords] = useState(false);
  const [pickedLocation, setPickedLocation] = useState<[number, number] | null>(null);
  const [filterMode, setFilterMode] = useState<'ALL' | 'ACTIVE' | 'OPERATIONAL' | 'OFFLINE'>('ALL');

  // Center of campus (Central Campus Library)
  const defaultCenter: [number, number] = [18.52043, 73.85674];

  // Initialize Leaflet Map
  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, {
        center: defaultCenter,
        zoom: 16,
        zoomControl: true
      });

      // CartoDB Dark Matter / OpenStreetMap tiles for slick modern dark emergency room look
      L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
        maxZoom: 19
      }).addTo(map);

      // Security Outposts / Checkpoints layer
      const securityHQ = L.marker([18.5209, 73.8561], {
        icon: L.divIcon({
          className: 'custom-security-hq',
          html: `
            <div style="background: #1e3a8a; border: 2px solid #60a5fa; color: white; border-radius: 8px; padding: 4px 8px; font-size: 11px; font-weight: 800; display: flex; align-items: center; gap: 4px; box-shadow: 0 4px 12px rgba(0,0,0,0.5);">
              <span>🛡️ SOC Command HQ</span>
            </div>
          `,
          iconSize: [140, 30],
          iconAnchor: [70, 15]
        })
      });
      securityHQ.bindPopup('<b>Campus Security Operations Center (SOC)</b><br>24/7 Command Room & Quick Reaction Dispatch');
      securityHQ.addTo(map);

      // Dedicated layer group for device markers
      const markersLayer = L.layerGroup().addTo(map);
      markersLayerRef.current = markersLayer;
      mapInstanceRef.current = map;

      // Handle map click for registering device coordinates
      map.on('click', (e: L.LeafletMouseEvent) => {
        const { lat, lng } = e.latlng;
        setPickedLocation([lat, lng]);
        if (onRegisterCoordinates) {
          onRegisterCoordinates(lat, lng);
        }
      });
    }

    return () => {
      // Cleanup on unmount
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  // Pan to focus coordinates when requested
  useEffect(() => {
    if (focusCoords && mapInstanceRef.current) {
      mapInstanceRef.current.flyTo(focusCoords, 18, { duration: 1.2 });
    }
  }, [focusCoords]);

  // Update Markers when devices or active incidents change
  useEffect(() => {
    if (!mapInstanceRef.current || !markersLayerRef.current) return;

    markersLayerRef.current.clearLayers();

    // Map active incident device IDs for fast lookup
    const activeDeviceMap: Record<string, Incident> = {};
    activeIncidents.forEach(inc => {
      if (inc.device_id && ['ACTIVE', 'ACKNOWLEDGED', 'RESPONDING'].includes(inc.status)) {
        activeDeviceMap[inc.device_id] = inc;
      }
    });

    devices.forEach(device => {
      // Apply Filter
      const hasActiveIncident = Boolean(activeDeviceMap[device.id]);
      if (filterMode === 'ACTIVE' && !hasActiveIncident) return;
      if (filterMode === 'OPERATIONAL' && (device.status !== 'OPERATIONAL' || hasActiveIncident)) return;
      if (filterMode === 'OFFLINE' && device.status !== 'OFFLINE') return;

      const isBuzzerActive = activeBuzzers[device.id] || hasActiveIncident;
      const isOffline = device.status === 'OFFLINE';

      // Custom DivIcon styling based on status
      let markerHtml = '';
      if (hasActiveIncident) {
        // Red Emergency Marker with Pulsing Radar
        markerHtml = `
          <div class="relative flex items-center justify-center">
            <span class="absolute w-12 h-12 rounded-full bg-red-600/40 radar-pulse pointer-events-none"></span>
            <span class="absolute w-8 h-8 rounded-full bg-red-500/60 animate-ping pointer-events-none"></span>
            <div style="background: #dc2626; border: 3px solid #ffffff; width: 34px; height: 34px; border-radius: 50%; display: flex; align-items: center; justify-content: center; box-shadow: 0 0 20px #ef4444; z-index: 10;">
              <span style="font-size: 16px;">🚨</span>
            </div>
            <div style="position: absolute; top: 38px; background: #991b1b; color: white; padding: 2px 6px; border-radius: 4px; font-size: 10px; font-weight: 800; white-space: nowrap; box-shadow: 0 2px 8px rgba(0,0,0,0.4); border: 1px solid #f87171;">
              ${device.id} • EMERGENCY
            </div>
          </div>
        `;
      } else if (isOffline) {
        // Grey Offline Marker
        markerHtml = `
          <div class="relative flex items-center justify-center">
            <div style="background: #475569; border: 2px solid #cbd5e1; width: 26px; height: 26px; border-radius: 50%; display: flex; align-items: center; justify-content: center; opacity: 0.85;">
              <span style="font-size: 12px; color: #cbd5e1;">⭘</span>
            </div>
            <div style="position: absolute; top: 30px; background: #334155; color: #cbd5e1; padding: 1px 5px; border-radius: 4px; font-size: 9px; font-weight: 700; white-space: nowrap;">
              ${device.id} (OFFLINE)
            </div>
          </div>
        `;
      } else {
        // Green Operational Marker
        markerHtml = `
          <div class="relative flex items-center justify-center">
            <div style="background: #059669; border: 2px solid #ffffff; width: 28px; height: 28px; border-radius: 50%; display: flex; align-items: center; justify-content: center; box-shadow: 0 3px 10px rgba(5,150,105,0.4);">
              <span style="font-size: 13px;">🛡️</span>
            </div>
            <div style="position: absolute; top: 32px; background: #064e3b; color: #a7f3d0; padding: 1px 5px; border-radius: 4px; font-size: 9px; font-weight: 700; white-space: nowrap; border: 1px solid #059669;">
              ${device.id}
            </div>
          </div>
        `;
      }

      const customIcon = L.divIcon({
        className: `custom-panic-marker-${device.id}`,
        html: markerHtml,
        iconSize: [36, 36],
        iconAnchor: [18, 18],
        popupAnchor: [0, -20]
      });

      const marker = L.marker([device.latitude, device.longitude], { icon: customIcon });

      // Popup Content
      const activeInc = activeDeviceMap[device.id];
      const popupHtml = `
        <div style="font-family: sans-serif; min-width: 230px; color: #0f172a; padding: 2px;">
          <div style="display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px; margin-bottom: 6px;">
            <strong style="font-size: 13px; color: #0f172a;">${device.name}</strong>
            <span style="font-family: monospace; font-weight: 800; font-size: 11px; padding: 2px 6px; border-radius: 4px; background: ${
              hasActiveIncident ? '#fee2e2; color: #b91c1c;' : '#dcfce7; color: #15803d;'
            }">${device.id}</span>
          </div>

          <div style="font-size: 11px; color: #475569; margin-bottom: 6px;">
            <div><strong>Location:</strong> ${device.location_name}</div>
            <div><strong>Building:</strong> ${device.building} (${device.floor})</div>
            <div><strong>Zone:</strong> ${device.zone}</div>
          </div>

          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 4px; font-size: 10px; background: #f8fafc; padding: 6px; border-radius: 6px; margin-bottom: 8px;">
            <div>Status: <strong style="color: ${hasActiveIncident ? '#dc2626' : device.status === 'OPERATIONAL' ? '#059669' : '#64748b'};">${hasActiveIncident ? 'ACTIVE EMERGENCY' : device.status}</strong></div>
            <div>Battery: <strong>${device.battery_level}%</strong></div>
            <div>Signal: <strong>${device.signal_strength} dBm</strong></div>
            <div>Buzzer: <strong>${isBuzzerActive ? '🚨 SOUNDING' : 'READY'}</strong></div>
          </div>

          ${
            hasActiveIncident
              ? `
            <div style="background: #fef2f2; border: 1px solid #fecaca; color: #991b1b; padding: 6px; border-radius: 6px; font-size: 11px; margin-bottom: 8px;">
              <strong>⚠️ Active Alert (${activeInc.id})</strong><br>
              Status: <b>${activeInc.status}</b><br>
              Activated: ${new Date(activeInc.activated_at).toLocaleTimeString()}
            </div>
          `
              : ''
          }

          <div style="display: flex; gap: 6px; margin-top: 6px;">
            <button id="btn-trigger-${device.id}" style="flex: 1; background: #dc2626; color: white; border: none; border-radius: 6px; padding: 6px 10px; font-size: 11px; font-weight: 700; cursor: pointer;">
              🚨 Test Panic
            </button>
          </div>
        </div>
      `;

      marker.bindPopup(popupHtml);

      // Listen for popup open to attach button click listener
      marker.on('popupopen', () => {
        const btn = document.getElementById(`btn-trigger-${device.id}`);
        if (btn && onTriggerTest) {
          btn.onclick = () => {
            onTriggerTest(device.id);
            marker.closePopup();
          };
        }
      });

      marker.addTo(markersLayerRef.current!);
    });

    // Also draw standalone Mobile SOS incidents on the map if they have coordinates
    activeIncidents.forEach(inc => {
      if (!inc.device_id && inc.latitude && inc.longitude && ['ACTIVE', 'ACKNOWLEDGED', 'RESPONDING'].includes(inc.status)) {
        const mobileIcon = L.divIcon({
          className: 'custom-mobile-sos-marker',
          html: `
            <div class="relative flex items-center justify-center">
              <span class="absolute w-12 h-12 rounded-full bg-purple-600/40 radar-pulse pointer-events-none"></span>
              <div style="background: #9333ea; border: 2px solid #ffffff; width: 30px; height: 30px; border-radius: 50%; display: flex; align-items: center; justify-content: center; box-shadow: 0 0 15px #a855f7;">
                <span style="font-size: 14px;">📱</span>
              </div>
            </div>
          `,
          iconSize: [30, 30]
        });

        const mobileMarker = L.marker([inc.latitude, inc.longitude], { icon: mobileIcon });
        mobileMarker.bindPopup(`
          <div style="font-family: sans-serif; font-size: 12px; color: #0f172a;">
            <strong style="color: #9333ea;">📱 Mobile SOS Incident</strong><br>
            ID: ${inc.id}<br>
            Type: <b>${inc.incident_type}</b><br>
            Reporter: ${inc.reporter_name || 'App User'}<br>
            Location: ${inc.location_name}
          </div>
        `);
        mobileMarker.addTo(markersLayerRef.current!);
      }
    });
  }, [devices, activeIncidents, filterMode, activeBuzzers, onTriggerTest]);

  return (
    <div className="relative rounded-2xl overflow-hidden border border-slate-800 shadow-2xl bg-slate-950">
      {/* Top Map Toolbar */}
      <div className="absolute top-3 left-3 right-3 z-[1000] flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        {/* Left Filter Pills */}
        <div className="flex items-center space-x-1 bg-slate-900/90 backdrop-blur p-1 rounded-xl border border-slate-800 pointer-events-auto shadow-lg">
          <button
            onClick={() => setFilterMode('ALL')}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
              filterMode === 'ALL' ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:text-white'
            }`}
          >
            All Stations ({devices.length})
          </button>
          <button
            onClick={() => setFilterMode('ACTIVE')}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center space-x-1 transition-all ${
              filterMode === 'ACTIVE' ? 'bg-red-600 text-white' : 'text-slate-300 hover:text-white'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-red-400 animate-ping"></span>
            <span>Active Alerts</span>
          </button>
          <button
            onClick={() => setFilterMode('OPERATIONAL')}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
              filterMode === 'OPERATIONAL' ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:text-white'
            }`}
          >
            Operational
          </button>
          <button
            onClick={() => setFilterMode('OFFLINE')}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
              filterMode === 'OFFLINE' ? 'bg-slate-700 text-white' : 'text-slate-300 hover:text-white'
            }`}
          >
            Offline
          </button>
        </div>

        {/* Right Admin Coordinate Picker Mode Toggle */}
        {user?.role === 'admin' && (
          <div className="bg-slate-900/90 backdrop-blur px-3 py-1.5 rounded-xl border border-slate-800 pointer-events-auto shadow-lg flex items-center space-x-2">
            <button
              onClick={() => setIsPickingCoords(!isPickingCoords)}
              className={`text-xs font-bold px-2 py-1 rounded-lg flex items-center space-x-1 transition-all ${
                isPickingCoords
                  ? 'bg-amber-500 text-slate-950 animate-pulse'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
              }`}
            >
              <Crosshair className="w-3.5 h-3.5" />
              <span>{isPickingCoords ? 'Click Map to Place Pin' : 'Set Coordinates'}</span>
            </button>
            {pickedLocation && (
              <span className="text-[11px] font-mono text-emerald-400">
                {pickedLocation[0].toFixed(5)}, {pickedLocation[1].toFixed(5)}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Map Canvas */}
      <div ref={mapContainerRef} className={`w-full ${heightClass}`} />

      {/* Legend Footer */}
      <div className="bg-slate-900/90 backdrop-blur px-4 py-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between text-[11px] text-slate-400">
        <div className="flex items-center space-x-4">
          <span className="flex items-center space-x-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-600 shadow-[0_0_8px_#ef4444]"></span>
            <span className="text-slate-200 font-medium">Active Emergency</span>
          </span>
          <span className="flex items-center space-x-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
            <span className="text-slate-200 font-medium">Operational Device</span>
          </span>
          <span className="flex items-center space-x-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-slate-500"></span>
            <span className="text-slate-400">Offline / Standby</span>
          </span>
          <span className="flex items-center space-x-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-500"></span>
            <span className="text-blue-300 font-medium">Security SOC HQ</span>
          </span>
        </div>
        <div className="hidden sm:block text-slate-500 font-mono">
          Leaflet + OpenStreetMap Campus Overlay
        </div>
      </div>
    </div>
  );
};
