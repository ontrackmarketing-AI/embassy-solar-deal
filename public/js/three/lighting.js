/**
 * Lighting setup for 3D Saudi Embassy Visualization
 * Simulates DC-area sun position (~10AM June) at latitude 38.9
 */

import * as THREE from 'three';

export function createLighting(scene) {
  // Sun light (DirectionalLight)
  // DC latitude ~38.9, June ~10AM: sun is southeast, elevated ~55 degrees
  const sunLight = new THREE.DirectionalLight(0xfff8e7, 2.5);
  sunLight.position.set(120, 200, -80); // SE direction, high elevation
  sunLight.castShadow = true;

  // Shadow map configuration - high quality
  sunLight.shadow.mapSize.width = 4096;
  sunLight.shadow.mapSize.height = 4096;
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 600;
  sunLight.shadow.camera.left = -200;
  sunLight.shadow.camera.right = 200;
  sunLight.shadow.camera.top = 200;
  sunLight.shadow.camera.bottom = -200;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.02;

  scene.add(sunLight);

  // Ambient light - soft fill
  const ambientLight = new THREE.AmbientLight(0x404060, 0.4);
  scene.add(ambientLight);

  // Hemisphere light - sky/ground gradient
  const hemiLight = new THREE.HemisphereLight(
    0x87ceeb, // sky color (light blue)
    0x4a7c3f, // ground color (grass green)
    0.6
  );
  hemiLight.position.set(0, 200, 0);
  scene.add(hemiLight);

  // Subtle fill light from opposite side (bounce light)
  const fillLight = new THREE.DirectionalLight(0xc4d4ff, 0.3);
  fillLight.position.set(-100, 80, 100);
  fillLight.castShadow = false;
  scene.add(fillLight);

  return {
    sunLight,
    ambientLight,
    hemiLight,
    fillLight,
    // Method to update sun position for time-of-day simulation
    setSunAngle(hourAngle, elevation) {
      const r = 250;
      sunLight.position.set(
        r * Math.cos(elevation) * Math.sin(hourAngle),
        r * Math.sin(elevation),
        r * Math.cos(elevation) * Math.cos(hourAngle)
      );
    }
  };
}
