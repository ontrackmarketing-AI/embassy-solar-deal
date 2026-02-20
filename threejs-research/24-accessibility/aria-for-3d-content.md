# ARIA Best Practices for 3D Content
> Category: 24 - Accessibility | Difficulty: Advanced | Three.js r170+

## Overview

ARIA (Accessible Rich Internet Applications) provides a vocabulary of attributes that describe the behavior and structure of custom widgets to assistive technologies. When building Three.js applications, ARIA bridges the gap between the visual 3D scene rendered on canvas and the semantic information screen readers need to make that content usable.

WebGL canvas elements are inherently inaccessible. They appear as a single opaque element in the accessibility tree, with no information about their contents. ARIA attributes applied to DOM elements surrounding or overlaying the canvas provide the structure, labels, descriptions, states, and relationships that assistive technologies require.

The strategy is not to make the canvas itself accessible but to create a parallel DOM structure that represents the interactive elements and information in the 3D scene. This DOM layer uses proper ARIA roles, states, and properties to communicate what the 3D scene contains and how users can interact with it.

## Prerequisites

- Understanding of ARIA roles, states, and properties
- Knowledge of the accessibility tree and how browsers construct it
- Familiarity with Three.js scene graph and event handling
- Understanding of HTML semantic elements and when to use ARIA
- Experience with screen reader testing (NVDA, VoiceOver, or JAWS)

## Core Concepts

### The First Rule of ARIA

The first rule of ARIA Use states: "If you can use a native HTML element or attribute with the semantics and behavior you require already built in, do so, instead of re-purposing an element and adding an ARIA role, state, or property to make it accessible."

For Three.js applications, this means:
- Use native `<button>` elements for clickable 3D objects
- Use native `<select>` for dropdown-like selections in 3D
- Use `<table>` for data visualized as 3D charts
- Only use ARIA when no native element provides the needed semantics

### Canvas ARIA Configuration

The canvas element itself needs specific ARIA configuration:

```html
<!-- For interactive 3D scenes -->
<canvas
  id="scene"
  tabindex="0"
  role="application"
  aria-label="Interactive 3D solar installation viewer"
  aria-roledescription="3D viewer"
></canvas>

<!-- For purely presentational 3D content -->
<canvas
  id="background"
  role="img"
  aria-label="Animated 3D background showing solar energy flow"
></canvas>

<!-- For 3D data visualizations -->
<canvas
  id="chart"
  role="figure"
  aria-label="3D bar chart of monthly energy production"
  aria-describedby="chart-description"
></canvas>
<div id="chart-description" class="sr-only">
  Monthly energy production from January to December 2024,
  showing highest output of 42,000 kWh in July.
</div>
```

**Choosing the right role:**
- **`role="application"`** - For interactive 3D scenes with custom keyboard controls. Tells screen readers to pass all keystrokes through to JavaScript.
- **`role="img"`** - For decorative or static 3D content that conveys a single concept.
- **`role="figure"`** - For 3D data visualizations that accompany a caption.

### Accessible Controls Overlay

Create a DOM overlay of interactive controls that mirror 3D scene interactions:

```javascript
class AccessibleControlsOverlay {
  constructor(container, scene, camera) {
    this.overlay = document.createElement('div');
    this.overlay.className = 'sr-only';
    this.overlay.setAttribute('role', 'toolbar');
    this.overlay.setAttribute('aria-label', 'Scene controls');
    this.overlay.setAttribute('aria-orientation', 'horizontal');
    container.appendChild(this.overlay);

    this.scene = scene;
    this.camera = camera;
  }

  addButton(label, description, callback) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    if (description) {
      button.setAttribute('aria-description', description);
    }
    button.addEventListener('click', callback);
    this.overlay.appendChild(button);
    return button;
  }

  addToggle(label, initialState, callback) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.setAttribute('aria-pressed', String(initialState));
    button.addEventListener('click', () => {
      const newState = button.getAttribute('aria-pressed') !== 'true';
      button.setAttribute('aria-pressed', String(newState));
      callback(newState);
    });
    this.overlay.appendChild(button);
    return button;
  }

  addSlider(label, min, max, value, step, callback) {
    const container = document.createElement('div');
    container.setAttribute('role', 'group');
    container.setAttribute('aria-label', label);

    const slider = document.createElement('input');
    slider.type = 'range';
    slider.min = min;
    slider.max = max;
    slider.value = value;
    slider.step = step;
    slider.setAttribute('aria-label', label);
    slider.addEventListener('input', (e) => callback(parseFloat(e.target.value)));

    const output = document.createElement('output');
    output.textContent = value;
    slider.addEventListener('input', () => { output.textContent = slider.value; });

    container.appendChild(slider);
    container.appendChild(output);
    this.overlay.appendChild(container);
    return slider;
  }
}
```

