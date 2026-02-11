/**
 * IFC (International Fire Code) Flat Roof Setback Rules
 * Applicable to commercial solar installations on flat/low-slope roofs
 * All distances in feet unless otherwise noted
 */

const fireCodeRules = {
  perimeterSetback: 6,
  ridgeSetback: 3,
  pathwayWidth: 4,
  pathwayInterval: 150,
  maxCoverage: 0.65,
  smokeVentClearance: 4
};

/**
 * Calculate usable roof area after applying IFC setbacks and pathway requirements
 * @param {number} grossArea - Total roof area in square feet
 * @param {number} roofWidth - Roof width in feet
 * @param {number} roofLength - Roof length in feet
 * @returns {object} Usable area breakdown
 */
function calculateUsableArea(grossArea, roofWidth, roofLength) {
  const setback = fireCodeRules.perimeterSetback;
  const pathwayWidth = fireCodeRules.pathwayWidth;
  const pathwayInterval = fireCodeRules.pathwayInterval;

  // Subtract perimeter setbacks from both dimensions
  const usableWidth = roofWidth - 2 * setback;
  const usableLength = roofLength - 2 * setback;

  if (usableWidth <= 0 || usableLength <= 0) {
    return {
      grossArea,
      setbackArea: grossArea,
      pathwayArea: 0,
      usableArea: 0,
      usableFraction: 0,
      numberOfPathways: 0
    };
  }

  const areaAfterSetbacks = usableWidth * usableLength;
  const setbackArea = grossArea - areaAfterSetbacks;

  // Calculate number of access pathways needed across the array length
  const numberOfPathways = Math.max(0, Math.floor(usableLength / pathwayInterval));
  const pathwayArea = numberOfPathways * pathwayWidth * usableWidth;

  const usableArea = Math.min(
    areaAfterSetbacks - pathwayArea,
    grossArea * fireCodeRules.maxCoverage
  );

  return {
    grossArea,
    setbackArea: Math.round(setbackArea),
    pathwayArea: Math.round(pathwayArea),
    usableArea: Math.round(Math.max(0, usableArea)),
    usableFraction: Math.max(0, usableArea) / grossArea,
    numberOfPathways,
    dimensions: {
      usableWidth: Math.round(usableWidth * 100) / 100,
      usableLength: Math.round(usableLength * 100) / 100
    }
  };
}

module.exports = { fireCodeRules, calculateUsableArea };
