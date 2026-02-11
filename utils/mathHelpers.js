/**
 * Financial Math Utilities for Solar Investment Analysis
 */

/**
 * Calculate Net Present Value
 * @param {number} rate - Discount rate (e.g., 0.06 for 6%)
 * @param {number[]} cashFlows - Array of cash flows, index 0 = year 0 (initial investment, typically negative)
 * @returns {number} NPV
 */
function calculateNPV(rate, cashFlows) {
  let npv = 0;
  for (let i = 0; i < cashFlows.length; i++) {
    npv += cashFlows[i] / Math.pow(1 + rate, i);
  }
  return npv;
}

/**
 * Calculate Internal Rate of Return using Newton's method
 * @param {number[]} cashFlows - Array of cash flows, index 0 = year 0
 * @param {number} [guess=0.10] - Initial guess for IRR
 * @returns {number|null} IRR as decimal, or null if no convergence
 */
function calculateIRR(cashFlows, guess = 0.10) {
  const maxIterations = 1000;
  const tolerance = 1e-8;
  let rate = guess;

  for (let i = 0; i < maxIterations; i++) {
    let npv = 0;
    let dnpv = 0;

    for (let j = 0; j < cashFlows.length; j++) {
      const factor = Math.pow(1 + rate, j);
      npv += cashFlows[j] / factor;
      if (j > 0) {
        dnpv -= j * cashFlows[j] / Math.pow(1 + rate, j + 1);
      }
    }

    if (Math.abs(dnpv) < 1e-14) {
      return null;
    }

    const newRate = rate - npv / dnpv;

    if (Math.abs(newRate - rate) < tolerance) {
      return newRate;
    }

    rate = newRate;
  }

  return null;
}

/**
 * Calculate Levelized Cost of Energy
 * @param {number} totalLifetimeCost - Total discounted lifetime costs in dollars
 * @param {number} totalLifetimeProduction - Total discounted lifetime energy production in kWh
 * @returns {number} LCOE in $/kWh
 */
function calculateLCOE(totalLifetimeCost, totalLifetimeProduction) {
  if (totalLifetimeProduction === 0) return Infinity;
  return totalLifetimeCost / totalLifetimeProduction;
}

/**
 * Calculate simple payback period
 * Returns the fractional year when cumulative cash flow first goes positive
 * @param {number[]} cashFlows - Array of cash flows, index 0 = year 0
 * @returns {number|null} Payback period in years, or null if never recovered
 */
function calculatePayback(cashFlows) {
  let cumulative = 0;

  for (let i = 0; i < cashFlows.length; i++) {
    const prevCumulative = cumulative;
    cumulative += cashFlows[i];

    if (cumulative >= 0 && prevCumulative < 0) {
      // Interpolate the fractional year
      const fraction = -prevCumulative / cashFlows[i];
      return (i - 1) + fraction;
    }
  }

  return null;
}

/**
 * Calculate discounted payback period
 * Returns the fractional year when cumulative discounted cash flow first goes positive
 * @param {number[]} cashFlows - Array of cash flows, index 0 = year 0
 * @param {number} rate - Discount rate
 * @returns {number|null} Discounted payback period in years, or null if never recovered
 */
function calculateDiscountedPayback(cashFlows, rate) {
  let cumulative = 0;

  for (let i = 0; i < cashFlows.length; i++) {
    const discountedCF = cashFlows[i] / Math.pow(1 + rate, i);
    const prevCumulative = cumulative;
    cumulative += discountedCF;

    if (cumulative >= 0 && prevCumulative < 0) {
      const fraction = -prevCumulative / discountedCF;
      return (i - 1) + fraction;
    }
  }

  return null;
}

module.exports = {
  calculateNPV,
  calculateIRR,
  calculateLCOE,
  calculatePayback,
  calculateDiscountedPayback
};
