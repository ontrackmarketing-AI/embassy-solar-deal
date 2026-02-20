# TypeScript Patterns for Three.js
> Category: 26 - TypeScript Integration | Difficulty: Advanced | Three.js r170+

## Overview

Building large Three.js applications in TypeScript requires patterns that go beyond basic type annotations. Type-safe scene management, typed material factories, generic loaders, discriminated unions for 3D objects, and runtime type guards all contribute to applications that are easier to maintain, refactor, and extend.

These patterns leverage TypeScript's advanced type system features -- generics, conditional types, mapped types, and discriminated unions -- to create APIs that are both flexible and safe. The compiler catches incorrect material assignments, missing required properties, and incompatible object types at build time rather than runtime.

This guide presents battle-tested patterns for structuring TypeScript Three.js codebases, from small projects to large-scale interactive experiences with many developers.

## Prerequisites

- Strong understanding of TypeScript generics, conditional types, and utility types
- Experience with Three.js scene graph, materials, geometry, and loaders
- Knowledge of design patterns (Factory, Strategy, Observer)
- Familiarity with TypeScript strict mode

## Core Concepts

### Type-Safe Scene Management

A typed scene manager ensures that objects are correctly categorized and accessible:

```typescript
import * as THREE from 'three';

interface SceneLayer {
  name: string;
  group: THREE.Group;
  visible: boolean;
}

class TypedSceneManager {
  private scene: THREE.Scene;
  private layers: Map<string, SceneLayer> = new Map();

  constructor() {
    this.scene = new THREE.Scene();
  }

  createLayer(name: string): SceneLayer {
    if (this.layers.has(name)) {
      throw new Error(`Layer "${name}" already exists`);
    }

    const group = new THREE.Group();
    group.name = name;

    const layer: SceneLayer = { name, group, visible: true };
    this.layers.set(name, layer);
    this.scene.add(group);

    return layer;
  }

  addToLayer(layerName: string, object: THREE.Object3D): void {
    const layer = this.layers.get(layerName);
    if (!layer) {
      throw new Error(`Layer "${layerName}" not found`);
    }
    layer.group.add(object);
  }

  getLayer(name: string): SceneLayer | undefined {
    return this.layers.get(name);
  }

  setLayerVisibility(name: string, visible: boolean): void {
    const layer = this.layers.get(name);
    if (layer) {
      layer.group.visible = visible;
      layer.visible = visible;
    }
  }

  findByName<T extends THREE.Object3D>(name: string): T | null {
    const found = this.scene.getObjectByName(name);
    return (found as T) ?? null;
  }

  findAllMeshes(): THREE.Mesh[] {
    const meshes: THREE.Mesh[] = [];
    this.scene.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        meshes.push(child as THREE.Mesh);
      }
    });
    return meshes;
  }

  getScene(): THREE.Scene {
    return this.scene;
  }
}

// Usage
const sceneManager = new TypedSceneManager();
sceneManager.createLayer('environment');
sceneManager.createLayer('characters');
sceneManager.createLayer('ui');

const mesh = new THREE.Mesh(
  new THREE.BoxGeometry(1, 1, 1),
  new THREE.MeshStandardMaterial({ color: 0xff0000 })
);
mesh.name = 'hero';
sceneManager.addToLayer('characters', mesh);

// Type-safe retrieval
const hero = sceneManager.findByName<THREE.Mesh>('hero');
```

### Typed Material Factory

Create materials with type-safe configuration objects:

