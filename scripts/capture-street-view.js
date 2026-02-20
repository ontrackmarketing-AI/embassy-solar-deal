// scripts/capture-street-view.js
// Captures Google Street View screenshots around the UAE Embassy
// Usage: node scripts/capture-street-view.js [--output-dir path] [--delay ms]

const puppeteer = require('puppeteer');
const path = require('path');
const fs = require('fs');

// UAE Embassy: 3522 International Court NW, Washington, DC
const UAE_EMBASSY = { lat: 38.9146, lng: -77.0568 };

// Each viewpoint defines a camera position, look direction, and capture settings
const VIEWPOINTS = [
  {
    name: 'South facade',
    lat: 38.9140,
    lng: -77.0568,
    heading: 0,
    pitch: 85,
    zoom: 60,
    filename: 'south-front.png'
  },
  {
    name: 'East facade',
    lat: 38.9146,
    lng: -77.0560,
    heading: 270,
    pitch: 85,
    zoom: 60,
    filename: 'east-side.png'
  },
  {
    name: 'West facade',
    lat: 38.9146,
    lng: -77.0576,
    heading: 90,
    pitch: 85,
    zoom: 60,
    filename: 'west-side.png'
  },
  {
    name: 'North (rear)',
    lat: 38.9152,
    lng: -77.0568,
    heading: 180,
    pitch: 85,
    zoom: 60,
    filename: 'north-rear.png'
  },
  {
    name: 'SE corner',
    lat: 38.9140,
    lng: -77.0560,
    heading: 315,
    pitch: 85,
    zoom: 60,
    filename: 'se-corner.png'
  },
  {
    name: 'SW corner',
    lat: 38.9140,
    lng: -77.0576,
    heading: 45,
    pitch: 85,
    zoom: 60,
    filename: 'sw-corner.png'
  },
  {
    name: 'Entrance zoom',
    lat: 38.9142,
    lng: -77.0568,
    heading: 0,
    pitch: 80,
    zoom: 40,
    filename: 'entrance-detail.png'
  },
  {
    name: 'Dome from street',
    lat: 38.9142,
    lng: -77.0568,
    heading: 0,
    pitch: 70,
    zoom: 50,
    filename: 'dome-from-street.png'
  },
  {
    name: 'Fence/gate',
    lat: 38.9142,
    lng: -77.0565,
    heading: 350,
    pitch: 85,
    zoom: 45,
    filename: 'fence-gate.png'
  }
];

/**
 * Build a Google Street View URL from viewpoint parameters.
 * Format: https://www.google.com/maps/@{lat},{lng},3a,{zoom}y,{heading}h,{pitch}t
 */
function buildStreetViewUrl(vp) {
  return `https://www.google.com/maps/@${vp.lat},${vp.lng},3a,${vp.zoom}y,${vp.heading}h,${vp.pitch}t`;
}

/**
 * Parse command-line arguments.
 * Supports --output-dir <path> and --delay <ms>
 */
function parseArgs() {
  const args = process.argv.slice(2);
  const config = {
    outputDir: path.resolve(
      __dirname,
      '..',
      'public',
      'textures',
      'reference',
      'uae-embassy',
      'street-view'
    ),
    delay: 5000
  };

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--output-dir' && args[i + 1]) {
      config.outputDir = path.resolve(args[i + 1]);
      i++;
    } else if (args[i] === '--delay' && args[i + 1]) {
      config.delay = parseInt(args[i + 1], 10);
      if (isNaN(config.delay) || config.delay < 0) {
        console.warn('Invalid delay value, using default 5000ms');
        config.delay = 5000;
      }
      i++;
    }
  }

  return config;
}

/**
 * CSS to inject into the page to hide Google Maps UI chrome.
 * This makes the screenshot cleaner by removing overlays.
 */
const HIDE_CHROME_CSS = `
  .app-viewcard-strip,
  .scene-footer,
  .widget-minimap,
  .noprint,
  #titlecard,
  #image-header,
  .app-horizontal-widget-holder,
  .scene-footer-container,
  .watermark,
  #watermark,
  .scene-description,
  #scene-footer-container,
  .widget-scene-canvas-label,
  button[jsaction],
  .widget-zoom,
  .widget-compass,
  .app-viewcard-strip-container,
  #minimap,
  .scene-action-bar-overlay,
  div[class*="searchbox"],
  header {
    display: none !important;
    visibility: hidden !important;
    opacity: 0 !important;
  }
`;

/**
 * Try to dismiss cookie/consent banners that Google may show.
 */
