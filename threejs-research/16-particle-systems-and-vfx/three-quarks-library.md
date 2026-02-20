# three.quarks Particle System Library
> Category: 16 - Particle Systems and VFX | Difficulty: Intermediate | Three.js r170+

## Overview

three.quarks is a high-performance, general-purpose particle system and visual effects (VFX) engine built specifically for Three.js. It provides a feature-rich particle system with parity to Unity's Shuriken Particle System, making it one of the most comprehensive particle libraries available for the web. The library is written in TypeScript and supports both three.js and React Three Fiber projects.

The library computes most particle information on the CPU and uses customized shaders, instancing, and batch techniques to render particles with as few draw calls as possible. This architecture allows thousands of particles to be rendered efficiently. three.quarks supports JSON serialization for saving and loading complete particle systems, sub-emitters for emitting child particle systems from parent particles, and sprite sheet animation support for animated textures.

With over 20 built-in behaviors, multiple emitter shapes, and a dedicated visual editor (three.quarks-editor), it provides a complete workflow for creating complex VFX effects in web-based 3D applications.

## Prerequisites

- Solid understanding of Three.js scene graph and rendering loop
- Familiarity with particle system concepts (emitters, lifetimes, behaviors)
- Knowledge of Three.js materials and blending modes
- Understanding of vector math and color spaces
- Node.js and npm for installation

## Core Concepts

### Installation and Setup

```bash
npm install three.quarks
```

The foundation of three.quarks revolves around three key classes: `ParticleSystem`, emitter shapes, and `BatchedRenderer`.

### BatchedRenderer

Every three.quarks application needs exactly one `BatchedRenderer`. It aggregates all particle systems and batches those with the same rendering pipeline into a single `VFXBatch`, minimizing draw calls.

```javascript
import * as THREE from 'three';
import { BatchedRenderer } from 'three.quarks';

const scene = new THREE.Scene();
const batchedRenderer = new BatchedRenderer();
scene.add(batchedRenderer);

// In animation loop
function animate() {
  const delta = clock.getDelta();
  batchedRenderer.update(delta);
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
```

### ParticleSystem Configuration

A `ParticleSystem` defines emission behavior, initial particle properties, and lifetime behaviors. The constructor accepts a configuration object with the following key properties:

```javascript
import {
  ParticleSystem,
  SphereEmitter,
  ConstantValue,
  IntervalValue,
  ConstantColor,
  BatchedRenderer,
} from 'three.quarks';

const particleSystem = new ParticleSystem({
  duration: 5,
  looping: true,
  startLife: new IntervalValue(1, 3),
  startSpeed: new ConstantValue(5),
  startSize: new ConstantValue(0.5),
  startColor: new ConstantColor(new THREE.Vector4(1, 0.5, 0.1, 1)),
  worldSpace: true,
  maxParticle: 1000,
  emissionOverTime: new ConstantValue(100),
  shape: new SphereEmitter({ radius: 1, thickness: 1 }),
  material: new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    blending: THREE.AdditiveBlending,
  }),
  behaviors: [],
});

scene.add(particleSystem.emitter);
batchedRenderer.addSystem(particleSystem);
```

### Value Generators

three.quarks provides several value generator types for dynamically assigning properties:

| Generator | Description | Example |
|-----------|-------------|---------|
| `ConstantValue` | Fixed value for all particles | `new ConstantValue(5)` |
| `IntervalValue` | Random value within a range | `new IntervalValue(1, 3)` |
| `PiecewiseBezier` | Curve-based interpolation | `new PiecewiseBezier(...)` |
| `ConstantColor` | Fixed RGBA color | `new ConstantColor(new Vector4(1,0,0,1))` |
| `ColorRange` | Random color in a range | `new ColorRange(colorA, colorB)` |
| `Gradient` | Multi-stop color gradient | `new Gradient(colors, alphas)` |

### Emitter Shapes

three.quarks supports a wide variety of emission shapes:

**PointEmitter** - Emits from a single point with random directional velocity:
```javascript
import { PointEmitter } from 'three.quarks';
const shape = new PointEmitter();
```

