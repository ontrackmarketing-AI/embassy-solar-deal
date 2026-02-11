/**
 * Formatting Utilities for Solar Proposal Display
 */

/**
 * Format as US currency: $1,234,567
 * @param {number} amount
 * @returns {string}
 */
function formatCurrency(amount) {
  return '$' + Math.round(amount).toLocaleString('en-US');
}

/**
 * Format number with thousands separators and decimal places
 * @param {number} num
 * @param {number} [decimals=0]
 * @returns {string}
 */
function formatNumber(num, decimals = 0) {
  return num.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  });
}

/**
 * Format decimal as percentage: 0.30 -> "30.0%"
 * @param {number} decimal
 * @returns {string}
 */
function formatPercent(decimal) {
  return (decimal * 100).toFixed(1) + '%';
}

/**
 * Format kilowatt-hours: "420,000 kWh"
 * @param {number} kwh
 * @returns {string}
 */
function formatKwh(kwh) {
  return Math.round(kwh).toLocaleString('en-US') + ' kWh';
}

/**
 * Format kilowatts: "300 kW"
 * @param {number} kw
 * @returns {string}
 */
function formatKw(kw) {
  return formatNumber(kw, kw % 1 === 0 ? 0 : 1) + ' kW';
}

/**
 * Format large monetary amounts in short form: $810K, $1.2M
 * @param {number} amount
 * @returns {string}
 */
function formatMoney(amount) {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';

  if (abs >= 1000000) {
    const millions = abs / 1000000;
    return sign + '$' + (millions % 1 === 0 ? millions.toFixed(0) : millions.toFixed(1)) + 'M';
  }
  if (abs >= 1000) {
    const thousands = abs / 1000;
    return sign + '$' + (thousands % 1 === 0 ? thousands.toFixed(0) : thousands.toFixed(1)) + 'K';
  }
  return sign + '$' + Math.round(abs).toLocaleString('en-US');
}

module.exports = {
  formatCurrency,
  formatNumber,
  formatPercent,
  formatKwh,
  formatKw,
  formatMoney
};