### ARIA States for 3D Objects

Track and expose the state of interactive 3D objects:

```javascript
class AriaObjectState {
  constructor(threeObject, domElement) {
    this.object = threeObject;
    this.element = domElement;
  }

  setSelected(selected) {
    this.element.setAttribute('aria-selected', String(selected));
  }

  setExpanded(expanded) {
    this.element.setAttribute('aria-expanded', String(expanded));
  }

  setDisabled(disabled) {
    this.element.setAttribute('aria-disabled', String(disabled));
  }

  setHidden(hidden) {
    this.element.setAttribute('aria-hidden', String(hidden));
  }

  setChecked(checked) {
    // For toggle-like 3D controls
    this.element.setAttribute('aria-checked', String(checked));
  }

  setCurrent(current) {
    // For indicating the current item in a navigation
    this.element.setAttribute('aria-current', current ? 'true' : 'false');
  }

  setValueNow(value) {
    // For progress or value indicators
    this.element.setAttribute('aria-valuenow', String(value));
  }

  setLabel(label) {
    this.element.setAttribute('aria-label', label);
  }
}
```

### Describing 3D Interactions

Communicate how to interact with 3D elements:

```javascript
function createInteractionDescription(canvas, interactions) {
  const descId = 'scene-interaction-desc';
  let desc = document.getElementById(descId);

  if (!desc) {
    desc = document.createElement('div');
    desc.id = descId;
    desc.className = 'sr-only';
    canvas.parentElement.appendChild(desc);
    canvas.setAttribute('aria-describedby', descId);
  }

  const instructions = interactions.map(i => `${i.action}: ${i.description}`);
  desc.textContent = instructions.join('. ') + '.';
}

// Usage
createInteractionDescription(canvas, [
  { action: 'Click and drag', description: 'Rotate the view' },
  { action: 'Scroll', description: 'Zoom in and out' },
  { action: 'Tab', description: 'Navigate between solar panels' },
  { action: 'Enter', description: 'Select the focused panel for details' },
  { action: 'Escape', description: 'Clear selection' },
  { action: 'Number keys 1-4', description: 'Switch to preset camera views' }
]);
```

### ARIA Relationships

Use ARIA relationships to connect 3D elements with their descriptions:

```javascript
// aria-labelledby: associates a label with an element
panelButton.setAttribute('aria-labelledby', 'panel-title panel-status');

// aria-describedby: provides extended description
panelButton.setAttribute('aria-describedby', 'panel-specs');

// aria-controls: indicates what this element controls
viewSelector.setAttribute('aria-controls', 'three-canvas');

// aria-owns: creates parent-child relationship in accessibility tree
sceneContainer.setAttribute('aria-owns', 'panel-1 panel-2 panel-3');

// aria-flowto: suggests reading order
panel1.setAttribute('aria-flowto', 'panel-2');
panel2.setAttribute('aria-flowto', 'panel-3');
```

### Accessible Tooltips and Labels

Implement accessible tooltip-like information for 3D objects:

```javascript
class Accessible3DTooltip {
  constructor(container) {
    this.tooltip = document.createElement('div');
    this.tooltip.id = 'scene-tooltip';
    this.tooltip.setAttribute('role', 'tooltip');
    this.tooltip.className = 'sr-only';
    this.tooltip.setAttribute('aria-hidden', 'true');
    container.appendChild(this.tooltip);

    this.currentTarget = null;
  }

  show(targetElement, content) {
    this.tooltip.textContent = content;
    this.tooltip.setAttribute('aria-hidden', 'false');

    // Connect the tooltip to its trigger
    if (this.currentTarget) {
      this.currentTarget.removeAttribute('aria-describedby');
    }
    targetElement.setAttribute('aria-describedby', 'scene-tooltip');
    this.currentTarget = targetElement;
  }

  hide() {
    this.tooltip.setAttribute('aria-hidden', 'true');
    if (this.currentTarget) {
      this.currentTarget.removeAttribute('aria-describedby');
      this.currentTarget = null;
    }
  }

  update(content) {
    if (this.tooltip.getAttribute('aria-hidden') === 'false') {
      this.tooltip.textContent = content;
    }
  }
}
```