```typescript
import * as THREE from 'three';

// Define material presets with discriminated union
type MaterialPreset =
  | { type: 'basic'; color: number; transparent?: boolean; opacity?: number }
  | { type: 'standard'; color: number; roughness?: number; metalness?: number; map?: THREE.Texture }
  | { type: 'physical'; color: number; roughness?: number; metalness?: number; clearcoat?: number; transmission?: number }
  | { type: 'unlit'; color: number; map?: THREE.Texture };

// Map preset type to Three.js material type
type MaterialFromPreset<T extends MaterialPreset> =
  T extends { type: 'basic' } ? THREE.MeshBasicMaterial :
  T extends { type: 'standard' } ? THREE.MeshStandardMaterial :
  T extends { type: 'physical' } ? THREE.MeshPhysicalMaterial :
  T extends { type: 'unlit' } ? THREE.MeshBasicMaterial :
  never;

class MaterialFactory {
  private cache: Map<string, THREE.Material> = new Map();

  create<T extends MaterialPreset>(preset: T, cacheKey?: string): MaterialFromPreset<T> {
    if (cacheKey && this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey) as MaterialFromPreset<T>;
    }

    let material: THREE.Material;

    switch (preset.type) {
      case 'basic':
        material = new THREE.MeshBasicMaterial({
          color: preset.color,
          transparent: preset.transparent ?? false,
          opacity: preset.opacity ?? 1.0
        });
        break;

      case 'standard':
        material = new THREE.MeshStandardMaterial({
          color: preset.color,
          roughness: preset.roughness ?? 0.5,
          metalness: preset.metalness ?? 0.0,
          map: preset.map ?? null
        });
        break;

      case 'physical':
        material = new THREE.MeshPhysicalMaterial({
          color: preset.color,
          roughness: preset.roughness ?? 0.5,
          metalness: preset.metalness ?? 0.0,
          clearcoat: preset.clearcoat ?? 0.0,
          transmission: preset.transmission ?? 0.0
        });
        break;

      case 'unlit':
        material = new THREE.MeshBasicMaterial({
          color: preset.color,
          map: preset.map ?? null
        });
        break;
    }

    if (cacheKey) {
      this.cache.set(cacheKey, material);
    }

    return material as MaterialFromPreset<T>;
  }

  dispose(): void {
    this.cache.forEach((mat) => mat.dispose());
    this.cache.clear();
  }
}

// Usage - TypeScript infers the correct material type
const factory = new MaterialFactory();

const steel = factory.create(
  { type: 'standard', color: 0xaaaaaa, roughness: 0.3, metalness: 0.9 },
  'steel'
);
// steel is typed as THREE.MeshStandardMaterial

const glass = factory.create(
  { type: 'physical', color: 0xffffff, transmission: 0.95, roughness: 0.1 },
  'glass'
);
// glass is typed as THREE.MeshPhysicalMaterial
// glass.clearcoat is accessible (MeshPhysicalMaterial property)
```

### Type Guards for Mesh, Group, and Other Object3D Types

Three.js uses `isMesh`, `isLight`, `isGroup` etc. as runtime type flags. Create TypeScript type guards that narrow the type:

```typescript
import * as THREE from 'three';

// Type guard functions
function isMesh(object: THREE.Object3D): object is THREE.Mesh {
  return (object as THREE.Mesh).isMesh === true;
}

function isGroup(object: THREE.Object3D): object is THREE.Group {
  return (object as THREE.Group).isGroup === true;
}

function isLight(object: THREE.Object3D): object is THREE.Light {
  return (object as THREE.Light).isLight === true;
}

function isDirectionalLight(object: THREE.Object3D): object is THREE.DirectionalLight {
  return (object as THREE.DirectionalLight).isDirectionalLight === true;
}

function isPointLight(object: THREE.Object3D): object is THREE.PointLight {
  return (object as THREE.PointLight).isPointLight === true;
}

function isCamera(object: THREE.Object3D): object is THREE.Camera {
  return (object as THREE.Camera).isCamera === true;
}

function isPerspectiveCamera(object: THREE.Object3D): object is THREE.PerspectiveCamera {
  return (object as THREE.PerspectiveCamera).isPerspectiveCamera === true;
}

function isInstancedMesh(object: THREE.Object3D): object is THREE.InstancedMesh {
  return (object as THREE.InstancedMesh).isInstancedMesh === true;
}

function isSkinnedMesh(object: THREE.Object3D): object is THREE.SkinnedMesh {
  return (object as THREE.SkinnedMesh).isSkinnedMesh === true;
}

// Usage with type narrowing
function processSceneGraph(root: THREE.Object3D): void {
  root.traverse((child) => {
    if (isMesh(child)) {
      // child is now THREE.Mesh
      child.castShadow = true;
      child.receiveShadow = true;
      child.geometry.computeVertexNormals();
    }

    if (isDirectionalLight(child)) {
      // child is now THREE.DirectionalLight
      child.castShadow = true;
      child.shadow.mapSize.set(2048, 2048);
    }

    if (isPointLight(child)) {
      // child is now THREE.PointLight
      child.decay = 2;
      child.distance = 50;
    }
  });
}
```

