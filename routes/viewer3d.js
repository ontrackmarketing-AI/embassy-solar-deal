const express = require('express');
const router = express.Router();

const { saudiEmbassyGeometry } = require('../data/saudiEmbassyGeometry');
const { calculateSaudiPanelLayout } = require('../services/design/panelLayout3D');

// GET /api/3d-data/saudi - returns building geometry + panel layout
router.get('/saudi', (req, res) => {
  const panelLayout = calculateSaudiPanelLayout();
  res.json({
    geometry: saudiEmbassyGeometry,
    panelLayout
  });
});

module.exports = router;
