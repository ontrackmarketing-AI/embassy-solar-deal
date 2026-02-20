# Leva and Theatre.js
> Category: 02 - Ecosystem and Libraries | Difficulty: Intermediate | Three.js r170+

## Overview

Leva and Theatre.js are two complementary tools for controlling and animating Three.js scenes. Leva provides a lightweight GUI panel for tweaking values in real-time during development, while Theatre.js is a full-featured animation studio with a visual timeline editor for authoring keyframe animations.

Leva is a React-first GUI library from the Poimandres collective. It started as a modern replacement for dat.GUI and Tweakpane but evolved into something more powerful, with context-aware panels, custom plugins, and deep integration with React state. You add a `useControls` hook to any component and instantly get a floating control panel for tweaking numbers, colors, vectors, booleans, and more.

Theatre.js is a motion design tool for the web. It provides a visual editor (the "Studio") where you animate properties on a timeline using keyframes, curves, and easing -- similar to After Effects or Blender's animation editor. The animations export as JSON and play back at runtime without the studio overhead. Theatre.js works with vanilla Three.js and has a dedicated React Three Fiber integration via `@theatre/r3f`.

## Prerequisites

- React and React Three Fiber basics
- Understanding of Three.js object properties (position, rotation, material)
- Familiarity with keyframe animation concepts (for Theatre.js)
- npm/yarn package management

## Core Concepts

### Leva Setup and Basic Usage

Install Leva:

```bash
npm install leva
```

The `useControls` hook creates GUI controls that return reactive values:

```jsx
import { useControls } from 'leva';

function Box() {
  const { color, scale, metalness, wireframe } = useControls({
    color: '#ff6600',
    scale: { value: 1, min: 0.1, max: 5, step: 0.1 },
    metalness: { value: 0.5, min: 0, max: 1 },
    wireframe: false,
  });

  return (
    <mesh scale={scale}>
      <boxGeometry />
      <meshStandardMaterial
        color={color}
        metalness={metalness}
        wireframe={wireframe}
      />
    </mesh>
  );
}
```

Leva automatically infers the control type from the value: strings produce text inputs, numbers produce sliders (when min/max are set), booleans produce checkboxes, and color strings produce color pickers.

### Leva Control Types

```jsx
import { useControls, button, folder } from 'leva';

function Controls() {
  const values = useControls({
    // Number slider
    speed: { value: 1, min: 0, max: 10, step: 0.1 },

    // Color picker (hex, rgb, hsl all work)
    color: '#ff0000',

    // Boolean toggle
    visible: true,

    // Select dropdown
    shape: { value: 'box', options: ['box', 'sphere', 'torus'] },

    // 2D point
    position2D: { value: { x: 0, y: 0 }, step: 0.1 },

    // 3D vector
    position: { value: [0, 1, 0], step: 0.1 },

    // Image/file upload
    texture: { image: undefined },

    // Button (no return value)
    'Reset Camera': button(() => {
      console.log('Camera reset');
    }),

    // Folder for grouping
    Material: folder({
      roughness: { value: 0.5, min: 0, max: 1 },
      metalness: { value: 0.5, min: 0, max: 1 },
      opacity: { value: 1, min: 0, max: 1 },
    }),
  });

  return null;
}
```

### Leva with Transient Updates

For values that change every frame (like in `useFrame`), use the `get` function to avoid re-renders:

```jsx
import { useControls } from 'leva';
import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';

function SpinningBox() {
  const ref = useRef();

  const [, get] = useControls(() => ({
    speed: { value: 1, min: 0, max: 10 },
  }));

  useFrame((state, delta) => {
    ref.current.rotation.y += delta * get('speed');
  });

  return (
    <mesh ref={ref}>
      <boxGeometry />
      <meshNormalMaterial />
    </mesh>
  );
}
```

### Leva Panel Configuration

Customize the panel appearance and behavior:

```jsx
import { Leva } from 'leva';

function App() {
  return (
    <>
      <Leva
        collapsed={false}
        oneLineLabels={false}
        flat={false}
        theme={{
          sizes: { rootWidth: '320px' },
          colors: { accent1: '#ff6600' },
        }}
        hideCopyButton
      />
      <Canvas>
        <Scene />
      </Canvas>
    </>
  );
}
```

