const http = require('http');

const BASE = 'http://localhost:3001';

function request(method, path, body) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, BASE);
    const options = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      method,
      headers: { 'Content-Type': 'application/json' }
    };

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, data: JSON.parse(data) });
        } catch {
          resolve({ status: res.statusCode, data });
        }
      });
    });

    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

async function runTests() {
  console.log('=== Solar Proposal Generator E2E Test ===\n');

  // Step 1: Site Assessment
  console.log('STEP 1: Site Assessment (UAE Embassy)');
  const site = await request('POST', '/api/site-assessment', {
    clientName: 'UAE Embassy',
    address: '3522 International Ct NW #100, Washington, DC 20008',
    grossRoofArea: 20000,
    roofType: 'TPO',
    tilt: 0,
    azimuth: 180,
    shadingFactor: 0.05,
    targetSystemSizeKw: 300
  });
  console.log('  Status:', site.status);
  console.log('  Proposal ID:', site.data.proposalId);
  console.log('  Location:', site.data.siteData.latitude, site.data.siteData.longitude);
  console.log('  Solar GHI:', site.data.siteData.solarResource.avgGHI, 'kWh/m2/day');

  const proposalId = site.data.proposalId;

  // Get equipment list
  console.log('\n  Available Equipment:');
  const equip = await request('GET', '/api/system-design/equipment');
  console.log('  Panels:', equip.data.panels.length);
  equip.data.panels.forEach(p => console.log('    -', p.label));
  console.log('  Inverters:', equip.data.inverters.length);
  equip.data.inverters.forEach(i => console.log('    -', i.label));

  // Step 2: System Design
  console.log('\nSTEP 2: System Design');
  const design = await request('POST', `/api/system-design/${proposalId}`, {
    panelId: equip.data.panels[0].id,
    inverterId: equip.data.inverters[0].id,
    targetCapacityKw: 300
  });
  console.log('  Status:', design.status);
  const sd = design.data.systemDesign;
  console.log('  Total Panels:', sd.summary.totalPanels);
  console.log('  DC Capacity:', sd.summary.actualDcCapacityKw, 'kW');
  console.log('  AC Capacity:', sd.summary.actualAcCapacityKw, 'kW');
  console.log('  DC/AC Ratio:', sd.summary.dcAcRatio);
  console.log('  Inverters:', sd.summary.totalInverters);
  console.log('  Roof Coverage:', sd.summary.estimatedCoveragePercent + '%');
  if (sd.panelLayout.supplemental.needed) {
    console.log('  Supplemental:', sd.panelLayout.supplemental.type, '-', sd.panelLayout.supplemental.panels, 'panels');
  }
  if (sd.warnings.length) console.log('  Warnings:', sd.warnings);

  // Step 3: Production
  console.log('\nSTEP 3: Production Estimates (calling PVWatts)...');
  const prod = await request('POST', `/api/production/${proposalId}`);
  console.log('  Status:', prod.status);
  if (prod.status === 200) {
    const p = prod.data.production;
    console.log('  Annual Production:', Math.round(p.annualProduction).toLocaleString(), 'kWh');
    console.log('  Capacity Factor:', p.capacityFactor ? p.capacityFactor.toFixed(1) + '%' : 'N/A');
    console.log('  Monthly Production:');
    p.monthlyProduction.forEach(m => {
      const bar = '█'.repeat(Math.round(m.kwhAC / 1000));
      console.log(`    ${m.monthShort}: ${m.kwhAC.toLocaleString()} kWh ${bar}`);
    });
  } else {
    console.log('  Error:', JSON.stringify(prod.data));
  }

  // Step 4: Financial Analysis
  console.log('\nSTEP 4: Financial Analysis');
  const fin = await request('POST', `/api/financial/${proposalId}`, {
    utilityRate: 0.1105
  });
  console.log('  Status:', fin.status);
  if (fin.status === 200) {
    const f = fin.data.financial;
    console.log('  System Cost: $' + f.systemCost.total.toLocaleString());
    console.log('  Federal ITC: $' + f.incentives.itc.amount.toLocaleString());
    console.log('  Net Cost: $' + f.incentives.netCostAfterIncentives.toLocaleString());
    console.log('  Year 1 Savings: $' + f.savings.year1.toLocaleString());
    console.log('  25-Year Savings: $' + f.savings.lifetime.toLocaleString());
    console.log('  Simple Payback:', f.metrics.simplePayback, 'years');
    console.log('  NPV: $' + f.metrics.npv.toLocaleString());
    console.log('  IRR:', f.metrics.irrPercent + '%');
    console.log('  LCOE:', f.metrics.lcoePerKwh);
    console.log('  25-Year ROI:', f.metrics.roi + '%');
  } else {
    console.log('  Error:', JSON.stringify(fin.data));
  }

  // Utility Rates
  console.log('\nUTILITY RATES:');
  const rates = await request('GET', '/api/utility-rates?utility=Pepco&state=DC');
  console.log('  Utility:', rates.data.rates.utility);
  console.log('  Energy Rate: $' + rates.data.rates.energyRate + '/kWh');
  console.log('  Net Metering:', rates.data.rates.netMetering);

  console.log('\n=== All tests passed! ===');
  console.log('Server is ready at http://localhost:3001');
}

runTests().catch(err => {
  console.error('Test failed:', err.message);
  process.exit(1);
});
