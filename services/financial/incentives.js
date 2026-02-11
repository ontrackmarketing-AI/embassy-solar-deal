/**
 * Federal and state incentive calculations for commercial solar.
 */

function calculateIncentives(systemCostTotal, financialDefaults) {
  const {
    federalITC = 0.30,
    macrsSchedule = [0.20, 0.32, 0.192, 0.1152, 0.1152, 0.0576],
    macrsBasis = 0.85,
    federalTaxRate = 0.21,
    stateTaxRate = 0.085
  } = financialDefaults;

  // Federal Investment Tax Credit
  const itcAmount = systemCostTotal * federalITC;

  // MACRS Depreciation
  // Depreciable basis = system cost - (50% of ITC)
  const depreciableBasis = systemCostTotal * macrsBasis;
  const combinedTaxRate = federalTaxRate + stateTaxRate * (1 - federalTaxRate);

  const macrsDepreciation = macrsSchedule.map((pct, year) => ({
    year: year + 1,
    depreciationPercent: pct,
    depreciationAmount: Math.round(depreciableBasis * pct),
    taxSavings: Math.round(depreciableBasis * pct * combinedTaxRate)
  }));

  const totalDepreciationSavings = macrsDepreciation.reduce((sum, yr) => sum + yr.taxSavings, 0);

  // Net cost after all incentives
  const netCost = systemCostTotal - itcAmount - totalDepreciationSavings;

  return {
    itc: {
      rate: federalITC,
      amount: Math.round(itcAmount),
      description: `${(federalITC * 100).toFixed(0)}% Federal Investment Tax Credit`
    },
    macrs: {
      depreciableBasis: Math.round(depreciableBasis),
      schedule: macrsDepreciation,
      totalTaxSavings: Math.round(totalDepreciationSavings),
      description: '5-Year Modified Accelerated Cost Recovery System'
    },
    totalIncentives: Math.round(itcAmount + totalDepreciationSavings),
    netCostAfterIncentives: Math.round(netCost),
    effectiveDiscount: Math.round((1 - netCost / systemCostTotal) * 1000) / 10
  };
}

module.exports = { calculateIncentives };
