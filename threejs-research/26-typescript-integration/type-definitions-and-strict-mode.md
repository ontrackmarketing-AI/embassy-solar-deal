# Type Definitions and Strict Mode
> Category: 26 - TypeScript Integration | Difficulty: Beginner | Three.js r170+

## Overview

TypeScript adds compile-time type safety to Three.js development, catching errors before they reach the browser. Three.js ships its own type definitions directly in the package (since r160+), and the community-maintained `@types/three` package provides definitions for earlier versions and addon modules.

Configuring TypeScript strict mode with Three.js enables comprehensive type checking that catches null references, implicit any types, uninitialized variables, and incorrect function signatures. While strict mode requires more explicit type annotations, it dramatically reduces runtime errors in complex 3D applications where subtle type mismatches (wrong vector dimensions, missing material properties) can cause hard-to-debug visual glitches.

This guide covers installing and configuring type definitions, setting up strict mode, solving common type issues, and writing properly typed Three.js code from the ground up.

## Prerequisites

- Working knowledge of TypeScript basics (types, interfaces, generics)
- Familiarity with Three.js core concepts (Scene, Camera, Mesh, Material)
- Node.js and npm/yarn installed
- A build tool like Vite, Webpack, or esbuild

## Core Concepts

### Installing Type Definitions

Three.js r160+ includes built-in TypeScript declarations. For earlier versions or addons, install `@types/three`:

```bash
# Install Three.js (includes types since r160)
npm install three

# For older versions or when @types/three provides better addon coverage
npm install @types/three

# Verify type definitions exist
ls node_modules/three/src/Three.d.ts
ls node_modules/@types/three/index.d.ts
```

**Version matching is important.** If you use Three.js r170, use `@types/three@0.170.x`:

```json
{
  "dependencies": {
    "three": "^0.170.0"
  },
  "devDependencies": {
    "@types/three": "^0.170.0"
  }
}
```

### TypeScript Configuration

A recommended `tsconfig.json` for Three.js projects:

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true,
    "outDir": "./dist",
    "rootDir": "./src",
    "lib": ["ES2020", "DOM", "DOM.Iterable"]
  },
  "include": ["src/**/*.ts"],
  "exclude": ["node_modules", "dist"]
}
```

### Strict Mode Flags

The `"strict": true` flag enables all strict checks simultaneously:

```json
{
  "compilerOptions": {
    "strict": true
    // This is equivalent to enabling all of these:
    // "noImplicitAny": true,
    // "strictNullChecks": true,
    // "strictFunctionTypes": true,
    // "strictBindCallApply": true,
    // "strictPropertyInitialization": true,
    // "noImplicitThis": true,
    // "alwaysStrict": true,
    // "useUnknownInCatchVariables": true
  }
}
```

### Core Type Imports

Three.js types can be imported directly alongside the library:

```typescript
import * as THREE from 'three';
import {
  Scene,
  PerspectiveCamera,
  WebGLRenderer,
  Mesh,
  BoxGeometry,
  MeshStandardMaterial,
  Vector3,
  Color,
  Group,
  Object3D,
  BufferGeometry,
  Material,
  Texture,
  AnimationClip,
  AnimationMixer
} from 'three';

