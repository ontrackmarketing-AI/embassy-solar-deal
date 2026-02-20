# Generic Helpers and Utilities
> Category: 26 - TypeScript Integration | Difficulty: Advanced | Three.js r170+

## Overview

Reusable typed helper functions and utility types form the foundation of a maintainable Three.js TypeScript codebase. These utilities encapsulate common operations -- creating objects, managing animations, handling events, and manipulating the scene graph -- in type-safe wrappers that prevent errors and improve developer experience through autocompletion.

Generic helpers go beyond simple type annotations. They use TypeScript's type system to enforce constraints (ensuring a function only accepts meshes with standard materials), infer return types (automatically knowing what type a loader returns), and create flexible APIs that work with any Three.js object type while maintaining full type safety.

This guide provides a library of typed utility functions, generic object creators, animation helpers, event systems, and utility types specifically designed for Three.js applications.

## Prerequisites

- Advanced TypeScript knowledge (generics, conditional types, mapped types, infer)
- Experience with Three.js object hierarchy and lifecycle
- Understanding of the Observer and Strategy patterns
- Familiarity with TypeScript utility types (Partial, Required, Pick, Omit)

## Core Concepts

### Typed Object Creators

Generic functions for creating Three.js objects with type safety:

```typescript
import * as THREE from 'three';

// Generic mesh creator with inferred types
function createMesh<
  G extends THREE.BufferGeometry,
  M extends THREE.Material
>(
  geometry: G,
  material: M,
  options?: {
    position?: [number, number, number];
    rotation?: [number, number, number];
    scale?: [number, number, number];
    castShadow?: boolean;
    receiveShadow?: boolean;
    name?: string;
  }
): THREE.Mesh<G, M> {
  const mesh = new THREE.Mesh(geometry, material);

  if (options?.position) mesh.position.set(...options.position);
  if (options?.rotation) mesh.rotation.set(...options.rotation);
  if (options?.scale) mesh.scale.set(...options.scale);
  if (options?.castShadow !== undefined) mesh.castShadow = options.castShadow;
  if (options?.receiveShadow !== undefined) mesh.receiveShadow = options.receiveShadow;
  if (options?.name) mesh.name = options.name;

  return mesh;
}

// Usage: return type is fully inferred
const cube = createMesh(
  new THREE.BoxGeometry(1, 1, 1),
  new THREE.MeshStandardMaterial({ color: 0x44aa88 }),
  { position: [0, 1, 0], castShadow: true, name: 'cube' }
);
// cube is THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial>
// cube.material.roughness is accessible (MeshStandardMaterial property)

// Generic group creator
function createGroup(
  children: THREE.Object3D[],
  options?: {
    position?: [number, number, number];
    name?: string;
  }
): THREE.Group {
  const group = new THREE.Group();

  children.forEach((child) => group.add(child));

  if (options?.position) group.position.set(...options.position);
  if (options?.name) group.name = options.name;

  return group;
}
```

### Utility Types for Three.js

Custom utility types that extend TypeScript's built-in utilities for Three.js:

```typescript
import * as THREE from 'three';

// Extract the material type from a mesh
type MeshMaterial<T extends THREE.Mesh> =
  T extends THREE.Mesh<any, infer M> ? M : never;

// Extract the geometry type from a mesh
type MeshGeometry<T extends THREE.Mesh> =
  T extends THREE.Mesh<infer G, any> ? G : never;

// Material properties that can be animated
type AnimatableMaterialProps<M extends THREE.Material> = {
  [K in keyof M]: M[K] extends number ? K : never;
}[keyof M];

// Usage:
type StandardAnimatable = AnimatableMaterialProps<THREE.MeshStandardMaterial>;
// Includes: 'opacity', 'roughness', 'metalness', 'envMapIntensity', etc.

// Vector-like tuple type
type Vec3Tuple = [number, number, number];
type Vec2Tuple = [number, number];

// Ensure a type has position/rotation/scale
type Transformable = {
  position: THREE.Vector3;
  rotation: THREE.Euler;
  scale: THREE.Vector3;
};

// Deep partial for nested config objects
type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends object ? DeepPartial<T[K]> : T[K];
};

// Material config that matches Three.js constructor parameters
type MaterialConfig<T extends THREE.Material> =
  T extends new (params: infer P) => any ? Partial<P> : never;

// Usage:
function createMaterial<T extends new (params: any) => THREE.Material>(
  MaterialClass: T,
  config: T extends new (params: infer P) => any ? Partial<P> : never
): InstanceType<T> {
  return new MaterialClass(config) as InstanceType<T>;
}

const mat = createMaterial(THREE.MeshStandardMaterial, {
  color: 0xff0000,
  roughness: 0.5,
  metalness: 0.8
});
// mat is MeshStandardMaterial with full type safety on config
```

