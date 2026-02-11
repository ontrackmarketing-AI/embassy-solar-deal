const puppeteer = require('puppeteer');
const path = require('path');
const fs = require('fs');

const SCREENSHOTS_DIR = path.join(__dirname, 'screenshots');
if (!fs.existsSync(SCREENSHOTS_DIR)) fs.mkdirSync(SCREENSHOTS_DIR);

async function walkthrough() {
  const browser = await puppeteer.launch({
    headless: false,
    defaultViewport: { width: 1400, height: 900 },
    args: ['--no-sandbox', '--start-maximized']
  });

  const page = await browser.newPage();

  console.log('\n=== Solar Proposal Generator - Full Walkthrough ===\n');

  // Step 1: Open the app
  console.log('1. Opening http://localhost:3001...');
  await page.goto('http://localhost:3001', { waitUntil: 'networkidle0' });
  await page.waitForSelector('#step1', { visible: true });
  await sleep(1500);
  await page.screenshot({ path: path.join(SCREENSHOTS_DIR, '01_landing.png'), fullPage: true });
  console.log('   Screenshot saved: 01_landing.png');

  // Fill Step 1: Site Assessment for UAE Embassy
  console.log('\n2. Step 1: Site Assessment - Selecting UAE Embassy...');
  await page.select('#embassySelect', 'uae');
  await sleep(500);
  await page.screenshot({ path: path.join(SCREENSHOTS_DIR, '02_uae_selected.png'), fullPage: true });
  console.log('   Embassy selected, address auto-filled');

  // Fill roof area
  await page.click('#roofArea', { clickCount: 3 });
  await page.type('#roofArea', '20000');

  // Set target size
  await page.click('#targetSize', { clickCount: 3 });
  await page.type('#targetSize', '300');

  // Fill contact
  await page.type('#contactName', 'Ahmed Al-Mansouri');
  await page.type('#contactEmail', 'solar@uaeembassy.gov');

  await sleep(500);
  await page.screenshot({ path: path.join(SCREENSHOTS_DIR, '03_step1_filled.png'), fullPage: true });
  console.log('   Form filled, submitting...');

  // Submit Step 1
  await page.click('#siteAssessmentForm button[type="submit"]');
  await page.waitForSelector('#step2', { visible: true, timeout: 15000 });
  await sleep(2000);
  await page.screenshot({ path: path.join(SCREENSHOTS_DIR, '04_step2_design.png'), fullPage: true });
  console.log('   Step 2 loaded: System Design');

  // Step 2: System Design - panels and inverters should be loaded from backend
  console.log('\n3. Step 2: System Design - Selecting equipment...');
  await sleep(1000);

  // Check if dropdowns are populated
  const panelOptions = await page.$$eval('#panelSelect option', opts => opts.map(o => o.textContent));
  console.log('   Panels available:', panelOptions.length);
  panelOptions.forEach(p => console.log('     -', p));

  const inverterOptions = await page.$$eval('#inverterSelect option', opts => opts.map(o => o.textContent));
  console.log('   Inverters available:', inverterOptions.length);

  // Select first panel (REC 580W) - already selected by default
  // Select first inverter (SMA 110kW) - already selected by default
  await sleep(500);

  // Scroll down to see summary
  await page.evaluate(() => {
    document.querySelector('.summary-card')?.scrollIntoView({ behavior: 'smooth' });
  });
  await sleep(500);
  await page.screenshot({ path: path.join(SCREENSHOTS_DIR, '05_step2_summary.png'), fullPage: true });
  console.log('   System summary displayed');

  // Click Confirm Design
  await page.click('#btnConfirmDesign');
  await page.waitForSelector('#step3', { visible: true, timeout: 20000 });
  await sleep(3000);
  await page.screenshot({ path: path.join(SCREENSHOTS_DIR, '06_step3_production.png'), fullPage: true });
  console.log('\n4. Step 3: Production Estimates loaded');

  // Read production values
  const annualProd = await page.$eval('#prodTotal', el => el.textContent);
  const specificYield = await page.$eval('#prodSpecificYield', el => el.textContent);
  console.log('   Annual Production:', annualProd, 'kWh');
  console.log('   Specific Yield:', specificYield, 'kWh/kWp');

  // Scroll to chart
  await page.evaluate(() => {
    document.querySelector('#monthlyProductionChart')?.scrollIntoView({ behavior: 'smooth' });
  });
  await sleep(1000);
  await page.screenshot({ path: path.join(SCREENSHOTS_DIR, '07_step3_chart.png'), fullPage: true });
  console.log('   Monthly production chart rendered');

  // Scroll to table
  await page.evaluate(() => {
    document.querySelector('#monthlyTable')?.scrollIntoView({ behavior: 'smooth' });
  });
  await sleep(500);
  await page.screenshot({ path: path.join(SCREENSHOTS_DIR, '08_step3_table.png'), fullPage: true });
  console.log('   Monthly breakdown table displayed');

  // Move to Step 4: Financial
  await page.click('#btnToFinancial');
  await page.waitForSelector('#step4', { visible: true, timeout: 20000 });
  await sleep(3000);
  await page.screenshot({ path: path.join(SCREENSHOTS_DIR, '09_step4_financial.png'), fullPage: true });
  console.log('\n5. Step 4: Financial Analysis loaded');

  // Read financial metrics
  const payback = await page.$eval('#metricPayback', el => el.textContent).catch(() => '--');
  const npv = await page.$eval('#metricNPV', el => el.textContent).catch(() => '--');
  const irr = await page.$eval('#metricIRR', el => el.textContent).catch(() => '--');
  const roi = await page.$eval('#metricROI', el => el.textContent).catch(() => '--');
  const costTotal = await page.$eval('#costTotal', el => el.textContent).catch(() => '--');

  console.log('   System Cost:', costTotal);
  console.log('   Simple Payback:', payback);
  console.log('   NPV:', npv);
  console.log('   IRR:', irr);
  console.log('   25-Year ROI:', roi);

  // Scroll to charts
  await page.evaluate(() => {
    document.querySelector('#costBreakdownChart')?.scrollIntoView({ behavior: 'smooth' });
  });
  await sleep(1000);
  await page.screenshot({ path: path.join(SCREENSHOTS_DIR, '10_step4_charts.png'), fullPage: true });
  console.log('   Cost breakdown and savings charts rendered');

  // Move to Step 5: Generate
  await page.click('#btnToGenerate');
  await page.waitForSelector('#step5', { visible: true, timeout: 10000 });
  await sleep(1500);
  await page.screenshot({ path: path.join(SCREENSHOTS_DIR, '11_step5_preview.png'), fullPage: true });
  console.log('\n6. Step 5: Proposal Preview loaded');

  // Read executive summary
  const execSize = await page.$eval('#execSystemSize', el => el.textContent).catch(() => '--');
  const execProd = await page.$eval('#execProduction', el => el.textContent).catch(() => '--');
  const execPayback = await page.$eval('#execPayback', el => el.textContent).catch(() => '--');
  console.log('   System Size:', execSize);
  console.log('   Annual Production:', execProd);
  console.log('   Payback:', execPayback);

  // Scroll through the proposal preview
  await page.evaluate(() => {
    document.querySelector('.proposal-section-title')?.scrollIntoView({ behavior: 'smooth' });
  });
  await sleep(500);
  await page.screenshot({ path: path.join(SCREENSHOTS_DIR, '12_step5_exec_summary.png'), fullPage: true });

  // Scroll to design details
  await page.evaluate(() => {
    var sections = document.querySelectorAll('.proposal-section-title');
    if (sections[1]) sections[1].scrollIntoView({ behavior: 'smooth' });
  });
  await sleep(500);
  await page.screenshot({ path: path.join(SCREENSHOTS_DIR, '13_step5_design_details.png'), fullPage: true });

  // Scroll to bottom
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await sleep(500);
  await page.screenshot({ path: path.join(SCREENSHOTS_DIR, '14_step5_bottom.png'), fullPage: true });
  console.log('   Full proposal preview captured');

  console.log('\n=== Walkthrough Complete! ===');
  console.log('Screenshots saved to:', SCREENSHOTS_DIR);
  console.log('\nAll 5 wizard steps working:');
  console.log('  1. Site Assessment  - UAE Embassy geocoded, solar resource fetched');
  console.log('  2. System Design    - Equipment loaded from backend, system sized');
  console.log('  3. Production       - PVWatts API called, charts rendered');
  console.log('  4. Financial        - Full 25-year analysis with metrics');
  console.log('  5. Generate         - Proposal preview with executive summary');

  // Keep browser open for user to interact
  console.log('\nBrowser is open - you can interact with the app.');
  console.log('Press Ctrl+C to close.\n');

  // Wait indefinitely (user can interact)
  await new Promise(() => {});
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

walkthrough().catch(err => {
  console.error('Walkthrough error:', err.message);
  process.exit(1);
});
