/**
 * Commercial Solar Panel Specifications
 * Real equipment data for 300kW+ commercial installations
 * All dimensions in mm, weights in kg, voltages in V, currents in A
 */

const panels = [
  {
    id: 'rec-580aa',
    manufacturer: 'REC',
    model: 'Alpha 72 Series',
    modelNumber: 'REC-580AA',
    wattage: 580,
    efficiency: 0.216,
    dimensions: { length: 2384, width: 1096 },
    voc: 51.2,
    isc: 14.29,
    vmp: 43.2,
    imp: 13.43,
    tempCoeffVoc: -0.0026,
    weight: 32.5,
    warranty: 25,
    degradation: { firstYear: 0.02, annual: 0.005 },
    pricePerWatt: 0.32
  },
  {
    id: 'cs7l-595ms',
    manufacturer: 'Canadian Solar',
    model: 'HiKu7',
    modelNumber: 'CS7L-595MS',
    wattage: 595,
    efficiency: 0.220,
    dimensions: { length: 2384, width: 1303 },
    voc: 52.1,
    isc: 14.48,
    vmp: 43.8,
    imp: 13.58,
    tempCoeffVoc: -0.0026,
    weight: 34.4,
    warranty: 25,
    degradation: { firstYear: 0.02, annual: 0.005 },
    pricePerWatt: 0.30
  },
  {
    id: 'lr5-72hgd-570',
    manufacturer: 'LONGi',
    model: 'Hi-MO 7',
    modelNumber: 'LR5-72HGD-570',
    wattage: 570,
    efficiency: 0.223,
    dimensions: { length: 2278, width: 1134 },
    voc: 50.8,
    isc: 14.18,
    vmp: 42.8,
    imp: 13.32,
    tempCoeffVoc: -0.0025,
    weight: 30.7,
    warranty: 25,
    degradation: { firstYear: 0.02, annual: 0.005 },
    pricePerWatt: 0.28
  },
  {
    id: 'tsm-deg21c20',
    manufacturer: 'Trina Solar',
    model: 'Vertex S+',
    modelNumber: 'TSM-DEG21C.20',
    wattage: 585,
    efficiency: 0.218,
    dimensions: { length: 2384, width: 1134 },
    voc: 51.5,
    isc: 14.35,
    vmp: 43.5,
    imp: 13.45,
    tempCoeffVoc: -0.0026,
    weight: 31.8,
    warranty: 25,
    degradation: { firstYear: 0.02, annual: 0.005 },
    pricePerWatt: 0.29
  },
  {
    id: 'jam72d42-580',
    manufacturer: 'JA Solar',
    model: 'DeepBlue 4.0',
    modelNumber: 'JAM72D42-580',
    wattage: 580,
    efficiency: 0.224,
    dimensions: { length: 2278, width: 1134 },
    voc: 51.0,
    isc: 14.31,
    vmp: 43.0,
    imp: 13.49,
    tempCoeffVoc: -0.0025,
    weight: 31.2,
    warranty: 25,
    degradation: { firstYear: 0.02, annual: 0.005 },
    pricePerWatt: 0.35
  }
];

module.exports = panels;