async function dismissConsentBanners(page) {
  const consentSelectors = [
    // Google consent dialog buttons
    'button[aria-label="Accept all"]',
    'button[aria-label="Reject all"]',
    'button[aria-label="Accept"]',
    'form[action*="consent"] button',
    '[data-ved] button',
    // Generic accept/reject buttons in consent frames
    '#L2AGLb',        // "I agree" button
    '#W0wltc',        // "Reject all" button
    '.VfPpkd-LgbsSe' // Material Design button
  ];

  for (const selector of consentSelectors) {
    try {
      const btn = await page.$(selector);
      if (btn) {
        await btn.click();
        console.log('  Dismissed consent banner via:', selector);
        // Wait a moment for the banner to close
        await new Promise(r => setTimeout(r, 1000));
        break;
      }
    } catch (_) {
      // Selector not found or click failed, try next
    }
  }

  // Also try to handle consent in iframes
  try {
    const frames = page.frames();
    for (const frame of frames) {
      try {
        const frameBtn = await frame.$('button[aria-label="Accept all"], #L2AGLb, #W0wltc');
        if (frameBtn) {
          await frameBtn.click();
          console.log('  Dismissed consent banner in iframe');
          await new Promise(r => setTimeout(r, 1000));
          break;
        }
      } catch (_) {
        // Frame may be cross-origin or unavailable
      }
    }
  } catch (_) {
    // Frames not accessible
  }
}

/**
 * Inject CSS to hide Google Maps UI overlays.
 */
async function hideUiChrome(page) {
  try {
    await page.addStyleTag({ content: HIDE_CHROME_CSS });
    console.log('  Injected CSS to hide UI chrome');
  } catch (err) {
    console.warn('  Warning: Could not inject CSS to hide chrome:', err.message);
  }
}

/**
 * Main capture function. Launches the browser, iterates through viewpoints,
 * and saves screenshots to the output directory.
 */
async function main() {
  const config = parseArgs();
  const { outputDir, delay } = config;

  console.log('=== UAE Embassy Street View Capture ===');
  console.log(`Output directory: ${outputDir}`);
  console.log(`Delay between captures: ${delay}ms`);
  console.log(`Viewpoints to capture: ${VIEWPOINTS.length}`);
  console.log('');

  // Ensure the output directory exists
  fs.mkdirSync(outputDir, { recursive: true });

  const results = { captured: [], failed: [] };

  let browser;
  try {
    browser = await puppeteer.launch({
      headless: false, // Non-headless for better Street View rendering
      args: [
        '--window-size=1920,1080',
        '--disable-web-security',
        '--disable-features=IsolateOrigins,site-per-process',
        '--no-sandbox'
      ],
      defaultViewport: {
        width: 1920,
        height: 1080
      }
    });

    const page = await browser.newPage();

    // Set a reasonable user agent to avoid being blocked
    await page.setUserAgent(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 ' +
      '(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    );

    for (let i = 0; i < VIEWPOINTS.length; i++) {
      const vp = VIEWPOINTS[i];
      const url = buildStreetViewUrl(vp);
      const outputPath = path.join(outputDir, vp.filename);

      console.log(`[${i + 1}/${VIEWPOINTS.length}] Capturing: ${vp.name}`);
      console.log(`  URL: ${url}`);

      try {
        // Navigate to the Street View URL
        await page.goto(url, {
          waitUntil: 'networkidle2',
          timeout: 30000
        });

        // Wait for the panorama to load
        console.log(`  Waiting ${delay}ms for panorama to load...`);
        await new Promise(r => setTimeout(r, delay));

        // Try to dismiss consent/cookie banners
        await dismissConsentBanners(page);

        // Inject CSS to hide UI chrome overlays
        await hideUiChrome(page);

        // Small additional wait for CSS injection to take effect
        await new Promise(r => setTimeout(r, 500));

        // Take the screenshot
        await page.screenshot({
          path: outputPath,
          type: 'png',
          fullPage: false // viewport only
        });

        const stats = fs.statSync(outputPath);
        const sizeMB = (stats.size / (1024 * 1024)).toFixed(2);
        console.log(`  Saved: ${outputPath} (${sizeMB} MB)`);
        results.captured.push(vp.name);

      } catch (err) {
        console.error(`  FAILED: ${err.message}`);
        results.failed.push({ name: vp.name, error: err.message });
      }
    }

  } catch (err) {
    console.error('Fatal error launching browser:', err.message);
    process.exit(1);
  } finally {
    if (browser) {
      await browser.close();
    }
  }

  // Print summary
  console.log('');
  console.log('=== Capture Summary ===');
  console.log(`Captured: ${results.captured.length}/${VIEWPOINTS.length}`);

  if (results.captured.length > 0) {
    console.log('  Successful:');
    results.captured.forEach(name => console.log(`    - ${name}`));
  }

  if (results.failed.length > 0) {
    console.log('  Failed:');
    results.failed.forEach(({ name, error }) => console.log(`    - ${name}: ${error}`));
  }

  console.log('');
  console.log(`Output directory: ${outputDir}`);
}

main().catch(err => {
  console.error('Unhandled error:', err);
  process.exit(1);
});
