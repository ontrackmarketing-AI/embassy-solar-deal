const express = require('express');
const path = require('path');
const config = require('./config');
const routes = require('./routes');
const errorHandler = require('./middleware/errorHandler');

const app = express();

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Static files
app.use(express.static(path.join(__dirname, 'public')));
app.use('/data', express.static(path.join(__dirname, 'data')));

// EJS templates
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'templates'));

// API Routes
app.use('/api', routes);

// Serve SPA for non-API routes
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Error handler
app.use(errorHandler);

app.listen(config.port, () => {
  console.log(`\n  Solar Proposal Generator`);
  console.log(`  =======================`);
  console.log(`  Server running at http://localhost:${config.port}`);
  console.log(`  NREL API Key: ${config.nrel.apiKey === 'DEMO_KEY' ? 'DEMO_KEY (limited - get yours at developer.nrel.gov/signup)' : 'configured'}`);
  console.log(`  Supabase: ${config.supabase.url && config.supabase.url !== 'https://placeholder.supabase.co' ? 'connected' : 'not configured (proposals saved locally)'}`);
  console.log();
});

module.exports = app;