### Type-Safe Animation Helpers

Helpers for common animation operations with full type safety:

```typescript
import * as THREE from 'three';

// Typed tween function
interface TweenOptions<T> {
  target: T;
  property: keyof T & string;
  from?: number;
  to: number;
  duration: number;
  easing?: (t: number) => number;
  onUpdate?: (value: number) => void;
  onComplete?: () => void;
}

class TypedTween<T extends Record<string, any>> {
  private startTime: number = 0;
  private options: TweenOptions<T>;
  private startValue: number;
  private running = false;

  constructor(options: TweenOptions<T>) {
    this.options = options;
    this.startValue = options.from ?? (options.target[options.property] as number);
  }

  start(): this {
    this.startTime = performance.now();
    this.startValue = this.options.from ?? (this.options.target[this.options.property] as number);
    this.running = true;
    return this;
  }

  update(time: number): boolean {
    if (!this.running) return false;

    const elapsed = time - this.startTime;
    let t = Math.min(elapsed / (this.options.duration * 1000), 1);

    if (this.options.easing) {
      t = this.options.easing(t);
    }

    const value = this.startValue + (this.options.to - this.startValue) * t;
    (this.options.target as any)[this.options.property] = value;

    this.options.onUpdate?.(value);

    if (t >= 1) {
      this.running = false;
      this.options.onComplete?.();
      return false;
    }

    return true;
  }
}

// Easing functions
const Easing = {
  linear: (t: number) => t,
  easeInQuad: (t: number) => t * t,
  easeOutQuad: (t: number) => t * (2 - t),
  easeInOutQuad: (t: number) => t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t,
  easeOutCubic: (t: number) => (--t) * t * t + 1,
  easeInOutCubic: (t: number) =>
    t < 0.5 ? 4 * t * t * t : (t - 1) * (2 * t - 2) * (2 * t - 2) + 1
} as const;

// Usage
const material = new THREE.MeshStandardMaterial({ opacity: 1, transparent: true });

const fadeOut = new TypedTween({
  target: material,
  property: 'opacity',
  to: 0,
  duration: 1.5,
  easing: Easing.easeOutQuad,
  onComplete: () => console.log('Fade complete')
});

fadeOut.start();

// In animation loop
function animate(): void {
  fadeOut.update(performance.now());
}
```

### Typed Event System

A generic event system for Three.js objects:

