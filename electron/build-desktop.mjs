import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Automatically terminate any existing running desktop instances before rebuilding to release file locks
try {
  execSync('powershell.exe -Command "Get-Process | Where-Object { $_.ProcessName -like \'*CampusShield*\' } | Stop-Process -Force -ErrorAction SilentlyContinue"', {
    stdio: 'ignore'
  });
} catch {}

try {
  execSync('powershell.exe -Command "Get-CimInstance Win32_Process | Where-Object { $_.ExecutablePath -like \'*dist-desktop*\' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }"', {
    stdio: 'ignore'
  });
} catch {}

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
    name: 'CampusShield Admin Portal',
    appId: 'com.campusshield.admin',
    config: 'electron-builder.admin.json',
    webDir: '../frontend/dist/admin'
  },
  security: {
    name: 'CampusShield Security SOC',
    appId: 'com.campusshield.security',
    config: 'electron-builder.security.json',
    webDir: '../frontend/dist/security'
  },
  student: {
    name: 'CampusShield Student SOS',
    appId: 'com.campusshield.student',
    config: 'electron-builder.student.json',
    webDir: '../frontend/dist/student'
  }
};

function copyDirRecursive(src, dest) {
  if (!fs.existsSync(src)) return;
  if (!fs.existsSync(dest)) fs.mkdirSync(dest, { recursive: true });

  const entries = fs.readdirSync(src, { withFileTypes: true });
  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function buildMode(modeKey) {
  const profile = MODES[modeKey];
  if (!profile) {
    console.error(`Unknown mode: ${modeKey}`);
    return;
  }

  console.log(`\n=============================================================`);
  console.log(`💻 Building Standalone Desktop Executable for ${profile.name}`);
  console.log(`   App ID: ${profile.appId}`);
  console.log(`   Config: ${profile.config}`);
  console.log(`=============================================================`);

  // 1. Compile fresh web bundle for the mode
  const webPath = path.resolve(__dirname, profile.webDir);
  console.log(`[Frontend] Compiling web bundle for ${modeKey} with npm run build:${modeKey}...`);
  execSync(`npm run build:${modeKey}`, {
    cwd: path.resolve(__dirname, '..', 'frontend'),
    stdio: 'inherit'
  });

  // 2. Stage files inside electron directory so electron-builder bundles them directly into app.asar
  const stagingDist = path.join(__dirname, 'dist');
  const stagingIcons = path.join(__dirname, 'icons');
  const iconsSource = path.resolve(__dirname, '..', 'frontend', 'public', 'icons');

  if (fs.existsSync(stagingDist)) fs.rmSync(stagingDist, { recursive: true, force: true });
  fs.mkdirSync(stagingDist, { recursive: true });
  copyDirRecursive(webPath, stagingDist);

  if (fs.existsSync(stagingIcons)) fs.rmSync(stagingIcons, { recursive: true, force: true });
  fs.mkdirSync(stagingIcons, { recursive: true });
  copyDirRecursive(iconsSource, stagingIcons);

  // 3. Write hardcoded mode.json into the app package
  const modeConfigPath = path.join(__dirname, 'mode.json');
  fs.writeFileSync(modeConfigPath, JSON.stringify({
    mode: modeKey,
    appId: profile.appId,
    name: profile.name,
    builtAt: new Date().toISOString()
  }, null, 2));

  console.log(`[Staging] Staged ${modeKey} web assets and icons into package...`);

  // 4. Set environment and invoke electron-builder
  console.log(`[Packaging] Running electron-builder --config ${profile.config} --win --dir...`);
  try {
    execSync(`npx electron-builder --config ${profile.config} --win --dir`, {
      cwd: __dirname,
      stdio: 'inherit',
      env: {
        ...process.env,
        ELECTRON_APP_MODE: modeKey,
        CSC_IDENTITY_AUTO_DISCOVERY: 'false'
      }
    });
    console.log(`✓ Finished packaging ${profile.name}!`);
  } catch (err) {
    console.error(`[Packaging Error] ${err.message}`);
    throw err;
  }
}

if (targetMode === 'all') {
  buildMode('admin');
  buildMode('security');
  buildMode('student');
  console.log('\n🎉 ALL THREE DESKTOP EXECUTABLES BUILT AND PACKAGED SUCCESSFULLY!');
} else {
  buildMode(targetMode);
}
