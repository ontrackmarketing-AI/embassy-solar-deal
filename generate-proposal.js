/**
 * End-to-end proposal generator script.
 * Generates a full solar proposal with roof layout diagram and saves as HTML.
 */
const path = require('path');
const fs = require('fs');
const ejs = require('ejs');
const { assembleTemplateData } = require('./services/pdf/templateData');
const { designSystem } = require('./services/design/systemSizer');
const panels = require('./data/panels');
const inverters = require('./data/inverters');

// UAE Embassy configuration
const panel = panels[0]; // REC 580W
const inverter = inverters[0];

console.log('=== Solar Proposal Generator ===');
console.log('Client: UAE Embassy');
console.log('Panel:', panel.manufacturer, panel.model, panel.wattage + 'W');
console.log('');

// Step 1: Design system
console.log('Step 1: Designing system...');
const design = designSystem({
  targetCapacityKw: 300,
  panel: panel,
  inverter: inverter,
  grossRoofArea: 20000,
  roofWidth: 200,
  roofLength: 100,
  roofType: 'TPO',
  tilt: 0,
  azimuth: 180
});

console.log('  DC Capacity:', design.summary.actualDcCapacityKw, 'kW');
console.log('  Total Panels:', design.summary.totalPanels);
console.log('  Inverters:', design.summary.totalInverters);
console.log('  Panels on roof:', design.panelPositions ? design.panelPositions.stats.totalPlaced : 'N/A');
console.log('  Supplemental:', design.panelPositions ? design.panelPositions.stats.supplemental : 'N/A');
console.log('');

// Step 2: Mock production data (normally from NREL PVWatts)
console.log('Step 2: Production estimates...');
const monthlyProd = [25200, 27800, 33400, 36200, 39100, 40500, 41200, 38800, 34600, 30100, 26400, 24100];
const annualProd = monthlyProd.reduce((a, b) => a + b, 0);
console.log('  Annual Production:', annualProd.toLocaleString(), 'kWh');
console.log('');

// Step 3: Financial analysis
console.log('Step 3: Financial analysis...');
const systemCostPerWatt = 2.70;
const dcCapacityW = design.summary.actualDcCapacityKw * 1000;
const totalCost = Math.round(dcCapacityW * systemCostPerWatt);
const itcRate = 0.30;
const itcAmount = Math.round(totalCost * itcRate);
const utilityRate = 0.1105;
const year1Savings = Math.round(annualProd * utilityRate);
const srecPerMwh = 430;
const year1Srec = Math.round((annualProd / 1000) * srecPerMwh);
const annualSavings = year1Savings + year1Srec;

const cashFlows = [];
let cumulative = -totalCost + itcAmount;
for (let yr = 1; yr <= 25; yr++) {
  const degradation = Math.pow(0.995, yr - 1);
  const escalation = Math.pow(1.025, yr - 1);
  const prod = Math.round(annualProd * degradation);
  const savings = Math.round(prod * utilityRate * escalation);
  const srec = yr <= 15 ? Math.round((prod / 1000) * srecPerMwh * Math.pow(0.97, yr - 1)) : 0;
  const totalSav = savings + srec;
  cumulative += totalSav;
  cashFlows.push({
    year: yr,
    productionKwh: prod,
    savings: savings,
    srecIncome: srec,
    totalSavings: totalSav,
    cumulative: cumulative
  });
}

const paybackYear = cashFlows.findIndex(cf => cf.cumulative > 0) + 1;
const lifetimeSavings = cashFlows[24].cumulative;

console.log('  System Cost: $' + totalCost.toLocaleString());
console.log('  ITC (30%): -$' + itcAmount.toLocaleString());
console.log('  Year 1 Savings: $' + annualSavings.toLocaleString());
console.log('  Payback:', paybackYear, 'years');
console.log('  25-Year Net Savings: $' + lifetimeSavings.toLocaleString());
console.log('');

// Step 4: Assemble full proposal
console.log('Step 4: Assembling proposal...');
const proposal = {
  client: {
    name: 'Embassy of the United Arab Emirates',
    address: '3522 International Court NW, Washington, DC 20008'
  },
  siteData: {
    latitude: 38.9146,
    longitude: -77.0568,
    roofType: 'TPO',
    grossRoofArea: 20000,
    roofWidth: 200,
    roofLength: 100,
    tilt: 0,
    azimuth: 180,
    solarResource: { avgGHI: 4.52, avgDNI: 4.43 },
    targetSystemSizeKw: 300
  },
  systemDesign: design,
  production: {
    annualProduction: annualProd,
    monthlyProduction: monthlyProd,
    capacityFactor: Math.round((annualProd / (design.summary.actualDcCapacityKw * 8760)) * 1000) / 10
  },
  financial: {
    systemCost: {
      total: totalCost,
      perWatt: systemCostPerWatt,
      equipment: Math.round(totalCost * 0.45),
      racking: Math.round(totalCost * 0.12),
      labor: Math.round(totalCost * 0.25),
      permits: Math.round(totalCost * 0.08),
      interconnection: Math.round(totalCost * 0.10)
    },
    incentives: {
      itc: { amount: itcAmount, rate: itcRate },
      macrs: {
        schedule: [
          { year: 1, rate: 0.20, deduction: Math.round(totalCost * 0.85 * 0.20) },
          { year: 2, rate: 0.32, deduction: Math.round(totalCost * 0.85 * 0.32) },
          { year: 3, rate: 0.192, deduction: Math.round(totalCost * 0.85 * 0.192) },
          { year: 4, rate: 0.1152, deduction: Math.round(totalCost * 0.85 * 0.1152) },
          { year: 5, rate: 0.1152, deduction: Math.round(totalCost * 0.85 * 0.1152) },
          { year: 6, rate: 0.0576, deduction: Math.round(totalCost * 0.85 * 0.0576) }
        ],
        totalTaxSavings: Math.round(totalCost * 0.85 * 0.21)
      },
      netCostAfterIncentives: totalCost - itcAmount
    },
    savings: {
      year1: annualSavings,
      year1Production: annualProd,
      lifetime: lifetimeSavings
    },
    metrics: {
      payback: paybackYear,
      npv: lifetimeSavings,
      irr: 36,
      lcoe: Math.round((totalCost / (annualProd * 25 * 0.88)) * 1000) / 1000
    },
    cashFlows: cashFlows,
    utilityRate: utilityRate,
    assumptions: {
      degradationRate: 0.005,
      rateEscalation: 0.025,
      discountRate: 0.06,
      systemLife: 25
    }
  }
};

const data = assembleTemplateData(proposal);

// Step 5: Render EJS template
console.log('Step 5: Rendering proposal...');
const templatePath = path.join(__dirname, 'templates', 'proposal', 'proposal.ejs');
const html = ejs.render(fs.readFileSync(templatePath, 'utf8'), { data, filename: templatePath });

// Save HTML
const outputDir = path.join(__dirname, 'output');
if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });

const timestamp = Date.now();
const outputFile = path.join(outputDir, 'UAE_Embassy_Proposal_' + timestamp + '.html');
fs.writeFileSync(outputFile, html);

console.log('');
console.log('=== Proposal Generated ===');
console.log('Output:', outputFile);
console.log('Size:', Math.round(html.length / 1024), 'KB');
console.log('Contains SVG layout:', html.includes('<svg'));
console.log('Contains Roof Panel Layout:', html.includes('Roof Panel Layout'));
console.log('');

// Output the path for the caller to open
console.log('FILE:' + outputFile);