Hide Leva in production:

```jsx
<Leva hidden={process.env.NODE_ENV === 'production'} />
```

### Theatre.js Setup

Install Theatre.js:

```bash
npm install @theatre/core @theatre/studio @theatre/r3f
```

Theatre.js has two parts:
- **@theatre/core** -- runtime playback (shipped to production)
- **@theatre/studio** -- visual editor (development only)

Basic setup with vanilla Three.js:

```js
import * as THREE from 'three';
import { getProject, types } from '@theatre/core';
import studio from '@theatre/studio';

// Initialize studio (dev only)
studio.initialize();

// Create a project and sheet
const project = getProject('My Project');
const sheet = project.sheet('Scene');

// Create a Theatre.js object with animatable properties
const cameraObj = sheet.object('Camera', {
  position: types.compound({
    x: types.number(0, { range: [-10, 10] }),
    y: types.number(2, { range: [0, 10] }),
    z: types.number(5, { range: [0, 20] }),
  }),
  fov: types.number(75, { range: [30, 120] }),
});

// Listen for value changes
cameraObj.onValuesChange((values) => {
  camera.position.set(values.position.x, values.position.y, values.position.z);
  camera.fov = values.fov;
  camera.updateProjectionMatrix();
});

// Play the sequence
sheet.sequence.play({ iterationCount: Infinity, range: [0, 3] });
```

### Theatre.js with React Three Fiber

The `@theatre/r3f` package provides declarative integration:

```jsx
import { Canvas } from '@react-three/fiber';
import { SheetProvider, editable as e, PerspectiveCamera } from '@theatre/r3f';
import { getProject } from '@theatre/core';
import studio from '@theatre/studio';
import extension from '@theatre/r3f/dist/extension';

// Initialize in development
if (process.env.NODE_ENV === 'development') {
  studio.initialize();
  studio.extend(extension);
}

const project = getProject('My R3F Project');
const sheet = project.sheet('Main');

function Scene() {
  return (
    <SheetProvider sheet={sheet}>
      <PerspectiveCamera
        theatreKey="Camera"
        makeDefault
        position={[0, 2, 5]}
        fov={75}
      />

      <e.ambientLight theatreKey="Ambient" intensity={0.5} />

      <e.directionalLight
        theatreKey="Sun"
        position={[5, 5, 5]}
        intensity={1}
        castShadow
      />

      <e.mesh theatreKey="Hero Box" position={[0, 0.5, 0]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="orange" />
      </e.mesh>
    </SheetProvider>
  );
}

export default function App() {
  return (
    <Canvas shadows>
      <Scene />
    </Canvas>
  );
}
```

The `e.mesh`, `e.directionalLight`, etc. wrappers make those objects editable in the Theatre.js Studio. The `theatreKey` prop gives each object a unique name in the timeline.

### Theatre.js Sequences and Keyframes

Sequences define the timeline. You set keyframes in the Studio UI, and they are saved to a JSON state file:

```jsx
import { getProject } from '@theatre/core';
import savedState from './saved-state.json';

// Load saved animation data
const project = getProject('My Project', { state: savedState });
const sheet = project.sheet('Main');

// Play controls
function PlayButton() {
  return (
    <button onClick={() => sheet.sequence.play({ iterationCount: 1 })}>
      Play Animation
    </button>
  );
}

// Scrub to a specific time
function scrubTo(time) {
  sheet.sequence.position = time;
}
```

### Exporting Animation State

In the Studio, click the export button (or use the API) to save the animation state as JSON:

```js
import studio from '@theatre/studio';

// Export current project state
const state = studio.createContentOfSaveFile('My Project');
// Save this JSON to a file and import it in production
```

In production, you load the saved state without the Studio:

```js
import { getProject } from '@theatre/core';
import savedState from './animation-state.json';

const project = getProject('My Project', { state: savedState });
// Studio is NOT imported -- only core runs in production
```

## Complete Code Examples

### Example 1: Leva-Controlled Material Editor

