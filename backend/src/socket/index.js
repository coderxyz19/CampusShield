import { Server } from 'socket.io';
import { verifyToken } from '../config/jwt.js';
import { db } from '../database/db.js';
import { setSocketIO } from '../services/notificationService.js';

export function initializeSocket(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE']
    }
  });

  setSocketIO(io);

  io.on('connection', (socket) => {
    const token = socket.handshake.auth?.token || socket.handshake.query?.token;
    let user = null;

    if (token) {
      user = verifyToken(token);
      if (user) {
        socket.user = user;
        socket.join(`role:${user.role}`);
        if (user.zone) {
          socket.join(`zone:${user.zone}`);
        }
        console.log(`[Socket] User ${user.name} (${user.role}) connected: ${socket.id}`);
      }
    }

    // Role subscription
    socket.on('join:role', (role) => {
      socket.join(`role:${role}`);
      console.log(`[Socket] Client ${socket.id} joined role:${role}`);
    });

    // Zone subscription
    socket.on('join:zone', (zone) => {
      socket.join(`zone:${zone}`);
      console.log(`[Socket] Client ${socket.id} joined zone:${zone}`);
    });

    // Device telemetry subscription
    socket.on('subscribe:device', (deviceId) => {
      socket.join(`device:${deviceId}`);
    });

    // Real-time ping/pong
    socket.on('ping', () => {
      socket.emit('pong', { time: Date.now() });
    });

    socket.on('disconnect', () => {
      // client disconnected
    });
  });

  // Background Device Watchdog (Heartbeat Monitor)
  // Check every 30 seconds for devices that haven't sent a heartbeat in 3 minutes
  setInterval(async () => {
    try {
      const offlineThresholdSeconds = 180; // 3 minutes
      const cutoffIso = new Date(Date.now() - offlineThresholdSeconds * 1000).toISOString();
      const potentiallyOffline = await db.all(
        `SELECT id, name, location_name, last_heartbeat, status
         FROM devices
         WHERE status = 'OPERATIONAL'
           AND last_heartbeat < ?`,
        [cutoffIso]
      );

      if (potentiallyOffline && potentiallyOffline.length > 0) {
        for (const dev of potentiallyOffline) {
          await db.run("UPDATE devices SET status = 'OFFLINE' WHERE id = ?", [dev.id]);
          console.warn(`[Watchdog] Device ${dev.id} marked OFFLINE due to missed heartbeats.`);

          io.to('role:admin').emit('device:offline_alert', {
            deviceId: dev.id,
            name: dev.name,
            location: dev.location_name,
            lastHeartbeat: dev.last_heartbeat,
            message: `⚠️ Alert: Panic Station ${dev.id} (${dev.location_name}) has lost connectivity.`
          });

          io.emit('device:status_change', {
            deviceId: dev.id,
            status: 'OFFLINE'
          });
        }
      }
    } catch (err) {
      // Handle timer catch silently
    }
  }, 30000);

  return io;
}
