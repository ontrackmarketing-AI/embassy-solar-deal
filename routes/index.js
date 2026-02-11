const express = require('express');
const router = express.Router();

const proposalsRouter = require('./proposals');
const siteAssessmentRouter = require('./siteAssessment');
const systemDesignRouter = require('./systemDesign');
const productionRouter = require('./production');
const financialRouter = require('./financial');
const utilityRatesRouter = require('./utilityRates');
const pdfRouter = require('./pdf');
const viewer3dRouter = require('./viewer3d');

router.use('/proposals', proposalsRouter);
router.use('/site-assessment', siteAssessmentRouter);
router.use('/system-design', systemDesignRouter);
router.use('/production', productionRouter);
router.use('/financial', financialRouter);
router.use('/utility-rates', utilityRatesRouter);
router.use('/pdf', pdfRouter);
router.use('/3d-data', viewer3dRouter);

// Health check
router.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

module.exports = router;