## Complete Code Examples

### Example 1: Accessible 3D Solar Panel Configurator

```javascript
import * as THREE from 'three';

class AccessibleSolarConfigurator {
  constructor(container) {
    this.container = container;
    this.announcer = new ScreenReaderAnnouncer();

    // Three.js setup
    this.canvas = document.createElement('canvas');
    this.canvas.setAttribute('tabindex', '0');
    this.canvas.setAttribute('role', 'application');
    this.canvas.setAttribute('aria-label', 'Solar panel roof configurator');
    this.canvas.setAttribute('aria-roledescription', '3D configurator');
    container.appendChild(this.canvas);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(60, 800 / 600, 0.1, 100);
    this.camera.position.set(0, 8, 10);
    this.camera.lookAt(0, 0, 0);
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true });
    this.renderer.setSize(800, 600);

    this.scene.add(new THREE.AmbientLight(0x666666, 1));
    const sun = new THREE.DirectionalLight(0xffffff, 2);
    sun.position.set(5, 10, 5);
    this.scene.add(sun);

    // Accessible controls
    this._createControls(container);

    // Panel grid
    this.panels = [];
    this.panelStates = [];
    this._createPanelGrid(4, 5);

    // Accessible panel list
    this._createPanelList(container);

    this._animate();
  }

  _createControls(container) {
    const controls = new AccessibleControlsOverlay(container, this.scene, this.camera);

    controls.addButton(
      'Select all panels',
      'Enables all 20 solar panels in the installation',
      () => this._setAllPanels(true)
    );

    controls.addButton(
      'Deselect all panels',
      'Disables all solar panels',
      () => this._setAllPanels(false)
    );

    controls.addSlider(
      'Panel tilt angle',
      0, 45, 25, 1,
      (value) => this._setTiltAngle(value)
    );

    controls.addToggle(
      'Show sun path',
      false,
      (enabled) => this._toggleSunPath(enabled)
    );
  }

  _createPanelGrid(rows, cols) {
    const roof = new THREE.Mesh(
      new THREE.PlaneGeometry(rows * 1.5 + 1, cols * 1.2 + 1),
      new THREE.MeshStandardMaterial({ color: 0x888888 })
    );
    roof.rotation.x = -Math.PI / 2;
    this.scene.add(roof);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const panel = new THREE.Mesh(
          new THREE.BoxGeometry(1.2, 0.05, 0.8),
          new THREE.MeshStandardMaterial({ color: 0x1a237e })
        );
        panel.position.set(
          r * 1.4 - (rows - 1) * 0.7,
          0.1,
          c * 1.0 - (cols - 1) * 0.5
        );
        panel.rotation.x = -0.44; // ~25 degree tilt
        panel.userData.index = r * cols + c;
        panel.userData.enabled = true;

        this.scene.add(panel);
        this.panels.push(panel);
        this.panelStates.push(true);
      }
    }
  }

  _createPanelList(container) {
    const listContainer = document.createElement('div');
    listContainer.className = 'sr-only';
    listContainer.setAttribute('role', 'region');
    listContainer.setAttribute('aria-label', 'Solar panel grid');

    const heading = document.createElement('h3');
    heading.textContent = 'Individual Panel Controls';
    listContainer.appendChild(heading);

    const list = document.createElement('div');
    list.setAttribute('role', 'grid');
    list.setAttribute('aria-label', 'Solar panel layout, 4 columns by 5 rows');
    list.setAttribute('aria-colcount', '4');
    list.setAttribute('aria-rowcount', '5');

    for (let r = 0; r < 5; r++) {
      const row = document.createElement('div');
      row.setAttribute('role', 'row');
      row.setAttribute('aria-rowindex', String(r + 1));

      for (let c = 0; c < 4; c++) {
        const index = r * 4 + c;
        const cell = document.createElement('div');
        cell.setAttribute('role', 'gridcell');
        cell.setAttribute('aria-colindex', String(c + 1));

        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.checked = true;
        checkbox.id = `panel-${index}`;
        checkbox.setAttribute('aria-label',
          `Panel row ${r + 1}, column ${c + 1}`);

        checkbox.addEventListener('change', () => {
          this._togglePanel(index, checkbox.checked);
        });

        cell.appendChild(checkbox);
        row.appendChild(cell);
      }
      list.appendChild(row);
    }

    listContainer.appendChild(list);

    // Summary
    this.summaryElement = document.createElement('div');
    this.summaryElement.setAttribute('role', 'status');
    this.summaryElement.setAttribute('aria-live', 'polite');
    this.summaryElement.setAttribute('aria-atomic', 'true');
    this._updateSummary();
    listContainer.appendChild(this.summaryElement);

    container.appendChild(listContainer);
  }

  _togglePanel(index, enabled) {
    this.panelStates[index] = enabled;
    const panel = this.panels[index];
    panel.material.color.set(enabled ? 0x1a237e : 0x555555);
    panel.material.opacity = enabled ? 1.0 : 0.4;
    panel.material.transparent = !enabled;
    panel.userData.enabled = enabled;

    this._updateSummary();
  }

  _setAllPanels(enabled) {
    this.panels.forEach((_, i) => {
      this._togglePanel(i, enabled);
      const checkbox = document.getElementById(`panel-${i}`);
      if (checkbox) checkbox.checked = enabled;
    });
    this.announcer.announce(
      enabled ? 'All 20 panels enabled' : 'All panels disabled'
    );
  }

  _setTiltAngle(degrees) {
    const radians = -(degrees * Math.PI) / 180;
    this.panels.forEach(panel => {
      panel.rotation.x = radians;
    });
    this.announcer.announce(`Panel tilt set to ${degrees} degrees`);
  }

  _toggleSunPath(enabled) {
    this.announcer.announce(
      enabled ? 'Sun path visualization enabled' : 'Sun path visualization hidden'
    );
  }

  _updateSummary() {
    const activeCount = this.panelStates.filter(s => s).length;
    const totalWatts = activeCount * 330;
    const annualKwh = Math.round(totalWatts * 1.22 * 365 / 1000);

    this.summaryElement.textContent =
      `${activeCount} of 20 panels active. ` +
      `Total capacity: ${(totalWatts / 1000).toFixed(1)} kW. ` +
      `Estimated annual production: ${annualKwh.toLocaleString()} kWh.`;
  }

  _animate() {
    requestAnimationFrame(() => this._animate());
    this.renderer.render(this.scene, this.camera);
  }
}
```

