/**
 * Annual savings calculator.
 * Calculates electricity bill savings from solar production.
 */

function calculateAnnualSavings(params) {
  const {
    annualProductionKwh,
    utilityRate,           // $/kWh
    electricityEscalation = 0.03,
    degradation = { firstYear: 0.02, annual: 0.005 },
    srecPrice = 400,       // $/MWh
    srecYears = 15,
    analysisYears = 25
  } = params;

  const yearlyData = [];
  let productionKwh = annualProductionKwh;

  for (let year = 1; year <= analysisYears; year++) {
    // Apply degradation
    if (year === 1) {
      productionKwh = annualProductionKwh * (1 - degradation.firstYear);
    } else {
      productionKwh = productionKwh * (1 - degradation.annual);
    }

    // Escalate utility rate
    const yearRate = utilityRate * Math.pow(1 + electricityEscalation, year - 1);

    // Electricity savings
    const electricitySavings = productionKwh * yearRate;

    // SREC revenue
    const srecRevenue = year <= srecYears ? (productionKwh / 1000) * srecPrice : 0;

    yearlyData.push({
      year,
      productionKwh: Math.round(productionKwh),
      utilityRate: Math.round(yearRate * 10000) / 10000,
      electricitySavings: Math.round(electricitySavings),
      srecRevenue: Math.round(srecRevenue),
      totalSavings: Math.round(electricitySavings + srecRevenue)
    });
  }

  return {
    year1Savings: yearlyData[0].totalSavings,
    year1Production: yearlyData[0].productionKwh,
    totalLifetimeSavings: yearlyData.reduce((sum, y) => sum + y.totalSavings, 0),
    totalLifetimeProduction: yearlyData.reduce((sum, y) => sum + y.productionKwh, 0),
    yearlyData
  };
}

module.exports = { calculateAnnualSavings };
