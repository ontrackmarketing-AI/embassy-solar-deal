const axios = require('axios');

/**
 * Look up commercial utility rates from OpenEI.
 * Falls back to known Pepco rates for DC area.
 */
async function getUtilityRates(utilityName = 'Pepco', state = 'DC') {
  // Known Pepco commercial rates for DC (2024 average)
  const PEPCO_DC_RATES = {
    utility: 'Potomac Electric Power Company (Pepco)',
    state: 'DC',
    rateSchedule: 'General Service - Low Voltage (GS-LV)',
    energyRate: 0.1105,         // $/kWh blended rate
    demandCharge: 12.50,         // $/kW demand charge
    fixedCharge: 25.00,          // $/month
    rateComponents: {
      generation: 0.0625,        // $/kWh
      transmission: 0.0180,      // $/kWh
      distribution: 0.0200,      // $/kWh
      surcharges: 0.0100         // $/kWh
    },
    netMetering: true,
    netMeteringPolicy: 'Full retail rate credit for excess generation',
    source: 'Pepco DC tariff schedule (approximate)'
  };

  try {
    const response = await axios.get('https://api.openei.org/utility_rates', {
      params: {
        version: 8,
        format: 'json',
        api_key: 'DEMO_KEY',
        eia: 14154, // Pepco EIA ID
        is_default: true,
        sector: 'Commercial'
      },
      timeout: 10000
    });

    const items = response.data?.items;
    if (items && items.length > 0) {
      // Find best matching commercial rate
      const rate = items.find(r => r.sector === 'Commercial') || items[0];

      return {
        utility: rate.utility || PEPCO_DC_RATES.utility,
        state: state,
        rateSchedule: rate.name || PEPCO_DC_RATES.rateSchedule,
        energyRate: rate.fixedmonthlycharge ?
          PEPCO_DC_RATES.energyRate : // OpenEI data may not have blended rate
          (rate.energyratestructure ?
            extractBlendedRate(rate.energyratestructure) :
            PEPCO_DC_RATES.energyRate),
        demandCharge: PEPCO_DC_RATES.demandCharge,
        fixedCharge: rate.fixedmonthlycharge || PEPCO_DC_RATES.fixedCharge,
        netMetering: PEPCO_DC_RATES.netMetering,
        netMeteringPolicy: PEPCO_DC_RATES.netMeteringPolicy,
        source: 'OpenEI + Pepco tariff data'
      };
    }
  } catch (err) {
    console.warn('OpenEI API failed, using Pepco defaults:', err.message);
  }

  return PEPCO_DC_RATES;
}

/**
 * Extract a blended energy rate from OpenEI rate structure.
 */
function extractBlendedRate(rateStructure) {
  if (!rateStructure || !Array.isArray(rateStructure)) return 0.1105;

  try {
    let totalRate = 0;
    let count = 0;
    for (const period of rateStructure) {
      if (Array.isArray(period)) {
        for (const tier of period) {
          if (tier.rate !== undefined) {
            totalRate += tier.rate;
            count++;
          }
        }
      }
    }
    return count > 0 ? totalRate / count : 0.1105;
  } catch {
    return 0.1105;
  }
}

module.exports = { getUtilityRates };
