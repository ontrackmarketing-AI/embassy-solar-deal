# UV Mapping and Atlasing
> Category: 07 - Textures and UV Mapping | Difficulty: Intermediate | Three.js r170+

## Overview

UV mapping is the process of defining how a 2D texture wraps onto a 3D surface. The letters U and V represent the horizontal and vertical axes of the 2D texture space, analogous to X and Y in screen space but distinct to avoid confusion with 3D spatial coordinates. UV coordinates range from 0 to 1, where (0, 0) is the bottom-left corner and (1, 1) is the top-right corner of the texture.

In Three.js, UV coordinates are stored as a buffer attribute on the geometry and determine which part of a texture appears on each triangle of the mesh. Understanding UV mapping is essential for correctly applying textures, creating texture atlases, implementing texture animation, and manipulating how textures appear at runtime.

Texture atlasing -- combining multiple textures into a single larger image -- is a critical optimization technique that reduces draw calls and state changes, improving rendering performance significantly.

## Prerequisites

- Understanding of Three.js BufferGeometry and buffer attributes
- Familiarity with texture loading and basic material setup
- Basic knowledge of how triangles and vertices define a mesh
- Understanding of texture wrapping modes (repeat, clamp)

## Core Concepts

### UV Coordinates Explained

Every vertex in a mesh has an associated UV coordinate that maps it to a position on the texture. When a triangle is rasterized, the GPU interpolates the UV coordinates across its surface to determine which texel (texture pixel) to sample for each fragment.

```javascript
import * as THREE from 'three';

// UV coordinates for a simple quad (two triangles)
// Triangle 1: bottom-left, bottom-right, top-left
// Triangle 2: bottom-right, top-right, top-left
const uvs = new Float32Array([
  0, 0,   // vertex 0: bottom-left of texture
  1, 0,   // vertex 1: bottom-right of texture
  0, 1,   // vertex 2: top-left of texture
  1, 1,   // vertex 3: top-right of texture
]);

const geometry = new THREE.BufferGeometry();
// ... set position attribute ...
geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
```

Built-in geometries (BoxGeometry, SphereGeometry, PlaneGeometry, etc.) come with pre-calculated UV coordinates. Custom geometries or imported models may need UV adjustment.

### Texture Repeat, Offset, and Rotation

Three.js provides properties on the Texture object to transform UV coordinates at render time without modifying the geometry's UV attribute:

```javascript
const texture = new THREE.TextureLoader().load('brick.jpg');

// Repeat: tile the texture
texture.wrapS = THREE.RepeatWrapping;  // Required for repeat to work
texture.wrapT = THREE.RepeatWrapping;
texture.repeat.set(4, 4);  // Tile 4x4 across the surface

// Offset: shift the texture origin
texture.offset.set(0.5, 0.25);  // Shift right by 50%, up by 25%

// Rotation: rotate the texture around the center
texture.center.set(0.5, 0.5);   // Set rotation pivot to texture center
texture.rotation = Math.PI / 4;  // 45 degrees

// Combined: these transform UVs before sampling
// Internally, Three.js builds a 3x3 UV transformation matrix from these values
```

**Wrapping modes:**
- `THREE.RepeatWrapping`: Texture repeats in both directions. UV values > 1 or < 0 wrap around.
- `THREE.ClampToEdgeWrapping` (default): UV values are clamped to [0, 1]. Edge pixels stretch.
- `THREE.MirroredRepeatWrapping`: Texture alternates between normal and mirrored on each repeat.

```javascript
// Animated texture scrolling
function animate() {
  requestAnimationFrame(animate);
  texture.offset.x += 0.001;  // Scroll horizontally
  renderer.render(scene, camera);
}
```

### UV Unwrapping Concepts

UV unwrapping is the process of flattening a 3D surface into 2D space to create a texture mapping. Think of it like cutting a cardboard box open and laying it flat.

**Common unwrapping methods:**
- **Planar projection**: Projects UVs from a flat plane. Good for flat surfaces.
- **Cylindrical projection**: Wraps UVs around a cylinder. Good for bottles, tree trunks.
- **Spherical projection**: Wraps UVs around a sphere. Good for planets, eyeballs.
- **Box projection**: Projects from 6 sides. Good for buildings, boxes.
- **Automatic unwrap**: Cuts seams automatically. Used for complex organic shapes.

