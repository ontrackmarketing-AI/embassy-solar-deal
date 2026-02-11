/* ============================================================
   Financial View Module - Step 4
   Maps to backend response from /api/financial/:id
   ============================================================ */

var FinancialView = (function () {
  'use strict';

  function init() {
    var btnBack = document.getElementById('btnBackToStep3');
    var btnNext = document.getElementById('btnToGenerate');
    var btnFetch = document.getElementById('btnFetchRates');

    if (btnBack) {
      btnBack.addEventListener('click', function () { App.showStep(3); });
    }
    if (btnNext) {
      btnNext.addEventListener('click', function () {
        App.showStep(5);
        ProposalPreview.load();
      });
    }
    if (btnFetch) {
      btnFetch.addEventListener('click', fetchUtilityRates);
    }
  }

  async function fetchUtilityRates() {
    try {
      var result = await API.getUtilityRates('Pepco', 'DC');
      if (result && result.rates) {
        var rateInput = document.getElementById('utilityRate');
        if (rateInput) rateInput.value = result.rates.energyRate.toFixed(4);
      }
    } catch (err) {
      console.error('Failed to fetch utility rates:', err);
    }
  }

  async function load() {
    if (!App.state.proposalId) return;

    var rate = parseFloat(document.getElementById('utilityRate').value) || 0.1105;

    try {
      var result = await API.getFinancial(App.state.proposalId, { utilityRate: rate });
      App.state.financial = result;
      render(result);
    } catch (err) {
      console.error('Financial analysis failed:', err);
    }
  }

  function render(data) {
    var fin = data.financial || data;
    var costs = fin.systemCost || {};
    var incentives = fin.incentives || {};
    var metrics = fin.metrics || {};
    var cashFlows = fin.cashFlows || [];
    var savings = fin.savings || {};

    // Cost breakdown
    setText('costEquipment', formatCurrency(costs.equipment));
    setText('costRacking', formatCurrency(costs.softCosts));
    setText('costLabor', formatCurrency(costs.labor));
    setText('costPermits', formatCurrency(costs.permits));
    setText('costInterconnection', formatCurrency(costs.contingency));
    setText('costTotal', formatCurrency(costs.total));

    var dcCapacity = (App.state.systemDesign && App.state.systemDesign.dcCapacity) || 300;
    var costPerWatt = dcCapacity > 0 ? (costs.total / (dcCapacity * 1000)).toFixed(2) : '--';
    setText('costPerWatt', '$' + costPerWatt + '/W');

    // Incentives
    var itcAmt = incentives.itc ? incentives.itc.amount : 0;
    var macrsTotal = incentives.macrs ? incentives.macrs.totalTaxSavings : 0;
    var srecEst = savings.lifetime ? Math.round(cashFlows.reduce(function(s, cf) { return s + (cf.srecRevenue || 0); }, 0)) : 0;

    setText('itcAmount', '-' + formatCurrency(itcAmt));
    setText('macrsValue', '-' + formatCurrency(macrsTotal));
    setText('srecValue', srecEst > 0 ? formatCurrency(srecEst) : '$0');
    setText('netCost', formatCurrency(incentives.netCostAfterIncentives || (costs.total - itcAmt)));

    // Key metrics
    setText('metricPayback', (metrics.simplePayback || '--') + ' yrs');
    setText('metricNPV', formatCurrency(metrics.npv));
    setText('metricIRR', (metrics.irrPercent || '--') + '%');
    setText('metricLCOE', metrics.lcoePerKwh || '--');
    setText('metricSavings25', formatCurrency(metrics.totalNetBenefit || savings.lifetime));
    setText('metricROI', (metrics.roi || '--') + '%');

    // MACRS table
    renderMACRS(incentives);

    // Charts
    renderCharts(costs, cashFlows, incentives);
  }

  function renderMACRS(incentives) {
    var tbody = document.getElementById('macrsTableBody');
    if (!tbody || !incentives.macrs) return;

    var schedule = incentives.macrs.schedule || [];
    var rows = '';

    for (var i = 0; i < schedule.length; i++) {
      var yr = schedule[i];
      rows += '<tr>';
      rows += '<td>Year ' + yr.year + '</td>';
      rows += '<td>' + (yr.depreciationPercent * 100).toFixed(1) + '%</td>';
      rows += '<td>' + formatCurrency(yr.taxSavings) + '</td>';
      rows += '</tr>';
    }

    tbody.innerHTML = rows;
  }

  function renderCharts(costs, cashFlows, incentives) {
    // Cost breakdown pie chart
    var costData = [
      { label: 'Equipment', value: costs.equipment || 0 },
      { label: 'Labor', value: costs.labor || 0 },
      { label: 'Soft Costs', value: costs.softCosts || 0 },
      { label: 'Permits', value: costs.permits || 0 },
      { label: 'Contingency', value: costs.contingency || 0 }
    ].filter(function (d) { return d.value > 0; });

    Charts.createCostBreakdownChart('costBreakdownChart', costData);

    // Cumulative savings chart
    var netCost = incentives.netCostAfterIncentives || costs.total * 0.7;
    var yearlyData = cashFlows.map(function (cf) {
      return {
        year: cf.year,
        label: 'Year ' + cf.year,
        cumSavings: cf.cumulativeCashFlow,
        savings: cf.cumulativeCashFlow,
        systemCost: netCost
      };
    });

    Charts.createCumulativeSavingsChart('cumulativeSavingsChart', yearlyData);
  }

  // Helpers
  function setText(id, val) {
    var el = document.getElementById(id);
    if (el) el.textContent = val;
  }

  function formatCurrency(n) {
    if (typeof n !== 'number' || isNaN(n)) return '$0';
    return '$' + Math.round(n).toLocaleString();
  }

  return {
    init: init,
    load: load,
    render: render
  };
})();
