/* ============================================================
   Production View Module - Step 3
   ============================================================ */

var ProductionView = (function () {
  'use strict';

  function init() {
    var btnBack = document.getElementById('btnBackToStep2');
    var btnNext = document.getElementById('btnToFinancial');

    if (btnBack) {
      btnBack.addEventListener('click', function () { App.showStep(2); });
    }
    if (btnNext) {
      btnNext.addEventListener('click', function () {
        App.showStep(4);
        FinancialView.load();
      });
    }
  }

  async function load() {
    if (!App.state.proposalId) return;

    try {
      var result = await API.getProduction(App.state.proposalId);
      App.state.production = result;
      render(result);
    } catch (err) {
      console.error('Production load failed:', err);
    }
  }

  function render(data) {
    var prod = data.production || data;
    var monthly = prod.monthlyProduction || [];
    var annual = prod.annualProduction || 0;
    var dcCapacity = (App.state.systemDesign && App.state.systemDesign.dcCapacity) ||
      (App.state.serverSystemDesign && App.state.serverSystemDesign.summary && App.state.serverSystemDesign.summary.actualDcCapacityKw) || 300;

    // Annual summary
    setText('prodTotal', formatNum(Math.round(annual)));

    var specificYield = dcCapacity > 0 ? (annual / dcCapacity).toFixed(0) : '--';
    setText('prodSpecificYield', specificYield);

    var capFactor = prod.capacityFactor || (dcCapacity > 0 ? (annual / (dcCapacity * 8760) * 100) : 0);
    setText('prodPerfRatio', (typeof capFactor === 'number' ? capFactor.toFixed(1) : capFactor) + '%');

    // Year 25 with degradation (2% yr1, 0.5%/yr after)
    var yr1Prod = annual * 0.98;
    var year25Prod = yr1Prod * Math.pow(0.995, 23);
    setText('prodYear25', formatNum(Math.round(year25Prod)));

    // Solar resource data from site assessment
    var siteData = App.state.siteAssessment && App.state.siteAssessment.siteData;
    if (siteData && siteData.solarResource) {
      var sr = siteData.solarResource;
      setText('resGHI', (sr.avgGHI || '--') + ' kWh/m\u00B2/day');
      setText('resDNI', (sr.avgDNI || '--') + ' kWh/m\u00B2/day');
      setText('resTilt', (sr.avgTilt || '--') + ' kWh/m\u00B2/day');
    }

    var degradationPct = ((1 - (year25Prod / annual)) * 100).toFixed(1);
    setText('resDegradation', '-' + degradationPct + '% over 25 yrs');
    setText('resDegRate', '0.5%/yr');

    // Monthly chart
    renderMonthlyChart(monthly);

    // Monthly table
    renderMonthlyTable(monthly, dcCapacity);
  }

  function renderMonthlyChart(monthly) {
    var labels = monthly.map(function (m) { return m.monthShort || m.month; });
    var values = monthly.map(function (m) { return m.kwhAC || m.energy || 0; });

    Charts.createMonthlyProductionChart('monthlyProductionChart', {
      labels: labels,
      values: values
    });
  }

  function renderMonthlyTable(monthly, dcCapacity) {
    var tbody = document.getElementById('monthlyTableBody');
    if (!tbody) return;

    var rows = '';
    var totalEnergy = 0;

    for (var i = 0; i < monthly.length; i++) {
      var m = monthly[i];
      var energy = m.kwhAC || m.energy || 0;
      totalEnergy += energy;
      var solar = m.solarRadiation;
      var daysInMonth = new Date(2025, i + 1, 0).getDate();
      var hoursInMonth = daysInMonth * 24;
      var capFactor = dcCapacity > 0 ? ((energy / (dcCapacity * hoursInMonth)) * 100).toFixed(1) : '--';

      rows += '<tr>';
      rows += '<td><strong>' + (m.month || m.monthShort) + '</strong></td>';
      rows += '<td>' + (typeof solar === 'number' ? solar.toFixed(2) : '--') + '</td>';
      rows += '<td>' + formatNum(Math.round(energy)) + '</td>';
      rows += '<td>' + capFactor + '%</td>';
      rows += '</tr>';
    }

    // Total row
    rows += '<tr class="table-dark">';
    rows += '<td><strong>Total</strong></td>';
    rows += '<td>--</td>';
    rows += '<td><strong>' + formatNum(Math.round(totalEnergy)) + '</strong></td>';
    rows += '<td>--</td>';
    rows += '</tr>';

    tbody.innerHTML = rows;
  }

  // Helpers
  function setText(id, val) {
    var el = document.getElementById(id);
    if (el) el.textContent = val;
  }

  function formatNum(n) {
    return Number(n).toLocaleString();
  }

  return {
    init: init,
    load: load,
    render: render
  };
})();