Three.js built-in geometries use standard projections:

```javascript
// PlaneGeometry: Planar UV (0,0) to (1,1)
const plane = new THREE.PlaneGeometry(4, 4);

// SphereGeometry: Spherical UV projection
const sphere = new THREE.SphereGeometry(1, 32, 32);

// CylinderGeometry: Cylindrical UV for the body, planar for caps
const cylinder = new THREE.CylinderGeometry(1, 1, 2, 32);

// BoxGeometry: Each face gets full 0-1 UV range
const box = new THREE.BoxGeometry(1, 1, 1);
```

### Custom UV Manipulation

You can modify UV coordinates directly on the geometry to change how textures map:

```javascript
import * as THREE from 'three';

const geometry = new THREE.PlaneGeometry(4, 4);
const uvAttribute = geometry.attributes.uv;

// Scale UVs to show only a portion of the texture
for (let i = 0; i < uvAttribute.count; i++) {
  let u = uvAttribute.getX(i);
  let v = uvAttribute.getY(i);

  // Map to a sub-region: x=[0.25, 0.75], y=[0.25, 0.75]
  u = 0.25 + u * 0.5;
  v = 0.25 + v * 0.5;

  uvAttribute.setXY(i, u, v);
}
uvAttribute.needsUpdate = true;
```

### Multi-UV Channels (UV1 and UV2)

Three.js supports two UV channels: `uv` (UV1) and `uv2` (UV2). UV1 is used for most texture maps (color, normal, roughness, etc.). UV2 is specifically required for `aoMap` and `lightMap`.

```javascript
const geometry = new THREE.BufferGeometry();

// UV1: Standard texture mapping (overlapping allowed for tiling)
geometry.setAttribute('uv', new THREE.BufferAttribute(uv1Data, 2));

// UV2: For AO/light maps (typically non-overlapping unwrap)
geometry.setAttribute('uv2', new THREE.BufferAttribute(uv2Data, 2));

// Shortcut: copy UV1 to UV2 when they share the same layout
geometry.setAttribute('uv2',
  new THREE.BufferAttribute(geometry.attributes.uv.array, 2)
);
```

The distinction exists because lightmaps and AO maps require non-overlapping UVs (every part of the surface has a unique UV location), while standard texture UVs can overlap for tiling and mirroring.

### Texture Atlasing

A texture atlas combines multiple textures into a single larger image. Instead of switching textures between draw calls, all objects sample from different regions of the same atlas texture. This reduces draw calls and GPU state changes.

```javascript
import * as THREE from 'three';

// Assume we have a 2048x2048 atlas with 4 textures in a 2x2 grid
// Each sub-texture occupies a 1024x1024 region
const atlas = new THREE.TextureLoader().load('atlas.png');
atlas.colorSpace = THREE.SRGBColorSpace;
atlas.minFilter = THREE.LinearMipmapLinearFilter;

// Atlas regions (in UV space: 0-1)
const regions = {
  grass:  { u: 0.0,  v: 0.5, w: 0.5, h: 0.5 },  // top-left
  stone:  { u: 0.5,  v: 0.5, w: 0.5, h: 0.5 },  // top-right
  dirt:   { u: 0.0,  v: 0.0, w: 0.5, h: 0.5 },  // bottom-left
  sand:   { u: 0.5,  v: 0.0, w: 0.5, h: 0.5 },  // bottom-right
};

/**
 * Remap UVs of a geometry to a specific region of the atlas
 */
function remapUVsToAtlasRegion(geometry, region) {
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const u = region.u + uv.getX(i) * region.w;
    const v = region.v + uv.getY(i) * region.h;
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;
}

// Share one material across all meshes
const atlasMaterial = new THREE.MeshStandardMaterial({
  map: atlas,
  roughness: 0.8
});

// Create meshes pointing to different atlas regions
const grassMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), atlasMaterial);
remapUVsToAtlasRegion(grassMesh.geometry, regions.grass);

const stoneMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), atlasMaterial);
remapUVsToAtlasRegion(stoneMesh.geometry, regions.stone);
stoneMesh.position.x = 3;

scene.add(grassMesh, stoneMesh);
```

