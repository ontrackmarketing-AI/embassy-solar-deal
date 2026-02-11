/* ============================================================
   Roof Layout Diagram - Interactive SVG Renderer
   Renders panel positions as an interactive SVG in the browser
   ============================================================ */

var RoofLayout = (function () {
  'use strict';

  var currentData = null;
  var svgEl = null;
  var scale = 1;
  var zoomLevel = 1;

  var layers = {
    panels: true,
    setbacks: true,
    pathways: true,
    dimensions: true
  };

  /**
   * Render the roof layout into a container element.
   * @param {string} containerId - DOM element ID
   * @param {object} layoutData - Panel position data from server
   */
  function render(containerId, layoutData) {
    if (!layoutData || !layoutData.roof) return;
    currentData = layoutData;

    var container = document.getElementById(containerId);
    if (!container) return;

    container.innerHTML = '';

    var wrapper = document.createElement('div');
    wrapper.className = 'roof-layout-wrapper';

    // Controls bar
    var controls = buildControls();
    wrapper.appendChild(controls);

    // SVG container
    var svgContainer = document.createElement('div');
    svgContainer.className = 'roof-svg-container';
    svgContainer.id = 'roofSvgContainer';

    wrapper.appendChild(svgContainer);
    container.appendChild(wrapper);

    drawSvg(svgContainer, layoutData);
  }

  function buildControls() {
    var bar = document.createElement('div');
    bar.className = 'roof-layout-controls';

    // Layer toggles
    var toggles = [
      { key: 'panels', label: 'Panels', color: '#3182ce' },
      { key: 'setbacks', label: 'Setbacks', color: '#e53e3e' },
      { key: 'pathways', label: 'Pathways', color: '#d69e2e' },
      { key: 'dimensions', label: 'Dimensions', color: '#4a5568' }
    ];

    var toggleGroup = document.createElement('div');
    toggleGroup.className = 'roof-toggle-group';

    toggles.forEach(function (t) {
      var label = document.createElement('label');
      label.className = 'roof-toggle-label';

      var cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = true;
      cb.dataset.layer = t.key;
      cb.addEventListener('change', function () {
        layers[t.key] = cb.checked;
        updateLayerVisibility();
      });

      var dot = document.createElement('span');
      dot.className = 'roof-toggle-dot';
      dot.style.backgroundColor = t.color;

      label.appendChild(cb);
      label.appendChild(dot);
      label.appendChild(document.createTextNode(' ' + t.label));
      toggleGroup.appendChild(label);
    });

    bar.appendChild(toggleGroup);

    // Zoom controls
    var zoomGroup = document.createElement('div');
    zoomGroup.className = 'roof-zoom-group';

    var btnZoomOut = document.createElement('button');
    btnZoomOut.className = 'btn btn-sm btn-outline-secondary roof-zoom-btn';
    btnZoomOut.innerHTML = '<i class="fas fa-minus"></i>';
    btnZoomOut.title = 'Zoom out';
    btnZoomOut.addEventListener('click', function () { adjustZoom(-0.2); });

    var zoomLabel = document.createElement('span');
    zoomLabel.className = 'roof-zoom-label';
    zoomLabel.id = 'roofZoomLabel';
    zoomLabel.textContent = '100%';

    var btnZoomIn = document.createElement('button');
    btnZoomIn.className = 'btn btn-sm btn-outline-secondary roof-zoom-btn';
    btnZoomIn.innerHTML = '<i class="fas fa-plus"></i>';
    btnZoomIn.title = 'Zoom in';
    btnZoomIn.addEventListener('click', function () { adjustZoom(0.2); });

    var btnReset = document.createElement('button');
    btnReset.className = 'btn btn-sm btn-outline-secondary roof-zoom-btn';
    btnReset.innerHTML = '<i class="fas fa-compress-arrows-alt"></i>';
    btnReset.title = 'Reset zoom';
    btnReset.addEventListener('click', function () { zoomLevel = 1; applyZoom(); });

    zoomGroup.appendChild(btnZoomOut);
    zoomGroup.appendChild(zoomLabel);
    zoomGroup.appendChild(btnZoomIn);
    zoomGroup.appendChild(btnReset);
    bar.appendChild(zoomGroup);

    return bar;
  }

  function adjustZoom(delta) {
    zoomLevel = Math.max(0.4, Math.min(3, zoomLevel + delta));
    applyZoom();
  }

  function applyZoom() {
    var label = document.getElementById('roofZoomLabel');
    if (label) label.textContent = Math.round(zoomLevel * 100) + '%';
    if (svgEl) {
      svgEl.style.transform = 'scale(' + zoomLevel + ')';
      svgEl.style.transformOrigin = 'top left';
    }
  }

  function drawSvg(container, data) {
    var roof = data.roof;
    var padding = 40;
    var containerWidth = container.clientWidth || 700;
    scale = (containerWidth - 2 * padding) / roof.width;
    var totalH = data.carport ? roof.length + 10 + (data.carport.h || 30) : roof.length;
    var svgW = containerWidth;
    var svgH = Math.ceil(totalH * scale + 2 * padding + 20);

    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('width', svgW);
    svg.setAttribute('height', svgH);
    svg.setAttribute('viewBox', '0 0 ' + svgW + ' ' + svgH);
    svg.style.display = 'block';
    svg.style.maxWidth = '100%';
    svg.classList.add('roof-svg');
    svgEl = svg;

    var s = scale;
    function tx(x) { return x * s + padding; }
    function ty(y) { return y * s + padding; }
    function tw(w) { return w * s; }

    // Roof outline
    var roofRect = createRect(ns, tx(0), ty(0), tw(roof.width), tw(roof.length), {
      fill: '#e8ecf1', stroke: '#94a3b8', 'stroke-width': 2, rx: 3
    });
    roofRect.classList.add('layer-roof');
    svg.appendChild(roofRect);

    // Setback zone
    var sb = data.setback.rect;
    var setbackRect = createRect(ns, tx(sb.insetX), ty(sb.insetY), tw(sb.innerW), tw(sb.innerH), {
      fill: 'none', stroke: '#e53e3e', 'stroke-width': 1.5, 'stroke-dasharray': '8,4', rx: 1
    });
    setbackRect.classList.add('layer-setbacks');
    svg.appendChild(setbackRect);

    // Setback labels
    var sbLabel = createText(ns, tx(roof.width / 2), ty(0) - 8, data.setback.distance + 'ft fire code setback', {
      'text-anchor': 'middle', 'font-size': '10', fill: '#e53e3e', 'font-weight': '500'
    });
    sbLabel.classList.add('layer-setbacks');
    svg.appendChild(sbLabel);

    // Pathways
    var pwGroup = document.createElementNS(ns, 'g');
    pwGroup.classList.add('layer-pathways');
    data.pathways.forEach(function (pw) {
      var pwRect = createRect(ns, tx(pw.x), ty(pw.y), tw(pw.w), tw(pw.h), {
        fill: '#fefcbf', stroke: '#d69e2e', 'stroke-width': 0.5, opacity: 0.8
      });
      pwGroup.appendChild(pwRect);

      // Pathway label
      if (pw.orientation === 'vertical' && tw(pw.h) > 40) {
        var lbl = createText(ns, tx(pw.x + pw.w / 2), ty(pw.y + pw.h / 2), pw.w + 'ft path', {
          'text-anchor': 'middle', 'font-size': '8', fill: '#b7791f',
          transform: 'rotate(-90,' + tx(pw.x + pw.w / 2) + ',' + ty(pw.y + pw.h / 2) + ')'
        });
        pwGroup.appendChild(lbl);
      }
    });
    svg.appendChild(pwGroup);

    // Panels
    var panelGroup = document.createElementNS(ns, 'g');
    panelGroup.classList.add('layer-panels');

    // Tooltip element
    var tooltip = document.createElementNS(ns, 'g');
    tooltip.setAttribute('id', 'roofTooltip');
    tooltip.style.display = 'none';
    tooltip.style.pointerEvents = 'none';

    var ttBg = createRect(ns, 0, 0, 140, 44, {
      fill: '#1a365d', rx: 4, opacity: 0.95
    });
    tooltip.appendChild(ttBg);

    var ttLine1 = createText(ns, 8, 16, '', { fill: '#fff', 'font-size': '10', 'font-weight': '600' });
    ttLine1.setAttribute('id', 'ttLine1');
    tooltip.appendChild(ttLine1);

    var ttLine2 = createText(ns, 8, 32, '', { fill: '#f6ad55', 'font-size': '9' });
    ttLine2.setAttribute('id', 'ttLine2');
    tooltip.appendChild(ttLine2);

    data.panels.forEach(function (p) {
      var rect = createRect(ns, tx(p.x), ty(p.y), tw(p.w), tw(p.h), {
        fill: '#3182ce', stroke: '#2b6cb0', 'stroke-width': 0.3, opacity: 0.85, rx: 0.5
      });
      rect.classList.add('panel-rect');
      rect.dataset.panelId = p.id;
      rect.dataset.watts = p.watts;
      rect.dataset.row = p.row;
      rect.dataset.col = p.col;
      rect.dataset.zone = p.zone;

      rect.addEventListener('mouseenter', function (e) {
        rect.setAttribute('fill', '#f6ad55');
        rect.setAttribute('opacity', '1');
        rect.setAttribute('stroke', '#dd6b20');
        rect.setAttribute('stroke-width', '1.5');

        var ttl1 = document.getElementById('ttLine1');
        var ttl2 = document.getElementById('ttLine2');
        if (ttl1) ttl1.textContent = 'Panel #' + p.id + ' | Zone ' + p.zone;
        if (ttl2) ttl2.textContent = p.watts + 'W | Row ' + (p.row + 1) + ', Col ' + (p.col + 1);

        tooltip.style.display = '';
        var cx = tx(p.x) + tw(p.w) / 2;
        var cy = ty(p.y) - 50;
        if (cy < 10) cy = ty(p.y) + tw(p.h) + 6;
        tooltip.setAttribute('transform', 'translate(' + cx + ',' + cy + ')');
      });

      rect.addEventListener('mouseleave', function () {
        rect.setAttribute('fill', '#3182ce');
        rect.setAttribute('opacity', '0.85');
        rect.setAttribute('stroke', '#2b6cb0');
        rect.setAttribute('stroke-width', '0.3');
        tooltip.style.display = 'none';
      });

      panelGroup.appendChild(rect);
    });

    svg.appendChild(panelGroup);
    svg.appendChild(tooltip);

    // Carport
    if (data.carport) {
      var cp = data.carport;
      var cpRect = createRect(ns, tx(cp.x), ty(cp.y), tw(cp.w), tw(cp.h), {
        fill: '#f0fff4', stroke: '#38a169', 'stroke-width': 1.5, 'stroke-dasharray': '6,3', rx: 3
      });
      svg.appendChild(cpRect);

      var cpLabel = createText(ns, tx(cp.x + cp.w / 2), ty(cp.y + cp.h / 2) + 4,
        'Carport/Pergola: ' + cp.panelCount + ' panels', {
          'text-anchor': 'middle', 'font-size': '10', fill: '#276749', 'font-weight': '500'
        });
      svg.appendChild(cpLabel);
    }

    // Dimension annotations
    var dimGroup = document.createElementNS(ns, 'g');
    dimGroup.classList.add('layer-dimensions');

    // Bottom dimension line (width)
    var dimY = ty(roof.length) + 20;
    dimGroup.appendChild(createLine(ns, tx(0), dimY, tx(roof.width), dimY, { stroke: '#4a5568', 'stroke-width': 1 }));
    dimGroup.appendChild(createLine(ns, tx(0), dimY - 4, tx(0), dimY + 4, { stroke: '#4a5568', 'stroke-width': 1 }));
    dimGroup.appendChild(createLine(ns, tx(roof.width), dimY - 4, tx(roof.width), dimY + 4, { stroke: '#4a5568', 'stroke-width': 1 }));
    dimGroup.appendChild(createText(ns, tx(roof.width / 2), dimY + 14, roof.width + ' ft', {
      'text-anchor': 'middle', 'font-size': '10', fill: '#4a5568', 'font-weight': '500'
    }));

    // Right dimension line (length)
    var dimX = tx(roof.width) + 20;
    dimGroup.appendChild(createLine(ns, dimX, ty(0), dimX, ty(roof.length), { stroke: '#4a5568', 'stroke-width': 1 }));
    dimGroup.appendChild(createLine(ns, dimX - 4, ty(0), dimX + 4, ty(0), { stroke: '#4a5568', 'stroke-width': 1 }));
    dimGroup.appendChild(createLine(ns, dimX - 4, ty(roof.length), dimX + 4, ty(roof.length), { stroke: '#4a5568', 'stroke-width': 1 }));
    var rLabel = createText(ns, dimX + 6, ty(roof.length / 2), roof.length + ' ft', {
      'font-size': '10', fill: '#4a5568', 'font-weight': '500'
    });
    rLabel.setAttribute('transform', 'rotate(-90,' + (dimX + 6) + ',' + ty(roof.length / 2) + ')');
    dimGroup.appendChild(rLabel);

    svg.appendChild(dimGroup);

    container.appendChild(svg);
  }

  function updateLayerVisibility() {
    var layerNames = ['panels', 'setbacks', 'pathways', 'dimensions'];
    layerNames.forEach(function (name) {
      var elements = document.querySelectorAll('.layer-' + name);
      elements.forEach(function (el) {
        el.style.display = layers[name] ? '' : 'none';
      });
    });
  }

  // SVG helper: create a rect
  function createRect(ns, x, y, w, h, attrs) {
    var rect = document.createElementNS(ns, 'rect');
    rect.setAttribute('x', x);
    rect.setAttribute('y', y);
    rect.setAttribute('width', w);
    rect.setAttribute('height', h);
    for (var k in attrs) {
      rect.setAttribute(k, attrs[k]);
    }
    return rect;
  }

  // SVG helper: create text
  function createText(ns, x, y, text, attrs) {
    var el = document.createElementNS(ns, 'text');
    el.setAttribute('x', x);
    el.setAttribute('y', y);
    el.textContent = text;
    for (var k in attrs) {
      el.setAttribute(k, attrs[k]);
    }
    return el;
  }

  // SVG helper: create line
  function createLine(ns, x1, y1, x2, y2, attrs) {
    var el = document.createElementNS(ns, 'line');
    el.setAttribute('x1', x1);
    el.setAttribute('y1', y1);
    el.setAttribute('x2', x2);
    el.setAttribute('y2', y2);
    for (var k in attrs) {
      el.setAttribute(k, attrs[k]);
    }
    return el;
  }

  return {
    render: render
  };
})();