### Generic Loaders

Create a generic loading system that preserves types:

```typescript
import * as THREE from 'three';
import { GLTFLoader, GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

// Define a type map from file extension to result type
interface LoaderResultMap {
  gltf: GLTF;
  glb: GLTF;
  hdr: THREE.DataTexture;
  jpg: THREE.Texture;
  png: THREE.Texture;
  webp: THREE.Texture;
}

type FileExtension = keyof LoaderResultMap;

class TypedAssetLoader {
  private gltfLoader: GLTFLoader;
  private textureLoader: THREE.TextureLoader;
  private rgbeLoader: RGBELoader;

  constructor() {
    this.gltfLoader = new GLTFLoader();
    this.textureLoader = new THREE.TextureLoader();
    this.rgbeLoader = new RGBELoader();
  }

  async load<K extends FileExtension>(
    url: string,
    type: K
  ): Promise<LoaderResultMap[K]> {
    switch (type) {
      case 'gltf':
      case 'glb':
        return this.gltfLoader.loadAsync(url) as Promise<LoaderResultMap[K]>;
      case 'hdr':
        return this.rgbeLoader.loadAsync(url) as Promise<LoaderResultMap[K]>;
      case 'jpg':
      case 'png':
      case 'webp':
        return this.textureLoader.loadAsync(url) as Promise<LoaderResultMap[K]>;
      default:
        throw new Error(`Unsupported file type: ${type}`);
    }
  }

  async loadMultiple<T extends { url: string; type: FileExtension; id: string }>(
    assets: T[]
  ): Promise<Map<string, LoaderResultMap[FileExtension]>> {
    const results = new Map<string, LoaderResultMap[FileExtension]>();

    await Promise.all(
      assets.map(async (asset) => {
        const result = await this.load(asset.url, asset.type);
        results.set(asset.id, result);
      })
    );

    return results;
  }
}

// Usage
const loader = new TypedAssetLoader();

// Type is inferred as GLTF
const model = await loader.load('scene.glb', 'glb');
// model.scene is available (GLTF type)

// Type is inferred as THREE.DataTexture
const envMap = await loader.load('environment.hdr', 'hdr');
// envMap.mapping is available (Texture type)

// Type is inferred as THREE.Texture
const diffuse = await loader.load('wood.jpg', 'jpg');
// diffuse.colorSpace is available
```

### Discriminated Unions for Scene Objects

Use discriminated unions to represent different types of interactive objects:

```typescript
import * as THREE from 'three';

interface BaseSceneObject {
  id: string;
  name: string;
  object3D: THREE.Object3D;
}

interface StaticProp extends BaseSceneObject {
  kind: 'static';
  collidable: boolean;
}

interface InteractiveObject extends BaseSceneObject {
  kind: 'interactive';
  highlightColor: THREE.Color;
  onClick: () => void;
  tooltip?: string;
}

interface AnimatedCharacter extends BaseSceneObject {
  kind: 'character';
  mixer: THREE.AnimationMixer;
  animations: Map<string, THREE.AnimationAction>;
  currentAnimation: string | null;
}

interface EnvironmentLight extends BaseSceneObject {
  kind: 'light';
  lightType: 'directional' | 'point' | 'spot' | 'ambient';
  castShadow: boolean;
}

// Discriminated union
type SceneObject = StaticProp | InteractiveObject | AnimatedCharacter | EnvironmentLight;

// Type-safe handler using exhaustive switch
function handleSceneObject(obj: SceneObject): void {
  switch (obj.kind) {
    case 'static':
      // obj is StaticProp
      if (obj.collidable) {
        registerCollider(obj.object3D);
      }
      break;

    case 'interactive':
      // obj is InteractiveObject
      registerClickHandler(obj.object3D, obj.onClick);
      if (obj.tooltip) {
        registerTooltip(obj.object3D, obj.tooltip);
      }
      break;

    case 'character':
      // obj is AnimatedCharacter
      if (obj.currentAnimation) {
        const action = obj.animations.get(obj.currentAnimation);
        action?.play();
      }
      break;

    case 'light':
      // obj is EnvironmentLight
      if (obj.castShadow) {
        configureShadow(obj.object3D as THREE.Light);
      }
      break;

    default:
      // Exhaustiveness check: TypeScript error if a case is missing
      const _exhaustive: never = obj;
      throw new Error(`Unhandled scene object kind: ${(_exhaustive as SceneObject).kind}`);
  }
}

// Helper function stubs
function registerCollider(obj: THREE.Object3D): void { /* ... */ }
function registerClickHandler(obj: THREE.Object3D, handler: () => void): void { /* ... */ }
function registerTooltip(obj: THREE.Object3D, text: string): void { /* ... */ }
function configureShadow(light: THREE.Light): void { /* ... */ }
```

