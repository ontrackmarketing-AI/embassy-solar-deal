# wawa-vfx Library
> Category: 16 - Particle Systems and VFX | Difficulty: Intermediate | Three.js r170+

## Overview

wawa-vfx is a simple and versatile VFX engine for Three.js and React Three Fiber, developed by Wawa Sensei. It provides GPU-accelerated particle effects through a two-component architecture: `VFXParticles` (defines the particle system and rendering properties) and `VFXEmitter` (controls emission behavior). The library emphasizes ease of use while maintaining high performance through instanced rendering.

The library comes in two packages: `wawa-vfx` for React Three Fiber projects and `wawa-vfx-vanilla` for pure Three.js applications. Both share the same underlying API and feature set. With over 40 configurable settings, support for multiple rendering modes, 42 built-in easing functions, and custom shader hooks, wawa-vfx strikes a balance between simplicity and flexibility.

Unlike lower-level approaches that require manual BufferGeometry management, wawa-vfx handles particle lifecycle, instanced rendering, and shader generation automatically. It is well-suited for game effects, interactive product configurators, and creative web experiences that need polished visual effects without deep shader expertise.

## Prerequisites

- Basic understanding of Three.js scene setup and rendering
- Familiarity with npm package management
- For React Three Fiber usage: knowledge of R3F components and hooks
- Understanding of particle system concepts (emission, lifetime, gravity)
- Basic awareness of blending modes and transparency

## Core Concepts

### Installation

For vanilla Three.js:
```bash
npm install wawa-vfx-vanilla
```

For React Three Fiber:
```bash
npm install wawa-vfx
```

### Two-Component Architecture

The library separates concerns into two classes:

**VFXParticles** - Defines the particle system itself: how many particles can exist, how they look, and how they behave globally.

**VFXEmitter** - Defines when, where, and how particles are spawned into the system.

A single VFXParticles system can be shared by multiple VFXEmitter instances, allowing different emission behaviors to feed into the same visual output.

### Vanilla Three.js Setup

```javascript
import * as THREE from 'three';
import { VFXParticles, VFXEmitter } from 'wawa-vfx-vanilla';

// Create scene
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
const renderer = new THREE.WebGLRenderer();

// Create particle system
const particles = new VFXParticles('sparkles', {
  nbParticles: 2000,
  gravity: [0, -3, 0],
  renderMode: 'billboard',
  intensity: 1.5,
  fadeAlpha: true,
  fadeSize: true,
});

// Add particle mesh to scene
scene.add(particles.getMesh());

// Create emitter
const emitter = new VFXEmitter(particles, {
  duration: 1,
  nbParticles: 30,
  spawnMode: 'time',
  loop: true,
  startPositionMin: [-0.5, 0, -0.5],
  startPositionMax: [0.5, 0, 0.5],
  startVelocityMin: [-1, 3, -1],
  startVelocityMax: [1, 6, 1],
  startSizeMin: 0.05,
  startSizeMax: 0.15,
  startLifetimeMin: 1,
  startLifetimeMax: 2,
  startColor: '#ffaa00',
});

// Activate the emitter
emitter.start();

// Animation loop
const clock = new THREE.Clock();
function animate() {
  const delta = clock.getDelta();
  particles.update(delta);
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
animate();
```

### React Three Fiber Setup

```jsx
import { Canvas } from '@react-three/fiber';
import { VFXParticles, VFXEmitter } from 'wawa-vfx';

function SparkleEffect() {
  return (
    <>
      <VFXParticles
        name="sparkles"
        settings={{
          nbParticles: 2000,
          gravity: [0, -3, 0],
          renderMode: 'billboard',
          intensity: 1.5,
          fadeAlpha: true,
          fadeSize: true,
        }}
      />
      <VFXEmitter
        emitter="sparkles"
        settings={{
          duration: 1,
          nbParticles: 30,
          spawnMode: 'time',
          loop: true,
          startPositionMin: [-0.5, 0, -0.5],
          startPositionMax: [0.5, 0, 0.5],
          startVelocityMin: [-1, 3, -1],
          startVelocityMax: [1, 6, 1],
          startSizeMin: 0.05,
          startSizeMax: 0.15,
          startLifetimeMin: 1,
          startLifetimeMax: 2,
          startColor: '#ffaa00',
        }}
      />
    </>
  );
}

function App() {
  return (
    <Canvas>
      <SparkleEffect />
    </Canvas>
  );
}
```