## Complete Code Examples

### Example 1: Interactive UV Editor

```javascript
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x222222);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 2, 4);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);

// Create a checkerboard texture for UV visualization
const canvas = document.createElement('canvas');
canvas.width = canvas.height = 256;
const ctx = canvas.getContext('2d');
const tileSize = 32;
for (let y = 0; y < 256; y += tileSize) {
  for (let x = 0; x < 256; x += tileSize) {
    ctx.fillStyle = ((x + y) / tileSize) % 2 === 0 ? '#ffffff' : '#888888';
    ctx.fillRect(x, y, tileSize, tileSize);
  }
}
// Add UV grid labels
ctx.fillStyle = '#ff0000';
ctx.font = '16px monospace';
ctx.fillText('(0,1)', 4, 20);
ctx.fillText('(1,1)', 200, 20);
ctx.fillText('(0,0)', 4, 252);
ctx.fillText('(1,0)', 200, 252);

const checkerTexture = new THREE.CanvasTexture(canvas);

const material = new THREE.MeshBasicMaterial({
  map: checkerTexture,
  side: THREE.DoubleSide
});

// Demonstrate UV transforms
const params = { repeatX: 1, repeatY: 1, offsetX: 0, offsetY: 0, rotation: 0 };

const geometry = new THREE.PlaneGeometry(3, 3);
const mesh = new THREE.Mesh(geometry, material);
scene.add(mesh);

// Lighting
scene.add(new THREE.AmbientLight(0xffffff, 1));

function updateTexture() {
  checkerTexture.wrapS = THREE.RepeatWrapping;
  checkerTexture.wrapT = THREE.RepeatWrapping;
  checkerTexture.repeat.set(params.repeatX, params.repeatY);
  checkerTexture.offset.set(params.offsetX, params.offsetY);
  checkerTexture.center.set(0.5, 0.5);
  checkerTexture.rotation = params.rotation;
}

// Keyboard controls for UV manipulation
window.addEventListener('keydown', (e) => {
  switch (e.key) {
    case 'ArrowRight': params.offsetX += 0.1; break;
    case 'ArrowLeft': params.offsetX -= 0.1; break;
    case 'ArrowUp': params.offsetY += 0.1; break;
    case 'ArrowDown': params.offsetY -= 0.1; break;
    case '+': params.repeatX += 1; params.repeatY += 1; break;
    case '-': params.repeatX = Math.max(1, params.repeatX - 1);
              params.repeatY = Math.max(1, params.repeatY - 1); break;
    case 'r': params.rotation += Math.PI / 8; break;
  }
  updateTexture();
});

function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}
animate();
```

### Example 2: Texture Atlas Builder