### Custom Type Extensions

Extend Three.js types for application-specific data:

```typescript
import * as THREE from 'three';

// Extend userData type for your application
interface AppUserData {
  selectable?: boolean;
  layerId?: string;
  materialPreset?: string;
  interactionRadius?: number;
  metadata?: Record<string, unknown>;
}

// Create a branded mesh type
interface AppMesh extends THREE.Mesh {
  userData: AppUserData;
}

// Helper to tag meshes with app data
function createAppMesh(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  userData: AppUserData
): AppMesh {
  const mesh = new THREE.Mesh(geometry, material) as AppMesh;
  mesh.userData = { ...userData };
  return mesh;
}

// Type-safe access
function isSelectable(mesh: AppMesh): boolean {
  return mesh.userData.selectable === true;
}

// Usage
const wall = createAppMesh(
  new THREE.BoxGeometry(10, 3, 0.2),
  new THREE.MeshStandardMaterial({ color: 0xcccccc }),
  { selectable: false, layerId: 'architecture', materialPreset: 'concrete' }
);

const chair = createAppMesh(
  new THREE.BoxGeometry(0.5, 0.8, 0.5),
  new THREE.MeshStandardMaterial({ color: 0x885533 }),
  { selectable: true, layerId: 'furniture', interactionRadius: 2 }
);
```

## Complete Code Examples

### Example 1: Type-Safe Animation State Machine