**SphereEmitter** - Emits from a spherical volume or surface:
```javascript
import { SphereEmitter, EmitterMode, ConstantValue } from 'three.quarks';

const shape = new SphereEmitter({
  radius: 2,
  thickness: 1,       // 0 = surface only, 1 = full volume
  arc: Math.PI * 2,   // emission angle in radians
  mode: EmitterMode.Random,
  spread: 0,
  speed: new ConstantValue(1),
});
```

**ConeEmitter** - Directional emission in a cone shape:
```javascript
import { ConeEmitter } from 'three.quarks';

const shape = new ConeEmitter({
  radius: 0.5,
  angle: Math.PI / 8,
  thickness: 1,
  arc: Math.PI * 2,
});
```

**CircleEmitter** - Planar circular emission:
```javascript
import { CircleEmitter } from 'three.quarks';

const shape = new CircleEmitter({
  radius: 3,
  thickness: 0,  // 0 = edge only
  arc: Math.PI * 2,
});
```

**DonutEmitter** - Torus-shaped emission:
```javascript
import { DonutEmitter } from 'three.quarks';

const shape = new DonutEmitter({
  radius: 3,
  donutRadius: 0.5,
  thickness: 1,
  arc: Math.PI * 2,
});
```

**RectangleEmitter** - Rectangular area emission:
```javascript
import { RectangleEmitter } from 'three.quarks';

const shape = new RectangleEmitter({
  width: 4,
  height: 2,
  thickness: 0,  // 0 = perimeter, 1 = full area
});
```

**GridEmitter** - Regular grid pattern emission:
```javascript
import { GridEmitter } from 'three.quarks';

const shape = new GridEmitter({
  width: 4,
  height: 4,
  column: 5,
  row: 5,
});
```

**MeshSurfaceEmitter** - Emits from a 3D mesh surface:
```javascript
import { MeshSurfaceEmitter } from 'three.quarks';

const geometry = new THREE.TorusKnotGeometry(1, 0.3, 100, 16);
const shape = new MeshSurfaceEmitter(geometry);
```

### Emitter Modes

| Mode | Behavior |
|------|----------|
| `EmitterMode.Random` | Particles emitted randomly within the shape (default) |
| `EmitterMode.Loop` | Emission point moves in a repeating pattern |
| `EmitterMode.PingPong` | Emission point moves back and forth |
| `EmitterMode.Burst` | All particles emitted at once across the shape |

### Behaviors

Behaviors modify particles over their lifetime. They are added to the `behaviors` array in the ParticleSystem configuration.

**SizeOverLife** - Modifies particle size using Bezier curves:
```javascript
import { SizeOverLife, PiecewiseBezier, Bezier } from 'three.quarks';

new SizeOverLife(
  new PiecewiseBezier([[new Bezier(0, 0.5, 1, 1), 0]])
)
```

**ColorOverLife** - Gradient-based color transitions:
```javascript
import { ColorOverLife, Gradient } from 'three.quarks';

new ColorOverLife(
  new Gradient(
    [
      [new THREE.Vector3(1, 0.5, 0.1), 0],   // orange at start
      [new THREE.Vector3(1, 0, 0), 0.5],       // red at midpoint
      [new THREE.Vector3(0.1, 0.1, 0.1), 1],   // dark gray at end
    ],
    [
      [1, 0],    // fully opaque at start
      [0, 1],    // transparent at end
    ]
  )
)
```

**ApplyForce** - Physics-based directional force:
```javascript
import { ApplyForce, ConstantValue } from 'three.quarks';

new ApplyForce(
  new THREE.Vector3(0, 5, 0),     // direction
  new ConstantValue(1)             // magnitude
)
```

**SpeedOverLife** - Modifies velocity over the particle lifetime:
```javascript
import { SpeedOverLife, PiecewiseBezier, Bezier } from 'three.quarks';

new SpeedOverLife(
  new PiecewiseBezier([[new Bezier(1, 0.8, 0.3, 0), 0]])
)
```

**RotationOverLife** - Rotates particles over their lifetime:
```javascript
import { RotationOverLife, ConstantValue } from 'three.quarks';

new RotationOverLife(new ConstantValue(Math.PI))
```

