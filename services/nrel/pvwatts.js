const axios = require('axios');
const config = require('../../config');

/**
 * Call NREL PVWatts v8 API to estimate solar energy production.
 * @param {Object} params
 * @param {number} params.lat - Latitude
 * @param {number} params.lon - Longitude
 * @param {number} params.systemCapacity - System size in kW DC
 * @param {number} [params.tilt=0] - Panel tilt (0 for flat roof)
 * @param {number} [params.azimuth=180] - Azimuth (180=south)
 * @param {number} [params.losses=14] - System losses %
 * @param {number} [params.arrayType=0] - 0=fixed open rack, 1=fixed roof mount
 * @param {number} [params.moduleType=1] - 0=standard, 1=premium, 2=thin film
 * @param {number} [params.dcAcRatio=1.2] - DC to AC ratio
 */
async function getPVWattsEstimate(params) {
  const {
    lat, lon, systemCapacity,
    tilt = 0, azimuth = 180, losses = 14,
    arrayType = 1, moduleType = 1, dcAcRatio = 1.2
  } = params;

  try {
    const response = await axios.get(config.nrel.pvwattsUrl, {
      params: {
        api_key: config.nrel.apiKey,
        lat,
        lon,
        system_capacity: systemCapacity,
        tilt,
        azimuth,
        losses,
        array_type: arrayType,
        module_type: moduleType,
        dc_ac_ratio: dcAcRatio,
        timeframe: 'monthly'
      },
      timeout: 15000
    });

    const data = response.data;

    if (data.errors && data.errors.length > 0) {
      throw new Error(`PVWatts API error: ${data.errors.join(', ')}`);
    }

    const outputs = data.outputs;
    const monthNames = ['January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'];

    return {
      annualProduction: outputs.ac_annual,
      monthlyProduction: outputs.ac_monthly.map((kwh, i) => ({
        month: monthNames[i],
        monthShort: monthNames[i].substring(0, 3),
        kwhAC: Math.round(kwh),
        kwhDC: outputs.dc_monthly ? Math.round(outputs.dc_monthly[i]) : null,
        solarRadiation: outputs.poa_monthly ? outputs.poa_monthly[i] : null
      })),
      solradAnnual: outputs.solrad_annual,
      solradMonthly: outputs.solrad_monthly,
      capacityFactor: outputs.capacity_factor,
      stationInfo: data.station_info,
      inputs: data.inputs
    };
  } catch (err) {
    if (err.response) {
      throw new Error(`PVWatts API request failed (${err.response.status}): ${JSON.stringify(err.response.data)}`);
    }
    throw err;
  }
}

module.exports = { getPVWattsEstimate };
