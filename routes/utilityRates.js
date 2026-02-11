const express = require('express');
const router = express.Router();
const { getUtilityRates } = require('../services/openei/utilityRates');

// GET /api/utility-rates
router.get('/', async (req, res, next) => {
  try {
    const { utility = 'Pepco', state = 'DC' } = req.query;
    const rates = await getUtilityRates(utility, state);
    res.json({ rates });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
