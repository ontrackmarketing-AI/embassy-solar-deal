# Troika-Three-Text: High-Quality SDF Text for Three.js
> Category: 20 - Text and Typography | Difficulty: Intermediate | Three.js r170+

## Overview

Troika-three-text is the de facto standard library for rendering high-quality 2D text in Three.js scenes. Unlike TextGeometry which creates heavy 3D mesh geometry, troika-three-text uses Signed Distance Field (SDF) rendering to produce crisp, resolution-independent text that looks sharp at any zoom level and viewing angle.

The library parses `.ttf`, `.otf`, and `.woff` font files directly, generates SDF atlas textures on the fly in a web worker, and patches any Three.js material with the necessary shader code for SDF rendering. This means your text can benefit from all built-in material features including lighting, PBR, shadows, and fog without any extra work.

Troika handles complex typography features out of the box: proper kerning, ligature substitution, right-to-left and bidirectional layout, joined scripts like Arabic, and automatic fallback fonts for full Unicode coverage. It is used extensively in production applications including data visualization dashboards, VR/AR experiences, and interactive 3D interfaces.

## Prerequisites

- Solid understanding of Three.js scene graph (Scene, Camera, Renderer)
- Familiarity with Three.js materials (MeshBasicMaterial, MeshStandardMaterial, etc.)
- Basic knowledge of ES module imports and npm package management
- Understanding of coordinate systems in 3D space

## Core Concepts

### Installation and Basic Setup

Install the package via npm:

```bash
npm install troika-three-text
```

The core export is the `Text` class, which extends `Object3D` and can be added directly to your scene:

```javascript
import { Text } from 'troika-three-text';

const text = new Text();
text.text = 'Hello Three.js!';
text.fontSize = 0.5;
text.color = 0xffffff;
text.anchorX = 'center';
text.anchorY = 'middle';
text.sync(); // Triggers async layout and SDF generation
scene.add(text);
```

### Font Loading

Troika loads fonts asynchronously. You can use any `.ttf`, `.otf`, or `.woff` file by specifying the `font` property with a URL:

```javascript
text.font = '/fonts/Roboto-Regular.ttf';
```

If no font is specified, troika uses a built-in default font (Roboto). The font file is fetched once and cached. Glyph SDF textures are generated on demand as new characters appear, all in a web worker so the main thread remains unblocked.

### Text Layout Properties

Troika provides extensive control over text layout:

- **`text`** - The string content to render
- **`fontSize`** - Size in world units (default: 0.1)
- **`maxWidth`** - Maximum width before wrapping (in world units)
- **`lineHeight`** - Line height multiplier (default: 'normal')
- **`letterSpacing`** - Extra spacing between characters (in ems)
- **`textAlign`** - Horizontal alignment: 'left', 'center', 'right', 'justify'
- **`anchorX`** - Horizontal anchor: 'left', 'center', 'right', or a percentage
- **`anchorY`** - Vertical anchor: 'top', 'top-baseline', 'middle', 'bottom-baseline', 'bottom'
- **`direction`** - Text direction: 'auto', 'ltr', 'rtl'
- **`whiteSpace`** - Whitespace handling: 'normal', 'nowrap'
- **`overflowWrap`** - Word breaking: 'normal', 'break-word'

### Styling and Effects

```javascript
// Outline/stroke effects
text.outlineWidth = '5%';       // Percentage of fontSize or world units
text.outlineColor = 0x000000;
text.outlineOpacity = 1;
text.outlineBlur = '10%';
text.outlineOffsetX = 0;
text.outlineOffsetY = 0;

// Fill styling
text.fillOpacity = 1;
text.strokeWidth = 0;
text.strokeColor = 0x000000;
text.strokeOpacity = 1;
```

### Curved Text

The `curveRadius` property bends text along a cylinder, which is useful for labels on curved surfaces or artistic effects:

```javascript
text.curveRadius = 5;  // Positive = text curves away from viewer
                       // Negative = text curves toward viewer
```