```typescript
type EventCallback<T = any> = (data: T) => void;

interface EventDefinition {
  [eventName: string]: any;
}

class TypedEventEmitter<E extends EventDefinition> {
  private listeners: Map<keyof E, Set<EventCallback>> = new Map();

  on<K extends keyof E>(event: K, callback: EventCallback<E[K]>): () => void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(callback);

    // Return unsubscribe function
    return () => {
      this.listeners.get(event)?.delete(callback);
    };
  }

  once<K extends keyof E>(event: K, callback: EventCallback<E[K]>): void {
    const wrapper: EventCallback<E[K]> = (data) => {
      callback(data);
      this.listeners.get(event)?.delete(wrapper);
    };
    this.on(event, wrapper);
  }

  emit<K extends keyof E>(event: K, data: E[K]): void {
    this.listeners.get(event)?.forEach((callback) => callback(data));
  }

  off<K extends keyof E>(event: K, callback?: EventCallback<E[K]>): void {
    if (callback) {
      this.listeners.get(event)?.delete(callback);
    } else {
      this.listeners.delete(event);
    }
  }

  removeAllListeners(): void {
    this.listeners.clear();
  }
}

// Define events for a 3D scene
interface SceneEvents {
  objectSelected: { object: THREE.Object3D; point: THREE.Vector3 };
  objectDeselected: { object: THREE.Object3D };
  cameraMove: { position: THREE.Vector3; target: THREE.Vector3 };
  sceneLoaded: { loadTime: number; objectCount: number };
  error: { message: string; source: string };
}

// Usage
const events = new TypedEventEmitter<SceneEvents>();

// Type-safe subscription
const unsub = events.on('objectSelected', ({ object, point }) => {
  // object is typed as THREE.Object3D
  // point is typed as THREE.Vector3
  console.log(`Selected ${object.name} at ${point.toArray()}`);
});

// Type-safe emission
events.emit('objectSelected', {
  object: mesh,
  point: new THREE.Vector3(1, 2, 3)
});

// TypeScript error: wrong event data shape
// events.emit('objectSelected', { wrong: 'data' });

// Unsubscribe
unsub();
```

### Object Pool for Three.js

A typed object pool to reduce garbage collection:

```typescript
import * as THREE from 'three';

class TypedObjectPool<T> {
  private available: T[] = [];
  private active: Set<T> = new Set();
  private factory: () => T;
  private reset: (item: T) => void;

  constructor(
    factory: () => T,
    reset: (item: T) => void,
    initialSize = 10
  ) {
    this.factory = factory;
    this.reset = reset;

    for (let i = 0; i < initialSize; i++) {
      this.available.push(factory());
    }
  }

  acquire(): T {
    let item: T;

    if (this.available.length > 0) {
      item = this.available.pop()!;
    } else {
      item = this.factory();
    }

    this.active.add(item);
    return item;
  }

  release(item: T): void {
    if (!this.active.has(item)) return;

    this.active.delete(item);
    this.reset(item);
    this.available.push(item);
  }

  releaseAll(): void {
    this.active.forEach((item) => {
      this.reset(item);
      this.available.push(item);
    });
    this.active.clear();
  }

  get activeCount(): number {
    return this.active.size;
  }

  get availableCount(): number {
    return this.available.length;
  }
}

// Typed vector pool
const vectorPool = new TypedObjectPool(
  () => new THREE.Vector3(),
  (v) => v.set(0, 0, 0),
  50
);

// Usage
const tempVec = vectorPool.acquire();
tempVec.set(1, 2, 3);
// ... use tempVec ...
vectorPool.release(tempVec);

// Typed matrix pool
const matrixPool = new TypedObjectPool(
  () => new THREE.Matrix4(),
  (m) => m.identity(),
  20
);

// Typed mesh pool for particle-like systems
const bulletPool = new TypedObjectPool(
  () => {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.1, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffff00 })
    );
    mesh.visible = false;
    return mesh;
  },
  (mesh) => {
    mesh.visible = false;
    mesh.position.set(0, 0, 0);
    mesh.scale.set(1, 1, 1);
  },
  100
);
```

## Complete Code Examples

### Example 1: Type-Safe Scene Builder

