/**
 * Camera presets for 3D Saudi Embassy Visualization
 * 6 views with smooth animated transitions via OrbitControls
 */

import * as THREE from 'three';

// Building center approximation (feet coords)
const CENTER = { x: 80, y: 22, z: 90 };

export const PRESETS = {
  aerial: {
    label: 'Aerial View',
    icon: 'fa-helicopter',
    position: new THREE.Vector3(80, 280, -60),
    target: new THREE.Vector3(CENTER.x, 0, CENTER.z),
    description: 'Bird\'s eye overview'
  },
  isometric: {
    label: 'Isometric',
    icon: 'fa-cube',
    position: new THREE.Vector3(280, 200, -80),
    target: new THREE.Vector3(CENTER.x, 10, CENTER.z),
    description: '3/4 presentation angle'
  },
  streetEast: {
    label: 'Street East',
    icon: 'fa-road',
    position: new THREE.Vector3(300, 40, 60),
    target: new THREE.Vector3(CENTER.x, 25, CENTER.z),
    description: 'View from International Court'
  },
  streetSouth: {
    label: 'Street South',
    icon: 'fa-road',
    position: new THREE.Vector3(90, 35, -120),
    target: new THREE.Vector3(CENTER.x, 20, CENTER.z * 0.5),
    description: 'View from New Hampshire Ave'
  },
  domeCloseup: {
    label: 'Dome Detail',
    icon: 'fa-mosque',
    position: new THREE.Vector3(130, 75, 10),
    target: new THREE.Vector3(90, 50, 42),
    description: 'Main dome with panels'
  },
  roofLevel: {
    label: 'Roof Level',
    icon: 'fa-solar-panel',
    position: new THREE.Vector3(20, 55, 20),
    target: new THREE.Vector3(100, 45, 80),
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
      // Smooth ease-in-out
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