```javascript
import * as THREE from 'three';

class TextureAtlas {
  constructor(size = 2048, padding = 2) {
    this.size = size;
    this.padding = padding;
    this.canvas = document.createElement('canvas');
    this.canvas.width = size;
    this.canvas.height = size;
    this.ctx = this.canvas.getContext('2d');
    this.regions = new Map();
    this.cursor = { x: 0, y: 0, rowHeight: 0 };
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.flipY = true;
  }

  /**
   * Add an image to the atlas. Returns UV region coordinates.
   */
  addImage(name, image) {
    const w = image.width + this.padding * 2;
    const h = image.height + this.padding * 2;

    // Simple row-based packing
    if (this.cursor.x + w > this.size) {
      this.cursor.x = 0;
      this.cursor.y += this.cursor.rowHeight;
      this.cursor.rowHeight = 0;
    }

    if (this.cursor.y + h > this.size) {
      throw new Error(`Atlas full: cannot fit ${name}`);
    }

    const x = this.cursor.x + this.padding;
    const y = this.cursor.y + this.padding;
    this.ctx.drawImage(image, x, y);

    // Store UV region (normalized 0-1)
    const region = {
      u: x / this.size,
      v: 1 - (y + image.height) / this.size,  // Flip Y for Three.js
      w: image.width / this.size,
      h: image.height / this.size
    };
    this.regions.set(name, region);

    this.cursor.x += w;
    this.cursor.rowHeight = Math.max(this.cursor.rowHeight, h);

    this.texture.needsUpdate = true;
    return region;
  }

  /**
   * Remap a geometry's UVs to a named region
   */
  applyRegion(geometry, regionName) {
    const region = this.regions.get(regionName);
    if (!region) throw new Error(`Region "${regionName}" not found`);

    const uv = geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      const u = region.u + uv.getX(i) * region.w;
      const v = region.v + uv.getY(i) * region.h;
      uv.setXY(i, u, v);
    }
    uv.needsUpdate = true;
  }

  getTexture() {
    return this.texture;
  }

  dispose() {
    this.texture.dispose();
  }
}

// Usage
const atlas = new TextureAtlas(2048);

// Load images and add to atlas
const imageLoader = new THREE.ImageLoader();

async function buildAtlas() {
  const grass = await imageLoader.loadAsync('grass.jpg');
  const stone = await imageLoader.loadAsync('stone.jpg');
  const wood = await imageLoader.loadAsync('wood.jpg');

  atlas.addImage('grass', grass);
  atlas.addImage('stone', stone);
  atlas.addImage('wood', wood);

  // Single material for all meshes
  const material = new THREE.MeshStandardMaterial({
    map: atlas.getTexture(),
    roughness: 0.7
  });

  // Each mesh uses a different atlas region
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), material);
  atlas.applyRegion(ground.geometry, 'grass');
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  const wall = new THREE.Mesh(new THREE.PlaneGeometry(5, 3), material);
  atlas.applyRegion(wall.geometry, 'stone');
  wall.position.set(0, 1.5, -2.5);
  scene.add(wall);
}

buildAtlas();
```

### Example 3: Per-Face UV Mapping on a Cube

```javascript
import * as THREE from 'three';

/**
 * Create a cube where each face can map to a different region of a texture atlas
 */
function createAtlasCube(faceRegions) {
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const uvAttr = geometry.attributes.uv;

  // BoxGeometry has 6 faces, 4 vertices each, 2 triangles each
  // Face order: +x, -x, +y, -y, +z, -z
  const faceOrder = ['right', 'left', 'top', 'bottom', 'front', 'back'];

  for (let face = 0; face < 6; face++) {
    const region = faceRegions[faceOrder[face]] || { u: 0, v: 0, w: 1, h: 1 };
    const baseIndex = face * 4;

    // Default BoxGeometry UV layout per face:
    // vertex 0: (0, 1), vertex 1: (1, 1), vertex 2: (0, 0), vertex 3: (1, 0)
    const faceUVs = [
      [0, 1], [1, 1], [0, 0], [1, 0]
    ];

    for (let v = 0; v < 4; v++) {
      const u = region.u + faceUVs[v][0] * region.w;
      const vCoord = region.v + faceUVs[v][1] * region.h;
      uvAttr.setXY(baseIndex + v, u, vCoord);
    }
  }

  uvAttr.needsUpdate = true;
  return geometry;
}

// Define atlas regions for each face
const diceRegions = {
  front:  { u: 0.0,    v: 0.0,    w: 1/3, h: 0.5 },  // Face 1
  back:   { u: 1/3,    v: 0.0,    w: 1/3, h: 0.5 },  // Face 6
  top:    { u: 2/3,    v: 0.0,    w: 1/3, h: 0.5 },  // Face 2
  bottom: { u: 0.0,    v: 0.5,    w: 1/3, h: 0.5 },  // Face 5
  right:  { u: 1/3,    v: 0.5,    w: 1/3, h: 0.5 },  // Face 3
  left:   { u: 2/3,    v: 0.5,    w: 1/3, h: 0.5 },  // Face 4
};

const diceGeometry = createAtlasCube(diceRegions);
const diceMaterial = new THREE.MeshStandardMaterial({
  map: new THREE.TextureLoader().load('dice_atlas.png')
});
diceMaterial.map.colorSpace = THREE.SRGBColorSpace;

const dice = new THREE.Mesh(diceGeometry, diceMaterial);
scene.add(dice);
```