**TurbulenceField** - Adds organic, noise-based motion:
```javascript
import { TurbulenceField } from 'three.quarks';

new TurbulenceField(
  new THREE.Vector3(1, 1, 1),  // scale
  4,                            // octaves
  new THREE.Vector3(0, 0, 0),  // offset
  0.5                           // intensity
)
```

### Burst Emission

Schedule particles to be released at specific moments:

```javascript
const particleSystem = new ParticleSystem({
  // ...other options
  emissionOverTime: new ConstantValue(0),
  emissionBursts: [
    {
      time: 0,
      count: new ConstantValue(50),
      cycle: 3,
      interval: 0.5,
      probability: 1,
    },
  ],
});
```

### Rendering Modes

three.quarks supports four rendering modes:

| Mode | Description |
|------|-------------|
| `RenderMode.BillBoard` | Camera-facing flat quads (most common) |
| `RenderMode.StretchedBillBoard` | Velocity-aligned stretched quads |
| `RenderMode.Mesh` | Full 3D mesh per particle |
| `RenderMode.Trail` | Trail/ribbon behind each particle |

```javascript
import { RenderMode } from 'three.quarks';

const particleSystem = new ParticleSystem({
  // ...
  renderMode: RenderMode.BillBoard,
  // For StretchedBillBoard:
  // speedFactor: 0.5,
  // lengthFactor: 2,
});
```

## Complete Code Examples

### Example 1: Fire Effect

```javascript
import * as THREE from 'three';
import {
  BatchedRenderer,
  ParticleSystem,
  ConeEmitter,
  ConstantValue,
  IntervalValue,
  ConstantColor,
  SizeOverLife,
  ColorOverLife,
  SpeedOverLife,
  PiecewiseBezier,
  Bezier,
  Gradient,
  RenderMode,
} from 'three.quarks';

function createFireEffect(scene, batchedRenderer) {
  const fireTexture = new THREE.TextureLoader().load('/textures/particle.png');

  const fireSystem = new ParticleSystem({
    duration: 1,
    looping: true,
    startLife: new IntervalValue(0.5, 1.5),
    startSpeed: new ConstantValue(3),
    startSize: new IntervalValue(0.3, 0.8),
    startColor: new ConstantColor(new THREE.Vector4(1, 0.8, 0.3, 1)),
    worldSpace: false,
    maxParticle: 500,
    emissionOverTime: new ConstantValue(80),
    shape: new ConeEmitter({
      radius: 0.3,
      angle: Math.PI / 12,
      thickness: 1,
    }),
    material: new THREE.MeshBasicMaterial({
      map: fireTexture,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
    renderMode: RenderMode.BillBoard,
    behaviors: [
      new SizeOverLife(
        new PiecewiseBezier([
          [new Bezier(0.2, 1, 1, 0.2), 0],
        ])
      ),
      new ColorOverLife(
        new Gradient(
          [
            [new THREE.Vector3(1, 0.8, 0.2), 0],
            [new THREE.Vector3(1, 0.3, 0.05), 0.4],
            [new THREE.Vector3(0.2, 0.05, 0.02), 0.8],
            [new THREE.Vector3(0.05, 0.05, 0.05), 1],
          ],
          [
            [1, 0],
            [0.8, 0.3],
            [0, 1],
          ]
        )
      ),
      new SpeedOverLife(
        new PiecewiseBezier([[new Bezier(1, 0.5, 0.2, 0), 0]])
      ),
    ],
  });

  fireSystem.emitter.position.set(0, 0, 0);
  scene.add(fireSystem.emitter);
  batchedRenderer.addSystem(fireSystem);

  return fireSystem;
}

// Usage
const clock = new THREE.Clock();
const scene = new THREE.Scene();
const batchedRenderer = new BatchedRenderer();
scene.add(batchedRenderer);

const fire = createFireEffect(scene, batchedRenderer);

function animate() {
  requestAnimationFrame(animate);
  batchedRenderer.update(clock.getDelta());
  renderer.render(scene, camera);
}
animate();
```

### Example 2: Explosion with Burst Emission