### Example 2: Accessible 3D Navigation Menu

```javascript
function createAccessible3DNav(container, items, onSelect) {
  // Hidden navigation structure
  const nav = document.createElement('nav');
  nav.setAttribute('aria-label', '3D scene navigation');

  const menubar = document.createElement('ul');
  menubar.setAttribute('role', 'menubar');
  menubar.setAttribute('aria-orientation', 'horizontal');

  items.forEach((item, index) => {
    const li = document.createElement('li');
    li.setAttribute('role', 'none'); // Presentation role for list items

    const menuitem = document.createElement('button');
    menuitem.setAttribute('role', 'menuitem');
    menuitem.textContent = item.label;
    menuitem.setAttribute('tabindex', index === 0 ? '0' : '-1');

    if (item.description) {
      menuitem.setAttribute('aria-description', item.description);
    }

    if (item.hasSubmenu) {
      menuitem.setAttribute('aria-haspopup', 'true');
      menuitem.setAttribute('aria-expanded', 'false');
    }

    // Keyboard navigation within menu
    menuitem.addEventListener('keydown', (e) => {
      const menuItems = menubar.querySelectorAll('[role="menuitem"]');
      const currentIndex = Array.from(menuItems).indexOf(menuitem);

      switch (e.key) {
        case 'ArrowRight':
          e.preventDefault();
          const next = menuItems[(currentIndex + 1) % menuItems.length];
          next.focus();
          next.setAttribute('tabindex', '0');
          menuitem.setAttribute('tabindex', '-1');
          break;
        case 'ArrowLeft':
          e.preventDefault();
          const prev = menuItems[(currentIndex - 1 + menuItems.length) % menuItems.length];
          prev.focus();
          prev.setAttribute('tabindex', '0');
          menuitem.setAttribute('tabindex', '-1');
          break;
        case 'Enter':
        case ' ':
          e.preventDefault();
          onSelect(item, index);
          break;
        case 'Home':
          e.preventDefault();
          menuItems[0].focus();
          break;
        case 'End':
          e.preventDefault();
          menuItems[menuItems.length - 1].focus();
          break;
      }
    });

    menuitem.addEventListener('click', () => onSelect(item, index));

    li.appendChild(menuitem);
    menubar.appendChild(li);
  });

  nav.appendChild(menubar);
  container.appendChild(nav);
  return nav;
}

// Usage
createAccessible3DNav(container, [
  { label: 'Overview', description: 'Bird-eye view of the entire installation' },
  { label: 'Panel Details', description: 'Close-up view of individual solar panels' },
  { label: 'Wiring', description: 'View electrical connections and conduit layout' },
  { label: 'Production Data', description: 'Energy production visualization', hasSubmenu: true }
], (item, index) => {
  // Transition camera to corresponding view
  console.log(`Selected: ${item.label}`);
});
```