### VFXParticles Settings

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `nbParticles` | number | 1000 | Maximum particle count |
| `gravity` | [x, y, z] | [0, 0, 0] | Global gravity vector |
| `renderMode` | string | 'billboard' | Rendering approach |
| `intensity` | number | 1.0 | Brightness multiplier |
| `fadeAlpha` | boolean | true | Fade opacity over lifetime |
| `fadeSize` | boolean | false | Shrink size over lifetime |
| `appearance` | string | 'circular' | Shape: 'circular' or 'plane' |
| `easeFunction` | string | 'linear' | Easing for fade animations |
| `blendingMode` | string | 'additive' | THREE.js blending mode |
| `depthWrite` | boolean | false | Write to depth buffer |
| `depthTest` | boolean | true | Test against depth buffer |

### VFXEmitter Settings

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `duration` | number | 1 | Emission cycle duration in seconds |
| `nbParticles` | number | 10 | Particles emitted per cycle |
| `spawnMode` | string | 'time' | 'time' (continuous) or 'burst' |
| `loop` | boolean | true | Repeat emission cycles |
| `delay` | number | 0 | Delay before starting emission |
| `startPositionMin` | [x,y,z] | [0,0,0] | Min random spawn position |
| `startPositionMax` | [x,y,z] | [0,0,0] | Max random spawn position |
| `startVelocityMin` | [x,y,z] | [0,0,0] | Min random velocity |
| `startVelocityMax` | [x,y,z] | [0,0,0] | Max random velocity |
| `startSizeMin` | number | 0.1 | Minimum particle size |
| `startSizeMax` | number | 0.1 | Maximum particle size |
| `startLifetimeMin` | number | 1 | Minimum lifetime in seconds |
| `startLifetimeMax` | number | 1 | Maximum lifetime in seconds |
| `startColor` | string | '#ffffff' | Particle start color |
| `endColor` | string | null | Particle end color (lerp) |
| `startRotationMin` | number | 0 | Min random rotation |
| `startRotationMax` | number | 0 | Max random rotation |
| `rotationSpeedMin` | number | 0 | Min rotation speed |
| `rotationSpeedMax` | number | 0 | Max rotation speed |

### Rendering Modes

**billboard** - Camera-facing flat particles. Best for most effects (sparks, smoke, fire):
```javascript
const particles = new VFXParticles('fire', {
  renderMode: 'billboard',
  appearance: 'circular',
});
```

**mesh** - Full 3D geometry per particle. For debris, leaves, confetti:
```javascript
const particles = new VFXParticles('debris', {
  renderMode: 'mesh',
  geometry: new THREE.BoxGeometry(0.1, 0.1, 0.1),
});
```

**stretch-billboard** - Velocity-aligned stretched particles. For rain, sparks:
```javascript
const particles = new VFXParticles('sparks', {
  renderMode: 'stretch-billboard',
  stretchFactor: 2.0,
});
```

### Easing Functions

wawa-vfx includes 42 built-in easing functions that control how fade effects progress over particle lifetime:

```javascript
const particles = new VFXParticles('effect', {
  fadeAlpha: true,
  fadeSize: true,
  easeFunction: 'easeOutCubic', // smooth deceleration
});
```

Common easing options include: `'linear'`, `'easeInQuad'`, `'easeOutQuad'`, `'easeInOutQuad'`, `'easeInCubic'`, `'easeOutCubic'`, `'easeInOutCubic'`, `'easeInElastic'`, `'easeOutElastic'`, `'easeOutBounce'`, and many more.

### Custom Shader Hooks

For advanced effects, inject custom GLSL code into the particle shader:

```javascript
const particles = new VFXParticles('custom', {
  nbParticles: 1000,
  renderMode: 'billboard',
  shadingHooks: {
    fragmentBeforeOutput: `
      // Add pulsing glow
      float pulse = sin(vLifetime * 3.14159 * 4.0) * 0.5 + 0.5;
      finalColor.rgb += vec3(0.2, 0.1, 0.4) * pulse;
    `,
  },
});
```

### Programmatic Emission

Emit particles on demand rather than continuously:

```javascript
// Vanilla Three.js
const emitter = new VFXEmitter(particles, {
  spawnMode: 'burst',
  nbParticles: 100,
  loop: false,
  startVelocityMin: [-5, -5, -5],
  startVelocityMax: [5, 5, 5],
  startColor: '#ff4400',
});

// Trigger burst at specific position
function explode(position) {
  emitter.setPosition(position.x, position.y, position.z);
  emitter.start();
}
```

## Complete Code Examples

### Example 1: Fire and Smoke (Vanilla Three.js)

```javascript
import * as THREE from 'three';
import { VFXParticles, VFXEmitter } from 'wawa-vfx-vanilla';

function createFireAndSmoke(scene) {
  // Fire particle system
  const fireParticles = new VFXParticles('fire', {
    nbParticles: 1500,
    gravity: [0, 2, 0],
    renderMode: 'billboard',
    appearance: 'circular',
    intensity: 2.0,
    fadeAlpha: true,
    fadeSize: true,
    easeFunction: 'easeOutQuad',
    blendingMode: 'additive',
  });
  scene.add(fireParticles.getMesh());

  // Fire emitter
  const fireEmitter = new VFXEmitter(fireParticles, {
    duration: 0.5,
    nbParticles: 40,
    spawnMode: 'time',
    loop: true,
    startPositionMin: [-0.3, 0, -0.3],
    startPositionMax: [0.3, 0, 0.3],
    startVelocityMin: [-0.5, 1, -0.5],
    startVelocityMax: [0.5, 3, 0.5],
    startSizeMin: 0.2,
    startSizeMax: 0.5,
    startLifetimeMin: 0.3,
    startLifetimeMax: 0.8,
    startColor: '#ff8800',
    endColor: '#ff2200',
  });
  fireEmitter.start();

  // Smoke particle system
  const smokeParticles = new VFXParticles('smoke', {
    nbParticles: 800,
    gravity: [0, 0.5, 0],
    renderMode: 'billboard',
    appearance: 'circular',
    intensity: 0.3,
    fadeAlpha: true,
    fadeSize: false,
    easeFunction: 'easeInQuad',
    blendingMode: 'normal',
  });
  scene.add(smokeParticles.getMesh());

  // Smoke emitter
  const smokeEmitter = new VFXEmitter(smokeParticles, {
    duration: 1,
    nbParticles: 15,
    spawnMode: 'time',
    loop: true,
    delay: 0.2,
    startPositionMin: [-0.2, 0.5, -0.2],
    startPositionMax: [0.2, 0.8, 0.2],
    startVelocityMin: [-0.3, 0.5, -0.3],
    startVelocityMax: [0.3, 1.5, 0.3],
    startSizeMin: 0.3,
    startSizeMax: 0.8,
    startLifetimeMin: 2,
    startLifetimeMax: 4,
    startColor: '#555555',
    endColor: '#222222',
  });
  smokeEmitter.start();

  return {
    update(delta) {
      fireParticles.update(delta);
      smokeParticles.update(delta);
    },
    dispose() {
      fireEmitter.stop();
      smokeEmitter.stop();
      fireParticles.dispose();
      smokeParticles.dispose();
    },
  };
}
```

### Example 2: Firework Burst (Vanilla Three.js)