```javascript
import * as THREE from 'three';
import {
  BatchedRenderer,
  ParticleSystem,
  SphereEmitter,
  ConstantValue,
  IntervalValue,
  ConstantColor,
  SizeOverLife,
  ColorOverLife,
  ApplyForce,
  PiecewiseBezier,
  Bezier,
  Gradient,
  RenderMode,
} from 'three.quarks';

function createExplosion(scene, batchedRenderer, position) {
  // Core flash
  const flashSystem = new ParticleSystem({
    duration: 0.3,
    looping: false,
    startLife: new ConstantValue(0.3),
    startSpeed: new ConstantValue(0),
    startSize: new IntervalValue(3, 5),
    startColor: new ConstantColor(new THREE.Vector4(1, 1, 0.8, 1)),
    worldSpace: true,
    maxParticle: 10,
    emissionOverTime: new ConstantValue(0),
    emissionBursts: [
      { time: 0, count: new ConstantValue(5), cycle: 1, interval: 0.1, probability: 1 },
    ],
    shape: new SphereEmitter({ radius: 0.1, thickness: 1 }),
    material: new THREE.MeshBasicMaterial({
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
    renderMode: RenderMode.BillBoard,
    behaviors: [
      new SizeOverLife(
        new PiecewiseBezier([[new Bezier(1, 2, 2, 0), 0]])
      ),
    ],
  });

  // Debris particles
  const debrisSystem = new ParticleSystem({
    duration: 0.1,
    looping: false,
    startLife: new IntervalValue(1, 3),
    startSpeed: new IntervalValue(5, 15),
    startSize: new IntervalValue(0.1, 0.4),
    startColor: new ConstantColor(new THREE.Vector4(1, 0.6, 0.2, 1)),
    worldSpace: true,
    maxParticle: 200,
    emissionOverTime: new ConstantValue(0),
    emissionBursts: [
      { time: 0, count: new ConstantValue(150), cycle: 1, interval: 0.01, probability: 1 },
    ],
    shape: new SphereEmitter({ radius: 0.5, thickness: 1 }),
    material: new THREE.MeshBasicMaterial({
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
    renderMode: RenderMode.BillBoard,
    behaviors: [
      new ApplyForce(new THREE.Vector3(0, -9.8, 0), new ConstantValue(1)),
      new SizeOverLife(
        new PiecewiseBezier([[new Bezier(1, 1, 0.5, 0), 0]])
      ),
      new ColorOverLife(
        new Gradient(
          [
            [new THREE.Vector3(1, 0.8, 0.3), 0],
            [new THREE.Vector3(0.5, 0.1, 0.02), 0.5],
            [new THREE.Vector3(0.1, 0.1, 0.1), 1],
          ],
          [[1, 0], [0, 1]]
        )
      ),
    ],
  });

  flashSystem.emitter.position.copy(position);
  debrisSystem.emitter.position.copy(position);
  scene.add(flashSystem.emitter);
  scene.add(debrisSystem.emitter);
  batchedRenderer.addSystem(flashSystem);
  batchedRenderer.addSystem(debrisSystem);

  return { flashSystem, debrisSystem };
}
```

### Example 3: Magical Aura with Mesh Surface Emitter

```javascript
import * as THREE from 'three';
import {
  BatchedRenderer,
  ParticleSystem,
  MeshSurfaceEmitter,
  ConstantValue,
  IntervalValue,
  ConstantColor,
  SizeOverLife,
  ColorOverLife,
  RotationOverLife,
  PiecewiseBezier,
  Bezier,
  Gradient,
  RenderMode,
} from 'three.quarks';

function createMagicAura(scene, batchedRenderer, targetMesh) {
  const auraSystem = new ParticleSystem({
    duration: 5,
    looping: true,
    startLife: new IntervalValue(1, 2),
    startSpeed: new ConstantValue(0.5),
    startSize: new IntervalValue(0.05, 0.15),
    startColor: new ConstantColor(new THREE.Vector4(0.2, 0.5, 1, 1)),
    worldSpace: true,
    maxParticle: 300,
    emissionOverTime: new ConstantValue(50),
    shape: new MeshSurfaceEmitter(targetMesh.geometry),
    material: new THREE.MeshBasicMaterial({
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
    renderMode: RenderMode.BillBoard,
    behaviors: [
      new SizeOverLife(
        new PiecewiseBezier([[new Bezier(0, 1, 1, 0), 0]])
      ),
      new ColorOverLife(
        new Gradient(
          [
            [new THREE.Vector3(0.2, 0.5, 1), 0],
            [new THREE.Vector3(0.8, 0.2, 1), 0.5],
            [new THREE.Vector3(0.1, 0.8, 0.5), 1],
          ],
          [[0, 0], [1, 0.2], [1, 0.8], [0, 1]]
        )
      ),
      new RotationOverLife(new ConstantValue(Math.PI * 2)),
    ],
  });

  targetMesh.add(auraSystem.emitter);
  batchedRenderer.addSystem(auraSystem);

  return auraSystem;
}
```

