# Screen Reader Patterns for Three.js Applications
> Category: 24 - Accessibility | Difficulty: Advanced | Three.js r170+

## Overview

Screen readers are assistive technologies used by blind and visually impaired users to navigate and interact with digital content. They convert on-screen content to speech or braille output by reading the accessibility tree, a structured representation of the page built from HTML semantics and ARIA attributes. Since Three.js renders to a `<canvas>` element, its visual content is completely invisible to screen readers by default.

Making Three.js applications screen-reader accessible requires building a parallel representation of the 3D scene in the DOM that screen readers can traverse. This "shadow DOM" approach provides semantic HTML structure, text descriptions, and interactive controls that mirror the 3D content without being visually displayed. Combined with ARIA live regions for dynamic state changes, this pattern enables screen reader users to understand and interact with 3D content meaningfully.

The goal is not to replicate every visual detail, but to convey the essential information and interactions available in the 3D scene through alternative channels.

## Prerequisites

- Understanding of HTML semantics and document structure
- Knowledge of ARIA roles, properties, and states
- Familiarity with screen reader behavior (NVDA, JAWS, VoiceOver)
- Understanding of Three.js scene graph and object interaction
- Knowledge of CSS techniques for visually hidden content

## Core Concepts

### The Canvas Accessibility Problem

The `<canvas>` element is a single opaque rectangle to assistive technology. Screen readers see:

```
<canvas> → "canvas" (that is all)
```

No matter how complex the 3D scene, the screen reader has zero information about what is rendered inside. There is no accessibility API for canvas pixel content. The solution is to provide the information through HTML elements that screen readers can parse.

### Visually Hidden Content Pattern

The standard technique for screen-reader-only content uses CSS to hide elements visually while keeping them in the accessibility tree:

```css
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
```

This is different from `display: none` or `visibility: hidden`, which remove elements from the accessibility tree entirely.

### Shadow DOM Description Layer

Create a hidden HTML structure that mirrors the meaningful parts of your 3D scene:

```javascript
class SceneDescriptionLayer {
  constructor(containerElement) {
    this.container = document.createElement('div');
    this.container.className = 'sr-only';
    this.container.setAttribute('role', 'region');
    this.container.setAttribute('aria-label', '3D scene content');
    containerElement.appendChild(this.container);

    this.objectDescriptions = new Map();
  }

  addObjectDescription(threeObject, options) {
    const { label, description, role = 'img', interactive = false } = options;

    const element = document.createElement(interactive ? 'button' : 'div');
    element.setAttribute('role', role);
    element.setAttribute('aria-label', label);

    if (description) {
      const descId = `desc-${threeObject.uuid}`;
      const descEl = document.createElement('span');
      descEl.id = descId;
      descEl.textContent = description;
      element.appendChild(descEl);
      element.setAttribute('aria-describedby', descId);
    }

    if (interactive) {
      element.addEventListener('click', () => {
        // Trigger the same action as clicking the 3D object
        threeObject.dispatchEvent({ type: 'activate' });
      });
      element.addEventListener('focus', () => {
        // Highlight the 3D object
        threeObject.dispatchEvent({ type: 'focus' });
      });
    }

    this.container.appendChild(element);
    this.objectDescriptions.set(threeObject.uuid, element);
    return element;
  }

  updateDescription(threeObject, newLabel) {
    const element = this.objectDescriptions.get(threeObject.uuid);
    if (element) {
      element.setAttribute('aria-label', newLabel);
    }
  }

  removeDescription(threeObject) {
    const element = this.objectDescriptions.get(threeObject.uuid);
    if (element) {
      element.remove();
      this.objectDescriptions.delete(threeObject.uuid);
    }
  }
}
```

### ARIA Live Regions

Live regions announce dynamic content changes to screen reader users without requiring them to navigate to the changed element:

