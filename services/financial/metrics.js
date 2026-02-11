/**
 * Financial metrics calculator.
 * Computes NPV, IRR, payback, LCOE from cash flow data.
 */

/**
 * Calculate Net Present Value.
 */
function calculateNPV(rate, cashFlows) {
  return cashFlows.reduce((npv, cf, t) => {
    return npv + cf / Math.pow(1 + rate, t);
  }, 0);
}

/**
 * Calculate Internal Rate of Return using Newton's method.
 */
function calculateIRR(cashFlows, guess = 0.10, maxIterations = 100, tolerance = 0.00001) {
  let rate = guess;

  for (let i = 0; i < maxIterations; i++) {
    let npv = 0;
    let derivative = 0;

    for (let t = 0; t < cashFlows.length; t++) {
      const factor = Math.pow(1 + rate, t);
      npv += cashFlows[t] / factor;
      if (t > 0) {
        derivative -= t * cashFlows[t] / Math.pow(1 + rate, t + 1);
      }
    }

    if (Math.abs(derivative) < 1e-10) break;

    const newRate = rate - npv / derivative;

    if (Math.abs(newRate - rate) < tolerance) {
      return Math.round(newRate * 10000) / 10000;
    }

    rate = newRate;
  }

  return Math.round(rate * 10000) / 10000;
}

/**
 * Calculate simple payback period (years).
 * Returns fractional year when cumulative cash flow turns positive.
 */
function calculatePayback(cashFlows) {
  // cashFlows[0] is year 0 (negative investment)
  let cumulative = 0;
  for (let i = 0; i < cashFlows.length; i++) {
    const prevCumulative = cumulative;
    cumulative += cashFlows[i];
    if (cumulative >= 0 && prevCumulative < 0 && i > 0) {
      // Interpolate fractional year
      const fraction = -prevCumulative / cashFlows[i];
      return Math.round((i - 1 + fraction) * 10) / 10;
    }
  }
  return cashFlows.length; // Never pays back
}

/**
 * Calculate Levelized Cost of Energy ($/kWh).
 */
function calculateLCOE(totalLifetimeCost, totalLifetimeProductionKwh) {
  if (totalLifetimeProductionKwh <= 0) return 0;
  return Math.round((totalLifetimeCost / totalLifetimeProductionKwh) * 10000) / 10000;
}

/**
 * Calculate all financial metrics from cash flow data.
 */
function calculateAllMetrics(cashFlowResult) {
  const { irrCashFlows, cashFlows, systemCost, incentives, savings, assumptions } = cashFlowResult;

  const npv = calculateNPV(assumptions.discountRate, irrCashFlows);
  const irr = calculateIRR(irrCashFlows);
  const payback = calculatePayback(irrCashFlows);

  // LCOE: total costs over lifetime / total production
  const totalLifetimeCost = systemCost.total - incentives.itc.amount +
    cashFlows.reduce((sum, cf) => sum + cf.totalExpenses, 0) -
    cashFlows.reduce((sum, cf) => sum + cf.depreciationBenefit, 0);
  const lcoe = calculateLCOE(totalLifetimeCost, savings.lifetimeProduction);

  // 25-year ROI
  const totalNetBenefit = cashFlows[cashFlows.length - 1].cumulativeCashFlow;
  const roi = totalNetBenefit / (systemCost.total - incentives.itc.amount);

  return {
    npv: Math.round(npv),
    irr: irr,
    irrPercent: Math.round(irr * 1000) / 10,
    simplePayback: payback,
    lcoe: lcoe,
    lcoePerKwh: `$${lcoe.toFixed(4)}/kWh`,
    roi: Math.round(roi * 1000) / 10,
    totalNetBenefit: Math.round(totalNetBenefit),
    costPerKwh: `$${(systemCost.total / savings.lifetimeProduction).toFixed(4)}/kWh`
  };
}

module.exports = { calculateNPV, calculateIRR, calculatePayback, calculateLCOE, calculateAllMetrics };
