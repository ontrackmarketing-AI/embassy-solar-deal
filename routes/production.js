const express = require('express');
const router = express.Router();
const { getPVWattsEstimate } = require('../services/nrel/pvwatts');
const { saveProposal, proposalStore } = require('./proposals');
const { getSupabase } = require('../config/supabase');

// POST /api/production/:id
router.post('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const proposal = proposalStore.get(id);

    if (!proposal) {
      return res.status(404).json({ error: { message: 'Proposal not found' } });
    }
    if (!proposal.systemDesign) {
      return res.status(400).json({ error: { message: 'System design not completed. Complete Step 2 first.' } });
    }

    const { siteData, systemDesign } = proposal;

    // Call PVWatts
    const production = await getPVWattsEstimate({
      lat: siteData.latitude,
      lon: siteData.longitude,
      systemCapacity: systemDesign.summary.actualDcCapacityKw,
      tilt: siteData.tilt,
      azimuth: siteData.azimuth,
      losses: Math.round(siteData.shadingFactor * 100) + 10, // shading + ~10% other losses
      arrayType: 1,   // fixed roof mount
      moduleType: 1,  // premium
      dcAcRatio: systemDesign.summary.dcAcRatio
    });

    // Update proposal
    saveProposal(id, { production, status: 'production_estimated' });

    // Update Supabase
    const supabase = getSupabase();
    if (supabase) {
      await supabase.from('proposals')
        .update({ production_data: production, status: 'production_estimated' })
        .eq('id', id);
    }

    res.json({ proposalId: id, production });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
