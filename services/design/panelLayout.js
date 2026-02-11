/**
 * Panel layout calculator for commercial flat roof installations.
 * Calculates panel count, roof coverage, and fire code compliance.
 */

function calculatePanelLayout(params) {
  const {
    targetCapacityKw = 300,
    panel,
    grossRoofArea,       // sq ft
    roofWidth,           // ft (optional)
    roofLength,          // ft (optional)
    shadingFactor = 0.05 // 5% default shading loss
  } = params;

  // Fire code setbacks (IFC)
  const fireCode = {
    perimeterSetback: 6,   // ft
    pathwayWidth: 4,       // ft
    pathwayInterval: 150,  // ft
    maxCoverageRatio: 0.65
  };

  // Calculate usable roof area
  let usableArea;
  if (roofWidth && roofLength) {
    const usableWidth = roofWidth - (2 * fireCode.perimeterSetback);
    const usableLength = roofLength - (2 * fireCode.perimeterSetback);

    // Subtract pathways
    const numPathwaysW = Math.max(0, Math.floor(usableWidth / fireCode.pathwayInterval));
    const numPathwaysL = Math.max(0, Math.floor(usableLength / fireCode.pathwayInterval));
    const pathwayArea = (numPathwaysW * usableLength * fireCode.pathwayWidth) +
      (numPathwaysL * usableWidth * fireCode.pathwayWidth);

    usableArea = (usableWidth * usableLength) - pathwayArea;
  } else {
    usableArea = grossRoofArea * fireCode.maxCoverageRatio;
  }

  // Apply shading reduction
  const effectiveArea = usableArea * (1 - shadingFactor);

  // Panel dimensions in feet
  const panelLengthFt = (panel.dimensions.length / 304.8); // mm to ft
  const panelWidthFt = (panel.dimensions.width / 304.8);
  const panelAreaSqFt = panelLengthFt * panelWidthFt;

  // Row spacing for flat roof (tilt racks) - prevent self-shading
  // Rule of thumb: spacing = panel height * tan(61° - latitude) for no shading at winter solstice
  // For DC (38.9°N), tilt ~22°: spacing factor ~1.5x panel width
  const rowSpacingFactor = 1.5;
  const effectivePanelArea = panelAreaSqFt * rowSpacingFactor;

  // Max panels that fit on roof
  const maxPanelsOnRoof = Math.floor(effectiveArea / effectivePanelArea);

  // Panels needed for target capacity
  const panelsNeeded = Math.ceil((targetCapacityKw * 1000) / panel.wattage);

  // Determine if supplemental structure is needed
  const panelsOnRoof = Math.min(panelsNeeded, maxPanelsOnRoof);
  const supplementalPanels = Math.max(0, panelsNeeded - maxPanelsOnRoof);
  const needsSupplemental = supplementalPanels > 0;

  // Actual capacities
  const roofCapacityKw = (panelsOnRoof * panel.wattage) / 1000;
  const supplementalCapacityKw = (supplementalPanels * panel.wattage) / 1000;
  const totalCapacityKw = (panelsNeeded * panel.wattage) / 1000;

  // Coverage calculations
  const roofCoverage = (panelsOnRoof * panelAreaSqFt) / grossRoofArea;
  const totalPanelArea = panelsNeeded * panelAreaSqFt;
  const supplementalAreaNeeded = supplementalPanels * effectivePanelArea;

  // Weight calculations
  const totalWeight = panelsNeeded * panel.weight; // kg
  const weightPerSqFt = (panelsOnRoof * panel.weight) / (panelsOnRoof * panelAreaSqFt); // kg/sqft
  const weightPsf = weightPerSqFt * 2.205; // lbs/sqft (with mounting ~3-5 psf typical)

  return {
    panel: {
      manufacturer: panel.manufacturer,
      model: panel.model,
      wattage: panel.wattage,
      efficiency: panel.efficiency
    },
    panelCount: {
      total: panelsNeeded,
      onRoof: panelsOnRoof,
      supplemental: supplementalPanels
    },
    capacity: {
      targetKw: targetCapacityKw,
      actualDcKw: totalCapacityKw,
      roofKw: roofCapacityKw,
      supplementalKw: supplementalCapacityKw
    },
    roofAnalysis: {
      grossAreaSqFt: grossRoofArea,
      usableAreaSqFt: Math.round(usableArea),
      effectiveAreaSqFt: Math.round(effectiveArea),
      panelAreaPerUnit: Math.round(panelAreaSqFt * 100) / 100,
      totalPanelAreaSqFt: Math.round(totalPanelArea),
      roofCoveragePercent: Math.round(roofCoverage * 1000) / 10,
      rowSpacing: Math.round(panelWidthFt * rowSpacingFactor * 10) / 10
    },
    fireCode,
    supplemental: {
      needed: needsSupplemental,
      panels: supplementalPanels,
      areaSqFt: Math.round(supplementalAreaNeeded),
      type: needsSupplemental ? 'Carport/Pergola structure recommended' : 'N/A'
    },
    weight: {
      totalKg: Math.round(totalWeight),
      totalLbs: Math.round(totalWeight * 2.205),
      loadPsf: Math.round(weightPsf * 10) / 10 + 3 // add ~3 psf for mounting hardware
    }
  };
}

module.exports = { calculatePanelLayout };
