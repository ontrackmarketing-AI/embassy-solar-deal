/**
 * Assembles all proposal data into a single object for EJS templates.
 */
const { generateSvg } = require('../design/svgRenderer');

function assembleTemplateData(proposal) {
  const {
    client,
    siteData,
    systemDesign,
    production,
    financial
  } = proposal;

  const monthNames = ['January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'];

  return {
    // Cover page
    clientName: client.name || 'Client',
    clientAddress: client.address || '',
    proposalDate: new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
    systemSizeKw: systemDesign?.summary?.actualDcCapacityKw || 300,

    // Site data
    latitude: siteData?.latitude || 0,
    longitude: siteData?.longitude || 0,
    roofType: siteData?.roofType || 'TPO',
    roofArea: siteData?.grossRoofArea || 0,
    tilt: siteData?.tilt || 0,
    azimuth: siteData?.azimuth || 180,

    // Solar resource
    avgGHI: siteData?.solarResource?.avgGHI || 4.52,
    avgDNI: siteData?.solarResource?.avgDNI || 4.43,

    // System design
    panelManufacturer: systemDesign?.equipment?.panel?.manufacturer || '',
    panelModel: systemDesign?.equipment?.panel?.model || '',
    panelWattage: systemDesign?.equipment?.panel?.wattage || 0,
    panelCount: systemDesign?.summary?.totalPanels || 0,
    panelEfficiency: systemDesign?.equipment?.panel?.efficiency || 0,
    panelWarranty: systemDesign?.equipment?.panel?.warranty || 25,

    inverterManufacturer: systemDesign?.equipment?.inverter?.manufacturer || '',
    inverterModel: systemDesign?.equipment?.inverter?.model || '',
    inverterRatingKw: systemDesign?.equipment?.inverter?.ratedPowerKw || 0,
    inverterCount: systemDesign?.equipment?.inverter?.quantity || 0,
    inverterEfficiency: systemDesign?.equipment?.inverter?.efficiency || 0,

    dcCapacityKw: systemDesign?.summary?.actualDcCapacityKw || 0,
    acCapacityKw: systemDesign?.summary?.actualAcCapacityKw || 0,
    dcAcRatio: systemDesign?.summary?.dcAcRatio || 1.2,
    roofCoverage: systemDesign?.summary?.estimatedCoveragePercent || 0,

    needsSupplemental: systemDesign?.panelLayout?.supplemental?.needed || false,
    supplementalType: systemDesign?.panelLayout?.supplemental?.type || '',
    supplementalPanels: systemDesign?.panelLayout?.supplemental?.panels || 0,

    // Production
    annualProductionKwh: production?.annualProduction || 0,
    monthlyProduction: production?.monthlyProduction || [],
    specificYield: production?.annualProduction ?
      Math.round(production.annualProduction / (systemDesign?.summary?.actualDcCapacityKw || 300)) : 0,
    capacityFactor: production?.capacityFactor || 0,
    year1Production: financial?.savings?.year1Production || 0,
    year25Production: financial?.cashFlows?.[24]?.productionKwh || 0,

    // Financial
    systemCost: financial?.systemCost || {},
    itcAmount: financial?.incentives?.itc?.amount || 0,
    itcRate: financial?.incentives?.itc?.rate || 0.30,
    macrsSchedule: financial?.incentives?.macrs?.schedule || [],
    totalDepreciationSavings: financial?.incentives?.macrs?.totalTaxSavings || 0,
    netCostAfterIncentives: financial?.incentives?.netCostAfterIncentives || 0,

    utilityRate: financial?.utilityRate || 0.1105,
    year1Savings: financial?.savings?.year1 || 0,
    lifetimeSavings: financial?.savings?.lifetime || 0,

    metrics: financial?.metrics || {},
    cashFlows: financial?.cashFlows || [],

    assumptions: financial?.assumptions || {},

    // Roof layout
    roofWidth: siteData?.roofWidth || 0,
    roofLength: siteData?.roofLength || 0,
    panelPositions: systemDesign?.panelPositions || null,
    panelPositionStats: systemDesign?.panelPositions?.stats || null,
    roofLayoutSvg: systemDesign?.panelPositions ? generateSvg(systemDesign.panelPositions, { svgWidth: 680 }) : null
  };
}

module.exports = { assembleTemplateData };
