import React, { useState, useEffect } from 'react';
import {
  AlertTriangle,
  PhoneCall,
  MapPin,
  Shield,
  HeartPulse,
  BookOpen,
  Send,
  User,
  ChevronRight,
  CheckCircle2,
  Bell,
  Navigation,
  Info,
  Radio
} from 'lucide-react';
import { useEmergency } from '../context/EmergencyContext';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { CampusMap } from '../components/CampusMap';
import { ReportIncidentModal } from '../components/ReportIncidentModal';
import type { CampusContact, CampusGuideline } from '../types';

export const StudentView: React.FC = () => {
  const { activeIncidents, allDevices, acknowledgeIncident, resolveEmergency, triggerTestPanic } = useEmergency();
  const { user } = useAuth();

  const [activeTab, setActiveTab] = useState<'home' | 'map' | 'contacts' | 'guidelines' | 'profile'>('home');
  const [contacts, setContacts] = useState<CampusContact[]>([]);
  const [guidelines, setGuidelines] = useState<CampusGuideline[]>([]);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [acknowledgedIncidents, setAcknowledgedIncidents] = useState<Record<string, boolean>>({});

  useEffect(() => {
    api.getContacts().then(res => setContacts(res.contacts)).catch(e => console.warn(e));
    api.getGuidelines().then(res => setGuidelines(res.guidelines)).catch(e => console.warn(e));
  }, []);

  const activeEmergencies = activeIncidents.filter(i =>
    ['ACTIVE', 'ACKNOWLEDGED', 'RESPONDING'].includes(i.status)
  );

  const handleAcknowledge = async (incidentId: string, statusText: 'SAFE' | 'RESPONDING') => {
    await acknowledgeIncident(incidentId, `${user?.name || 'Student'} reported: I AM ${statusText}`);
    setAcknowledgedIncidents(prev => ({ ...prev, [incidentId]: true }));
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-5 space-y-5 pb-24">
      {/* Mobile Top App Header */}
      <div className="flex items-center justify-between bg-slate-900/90 border border-slate-800 p-4 rounded-3xl shadow-xl backdrop-blur">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-red-600 to-indigo-600 flex items-center justify-center text-white shadow-lg shadow-red-900/40">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base font-black text-white">CampusShield Student SOS</h1>
            <p className="text-xs text-slate-400">
              Welcome, <strong className="text-slate-200">{user?.name}</strong>{' '}
              {user?.college_id ? <span className="font-mono text-emerald-300">({user.college_id})</span> : null} •{' '}
              {user?.zone || 'Hostel Zone'}
            </p>
          </div>
        </div>

        <button
          onClick={() => setIsReportModalOpen(true)}
          className="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold shadow-lg shadow-red-900/40 flex items-center space-x-1.5 active:scale-95 transition-all"
        >
          <AlertTriangle className="w-4 h-4" />
          <span>Report SOS</span>
        </button>
      </div>

      {/* SUB-NAVIGATION TABS */}
      <div className="flex items-center space-x-1 bg-slate-900/60 p-1 rounded-2xl border border-slate-800 overflow-x-auto">
        {[
          { id: 'home', label: 'Safety Home', icon: Shield },
          { id: 'map', label: 'Campus Map', icon: MapPin },
          { id: 'contacts', label: 'Emergency Contacts', icon: PhoneCall },
          { id: 'guidelines', label: 'SOPs & Safety', icon: BookOpen }
        ].map(t => {
          const Icon = t.icon;
          const isActive = activeTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id as any)}
              className={`flex-1 min-w-[120px] py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center space-x-1.5 transition-all ${
                isActive
                  ? 'bg-indigo-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: SAFETY HOME */}
      {activeTab === 'home' && (
        <div className="space-y-5">
          {/* Active Emergency Alert Card (if any emergency in campus) */}
          {activeEmergencies.length > 0 && (
            <div className="p-5 rounded-3xl bg-gradient-to-r from-red-950 via-red-900 to-rose-950 border-2 border-red-600 text-white space-y-3 shadow-2xl emergency-glow">
              <div className="flex items-start justify-between">
                <div className="flex items-center space-x-2">
                  <span className="w-3 h-3 rounded-full bg-yellow-400 animate-ping"></span>
                  <span className="text-xs uppercase tracking-widest font-black text-yellow-300">
                    CAMPUS EMERGENCY IN PROGRESS
                  </span>
                </div>
                <span className="text-xs font-mono text-red-200">
                  {new Date(activeEmergencies[0].activated_at).toLocaleTimeString()}
                </span>
              </div>

              <div>
                <h3 className="text-lg font-black text-white">{activeEmergencies[0].location_name}</h3>
                <p className="text-xs text-red-100 mt-0.5">
                  Building: {activeEmergencies[0].building} • Floor: {activeEmergencies[0].floor} • Station:{' '}
                  {activeEmergencies[0].device_id || 'SOS Mobile'}
                </p>
                <p className="text-xs text-yellow-200 font-medium mt-1">
                  Security officers dispatched. Stay away from isolated hallways. If nearby, take shelter in safe
                  zones.
                </p>
              </div>

              {/* Responder Acknowledgement & Turn-Off buttons */}
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-red-800">
                {acknowledgedIncidents[activeEmergencies[0].id] ? (
                  <span className="text-xs font-bold text-emerald-400 flex items-center space-x-1 flex-1">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Your status has been sent to Campus Security.</span>
                  </span>
                ) : (
                  <>
                    <button
                      onClick={() => handleAcknowledge(activeEmergencies[0].id, 'SAFE')}
                      className="flex-1 py-2 px-3 rounded-xl bg-white/20 hover:bg-white/30 text-white font-bold text-xs border border-white/20"
                    >
                      I Am Safe
                    </button>
                    <button
                      onClick={() => handleAcknowledge(activeEmergencies[0].id, 'RESPONDING')}
                      className="flex-1 py-2 px-3 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-slate-950 font-black text-xs shadow"
                    >
                      I Am Assisting / Witness
                    </button>
                  </>
                )}

                {user &&
                  (['security', 'admin'].includes(user.role) ||
                    activeEmergencies[0].reported_by_user_id === user.id) && (
                    <button
                      onClick={() =>
                        resolveEmergency(
                          activeEmergencies[0].id,
                          `Emergency attended to and SOS turned off by ${user.name} (${user.college_id || user.role}).`
                        )
                      }
                      className="w-full sm:w-auto py-2 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs shadow"
                    >
                      Emergency Attended — Turn Off SOS
                    </button>
                  )}
              </div>
            </div>
          )}

          {/* BIG ONE-TOUCH MOBILE SOS TRIGGER */}
          <div className="p-6 rounded-3xl bg-slate-900 border border-slate-800 shadow-2xl text-center space-y-4">
            <div>
              <span className="text-xs font-mono font-bold uppercase tracking-wider text-red-400">
                IMMEDIATE ASSISTANCE
              </span>
              <h2 className="text-xl font-black text-white mt-1">Emergency Panic Actuator</h2>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">
                Pressing this button broadcasts your GPS location and summons Campus Security and nearby patrol units
                immediately.
              </p>
            </div>

            <div className="flex justify-center py-2">
              <button
                onClick={() => setIsReportModalOpen(true)}
                className="w-44 h-44 rounded-full bg-gradient-to-b from-red-500 via-red-600 to-red-800 border-8 border-red-950/60 shadow-[0_0_50px_rgba(239,68,68,0.4)] flex flex-col items-center justify-center text-white transform active:scale-95 transition-all"
              >
                <AlertTriangle className="w-12 h-12 text-white drop-shadow mb-1 animate-pulse" />
                <span className="text-2xl font-black tracking-wider uppercase drop-shadow">SOS</span>
                <span className="text-[10px] font-bold text-red-200 uppercase tracking-widest mt-0.5">
                  TAP TO REPORT
                </span>
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 pt-2 text-[11px] text-slate-400">
              <span className="flex items-center space-x-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>Zero Tolerance Policy</span>
              </span>
              <span>•</span>
              <span className="flex items-center space-x-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>Strict Confidentiality</span>
              </span>
              <span>•</span>
              <span className="flex items-center space-x-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>Average Response: 68s</span>
              </span>
            </div>
          </div>

          {/* Quick SOS Incident Categories */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-300">
              Report Specific Situation
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {[
                { label: 'Harassment & Stalking', desc: 'Hostile pursuit or intimidation' },
                { label: 'Ragging & Bullying', desc: 'Coercion or humiliation' },
                { label: 'Medical Emergency', desc: 'Injury, fainting, or acute illness' },
                { label: 'Physical Threat / Assault', desc: 'Violence or weapon threat' },
                { label: 'Fire / Chemical Hazard', desc: 'Smoke, flames, gas leak' },
                { label: 'Suspicious Trespasser', desc: 'Unregistered persons in hostel' }
              ].map((item, idx) => (
                <button
                  key={idx}
                  onClick={() => setIsReportModalOpen(true)}
                  className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800 hover:border-slate-700 text-left space-y-1 transition-all active:scale-95 shadow-md"
                >
                  <h4 className="text-xs font-bold text-white">{item.label}</h4>
                  <p className="text-[10px] text-slate-400 leading-tight">{item.desc}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Nearest Physical Panic Stations Directory */}
          <div className="p-5 rounded-3xl bg-slate-900 border border-slate-800 space-y-3 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-300 flex items-center space-x-2">
                <MapPin className="w-4 h-4 text-emerald-400" />
                <span>Nearest Physical Panic Stations</span>
              </h3>
              <button
                onClick={() => setActiveTab('map')}
                className="text-xs text-indigo-400 hover:text-indigo-300 font-bold"
              >
                View on Map &rarr;
              </button>
            </div>

            <div className="space-y-2">
              {allDevices.slice(0, 4).map(dev => (
                <div
                  key={dev.id}
                  className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800/80 flex items-center justify-between text-xs"
                >
                  <div className="flex items-center space-x-3">
                    <div className="w-8 h-8 rounded-xl bg-red-600/20 border border-red-500/40 flex items-center justify-center font-bold text-red-400 font-mono text-[11px]">
                      {dev.id}
                    </div>
                    <div>
                      <div className="font-bold text-white">{dev.name}</div>
                      <div className="text-[11px] text-slate-400">{dev.location_name}</div>
                    </div>
                  </div>

                  <span className="text-[11px] font-mono text-emerald-400 font-bold">
                    {dev.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: CAMPUS MAP */}
      {activeTab === 'map' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-white">Campus Emergency Map & Panic Stations</h3>
            <span className="text-xs text-slate-400">Green = Operational • Red = Emergency</span>
          </div>
          <CampusMap
            devices={allDevices}
            activeIncidents={activeIncidents}
            onTriggerTest={deviceId => triggerTestPanic(deviceId)}
            heightClass="h-[500px]"
          />
        </div>
      )}

      {/* TAB 3: CONTACTS */}
      {activeTab === 'contacts' && (
        <div className="space-y-4">
          <div>
            <h3 className="text-base font-bold text-white">Campus Emergency Directory</h3>
            <p className="text-xs text-slate-400">Direct one-touch phone lines to campus emergency units</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {contacts.map(c => (
              <div
                key={c.id}
                className="p-4 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl flex items-center justify-between"
              >
                <div className="space-y-1">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-indigo-400">
                    {c.category}
                  </span>
                  <h4 className="text-sm font-bold text-white">{c.name}</h4>
                  <p className="text-xs text-slate-400">{c.location}</p>
                  <p className="text-[11px] text-slate-500">{c.available_hours}</p>
                </div>

                <a
                  href={`tel:${c.phone.replace(/[^0-9]/g, '')}`}
                  className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center space-x-1.5 shadow-lg shadow-emerald-900/30"
                >
                  <PhoneCall className="w-4 h-4" />
                  <span>Call</span>
                </a>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: GUIDELINES & SOPS */}
      {activeTab === 'guidelines' && (
        <div className="space-y-4">
          <div>
            <h3 className="text-base font-bold text-white">Emergency Procedures & SOPs</h3>
            <p className="text-xs text-slate-400">Step-by-step instructions for high-stress situations</p>
          </div>

          <div className="space-y-4">
            {guidelines.map(g => (
              <div
                key={g.id}
                className="p-5 rounded-3xl bg-slate-900 border border-slate-800 shadow-xl space-y-3"
              >
                <div className="flex items-center space-x-2">
                  <span className="px-2.5 py-0.5 rounded-lg bg-indigo-600/30 border border-indigo-500/40 text-indigo-400 font-mono text-xs font-bold">
                    {g.category}
                  </span>
                  <h4 className="text-base font-black text-white">{g.title}</h4>
                </div>

                <div className="space-y-2">
                  <h5 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Action Checklist:
                  </h5>
                  <ul className="space-y-1.5 text-xs text-slate-200">
                    {g.instructions.map((inst, i) => (
                      <li key={i} className="flex items-start space-x-2">
                        <span className="text-indigo-400 font-bold">•</span>
                        <span>{inst}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-800 text-xs">
                  <div className="p-3 rounded-xl bg-emerald-950/30 border border-emerald-800/40 text-emerald-300">
                    <strong className="block text-emerald-400 mb-1 font-bold">DO:</strong>
                    <ul className="space-y-1 text-[11px]">
                      {g.dos?.map((d, i) => (
                        <li key={i}>✓ {d}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="p-3 rounded-xl bg-red-950/30 border border-red-800/40 text-red-300">
                    <strong className="block text-red-400 mb-1 font-bold">DON'T:</strong>
                    <ul className="space-y-1 text-[11px]">
                      {g.donts?.map((d, i) => (
                        <li key={i}>✗ {d}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Report Incident Modal */}
      <ReportIncidentModal
        isOpen={isReportModalOpen}
        onClose={() => setIsReportModalOpen(false)}
      />
    </div>
  );
};