```javascript
class ScreenReaderAnnouncer {
  constructor() {
    // Polite: waits for current speech to finish
    this.polite = document.createElement('div');
    this.polite.setAttribute('role', 'status');
    this.polite.setAttribute('aria-live', 'polite');
    this.polite.setAttribute('aria-atomic', 'true');
    this.polite.className = 'sr-only';

    // Assertive: interrupts current speech immediately
    this.assertive = document.createElement('div');
    this.assertive.setAttribute('role', 'alert');
    this.assertive.setAttribute('aria-live', 'assertive');
    this.assertive.setAttribute('aria-atomic', 'true');
    this.assertive.className = 'sr-only';

    document.body.appendChild(this.polite);
    document.body.appendChild(this.assertive);

    this._debounceTimer = null;
  }

  // For routine updates (object selected, value changed)
  announce(message) {
    // Debounce to prevent announcement flood
    clearTimeout(this._debounceTimer);
    this._debounceTimer = setTimeout(() => {
      // Clear then set to trigger re-announcement
      this.polite.textContent = '';
      requestAnimationFrame(() => {
        this.polite.textContent = message;
      });
    }, 150);
  }

  // For critical updates (errors, warnings)
  announceUrgent(message) {
    this.assertive.textContent = '';
    requestAnimationFrame(() => {
      this.assertive.textContent = message;
    });
  }
}
```

### Alternative Text for 3D Content

Writing good alt text for 3D scenes requires describing the content's purpose, not its visual appearance:

```javascript
// Poor: "A blue rectangle with smaller rectangles on it"
// Good: "Solar panel array: 20 panels in a 4x5 grid on a flat roof"

// Poor: "A spinning 3D model"
// Good: "Interactive 3D model of a 300kW solar installation.
//        Use arrow keys to rotate, plus/minus to zoom."

// Poor: "A graph"
// Good: "Energy production chart showing 365,000 kWh annual output,
//        peaking at 42,000 kWh in July and lowest at 18,000 kWh in December"
```

### Data Table Fallback for 3D Visualizations

When a 3D scene represents data (like a 3D bar chart or terrain heatmap), provide the data in an accessible table:

```javascript
function createDataTableFallback(data, caption) {
  const container = document.createElement('div');
  container.className = 'sr-only';

  const table = document.createElement('table');
  const captionEl = document.createElement('caption');
  captionEl.textContent = caption;
  table.appendChild(captionEl);

  // Header row
  const thead = document.createElement('thead');
  const headerRow = document.createElement('tr');
  Object.keys(data[0]).forEach(key => {
    const th = document.createElement('th');
    th.scope = 'col';
    th.textContent = key;
    headerRow.appendChild(th);
  });
  thead.appendChild(headerRow);
  table.appendChild(thead);

  // Data rows
  const tbody = document.createElement('tbody');
  data.forEach(row => {
    const tr = document.createElement('tr');
    Object.values(row).forEach(value => {
      const td = document.createElement('td');
      td.textContent = value;
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  });
  table.appendChild(tbody);
  container.appendChild(table);

  return container;
}

// Usage for a solar production 3D chart
const monthlyData = [
  { month: 'January', production: '18,200 kWh', savings: '$2,011' },
  { month: 'February', production: '22,100 kWh', savings: '$2,442' },
  // ... etc
];

const fallback = createDataTableFallback(monthlyData, 'Monthly Solar Production and Savings');
document.getElementById('chart-container').appendChild(fallback);
```

## Complete Code Examples

### Example 1: Accessible 3D Product Viewer

