import type {
  User,
  UserRole,
  PanicButtonDevice,
  Incident,
  IncidentAcknowledgement,
  Recording,
  AuditLog,
  CampusContact,
  CampusGuideline,
  SystemStats
} from '../types';

interface StoredUser extends User {
  password: string;
}

interface StandaloneStore {
  users: StoredUser[];
  devices: PanicButtonDevice[];
  incidents: Incident[];
  acknowledgements: IncidentAcknowledgement[];
  recordings: Recording[];
  auditLogs: AuditLog[];
  contacts: CampusContact[];
  guidelines: CampusGuideline[];
}

const STORAGE_KEY = 'cs_standalone_store_v1';

function createInitialStore(): StandaloneStore {
  const now = Date.now();
  return {
    users: [
      {
        id: 1,
        name: 'Dr. Robert Hayes (Chief Security Officer)',
        email: 'admin@campus.edu',
        college_id: 'ADM-001',
        password: 'Admin@123',
        role: 'admin',
        phone: '+1 (555) 019-2831',
        badge_number: 'ADM-001',
        department: 'Campus Safety & Administration',
        zone: 'Central Campus',
        created_at: new Date(now - 86400000 * 30).toISOString()
      },
      {
        id: 2,
        name: 'Officer Marcus Vance',
        email: 'security@campus.edu',
        college_id: 'SEC-101',
        password: 'Security@123',
        role: 'security',
        phone: '+1 (555) 019-2832',
        badge_number: 'SEC-101',
        department: 'Quick Response Security Unit',
        zone: 'Academic Zone',
        created_at: new Date(now - 86400000 * 30).toISOString()
      },
      {
        id: 3,
        name: 'Officer Sarah Jenkins',
        email: 'patrol@campus.edu',
        college_id: 'SEC-102',
        password: 'Security@123',
        role: 'security',
        phone: '+1 (555) 019-2833',
        badge_number: 'SEC-102',
        department: 'Night Patrol & Hostel Security',
        zone: 'Hostel Zone',
        created_at: new Date(now - 86400000 * 30).toISOString()
      },
      {
        id: 4,
        name: 'Prof. Ananya Sharma',
        email: 'faculty@campus.edu',
        college_id: 'FAC-409',
        password: 'Campus@123',
        role: 'faculty',
        phone: '+1 (555) 019-2834',
        badge_number: 'FAC-409',
        department: 'Computer Science & Engineering',
        zone: 'Academic Zone',
        created_at: new Date(now - 86400000 * 30).toISOString()
      },
      {
        id: 5,
        name: 'Priya Patel',
        email: 'student@campus.edu',
        college_id: 'STU-2024-512',
        password: 'Campus@123',
        role: 'student',
        phone: '+1 (555) 019-2835',
        badge_number: 'STU-2024-512',
        department: 'Information Technology (Year 3)',
        zone: 'Hostel Zone',
        created_at: new Date(now - 86400000 * 30).toISOString()
      },
      {
        id: 6,
        name: 'Aman Verma',
        email: 'student2@campus.edu',
        college_id: 'STU-2024-890',
        password: 'Campus@123',
        role: 'student',
        phone: '+1 (555) 019-2836',
        badge_number: 'STU-2024-890',
        department: 'Mechanical Engineering (Year 2)',
        zone: 'Central Campus',
        created_at: new Date(now - 86400000 * 30).toISOString()
      }
    ],
    devices: [
      {
        id: 'PB001',
        name: 'Main Library Emergency Station',
        location_name: 'Main Library, Ground Floor',
        building: 'Main Library Building',
        floor: 'Ground Floor Entrance',
        zone: 'Central Campus',
        latitude: 18.52043,
        longitude: 73.85674,
        status: 'OPERATIONAL',
        battery_level: 98,
        signal_strength: -58,
        ip_address: '192.168.10.101',
        mac_address: '24:0A:C4:01:PB:01',
        firmware_version: 'v2.4.1-esp32',
        buzzer_active: false,
        camera_active: false,
        last_heartbeat: new Date(now).toISOString()
      },
      {
        id: 'PB002',
        name: 'Academic Block Emergency Hub',
        location_name: 'Academic Block, Second Floor',
        building: 'Academic Block A',
        floor: 'Second Floor Corridor (East)',
        zone: 'Academic Zone',
        latitude: 18.5218,
        longitude: 73.8575,
        status: 'OPERATIONAL',
        battery_level: 92,
        signal_strength: -62,
        ip_address: '192.168.10.102',
        mac_address: '24:0A:C4:02:PB:02',
        firmware_version: 'v2.4.1-esp32',
        buzzer_active: false,
        camera_active: false,
        last_heartbeat: new Date(now).toISOString()
      },
      {
        id: 'PB003',
        name: 'Girls Hostel Safety Station',
        location_name: "Girls' Hostel Entrance",
        building: 'Kaveri Residence Hall',
        floor: 'Ground Floor Main Gate',
        zone: 'Hostel Zone',
        latitude: 18.5192,
        longitude: 73.8553,
        status: 'OPERATIONAL',
        battery_level: 100,
        signal_strength: -54,
        ip_address: '192.168.10.103',
        mac_address: '24:0A:C4:03:PB:03',
        firmware_version: 'v2.4.1-esp32',
        buzzer_active: false,
        camera_active: false,
        last_heartbeat: new Date(now).toISOString()
      },
      {
        id: 'PB004',
        name: 'College Canteen Panic Station',
        location_name: 'College Canteen & Food Court',
        building: 'Student Amenities Complex',
        floor: 'Ground Floor Dining Area',
        zone: 'Central Campus',
        latitude: 18.5211,
        longitude: 73.8589,
        status: 'OPERATIONAL',
        battery_level: 85,
        signal_strength: -69,
        ip_address: '192.168.10.104',
        mac_address: '24:0A:C4:04:PB:04',
        firmware_version: 'v2.4.1-esp32',
        buzzer_active: false,
        camera_active: false,
        last_heartbeat: new Date(now).toISOString()
      },
      {
        id: 'PB005',
        name: 'Parking Area & Gate 2 Station',
        location_name: 'Parking Area & North Perimeter',
        building: 'North Gate 2 Outpost',
        floor: 'Outdoor Ground Pillar 4',
        zone: 'Perimeter Zone',
        latitude: 18.5225,
        longitude: 73.8546,
        status: 'OPERATIONAL',
        battery_level: 79,
        signal_strength: -73,
        ip_address: '192.168.10.105',
        mac_address: '24:0A:C4:05:PB:05',
        firmware_version: 'v2.4.1-esp32',
        buzzer_active: false,
        camera_active: false,
        last_heartbeat: new Date(now).toISOString()
      },
      {
        id: 'PB006',
        name: 'Science Complex Labs Station',
        location_name: 'Science Complex, Chemistry Wing',
        building: 'Sir CV Raman Science Building',
        floor: 'First Floor Chemical Store',
        zone: 'Academic Zone',
        latitude: 18.5188,
        longitude: 73.8582,
        status: 'OPERATIONAL',
        battery_level: 95,
        signal_strength: -60,
        ip_address: '192.168.10.106',
        mac_address: '24:0A:C4:06:PB:06',
        firmware_version: 'v2.4.1-esp32',
        buzzer_active: false,
        camera_active: false,
        last_heartbeat: new Date(now).toISOString()
      }
    ],
    incidents: [
      {
        id: 'INC-2026-001',
        device_id: 'PB001',
        reported_by_user_id: 1,
        incident_type: 'PANIC_BUTTON',
        status: 'RESOLVED',
        severity: 'HIGH',
        location_name: 'Main Library, Ground Floor',
        building: 'Main Library Building',
        floor: 'Ground Floor Entrance',
        zone: 'Central Campus',
        latitude: 18.52043,
        longitude: 73.85674,
        is_simulated: false,
        description: 'Physical panic button triggered at Library main entrance. Loud buzzer sounded.',
        buzzer_sounded: true,
        camera_recorded: true,
        activated_at: new Date(now - 3600000 * 48).toISOString(),
        acknowledged_at: new Date(now - 3600000 * 48 + 35000).toISOString(),
        acknowledged_by: 2,
        acknowledged_by_name: 'Officer Marcus Vance',
        responding_at: new Date(now - 3600000 * 48 + 75000).toISOString(),
        resolved_at: new Date(now - 3600000 * 48 + 900000).toISOString(),
        resolved_by: 2,
        resolved_by_name: 'Officer Marcus Vance',
        resolution_notes: 'Officer Vance arrived in 75 seconds. Student escorted safely.',
        response_time_seconds: 75
      },
      {
        id: 'INC-2026-002',
        device_id: 'PB004',
        reported_by_user_id: 4,
        incident_type: 'MEDICAL',
        status: 'RESOLVED',
        severity: 'CRITICAL',
        location_name: 'College Canteen & Food Court',
        building: 'Student Amenities Complex',
        floor: 'Ground Floor Dining Area',
        zone: 'Central Campus',
        latitude: 18.5211,
        longitude: 73.8589,
        is_simulated: false,
        description: 'Medical emergency: Severe allergic reaction reported at canteen.',
        buzzer_sounded: true,
        camera_recorded: true,
        activated_at: new Date(now - 3600000 * 18).toISOString(),
        acknowledged_at: new Date(now - 3600000 * 18 + 20000).toISOString(),
        acknowledged_by: 2,
        acknowledged_by_name: 'Officer Marcus Vance',
        responding_at: new Date(now - 3600000 * 18 + 60000).toISOString(),
        resolved_at: new Date(now - 3600000 * 18 + 1800000).toISOString(),
        resolved_by: 2,
        resolved_by_name: 'Officer Marcus Vance',
        resolution_notes: 'Campus EMT dispatched. Student stabilized.',
        response_time_seconds: 60
      }
    ],
    acknowledgements: [],
    recordings: [
      {
        id: 'REC-2026-001',
        incident_id: 'INC-2026-001',
        device_id: 'PB001',
        device_name: 'Main Library Emergency Station',
        location_name: 'Main Library, Ground Floor',
        incident_type: 'PANIC_BUTTON',
        incident_status: 'RESOLVED',
        media_type: 'video/mp4',
        file_path: '/uploads/recordings/sample_inc-2026-001.mp4',
        file_size_bytes: 14850200,
        duration_seconds: 185,
        encryption_status: 'ENCRYPTED_AES256',
        retention_days: 30,
        expires_at: new Date(now + 3600000 * 24 * 28).toISOString(),
        created_at: new Date(now - 3600000 * 48).toISOString()
      }
    ],
    auditLogs: [
      {
        id: 1,
        user_id: 1,
        user_name: 'Dr. Robert Hayes (Chief Security Officer)',
        user_role: 'admin',
        action: 'SYSTEM_INITIALIZATION',
        target_id: 'SYSTEM',
        details: 'CampusShield initialized in Standalone Browser Mode with baseline devices and security posts.',
        created_at: new Date(now - 3600000 * 48).toISOString()
      }
    ],
    contacts: [
      {
        id: 1,
        name: 'Security Operations Center (SOC) Command Control',
        category: 'SECURITY',
        phone: '+1 (555) 911-0001',
        alternate_phone: 'Ext 101',
        email: 'security-hq@campus.edu',
        location: 'Administrative Block, Ground Floor Room 102',
        available_hours: '24 Hours / 365 Days'
      },
      {
        id: 2,
        name: 'Quick Reaction Team (QRT) Mobile Patrol Unit',
        category: 'SECURITY',
        phone: '+1 (555) 911-0002',
        alternate_phone: 'Radio Ch-3',
        email: 'qrt@campus.edu',
        location: 'Central Plaza Security Kiosk',
        available_hours: '24/7 Mobile Response'
      },
      {
        id: 3,
        name: 'Campus Health Centre & Emergency Ambulance',
        category: 'MEDICAL',
        phone: '+1 (555) 911-0003',
        alternate_phone: 'Ext 108',
        email: 'healthcenter@campus.edu',
        location: 'Health Centre Building, South Wing',
        available_hours: '24/7 Medical Staff on Duty'
      },
      {
        id: 4,
        name: "Women's Safety Redressal & Anti-Harassment Cell",
        category: 'HELPLINE',
        phone: '+1 (555) 911-0004',
        alternate_phone: '+1 (555) 911-0005',
        email: 'womens-cell@campus.edu',
        location: 'Student Affairs Center, 2nd Floor',
        available_hours: '9:00 AM - 9:00 PM (24/7 Helpline)'
      },
      {
        id: 5,
        name: 'Anti-Ragging Squad & Student Welfare Committee',
        category: 'DISCIPLINARY',
        phone: '+1 (555) 911-0006',
        alternate_phone: 'Toll Free: 1800-CAMPUS-SAFE',
        email: 'anti-ragging@campus.edu',
        location: 'Dean of Student Affairs Office',
        available_hours: '24/7 Confidential Helpline'
      }
    ],
    guidelines: [
      {
        id: 'SOP-HARASSMENT',
        title: 'Harassment & Stalking Emergency Protocol',
        category: 'Safety & Threats',
        instructions: [
          'Head immediately towards the nearest illuminated area or crowded building.',
          'Locate and hit the nearest CampusShield Panic Button station immediately.',
          'The loud alarm buzzer will sound to deter the aggressor, and camera recording will start automatically.',
          'Use the in-app SOS or call Campus Security (+1 555 911-0001) if moving.'
        ],
        dos: [
          'Make noise or move near a panic button station',
          'Note physical description, clothes, and direction of suspect',
          'Stay on the phone with security dispatch until officers reach you'
        ],
        donts: [
          'Do not take isolated shortcuts, dark alleys, or unmonitored exits',
          'Do not engage physically unless in direct unavoidable self-defense'
        ]
      },
      {
        id: 'SOP-RAGGING',
        title: 'Anti-Ragging Immediate Intervention',
        category: 'Student Protection',
        instructions: [
          'Campus maintains a strict ZERO-TOLERANCE policy against ragging or bullying.',
          'Press any physical panic button or submit an Incident Report via this app.',
          'Anti-Ragging flying squads will be dispatched within 3 minutes.'
        ],
        dos: [
          'Report incident immediately; timely action protects others too',
          'Seek assistance from hostel wardens or resident security guards'
        ],
        donts: [
          'Do not submit to intimidating demands or coercion',
          'Never hesitate to trigger the emergency button when feeling unsafe'
        ]
      },
      {
        id: 'SOP-MEDICAL',
        title: 'Medical Emergency & First Aid Response',
        category: 'Medical',
        instructions: [
          'Activate the nearest panic button and select MEDICAL EMERGENCY on your app.',
          'Campus medical ambulance and EMT responders will be dispatched immediately.',
          'Check for responsiveness, breathing, and severe bleeding.'
        ],
        dos: [
          'Call Health Centre (+1 555 911-0003) immediately',
          'Send a companion to guide the ambulance at the nearest road gate'
        ],
        donts: [
          'Do not give oral fluids to an unconscious person',
          'Do not crowd around the patient'
        ]
      }
    ]
  };
}

