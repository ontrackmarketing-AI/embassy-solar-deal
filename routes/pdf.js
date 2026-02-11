const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const { generateProposalPdf } = require('../services/pdf/generator');
const { proposalStore } = require('./proposals');

// POST /api/pdf/:id - Generate PDF proposal
router.post('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const proposal = proposalStore.get(id);

    if (!proposal) {
      return res.status(404).json({ error: { message: 'Proposal not found' } });
    }
    if (!proposal.financial) {
      return res.status(400).json({ error: { message: 'Financial analysis not complete. Complete all steps first.' } });
    }

    const result = await generateProposalPdf(proposal);

    if (result.success) {
      // Send file for download
      const filePath = result.path;
      res.setHeader('Content-Type', result.format === 'pdf' ? 'application/pdf' : 'text/html');
      res.setHeader('Content-Disposition', `attachment; filename="${result.fileName}"`);

      const fileStream = fs.createReadStream(filePath);
      fileStream.pipe(res);

      fileStream.on('end', () => {
        // Clean up file after sending (optional)
        // fs.unlinkSync(filePath);
      });
    } else {
      res.status(500).json({ error: { message: 'PDF generation failed' } });
    }
  } catch (err) {
    next(err);
  }
});

module.exports = router;
