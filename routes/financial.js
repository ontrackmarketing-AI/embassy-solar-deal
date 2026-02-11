const express = require('express');
const router = express.Router();
const { generateCashFlow } = require('../services/financial/cashFlow');
const { calculateAllMetrics } = require('../services/financial/metrics');
const { saveProposal, proposalStore } = require('./proposals');
const { getSupabase } = require('../config/supabase');

let financialDefaults;
try {
  financialDefaults = require('../data/financialDefaults');
} catch (e) {
  financialDefaults = {
    costPerWatt: 2.70,
    federalITC: 0.30,
    macrsSchedule: [0.20, 0.32, 0.192, 0.1152, 0.1152, 0.0576],
    macrsBasis: 0.85,
    discountRate: 0.06,
    electricityEscalation: 0.03,
    omCostPerKw: 15,
    omEscalation: 0.02,
    inverterReplacementYear: 12,
    inverterReplacementCost: 0.10,
    analysisYears: 25,
    federalTaxRate: 0.21,
    stateTaxRate: 0.085,
    insuranceCostPerKw: 5,
    srecPrice: 400,
    srecYears: 15
  };
}

// POST /api/financial/:id
router.post('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const proposal = proposalStore.get(id);

    if (!proposal) {
      return res.status(404).json({ error: { message: 'Proposal not found' } });
    }
    if (!proposal.production) {
      return res.status(400).json({ error: { message: 'Production data not available. Complete Step 3 first.' } });
    }

    const { systemDesign, production } = proposal;

    // Allow utility rate override from request body
    const utilityRate = req.body.utilityRate || req.body.energyRate || 0.1105;
    const overrides = { ...financialDefaults };
    if (req.body.costPerWatt) overrides.costPerWatt = Number(req.body.costPerWatt);
    if (req.body.srecPrice) overrides.srecPrice = Number(req.body.srecPrice);

    // Generate cash flow
    const cashFlowResult = generateCashFlow({
      systemCapacityKw: systemDesign.summary.actualDcCapacityKw,
      annualProductionKwh: production.annualProduction,
      utilityRate: Number(utilityRate),
      financialDefaults: overrides
    });

    // Calculate metrics
    const metrics = calculateAllMetrics(cashFlowResult);

    const financialData = {
      ...cashFlowResult,
      metrics,
      utilityRate: Number(utilityRate)
    };

    // Update proposal
    saveProposal(id, { financial: financialData, status: 'financial_complete' });

    // Update Supabase
    const supabase = getSupabase();
    if (supabase) {
      await supabase.from('proposals')
        .update({ financial_data: financialData, status: 'financial_complete' })
        .eq('id', id);
    }

    res.json({ proposalId: id, financial: financialData });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