function readStore(): StandaloneStore {
  if (typeof window === 'undefined') return createInitialStore();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createInitialStore();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    return JSON.parse(raw) as StandaloneStore;
  } catch {
    const initial = createInitialStore();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
    return initial;
  }
}

function writeStore(store: StandaloneStore, syncEvent?: { type: string; payload?: any }) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  if (syncEvent && typeof BroadcastChannel !== 'undefined') {
    try {
      const channel = new BroadcastChannel('campus_shield_sync');
      channel.postMessage(syncEvent);
      channel.close();
    } catch {}
  }
}

function stripPassword(user: StoredUser): User {
  const { password: _password, ...safeUser } = user;
  return safeUser;
}

function encodeLocalToken(user: User): string {
  const payload = btoa(unescape(encodeURIComponent(JSON.stringify({ id: user.id, role: user.role, college_id: user.college_id }))));
  return `local.${payload}`;
}

function getCurrentLocalUser(store: StandaloneStore): StoredUser | null {
  const token = typeof window !== 'undefined' ? localStorage.getItem('cs_token') : null;
  if (!token) return null;
  if (token.startsWith('local.')) {
    try {
      const json = decodeURIComponent(escape(atob(token.slice(6))));
      const parsed = JSON.parse(json);
      return store.users.find(u => u.id === parsed.id) || null;
    } catch {
      return null;
    }
  }
  return null;
}