### Custom Materials

Troika patches any Three.js material to support SDF rendering. You can use this to apply lighting, environment maps, or custom shader effects to your text:

```javascript
import { MeshStandardMaterial } from 'three';

text.material = new MeshStandardMaterial({
  metalness: 0.8,
  roughness: 0.2,
  envMap: environmentTexture
});
```

### Billboard Text

To make text always face the camera (billboard behavior), you do not need a special troika feature. Use the standard Three.js approach on the Text object:

```javascript
// In your animation loop
text.quaternion.copy(camera.quaternion);
```

Or, for a more efficient approach, parent the text to a group and rotate that group.

### Sync Callback

The `sync()` method triggers asynchronous layout. You can pass a callback to execute code after layout completes:

```javascript
text.sync(() => {
  // Text has been laid out and SDF textures generated
  const { x, y } = text.textRenderInfo.blockBounds;
  console.log('Text bounding box:', x, y);
});
```

## Complete Code Examples

### Example 1: Basic Text with Outline

```javascript
import * as THREE from 'three';
import { Text } from 'troika-three-text';

// Scene setup
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.z = 5;
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// Create text with outline
const title = new Text();
title.text = 'Solar Energy Dashboard';
title.fontSize = 0.4;
title.font = '/fonts/Inter-Bold.woff';
title.color = 0x00ff88;
title.outlineWidth = 0.02;
title.outlineColor = 0x004422;
title.anchorX = 'center';
title.anchorY = 'middle';
title.position.set(0, 1.5, 0);
title.sync();
scene.add(title);

// Create subtitle
const subtitle = new Text();
subtitle.text = 'Real-time monitoring and analytics';
subtitle.fontSize = 0.15;
subtitle.color = 0xaaaaaa;
subtitle.anchorX = 'center';
subtitle.anchorY = 'middle';
subtitle.position.set(0, 1.0, 0);
subtitle.sync();
scene.add(subtitle);

function animate() {
  requestAnimationFrame(animate);
  renderer.render(scene, camera);
}
animate();
```

### Example 2: Curved Label Ring

```javascript
import * as THREE from 'three';
import { Text } from 'troika-three-text';

function createCurvedLabel(labelText, angle, radius, scene) {
  const text = new Text();
  text.text = labelText;
  text.fontSize = 0.12;
  text.color = 0xffffff;
  text.anchorX = 'center';
  text.anchorY = 'middle';
  text.curveRadius = radius;

  // Position around a circle
  const x = Math.cos(angle) * radius;
  const z = Math.sin(angle) * radius;
  text.position.set(x, 0, z);
  text.rotation.y = -angle + Math.PI / 2;

  text.sync();
  scene.add(text);
  return text;
}

// Create labels around a ring
const labels = ['North', 'East', 'South', 'West'];
labels.forEach((label, i) => {
  const angle = (i / labels.length) * Math.PI * 2;
  createCurvedLabel(label, angle, 3, scene);
});
```

### Example 3: Dynamic Updating Text (Data Counter)

```javascript
import * as THREE from 'three';
import { Text } from 'troika-three-text';

const counterText = new Text();
counterText.text = '0 kWh';
counterText.fontSize = 0.6;
counterText.font = '/fonts/RobotoMono-Bold.ttf';
counterText.color = 0x00ccff;
counterText.outlineWidth = '3%';
counterText.outlineColor = 0x003344;
counterText.outlineBlur = '8%';
counterText.anchorX = 'center';
counterText.anchorY = 'middle';
counterText.sync();
scene.add(counterText);

// Animate counter
let value = 0;
const targetValue = 365000;
const duration = 3000;
const startTime = performance.now();

function updateCounter(now) {
  const elapsed = now - startTime;
  const progress = Math.min(elapsed / duration, 1);
  // Ease out cubic
  const eased = 1 - Math.pow(1 - progress, 3);
  value = Math.round(eased * targetValue);

  counterText.text = `${value.toLocaleString()} kWh`;
  counterText.sync();

  if (progress < 1) {
    requestAnimationFrame(updateCounter);
  }
}
requestAnimationFrame(updateCounter);
```

