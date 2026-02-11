/**
 * Commercial String Inverter Specifications
 * Sized for 300kW commercial solar installations
 * All power values in watts, voltages in V
 */

const inverters = [
  {
    id: 'sma-stp-110-60',
    manufacturer: 'SMA',
    model: 'Sunny Tripower CORE2',
    modelNumber: 'STP 110-60',
    ratedPowerAC: 110000,
    maxDCInput: 150000,
    mpptRange: { min: 500, max: 800 },
    maxVdc: 1000,
    mpptTrackers: 3,
    stringsPerMPPT: 6,
    efficiency: 0.985,
    weight: 82,
    price: 12000
  },
  {
    id: 'sma-stp-125-us-41',
    manufacturer: 'SMA',
    model: 'Sunny Tripower X',
    modelNumber: 'STP-125-US-41',
    ratedPowerAC: 125000,
    maxDCInput: 166000,
    mpptRange: { min: 500, max: 800 },
    maxVdc: 1000,
    mpptTrackers: 4,
    stringsPerMPPT: 5,
    efficiency: 0.986,
    weight: 88,
    price: 14500
  },
  {
    id: 'solaredge-se100kus',
    manufacturer: 'SolarEdge',
    model: 'SE100KUS',
    modelNumber: 'SE100KUS',
    ratedPowerAC: 100000,
    maxDCInput: 135000,
    mpptRange: { min: 500, max: 850 },
    maxVdc: 1000,
    mpptTrackers: 1,
    stringsPerMPPT: 99,
    efficiency: 0.990,
    weight: 92,
    price: 16000
  },
  {
    id: 'fronius-tauro-100',
    manufacturer: 'Fronius',
    model: 'Tauro ECO 100-3-D',
    modelNumber: 'Tauro ECO 100-3-D',
    ratedPowerAC: 100000,
    maxDCInput: 135000,
    mpptRange: { min: 500, max: 800 },
    maxVdc: 1000,
    mpptTrackers: 3,
    stringsPerMPPT: 6,
    efficiency: 0.984,
    weight: 75,
    price: 11500
  }
];

module.exports = inverters;