```typescript
import * as THREE from 'three';

// Builder pattern with method chaining and type accumulation
class SceneBuilder {
  private scene: THREE.Scene;
  private lights: THREE.Light[] = [];
  private meshes: THREE.Mesh[] = [];

  constructor() {
    this.scene = new THREE.Scene();
  }

  setBackground(color: number | THREE.Color | THREE.Texture): this {
    if (typeof color === 'number') {
      this.scene.background = new THREE.Color(color);
    } else {
      this.scene.background = color;
    }
    return this;
  }

  setFog(type: 'linear', color: number, near: number, far: number): this;
  setFog(type: 'exponential', color: number, density: number): this;
  setFog(type: string, color: number, nearOrDensity: number, far?: number): this {
    if (type === 'linear' && far !== undefined) {
      this.scene.fog = new THREE.Fog(color, nearOrDensity, far);
    } else {
      this.scene.fog = new THREE.FogExp2(color, nearOrDensity);
    }
    return this;
  }

  addDirectionalLight(
    color: number,
    intensity: number,
    position: [number, number, number],
    shadow = false
  ): this {
    const light = new THREE.DirectionalLight(color, intensity);
    light.position.set(...position);

    if (shadow) {
      light.castShadow = true;
      light.shadow.mapSize.set(2048, 2048);
      light.shadow.camera.near = 0.5;
      light.shadow.camera.far = 100;
      const d = 20;
      light.shadow.camera.left = -d;
      light.shadow.camera.right = d;
      light.shadow.camera.top = d;
      light.shadow.camera.bottom = -d;
    }

    this.lights.push(light);
    this.scene.add(light);
    return this;
  }

  addAmbientLight(color: number, intensity: number): this {
    const light = new THREE.AmbientLight(color, intensity);
    this.lights.push(light);
    this.scene.add(light);
    return this;
  }

  addMesh<G extends THREE.BufferGeometry, M extends THREE.Material>(
    geometry: G,
    material: M,
    transform?: {
      position?: [number, number, number];
      rotation?: [number, number, number];
      scale?: [number, number, number];
      name?: string;
    }
  ): this {
    const mesh = new THREE.Mesh(geometry, material);

    if (transform?.position) mesh.position.set(...transform.position);
    if (transform?.rotation) mesh.rotation.set(...transform.rotation);
    if (transform?.scale) mesh.scale.set(...transform.scale);
    if (transform?.name) mesh.name = transform.name;

    mesh.castShadow = true;
    mesh.receiveShadow = true;

    this.meshes.push(mesh);
    this.scene.add(mesh);
    return this;
  }

  addGround(size: number, material: THREE.Material): this {
    const geometry = new THREE.PlaneGeometry(size, size);
    const ground = new THREE.Mesh(geometry, material);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    ground.name = 'ground';

    this.scene.add(ground);
    return this;
  }

  build(): { scene: THREE.Scene; lights: THREE.Light[]; meshes: THREE.Mesh[] } {
    return {
      scene: this.scene,
      lights: this.lights,
      meshes: this.meshes
    };
  }
}

// Usage with fluent API
const { scene, lights, meshes } = new SceneBuilder()
  .setBackground(0x1a1a2e)
  .setFog('linear', 0x1a1a2e, 10, 100)
  .addAmbientLight(0xffffff, 0.3)
  .addDirectionalLight(0xffffff, 2, [5, 10, 5], true)
  .addGround(100, new THREE.MeshStandardMaterial({ color: 0x333333 }))
  .addMesh(
    new THREE.BoxGeometry(2, 2, 2),
    new THREE.MeshStandardMaterial({ color: 0x44aa88 }),
    { position: [0, 1, 0], name: 'cube' }
  )
  .addMesh(
    new THREE.SphereGeometry(1, 32, 32),
    new THREE.MeshStandardMaterial({ color: 0xaa4488, metalness: 0.8 }),
    { position: [4, 1, 0], name: 'sphere' }
  )
  .build();
```

### Example 2: Typed Dispose Manager

