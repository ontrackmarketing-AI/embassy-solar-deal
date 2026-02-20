# Text Geometry and Extrusion in Three.js
> Category: 20 - Text and Typography | Difficulty: Intermediate | Three.js r170+

## Overview

TextGeometry is Three.js's built-in approach for creating 3D text as actual mesh geometry. Unlike SDF-based text rendering which produces flat, screen-space text, TextGeometry generates real polygonal meshes with depth, beveled edges, and full interaction with the scene's lighting, shadows, and physics. The text becomes a tangible 3D object that can be rotated, lit from any angle, and cast shadows.

This approach is ideal for hero text in 3D scenes, logos, titles, architectural signage, and any situation where text needs true depth and physical presence. The trade-off is higher polygon count and more complex geometry compared to SDF text, making it less suitable for large amounts of small text like data labels or paragraphs.

TextGeometry uses font files converted to a specific JSON format via tools like Facetype.js. The Three.js addons library provides both `FontLoader` for loading these fonts and `TextGeometry` for creating the extruded text shapes.

## Prerequisites

- Understanding of Three.js geometry and mesh creation
- Familiarity with materials (MeshStandardMaterial, MeshPhongMaterial)
- Basic knowledge of extrusion and bevel concepts
- Understanding of Three.js addon/example module imports

## Core Concepts

### Font Loading

Three.js TextGeometry requires fonts in a specific JSON format called typeface.json. The `FontLoader` class loads these files and returns a `Font` object that TextGeometry can use:

```javascript
import { FontLoader } from 'three/addons/loaders/FontLoader.js';

const fontLoader = new FontLoader();
fontLoader.load('/fonts/helvetiker_regular.typeface.json', (font) => {
  // font is ready to use with TextGeometry
  createText(font);
});
```

Three.js ships with several pre-built fonts in `examples/fonts/`:
- `helvetiker_regular.typeface.json`
- `helvetiker_bold.typeface.json`
- `optimer_regular.typeface.json`
- `optimer_bold.typeface.json`
- `gentilis_regular.typeface.json`
- `gentilis_bold.typeface.json`

### Converting Custom Fonts

To use custom fonts, convert `.ttf` or `.otf` files to the typeface.json format using one of these methods:

