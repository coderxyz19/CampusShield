-- CampusShield - PostgreSQL Production Schema
-- Compatible with PostgreSQL 13+

CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    college_id VARCHAR(80),
    password VARCHAR(255) NOT NULL,
    role VARCHAR(30) NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'faculty', 'security', 'admin')),
    phone VARCHAR(30),
    badge_number VARCHAR(50),
    department VARCHAR(100),
    zone VARCHAR(100) DEFAULT 'Central Campus',
    fcm_token TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_college_id_role
    ON users (LOWER(college_id), role)
    WHERE college_id IS NOT NULL AND college_id <> '';

CREATE TABLE IF NOT EXISTS devices (
    id VARCHAR(50) PRIMARY KEY, -- PB001, PB002, etc.
    name VARCHAR(150) NOT NULL,
    location_name VARCHAR(255) NOT NULL,
    building VARCHAR(100) NOT NULL,
    floor VARCHAR(50) NOT NULL,
    zone VARCHAR(100) NOT NULL,
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    status VARCHAR(30) DEFAULT 'OPERATIONAL' CHECK (status IN ('OPERATIONAL', 'MAINTENANCE', 'OFFLINE', 'TRIGGERED')),
    battery_level INTEGER DEFAULT 100 CHECK (battery_level BETWEEN 0 AND 100),
    signal_strength INTEGER DEFAULT -65, -- dBm
    ip_address VARCHAR(45) DEFAULT '192.168.1.100',
    mac_address VARCHAR(50),
    firmware_version VARCHAR(20) DEFAULT 'v2.4.1-esp32',
    api_key VARCHAR(100),
    buzzer_active BOOLEAN DEFAULT FALSE,
    camera_active BOOLEAN DEFAULT FALSE,
    last_heartbeat TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS incidents (
    id VARCHAR(50) PRIMARY KEY, -- INC-2026-XXXX
    device_id VARCHAR(50) REFERENCES devices(id) ON DELETE SET NULL,
    reported_by_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    incident_type VARCHAR(50) NOT NULL DEFAULT 'PANIC_BUTTON',
    status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'ACKNOWLEDGED', 'RESPONDING', 'RESOLVED', 'FALSE_ALARM')),
    severity VARCHAR(20) DEFAULT 'CRITICAL' CHECK (severity IN ('CRITICAL', 'HIGH', 'MEDIUM', 'LOW')),
    location_name VARCHAR(255) NOT NULL,
    building VARCHAR(100) NOT NULL,
    floor VARCHAR(50) NOT NULL,
    zone VARCHAR(100) NOT NULL,
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    is_simulated BOOLEAN DEFAULT FALSE,
    description TEXT,
    buzzer_sounded BOOLEAN DEFAULT TRUE,
    camera_recorded BOOLEAN DEFAULT TRUE,
    activated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    acknowledged_at TIMESTAMP WITH TIME ZONE,
    acknowledged_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    responding_at TIMESTAMP WITH TIME ZONE,
    resolved_at TIMESTAMP WITH TIME ZONE,
    resolved_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    resolution_notes TEXT,
    response_time_seconds INTEGER
);

CREATE TABLE IF NOT EXISTS incident_acknowledgements (
    id SERIAL PRIMARY KEY,
    incident_id VARCHAR(50) NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    user_role VARCHAR(30) NOT NULL,
    user_name VARCHAR(150) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'ACKNOWLEDGED',
    note TEXT,
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS recordings (
    id VARCHAR(50) PRIMARY KEY, -- REC-2026-XXXX
    incident_id VARCHAR(50) REFERENCES incidents(id) ON DELETE CASCADE,
    device_id VARCHAR(50) REFERENCES devices(id) ON DELETE SET NULL,
    media_type VARCHAR(50) NOT NULL DEFAULT 'video/mp4',
    file_path TEXT NOT NULL,
    file_size_bytes BIGINT DEFAULT 0,
    duration_seconds INTEGER DEFAULT 0,
    encryption_status VARCHAR(50) DEFAULT 'ENCRYPTED_AES256',
    retention_days INTEGER DEFAULT 30,
    expires_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS audit_logs (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    user_name VARCHAR(150),
    user_role VARCHAR(30),
    action VARCHAR(80) NOT NULL,
    target_id VARCHAR(100),
    details TEXT,
    ip_address VARCHAR(45),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS campus_contacts (
    id SERIAL PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    category VARCHAR(50) NOT NULL,
    phone VARCHAR(50) NOT NULL,
    alternate_phone VARCHAR(50),
    email VARCHAR(150),
    location VARCHAR(200),
    available_hours VARCHAR(100) DEFAULT '24/7'
);

CREATE TABLE IF NOT EXISTS campus_guidelines (
    id VARCHAR(50) PRIMARY KEY,
    title VARCHAR(200) NOT NULL,
    category VARCHAR(50) NOT NULL,
    instructions TEXT NOT NULL, -- JSON string
    dos TEXT, -- JSON string
    donts TEXT -- JSON string
);

-- Indexes for lightning fast queries
CREATE INDEX IF NOT EXISTS idx_devices_status ON devices(status);
CREATE INDEX IF NOT EXISTS idx_devices_zone ON devices(zone);
CREATE INDEX IF NOT EXISTS idx_incidents_status ON incidents(status);
CREATE INDEX IF NOT EXISTS idx_incidents_activated_at ON incidents(activated_at);
CREATE INDEX IF NOT EXISTS idx_recordings_incident_id ON recordings(incident_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON audit_logs(action);

-- Persistent App Configuration (e.g. auto-generated VAPID keys)
CREATE TABLE IF NOT EXISTS app_config (
    key VARCHAR(100) PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Web Push Subscriptions (background alerts even when app/browser is closed)
CREATE TABLE IF NOT EXISTS push_subscriptions (
    id SERIAL PRIMARY KEY,
    endpoint TEXT UNIQUE NOT NULL,
    p256dh TEXT NOT NULL,
    auth TEXT NOT NULL,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    user_role VARCHAR(30),
    portal_mode VARCHAR(30) DEFAULT 'all',
    device_label TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