```jsx
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Environment } from '@react-three/drei';
import { useControls, folder } from 'leva';

function MaterialSphere() {
  const material = useControls('Material', {
    color: '#4488ff',
    roughness: { value: 0.3, min: 0, max: 1, step: 0.01 },
    metalness: { value: 0.8, min: 0, max: 1, step: 0.01 },
    clearcoat: { value: 0, min: 0, max: 1, step: 0.01 },
    clearcoatRoughness: { value: 0, min: 0, max: 1, step: 0.01 },
    transmission: { value: 0, min: 0, max: 1, step: 0.01 },
    ior: { value: 1.5, min: 1, max: 2.5, step: 0.01 },
  });

  const scene = useControls('Scene', {
    environment: {
      value: 'studio',
      options: ['apartment', 'city', 'dawn', 'forest', 'lobby', 'night', 'park', 'studio', 'sunset', 'warehouse'],
    },
    bgBlur: { value: 0.5, min: 0, max: 1 },
  });

  return (
    <>
      <Environment preset={scene.environment} background blur={scene.bgBlur} />
      <mesh>
        <sphereGeometry args={[1, 64, 64]} />
        <meshPhysicalMaterial
          color={material.color}
          roughness={material.roughness}
          metalness={material.metalness}
          clearcoat={material.clearcoat}
          clearcoatRoughness={material.clearcoatRoughness}
          transmission={material.transmission}
          ior={material.ior}
        />
      </mesh>
      <OrbitControls />
    </>
  );
}

export default function App() {
  return (
    <Canvas camera={{ position: [0, 0, 3] }}>
      <MaterialSphere />
    </Canvas>
  );
}
```

### Example 2: Theatre.js Camera Flythrough

```jsx
import { Canvas, useFrame } from '@react-three/fiber';
import { SheetProvider, editable as e, PerspectiveCamera } from '@theatre/r3f';
import { getProject } from '@theatre/core';
import { useEffect, useRef } from 'react';

const project = getProject('Camera Flythrough');
const sheet = project.sheet('Flythrough');

function AnimatedScene() {
  const sequenceRef = useRef(sheet.sequence);

  useEffect(() => {
    // Auto-play the sequence on mount
    sequenceRef.current.play({
      iterationCount: Infinity,
      range: [0, 8],
      rate: 1,
    });
    return () => sequenceRef.current.pause();
  }, []);

  return (
    <SheetProvider sheet={sheet}>
      <PerspectiveCamera
        theatreKey="FlyCamera"
        makeDefault
        position={[0, 2, 10]}
        fov={60}
      />

      <e.ambientLight theatreKey="Ambient" intensity={0.3} />
      <e.pointLight theatreKey="Point1" position={[3, 3, 3]} intensity={1} color="#ffaa00" />
      <e.pointLight theatreKey="Point2" position={[-3, 2, -3]} intensity={0.5} color="#0088ff" />

      <e.group theatreKey="Buildings">
        {[...Array(5)].map((_, i) => (
          <e.mesh
            key={i}
            theatreKey={`Building${i}`}
            position={[i * 3 - 6, 1, -2]}
          >
            <boxGeometry args={[1.5, 2 + Math.random() * 3, 1.5]} />
            <meshStandardMaterial color={`hsl(${i * 60}, 50%, 50%)`} />
          </e.mesh>
        ))}
      </e.group>

      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[30, 30]} />
        <meshStandardMaterial color="#333" />
      </mesh>
    </SheetProvider>
  );
}

export default function App() {
  return (
    <Canvas shadows>
      <AnimatedScene />
    </Canvas>
  );
}
```

### Example 3: Combining Leva and Theatre.js

```jsx
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { useControls, button } from 'leva';
import { SheetProvider, editable as e } from '@theatre/r3f';
import { getProject } from '@theatre/core';
import { useRef } from 'react';

const project = getProject('Combined Demo');
const sheet = project.sheet('Main');

function Scene() {
  const sequenceRef = useRef(sheet.sequence);

  // Leva for real-time debug tweaks
  const debug = useControls('Debug', {
    showWireframe: false,
    ambientIntensity: { value: 0.4, min: 0, max: 2 },
    'Play Animation': button(() => {
      sequenceRef.current.play({ iterationCount: 1, range: [0, 4] });
    }),
    'Reset Animation': button(() => {
      sequenceRef.current.position = 0;
    }),
  });

  return (
    <SheetProvider sheet={sheet}>
      <e.ambientLight theatreKey="Ambient" intensity={debug.ambientIntensity} />
      <e.directionalLight theatreKey="Sun" position={[5, 5, 5]} intensity={1} />

      <e.mesh theatreKey="Sphere" position={[0, 1, 0]}>
        <sphereGeometry args={[0.8, 32, 32]} />
        <meshStandardMaterial
          color="coral"
          wireframe={debug.showWireframe}
        />
      </e.mesh>

      <e.mesh theatreKey="Floor" rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[10, 10]} />
        <meshStandardMaterial color="#555" wireframe={debug.showWireframe} />
      </e.mesh>

      <OrbitControls />
    </SheetProvider>
  );
}

export default function App() {
  return (
    <Canvas camera={{ position: [0, 2, 5] }}>
      <Scene />
    </Canvas>
  );
}
```