```typescript
import * as THREE from 'three';

type Disposable = { dispose: () => void };

class DisposeManager {
  private tracked: Map<string, Set<Disposable>> = new Map();

  track(category: string, ...items: Disposable[]): void {
    if (!this.tracked.has(category)) {
      this.tracked.set(category, new Set());
    }
    const set = this.tracked.get(category)!;
    items.forEach((item) => set.add(item));
  }

  trackObject3D(category: string, object: THREE.Object3D): void {
    object.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        this.track(category, mesh.geometry);

        const materials = Array.isArray(mesh.material)
          ? mesh.material
          : [mesh.material];

        materials.forEach((mat) => {
          this.track(category, mat);

          // Track all texture properties
          const texProps = [
            'map', 'normalMap', 'roughnessMap', 'metalnessMap',
            'emissiveMap', 'aoMap', 'alphaMap', 'envMap',
            'lightMap', 'displacementMap', 'bumpMap'
          ] as const;

          texProps.forEach((prop) => {
            const tex = (mat as any)[prop] as THREE.Texture | null;
            if (tex) {
              this.track(category, tex);
            }
          });
        });
      }
    });
  }

  disposeCategory(category: string): number {
    const set = this.tracked.get(category);
    if (!set) return 0;

    let count = 0;
    set.forEach((item) => {
      item.dispose();
      count++;
    });

    this.tracked.delete(category);
    return count;
  }

  disposeAll(): number {
    let total = 0;
    this.tracked.forEach((set, category) => {
      total += this.disposeCategory(category);
    });
    return total;
  }

  getStats(): Record<string, number> {
    const stats: Record<string, number> = {};
    this.tracked.forEach((set, category) => {
      stats[category] = set.size;
    });
    return stats;
  }
}

// Usage
const disposer = new DisposeManager();

// Track loaded models
const gltf = await loader.loadAsync('scene.glb');
disposer.trackObject3D('main-scene', gltf.scene);

// Track manually created objects
const texture = await textureLoader.loadAsync('wood.jpg');
const material = new THREE.MeshStandardMaterial({ map: texture });
const geometry = new THREE.BoxGeometry(1, 1, 1);
disposer.track('custom', texture, material, geometry);

// Dispose a category when navigating away
disposer.disposeCategory('main-scene');

// Check what is being tracked
console.log(disposer.getStats());
// { 'custom': 3 }

// Dispose everything on app shutdown
disposer.disposeAll();
```

### Example 3: Type-Safe Input Manager

