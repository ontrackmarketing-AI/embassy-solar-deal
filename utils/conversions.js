/**
 * Unit Conversion Utilities for Solar Engineering Calculations
 */

function sqftToSqm(sqft) {
  return sqft * 0.092903;
}

function sqmToSqft(sqm) {
  return sqm * 10.7639;
}

function wToKw(w) {
  return w / 1000;
}

function kwToW(kw) {
  return kw * 1000;
}

function kwToMw(kw) {
  return kw / 1000;
}

function celsiusToFahrenheit(c) {
  return c * 9 / 5 + 32;
}

function fahrenheitToCelsius(f) {
  return (f - 32) * 5 / 9;
}

function feetToMeters(ft) {
  return ft * 0.3048;
}

function metersToFeet(m) {
  return m / 0.3048;
}

function mmToFeet(mm) {
  return mm / 304.8;
}

function feetToMm(ft) {
  return ft * 304.8;
}

function kwhPerYearToKwhPerDay(kwh) {
  return kwh / 365;
}

module.exports = {
  sqftToSqm,
  sqmToSqft,
  wToKw,
  kwToW,
  kwToMw,
  celsiusToFahrenheit,
  fahrenheitToCelsius,
  feetToMeters,
  metersToFeet,
  mmToFeet,
  feetToMm,
  kwhPerYearToKwhPerDay
};
