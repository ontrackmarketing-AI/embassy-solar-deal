/**
 * PDF generator using Puppeteer.
 * Renders EJS templates to professional PDF proposals.
 */
const path = require('path');
const fs = require('fs');
const ejs = require('ejs');
const { assembleTemplateData } = require('./templateData');

let puppeteer;
try {
  puppeteer = require('puppeteer');
} catch (e) {
  console.warn('Puppeteer not installed - PDF generation disabled. Run: npm install puppeteer');
}

/**
 * Captures 3D visualization renders from the 3D viewer page.
 * Launches a headless browser with WebGL support, navigates to the viewer,
 * and takes screenshots at three camera presets (isometric, aerial, streetEast).
 * Returns an array of base64-encoded PNG strings.
 * Gracefully returns [] on any error.
 */
async function capture3DRenders() {
  if (!puppeteer) return [];

  let browser;
  try {
    browser = await puppeteer.launch({
      headless: 'new',
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--use-gl=angle',
        '--enable-webgl'
      ]
    });

    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 720 });

    await page.goto('http://localhost:3001/3d-viewer.html', {
      waitUntil: 'networkidle0',
      timeout: 15000
    });

    // Wait for loading overlay to disappear, or timeout after 5 seconds
    try {
      await page.waitForFunction(
        () => {
          const overlay = document.getElementById('loading-overlay');
          return !overlay || overlay.style.display === 'none' || overlay.classList.contains('hidden');
        },
        { timeout: 5000 }
      );
    } catch (_) {
      // Continue even if loading overlay doesn't disappear
    }

    // Additional wait for Three.js scene to stabilize
    await new Promise(resolve => setTimeout(resolve, 1000));

    const presets = ['isometric', 'aerial', 'streetEast'];
    const renders = [];

    for (const preset of presets) {
      try {
        // Call the camera preset function exposed by the viewer
        await page.evaluate((p) => {
          if (window.setCameraPreset) {
            window.setCameraPreset(p);
          } else if (window.sceneManager && window.sceneManager.setCameraPreset) {
            window.sceneManager.setCameraPreset(p);
          }
        }, preset);

        // Wait for the scene to re-render after camera change
        await new Promise(resolve => setTimeout(resolve, 500));

        const screenshot = await page.screenshot({
          encoding: 'base64',
          type: 'png',
          clip: { x: 0, y: 0, width: 1280, height: 720 }
        });

        renders.push(screenshot);
      } catch (_) {
        // Skip this preset on error
      }
    }

    return renders;
  } catch (err) {
    console.warn('capture3DRenders: Could not capture 3D renders:', err.message);
    return [];
  } finally {
    if (browser) {
      await browser.close();
    }
  }
}

async function generateProposalPdf(proposal) {
  const data = assembleTemplateData(proposal);

  // Capture 3D visualization renders
  const renders = await capture3DRenders();
  if (renders.length > 0) {
    data.visualization = { images: renders };
  }

  // Render EJS template to HTML
  const templatePath = path.join(__dirname, '..', '..', 'templates', 'proposal', 'proposal.ejs');
  const html = await ejs.renderFile(templatePath, { data }, { async: true });

  // Output directory
  const outputDir = path.join(__dirname, '..', '..', 'output');
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const fileName = `Solar_Proposal_${data.clientName.replace(/[^a-zA-Z0-9]/g, '_')}_${Date.now()}.pdf`;
  const outputPath = path.join(outputDir, fileName);

  if (!puppeteer) {
    // Fallback: save HTML file instead
    const htmlPath = outputPath.replace('.pdf', '.html');
    fs.writeFileSync(htmlPath, html);
    return {
      success: true,
      path: htmlPath,
      fileName: fileName.replace('.pdf', '.html'),
      format: 'html',
      message: 'PDF generation requires Puppeteer. HTML version saved instead.'
    };
  }

  // Launch Puppeteer and generate PDF
  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'networkidle0', timeout: 30000 });

    await page.pdf({
      path: outputPath,
      format: 'Letter',
      printBackground: true,
      margin: {
        top: '0.5in',
        bottom: '0.5in',
        left: '0.5in',
        right: '0.5in'
      },
      displayHeaderFooter: true,
      headerTemplate: '<div></div>',
      footerTemplate: `
        <div style="width: 100%; font-size: 8px; color: #999; text-align: center; padding: 0 0.5in;">
          <span>Solar Proposal - ${data.clientName}</span>
          <span style="float: right;">Page <span class="pageNumber"></span> of <span class="totalPages"></span></span>
        </div>
      `
    });

    return {
      success: true,
      path: outputPath,
      fileName,
      format: 'pdf'
    };
  } finally {
    await browser.close();
  }
}

module.exports = { generateProposalPdf };