```typescript
import * as THREE from 'three';
import { GLTF } from 'three/addons/loaders/GLTFLoader.js';

type AnimationState = 'idle' | 'walk' | 'run' | 'jump' | 'attack';

interface AnimationTransition {
  from: AnimationState;
  to: AnimationState;
  duration: number;
  condition?: () => boolean;
}

class TypedAnimationController {
  private mixer: THREE.AnimationMixer;
  private actions: Map<AnimationState, THREE.AnimationAction> = new Map();
  private transitions: AnimationTransition[] = [];
  private currentState: AnimationState;

  constructor(model: THREE.Object3D, clips: THREE.AnimationClip[]) {
    this.mixer = new THREE.AnimationMixer(model);
    this.currentState = 'idle';

    // Auto-map clip names to states
    clips.forEach((clip) => {
      const stateName = clip.name.toLowerCase() as AnimationState;
      const action = this.mixer.clipAction(clip);
      this.actions.set(stateName, action);
    });
  }

  registerAction(state: AnimationState, clip: THREE.AnimationClip): void {
    const action = this.mixer.clipAction(clip);
    this.actions.set(state, action);
  }

  addTransition(transition: AnimationTransition): void {
    this.transitions.push(transition);
  }

  transitionTo(
    newState: AnimationState,
    options: { fadeDuration?: number; loop?: THREE.AnimationActionLoopStyles } = {}
  ): boolean {
    const { fadeDuration = 0.3, loop = THREE.LoopRepeat } = options;

    if (newState === this.currentState) return false;

    const currentAction = this.actions.get(this.currentState);
    const nextAction = this.actions.get(newState);

    if (!nextAction) {
      console.warn(`Animation state "${newState}" not found`);
      return false;
    }

    // Check if transition is allowed
    const transition = this.transitions.find(
      (t) => t.from === this.currentState && t.to === newState
    );

    if (this.transitions.length > 0 && !transition) {
      console.warn(`Transition from "${this.currentState}" to "${newState}" not registered`);
      return false;
    }

    const duration = transition?.fadeDuration ?? fadeDuration;

    nextAction.setLoop(loop, Infinity);

    if (currentAction) {
      currentAction.fadeOut(duration);
    }

    nextAction.reset().fadeIn(duration).play();
    this.currentState = newState;

    return true;
  }

  getCurrentState(): AnimationState {
    return this.currentState;
  }

  update(deltaTime: number): void {
    this.mixer.update(deltaTime);
  }

  dispose(): void {
    this.mixer.stopAllAction();
    this.actions.clear();
  }
}

// Usage
const controller = new TypedAnimationController(gltf.scene, gltf.animations);

// Register allowed transitions
controller.addTransition({ from: 'idle', to: 'walk', duration: 0.3 });
controller.addTransition({ from: 'walk', to: 'run', duration: 0.2 });
controller.addTransition({ from: 'run', to: 'walk', duration: 0.2 });
controller.addTransition({ from: 'walk', to: 'idle', duration: 0.5 });
controller.addTransition({ from: 'idle', to: 'jump', duration: 0.1 });
controller.addTransition({ from: 'jump', to: 'idle', duration: 0.3 });

// Type-safe transitions
controller.transitionTo('walk'); // OK
controller.transitionTo('run');  // OK
// controller.transitionTo('fly'); // TypeScript error: 'fly' is not AnimationState
```

### Example 2: Type-Safe Render Pipeline

```typescript
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';

interface RenderPipelineConfig {
  antialias: 'none' | 'smaa' | 'fxaa';
  bloom: {
    enabled: boolean;
    strength?: number;
    radius?: number;
    threshold?: number;
  };
  toneMapping: THREE.ToneMapping;
  toneMappingExposure: number;
  shadowMapType: THREE.ShadowMapType;
  pixelRatio: number;
}

const DEFAULT_CONFIG: RenderPipelineConfig = {
  antialias: 'smaa',
  bloom: { enabled: false },
  toneMapping: THREE.ACESFilmicToneMapping,
  toneMappingExposure: 1.0,
  shadowMapType: THREE.PCFSoftShadowMap,
  pixelRatio: Math.min(window.devicePixelRatio, 2)
};

class TypedRenderPipeline {
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer;
  private config: RenderPipelineConfig;
  private passes: Map<string, any> = new Map();

  constructor(
    canvas: HTMLCanvasElement,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    config: Partial<RenderPipelineConfig> = {}
  ) {
    this.config = { ...DEFAULT_CONFIG, ...config };

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false, // Handled by post-processing
      powerPreference: 'high-performance'
    });

    this.renderer.setPixelRatio(this.config.pixelRatio);
    this.renderer.toneMapping = this.config.toneMapping;
    this.renderer.toneMappingExposure = this.config.toneMappingExposure;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = this.config.shadowMapType;

    // Build post-processing pipeline
    this.composer = new EffectComposer(this.renderer);

    const renderPass = new RenderPass(scene, camera);
    this.composer.addPass(renderPass);
    this.passes.set('render', renderPass);

    if (this.config.bloom.enabled) {
      const bloomPass = new UnrealBloomPass(
        new THREE.Vector2(window.innerWidth, window.innerHeight),
        this.config.bloom.strength ?? 0.5,
        this.config.bloom.radius ?? 0.4,
        this.config.bloom.threshold ?? 0.8
      );
      this.composer.addPass(bloomPass);
      this.passes.set('bloom', bloomPass);
    }

    if (this.config.antialias === 'smaa') {
      const smaaPass = new SMAAPass(
        window.innerWidth * this.config.pixelRatio,
        window.innerHeight * this.config.pixelRatio
      );
      this.composer.addPass(smaaPass);
      this.passes.set('smaa', smaaPass);
    }
  }

  render(): void {
    this.composer.render();
  }

  resize(width: number, height: number): void {
    this.renderer.setSize(width, height);
    this.composer.setSize(width, height);
  }

  getRenderer(): THREE.WebGLRenderer {
    return this.renderer;
  }

  getRenderInfo(): THREE.WebGLInfo {
    return this.renderer.info;
  }

  updateConfig(updates: Partial<RenderPipelineConfig>): void {
    if (updates.toneMappingExposure !== undefined) {
      this.renderer.toneMappingExposure = updates.toneMappingExposure;
    }
    if (updates.toneMapping !== undefined) {
      this.renderer.toneMapping = updates.toneMapping;
    }
  }

  dispose(): void {
    this.renderer.dispose();
    this.composer.dispose();
  }
}

// Usage
const pipeline = new TypedRenderPipeline(
  document.querySelector('canvas')!,
  scene,
  camera,
  {
    bloom: { enabled: true, strength: 0.6, threshold: 0.9 },
    antialias: 'smaa',
    toneMappingExposure: 1.2
  }
);

function animate(): void {
  requestAnimationFrame(animate);
  pipeline.render();
}
```

