const express = require('express');
const router = express.Router();
const { validateSystemDesign } = require('../middleware/validateRequest');
const { designSystem } = require('../services/design/systemSizer');
const panels = require('../data/panels');
const inverters = require('../data/inverters');
const { saveProposal, proposalStore } = require('./proposals');
const { getSupabase } = require('../config/supabase');

// POST /api/system-design/:id
router.post('/:id', validateSystemDesign, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { panelId, inverterId, targetCapacityKw } = req.body;

    // Get proposal
    const proposal = proposalStore.get(id);
    if (!proposal) {
      return res.status(404).json({ error: { message: 'Proposal not found. Complete site assessment first.' } });
    }

    // Find selected equipment
    const panel = panels.find(p => p.id === panelId);
    if (!panel) {
      return res.status(400).json({ error: { message: `Panel "${panelId}" not found` } });
    }

    const inverter = inverters.find(i => i.id === inverterId);
    if (!inverter) {
      return res.status(400).json({ error: { message: `Inverter "${inverterId}" not found` } });
    }

    const siteData = proposal.siteData;

    // Design system
    const systemDesign = designSystem({
      targetCapacityKw: targetCapacityKw || siteData.targetSystemSizeKw || 300,
      panel,
      inverter,
      grossRoofArea: siteData.grossRoofArea,
      roofWidth: siteData.roofWidth,
      roofLength: siteData.roofLength,
      shadingFactor: siteData.shadingFactor,
      roofType: siteData.roofType,
      tilt: siteData.tilt,
      azimuth: siteData.azimuth
    });

    // Update proposal
    saveProposal(id, { systemDesign, status: 'designed' });

    // Update Supabase
    const supabase = getSupabase();
    if (supabase) {
      await supabase.from('proposals')
        .update({ system_design: systemDesign, status: 'designed' })
        .eq('id', id);
    }

    res.json({ proposalId: id, systemDesign });
  } catch (err) {
    next(err);
  }
});

// GET /api/system-design/equipment - List available equipment
router.get('/equipment', (req, res) => {
  res.json({
    panels: panels.map(p => ({
      id: p.id,
      label: `${p.manufacturer} ${p.model} (${p.wattage}W, ${(p.efficiency * 100).toFixed(1)}%)`,
      ...p
    })),
    inverters: inverters.map(i => ({
      id: i.id,
      label: `${i.manufacturer} ${i.model} (${i.ratedPowerAC / 1000}kW)`,
      ...i
    }))
  });
});

module.exports = router;
