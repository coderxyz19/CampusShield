import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const args = process.argv.slice(2);
let targetMode = 'student';

for (const arg of args) {
  if (arg.startsWith('--mode=')) {
    targetMode = arg.split('=')[1].toLowerCase().trim();
  } else if (arg === '--all') {
    targetMode = 'all';
  } else if (arg === 'admin' || arg === 'security' || arg === 'student') {
    targetMode = arg;
  }
}

const MODES = {
  admin: {
    appId: 'com.app.admin',
    appName: 'CampusShield Admin',
    webDir: 'dist/admin',
    iconName: 'admin-icon-192.png'
  },
  security: {
    appId: 'com.app.security',
    appName: 'CampusShield Security',
    webDir: 'dist/security',
    iconName: 'security-icon-192.png'
  },
  student: {
    appId: 'com.app.student',
    appName: 'CampusShield Student',
    webDir: 'dist/student',
    iconName: 'student-icon-192.png'
  }
};

function copyRecursive(src, dest) {
  if (!fs.existsSync(src)) return;
  if (!fs.existsSync(dest)) fs.mkdirSync(dest, { recursive: true });

  const entries = fs.readdirSync(src, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name === 'downloads') continue;
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyRecursive(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function syncFlavor(modeKey, isPrimary = false) {
  const conf = MODES[modeKey];
  if (!conf) {
    console.error(`Unknown mode: ${modeKey}`);
    return;
  }

  console.log(`\n======================================================`);
  console.log(`🚀 Syncing Capacitor Assets for ${conf.appName} (${conf.appId})`);
  console.log(`======================================================`);

  const webDist = path.resolve(conf.webDir);
  if (!fs.existsSync(webDist) || !fs.existsSync(path.join(webDist, 'index.html'))) {
    console.log(`[Build] Web assets missing in ${conf.webDir}. Running build:${modeKey}...`);
    execSync(`npm run build:${modeKey}`, { stdio: 'inherit' });
  }

  // 1. Destination for Flavor assets: android/app/src/<flavor>/assets
  const flavorAssetsDir = path.resolve('android', 'app', 'src', modeKey, 'assets');
  const flavorPublicDir = path.join(flavorAssetsDir, 'public');

  if (fs.existsSync(flavorPublicDir)) {
    fs.rmSync(flavorPublicDir, { recursive: true, force: true });
  }
  fs.mkdirSync(flavorPublicDir, { recursive: true });

  console.log(`[Copy] Copying web assets to ${flavorPublicDir}...`);
  copyRecursive(webDist, flavorPublicDir);

  // Generate flavor capacitor.config.json
  const configJson = {
    appId: conf.appId,
    appName: conf.appName,
    webDir: conf.webDir,
    bundledWebRuntime: false,
    server: {
      androidScheme: 'https',
      cleartext: true
    },
    android: {
      allowMixedContent: true,
      captureInput: true,
      webContentsDebuggingEnabled: true
    }
  };

  const flavorConfigPath = path.join(flavorAssetsDir, 'capacitor.config.json');
  fs.writeFileSync(flavorConfigPath, JSON.stringify(configJson, null, 2));
  console.log(`[Config] Wrote ${flavorConfigPath}`);

  // 2. If this is the active/primary mode, also update main assets for direct Android Studio running
  if (isPrimary) {
    const mainAssetsDir = path.resolve('android', 'app', 'src', 'main', 'assets');
    const mainPublicDir = path.join(mainAssetsDir, 'public');

    if (fs.existsSync(mainPublicDir)) {
      fs.rmSync(mainPublicDir, { recursive: true, force: true });
    }
    fs.mkdirSync(mainPublicDir, { recursive: true });

    copyRecursive(webDist, mainPublicDir);
    fs.writeFileSync(path.join(mainAssetsDir, 'capacitor.config.json'), JSON.stringify(configJson, null, 2));
    console.log(`[Primary] Updated main assets for ${conf.appName} (${conf.appId})`);
  }

  console.log(`✓ Successfully synced ${conf.appName} (${conf.appId})!`);
}

if (targetMode === 'all') {
  syncFlavor('admin', false);
  syncFlavor('security', false);
  syncFlavor('student', true); // Default active in main
  console.log('\n🎉 ALL THREE CAPACITOR FLAVORS SYNCED SUCCESSFULLY!');
} else {
  syncFlavor(targetMode, true);
}