```javascript
import * as THREE from 'three';

class AccessibleProductViewer {
  constructor(container) {
    this.container = container;
    this.announcer = new ScreenReaderAnnouncer();
    this.descriptionLayer = new SceneDescriptionLayer(container);

    // Canvas setup
    this.canvas = document.createElement('canvas');
    this.canvas.setAttribute('tabindex', '0');
    this.canvas.setAttribute('role', 'application');
    this.canvas.setAttribute('aria-label',
      'Interactive 3D solar panel viewer. Use Tab to navigate components, Enter to select, Arrow keys to rotate.');
    this.canvas.setAttribute('aria-roledescription', '3D viewer');
    container.appendChild(this.canvas);

    // Three.js setup
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(75, 1, 0.1, 100);
    this.camera.position.set(0, 2, 4);
    this.camera.lookAt(0, 0, 0);
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true });
    this.renderer.setSize(600, 400);

    // Scene content
    this._createScene();

    // Hidden description layer
    this._createDescriptions();
  }

  _createScene() {
    // Lighting
    this.scene.add(new THREE.AmbientLight(0x404040, 1));
    const light = new THREE.DirectionalLight(0xffffff, 2);
    light.position.set(5, 5, 5);
    this.scene.add(light);

    // Solar panel components
    this.frame = new THREE.Mesh(
      new THREE.BoxGeometry(2, 0.05, 1.2),
      new THREE.MeshStandardMaterial({ color: 0x333333 })
    );
    this.frame.name = 'frame';
    this.scene.add(this.frame);

    this.cells = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 0.06, 1.0),
      new THREE.MeshStandardMaterial({ color: 0x1a237e })
    );
    this.cells.name = 'cells';
    this.scene.add(this.cells);

    this.junction = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 0.08, 0.15),
      new THREE.MeshStandardMaterial({ color: 0x555555 })
    );
    this.junction.name = 'junction-box';
    this.junction.position.set(0, 0, -0.55);
    this.scene.add(this.junction);
  }

  _createDescriptions() {
    // Overall scene description
    const sceneDesc = document.createElement('div');
    sceneDesc.className = 'sr-only';
    sceneDesc.setAttribute('role', 'document');
    sceneDesc.innerHTML = `
      <h2>Solar Panel 3D Model</h2>
      <p>A detailed 3D model of a monocrystalline solar panel showing three main components.</p>
    `;
    this.container.appendChild(sceneDesc);

    // Individual component descriptions
    this.descriptionLayer.addObjectDescription(this.frame, {
      label: 'Aluminum frame',
      description: 'Anodized aluminum frame, 2 meters wide by 1.2 meters tall. Provides structural support and mounting points.',
      interactive: true,
      role: 'button'
    });

    this.descriptionLayer.addObjectDescription(this.cells, {
      label: 'Solar cells',
      description: '60 monocrystalline silicon cells arranged in a 6x10 grid. Rated at 330 watts peak output.',
      interactive: true,
      role: 'button'
    });

    this.descriptionLayer.addObjectDescription(this.junction, {
      label: 'Junction box',
      description: 'IP67-rated junction box with bypass diodes. Located on the rear panel surface. Contains MC4 connectors.',
      interactive: true,
      role: 'button'
    });
  }

  selectComponent(name) {
    const descriptions = {
      'frame': 'Aluminum frame selected. Anodized coating, 40mm profile depth.',
      'cells': 'Solar cells selected. 60 monocrystalline cells, 330W peak.',
      'junction-box': 'Junction box selected. IP67 rated, 3 bypass diodes.'
    };
    this.announcer.announce(descriptions[name] || `${name} selected`);
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    this.renderer.render(this.scene, this.camera);
  }
}

const viewer = new AccessibleProductViewer(document.getElementById('viewer-container'));
viewer.animate();
```

### Example 2: Screen Reader Announcements for Scene State Changes