## Best Practices

1. **Use RepeatWrapping only when needed.** The default ClampToEdgeWrapping prevents texture bleeding at edges. Only switch to RepeatWrapping for tiled surfaces.

2. **Add padding to atlas regions.** Without padding, texture filtering samples neighboring texels, causing visible seams between atlas regions. Use 2-4 pixels of padding.

3. **Keep atlas textures power-of-two.** Textures with dimensions that are powers of 2 (256, 512, 1024, 2048, 4096) are handled more efficiently by the GPU and support mipmaps.

4. **Use texture.repeat instead of modifying UVs for simple tiling.** Modifying the texture's repeat property is cheaper than rebuilding UV attributes, and easier to animate.

5. **Normalize UV coordinates to 0-1 range.** While values outside 0-1 work with RepeatWrapping, keeping UVs normalized makes debugging and atlas mapping simpler.

6. **Set texture.center before rotation.** The default rotation center is (0, 0). Set `texture.center.set(0.5, 0.5)` to rotate around the texture center.

7. **Use separate UV2 for lightmaps.** Lightmap UVs must be non-overlapping, while standard UVs can tile. Never use a lightmap with tiled UV1 coordinates.

## Common Pitfalls

1. **Forgetting wrapS/wrapT when using repeat.** Setting `texture.repeat.set(4, 4)` without `RepeatWrapping` tiles nothing -- the texture clamps to edge pixels.

2. **Atlas bleeding at mipmap levels.** At lower mipmap levels, adjacent atlas regions bleed into each other. Add padding and consider generating mipmaps with atlas-aware tools.

3. **Flipped Y axis confusion.** In Three.js, `texture.flipY` is `true` by default for loaded textures. KTX2 and compressed textures may have `flipY = false`. UV coordinate (0, 0) is bottom-left in Three.js.

4. **Modifying shared geometry UVs.** If multiple meshes share the same geometry and you modify UVs for one mesh, all meshes are affected. Clone the geometry first: `mesh.geometry = geometry.clone()`.

5. **Animating offset on non-repeating textures.** Shifting offset on a ClampToEdge texture just stretches the edge pixels. Use RepeatWrapping for scrolling effects.

6. **Not setting needsUpdate after UV changes.** After modifying UV buffer attribute data, set `uvAttribute.needsUpdate = true` for changes to take effect.

## Performance Considerations

- Texture atlasing can reduce draw calls by 10-100x by allowing many objects to share a single material.
- Modifying `texture.repeat`, `texture.offset`, and `texture.rotation` is a uniform update (cheap). Modifying UV buffer attributes requires re-uploading geometry data (more expensive).
- Large atlas textures (4096x4096+) consume significant GPU memory but reduce state changes. Balance atlas size against memory constraints.
- When using atlases with mipmaps, ensure sub-texture regions have power-of-two dimensions for clean mipmap generation.
- UV animations (scrolling, rotating) via texture properties are virtually free since they only update a 3x3 matrix uniform per frame.

## References

- [Three.js Texture Documentation](https://threejs.org/docs/#api/en/textures/Texture)
- [Texture Introduction - Discover Three.js](https://discoverthreejs.com/book/first-steps/textures-intro/)
- [UV Buffer Attribute - Dustin Pfister](https://dustinpfister.github.io/2021/06/09/threejs-buffer-geometry-attributes-uv/)
- [UV Canvas Cube Example - Dustin Pfister](https://dustinpfister.github.io/2022/11/04/threejs-examples-uvmap-cube-canvas-update/)
- [Texture Mapping - StudyRaid](https://app.studyraid.com/en/read/11964/381720/texture-mapping-and-uv-coordinates)
- [Advanced Texture Mapping - Medium](https://medium.com/@sohail_saifi/advanced-texture-mapping-in-three-js-make-your-3d-models-stand-out-18577bb3322b)

## Related Topics

- [Texture Types Complete](./texture-types-complete.md)
- [Texture Compression Formats](./texture-compression-formats.md)
- [Procedural Textures](./procedural-textures.md)
- [Standard and Physical Materials](../04-materials-and-pbr/standard-and-physical-materials.md)