export const localFallbackApi = {
  login: async (credentials: { identifier?: string; collegeId?: string; email?: string; password: string; role?: string }) => {
    const store = readStore();
    const rawIdentifier = String(credentials.identifier || credentials.collegeId || credentials.email || '').trim().toLowerCase();
    const password = credentials.password || '';

    if (!rawIdentifier || !password) {
      throw new Error('College ID (or email) and password are required');
    }

    const matches = store.users.filter(
      u =>
        (u.college_id && u.college_id.toLowerCase() === rawIdentifier) ||
        (u.badge_number && u.badge_number.toLowerCase() === rawIdentifier) ||
        (u.email && u.email.toLowerCase() === rawIdentifier)
    );

    if (matches.length === 0) {
      throw new Error('Invalid College ID / email or password');
    }

    const requestedRole = credentials.role && credentials.role !== 'auto' && credentials.role !== 'all' ? credentials.role : null;
    let candidates = matches;

    if (requestedRole) {
      candidates = matches.filter(u => u.role === requestedRole);
      if (candidates.length === 0) {
        const available = [...new Set(matches.map(m => m.role))].join(', ');
        throw new Error(
          `College ID '${credentials.identifier || credentials.collegeId || credentials.email}' is registered as [${available}], not '${requestedRole}'. Switch role or register this ID for '${requestedRole}'.`
        );
      }
    }

    const found = candidates.find(u => u.password === password);
    if (!found) {
      throw new Error('Invalid College ID / email or password');
    }

    const safeUser = stripPassword(found);
    return { token: encodeLocalToken(safeUser), user: safeUser };
  },

  register: async (userData: {
    name: string;
    collegeId?: string;
    email?: string;
    password: string;
    role?: UserRole;
    phone?: string;
    badgeNumber?: string;
    department?: string;
    zone?: string;
  }) => {
    const store = readStore();
    const rawCollegeId = String(userData.collegeId || userData.badgeNumber || '').trim();
    const rawEmail = String(userData.email || '').trim().toLowerCase();
    const assignedRole: UserRole = (['student', 'faculty', 'security', 'admin'].includes(userData.role || '')
      ? userData.role
      : 'student') as UserRole;

    if (!userData.name?.trim() || !userData.password || (!rawCollegeId && !rawEmail)) {
      throw new Error('Name, College ID (or Email), and password are required');
    }

    if (rawCollegeId) {
      const dupCollege = store.users.find(
        u => u.college_id && u.college_id.toLowerCase() === rawCollegeId.toLowerCase() && u.role === assignedRole
      );
      if (dupCollege) {
        throw new Error(`College ID '${rawCollegeId}' is already registered as ${assignedRole}.`);
      }
    }

    let cleanEmail = rawEmail;
    if (cleanEmail) {
      const dupEmail = store.users.find(u => u.email.toLowerCase() === cleanEmail);
      if (dupEmail) {
        throw new Error('An account with this email address already exists');
      }
    } else {
      const slug = rawCollegeId.toLowerCase().replace(/[^a-z0-9._-]/g, '_') || 'user';
      cleanEmail = `${slug}.${assignedRole}@college.local`;
    }

    const nextId = store.users.reduce((max, u) => Math.max(max, u.id), 0) + 1;
    const newStoredUser: StoredUser = {
      id: nextId,
      name: userData.name.trim(),
      email: cleanEmail,
      college_id: rawCollegeId || cleanEmail,
      password: userData.password,
      role: assignedRole,
      phone: userData.phone || '',
      badge_number: userData.badgeNumber || rawCollegeId || '',
      department: userData.department || '',
      zone: userData.zone || 'Central Campus',
      created_at: new Date().toISOString()
    };

    store.users.push(newStoredUser);
    store.auditLogs.unshift({
      id: store.auditLogs.reduce((max, l) => Math.max(max, l.id), 0) + 1,
      user_id: newStoredUser.id,
      user_name: newStoredUser.name,
      user_role: newStoredUser.role,
      action: 'USER_REGISTERED',
      target_id: String(newStoredUser.id),
      details: `New account registered as ${newStoredUser.role} (College ID: ${newStoredUser.college_id})`,
      created_at: new Date().toISOString()
    });
    writeStore(store);

    const safeUser = stripPassword(newStoredUser);
    return { token: encodeLocalToken(safeUser), user: safeUser };
  },

  getMe: async () => {
    const store = readStore();
    const user = getCurrentLocalUser(store);
    if (!user) throw new Error('Unauthorized: Token expired or invalid');
    return { user: stripPassword(user) };
  },

  updateMyZone: async (zone: string) => {
    const store = readStore();
    const user = getCurrentLocalUser(store);
    if (!user) throw new Error('Unauthorized');
    user.zone = zone;
    writeStore(store);
    return { user: stripPassword(user) };
  },

  getDevices: async (params?: { status?: string; zone?: string }) => {
    const store = readStore();
    let devices = [...store.devices];
    if (params?.status) devices = devices.filter(d => d.status === params.status);
    if (params?.zone) devices = devices.filter(d => d.zone === params.zone);
    return { devices };
  },

  getDevice: async (id: string) => {
    const store = readStore();
    const device = store.devices.find(d => d.id === id);
    if (!device) throw new Error('Device not found');
    return { device };
  },

  createDevice: async (deviceData: Partial<PanicButtonDevice>) => {
    const store = readStore();
    const id = String(deviceData.id || `PB00${store.devices.length + 1}`).toUpperCase().trim();
    if (store.devices.some(d => d.id === id)) {
      throw new Error(`Device with ID '${id}' already exists.`);
    }
    const apiKey = `KEY_${id}_CAMPUS_LOCAL`;
    const device: PanicButtonDevice = {
      id,
      name: deviceData.name || `Station ${id}`,
      location_name: deviceData.location_name || 'Main Campus',
      building: deviceData.building || 'Main Building',
      floor: deviceData.floor || 'Ground Floor',
      zone: deviceData.zone || 'Central Campus',
      latitude: Number(deviceData.latitude || 18.5204),
      longitude: Number(deviceData.longitude || 73.8567),
      status: 'OPERATIONAL',
      battery_level: 100,
      signal_strength: -60,
      ip_address: '192.168.10.120',
      firmware_version: 'v2.4.1-esp32',
      api_key: apiKey,
      last_heartbeat: new Date().toISOString()
    };
    store.devices.push(device);
    writeStore(store);
    return { message: 'Device registered successfully', device, apiKey };
  },

  updateDevice: async (id: string, updates: Partial<PanicButtonDevice>) => {
    const store = readStore();
    const idx = store.devices.findIndex(d => d.id === id);
    if (idx === -1) throw new Error('Device not found');
    store.devices[idx] = { ...store.devices[idx], ...updates };
    writeStore(store);
    return { message: 'Device updated successfully', device: store.devices[idx] };
  },

  deleteDevice: async (id: string) => {
    const store = readStore();
    store.devices = store.devices.filter(d => d.id !== id);
    writeStore(store);
    return { message: `Device ${id} removed successfully` };
  },

  triggerHardwarePanic: async (id: string, options: { isSimulated?: boolean; source?: string; customNotes?: string }) => {
    const store = readStore();
    const device = store.devices.find(d => d.id === id) || store.devices[0];
    const currentUser = getCurrentLocalUser(store);
    const incidentId = `INC-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`;
    const now = new Date().toISOString();

    device.status = 'TRIGGERED';
    device.buzzer_active = true;
    device.camera_active = true;

    const incident: Incident = {
      id: incidentId,
      device_id: device.id,
      reported_by_user_id: currentUser?.id || null,
      reporter_name: currentUser?.name || null,
      incident_type: 'PANIC_BUTTON',
      status: 'ACTIVE',
      severity: 'CRITICAL',
      location_name: device.location_name,
      building: device.building,
      floor: device.floor,
      zone: device.zone,
      latitude: device.latitude,
      longitude: device.longitude,
      is_simulated: Boolean(options.isSimulated),
      description: options.customNotes || `Panic button ${device.id} triggered`,
      buzzer_sounded: true,
      camera_recorded: true,
      activated_at: now
    };
    store.incidents.unshift(incident);
    const alertPayload = {
      title: '🚨 CAMPUS EMERGENCY ALERT',
      heading: 'Emergency Button Activated!',
      location: incident.location_name,
      building: incident.building,
      floor: incident.floor,
      zone: incident.zone,
      deviceId: device.id,
      incidentId: incident.id,
      reportedByUserId: incident.reported_by_user_id || null,
      reporterName: incident.reporter_name || null,
      status: incident.status,
      severity: incident.severity,
      activatedAt: incident.activated_at,
      timestamp: new Date(incident.activated_at).toLocaleTimeString(),
      action: 'Please stay alert and notify campus security.',
      latitude: incident.latitude,
      longitude: incident.longitude,
      isSimulated: Boolean(incident.is_simulated),
      buzzerSounded: true,
      cameraRecorded: true,
      formattedText: `Emergency at ${incident.location_name}`
    };
    writeStore(store, { type: 'emergency:alert', payload: alertPayload });
    return { success: true, incident, alert: alertPayload };
  },

  sendDeviceHeartbeat: async (id: string) => {
    const store = readStore();
    const device = store.devices.find(d => d.id === id);
    if (!device) return { status: 'OK', buzzerActive: false, cameraActive: false };
    device.last_heartbeat = new Date().toISOString();
    writeStore(store);
    return { status: 'OK', buzzerActive: Boolean(device.buzzer_active), cameraActive: Boolean(device.camera_active) };
  },

  setDeviceBuzzer: async (id: string, active: boolean) => {
    const store = readStore();
    const device = store.devices.find(d => d.id === id);
    if (device) {
      device.buzzer_active = active;
      writeStore(store);
    }
    return { message: `Buzzer ${active ? 'activated' : 'muted'}`, active };
  },

  getIncidents: async (filters?: { status?: string; type?: string; zone?: string; deviceId?: string; limit?: number }) => {
    const store = readStore();
    let incidents = [...store.incidents];
    if (filters?.status) incidents = incidents.filter(i => i.status === filters.status);
    if (filters?.type) incidents = incidents.filter(i => i.incident_type === filters.type);
    if (filters?.zone) incidents = incidents.filter(i => i.zone === filters.zone);
    if (filters?.deviceId) incidents = incidents.filter(i => i.device_id === filters.deviceId);
    if (filters?.limit) incidents = incidents.slice(0, filters.limit);
    return { incidents };
  },

  getActiveIncidents: async () => {
    const store = readStore();
    const incidents = store.incidents.filter(i => ['ACTIVE', 'ACKNOWLEDGED', 'RESPONDING'].includes(i.status));
    return { incidents };
  },

  getIncidentDetails: async (id: string) => {
    const store = readStore();
    const incident = store.incidents.find(i => i.id === id);
    if (!incident) throw new Error('Incident not found');
    const acknowledgements = store.acknowledgements.filter(a => a.incident_id === id);
    const recordings = store.recordings.filter(r => r.incident_id === id);
    return { incident, acknowledgements, recordings };
  },

  triggerTestPanic: async (deviceId: string, customNotes?: string) => {
    return localFallbackApi.triggerHardwarePanic(deviceId, { isSimulated: true, customNotes });
  },

  reportMobileIncident: async (data: {
    incidentType: string;
    description: string;
    locationName?: string;
    building?: string;
    floor?: string;
    zone?: string;
    latitude?: number;
    longitude?: number;
  }) => {
    const store = readStore();
    const currentUser = getCurrentLocalUser(store);
    if (!currentUser) {
      throw new Error('Please sign in with your College ID before transmitting an SOS report.');
    }
    const incidentId = `INC-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`;
    const now = new Date().toISOString();
    const incident: Incident = {
      id: incidentId,
      reported_by_user_id: currentUser.id,
      reporter_name: currentUser.name,
      reporter_role: currentUser.role,
      incident_type: data.incidentType,
      status: 'ACTIVE',
      severity: 'CRITICAL',
      location_name: data.locationName || `Near ${currentUser.zone}`,
      building: data.building || 'Campus Grounds',
      floor: data.floor || 'Outdoor',
      zone: data.zone || currentUser.zone || 'Central Campus',
      latitude: data.latitude ?? 18.5204,
      longitude: data.longitude ?? 73.8567,
      is_simulated: false,
      description: data.description,
      buzzer_sounded: false,
      camera_recorded: true,
      activated_at: now
    };
    store.incidents.unshift(incident);
    const alertPayload = {
      title: '🚨 CAMPUS EMERGENCY ALERT',
      heading: 'Mobile SOS Activated!',
      location: incident.location_name,
      building: incident.building,
      floor: incident.floor,
      zone: incident.zone,
      deviceId: 'SOS-MOBILE',
      incidentId: incident.id,
      reportedByUserId: incident.reported_by_user_id || null,
      reporterName: incident.reporter_name || null,
      status: incident.status,
      severity: incident.severity,
      activatedAt: incident.activated_at,
      timestamp: new Date(incident.activated_at).toLocaleTimeString(),
      action: 'Please stay alert and notify campus security.',
      latitude: incident.latitude,
      longitude: incident.longitude,
      isSimulated: false,
      buzzerSounded: false,
      cameraRecorded: true,
      formattedText: `Mobile SOS at ${incident.location_name}`
    };
    writeStore(store, { type: 'emergency:alert', payload: alertPayload });
    return { success: true, incident, alert: alertPayload };
  },

  acknowledgeIncident: async (id: string, note?: string, status = 'ACKNOWLEDGED') => {
    const store = readStore();
    const currentUser = getCurrentLocalUser(store);
    const incident = store.incidents.find(i => i.id === id);
    if (!incident) throw new Error('Incident not found');
    const now = new Date().toISOString();
    if (incident.status === 'ACTIVE' && currentUser && ['security', 'admin'].includes(currentUser.role)) {
      incident.status = 'ACKNOWLEDGED';
      incident.acknowledged_at = now;
      incident.acknowledged_by = currentUser.id;
      incident.acknowledged_by_name = currentUser.name;
    }
    store.acknowledgements.push({
      id: store.acknowledgements.length + 1,
      incident_id: id,
      user_id: currentUser?.id || 0,
      user_role: currentUser?.role || 'student',
      user_name: currentUser?.name || 'Campus User',
      status,
      note: note || 'Acknowledged alert.',
      timestamp: now
    });
    writeStore(store);
    return { message: 'Acknowledgement recorded', incident };
  },

  updateIncidentStatus: async (id: string, status: string, notes?: string) => {
    const store = readStore();
    const currentUser = getCurrentLocalUser(store);
    const incident = store.incidents.find(i => i.id === id);
    if (!incident) throw new Error('Incident not found');

    const isPrivileged = currentUser && ['security', 'admin'].includes(currentUser.role);
    const isReporterTurningOff =
      currentUser && incident.reported_by_user_id === currentUser.id && ['RESOLVED', 'FALSE_ALARM'].includes(status);

    if (currentUser && !isPrivileged && !isReporterTurningOff) {
      throw new Error('Only security, admin, or the reporting user can turn off this emergency.');
    }

    const now = new Date().toISOString();
    incident.status = status as Incident['status'];
    if (status === 'RESPONDING') {
      incident.responding_at = now;
    } else if (status === 'RESOLVED' || status === 'FALSE_ALARM') {
      incident.resolved_at = now;
      incident.resolved_by = currentUser?.id || null;
      incident.resolved_by_name = currentUser?.name || 'Security Officer';
      incident.resolution_notes = notes || 'Cleared by campus security.';
      if (incident.device_id) {
        const dev = store.devices.find(d => d.id === incident.device_id);
        if (dev) {
          dev.buzzer_active = false;
          dev.camera_active = false;
          dev.status = 'OPERATIONAL';
        }
      }
    }
    writeStore(store, { type: 'emergency:status_change', payload: { incidentId: id, status } });
    return { message: `Incident updated to ${status}`, incident };
  },

  getStats: async () => {
    const store = readStore();
    const metrics: SystemStats = {
      totalIncidents: store.incidents.length,
      activeEmergencies: store.incidents.filter(i => ['ACTIVE', 'ACKNOWLEDGED', 'RESPONDING'].includes(i.status)).length,
      totalDevices: store.devices.length,
      operationalDevices: store.devices.filter(d => d.status === 'OPERATIONAL').length,
      offlineDevices: store.devices.filter(d => d.status === 'OFFLINE').length,
      avgResponseSec: 68
    };
    return { metrics, byType: [], byZone: [], byStatus: [] };
  },

  getRecordings: async () => {
    const store = readStore();
    return { recordings: store.recordings };
  },

  getRecordingAuditLogs: async () => {
    const store = readStore();
    return { logs: store.auditLogs };
  },

  getUsers: async (params?: { role?: string; zone?: string }) => {
    const store = readStore();
    let users = store.users.map(stripPassword);
    if (params?.role) users = users.filter(u => u.role === params.role);
    if (params?.zone) users = users.filter(u => u.zone === params.zone);
    return { users };
  },

  updateUserRole: async (id: number, data: { role?: string; badgeNumber?: string; department?: string; zone?: string }) => {
    const store = readStore();
    const user = store.users.find(u => u.id === id);
    if (!user) throw new Error('User not found');
    if (data.role) user.role = data.role as UserRole;
    if (data.badgeNumber !== undefined) user.badge_number = data.badgeNumber;
    if (data.department !== undefined) user.department = data.department;
    if (data.zone !== undefined) user.zone = data.zone;
    writeStore(store);
    return { message: 'User updated successfully', user: stripPassword(user) };
  },

  deleteUser: async (id: number) => {
    const store = readStore();
    store.users = store.users.filter(u => u.id !== id);
    writeStore(store);
    return { message: 'User removed successfully' };
  },

  getAllAuditLogs: async () => {
    const store = readStore();
    return { logs: store.auditLogs };
  },

  getContacts: async () => {
    const store = readStore();
    return { contacts: store.contacts };
  },

  getGuidelines: async () => {
    const store = readStore();
    return { guidelines: store.guidelines };
  }
};
