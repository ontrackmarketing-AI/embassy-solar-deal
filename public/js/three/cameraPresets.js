/**
 * Camera presets for 3D UAE Embassy Visualization
 * 6 views with smooth animated transitions via OrbitControls
 * Calibrated for Roofr-measured cruciform (bounding box ~180x125, center ~73,44)
 */

import * as THREE from 'three';

// Building centroid (center of main cruciform, excluding auxiliary)
const CENTER = { x: 73, y: 22, z: 44 };

export const PRESETS = {
  aerial: {
    label: 'Aerial View',
    icon: 'fa-helicopter',
    position: new THREE.Vector3(73, 300, 44),
    target: new THREE.Vector3(CENTER.x, 0, CENTER.z),
    description: 'Bird\'s eye overview'
  },
  isometric: {
    label: 'Isometric',
    icon: 'fa-cube',
    position: new THREE.Vector3(250, 200, -50),
    target: new THREE.Vector3(CENTER.x, 10, CENTER.z),
    description: '3/4 presentation angle'
  },
  streetEast: {
    label: 'Street East',
    icon: 'fa-road',
    position: new THREE.Vector3(280, 40, 40),
    target: new THREE.Vector3(CENTER.x, 25, CENTER.z),
    description: 'View from International Court'
  },
  streetSouth: {
    label: 'Street South',
    icon: 'fa-road',
    position: new THREE.Vector3(73, 35, -130),
    target: new THREE.Vector3(CENTER.x, 20, 30),
    description: 'View from approach road'
  },
  domeCloseup: {
    label: 'Dome Detail',
    icon: 'fa-mosque',
    position: new THREE.Vector3(110, 80, 20),
    target: new THREE.Vector3(66, 55, 43),
    description: 'Main dome with panels'
  },
  roofLevel: {
    label: 'Roof Level',
    icon: 'fa-solar-panel',
    position: new THREE.Vector3(10, 55, 10),
    target: new THREE.Vector3(80, 45, 50),
    description: 'Panel-level walkthrough'
  }
};

export function animateCamera(camera, controls, preset, duration = 1200) {
  return new Promise((resolve) => {
    const startPos = camera.position.clone();
    const startTarget = controls.target.clone();
    const endPos = preset.position.clone();
    const endTarget = preset.target.clone();
    const startTime = performance.now();

    function update() {
      const elapsed = performance.now() - startTime;
      const t = Math.min(elapsed / duration, 1);
      const ease = t < 0.5
        ? 4 * t * t * t
        : 1 - Math.pow(-2 * t + 2, 3) / 2;

      camera.position.lerpVectors(startPos, endPos, ease);
      controls.target.lerpVectors(startTarget, endTarget, ease);
      controls.update();

      if (t < 1) {
        requestAnimationFrame(update);
      } else {
        resolve();
      }
    }
    update();
  });
}
