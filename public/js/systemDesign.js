/* ============================================================
   System Design Module - Step 2
   Dynamically loads equipment from backend API
   ============================================================ */

var SystemDesign = (function () {
  'use strict';

  var siteData = null;
  var equipmentData = { panels: [], inverters: [] };

  function init() {
    var panelSelect = document.getElementById('panelSelect');
    var inverterSelect = document.getElementById('inverterSelect');
    var btnConfirm = document.getElementById('btnConfirmDesign');
    var btnBack = document.getElementById('btnBackToStep1');

    if (panelSelect) panelSelect.addEventListener('change', recalculate);
    if (inverterSelect) inverterSelect.addEventListener('change', recalculate);

    if (btnConfirm) {
      btnConfirm.addEventListener('click', onConfirmDesign);
    }

    if (btnBack) {
      btnBack.addEventListener('click', function () { App.showStep(1); });
    }

    // Load equipment from backend
    loadEquipment();
  }

  async function loadEquipment() {
    try {
      var response = await fetch('/api/system-design/equipment');
      var data = await response.json();
      equipmentData = data;

      // Populate panel dropdown
      var panelSelect = document.getElementById('panelSelect');
      if (panelSelect && data.panels) {
        panelSelect.innerHTML = '';
        data.panels.forEach(function (p) {
          var opt = document.createElement('option');
          opt.value = p.id;
          var areaFt2 = ((p.dimensions.length / 304.8) * (p.dimensions.width / 304.8)).toFixed(1);
          opt.setAttribute('data-watts', p.wattage);
          opt.setAttribute('data-eff', (p.efficiency * 100).toFixed(1));
          opt.setAttribute('data-area', areaFt2);
          opt.textContent = p.manufacturer + ' ' + p.model + ' (' + p.wattage + 'W, ' + (p.efficiency * 100).toFixed(1) + '%)';
          panelSelect.appendChild(opt);
        });
      }

      // Populate inverter dropdown
      var inverterSelect = document.getElementById('inverterSelect');
      if (inverterSelect && data.inverters) {
        inverterSelect.innerHTML = '';
        data.inverters.forEach(function (i) {
          var opt = document.createElement('option');
          opt.value = i.id;
          opt.setAttribute('data-kw', i.ratedPowerAC / 1000);
          opt.setAttribute('data-eff', (i.efficiency * 100).toFixed(1));
          opt.textContent = i.manufacturer + ' ' + i.model + ' (' + (i.ratedPowerAC / 1000) + 'kW, ' + (i.efficiency * 100).toFixed(1) + '%)';
          inverterSelect.appendChild(opt);
        });
      }

      recalculate();
    } catch (err) {
      console.warn('Could not load equipment from backend:', err);
    }
  }

  function populate(data) {
    siteData = data;
    var sa = data.siteData || data.siteAssessment || data;

    // Display site assessment results
    setText('resLocation', data.client ? data.client.name : (sa.propertyName || sa.address || '--'));
    setText('resLatLon', formatLatLon(sa.latitude || sa.lat, sa.longitude || sa.lon));
    setText('resSolarResource', ((sa.solarResource ? sa.solarResource.avgGHI : null) || sa.avgSolarResource || '--') + ' kWh/m\u00B2/day');

    var usable = sa.grossRoofArea ? Math.round(sa.grossRoofArea * 0.65) : 0;
    setText('resUsableArea', formatNum(usable) + ' sq ft');

    recalculate();
  }

  function recalculate() {
    if (!siteData) return;

    var sa = siteData.siteData || siteData.siteAssessment || siteData;
    var targetKW = sa.targetSystemSizeKw || 300;
    var grossArea = sa.grossRoofArea || 20000;
    var usableArea = Math.round(grossArea * 0.65);

    // Panel calculations
    var panelOpt = getSelectedOption('panelSelect');
    if (!panelOpt || !panelOpt.value) return;

    var panelWatts = parseFloat(panelOpt.dataset.watts) || 580;
    var panelEff = parseFloat(panelOpt.dataset.eff) || 21.6;
    var panelArea = parseFloat(panelOpt.dataset.area) || 17.1;

    var panelCount = Math.ceil((targetKW * 1000) / panelWatts);
    var effectivePanelArea = panelArea * 1.5; // row spacing for flat roof
    var totalPanelArea = panelCount * panelArea;
    var maxOnRoof = Math.floor(usableArea * 0.95 / effectivePanelArea);
    var roofCoveragePct = ((Math.min(panelCount, maxOnRoof) * panelArea / grossArea) * 100).toFixed(1);
    var dcCapacity = ((panelCount * panelWatts) / 1000).toFixed(1);
    var arraysNeeded = Math.ceil(panelCount / 12);

    setText('panelCount', formatNum(panelCount));
    setText('arrayCount', arraysNeeded);
    setText('roofCoverage', roofCoveragePct + '%');
    setText('dcCapacity', dcCapacity + ' kW');

    // Inverter calculations
    var invOpt = getSelectedOption('inverterSelect');
    if (!invOpt || !invOpt.value) return;

    var invKW = parseFloat(invOpt.dataset.kw) || 110;
    var invEff = parseFloat(invOpt.dataset.eff) || 98.5;

    var inverterCount = Math.ceil(parseFloat(dcCapacity) / invKW);
    var acCapacity = (inverterCount * invKW).toFixed(0);
    var panelsPerInverter = Math.ceil(panelCount / inverterCount);
    var stringsPerInverter = Math.ceil(panelsPerInverter / 12);
    var stringConfig = stringsPerInverter + ' strings x 12 modules';

    var dcAcRatio = (parseFloat(dcCapacity) / parseFloat(acCapacity)).toFixed(2);

    setText('inverterCount', formatNum(inverterCount));
    setText('acCapacity', acCapacity + ' kW');
    setText('dcAcRatio', dcAcRatio);
    setText('stringConfig', stringConfig);

    // System summary
    setText('sumPanels', formatNum(panelCount));
    setText('sumInverters', formatNum(inverterCount));
    setText('sumDC', dcCapacity);
    setText('sumAC', acCapacity);
    setText('sumRatio', dcAcRatio);
    setText('sumCoverage', roofCoveragePct + '%');

    // Check if supplemental structure needed
    var supplemental = document.getElementById('supplementalNotice');
    var supplementalText = document.getElementById('supplementalText');
    if (panelCount > maxOnRoof) {
      var excessPanels = panelCount - maxOnRoof;
      var carportArea = Math.ceil(excessPanels * effectivePanelArea);
      if (supplemental) supplemental.style.display = 'block';
      if (supplementalText) {
        supplementalText.textContent = excessPanels + ' panels won\'t fit on roof. ' +
          'Recommend carport/pergola structure (~' + formatNum(carportArea) + ' sq ft) for remaining panels.';
      }
    } else {
      if (supplemental) supplemental.style.display = 'none';
    }

    // Store design data
    App.state.systemDesign = {
      panelId: panelOpt.value,
      inverterId: invOpt.value,
      panelModel: panelOpt.textContent,
      panelWatts: panelWatts,
      panelEfficiency: panelEff,
      panelArea: panelArea,
      panelCount: panelCount,
      arrayCount: arraysNeeded,
      roofCoverage: parseFloat(roofCoveragePct),
      dcCapacity: parseFloat(dcCapacity),
      inverterModel: invOpt.textContent,
      inverterKW: invKW,
      inverterEfficiency: invEff,
      inverterCount: inverterCount,
      acCapacity: parseFloat(acCapacity),
      dcAcRatio: parseFloat(dcAcRatio),
      stringConfig: stringConfig,
      needsSupplemental: panelCount > maxOnRoof
    };
  }

  async function onConfirmDesign() {
    if (!App.state.proposalId) {
      API.showError('No proposal ID found. Please complete Step 1 first.');
      return;
    }

    var design = App.state.systemDesign;
    if (!design || !design.panelId || !design.inverterId) {
      API.showError('Please select a panel and inverter.');
      return;
    }

    try {
      API.showLoading('Designing system...');
      var result = await API.getSystemDesign(App.state.proposalId, {
        panelId: design.panelId,
        inverterId: design.inverterId,
        targetCapacityKw: (App.state.siteData || {}).targetSystemSizeKw || 300
      });
      API.hideLoading();

      // Merge server response
      if (result && result.systemDesign) {
        App.state.serverSystemDesign = result.systemDesign;

        // Render panel layout diagram if positions available
        if (result.systemDesign.panelPositions && typeof RoofLayout !== 'undefined') {
          showRoofLayout(result.systemDesign.panelPositions);
          return; // Don't auto-navigate; let user view the layout first
        }
      }
      App.showStep(3);
      ProductionView.load();
    } catch (err) {
      API.hideLoading();
      console.error('System design confirmation failed:', err);
    }
  }

  function showRoofLayout(panelPositions) {
    var layoutCard = document.getElementById('roofLayoutContainer');
    if (!layoutCard) return;
    layoutCard.style.display = 'block';

    // Update confirm button to now proceed to Step 3
    var btnConfirm = document.getElementById('btnConfirmDesign');
    if (btnConfirm) {
      btnConfirm.textContent = 'Continue to Production';
      btnConfirm.innerHTML = 'Continue to Production<i class="fas fa-arrow-right ms-2"></i>';
      btnConfirm.onclick = function () {
        App.showStep(3);
        ProductionView.load();
      };
    }

    // Scroll to the layout diagram
    layoutCard.scrollIntoView({ behavior: 'smooth', block: 'start' });

    // Small delay to ensure the container has dimensions before rendering SVG
    setTimeout(function () {
      RoofLayout.render('roofLayoutDiagram', panelPositions);
    }, 150);
  }

  // Helpers
  function getSelectedOption(selectId) {
    var sel = document.getElementById(selectId);
    if (!sel || sel.selectedIndex < 0) return {};
    return sel.options[sel.selectedIndex];
  }

  function setText(id, val) {
    var el = document.getElementById(id);
    if (el) el.textContent = val;
  }

  function formatNum(n) {
    return Number(n).toLocaleString();
  }

  function formatLatLon(lat, lon) {
    if (!lat && !lon) return '--';
    return (parseFloat(lat) || 0).toFixed(4) + ', ' + (parseFloat(lon) || 0).toFixed(4);
  }

  return {
    init: init,
    populate: populate,
    recalculate: recalculate
  };
})();