```typescript
import * as THREE from 'three';

interface InputState {
  mouse: {
    position: THREE.Vector2;
    normalizedPosition: THREE.Vector2;
    buttons: Set<number>;
    wheel: number;
  };
  keyboard: {
    keys: Set<string>;
    shift: boolean;
    ctrl: boolean;
    alt: boolean;
  };
  touch: {
    active: boolean;
    touches: Map<number, THREE.Vector2>;
    pinchDistance: number | null;
  };
}

interface InputEvents {
  click: { position: THREE.Vector2; button: number };
  doubleClick: { position: THREE.Vector2 };
  dragStart: { position: THREE.Vector2 };
  dragMove: { position: THREE.Vector2; delta: THREE.Vector2 };
  dragEnd: { position: THREE.Vector2 };
  keyDown: { key: string; repeat: boolean };
  keyUp: { key: string };
  pinch: { scale: number; center: THREE.Vector2 };
}

class TypedInputManager extends TypedEventEmitter<InputEvents> {
  readonly state: Readonly<InputState>;
  private mutableState: InputState;
  private domElement: HTMLElement;
  private isDragging = false;
  private dragStart = new THREE.Vector2();

  constructor(domElement: HTMLElement) {
    super();
    this.domElement = domElement;

    this.mutableState = {
      mouse: {
        position: new THREE.Vector2(),
        normalizedPosition: new THREE.Vector2(),
        buttons: new Set(),
        wheel: 0
      },
      keyboard: {
        keys: new Set(),
        shift: false,
        ctrl: false,
        alt: false
      },
      touch: {
        active: false,
        touches: new Map(),
        pinchDistance: null
      }
    };

    this.state = this.mutableState;
    this.bindEvents();
  }

  private bindEvents(): void {
    const el = this.domElement;

    el.addEventListener('mousemove', this.onMouseMove);
    el.addEventListener('mousedown', this.onMouseDown);
    el.addEventListener('mouseup', this.onMouseUp);
    el.addEventListener('dblclick', this.onDoubleClick);
    el.addEventListener('wheel', this.onWheel, { passive: true });

    document.addEventListener('keydown', this.onKeyDown);
    document.addEventListener('keyup', this.onKeyUp);

    el.addEventListener('touchstart', this.onTouchStart, { passive: false });
    el.addEventListener('touchmove', this.onTouchMove, { passive: false });
    el.addEventListener('touchend', this.onTouchEnd);
  }

  private onMouseMove = (e: MouseEvent): void => {
    const rect = this.domElement.getBoundingClientRect();
    this.mutableState.mouse.position.set(e.clientX, e.clientY);
    this.mutableState.mouse.normalizedPosition.set(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );

    if (this.isDragging) {
      const delta = new THREE.Vector2(
        e.clientX - this.dragStart.x,
        e.clientY - this.dragStart.y
      );
      this.emit('dragMove', {
        position: this.mutableState.mouse.normalizedPosition.clone(),
        delta
      });
    }
  };

  private onMouseDown = (e: MouseEvent): void => {
    this.mutableState.mouse.buttons.add(e.button);
    this.isDragging = true;
    this.dragStart.set(e.clientX, e.clientY);
    this.emit('dragStart', {
      position: this.mutableState.mouse.normalizedPosition.clone()
    });
  };

  private onMouseUp = (e: MouseEvent): void => {
    this.mutableState.mouse.buttons.delete(e.button);

    if (this.isDragging) {
      this.isDragging = false;
      this.emit('dragEnd', {
        position: this.mutableState.mouse.normalizedPosition.clone()
      });
    }

    this.emit('click', {
      position: this.mutableState.mouse.normalizedPosition.clone(),
      button: e.button
    });
  };

  private onDoubleClick = (_e: MouseEvent): void => {
    this.emit('doubleClick', {
      position: this.mutableState.mouse.normalizedPosition.clone()
    });
  };

  private onWheel = (e: WheelEvent): void => {
    this.mutableState.mouse.wheel = e.deltaY;
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    this.mutableState.keyboard.keys.add(e.key);
    this.mutableState.keyboard.shift = e.shiftKey;
    this.mutableState.keyboard.ctrl = e.ctrlKey;
    this.mutableState.keyboard.alt = e.altKey;
    this.emit('keyDown', { key: e.key, repeat: e.repeat });
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.mutableState.keyboard.keys.delete(e.key);
    this.mutableState.keyboard.shift = e.shiftKey;
    this.mutableState.keyboard.ctrl = e.ctrlKey;
    this.mutableState.keyboard.alt = e.altKey;
    this.emit('keyUp', { key: e.key });
  };

  private onTouchStart = (e: TouchEvent): void => {
    e.preventDefault();
    this.mutableState.touch.active = true;

    for (const touch of Array.from(e.changedTouches)) {
      this.mutableState.touch.touches.set(
        touch.identifier,
        new THREE.Vector2(touch.clientX, touch.clientY)
      );
    }
  };

  private onTouchMove = (e: TouchEvent): void => {
    e.preventDefault();

    for (const touch of Array.from(e.changedTouches)) {
      this.mutableState.touch.touches.set(
        touch.identifier,
        new THREE.Vector2(touch.clientX, touch.clientY)
      );
    }

    // Pinch detection
    if (this.mutableState.touch.touches.size === 2) {
      const points = Array.from(this.mutableState.touch.touches.values());
      const distance = points[0].distanceTo(points[1]);

      if (this.mutableState.touch.pinchDistance !== null) {
        const scale = distance / this.mutableState.touch.pinchDistance;
        const center = new THREE.Vector2()
          .addVectors(points[0], points[1])
          .multiplyScalar(0.5);
        this.emit('pinch', { scale, center });
      }

      this.mutableState.touch.pinchDistance = distance;
    }
  };

  private onTouchEnd = (e: TouchEvent): void => {
    for (const touch of Array.from(e.changedTouches)) {
      this.mutableState.touch.touches.delete(touch.identifier);
    }

    if (this.mutableState.touch.touches.size < 2) {
      this.mutableState.touch.pinchDistance = null;
    }

    if (this.mutableState.touch.touches.size === 0) {
      this.mutableState.touch.active = false;
    }
  };

  isKeyDown(key: string): boolean {
    return this.mutableState.keyboard.keys.has(key);
  }

  isMouseButtonDown(button: number): boolean {
    return this.mutableState.mouse.buttons.has(button);
  }

  dispose(): void {
    const el = this.domElement;
    el.removeEventListener('mousemove', this.onMouseMove);
    el.removeEventListener('mousedown', this.onMouseDown);
    el.removeEventListener('mouseup', this.onMouseUp);
    el.removeEventListener('dblclick', this.onDoubleClick);
    document.removeEventListener('keydown', this.onKeyDown);
    document.removeEventListener('keyup', this.onKeyUp);
    el.removeEventListener('touchstart', this.onTouchStart);
    el.removeEventListener('touchmove', this.onTouchMove);
    el.removeEventListener('touchend', this.onTouchEnd);
    this.removeAllListeners();
  }
}

// Usage
const input = new TypedInputManager(renderer.domElement);

input.on('click', ({ position, button }) => {
  if (button === 0) {
    raycaster.setFromCamera(position, camera);
    // ... handle click
  }
});

input.on('keyDown', ({ key }) => {
  if (key === 'Escape') {
    deselectAll();
  }
});

input.on('pinch', ({ scale }) => {
  camera.zoom *= scale;
  camera.updateProjectionMatrix();
});
```

