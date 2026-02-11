/**
 * Commercial Solar Financial Assumptions
 * Default values for 300kW systems in Washington DC
 * Based on 2024-2026 market conditions
 */

const financialDefaults = {
  // Installation cost
  costPerWatt: 2.70,

  // Federal Investment Tax Credit (30% through 2026 under IRA)
  federalITC: 0.30,

  // 5-Year MACRS depreciation schedule (percentages per year)
  macrsSchedule: [0.20, 0.32, 0.192, 0.1152, 0.1152, 0.0576],

  // MACRS depreciable basis = cost minus 50% of ITC
  // 1 - (0.5 * 0.30) = 0.85
  macrsBasis: 0.85,

  // Discount rate for NPV calculations
  discountRate: 0.06,

  // Annual electricity price escalation rate
  electricityEscalation: 0.03,

  // Operations & maintenance cost per kW per year
  omCostPerKw: 15,

  // Annual O&M cost escalation
  omEscalation: 0.02,

  // Inverter replacement timing and cost
  inverterReplacementYear: 12,
  inverterReplacementCost: 0.10,

  // Financial analysis period
  analysisYears: 25,

  // Tax rates
  federalTaxRate: 0.21,
  stateTaxRate: 0.085,

  // Insurance cost per kW per year
  insuranceCostPerKw: 5,

  // DC Solar Renewable Energy Credits
  srecPrice: 400,
  srecYears: 15
};

module.exports = financialDefaults;
