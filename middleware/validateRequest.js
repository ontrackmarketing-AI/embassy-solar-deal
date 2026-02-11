/**
 * Request validation middleware.
 */

function validateSiteAssessment(req, res, next) {
  const { clientName, address } = req.body;
  const errors = [];

  if (!clientName || typeof clientName !== 'string' || clientName.trim().length === 0) {
    errors.push('clientName is required');
  }
  if (!address || typeof address !== 'string' || address.trim().length === 0) {
    errors.push('address is required');
  }

  if (errors.length > 0) {
    return res.status(400).json({ error: { message: 'Validation failed', details: errors } });
  }
  next();
}

function validateSystemDesign(req, res, next) {
  const { panelId, inverterId } = req.body;
  const errors = [];

  if (!panelId) errors.push('panelId is required');
  if (!inverterId) errors.push('inverterId is required');

  if (errors.length > 0) {
    return res.status(400).json({ error: { message: 'Validation failed', details: errors } });
  }
  next();
}

function validateFinancial(req, res, next) {
  // Financial analysis can use defaults, so minimal validation
  next();
}

module.exports = { validateSiteAssessment, validateSystemDesign, validateFinancial };
