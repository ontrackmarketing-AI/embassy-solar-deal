/**
 * System sizing orchestrator.
 * Combines panel layout and inverter sizing into a complete system design.
 */
const { calculatePanelLayout } = require('./panelLayout');
const { calculateInverterSizing } = require('./inverterSizing');
const { calculatePanelPositions } = require('./panelPositions');

function designSystem(params) {
  const {
    targetCapacityKw = 300,
    panel,
    inverter,
    grossRoofArea,
    roofWidth,
    roofLength,
    shadingFactor = 0.05,
    roofType = 'TPO',
    tilt = 0,
    azimuth = 180
  } = params;

  // Step 1: Panel layout
  const layout = calculatePanelLayout({
    targetCapacityKw,
    panel,
    grossRoofArea,
    roofWidth,
    roofLength,
    shadingFactor
  });

  // Step 2: Inverter sizing
  const inverterDesign = calculateInverterSizing({
    panel,
    panelCount: layout.panelCount.total,
    inverter,
    targetDcCapacityKw: layout.capacity.actualDcKw
  });

  // Step 3: Panel positions for visual layout
  let panelPositions = null;
  if (roofWidth && roofLength) {
    panelPositions = calculatePanelPositions({
      roofWidth,
      roofLength,
      panel,
      totalPanelsNeeded: layout.panelCount.total,
      panelsOnRoof: layout.panelCount.onRoof
    });
  }

  // Step 4: Compile system summary
  return {
    summary: {
      targetCapacityKw,
      actualDcCapacityKw: inverterDesign.capacity.actualDcCapacityKw,
      actualAcCapacityKw: inverterDesign.inverter.totalAcCapacityKw,
      dcAcRatio: inverterDesign.capacity.dcAcRatio,
      totalPanels: inverterDesign.capacity.actualPanelCount,
      totalInverters: inverterDesign.inverter.count,
      roofType,
      tilt,
      azimuth,
      estimatedCoveragePercent: layout.roofAnalysis.roofCoveragePercent
    },
    panelLayout: layout,
    panelPositions,
    inverterDesign,
    equipment: {
      panel: {
        manufacturer: panel.manufacturer,
        model: panel.model,
        wattage: panel.wattage,
        efficiency: panel.efficiency,
        quantity: inverterDesign.capacity.actualPanelCount,
        warranty: panel.warranty
      },
      inverter: {
        manufacturer: inverter.manufacturer,
        model: inverter.model,
        ratedPowerKw: inverter.ratedPowerAC / 1000,
        quantity: inverterDesign.inverter.count,
        efficiency: inverter.efficiency
      }
    },
    warnings: inverterDesign.warnings
  };
}

module.exports = { designSystem };
