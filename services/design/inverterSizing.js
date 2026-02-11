/**
 * Inverter sizing and string configuration calculator.
 * Determines optimal inverter count and string layout.
 */

function calculateInverterSizing(params) {
  const {
    panel,
    panelCount,
    inverter,
    targetDcCapacityKw,
    minTemp = -10,  // °C - DC winter minimum
    maxTemp = 45    // °C - summer cell temperature
  } = params;

  // Temperature-corrected voltages
  const tempDelta25Low = minTemp - 25;   // difference from STC (25°C)
  const tempDelta25High = maxTemp - 25;

  // Voc increases at low temp, decreases at high temp
  const vocCorrected = {
    low: panel.voc * (1 + panel.tempCoeffVoc * tempDelta25Low),   // max Voc at cold
    high: panel.voc * (1 + panel.tempCoeffVoc * tempDelta25High), // min Voc at hot
    stc: panel.voc
  };

  const vmpCorrected = {
    low: panel.vmp * (1 + panel.tempCoeffVoc * tempDelta25Low),
    high: panel.vmp * (1 + panel.tempCoeffVoc * tempDelta25High),
    stc: panel.vmp
  };

  // Max modules per string (limited by inverter max Vdc)
  const maxModulesPerString = Math.floor(inverter.maxVdc / vocCorrected.low);

  // Min modules per string (must stay above MPPT minimum voltage at high temp)
  const minModulesPerString = Math.ceil(inverter.mpptRange.min / vmpCorrected.high);

  // Optimal modules per string (target middle of MPPT range)
  const mpptMidpoint = (inverter.mpptRange.min + inverter.mpptRange.max) / 2;
  const optimalModulesPerString = Math.round(mpptMidpoint / vmpCorrected.stc);

  // Clamp to valid range
  const modulesPerString = Math.min(maxModulesPerString, Math.max(minModulesPerString, optimalModulesPerString));

  // String voltage check
  const stringVocMax = modulesPerString * vocCorrected.low;
  const stringVmpNominal = modulesPerString * vmpCorrected.stc;
  const stringVmpHigh = modulesPerString * vmpCorrected.high;

  // Number of strings needed
  const totalStrings = Math.ceil(panelCount / modulesPerString);

  // Number of inverters needed
  const dcCapacityW = targetDcCapacityKw * 1000;
  const numInverters = Math.ceil(dcCapacityW / inverter.maxDCInput);

  // Strings per inverter
  const stringsPerInverter = Math.ceil(totalStrings / numInverters);
  const totalStringInputs = numInverters * inverter.mpptTrackers * inverter.stringsPerMPPT;

  // DC/AC ratio
  const totalAcCapacityW = numInverters * inverter.ratedPowerAC;
  const dcAcRatio = dcCapacityW / totalAcCapacityW;

  // Actual panel count (may round up slightly to fill strings)
  const actualPanelCount = totalStrings * modulesPerString;
  const actualDcCapacityKw = (actualPanelCount * panel.wattage) / 1000;

  // Validation checks
  const warnings = [];
  if (stringVocMax > inverter.maxVdc) {
    warnings.push(`String Voc (${stringVocMax.toFixed(1)}V) exceeds inverter max Vdc (${inverter.maxVdc}V) at ${minTemp}°C`);
  }
  if (stringVmpHigh < inverter.mpptRange.min) {
    warnings.push(`String Vmp (${stringVmpHigh.toFixed(1)}V) falls below MPPT min (${inverter.mpptRange.min}V) at ${maxTemp}°C`);
  }
  if (dcAcRatio > 1.5) {
    warnings.push(`DC/AC ratio (${dcAcRatio.toFixed(2)}) is high; consider adding inverter capacity`);
  }
  if (totalStrings > totalStringInputs) {
    warnings.push(`Need ${totalStrings} strings but only ${totalStringInputs} string inputs available`);
  }

  return {
    inverter: {
      manufacturer: inverter.manufacturer,
      model: inverter.model,
      ratedPowerAC: inverter.ratedPowerAC,
      count: numInverters,
      totalAcCapacityKw: totalAcCapacityW / 1000
    },
    stringSizing: {
      modulesPerString,
      totalStrings,
      stringsPerInverter,
      totalStringInputsAvailable: totalStringInputs,
      minModulesPerString,
      maxModulesPerString,
      optimalModulesPerString
    },
    voltages: {
      stringVocMax: Math.round(stringVocMax * 10) / 10,
      stringVmpNominal: Math.round(stringVmpNominal * 10) / 10,
      stringVmpHot: Math.round(stringVmpHigh * 10) / 10,
      inverterMpptRange: inverter.mpptRange,
      inverterMaxVdc: inverter.maxVdc
    },
    capacity: {
      actualPanelCount,
      actualDcCapacityKw: Math.round(actualDcCapacityKw * 10) / 10,
      totalAcCapacityKw: totalAcCapacityW / 1000,
      dcAcRatio: Math.round(dcAcRatio * 100) / 100
    },
    warnings
  };
}

module.exports = { calculateInverterSizing };
