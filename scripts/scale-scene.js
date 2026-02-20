/**
 * Scale the UAE Embassy scene JSON along the X axis (east-west)
 * to make the building more rectangular, matching the reference image.
 *
 * Current ratio: 146 E-W / 125 N-S = 1.17:1
 * Target ratio: ~1.5:1 → scale X by 1.3 → 190 / 125 = 1.52:1
 */
const fs = require('fs');
const path = require('path');

const SCALE_X = 1.3;
const inputPath = path.join(__dirname, '..', 'data', 'uaeEmbassyScene.json');
const outputPath = inputPath; // overwrite

const scene = JSON.parse(fs.readFileSync(inputPath, 'utf8'));

scene.objects.forEach(obj => {
  // Scale X position
  if (obj.position) {
    obj.position[0] = Math.round(obj.position[0] * SCALE_X * 100) / 100;
  }

  if (obj.dimensions) {
    // Scale width (E-W dimension) for boxes and planes
    if (obj.dimensions.width !== undefined && obj.type !== 'cylinder' && obj.type !== 'sphere' && obj.type !== 'cone') {
      // For partition walls that run N-S (width = 1.2, thin), don't scale width
      if (obj.dimensions.width <= 1.5 && obj.type === 'box' && obj.id && obj.id.startsWith('part-')) {
        // This is a thin N-S partition wall - don't scale width
      } else {
        obj.dimensions.width = Math.round(obj.dimensions.width * SCALE_X * 100) / 100;
      }
    }
    // Scale radiusTop/radiusBottom for cylinders that are part of the building (domes)
    // Don't scale dome radii - they should stay circular
    // Don't scale tree trunk radii either
  }
});

// Scale camera
if (scene.camera) {
  if (scene.camera.position) {
    scene.camera.position[0] = Math.round(scene.camera.position[0] * SCALE_X * 100) / 100;
  }
  if (scene.camera.target) {
    scene.camera.target[0] = Math.round(scene.camera.target[0] * SCALE_X * 100) / 100;
  }
}

// Scale light positions
if (scene.lights) {
  scene.lights.forEach(light => {
    if (light.position) {
      light.position[0] = Math.round(light.position[0] * SCALE_X * 100) / 100;
    }
  });
}

fs.writeFileSync(outputPath, JSON.stringify(scene, null, 2));

// Verify
const verify = JSON.parse(fs.readFileSync(outputPath, 'utf8'));
console.log('Objects:', verify.objects.length);
console.log('Camera:', JSON.stringify(verify.camera));

// Calculate new bounding box
let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
verify.objects.forEach(obj => {
  if (obj.position && obj.id && obj.id.startsWith('sect-')) {
    const hw = (obj.dimensions?.width || 0) / 2;
    const hd = (obj.dimensions?.depth || 0) / 2;
    minX = Math.min(minX, obj.position[0] - hw);
    maxX = Math.max(maxX, obj.position[0] + hw);
    minZ = Math.min(minZ, obj.position[2] - hd);
    maxZ = Math.max(maxZ, obj.position[2] + hd);
  }
});
const ew = Math.round(maxX - minX);
const ns = Math.round(maxZ - minZ);
console.log(`Building E-W: ${ew} ft, N-S: ${ns} ft, Ratio: ${(ew/ns).toFixed(2)}:1`);