// Addon loader types
import { GLTFLoader, GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
```

### Common Type Annotations

```typescript
// Scene setup with explicit types
const scene: THREE.Scene = new THREE.Scene();
const camera: THREE.PerspectiveCamera = new THREE.PerspectiveCamera(75, 1, 0.1, 1000);
const renderer: THREE.WebGLRenderer = new THREE.WebGLRenderer();

// Vectors and math types
const position: THREE.Vector3 = new THREE.Vector3(0, 1, 0);
const direction: THREE.Vector3 = new THREE.Vector3();
const quaternion: THREE.Quaternion = new THREE.Quaternion();
const matrix: THREE.Matrix4 = new THREE.Matrix4();
const color: THREE.Color = new THREE.Color(0xff0000);
const euler: THREE.Euler = new THREE.Euler(0, Math.PI, 0);

// Mesh with specific geometry and material types
const geometry: THREE.BoxGeometry = new THREE.BoxGeometry(1, 1, 1);
const material: THREE.MeshStandardMaterial = new THREE.MeshStandardMaterial({
  color: 0x44aa88,
  roughness: 0.5,
  metalness: 0.5
});
const mesh: THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial> =
  new THREE.Mesh(geometry, material);

// Type inference (TypeScript infers the type automatically)
const autoMesh = new THREE.Mesh(geometry, material);
// autoMesh is typed as THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial>
```

### Handling Nullable Types

Strict null checks require handling cases where values might be undefined or null:

```typescript
// Material map may be null
const material = new THREE.MeshStandardMaterial();
material.map; // Type: THREE.Texture | null

// Must check before accessing properties
if (material.map) {
  material.map.colorSpace = THREE.SRGBColorSpace;
}

// Optional chaining
material.map?.dispose();

// Non-null assertion (use only when you are certain)
material.map!.colorSpace = THREE.SRGBColorSpace; // Dangerous if map is null

// Loading results
const loader = new GLTFLoader();
const gltf: GLTF = await loader.loadAsync('model.glb');

// gltf.scene is always defined
scene.add(gltf.scene);

// But cameras might be empty
if (gltf.cameras.length > 0) {
  const loadedCamera = gltf.cameras[0];
  // loadedCamera type: THREE.Camera
}
```

### Event Typing

Three.js uses its own event system. Typing events correctly:

```typescript
// Renderer DOM element events (standard DOM events)
renderer.domElement.addEventListener('click', (event: MouseEvent) => {
  const rect = renderer.domElement.getBoundingClientRect();
  const x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  const y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
});

// Resize event
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// OrbitControls events
const controls = new OrbitControls(camera, renderer.domElement);
controls.addEventListener('change', () => {
  renderer.render(scene, camera);
});

// Three.js Object3D custom events
interface MyEventMap {
  selected: { target: THREE.Object3D };
  deselected: { target: THREE.Object3D };
}

// Use Three.js EventDispatcher
class SelectableObject extends THREE.Mesh {
  select(): void {
    this.dispatchEvent({ type: 'selected' } as any);
  }
}
```

### Intersection Types for Three.js

Combining types for flexible APIs:

```typescript
// A type that can be any renderable material
type AnyMaterial =
  | THREE.MeshBasicMaterial
  | THREE.MeshStandardMaterial
  | THREE.MeshPhysicalMaterial
  | THREE.MeshLambertMaterial
  | THREE.MeshPhongMaterial;

// A type for objects that can cast shadows
type ShadowCaster = THREE.Mesh | THREE.SkinnedMesh | THREE.InstancedMesh;

// Configuration object types
interface SceneConfig {
  background: THREE.Color | THREE.Texture | null;
  fog: THREE.Fog | THREE.FogExp2 | null;
  environment: THREE.Texture | null;
}

function configureScene(scene: THREE.Scene, config: SceneConfig): void {
  if (config.background) scene.background = config.background;
  if (config.fog) scene.fog = config.fog;
  if (config.environment) scene.environment = config.environment;
}
```

## Complete Code Examples

### Example 1: Typed Three.js Application Scaffold

```typescript
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader, GLTF } from 'three/addons/loaders/GLTFLoader.js';

interface AppConfig {
  container: HTMLElement;
  width: number;
  height: number;
  antialias: boolean;
  pixelRatio: number;
}

class ThreeApp {
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private controls: OrbitControls;
  private clock: THREE.Clock;
  private animationId: number | null = null;
  private mixers: THREE.AnimationMixer[] = [];

  constructor(config: AppConfig) {
    // Scene
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x1a1a2e);

    // Camera
    this.camera = new THREE.PerspectiveCamera(
      60,
      config.width / config.height,
      0.1,
      1000
    );
    this.camera.position.set(5, 5, 5);

    // Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: config.antialias
    });
    this.renderer.setSize(config.width, config.height);
    this.renderer.setPixelRatio(config.pixelRatio);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    config.container.appendChild(this.renderer.domElement);

    // Controls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;

    // Clock
    this.clock = new THREE.Clock();

    // Resize handler
    this.handleResize = this.handleResize.bind(this);
    window.addEventListener('resize', this.handleResize);
  }

  private handleResize(): void {
    const container = this.renderer.domElement.parentElement;
    if (!container) return;

    const width = container.clientWidth;
    const height = container.clientHeight;

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  addLight(
    type: 'directional' | 'point' | 'spot' | 'ambient',
    options: {
      color?: number;
      intensity?: number;
      position?: [number, number, number];
      castShadow?: boolean;
    } = {}
  ): THREE.Light {
    const { color = 0xffffff, intensity = 1, position, castShadow = false } = options;

    let light: THREE.Light;

    switch (type) {
      case 'directional':
        light = new THREE.DirectionalLight(color, intensity);
        break;
      case 'point':
        light = new THREE.PointLight(color, intensity);
        break;
      case 'spot':
        light = new THREE.SpotLight(color, intensity);
        break;
      case 'ambient':
        light = new THREE.AmbientLight(color, intensity);
        break;
    }

    if (position) {
      light.position.set(...position);
    }

    if (castShadow && 'castShadow' in light) {
      (light as THREE.DirectionalLight | THREE.PointLight | THREE.SpotLight).castShadow = true;
    }

    this.scene.add(light);
    return light;
  }

  async loadModel(url: string): Promise<GLTF> {
    const loader = new GLTFLoader();
    const gltf = await loader.loadAsync(url);

    gltf.scene.traverse((child: THREE.Object3D) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
    });

    if (gltf.animations.length > 0) {
      const mixer = new THREE.AnimationMixer(gltf.scene);
      gltf.animations.forEach((clip: THREE.AnimationClip) => {
        mixer.clipAction(clip).play();
      });
      this.mixers.push(mixer);
    }

    this.scene.add(gltf.scene);
    return gltf;
  }

  start(): void {
    const animate = (): void => {
      this.animationId = requestAnimationFrame(animate);

      const delta = this.clock.getDelta();

      this.controls.update();
      this.mixers.forEach((mixer) => mixer.update(delta));
      this.renderer.render(this.scene, this.camera);
    };

    animate();
  }

  stop(): void {
    if (this.animationId !== null) {
      cancelAnimationFrame(this.animationId);
      this.animationId = null;
    }
  }

  dispose(): void {
    this.stop();
    window.removeEventListener('resize', this.handleResize);

    this.scene.traverse((child: THREE.Object3D) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.geometry.dispose();

        const materials = Array.isArray(mesh.material)
          ? mesh.material
          : [mesh.material];

        materials.forEach((mat: THREE.Material) => mat.dispose());
      }
    });

    this.renderer.dispose();
    this.controls.dispose();
  }
}