**Facetype.js (browser-based):**
Visit [https://gero3.github.io/facetype.js/](https://gero3.github.io/facetype.js/) and upload your font file. It outputs the JSON format Three.js expects.

**TTFLoader (direct TTF loading):**
Modern Three.js also provides `TTFLoader` which can load TTF files directly and convert them to Font objects at runtime:

```javascript
import { TTFLoader } from 'three/addons/loaders/TTFLoader.js';
import { Font } from 'three/addons/loaders/FontLoader.js';

const ttfLoader = new TTFLoader();
ttfLoader.load('/fonts/MyFont.ttf', (fontData) => {
  const font = new Font(fontData);
  createText(font);
});
```

### TextGeometry Parameters

The `TextGeometry` constructor takes a string and a parameters object:

```javascript
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';

const geometry = new TextGeometry('Hello World', {
  font: font,           // Required: Font object from FontLoader
  size: 1,              // Height of the text (default: 100)
  depth: 0.5,           // Extrusion depth / thickness (default: 50)
  curveSegments: 12,    // Points on text curves (default: 12)
  bevelEnabled: true,   // Enable bevel (default: false)
  bevelThickness: 0.03, // Bevel depth into text (default: 10)
  bevelSize: 0.02,      // Bevel distance from outline (default: 8)
  bevelOffset: 0,       // Offset from outline (default: 0)
  bevelSegments: 5      // Number of bevel segments (default: 3)
});
```

### Bevel Explained

The bevel creates a chamfered or rounded edge transition between the front face and side of the text:

- **`bevelThickness`** - How deep the bevel cuts into the extrusion depth. Higher values create more prominent bevels along the Z axis.
- **`bevelSize`** - How far the bevel extends outward from the original text outline on the XY plane. This makes the beveled text slightly larger than the unbeveled version.
- **`bevelSegments`** - How many geometric steps form the bevel curve. More segments produce smoother rounded bevels but increase polygon count.
- **`bevelOffset`** - Shifts the bevel inward (negative) or outward (positive) from the text outline.

### Centering Text

TextGeometry places text starting from the origin, extending to the right and up. To center it, compute the bounding box and translate:

```javascript
geometry.computeBoundingBox();
const box = geometry.boundingBox;
const centerX = (box.max.x - box.min.x) / 2;
const centerY = (box.max.y - box.min.y) / 2;
geometry.translate(-centerX, -centerY, 0);
```

Or use the simpler `center()` method:

```javascript
geometry.center();
```

### Text Along a Path

TextGeometry does not natively support text on paths, but you can achieve this by creating individual character geometries and placing them along a curve:

```javascript
import * as THREE from 'three';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';

function textAlongCurve(text, font, curve, options = {}) {
  const group = new THREE.Group();
  const { size = 0.5, depth = 0.1 } = options;
  let offset = 0;

  for (const char of text) {
    if (char === ' ') {
      offset += size * 0.5;
      continue;
    }

    const charGeo = new TextGeometry(char, {
      font,
      size,
      depth,
      curveSegments: 8,
      bevelEnabled: false
    });
    charGeo.computeBoundingBox();
    const charWidth = charGeo.boundingBox.max.x - charGeo.boundingBox.min.x;

    // Get position and tangent on curve
    const t = offset / curve.getLength();
    if (t > 1) break;

    const point = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t);
    const angle = Math.atan2(tangent.y, tangent.x);

    const charMesh = new THREE.Mesh(charGeo, options.material);
    charMesh.position.copy(point);
    charMesh.rotation.z = angle;
    group.add(charMesh);

    offset += charWidth + size * 0.05; // character width + small gap
  }

  return group;
}
```

## Complete Code Examples

### Example 1: 3D Title with Bevel and Lighting

```javascript
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';

// Scene setup
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x111111);
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 0, 5);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);

// Lighting
const ambientLight = new THREE.AmbientLight(0x404040, 0.5);
scene.add(ambientLight);

const directionalLight = new THREE.DirectionalLight(0xffffff, 2);
directionalLight.position.set(5, 5, 5);
directionalLight.castShadow = true;
scene.add(directionalLight);

const pointLight = new THREE.PointLight(0x00aaff, 3, 10);
pointLight.position.set(-2, 2, 3);
scene.add(pointLight);

// Floor to receive shadows
const floorGeo = new THREE.PlaneGeometry(20, 20);
const floorMat = new THREE.MeshStandardMaterial({ color: 0x222222 });
const floor = new THREE.Mesh(floorGeo, floorMat);
floor.receiveShadow = true;
floor.rotation.x = -Math.PI / 2;
floor.position.y = -1.5;
scene.add(floor);

// Load font and create text
const fontLoader = new FontLoader();
fontLoader.load(
  'https://threejs.org/examples/fonts/helvetiker_bold.typeface.json',
  (font) => {
    const textGeo = new TextGeometry('SOLAR', {
      font,
      size: 1,
      depth: 0.4,
      curveSegments: 16,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.04,
      bevelOffset: 0,
      bevelSegments: 8
    });

    textGeo.center();

    const textMat = new THREE.MeshStandardMaterial({
      color: 0x00cc66,
      metalness: 0.7,
      roughness: 0.15,
      envMapIntensity: 1.0
    });

    const textMesh = new THREE.Mesh(textGeo, textMat);
    textMesh.castShadow = true;
    textMesh.receiveShadow = true;
    scene.add(textMesh);
  }
);

// Animation loop
function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}
animate();
```

### Example 2: Multi-Line 3D Text Block

```javascript
import * as THREE from 'three';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';

function createMultiLineText(lines, font, options = {}) {
  const {
    size = 0.5,
    depth = 0.1,
    lineSpacing = 1.4,
    align = 'center',
    material = new THREE.MeshStandardMaterial({ color: 0xffffff })
  } = options;

  const group = new THREE.Group();
  const lineWidths = [];

  // First pass: create geometries and measure widths
  const meshes = lines.map((line, i) => {
    const geo = new TextGeometry(line, {
      font,
      size,
      depth,
      curveSegments: 12,
      bevelEnabled: true,
      bevelThickness: depth * 0.1,
      bevelSize: size * 0.02,
      bevelSegments: 3
    });

    geo.computeBoundingBox();
    const width = geo.boundingBox.max.x - geo.boundingBox.min.x;
    lineWidths.push(width);

    const mesh = new THREE.Mesh(geo, material);
    mesh.position.y = -i * size * lineSpacing;
    return mesh;
  });

  // Second pass: align horizontally
  const maxWidth = Math.max(...lineWidths);

  meshes.forEach((mesh, i) => {
    if (align === 'center') {
      mesh.position.x = -(lineWidths[i] / 2);
    } else if (align === 'right') {
      mesh.position.x = maxWidth - lineWidths[i];
    }
    group.add(mesh);
  });

  return group;
}

// Usage
const fontLoader = new FontLoader();
fontLoader.load('/fonts/helvetiker_regular.typeface.json', (font) => {
  const textBlock = createMultiLineText(
    ['Embassy Solar', 'Energy Solutions', '300kW System'],
    font,
    {
      size: 0.3,
      depth: 0.08,
      align: 'center',
      material: new THREE.MeshStandardMaterial({
        color: 0xffaa00,
        metalness: 0.5,
        roughness: 0.3
      })
    }
  );
  scene.add(textBlock);
});
```

### Example 3: Wireframe and Layered Text Effect

```javascript
import * as THREE from 'three';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';

const fontLoader = new FontLoader();
fontLoader.load('/fonts/helvetiker_bold.typeface.json', (font) => {
  const textString = 'POWER';

  // Solid inner text
  const solidGeo = new TextGeometry(textString, {
    font,
    size: 1.2,
    depth: 0.3,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 4,
    curveSegments: 12
  });
  solidGeo.center();

  const solidMat = new THREE.MeshStandardMaterial({
    color: 0x003399,
    metalness: 0.9,
    roughness: 0.1
  });
  const solidMesh = new THREE.Mesh(solidGeo, solidMat);
  scene.add(solidMesh);

  // Wireframe overlay (slightly larger)
  const wireGeo = new TextGeometry(textString, {
    font,
    size: 1.22,
    depth: 0.32,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 4,
    curveSegments: 12
  });
  wireGeo.center();

  const wireMat = new THREE.MeshBasicMaterial({
    color: 0x00ccff,
    wireframe: true,
    transparent: true,
    opacity: 0.3
  });
  const wireMesh = new THREE.Mesh(wireGeo, wireMat);
  scene.add(wireMesh);

  // Animate slow rotation
  function animate() {
    requestAnimationFrame(animate);
    solidMesh.rotation.y += 0.003;
    wireMesh.rotation.y += 0.003;
    renderer.render(scene, camera);
  }
  animate();
});
```

## Best Practices

1. **Use `center()` after creating TextGeometry.** Without centering, text starts at the origin and extends rightward, making it difficult to position predictably.

2. **Keep `curveSegments` and `bevelSegments` as low as acceptable.** Each segment adds polygons. Values of 8-12 for curves and 3-5 for bevels are usually sufficient for smooth appearance.

3. **Use TTFLoader for runtime font flexibility.** Rather than pre-converting fonts, load TTF files directly so designers can swap fonts without a build step.

4. **Cache loaded Font objects.** Font loading is async and the result is reusable. Store the Font in a variable or Map and reuse it for all text in the scene.

5. **Prefer SDF text (troika-three-text) for UI labels and paragraphs.** TextGeometry creates heavy geometry; reserve it for hero text and decorative 3D elements where depth matters.

6. **Compute normals if using custom geometry modifications.** After transforming or merging text geometries, call `geometry.computeVertexNormals()` to ensure correct lighting.

7. **Use `BufferGeometryUtils.mergeGeometries()` for static multi-word text.** Merging geometries reduces draw calls when the text will not change.

## Common Pitfalls

1. **Using incorrect font format.** FontLoader expects typeface.json format. Loading a raw .ttf or .otf file with FontLoader will fail silently. Use TTFLoader for native font files.

2. **Excessive polygon count.** A single word with high `curveSegments` (24+) and `bevelSegments` (10+) can easily produce 50,000+ triangles. This is overkill for most scenes.

3. **Not disposing geometry.** TextGeometry creates substantial GPU buffers. When changing text, always call `geometry.dispose()` on the old geometry before creating new geometry.

4. **Forgetting that bevel extends beyond the text outline.** `bevelSize` makes the text physically wider and taller than specified by `size`. Account for this in layout calculations.

5. **Using TextGeometry for dynamic text updates.** Each text change requires creating an entirely new geometry. For frequently changing text (counters, timers), use SDF text instead.

6. **Loading fonts from CDN without CORS.** Font JSON files loaded cross-origin must have proper CORS headers or the FontLoader will fail.

## Performance Considerations

- **TextGeometry is expensive to create.** The extrusion algorithm generates many triangles, especially with bevels. Create text geometry once and reuse it. Never create TextGeometry in the render loop.

- **Polygon count scales with text length and font complexity.** A 10-character word produces roughly 10x the geometry of a single character. Script fonts with many curves produce more polygons than geometric sans-serifs.

- **Use `mergeGeometries` for static text.** If your 3D text will not change, merge multiple TextGeometry instances into a single geometry to reduce draw calls.

- **Consider LOD (Level of Detail).** For text viewed from varying distances, create multiple versions with different `curveSegments` values and swap them based on camera distance.

- **Shadows on text geometry are expensive.** Each face of the extruded text is considered for shadow mapping. If shadows are not critical, disable `castShadow` on text meshes.

- **Approximate triangle count formula:** Characters * curveSegments * (2 + bevelSegments * 2) * depth_faces. A 5-character word with 12 curve segments and 5 bevel segments can produce ~3,000-5,000 triangles.

## References

- [Three.js TextGeometry Docs](https://threejs.org/docs/#examples/en/geometries/TextGeometry)
- [Three.js FontLoader Docs](https://threejs.org/docs/#examples/en/loaders/FontLoader)
- [Facetype.js Font Converter](https://gero3.github.io/facetype.js/)
- [Three.js Journey - 3D Text Lesson](https://threejs-journey.com/lessons/3d-text)
- [Create 3D Text with Custom Fonts (Akash Hamirwasia)](https://akashhamirwasia.com/blog/create-stunning-3D-text-with-custom-fonts-in-threejs/)
- [Three.js Built-in Fonts (GitHub)](https://github.com/mrdoob/three.js/tree/dev/examples/fonts)

## Related Topics

- [Troika Text](./troika-text.md) - SDF-based flat text rendering (better for UI text)
- [SDF Text Rendering](./sdf-text-rendering.md) - The SDF technique underlying flat text
- [Kinetic Typography](./kinetic-typography.md) - Animating 3D text geometry
- [Geometry and Meshes](../03-geometry-and-meshes/) - Geometry fundamentals for understanding extrusion