## Best Practices

1. **Use discriminated unions for object types** - The `kind` discriminator pattern works naturally with Three.js's scene graph where objects have different capabilities.
2. **Create type guard functions for `isMesh`, `isLight`, etc.** - Reusable type guards are cleaner than repeated `as THREE.Mesh` assertions and safer because they check at runtime.
3. **Type your userData** - Define interfaces for `userData` properties to get autocompletion and validation on custom object metadata.
4. **Use factory patterns with generics** - Material factories and object creators benefit from generic return types that flow through to the caller.
5. **Avoid `any` in traverse callbacks** - The `traverse()` callback receives `Object3D`. Use type guards to narrow before accessing type-specific properties.
6. **Make state machines type-safe** - Animation states, scene states, and UI states should use string literal union types to prevent invalid state transitions.

## Common Pitfalls

1. **Overusing type assertions (`as`)** - Every `as` assertion is an escape hatch that bypasses type checking. Prefer type guards that validate at runtime.
2. **Not handling material arrays** - `mesh.material` can be `Material | Material[]`. Always check with `Array.isArray()` in typed code.
3. **Losing type information in containers** - Storing typed objects in `Map<string, THREE.Object3D>` loses specific types. Use discriminated unions or separate maps per type.
4. **Incorrectly typing event listeners** - Three.js event types differ from DOM event types. Check the specific Three.js class's event map definition.
5. **Generic over-engineering** - Not every function needs to be generic. Use generics when you have a concrete need for type parameterization, not as a default.

## Performance Considerations

- TypeScript types are completely erased at compile time. Generics, interfaces, and type guards based on `typeof` or property checks add no runtime overhead.
- Type guard functions that check `isMesh`, `isLight`, etc., add a negligible property lookup (single boolean check) per call.
- Factory patterns with material caching prevent unnecessary material creation, which is a real performance improvement (material compilation is expensive).
- Discriminated unions compile to simple string comparisons, which are extremely fast.

## References

- [TypeScript Handbook: Advanced Types](https://www.typescriptlang.org/docs/handbook/2/types-from-types.html)
- [Three.js TypeScript Types (GitHub)](https://github.com/three-types/three-ts-types)
- [Mastering Three.js with TypeScript](https://www.xjavascript.com/blog/threejs-typescript/)
- [TypeScript Discriminated Unions](https://www.typescriptlang.org/docs/handbook/2/narrowing.html#discriminated-unions)
- [Mastering TypeScript: Advanced Patterns](https://www.javacodegeeks.com/2025/09/mastering-typescript-advanced-patterns-for-safer-frontend-code.html)

## Related Topics

- [Type Definitions and Strict Mode](./type-definitions-and-strict-mode.md)
- [Generic Helpers and Utilities](./generic-helpers-and-utilities.md)
- [Instancing and Batching](../14-performance-optimization/instancing-and-batching.md)
