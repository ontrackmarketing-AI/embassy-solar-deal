/**
 * Commercial Battery Storage Options
 * For optional energy storage pairing with 300kW solar installations
 */

const batteries = [
  {
    id: 'tesla-powerwall3',
    manufacturer: 'Tesla',
    model: 'Powerwall 3',
    capacityKwh: 13.5,
    powerKw: 11.5,
    price: 8500,
    warranty: 10,
    roundTripEfficiency: 0.895
  },
  {
    id: 'tesla-megapack',
    manufacturer: 'Tesla',
    model: 'Megapack',
    capacityKwh: 3916,
    powerKw: 1937,
    price: 1200000,
    warranty: 20,
    roundTripEfficiency: 0.935
  },
  {
    id: 'enphase-iq5p',
    manufacturer: 'Enphase',
    model: 'IQ Battery 5P',
    capacityKwh: 5,
    powerKw: 3.84,
    price: 4500,
    warranty: 15,
    roundTripEfficiency: 0.900
  }
];

module.exports = batteries;