```javascript
class SceneStateAnnouncer {
  constructor(announcer) {
    this.announcer = announcer;
    this.lastAnnouncement = '';
  }

  // Announce loading progress
  onLoadProgress(loaded, total) {
    const percent = Math.round((loaded / total) * 100);
    // Only announce at 25% intervals to avoid flooding
    if (percent % 25 === 0 && percent.toString() !== this.lastAnnouncement) {
      this.lastAnnouncement = percent.toString();
      this.announcer.announce(`Loading 3D model: ${percent}% complete`);
    }
  }

  onLoadComplete(modelName) {
    this.announcer.announce(`${modelName} loaded successfully. Use Tab to explore components.`);
  }

  onLoadError(error) {
    this.announcer.announceUrgent(`Error loading 3D model: ${error}. Please refresh the page.`);
  }

  // Announce camera movement
  onCameraMove(viewName) {
    this.announcer.announce(`View changed to ${viewName}`);
  }

  // Announce object selection
  onObjectSelect(objectLabel, details) {
    this.announcer.announce(`Selected: ${objectLabel}. ${details}`);
  }

  onObjectDeselect() {
    this.announcer.announce('Selection cleared');
  }

  // Announce measurement or data values
  onMeasurement(label, value, unit) {
    this.announcer.announce(`${label}: ${value} ${unit}`);
  }

  // Announce animation state
  onAnimationStart(description) {
    this.announcer.announce(`Animation started: ${description}`);
  }

  onAnimationEnd() {
    this.announcer.announce('Animation complete');
  }
}

// Usage with Three.js event system
const announcer = new ScreenReaderAnnouncer();
const stateAnnouncer = new SceneStateAnnouncer(announcer);

// Loading manager integration
const loadingManager = new THREE.LoadingManager();
loadingManager.onProgress = (url, loaded, total) => {
  stateAnnouncer.onLoadProgress(loaded, total);
};
loadingManager.onLoad = () => {
  stateAnnouncer.onLoadComplete('Solar installation model');
};
loadingManager.onError = (url) => {
  stateAnnouncer.onLoadError(`Failed to load ${url}`);
};
```

### Example 3: Accessible Scene Navigation with Landmark Structure

```javascript
function createAccessibleSceneStructure(sceneData) {
  const root = document.createElement('div');
  root.className = 'sr-only';

  // Navigation landmark for scene controls
  const nav = document.createElement('nav');
  nav.setAttribute('aria-label', 'Scene controls');
  nav.innerHTML = `
    <h2>Scene Navigation</h2>
    <ul role="list">
      <li><button type="button" data-action="view-front">Front view</button></li>
      <li><button type="button" data-action="view-top">Top view</button></li>
      <li><button type="button" data-action="view-side">Side view</button></li>
      <li><button type="button" data-action="reset">Reset view</button></li>
    </ul>
  `;
  root.appendChild(nav);

  // Main content region with scene description
  const main = document.createElement('main');
  main.setAttribute('aria-label', 'Scene content');

  // Scene summary
  const summary = document.createElement('section');
  summary.setAttribute('aria-label', 'Scene summary');
  summary.innerHTML = `
    <h2>Scene Overview</h2>
    <p>${sceneData.description}</p>
    <dl>
      <dt>Total objects</dt>
      <dd>${sceneData.objectCount}</dd>
      <dt>Scene type</dt>
      <dd>${sceneData.type}</dd>
    </dl>
  `;
  main.appendChild(summary);

  // Interactive objects list
  const objectsList = document.createElement('section');
  objectsList.setAttribute('aria-label', 'Interactive objects');
  objectsList.innerHTML = '<h2>Objects in Scene</h2>';

  const list = document.createElement('ul');
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', 'Selectable scene objects');

  sceneData.objects.forEach((obj, index) => {
    const item = document.createElement('li');
    item.setAttribute('role', 'option');
    item.setAttribute('aria-selected', 'false');
    item.setAttribute('tabindex', index === 0 ? '0' : '-1');
    item.textContent = `${obj.name}: ${obj.description}`;
    item.dataset.objectId = obj.id;
    list.appendChild(item);
  });

  objectsList.appendChild(list);
  main.appendChild(objectsList);
  root.appendChild(main);

  return root;
}

// Usage
const sceneStructure = createAccessibleSceneStructure({
  description: 'A rooftop solar installation with 20 solar panels arranged in 4 rows of 5 on a flat commercial roof.',
  objectCount: 23,
  type: 'Solar installation',
  objects: [
    { id: 'panel-array', name: 'Solar panel array', description: '20 panels, 300W each, 6kW total capacity' },
    { id: 'inverter', name: 'String inverter', description: 'Central inverter, 6kW rated capacity' },
    { id: 'conduit', name: 'Wiring conduit', description: 'DC wiring from panels to inverter' }
  ]
});

document.getElementById('viewer-wrapper').appendChild(sceneStructure);
```

## Best Practices

