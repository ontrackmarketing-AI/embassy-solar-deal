// Test server-side panel layout (current EQUIPMENT_BUFFER = 3)
const { calculateSaudiPanelLayout } = require('./services/design/panelLayout3D');
const result = calculateSaudiPanelLayout();
console.log('=== Server Panel Layout (EQUIPMENT_BUFFER=3) ===');
console.log('Panel count:', result.stats.panelCount);
console.log('Capacity kW:', result.stats.capacityKw);
console.log('Annual kWh:', result.stats.annualProductionKwh);
console.log('Coverage %:', result.stats.coveragePercent);

// Per-section breakdown
const sectionCounts = {};
result.positions.forEach(p => {
  sectionCounts[p.sectionId] = (sectionCounts[p.sectionId] || 0) + 1;
});
console.log('\nPer-section:');
Object.entries(sectionCounts).sort((a,b) => b[1] - a[1]).forEach(([id, count]) => {
  console.log('  ' + id + ': ' + count);
});
