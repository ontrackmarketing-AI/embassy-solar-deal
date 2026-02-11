const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { getSupabase } = require('../config/supabase');

// In-memory storage fallback when Supabase is not configured
const proposalStore = new Map();

// GET /api/proposals - List all proposals
router.get('/', async (req, res, next) => {
  try {
    const supabase = getSupabase();
    if (supabase) {
      const { data, error } = await supabase
        .from('proposals')
        .select('id, client_id, status, created_at, updated_at, site_data')
        .order('created_at', { ascending: false });

      if (error) throw error;
      return res.json({ proposals: data });
    }

    // In-memory fallback
    const proposals = Array.from(proposalStore.values()).map(p => ({
      id: p.id,
      clientName: p.client?.name,
      status: p.status,
      createdAt: p.createdAt
    }));
    res.json({ proposals });
  } catch (err) {
    next(err);
  }
});

// GET /api/proposals/:id - Get a single proposal
router.get('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const supabase = getSupabase();

    if (supabase) {
      const { data, error } = await supabase
        .from('proposals')
        .select('*, clients(*)')
        .eq('id', id)
        .single();

      if (error) throw error;
      if (!data) return res.status(404).json({ error: { message: 'Proposal not found' } });
      return res.json({ proposal: data });
    }

    const proposal = proposalStore.get(id);
    if (!proposal) {
      return res.status(404).json({ error: { message: 'Proposal not found' } });
    }
    res.json({ proposal });
  } catch (err) {
    next(err);
  }
});

// Helper: save/update proposal in store
function saveProposal(id, data) {
  const existing = proposalStore.get(id) || {};
  proposalStore.set(id, { ...existing, ...data, updatedAt: new Date().toISOString() });
  return proposalStore.get(id);
}

module.exports = router;
module.exports.proposalStore = proposalStore;
module.exports.saveProposal = saveProposal;
