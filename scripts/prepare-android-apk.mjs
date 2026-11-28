import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const androidDir = path.join(rootDir, 'android');

if (!fs.existsSync(androidDir)) {
  console.error('android/ directory not found. Run "npx cap add android" first.');
  process.exit(1);
}

// 1. Configure AndroidManifest.xml (landscape game lock, hardware acceleration, largeHeap, vibrate, cutout)
const manifestPath = path.join(androidDir, 'app/src/main/AndroidManifest.xml');
if (fs.existsSync(manifestPath)) {
  let manifest = fs.readFileSync(manifestPath, 'utf8');

  if (!manifest.includes('android.permission.VIBRATE')) {
    manifest = manifest.replace(
      '<uses-permission android:name="android.permission.INTERNET" />',
      '<uses-permission android:name="android.permission.INTERNET" />\n    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />\n    <uses-permission android:name="android.permission.VIBRATE" />',
    );
  }

  if (!manifest.includes('android:hardwareAccelerated="true"')) {
    manifest = manifest.replace(
      '<application',
      '<application\n        android:hardwareAccelerated="true"\n        android:largeHeap="true"\n        android:usesCleartextTraffic="true"',
    );
  }

  if (!manifest.includes('android:screenOrientation=')) {
    manifest = manifest.replace(
      '<activity',
      '<activity\n            android:screenOrientation="sensorLandscape"',
    );
  } else {
    manifest = manifest.replace(
      /android:screenOrientation="[^"]*"/,
      'android:screenOrientation="sensorLandscape"',
    );
  }

  fs.writeFileSync(manifestPath, manifest, 'utf8');
  console.log('Updated AndroidManifest.xml (sensorLandscape, hardwareAccelerated, largeHeap, VIBRATE).');
}

// 2. Configure styles.xml for dark background & display cutout shortEdges
const stylesPath = path.join(androidDir, 'app/src/main/res/values/styles.xml');
if (fs.existsSync(stylesPath)) {
  let styles = fs.readFileSync(stylesPath, 'utf8');
  if (!styles.includes('windowLayoutInDisplayCutoutMode')) {
    styles = styles.replace(
      '</style>',
      '    <item name="android:windowFullscreen">true</item>\n        <item name="android:windowLayoutInDisplayCutoutMode">shortEdges</item>\n        <item name="android:windowBackground">@color/solarisBg</item>\n    </style>',
    );
  }
  fs.writeFileSync(stylesPath, styles, 'utf8');
}

const colorsPath = path.join(androidDir, 'app/src/main/res/values/colors.xml');
if (fs.existsSync(colorsPath)) {
  let colors = fs.readFileSync(colorsPath, 'utf8');
  if (!colors.includes('solarisBg')) {
    colors = colors.replace(
      '</resources>',
      '    <color name="solarisBg">#120d1d</color>\n    <color name="ic_launcher_background">#120d1d</color>\n</resources>',
    );
    fs.writeFileSync(colorsPath, colors, 'utf8');
  }
} else {
  fs.writeFileSync(
    colorsPath,
    `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="solarisBg">#120d1d</color>\n    <color name="ic_launcher_background">#120d1d</color>\n</resources>\n`,
    'utf8',
  );
}

// 3. Configure MainActivity.java for sticky immersive fullscreen & dark WebView backdrop
const mainActivityPath = path.join(
  androidDir,
  'app/src/main/java/com/theftatsolaris/game3d/MainActivity.java',
);
if (fs.existsSync(mainActivityPath)) {
  const mainActivityCode = `package com.theftatsolaris.game3d;

import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        getWindow().getDecorView().setBackgroundColor(Color.parseColor("#120d1d"));
        applyImmersiveFullscreen();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            applyImmersiveFullscreen();
        }
    }

    private void applyImmersiveFullscreen() {
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        View decorView = getWindow().getDecorView();
        WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(getWindow(), decorView);
        if (controller != null) {
            controller.setSystemBarsBehavior(
                WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            );
            controller.hide(WindowInsetsCompat.Type.systemBars());
        }
    }
}
`;
  fs.writeFileSync(mainActivityPath, mainActivityCode, 'utf8');
  console.log('Updated MainActivity.java (immersive fullscreen + keep screen on).');
}

// 4. Copy PWA/Maskable launcher icons cleanly into Android mipmap densities
const resDir = path.join(androidDir, 'app/src/main/res');
const icon192 = path.join(rootDir, 'public/pwa-192x192.png');
const icon512 = path.join(rootDir, 'public/pwa-512x512.png');
const iconMaskable = path.join(rootDir, 'public/pwa-maskable-512x512.png');

if (fs.existsSync(icon192) && fs.existsSync(icon512)) {
  for (const dir of ['mdpi', 'hdpi', 'xhdpi']) {
    const target = path.join(resDir, `mipmap-${dir}`);
    fs.mkdirSync(target, { recursive: true });
    fs.copyFileSync(icon192, path.join(target, 'ic_launcher.png'));
    fs.copyFileSync(icon192, path.join(target, 'ic_launcher_round.png'));
    if (fs.existsSync(iconMaskable)) {
      fs.copyFileSync(iconMaskable, path.join(target, 'ic_launcher_foreground.png'));
    }
  }
  for (const dir of ['xxhdpi', 'xxxhdpi']) {
    const target = path.join(resDir, `mipmap-${dir}`);
    fs.mkdirSync(target, { recursive: true });
    fs.copyFileSync(icon512, path.join(target, 'ic_launcher.png'));
    fs.copyFileSync(icon512, path.join(target, 'ic_launcher_round.png'));
    if (fs.existsSync(iconMaskable)) {
      fs.copyFileSync(iconMaskable, path.join(target, 'ic_launcher_foreground.png'));
    }
  }
  console.log('Copied Android launcher icons from public/.');
}