// Usage
const container = document.getElementById('app');
if (!container) throw new Error('App container not found');

const app = new ThreeApp({
  container,
  width: window.innerWidth,
  height: window.innerHeight,
  antialias: true,
  pixelRatio: Math.min(window.devicePixelRatio, 2)
});

app.addLight('directional', {
  intensity: 2,
  position: [5, 10, 5],
  castShadow: true
});

app.addLight('ambient', { intensity: 0.3 });

await app.loadModel('models/scene.glb');
app.start();
```

### Example 2: Typed Raycaster with Intersection Handling

```typescript
import * as THREE from 'three';

interface RaycastResult {
  object: THREE.Object3D;
  point: THREE.Vector3;
  distance: number;
  face: THREE.Face | null;
  faceIndex: number | undefined;
  uv: THREE.Vector2 | undefined;
  instanceId: number | undefined;
}

class TypedRaycaster {
  private raycaster: THREE.Raycaster;
  private mouse: THREE.Vector2;
  private camera: THREE.Camera;

  constructor(camera: THREE.Camera) {
    this.raycaster = new THREE.Raycaster();
    this.mouse = new THREE.Vector2();
    this.camera = camera;
  }

  setFromMouse(event: MouseEvent, domElement: HTMLElement): void {
    const rect = domElement.getBoundingClientRect();
    this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.mouse, this.camera);
  }

  intersect(objects: THREE.Object3D[], recursive = true): RaycastResult[] {
    const intersections = this.raycaster.intersectObjects(objects, recursive);

    return intersections.map((hit: THREE.Intersection): RaycastResult => ({
      object: hit.object,
      point: hit.point.clone(),
      distance: hit.distance,
      face: hit.face ?? null,
      faceIndex: hit.faceIndex,
      uv: hit.uv?.clone(),
      instanceId: hit.instanceId
    }));
  }

  getFirstMesh(objects: THREE.Object3D[]): THREE.Mesh | null {
    const results = this.intersect(objects);

    for (const result of results) {
      if ((result.object as THREE.Mesh).isMesh) {
        return result.object as THREE.Mesh;
      }
    }

    return null;
  }
}

// Usage
const raycaster = new TypedRaycaster(camera);

renderer.domElement.addEventListener('click', (event: MouseEvent) => {
  raycaster.setFromMouse(event, renderer.domElement);

  const clickedMesh = raycaster.getFirstMesh(scene.children);
  if (clickedMesh) {
    console.log('Clicked:', clickedMesh.name);
    if (clickedMesh.material instanceof THREE.MeshStandardMaterial) {
      clickedMesh.material.emissive.set(0x333333);
    }
  }
});
```

### Example 3: Strict Mode Error Prevention

```typescript
import * as THREE from 'three';

// Without strict mode, these errors would only be caught at runtime:

// 1. strictNullChecks prevents accessing properties on null
function getMaterialColor(mesh: THREE.Mesh): THREE.Color {
  // Error without null check: mesh.material might be an array
  const material = mesh.material;

  if (Array.isArray(material)) {
    // Handle multi-material meshes
    const first = material[0];
    if ('color' in first) {
      return (first as THREE.MeshStandardMaterial).color;
    }
    return new THREE.Color(0xffffff);
  }

  if ('color' in material) {
    return (material as THREE.MeshStandardMaterial).color;
  }

  return new THREE.Color(0xffffff);
}

