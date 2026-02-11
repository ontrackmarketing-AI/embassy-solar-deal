const axios = require('axios');

// Known embassy locations (pre-geocoded for reliability)
const KNOWN_LOCATIONS = {
  'UAE Embassy': { lat: 38.9146, lon: -77.0568, address: '3522 International Ct NW #100, Washington, DC 20008' },
  'Saudi Embassy': { lat: 38.9076, lon: -77.0502, address: '601 New Hampshire Ave NW, Washington, DC 20037' }
};

/**
 * Geocode an address to lat/lon coordinates.
 * Uses known locations for embassies, falls back to Census Bureau geocoder (free, no key needed).
 */
async function geocodeAddress(address, clientName) {
  // Check known locations first
  for (const [name, coords] of Object.entries(KNOWN_LOCATIONS)) {
    if (clientName && clientName.toLowerCase().includes(name.toLowerCase().split(' ')[0])) {
      return { ...coords, source: 'known' };
    }
  }

  // Fallback: US Census Bureau geocoder (free, no API key)
  try {
    const response = await axios.get('https://geocoding.geo.census.gov/geocoder/locations/onelineaddress', {
      params: {
        address: address,
        benchmark: 'Public_AR_Current',
        format: 'json'
      },
      timeout: 10000
    });

    const matches = response.data?.result?.addressMatches;
    if (matches && matches.length > 0) {
      const match = matches[0];
      return {
        lat: parseFloat(match.coordinates.y),
        lon: parseFloat(match.coordinates.x),
        matchedAddress: match.matchedAddress,
        source: 'census'
      };
    }
  } catch (err) {
    console.warn('Census geocoder failed:', err.message);
  }

  // Final fallback: DC center coordinates
  console.warn(`Could not geocode "${address}", using DC center`);
  return { lat: 38.9072, lon: -77.0369, source: 'fallback' };
}

module.exports = { geocodeAddress, KNOWN_LOCATIONS };