## Best Practices

1. **Use Leva for development, Theatre.js for authored animations.** Leva is ideal for rapid iteration on material values, light intensities, and positions. Theatre.js is for precise, timeline-based animations destined for production.

2. **Hide Leva in production.** Pass `hidden` to the `<Leva>` component or conditionally render it based on the environment to avoid shipping debug UI.

3. **Export Theatre.js state to JSON.** Never rely on localStorage for production animations. Export the state and import it as a JSON module.

4. **Use Leva folders to organize controls.** Group related controls (Material, Lighting, Camera) into folders to keep the panel manageable.

5. **Use Theatre.js `theatreKey` consistently.** Choose descriptive, stable keys for editable objects. Changing keys invalidates saved animations.

6. **Remove `@theatre/studio` from production bundles.** Only import the studio in development using dynamic imports or environment checks.

7. **Use Leva's transient mode (`get`) in animation loops.** This avoids React re-renders when reading control values inside `useFrame`.

## Common Pitfalls

1. **Importing Theatre.js studio in production.** The studio is large and meant for development only. Use conditional imports or tree-shaking to exclude it.

2. **Changing `theatreKey` values.** If you rename a key, all saved keyframes for that object are lost. Plan your keys before authoring animations.

3. **Using Leva state in useFrame without `get`.** Reading Leva values reactively in a render loop causes 60 re-renders per second. Use the transient `get` API instead.

4. **Not saving Theatre.js state.** Theatre.js stores state in localStorage by default. If you clear browser data, your animations disappear. Always export to JSON.

5. **Conflicting controls.** Do not control the same property with both Leva and Theatre.js simultaneously. They will fight over the value.

6. **Overloading the Leva panel.** Adding hundreds of controls to a single panel makes it unusable. Use multiple named `useControls` calls and folders to organize.

## Performance Considerations

- Leva's reactive state system triggers React re-renders. For properties updated per-frame, use the `get()` API to bypass React's reconciler.
- Theatre.js runtime (`@theatre/core`) is lightweight (~10kb gzipped) and efficient for playback. The studio adds ~200kb+ and should not be shipped to production.
- Theatre.js calculates interpolated values only when the sequence position changes, making it efficient for scroll-driven animations where updates happen on scroll events rather than every frame.
- Both libraries use requestAnimationFrame internally and integrate cleanly with R3F's render loop.

## References

- [Leva GitHub Repository](https://github.com/pmndrs/leva)
- [Leva Tutorial - sbcode.net](https://sbcode.net/react-three-fiber/leva/)
- [Theatre.js Official Website](https://www.theatrejs.com)
- [Theatre.js Documentation](https://docs.theatrejs.com/)
- [Theatre.js + Three.js Guide](https://www.theatrejs.com/docs/0.5/getting-started/with-three-js)
- [Theatre.js + R3F Guide](https://www.theatrejs.com/docs/0.5/getting-started/with-react-three-fiber)
- [Mastering Theatre.js Animations - Codrops](https://tympanus.net/codrops/2023/03/30/mastering-theatre-js-animations-learn-to-create-dynamic-visuals/)
- [dat.gui vs leva vs tweakpane - npm trends](https://npmtrends.com/dat.gui-vs-leva-vs-tweakpane)

## Related Topics

- [React Three Fiber](./react-three-fiber.md)
- [Drei Helpers](./drei-helpers.md)
- [GSAP Integration](./gsap-integration.md)
- [Keyframe Animation](../11-animation-systems/keyframe-animation.md)