### Example 3: ARIA for Form Controls Embedded in 3D

```javascript
function createAccessibleFormOverlay(container) {
  const form = document.createElement('form');
  form.setAttribute('role', 'form');
  form.setAttribute('aria-label', 'Solar installation configuration');

  // Fieldset for panel settings
  const panelFieldset = document.createElement('fieldset');
  const panelLegend = document.createElement('legend');
  panelLegend.textContent = 'Panel Configuration';
  panelFieldset.appendChild(panelLegend);

  // Panel type selection
  const typeGroup = document.createElement('div');
  typeGroup.setAttribute('role', 'radiogroup');
  typeGroup.setAttribute('aria-label', 'Panel type');

  ['Monocrystalline', 'Polycrystalline', 'Thin-film'].forEach((type, i) => {
    const label = document.createElement('label');
    const radio = document.createElement('input');
    radio.type = 'radio';
    radio.name = 'panel-type';
    radio.value = type.toLowerCase();
    radio.checked = i === 0;
    label.appendChild(radio);
    label.appendChild(document.createTextNode(` ${type}`));
    typeGroup.appendChild(label);
  });
  panelFieldset.appendChild(typeGroup);

  // System size with output
  const sizeLabel = document.createElement('label');
  sizeLabel.setAttribute('for', 'system-size');
  sizeLabel.textContent = 'System size (kW): ';

  const sizeInput = document.createElement('input');
  sizeInput.type = 'range';
  sizeInput.id = 'system-size';
  sizeInput.min = '5';
  sizeInput.max = '500';
  sizeInput.value = '300';
  sizeInput.step = '5';
  sizeInput.setAttribute('aria-valuemin', '5');
  sizeInput.setAttribute('aria-valuemax', '500');
  sizeInput.setAttribute('aria-valuenow', '300');
  sizeInput.setAttribute('aria-valuetext', '300 kilowatts');

  const sizeOutput = document.createElement('output');
  sizeOutput.setAttribute('for', 'system-size');
  sizeOutput.textContent = '300 kW';

  sizeInput.addEventListener('input', () => {
    const value = sizeInput.value;
    sizeOutput.textContent = `${value} kW`;
    sizeInput.setAttribute('aria-valuenow', value);
    sizeInput.setAttribute('aria-valuetext', `${value} kilowatts`);
  });

  panelFieldset.appendChild(sizeLabel);
  panelFieldset.appendChild(sizeInput);
  panelFieldset.appendChild(sizeOutput);

  form.appendChild(panelFieldset);

  // Results region
  const results = document.createElement('div');
  results.setAttribute('role', 'region');
  results.setAttribute('aria-label', 'Configuration results');
  results.setAttribute('aria-live', 'polite');
  results.id = 'config-results';
  results.innerHTML = `
    <dl>
      <dt>Estimated annual production</dt>
      <dd id="result-production">365,000 kWh</dd>
      <dt>Estimated annual savings</dt>
      <dd id="result-savings">$40,332</dd>
      <dt>Simple payback period</dt>
      <dd id="result-payback">2.6 years</dd>
    </dl>
  `;
  form.appendChild(results);

  container.appendChild(form);
  return form;
}
```

