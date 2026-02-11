const axios = require('axios');
const config = require('../../config');

/**
 * Get solar resource data from NREL Solar Resource API.
 * Returns GHI, DNI, and tilt irradiance for a location.
 */
async function getSolarResource(lat, lon) {
  try {
    const response = await axios.get(config.nrel.solarResourceUrl, {
      params: {
        api_key: config.nrel.apiKey,
        lat,
        lon
      },
      timeout: 10000
    });

    const data = response.data;

    if (data.errors && data.errors.length > 0) {
      throw new Error(`Solar Resource API error: ${data.errors.join(', ')}`);
    }

    const outputs = data.outputs;

    return {
      avgDNI: outputs.avg_dni.annual,
      avgGHI: outputs.avg_ghi.annual,
      avgTilt: outputs.avg_lat_tilt.annual,
      monthlyDNI: outputs.avg_dni.monthly,
      monthlyGHI: outputs.avg_ghi.monthly,
      monthlyTilt: outputs.avg_lat_tilt.monthly
    };
  } catch (err) {
    // Fallback data for DC area
    if (err.response && err.response.status === 403) {
      console.warn('Solar Resource API requires valid API key, using DC defaults');
    } else {
      console.warn('Solar Resource API failed:', err.message);
    }

    return {
      avgDNI: 4.43,
      avgGHI: 4.52,
      avgTilt: 5.15,
      monthlyDNI: { 1: 3.08, 2: 3.63, 3: 4.17, 4: 4.62, 5: 5.09, 6: 5.53, 7: 5.46, 8: 5.06, 9: 4.63, 10: 3.98, 11: 3.16, 12: 2.78 },
      monthlyGHI: { 1: 2.57, 2: 3.29, 3: 4.25, 4: 5.13, 5: 5.82, 6: 6.24, 7: 6.07, 8: 5.48, 9: 4.56, 10: 3.47, 11: 2.53, 12: 2.14 },
      monthlyTilt: { 1: 3.56, 2: 4.17, 3: 4.82, 4: 5.25, 5: 5.59, 6: 5.84, 7: 5.78, 8: 5.52, 9: 5.09, 10: 4.35, 11: 3.45, 12: 3.08 },
      source: 'fallback'
    };
  }
}

module.exports = { getSolarResource };
