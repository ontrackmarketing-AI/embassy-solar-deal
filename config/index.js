require('dotenv').config();

module.exports = {
  port: process.env.PORT || 3000,
  nodeEnv: process.env.NODE_ENV || 'development',
  nrel: {
    apiKey: process.env.NREL_API_KEY || 'DEMO_KEY',
    pvwattsUrl: 'https://developer.nrel.gov/api/pvwatts/v8.json',
    solarResourceUrl: 'https://developer.nrel.gov/api/solar/solar_resource/v1.json'
  },
  openei: {
    utilityRatesUrl: 'https://api.openei.org/utility_rates'
  },
  supabase: {
    url: process.env.SUPABASE_URL,
    anonKey: process.env.SUPABASE_ANON_KEY
  }
};