```javascript
import * as THREE from 'three';
import { VFXParticles, VFXEmitter } from 'wawa-vfx-vanilla';

class FireworkSystem {
  constructor(scene) {
    this.scene = scene;

    // Main burst particles
    this.burstParticles = new VFXParticles('burst', {
      nbParticles: 5000,
      gravity: [0, -2, 0],
      renderMode: 'stretch-billboard',
      stretchFactor: 1.5,
      intensity: 2.5,
      fadeAlpha: true,
      fadeSize: true,
      easeFunction: 'easeOutCubic',
      blendingMode: 'additive',
    });
    scene.add(this.burstParticles.getMesh());

    // Trail sparkles
    this.trailParticles = new VFXParticles('trail', {
      nbParticles: 3000,
      gravity: [0, -4, 0],
      renderMode: 'billboard',
      appearance: 'circular',
      intensity: 1.0,
      fadeAlpha: true,
      fadeSize: true,
      easeFunction: 'easeOutQuad',
      blendingMode: 'additive',
    });
    scene.add(this.trailParticles.getMesh());

    this.emitters = [];
  }

  launch(position, color) {
    const colorHex = color || this._randomColor();

    // Main burst
    const burstEmitter = new VFXEmitter(this.burstParticles, {
      spawnMode: 'burst',
      nbParticles: 200,
      loop: false,
      startPositionMin: [0, 0, 0],
      startPositionMax: [0, 0, 0],
      startVelocityMin: [-8, -8, -8],
      startVelocityMax: [8, 8, 8],
      startSizeMin: 0.05,
      startSizeMax: 0.12,
      startLifetimeMin: 1,
      startLifetimeMax: 2.5,
      startColor: colorHex,
    });
    burstEmitter.setPosition(position.x, position.y, position.z);
    burstEmitter.start();

    // Trailing sparkles
    const trailEmitter = new VFXEmitter(this.trailParticles, {
      spawnMode: 'burst',
      nbParticles: 100,
      loop: false,
      startPositionMin: [-0.5, -0.5, -0.5],
      startPositionMax: [0.5, 0.5, 0.5],
      startVelocityMin: [-2, -2, -2],
      startVelocityMax: [2, 2, 2],
      startSizeMin: 0.02,
      startSizeMax: 0.05,
      startLifetimeMin: 0.5,
      startLifetimeMax: 1.5,
      startColor: '#ffffff',
    });
    trailEmitter.setPosition(position.x, position.y, position.z);

    // Delay trail slightly
    setTimeout(() => trailEmitter.start(), 100);

    this.emitters.push(burstEmitter, trailEmitter);
  }

  _randomColor() {
    const colors = ['#ff4444', '#44ff44', '#4444ff', '#ffff44', '#ff44ff', '#44ffff', '#ff8800'];
    return colors[Math.floor(Math.random() * colors.length)];
  }

  update(delta) {
    this.burstParticles.update(delta);
    this.trailParticles.update(delta);
  }
}

// Usage
const fireworks = new FireworkSystem(scene);

// Launch fireworks at intervals
setInterval(() => {
  const x = (Math.random() - 0.5) * 10;
  const y = 5 + Math.random() * 5;
  const z = (Math.random() - 0.5) * 10;
  fireworks.launch(new THREE.Vector3(x, y, z));
}, 800);

function animate() {
  fireworks.update(clock.getDelta());
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
```

### Example 3: Interactive Magic Spell (React Three Fiber)

```jsx
import { useRef, useCallback } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { VFXParticles, VFXEmitter } from 'wawa-vfx';

function MagicOrb() {
  const orbRef = useRef();

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    orbRef.current.position.y = Math.sin(t * 2) * 0.5 + 1.5;
  });

  return (
    <group ref={orbRef}>
      {/* Core glow */}
      <VFXParticles
        name="orbCore"
        settings={{
          nbParticles: 500,
          gravity: [0, 0, 0],
          renderMode: 'billboard',
          appearance: 'circular',
          intensity: 3.0,
          fadeAlpha: true,
          easeFunction: 'easeOutQuad',
          blendingMode: 'additive',
        }}
      />
      <VFXEmitter
        emitter="orbCore"
        settings={{
          duration: 0.3,
          nbParticles: 20,
          spawnMode: 'time',
          loop: true,
          startPositionMin: [-0.3, -0.3, -0.3],
          startPositionMax: [0.3, 0.3, 0.3],
          startVelocityMin: [-0.1, -0.1, -0.1],
          startVelocityMax: [0.1, 0.1, 0.1],
          startSizeMin: 0.1,
          startSizeMax: 0.3,
          startLifetimeMin: 0.3,
          startLifetimeMax: 0.8,
          startColor: '#8844ff',
          endColor: '#4488ff',
        }}
      />

      {/* Orbiting sparkles */}
      <VFXParticles
        name="orbSparkles"
        settings={{
          nbParticles: 1000,
          gravity: [0, 0.5, 0],
          renderMode: 'billboard',
          appearance: 'circular',
          intensity: 1.5,
          fadeAlpha: true,
          fadeSize: true,
          easeFunction: 'easeOutCubic',
          blendingMode: 'additive',
        }}
      />
      <VFXEmitter
        emitter="orbSparkles"
        settings={{
          duration: 0.5,
          nbParticles: 15,
          spawnMode: 'time',
          loop: true,
          startPositionMin: [-1, -1, -1],
          startPositionMax: [1, 1, 1],
          startVelocityMin: [-0.5, 0, -0.5],
          startVelocityMax: [0.5, 1, 0.5],
          startSizeMin: 0.02,
          startSizeMax: 0.06,
          startLifetimeMin: 1,
          startLifetimeMax: 2,
          startColor: '#ffffff',
          endColor: '#8844ff',
        }}
      />

      {/* Visible orb mesh */}
      <mesh>
        <sphereGeometry args={[0.3, 16, 16]} />
        <meshBasicMaterial
          color="#8844ff"
          transparent
          opacity={0.3}
        />
      </mesh>
    </group>
  );
}

function App() {
  return (
    <Canvas camera={{ position: [0, 2, 5] }}>
      <ambientLight intensity={0.2} />
      <MagicOrb />
      <OrbitControls />
    </Canvas>
  );
}
```