## Best Practices

1. **Call `sync()` after property changes.** Properties are not applied until you call `sync()`. Batch multiple property changes before a single `sync()` call for efficiency.

2. **Reuse Text instances.** Updating an existing Text object's `text` property is far cheaper than creating and disposing new instances. This is critical for real-time data displays.

3. **Pre-load fonts.** Use `preloadFont` from troika to load fonts before they are needed, preventing a flash of unstyled text:
   ```javascript
   import { preloadFont } from 'troika-three-text';
   preloadFont({ font: '/fonts/Inter-Bold.woff', characters: 'abcdefghijklmnopqrstuvwxyz0123456789' });
   ```

4. **Use `anchorX` and `anchorY` for alignment.** These are more reliable than manually calculating text width and adjusting position.

5. **Set `maxWidth` for paragraph text.** Without it, text will extend infinitely in one line.

6. **Use percentage units for outline.** Values like `'5%'` for `outlineWidth` scale proportionally with `fontSize`, keeping the visual proportions consistent across different text sizes.

7. **Dispose text properly.** Call `text.dispose()` when removing text from the scene to free up GPU resources (SDF textures and geometry).

## Common Pitfalls

1. **Forgetting to call `sync()`.** This is the most common mistake. Text will not appear or update without it.

2. **Setting `fontSize` too large or too small.** Since `fontSize` is in world units, a value of `1` means the text is 1 unit tall. In a scene where a cube is 1 unit, the text would be the same height as the cube. Adjust relative to your scene scale.

3. **Mixing up `anchorX`/`anchorY` with `textAlign`.** `textAlign` controls how lines align within the text block. `anchorX`/`anchorY` control where the text block is positioned relative to its origin point.

4. **Not handling the async nature of `sync()`.** If you need the bounding box or text metrics immediately after changing text, use the callback form of `sync()`.

5. **Loading too many different fonts.** Each font generates its own SDF atlas texture. Loading 10+ fonts will consume significant GPU memory.

6. **Using troika for truly 3D extruded text.** Troika renders flat 2D text with SDF. For extruded 3D text with depth, use TextGeometry instead.

## Performance Considerations

- **Initial SDF generation has a one-time cost.** The first time a glyph is rendered, its SDF must be computed. This is GPU-accelerated when possible (WebGL compute) and falls back to a web worker. After generation, glyphs are cached in the atlas.

- **Text updates are cheap after first render.** Changing the `text` string and calling `sync()` only re-layouts the glyphs; it does not regenerate SDFs for already-seen characters.

- **Troika batches rendering efficiently.** Multiple Text instances sharing the same font and material can be rendered in fewer draw calls than you might expect.

- **Consider `gpuAccelerateSDF` option.** Enabled by default, this uses a WebGL shader to generate SDFs much faster than the CPU fallback. Disable only if you encounter compatibility issues on specific hardware.

- **For very large amounts of text (1000+ labels)**, consider using InstancedMesh with a custom SDF shader instead of individual Text objects.

## References

- [Troika-three-text Official Docs](https://protectwise.github.io/troika/troika-three-text/)
- [Troika GitHub Repository](https://github.com/protectwise/troika/tree/main/packages/troika-three-text)
- [troika-three-text on npm](https://www.npmjs.com/package/troika-three-text)
- [Troika Performance Guide](https://protectwise.github.io/troika/troika-3d/performance/)
- [Three.js Resources - Troika Text](https://threejsresources.com/tool/troika-three-text)

## Related Topics

- [SDF Text Rendering](./sdf-text-rendering.md) - Deep dive into the SDF technique that powers troika
- [Text Geometry and Extrusion](./text-geometry-and-extrusion.md) - Alternative approach for 3D extruded text
- [Kinetic Typography](./kinetic-typography.md) - Animating text for creative effects
