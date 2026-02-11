/**
 * HUD Overlay Controls for 3D Saudi Embassy Solar Visualization
 * Creates stat cards, camera preset buttons, and action controls
 */

import { PRESETS } from './cameraPresets.js';

/**
 * Initialize the UI overlay inside the viewer container
 * @param {HTMLElement} container - The viewer container element
 * @param {import('./sceneManager.js').SceneManager} sceneManager - SceneManager instance
 * @param {Object} panelStats - { panelCount, capacityKw, coverageArea, annualProductionKwh }
 */
export function initUI(container, sceneManager, panelStats) {
  // Stats bar (top-left)
  const statsBar = createStatsBar(panelStats);
  container.appendChild(statsBar);

  // Camera preset buttons (right side)
  const cameraPanel = createCameraPanel(sceneManager);
  container.appendChild(cameraPanel);

  // Action buttons (bottom-right)
  const actionBar = createActionBar(container, sceneManager);
  container.appendChild(actionBar);
}

function createStatsBar(stats) {
  const bar = document.createElement('div');
  bar.className = 'viewer-stats-bar';
  Object.assign(bar.style, {
    position: 'absolute',
    top: '16px',
    left: '16px',
    display: 'flex',
    gap: '10px',
    zIndex: '10',
    pointerEvents: 'none',
    flexWrap: 'wrap'
  });

  const cards = [
    { label: 'Panels', value: stats.panelCount.toLocaleString(), icon: 'fa-solar-panel' },
    { label: 'Capacity', value: `${stats.capacityKw} kW`, icon: 'fa-bolt' },
    { label: 'Coverage', value: `${stats.coverageArea.toLocaleString()} sqft`, icon: 'fa-ruler-combined' },
    { label: 'Annual', value: `${stats.annualProductionKwh.toLocaleString()} kWh`, icon: 'fa-chart-line' }
  ];

  cards.forEach(card => {
    const el = document.createElement('div');
    Object.assign(el.style, {
      background: 'rgba(0, 0, 0, 0.7)',
      color: '#fff',
      padding: '8px 14px',
      borderRadius: '8px',
      fontSize: '13px',
      fontFamily: 'system-ui, -apple-system, sans-serif',
      backdropFilter: 'blur(8px)',
      lineHeight: '1.3',
      minWidth: '100px'
    });
    el.innerHTML = `
      <div style="opacity:0.7;font-size:11px;margin-bottom:2px;">
        <i class="fas ${card.icon}" style="margin-right:4px;"></i>${card.label}
      </div>
      <div style="font-weight:600;font-size:16px;">${card.value}</div>
    `;
    bar.appendChild(el);
  });

  return bar;
}

function createCameraPanel(sceneManager) {
  const panel = document.createElement('div');
  panel.className = 'viewer-camera-panel';
  Object.assign(panel.style, {
    position: 'absolute',
    top: '16px',
    right: '16px',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    zIndex: '10'
  });

  const buttons = [];

  Object.entries(PRESETS).forEach(([key, preset]) => {
    const btn = document.createElement('button');
    btn.title = `${preset.label} - ${preset.description}`;
    btn.dataset.preset = key;
    Object.assign(btn.style, {
      width: '40px',
      height: '40px',
      border: 'none',
      borderRadius: '8px',
      background: key === 'isometric' ? 'rgba(37, 99, 235, 0.9)' : 'rgba(0, 0, 0, 0.6)',
      color: '#fff',
      cursor: 'pointer',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontSize: '15px',
      backdropFilter: 'blur(8px)',
      transition: 'background 0.2s'
    });
    btn.innerHTML = `<i class="fas ${preset.icon}"></i>`;

    btn.addEventListener('mouseenter', () => {
      if (sceneManager.currentPreset !== key) {
        btn.style.background = 'rgba(37, 99, 235, 0.6)';
      }
    });
    btn.addEventListener('mouseleave', () => {
      if (sceneManager.currentPreset !== key) {
        btn.style.background = 'rgba(0, 0, 0, 0.6)';
      }
    });

    btn.addEventListener('click', () => {
      sceneManager.setCameraPreset(key);
      // Update active state
      buttons.forEach(b => {
        b.style.background = b.dataset.preset === key
          ? 'rgba(37, 99, 235, 0.9)'
          : 'rgba(0, 0, 0, 0.6)';
      });
    });

    buttons.push(btn);
    panel.appendChild(btn);
  });

  return panel;
}

function createActionBar(container, sceneManager) {
  const bar = document.createElement('div');
  bar.className = 'viewer-action-bar';
  Object.assign(bar.style, {
    position: 'absolute',
    bottom: '16px',
    right: '16px',
    display: 'flex',
    gap: '8px',
    zIndex: '10'
  });

  // Toggle panels (before/after)
  const toggleBtn = createActionButton('fa-eye', 'Toggle Panels');
  let panelsOn = true;
  toggleBtn.addEventListener('click', () => {
    panelsOn = !panelsOn;
    sceneManager.togglePanels(panelsOn);
    const icon = toggleBtn.querySelector('i');
    icon.className = panelsOn ? 'fas fa-eye' : 'fas fa-eye-slash';
    toggleBtn.title = panelsOn ? 'Hide Panels' : 'Show Panels';
    toggleBtn.style.background = panelsOn
      ? 'rgba(0, 0, 0, 0.6)'
      : 'rgba(220, 38, 38, 0.7)';
  });
  bar.appendChild(toggleBtn);

  // Screenshot
  const screenshotBtn = createActionButton('fa-camera', 'Capture Screenshot');
  screenshotBtn.addEventListener('click', () => {
    sceneManager.captureScreenshot('saudi-embassy-solar-3d.png');
  });
  bar.appendChild(screenshotBtn);

  // Fullscreen
  const fullscreenBtn = createActionButton('fa-expand', 'Fullscreen');
  fullscreenBtn.addEventListener('click', () => {
    if (!document.fullscreenElement) {
      container.requestFullscreen().then(() => {
        fullscreenBtn.querySelector('i').className = 'fas fa-compress';
        fullscreenBtn.title = 'Exit Fullscreen';
      }).catch(() => {});
    } else {
      document.exitFullscreen().then(() => {
        fullscreenBtn.querySelector('i').className = 'fas fa-expand';
        fullscreenBtn.title = 'Fullscreen';
      }).catch(() => {});
    }
  });
  bar.appendChild(fullscreenBtn);

  // Update fullscreen button when exiting via Esc
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement) {
      fullscreenBtn.querySelector('i').className = 'fas fa-expand';
      fullscreenBtn.title = 'Fullscreen';
    }
  });

  return bar;
}

function createActionButton(iconClass, title) {
  const btn = document.createElement('button');
  btn.title = title;
  Object.assign(btn.style, {
    width: '42px',
    height: '42px',
    border: 'none',
    borderRadius: '8px',
    background: 'rgba(0, 0, 0, 0.6)',
    color: '#fff',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '16px',
    backdropFilter: 'blur(8px)',
    transition: 'background 0.2s'
  });
  btn.innerHTML = `<i class="fas ${iconClass}"></i>`;

  btn.addEventListener('mouseenter', () => {
    btn.style.background = 'rgba(37, 99, 235, 0.7)';
  });
  btn.addEventListener('mouseleave', () => {
    // Restore based on data state if needed
    if (!btn.dataset.active) {
      btn.style.background = 'rgba(0, 0, 0, 0.6)';
    }
  });

  return btn;
}
