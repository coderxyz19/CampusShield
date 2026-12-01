import bcrypt from 'bcryptjs';
import { db, initDatabase } from './database/db.js';

export async function seedData() {
  await initDatabase();

  console.log('[Seed] Checking existing data...');
  const userCount = await db.get('SELECT COUNT(*) as count FROM users');
  if (userCount && Number(userCount.count) > 0) {
    console.log('[Seed] Database already seeded. Skipping initial seeding.');
    return;
  }

  console.log('[Seed] Seeding sample users, devices, guidelines, and contacts...');

  const passwordHash = await bcrypt.hash('Campus@123', 10);
  const adminHash = await bcrypt.hash('Admin@123', 10);
  const securityHash = await bcrypt.hash('Security@123', 10);

  // 1. Users
  const users = [
    {
      name: 'Dr. Robert Hayes (Chief Security Officer)',
      email: 'admin@campus.edu',
      password: adminHash,
      role: 'admin',
      phone: '+1 (555) 019-2831',
      badge_number: 'ADM-001',
      department: 'Campus Safety & Administration',
      zone: 'Central Campus'
    },
    {
      name: 'Officer Marcus Vance',
      email: 'security@campus.edu',
      password: securityHash,
      role: 'security',
      phone: '+1 (555) 019-2832',
      badge_number: 'SEC-101',
      department: 'Quick Response Security Unit',
      zone: 'Academic Zone'
    },
    {
      name: 'Officer Sarah Jenkins',
      email: 'patrol@campus.edu',
      password: securityHash,
      role: 'security',
      phone: '+1 (555) 019-2833',
      badge_number: 'SEC-102',
      department: 'Night Patrol & Hostel Security',
      zone: 'Hostel Zone'
    },
    {
      name: 'Prof. Ananya Sharma',
      email: 'faculty@campus.edu',
      password: passwordHash,
      role: 'faculty',
      phone: '+1 (555) 019-2834',
      badge_number: 'FAC-409',
      department: 'Computer Science & Engineering',
      zone: 'Academic Zone'
    },
    {
      name: 'Priya Patel',
      email: 'student@campus.edu',
      password: passwordHash,
      role: 'student',
      phone: '+1 (555) 019-2835',
      badge_number: 'STU-2024-512',
      department: 'Information Technology (Year 3)',
      zone: 'Hostel Zone'
    },
    {
      name: 'Aman Verma',
      email: 'student2@campus.edu',
      password: passwordHash,
      role: 'student',
      phone: '+1 (555) 019-2836',
      badge_number: 'STU-2024-890',
      department: 'Mechanical Engineering (Year 2)',
      zone: 'Central Campus'
    }
  ];

  for (const u of users) {
    await db.run(
      `INSERT INTO users (name, email, college_id, password, role, phone, badge_number, department, zone)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [u.name, u.email, u.badge_number, u.password, u.role, u.phone, u.badge_number, u.department, u.zone]
    );
  }

  // 2. Devices (Panic Buttons as defined in requirement)
  // Coordinates are calibrated around a central educational campus
  const devices = [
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
      api_key: 'KEY_PB001_CAMPUS_SECURE_AUTH'
    },
    {
      id: 'PB002',
      name: 'Academic Block Emergency Hub',
      location_name: 'Academic Block, Second Floor',
      building: 'Academic Block A',
      floor: 'Second Floor Corridor (East)',
      zone: 'Academic Zone',
      latitude: 18.52180,
      longitude: 73.85750,
      status: 'OPERATIONAL',
      battery_level: 92,
      signal_strength: -62,
      ip_address: '192.168.10.102',
      mac_address: '24:0A:C4:02:PB:02',
      firmware_version: 'v2.4.1-esp32',
      api_key: 'KEY_PB002_CAMPUS_SECURE_AUTH'
    },
    {
      id: 'PB003',
      name: 'Girls Hostel Safety Station',
      location_name: "Girls' Hostel Entrance",
      building: 'Kaveri Residence Hall',
      floor: 'Ground Floor Main Gate',
      zone: 'Hostel Zone',
      latitude: 18.51920,
      longitude: 73.85530,
      status: 'OPERATIONAL',
      battery_level: 100,
      signal_strength: -54,
      ip_address: '192.168.10.103',
      mac_address: '24:0A:C4:03:PB:03',
      firmware_version: 'v2.4.1-esp32',
      api_key: 'KEY_PB003_CAMPUS_SECURE_AUTH'
    },
    {
      id: 'PB004',
      name: 'College Canteen Panic Station',
      location_name: 'College Canteen & Food Court',
      building: 'Student Amenities Complex',
      floor: 'Ground Floor Dining Area',
      zone: 'Central Campus',
      latitude: 18.52110,
      longitude: 73.85890,
      status: 'OPERATIONAL',
      battery_level: 85,
      signal_strength: -69,
      ip_address: '192.168.10.104',
      mac_address: '24:0A:C4:04:PB:04',
      firmware_version: 'v2.4.1-esp32',
      api_key: 'KEY_PB004_CAMPUS_SECURE_AUTH'
    },
    {
      id: 'PB005',
      name: 'Parking Area & Gate 2 Station',
      location_name: 'Parking Area & North Perimeter',
      building: 'North Gate 2 Outpost',
      floor: 'Outdoor Ground Pillar 4',
      zone: 'Perimeter Zone',
      latitude: 18.52250,
      longitude: 73.85460,
      status: 'OPERATIONAL',
      battery_level: 79,
      signal_strength: -73,
      ip_address: '192.168.10.105',
      mac_address: '24:0A:C4:05:PB:05',
      firmware_version: 'v2.4.1-esp32',
      api_key: 'KEY_PB005_CAMPUS_SECURE_AUTH'
    },
    {
      id: 'PB006',
      name: 'Science Complex Labs Station',
      location_name: 'Science Complex, Chemistry Wing',
      building: 'Sir CV Raman Science Building',
      floor: 'First Floor Chemical Store',
      zone: 'Academic Zone',
      latitude: 18.51880,
      longitude: 73.85820,
      status: 'OPERATIONAL',
      battery_level: 95,
      signal_strength: -60,
      ip_address: '192.168.10.106',
      mac_address: '24:0A:C4:06:PB:06',
      firmware_version: 'v2.4.1-esp32',
      api_key: 'KEY_PB006_CAMPUS_SECURE_AUTH'
    }
  ];

  for (const d of devices) {
    await db.run(
      `INSERT INTO devices (id, name, location_name, building, floor, zone, latitude, longitude, status, battery_level, signal_strength, ip_address, mac_address, firmware_version, api_key)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [d.id, d.name, d.location_name, d.building, d.floor, d.zone, d.latitude, d.longitude, d.status, d.battery_level, d.signal_strength, d.ip_address, d.mac_address, d.firmware_version, d.api_key]
    );
  }

  // 3. Campus Emergency Contacts
  const contacts = [
    {
      name: 'Security Operations Center (SOC) Command Control',
      category: 'SECURITY',
      phone: '+1 (555) 911-0001',
      alternate_phone: 'Ext 101',
      email: 'security-hq@campus.edu',
      location: 'Administrative Block, Ground Floor Room 102',
      available_hours: '24 Hours / 365 Days'
    },
    {
      name: 'Quick Reaction Team (QRT) Mobile Patrol Unit',
      category: 'SECURITY',
      phone: '+1 (555) 911-0002',
      alternate_phone: 'Radio Ch-3',
      email: 'qrt@campus.edu',
      location: 'Central Plaza Security Kiosk',
      available_hours: '24/7 Mobile Response'
    },
    {
      name: 'Campus Health Centre & Emergency Ambulance',
      category: 'MEDICAL',
      phone: '+1 (555) 911-0003',
      alternate_phone: 'Ext 108',
      email: 'healthcenter@campus.edu',
      location: 'Health Centre Building, South Wing',
      available_hours: '24/7 Medical Staff on Duty'
    },
    {
      name: "Women's Safety Redressal & Anti-Harassment Cell",
      category: 'HELPLINE',
      phone: '+1 (555) 911-0004',
      alternate_phone: '+1 (555) 911-0005',
      email: 'womens-cell@campus.edu',
      location: 'Student Affairs Center, 2nd Floor',
      available_hours: '9:00 AM - 9:00 PM (24/7 Helpline)'
    },
    {
      name: 'Anti-Ragging Squad & Student Welfare Committee',
      category: 'DISCIPLINARY',
      phone: '+1 (555) 911-0006',
      alternate_phone: 'Toll Free: 1800-CAMPUS-SAFE',
      email: 'anti-ragging@campus.edu',
      location: "Dean of Student Affairs Office",
      available_hours: '24/7 Confidential Helpline'
    },
    {
      name: 'Counseling & Mental Health Crisis Support',
      category: 'COUNSELING',
      phone: '+1 (555) 911-0007',
      alternate_phone: '+1 (555) 911-0008',
      email: 'counseling@campus.edu',
      location: 'Wellness Center, Room 204',
      available_hours: '8:00 AM - 8:00 PM (After-hours on call)'
    }
  ];

  for (const c of contacts) {
    await db.run(
      `INSERT INTO campus_contacts (name, category, phone, alternate_phone, email, location, available_hours)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [c.name, c.category, c.phone, c.alternate_phone, c.email, c.location, c.available_hours]
    );
  }

  // 4. Campus Emergency Guidelines & SOPs
  const guidelines = [
    {
      id: 'SOP-HARASSMENT',
      title: 'Harassment & Stalking Emergency Protocol',
      category: 'Safety & Threats',
      instructions: JSON.stringify([
        'Head immediately towards the nearest illuminated area or crowded building.',
        'Locate and hit the nearest CampusShield Panic Button station immediately.',
        'The loud alarm buzzer will sound to deter the aggressor, and camera recording will start automatically.',
        'Use the in-app SOS or call Campus Security (+1 555 911-0001) if moving.',
        'Do not hesitate or worry about false alarms; your safety is priority #1.'
      ]),
      dos: JSON.stringify([
        'Make noise or move near a panic button station',
        'Note physical description, clothes, and direction of suspect',
        'Stay on the phone with security dispatch until officers reach you'
      ]),
      donts: JSON.stringify([
        'Do not take isolated shortcuts, dark alleys, or unmonitored exits',
        'Do not engage physically unless in direct unavoidable self-defense',
        'Do not leave the safe location until verified security arrives'
      ])
    },
    {
      id: 'SOP-RAGGING',
      title: 'Anti-Ragging Immediate Intervention',
      category: 'Student Protection',
      instructions: JSON.stringify([
        'Campus maintains a strict ZERO-TOLERANCE policy against ragging or bullying of any kind.',
        'Press any physical panic button or submit an Incident Report via this app.',
        'Anti-Ragging flying squads will be dispatched within 3 minutes.',
        'All reports can be kept confidential upon request.'
      ]),
      dos: JSON.stringify([
        'Report incident immediately; timely action protects others too',
        'Seek assistance from hostel wardens or resident security guards',
        'Keep records of messages or incidents if safe to do so'
      ]),
      donts: JSON.stringify([
        'Do not submit to intimidating demands or coercion',
        'Never hesitate to trigger the emergency button when feeling unsafe'
      ])
    },
    {
      id: 'SOP-MEDICAL',
      title: 'Medical Emergency & First Aid Response',
      category: 'Medical',
      instructions: JSON.stringify([
        'Activate the nearest panic button and select MEDICAL EMERGENCY on your app.',
        'Campus medical ambulance and EMT responders will be dispatched immediately.',
        'Check for responsiveness, breathing, and severe bleeding.',
        'Keep patient calm and still; do not move injured persons unless immediate environmental danger exists.'
      ]),
      dos: JSON.stringify([
        'Call Health Centre (+1 555 911-0003) immediately',
        'Administer First Aid or CPR if trained and necessary',
        'Send a companion to guide the ambulance at the nearest road gate'
      ]),
      donts: JSON.stringify([
        'Do not give oral fluids to an unconscious person',
        'Do not crowd around the patient; allow fresh air ventilation'
      ])
    },
    {
      id: 'SOP-THREAT',
      title: 'Active Physical Threat / Lockdown Procedure',
      category: 'Critical Threat',
      instructions: JSON.stringify([
        'RUN: If there is an accessible escape path, evacuate immediately leaving belongings behind.',
        'HIDE: If evacuation is impossible, lock and barricade the door, turn off lights, silence cell phones.',
        'FIGHT: As an absolute last resort when your life is in imminent danger, act with aggression to incapacitate.'
      ]),
      dos: JSON.stringify([
        'Follow instructions of security and police officers immediately',
        'Keep hands visible with fingers spread when approaching security'
      ]),
      donts: JSON.stringify([
        'Do not scream or make noise while hiding',
        'Do not stop to gather personal property'
      ])
    }
  ];

  for (const g of guidelines) {
    await db.run(
      `INSERT INTO campus_guidelines (id, title, category, instructions, dos, donts)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [g.id, g.title, g.category, g.instructions, g.dos, g.donts]
    );
  }

  // 5. Seed Historical / Sample Incidents to demonstrate analytics and status lifecycle
  const pastIncidents = [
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
      activated_at: new Date(Date.now() - 3600000 * 24 * 2).toISOString(),
      acknowledged_at: new Date(Date.now() - 3600000 * 24 * 2 + 35000).toISOString(),
      acknowledged_by: 2,
      responding_at: new Date(Date.now() - 3600000 * 24 * 2 + 75000).toISOString(),
      resolved_at: new Date(Date.now() - 3600000 * 24 * 2 + 900000).toISOString(),
      resolved_by: 2,
      resolution_notes: 'Officer Vance arrived in 75 seconds. Student was escorted safely to campus shuttle after being harassed by an outside trespasser. Trespasser detained.',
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
      latitude: 18.52110,
      longitude: 73.85890,
      is_simulated: false,
      description: 'Medical emergency: Severe allergic reaction reported at canteen.',
      buzzer_sounded: true,
      camera_recorded: true,
      activated_at: new Date(Date.now() - 3600000 * 18).toISOString(),
      acknowledged_at: new Date(Date.now() - 3600000 * 18 + 20000).toISOString(),
      acknowledged_by: 2,
      responding_at: new Date(Date.now() - 3600000 * 18 + 60000).toISOString(),
      resolved_at: new Date(Date.now() - 3600000 * 18 + 1800000).toISOString(),
      resolved_by: 2,
      resolution_notes: 'Campus EMT dispatched. Epinephrine administered on site. Student stabilized and transferred to health clinic.',
      response_time_seconds: 60
    },
    {
      id: 'INC-2026-003',
      device_id: 'PB005',
      reported_by_user_id: null,
      incident_type: 'SUSPICIOUS_ACTIVITY',
      status: 'FALSE_ALARM',
      severity: 'MEDIUM',
      location_name: 'Parking Area & North Perimeter',
      building: 'North Gate 2 Outpost',
      floor: 'Outdoor Ground Pillar 4',
      zone: 'Perimeter Zone',
      latitude: 18.52250,
      longitude: 73.85460,
      is_simulated: false,
      description: 'Button pressed during maintenance check.',
      buzzer_sounded: true,
      camera_recorded: true,
      activated_at: new Date(Date.now() - 3600000 * 8).toISOString(),
      acknowledged_at: new Date(Date.now() - 3600000 * 8 + 40000).toISOString(),
      acknowledged_by: 3,
      responding_at: new Date(Date.now() - 3600000 * 8 + 110000).toISOString(),
      resolved_at: new Date(Date.now() - 3600000 * 8 + 300000).toISOString(),
      resolved_by: 3,
      resolution_notes: 'Accidental activation confirmed by facilities technician. System operating normally.',
      response_time_seconds: 110
    }
  ];

  for (const inc of pastIncidents) {
    await db.run(
      `INSERT INTO incidents (id, device_id, reported_by_user_id, incident_type, status, severity, location_name, building, floor, zone, latitude, longitude, is_simulated, description, buzzer_sounded, camera_recorded, activated_at, acknowledged_at, acknowledged_by, responding_at, resolved_at, resolved_by, resolution_notes, response_time_seconds)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        inc.id, inc.device_id, inc.reported_by_user_id, inc.incident_type, inc.status, inc.severity,
        inc.location_name, inc.building, inc.floor, inc.zone, inc.latitude, inc.longitude,
        inc.is_simulated, inc.description, inc.buzzer_sounded, inc.camera_recorded,
        inc.activated_at, inc.acknowledged_at, inc.acknowledged_by, inc.responding_at,
        inc.resolved_at, inc.resolved_by, inc.resolution_notes, inc.response_time_seconds
      ]
    );

    // Acknowledgements
    await db.run(
      `INSERT INTO incident_acknowledgements (incident_id, user_id, user_role, user_name, status, note, timestamp)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [inc.id, 2, 'security', 'Officer Marcus Vance', 'RESOLVED', 'Attended and cleared scene.', inc.resolved_at]
    );

    // Recordings metadata for demonstration
    await db.run(
      `INSERT INTO recordings (id, incident_id, device_id, media_type, file_path, file_size_bytes, duration_seconds, encryption_status, retention_days, expires_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        `REC-${inc.id.replace('INC-', '')}`,
        inc.id,
        inc.device_id,
        'video/mp4',
        `/uploads/recordings/sample_${inc.id.toLowerCase()}.mp4`,
        14850200,
        185,
        'ENCRYPTED_AES256',
        30,
        new Date(Date.now() + 3600000 * 24 * 28).toISOString(),
        inc.activated_at
      ]
    );
  }

  // 6. Audit logs
  await db.run(
    `INSERT INTO audit_logs (user_id, user_name, user_role, action, target_id, details, ip_address)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [1, 'Dr. Robert Hayes (Chief Security Officer)', 'admin', 'SYSTEM_INITIALIZATION', 'SYSTEM', 'CampusShield database schema initialized and seeded with baseline devices and security posts.', '127.0.0.1']
  );

  console.log('[Seed] Seeding completed successfully!');
}

if (process.argv[1]?.endsWith('seed.js')) {
  await seedData();
  process.exit(0);
}