## Best Practices

1. **Use `role="application"` only for custom keyboard-interactive widgets.** This role tells screen readers to pass all keystrokes through, disabling their own navigation shortcuts. Only use it on the canvas itself, not on surrounding content.

2. **Always provide `aria-label` or `aria-labelledby` on elements with ARIA roles.** Every custom role must have an accessible name.

3. **Use `aria-roledescription` to give context.** For novel widget types like "3D viewer" or "configurator", this attribute helps screen reader users understand what kind of control they are interacting with.

4. **Use `aria-live` regions for state changes, not for static content.** Live regions should only contain content that changes dynamically.

5. **Keep ARIA simple.** Use the minimum attributes needed to convey the information. Over-using ARIA can make content less accessible, not more.

6. **Use `aria-describedby` for interaction instructions.** Connect the canvas to a hidden element that explains available keyboard commands and interaction patterns.

7. **Validate with accessibility testing tools.** Use axe-core, Lighthouse accessibility audit, and manual screen reader testing to verify your ARIA implementation.

8. **Use semantic HTML first, ARIA second.** A native `<button>` is always better than `<div role="button">`. ARIA does not add behavior, only semantics.

## Common Pitfalls

1. **Adding `role="application"` to the entire page.** This disables screen reader navigation for the whole page. Apply it only to the canvas or the immediate container of the 3D widget.

2. **Using ARIA without keyboard support.** ARIA roles create user expectations. If something has `role="button"`, users expect it to work with Enter and Space. If something has `role="slider"`, users expect arrow keys. Always implement the expected keyboard interaction.

3. **Conflicting native and ARIA semantics.** Do not add `role="button"` to a `<button>` element. It already has that role. Do not add `role="link"` to an `<a href>` element.

4. **Not updating `aria-selected`, `aria-pressed`, or `aria-expanded` dynamically.** These states must reflect the current UI state. Forgetting to update them when the 3D scene changes leaves screen reader users with stale information.

5. **Using `aria-hidden="true"` on visible content.** This removes the element from the accessibility tree. Only use it on content that is purely decorative or has an accessible equivalent elsewhere.

6. **Overusing `aria-live="assertive"`.** Assertive announcements interrupt the screen reader immediately. Use `polite` for routine updates and reserve `assertive` for errors and critical warnings.

## Performance Considerations

- **ARIA attributes have no rendering cost.** They are purely metadata for the accessibility tree and do not affect Three.js rendering performance.

- **DOM updates for ARIA can trigger reflows.** Batch attribute changes and use `requestAnimationFrame` to prevent layout thrashing when updating many elements simultaneously.

- **Live region updates trigger screen reader processing.** Rapid updates create a queue of announcements. Debounce updates to 100-200ms intervals.

- **The parallel DOM structure should be minimal.** Only create DOM elements for objects that the user can meaningfully interact with or needs to know about. A scene with 10,000 triangles might only need 10 accessible DOM elements.

## References

- [WAI-ARIA Authoring Practices Guide](https://www.w3.org/WAI/ARIA/apg/)
- [ARIA Roles (MDN)](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Roles)
- [ARIA States and Properties (MDN)](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Attributes)
- [First Rule of ARIA Use](https://www.w3.org/TR/using-aria/#rule1)
- [Accessible WebGL (Medium)](https://annekagoss.medium.com/accessible-webgl-43d15f9caa21)
- [react-three-a11y](https://github.com/pmndrs/react-three-a11y)
- [BabylonJS Accessibility Scene Tree](https://doc.babylonjs.com/toolsAndResources/accessibility/screenReaders)
- [ARIA Accessibility Best Practices](https://www.accessibilitychecker.org/blog/aria-accessibility/)

## Related Topics

- [Keyboard Navigation](./keyboard-navigation.md) - Implementing keyboard controls for ARIA widgets
- [Screen Reader Patterns](./screen-reader-patterns.md) - ARIA live regions and announcements
- [Reduced Motion Support](./reduced-motion-support.md) - Respecting user motion preferences
- [Interaction and Raycasting](../13-interaction-and-raycasting/) - Linking ARIA controls to 3D interactions
