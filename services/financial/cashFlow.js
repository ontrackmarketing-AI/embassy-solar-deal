/**
 * 25-year cash flow projection for commercial solar installation.
 */
const { calculateIncentives } = require('./incentives');
const { calculateAnnualSavings } = require('./savingsCalc');

function generateCashFlow(params) {
  const {
    systemCapacityKw,
    annualProductionKwh,
    utilityRate,
    financialDefaults
  } = params;

  const {
    costPerWatt = 2.70,
    electricityEscalation = 0.03,
    omCostPerKw = 15,
    omEscalation = 0.02,
    inverterReplacementYear = 12,
    inverterReplacementCost = 0.10,
    analysisYears = 25,
    discountRate = 0.06,
    srecPrice = 400,
    srecYears = 15,
    insuranceCostPerKw = 5
  } = financialDefaults;

  // System cost
  const systemCost = systemCapacityKw * 1000 * costPerWatt;
  const costBreakdown = {
    equipment: Math.round(systemCost * 0.55),    // 55% equipment
    labor: Math.round(systemCost * 0.25),         // 25% labor
    permits: Math.round(systemCost * 0.05),       // 5% permits & interconnection
    softCosts: Math.round(systemCost * 0.10),     // 10% design, overhead, margin
    contingency: Math.round(systemCost * 0.05),   // 5% contingency
    total: Math.round(systemCost)
  };

  // Incentives
  const incentives = calculateIncentives(systemCost, financialDefaults);

  // Annual savings
  const savings = calculateAnnualSavings({
    annualProductionKwh,
    utilityRate,
    electricityEscalation,
    degradation: { firstYear: 0.02, annual: 0.005 },
    srecPrice,
    srecYears,
    analysisYears
  });

  // Build cash flow table
  const cashFlows = [];
  let cumulativeCashFlow = -systemCost + incentives.itc.amount; // Year 0 investment offset by ITC

  for (let year = 1; year <= analysisYears; year++) {
    const yearSavings = savings.yearlyData[year - 1];

    // O&M costs (escalate annually)
    const omCost = systemCapacityKw * omCostPerKw * Math.pow(1 + omEscalation, year - 1);

    // Insurance
    const insurance = systemCapacityKw * insuranceCostPerKw * Math.pow(1 + omEscalation, year - 1);

    // Inverter replacement
    const inverterReplacement = year === inverterReplacementYear ?
      systemCost * inverterReplacementCost : 0;

    // MACRS depreciation tax benefit
    const macrsYear = incentives.macrs.schedule.find(s => s.year === year);
    const depreciationBenefit = macrsYear ? macrsYear.taxSavings : 0;

    // Net cash flow for the year
    const totalExpenses = omCost + insurance + inverterReplacement;
    const totalIncome = yearSavings.electricitySavings + yearSavings.srecRevenue + depreciationBenefit;
    const netCashFlow = totalIncome - totalExpenses;

    cumulativeCashFlow += netCashFlow;

    cashFlows.push({
      year,
      productionKwh: yearSavings.productionKwh,
      electricitySavings: Math.round(yearSavings.electricitySavings),
      srecRevenue: Math.round(yearSavings.srecRevenue),
      depreciationBenefit: Math.round(depreciationBenefit),
      omCost: Math.round(omCost),
      insurance: Math.round(insurance),
      inverterReplacement: Math.round(inverterReplacement),
      totalExpenses: Math.round(totalExpenses),
      totalIncome: Math.round(totalIncome),
      netCashFlow: Math.round(netCashFlow),
      cumulativeCashFlow: Math.round(cumulativeCashFlow)
    });
  }

  // IRR cash flows (include year 0 investment)
  const irrCashFlows = [-(systemCost - incentives.itc.amount)];
  cashFlows.forEach(cf => irrCashFlows.push(cf.netCashFlow));

  return {
    systemCost: costBreakdown,
    incentives,
    savings: {
      year1: savings.year1Savings,
      lifetime: savings.totalLifetimeSavings,
      year1Production: savings.year1Production,
      lifetimeProduction: savings.totalLifetimeProduction
    },
    cashFlows,
    irrCashFlows,
    utilityRate,
    assumptions: {
      costPerWatt,
      electricityEscalation,
      omCostPerKw,
      omEscalation,
      inverterReplacementYear,
      inverterReplacementCost,
      discountRate,
      analysisYears,
      srecPrice,
      srecYears
    }
  };
}

module.exports = { generateCashFlow };