// 2. noImplicitAny forces you to type parameters
// BAD (with noImplicitAny):
// function setPosition(obj, x, y, z) { obj.position.set(x, y, z); }
// GOOD:
function setPosition(obj: THREE.Object3D, x: number, y: number, z: number): void {
  obj.position.set(x, y, z);
}

// 3. strictPropertyInitialization ensures class properties are initialized
class SceneManager {
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  // Use definite assignment assertion only when initialized outside constructor
  private controls!: OrbitControls; // Initialized in setupControls()

  constructor() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(75, 1, 0.1, 1000);
    this.renderer = new THREE.WebGLRenderer();
  }
}

// 4. Type narrowing with isMesh, isLight, etc.
function processMesh(object: THREE.Object3D): void {
  // Three.js type guard properties
  if ((object as THREE.Mesh).isMesh) {
    const mesh = object as THREE.Mesh;
    mesh.castShadow = true;
    mesh.geometry.computeVertexNormals();
  }

  if ((object as THREE.Light).isLight) {
    const light = object as THREE.Light;
    light.intensity = 2.0;
  }
}

// 5. Generic constraints for loaders
async function loadAsset<T>(
  loader: { loadAsync: (url: string) => Promise<T> },
  url: string
): Promise<T> {
  try {
    return await loader.loadAsync(url);
  } catch (error) {
    throw new Error(`Failed to load ${url}: ${String(error)}`);
  }
}

// Type-safe usage
const textureLoader = new THREE.TextureLoader();
const texture: THREE.Texture = await loadAsset(textureLoader, 'texture.jpg');

const gltfLoader = new GLTFLoader();
const gltf: GLTF = await loadAsset(gltfLoader, 'model.glb');
```

## Best Practices

1. **Enable strict mode from the start** - Retrofitting strict mode onto an existing project is painful. Start strict and stay strict.
2. **Match @types/three version to three version** - Mismatched versions cause confusing type errors where APIs exist at runtime but not in the type definitions.
3. **Use type inference where possible** - TypeScript can infer most types from assignments. Only add explicit annotations when inference is insufficient or for public API documentation.
4. **Prefer `instanceof` checks over type assertions** - `if (material instanceof THREE.MeshStandardMaterial)` is safer than `material as THREE.MeshStandardMaterial`.
5. **Type your configuration objects** - Create interfaces for scene config, material config, and animation config to get autocompletion and validation.
6. **Use `skipLibCheck: true`** - This avoids errors from type conflicts between different versions of type definitions in node_modules.
7. **Import types explicitly** - Use `import type { GLTF } from 'three/addons/loaders/GLTFLoader.js'` when you only need the type, not the runtime value.

## Common Pitfalls

1. **Array.isArray(mesh.material)** - Three.js meshes can have a single material or an array. Always check before accessing material properties in typed code.
2. **traverse() callback typing** - The `traverse()` callback receives `THREE.Object3D`. You must narrow to `THREE.Mesh` before accessing mesh-specific properties like `geometry` or `material`.
3. **Event handler typing** - Three.js's `addEventListener` has different typing than DOM events. Check the specific control or object type for its event map.
4. **Generic mesh types** - `THREE.Mesh<G, M>` is generic over geometry and material types. Passing a `Mesh<BoxGeometry, MeshStandardMaterial>` where `Mesh` is expected requires the types to be compatible.
5. **Missing addon type declarations** - Some Three.js addons may not have complete type definitions. You may need to write `.d.ts` declaration files for unsupported addons.
6. **Readonly properties** - Some Three.js properties (like `geometry.attributes`) are typed as readonly in strict mode. Use the proper setter methods instead of direct assignment.

## Performance Considerations

- TypeScript types are erased at compile time and have zero runtime overhead. Type annotations exist only for developer experience and compile-time safety.
- `skipLibCheck: true` significantly speeds up compilation by skipping type checking of declaration files in node_modules.
- Using `isolatedModules: true` enables faster compilation by allowing per-file transpilation (required for tools like esbuild and swc).
- Source maps (`sourceMap: true`) add a small increase to build output size but have no impact on runtime performance. Disable in production builds if bundle size is critical.

## References

- [Three.js TypeScript Definitions (GitHub)](https://github.com/three-types/three-ts-types)
- [@types/three on npm](https://www.npmjs.com/package/@types/three)
- [TypeScript Strict Mode Documentation](https://www.typescriptlang.org/tsconfig/#strict)
- [Getting Started with Three.js + TypeScript](https://www.maya-ndljk.com/blog/threejs-ts-starter)
- [Three.js and TypeScript (Udemy)](https://www.udemy.com/course/threejs-tutorials/)
- [Three.js TypeScript Boilerplate](https://threejsresources.com/marketplace/three.js-typescript-boilerplate)

## Related Topics

- [TypeScript Patterns for Three.js](./typescript-patterns-for-threejs.md)
- [Generic Helpers and Utilities](./generic-helpers-and-utilities.md)
