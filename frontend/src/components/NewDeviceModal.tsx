import React, { useState } from 'react';
import { X, Cpu, MapPin, Plus, Check } from 'lucide-react';
import { api } from '../services/api';
import type { PanicButtonDevice } from '../types';

interface NewDeviceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onDeviceCreated: (device: PanicButtonDevice) => void;
  initialCoords?: [number, number] | null;
}

export const NewDeviceModal: React.FC<NewDeviceModalProps> = ({
  isOpen,
  onClose,
  onDeviceCreated,
  initialCoords
}) => {
  const [id, setId] = useState('PB007');
  const [name, setName] = useState('');
  const [locationName, setLocationName] = useState('');
  const [building, setBuilding] = useState('Engineering Block');
  const [floor, setFloor] = useState('First Floor Corridor');
  const [zone, setZone] = useState('Academic Zone');
  const [latitude, setLatitude] = useState(initialCoords ? initialCoords[0] : 18.5215);
  const [longitude, setLongitude] = useState(initialCoords ? initialCoords[1] : 73.8572);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !name || !locationName) {
      setError('Please fill in all required fields.');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const res = await api.createDevice({
        id: id.toUpperCase().trim(),
        name: name.trim(),
        location_name: locationName.trim(),
        building,
        floor,
        zone,
        latitude: Number(latitude),
        longitude: Number(longitude)
      });

      onDeviceCreated(res.device);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to register panic button.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
      <div className="relative w-full max-w-lg bg-slate-900 border border-slate-700 rounded-3xl shadow-2xl overflow-hidden text-slate-100">
        <div className="flex items-center justify-between px-6 py-4 bg-slate-800/80 border-b border-slate-700">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-600/30 border border-indigo-500/40 flex items-center justify-center">
              <Cpu className="w-5 h-5 text-indigo-400" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Register Panic Button Station</h3>
              <p className="text-xs text-slate-400">Deploy a new physical IoT panic station to the campus map</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-red-950/60 border border-red-800 text-xs text-red-300">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">Device ID *</label>
              <input
                type="text"
                value={id}
                onChange={e => setId(e.target.value)}
                placeholder="e.g. PB007"
                required
                className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 font-mono text-sm text-white focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">Zone Area *</label>
              <select
                value={zone}
                onChange={e => setZone(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-sm text-white focus:outline-none focus:border-indigo-500"
              >
                <option value="Central Campus">Central Campus</option>
                <option value="Academic Zone">Academic Zone</option>
                <option value="Hostel Zone">Hostel Zone</option>
                <option value="Perimeter Zone">Perimeter Zone</option>
                <option value="Sports Complex">Sports Complex</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">Station Name *</label>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Engineering Block East Wing"
              required
              className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-sm text-white focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">Location Details *</label>
            <input
              type="text"
              value={locationName}
              onChange={e => setLocationName(e.target.value)}
              placeholder="e.g. Engineering Block, First Floor Pillar 2"
              required
              className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-sm text-white focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">Building</label>
              <input
                type="text"
                value={building}
                onChange={e => setBuilding(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-sm text-white focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">Floor</label>
              <input
                type="text"
                value={floor}
                onChange={e => setFloor(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-sm text-white focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">Latitude</label>
              <input
                type="number"
                step="0.00001"
                value={latitude}
                onChange={e => setLatitude(Number(e.target.value))}
                required
                className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 font-mono text-sm text-white focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">Longitude</label>
              <input
                type="number"
                step="0.00001"
                value={longitude}
                onChange={e => setLongitude(Number(e.target.value))}
                required
                className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 font-mono text-sm text-white focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center space-x-1.5 shadow-lg shadow-indigo-900/40"
            >
              <Plus className="w-4 h-4" />
              <span>{isSubmitting ? 'Registering...' : 'Register Station'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