1. **Describe purpose, not appearance.** Screen reader users need to know what objects represent and what they can do, not their color, size, or position. "Solar panel rated at 330W" is useful; "Blue rectangle" is not.

2. **Use ARIA live regions sparingly.** Frequent announcements overwhelm screen reader users. Debounce updates and only announce meaningful state changes.

3. **Prefer `aria-live="polite"` over `"assertive"`.** Assertive announcements interrupt the user immediately. Reserve them for errors and critical alerts.

4. **Provide text alternatives for all meaningful visual content.** Every piece of information conveyed visually must have a text equivalent accessible to screen readers.

5. **Structure the hidden DOM with proper headings.** Use h2, h3, etc. within your screen-reader-only layer so users can navigate by heading level, which is the most common screen reader navigation pattern.

6. **Clear and re-set live region content to trigger re-announcement.** Screen readers only announce when content changes. Setting the same text twice requires clearing first:
   ```javascript
   element.textContent = '';
   requestAnimationFrame(() => { element.textContent = message; });
   ```

7. **Test with actual screen readers.** Automated accessibility testing tools cannot validate the quality of screen reader experience. Test with NVDA (Windows), VoiceOver (macOS/iOS), and TalkBack (Android).

8. **Provide a "skip to content" mechanism.** If your 3D scene has many navigable elements, let users skip past them to the next section of the page.

## Common Pitfalls

1. **Using `aria-hidden="true"` on the canvas without providing alternatives.** Hiding the canvas from screen readers is correct, but only if you provide equivalent content elsewhere. Otherwise you have made the content completely inaccessible.

2. **Over-announcing.** Announcing every mouse move, every frame of animation, or every minor state change creates an unusable experience. Announce only user-initiated state changes and significant events.

3. **Using `display: none` for screen-reader-only content.** This removes the element from the accessibility tree. Use the `.sr-only` CSS pattern instead.

4. **Not updating descriptions when scene state changes.** If a 3D object changes state (selected, moved, modified), its corresponding screen reader description must update to reflect the current state.

5. **Assuming all screen reader users are blind.** Some screen reader users have low vision and may see parts of the 3D scene. The screen reader layer supplements the visual content rather than replacing it.

6. **Putting all information in `aria-label`.** Long labels are hard for screen reader users to parse. Use `aria-label` for a brief identifier and `aria-describedby` for longer details.

## Performance Considerations

- **The hidden DOM layer is lightweight.** A few dozen hidden elements have negligible impact on page performance. Do not over-optimize this layer.

- **Batch DOM updates.** When updating multiple descriptions simultaneously (like after a scene transition), batch DOM modifications to avoid layout thrashing.

- **Use `requestAnimationFrame` for live region updates.** This ensures the DOM change is processed cleanly and screen readers detect it reliably.

- **Limit the number of screen-reader-navigable elements.** While every meaningful object should have a description, not every triangle or vertex needs one. Focus on high-level objects the user would interact with.

- **Debounce announcements.** Use a minimum 100-200ms delay between announcements to prevent flooding the screen reader queue.

## References

- [WAI-ARIA Authoring Practices](https://www.w3.org/WAI/ARIA/apg/)
- [ARIA Live Regions (MDN)](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/ARIA_Live_Regions)
- [Accessible WebGL (Medium)](https://annekagoss.medium.com/accessible-webgl-43d15f9caa21)
- [Three.js & Accessibility (Medium)](https://medium.com/@piplev/three-js-accessibility-c4f45d83f2c6)
- [react-three-a11y](https://github.com/pmndrs/react-three-a11y)
- [WebAIM Screen Reader Survey](https://webaim.org/projects/screenreadersurvey10/)
- [Responsive and Accessible WebGL Text (Codrops)](https://tympanus.net/Tutorials/AccessibleWebGLText/)

## Related Topics

- [Keyboard Navigation](./keyboard-navigation.md) - Keyboard controls for 3D scenes
- [ARIA for 3D Content](./aria-for-3d-content.md) - ARIA roles and properties for WebGL
- [Reduced Motion Support](./reduced-motion-support.md) - Animation alternatives for sensitive users