## Best Practices

1. **Name particle systems uniquely** when using multiple systems in the same scene. The name string connects emitters to their parent system.
2. **Set `nbParticles` to the expected peak count**, not a large safety margin. Each particle slot consumes GPU memory even when inactive.
3. **Use `burst` spawn mode** for one-shot effects (explosions, impacts) and `time` mode for continuous effects (fire, rain).
4. **Combine multiple particle systems** for layered effects rather than trying to achieve complex looks with a single system.
5. **Call `update(delta)` every frame** on VFXParticles instances. Without this, particles will not animate.
6. **Use `fadeAlpha` and `fadeSize` together** for natural-looking dissipation of particles like fire and smoke.
7. **Choose the appropriate rendering mode**: billboard for most effects, stretch-billboard for fast-moving particles, mesh for 3D debris.

## Common Pitfalls

1. **Forgetting to call `particles.update(delta)`** in the animation loop - particles will appear frozen in place.
2. **Not adding the particle mesh to the scene** with `scene.add(particles.getMesh())` in vanilla Three.js - nothing will render.
3. **Using the same name for different particle systems** - emitters will connect to the wrong system.
4. **Setting `loop: false` without calling `start()` again** - burst effects fire once and then stop permanently until restarted.
5. **Confusing world-space vs local-space emission** - if the emitter is attached to a moving object, particles may unexpectedly follow or not follow the parent.
6. **Setting velocity ranges where min > max** - this can cause unexpected behavior or errors.
7. **Not disposing particle systems** when removing effects from the scene, leading to memory leaks over time.

## Performance Considerations

- wawa-vfx uses instanced rendering, so thousands of particles render in a single draw call per system.
- GPU memory usage is proportional to `nbParticles`, not the current active particle count. Set this value appropriately.
- Billboard particles are cheaper than mesh particles because they use a single quad vs full geometry per instance.
- Stretch-billboard mode adds minimal overhead compared to regular billboard mode.
- Additive blending is generally cheaper than alpha blending because it does not require sorting particles by depth.
- For mobile targets, keep total particle counts under 5,000 across all systems and prefer billboard over mesh rendering.
- Custom shader hooks (`shadingHooks`) add per-fragment cost. Keep injected GLSL code minimal.
- Multiple VFXEmitter instances sharing one VFXParticles system is more efficient than creating separate systems for each emitter.

## References

- [wawa-vfx GitHub Repository](https://github.com/wass08/wawa-vfx)
- [wawa-vfx npm Package](https://www.npmjs.com/package/wawa-vfx)
- [wawa-vfx-vanilla npm Package](https://www.npmjs.com/package/wawa-vfx-vanilla)
- [wawa-vfx Blog Post](https://wawasensei.dev/blog/wawa-vfx-open-source-particle-system-for-react-three-fiber-projects)
- [wawa-vfx Live Demos](https://wawa-vfx.wawasensei.dev/)
- [Wawa Sensei VFX Course](https://wawasensei.dev/courses/react-three-fiber/lessons/vfx-introduction)

## Related Topics

- [three.quarks Library](./three-quarks-library.md)
- [Custom Particle Systems](./custom-particle-systems.md)
- [Trails and Ribbons](./trails-and-ribbons.md)
- [Fire, Smoke and Volumetrics](../17-natural-phenomena/fire-smoke-volumetrics.md)
