const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { validateSiteAssessment } = require('../middleware/validateRequest');
const { geocodeAddress } = require('../services/geocoding/geocoder');
const { getSolarResource } = require('../services/nrel/solarResource');
const { saveProposal } = require('./proposals');
const { getSupabase } = require('../config/supabase');

// POST /api/site-assessment
router.post('/', validateSiteAssessment, async (req, res, next) => {
  try {
    const {
      clientName,
      address,
      grossRoofArea = 20000,
      roofWidth,
      roofLength,
      roofType = 'TPO',
      tilt = 0,
      azimuth = 180,
      shadingFactor = 0.05,
      targetSystemSizeKw = 300,
      contactName = '',
      contactEmail = ''
    } = req.body;

    // Geocode address
    const location = await geocodeAddress(address, clientName);

    // Get solar resource data
    const solarResource = await getSolarResource(location.lat, location.lon);

    const proposalId = uuidv4();

    const siteData = {
      latitude: location.lat,
      longitude: location.lon,
      geocodeSource: location.source,
      grossRoofArea: Number(grossRoofArea),
      roofWidth: roofWidth ? Number(roofWidth) : null,
      roofLength: roofLength ? Number(roofLength) : null,
      roofType,
      tilt: Number(tilt),
      azimuth: Number(azimuth),
      shadingFactor: Number(shadingFactor),
      targetSystemSizeKw: Number(targetSystemSizeKw),
      solarResource
    };

    const client = {
      name: clientName,
      address,
      contactName,
      contactEmail,
      latitude: location.lat,
      longitude: location.lon
    };

    // Save to Supabase if configured
    const supabase = getSupabase();
    if (supabase) {
      const { data: clientData, error: clientError } = await supabase
        .from('clients')
        .upsert({
          name: clientName,
          address,
          latitude: location.lat,
          longitude: location.lon,
          contact_name: contactName,
          contact_email: contactEmail
        }, { onConflict: 'name' })
        .select()
        .single();

      if (!clientError && clientData) {
        await supabase.from('proposals').insert({
          id: proposalId,
          client_id: clientData.id,
          status: 'draft',
          site_data: siteData
        });
      }
    }

    // Save to in-memory store
    saveProposal(proposalId, {
      id: proposalId,
      status: 'site_assessed',
      client,
      siteData,
      createdAt: new Date().toISOString()
    });

    res.json({
      proposalId,
      client,
      siteData
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