## Best Practices

1. **Use a single BatchedRenderer** per scene to maximize draw call batching. Multiple renderers defeat the purpose of the batching system.
2. **Set appropriate maxParticle values** to avoid over-allocating GPU memory. Match this to the expected peak particle count for the system.
3. **Use worldSpace wisely** - set to `false` when particles should follow the emitter (auras, trails attached to objects), and `true` when particles should remain in place (smoke, sparks).
4. **Choose the right rendering mode** for each effect. BillBoard is cheapest, Mesh is most expensive. Use StretchedBillBoard for fast-moving particles like sparks.
5. **Combine multiple small systems** rather than one complex system for layered effects like explosions (flash + debris + smoke).
6. **Use PiecewiseBezier curves** for smooth, natural-looking transitions in size and speed over lifetime.
7. **Set `depthWrite: false`** on transparent particle materials to prevent z-fighting artifacts.

## Common Pitfalls

1. **Forgetting to call `batchedRenderer.update(delta)`** in the animation loop - particles will not animate without this.
2. **Not adding the emitter to the scene** - the ParticleSystem alone is not enough; `scene.add(particleSystem.emitter)` is required.
3. **Not adding the system to the BatchedRenderer** - call `batchedRenderer.addSystem()` or particles will not render.
4. **Version mismatch** between three.js and three.quarks - verify compatibility before installation.
5. **Using opaque materials for particle effects** - always set `transparent: true` for proper alpha blending.
6. **Not setting `depthWrite: false`** on additive-blended materials, causing particles to obscure each other incorrectly.
7. **Confusing `emissionOverTime` with `emissionBursts`** - the former is particles-per-second, the latter is scheduled instantaneous releases.

## Performance Considerations

- The BatchedRenderer merges all systems with identical render pipelines into single VFXBatch draw calls, dramatically reducing CPU overhead.
- Keep `maxParticle` as low as practical - each particle consumes buffer memory even when inactive.
- Use `RenderMode.BillBoard` over `RenderMode.Mesh` whenever possible, as mesh rendering requires full geometry per particle.
- For large particle counts (10,000+), consider GPU-based approaches or reduce per-particle behavior complexity.
- Texture atlas / sprite sheet animation reuses a single texture for multiple frames, reducing material count and improving batching.
- Non-looping systems with `autoDestroy: true` free resources automatically when complete.
- Profile with the browser's performance tools to identify bottlenecks in large scenes with multiple particle systems.

## References

- [three.quarks GitHub Repository](https://github.com/Alchemist0823/three.quarks)
- [three.quarks Documentation](https://docs.quarks.art/docs)
- [three.quarks Getting Started Guide](https://docs.quarks.art/docs/getting-started)
- [three.quarks Emitters Reference](https://docs.quarks.art/docs/core-components/emitters)
- [three.quarks Visual Editor](https://github.com/Alchemist0823/three.quarks-editor)
- [three.quarks npm Package](https://www.npmjs.com/package/three.quarks)
- [quarks.art - Demo Site](https://quarks.art/runtime)

## Related Topics

- [Custom Particle Systems](./custom-particle-systems.md)
- [Trails and Ribbons](./trails-and-ribbons.md)
- [Wawa VFX](./wawa-vfx.md)
- [Fire, Smoke and Volumetrics](../17-natural-phenomena/fire-smoke-volumetrics.md)