## Best Practices

1. **Use object pools for frequently created/destroyed objects** - Vector3, Matrix4, and Quaternion allocations are a common source of GC pressure. Pools eliminate this.
2. **Return unsubscribe functions from event subscriptions** - This pattern prevents memory leaks from forgotten event listeners.
3. **Make helper return types flow through generics** - A `createMesh<G, M>()` returning `Mesh<G, M>` preserves the specific geometry and material types for downstream code.
4. **Use builder patterns for complex configurations** - Scene setup, material creation, and post-processing pipelines benefit from fluent builder APIs.
5. **Create dispose managers early** - Track all GPU resources from creation to ensure nothing leaks when scenes change.
6. **Keep utility functions pure where possible** - Pure functions (no side effects) are easier to test and reason about.

## Common Pitfalls

1. **Generic overuse** - Not every function needs generics. Use them when the return type genuinely depends on the input type.
2. **Forgetting to release pooled objects** - Object pools work only if acquired objects are consistently released. Consider using try/finally patterns.
3. **Event listener memory leaks** - Arrow function event handlers cannot be removed with `removeEventListener`. Store references for cleanup.
4. **Over-engineering utility types** - Complex conditional types are hard to debug. Keep utility types simple enough that their behavior is obvious.
5. **Mutable state in typed helpers** - TypeScript's type system does not prevent mutation. Use `Readonly<T>` wrappers and enforce immutability where needed.

## Performance Considerations

- Generic type parameters are erased at compile time. `TypedObjectPool<THREE.Vector3>` compiles to the same JavaScript as an untyped pool.
- Object pools significantly reduce garbage collection pauses in scenes with many temporary Vector3/Matrix4 allocations.
- Typed event systems using Maps and Sets have O(1) subscription/emission performance per listener.
- Builder patterns with method chaining create one temporary object per method call. This is negligible for scene setup (called once) but should be avoided in render loops.

## References

- [TypeScript Handbook: Generics](https://www.typescriptlang.org/docs/handbook/2/generics.html)
- [TypeScript Handbook: Utility Types](https://www.typescriptlang.org/docs/handbook/utility-types.html)
- [Three.js TypeScript Types (GitHub)](https://github.com/three-types/three-ts-types)
- [TypeScript Conditional Types](https://www.typescriptlang.org/docs/handbook/2/conditional-types.html)

## Related Topics

- [Type Definitions and Strict Mode](./type-definitions-and-strict-mode.md)
- [TypeScript Patterns for Three.js](./typescript-patterns-for-threejs.md)
- [Profiling and Monitoring](../14-performance-optimization/profiling-and-monitoring.md)
