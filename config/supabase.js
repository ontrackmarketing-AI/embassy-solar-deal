const { createClient } = require('@supabase/supabase-js');
const config = require('./index');

let supabase = null;

function getSupabase() {
  if (!supabase) {
    if (!config.supabase.url || config.supabase.url === 'https://placeholder.supabase.co') {
      console.warn('Supabase not configured - database features disabled. Set SUPABASE_URL and SUPABASE_ANON_KEY in .env');
      return null;
    }
    supabase = createClient(config.supabase.url, config.supabase.anonKey);
  }
  return supabase;
}

module.exports = { getSupabase };
