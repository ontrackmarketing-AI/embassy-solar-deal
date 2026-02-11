/* ============================================================
   Proposal Preview Module - Step 5
   ============================================================ */

var ProposalPreview = (function () {
  'use strict';

  function init() {
    var btnBack = document.getElementById('btnBackToStep4');
    var btnPdf = document.getElementById('btnDownloadPdf');
    var btnFinal = document.getElementById('btnFinalDownload');
    var btnSave = document.getElementById('btnSaveProposal');
    var btnPrint = document.getElementById('btnPrint');

    if (btnBack) {
      btnBack.addEventListener('click', function () { App.showStep(4); });
    }
    if (btnPdf) {
      btnPdf.addEventListener('click', downloadPdf);
    }
    if (btnFinal) {
      btnFinal.addEventListener('click', downloadPdf);
    }
    if (btnSave) {
      btnSave.addEventListener('click', saveProposal);
    }
    if (btnPrint) {
      btnPrint.addEventListener('click', function () { window.print(); });
    }
  }

  function load() {
    var state = App.state;

    // Cover - use siteAssessment data from backend
    var sa = state.siteAssessment || {};
    var client = sa.client || {};
    setText('prevPropertyName', client.name || '--');
    setText('prevAddress', client.address || '--');
    setText('prevDate', 'Generated: ' + new Date().toLocaleDateString('en-US', {
      year: 'numeric', month: 'long', day: 'numeric'
    }));

    // Executive summary
    var design = state.systemDesign || {};
    var prodData = (state.production && state.production.production) ? state.production.production : (state.production || {});
    var finData = (state.financial && state.financial.financial) ? state.financial.financial : (state.financial || {});
    var costs = finData.systemCost || {};
    var incentives = finData.incentives || {};
    var metrics = finData.metrics || {};

    setText('execSystemSize', (design.dcCapacity || '--') + ' kW');
    setText('execProduction', formatNum(Math.round(prodData.annualProduction || 0)) + ' kWh');
    setText('execSavings', formatCurrency(metrics.totalNetBenefit || 0));
    setText('execCost', formatCurrency(costs.total || 0));
    setText('execNetCost', formatCurrency(incentives.netCostAfterIncentives || 0));
    setText('execPayback', (metrics.simplePayback || '--') + ' yrs');
    setText('execIRR', (metrics.irrPercent || '--') + '%');

    // Design details
    renderDesignDetails(design);

    // Production details
    renderProductionDetails(prodData);

    // Financial details
    renderFinancialDetails(finData, finSummary, metrics);
  }

  function renderDesignDetails(design) {
    var container = document.getElementById('prevDesignDetails');
    if (!container) return;

    var html = '';
    html += buildDetailRow('Panel Model', design.panelModel || '--');
    html += buildDetailRow('Panel Count', formatNum(design.panelCount || 0));
    html += buildDetailRow('DC Capacity', (design.dcCapacity || '--') + ' kW');
    html += buildDetailRow('Inverter Model', design.inverterModel || '--');
    html += buildDetailRow('Inverter Count', formatNum(design.inverterCount || 0));
    html += buildDetailRow('AC Capacity', (design.acCapacity || '--') + ' kW');
    html += buildDetailRow('DC/AC Ratio', design.dcAcRatio || '--');
    html += buildDetailRow('Roof Coverage', (design.roofCoverage || '--') + '%');
    html += buildDetailRow('String Configuration', design.stringConfig || '--');

    if (design.needsSupplemental) {
      html += '<div class="col-12"><div class="alert alert-info mt-2">' +
        '<i class="fas fa-info-circle me-2"></i>Supplemental structure (carport/pergola) recommended to accommodate full system.</div></div>';
    }

    container.innerHTML = html;
  }

  function renderProductionDetails(prod) {
    var container = document.getElementById('prevProductionDetails');
    if (!container) return;

    var annual = prod.annualProduction || prod.annualEnergy || 0;
    var degradation = prod.annualDegradation || 0.005;
    var year25 = annual * Math.pow(1 - degradation, 24);

    var html = '<div class="row g-3">';
    html += buildDetailRow('Year 1 Annual Production', formatNum(Math.round(annual)) + ' kWh');
    html += buildDetailRow('Year 25 Annual Production', formatNum(Math.round(year25)) + ' kWh');
    html += buildDetailRow('Performance Ratio', ((prod.performanceRatio || 0.80) * 100).toFixed(1) + '%');
    html += buildDetailRow('Annual Degradation', (degradation * 100).toFixed(1) + '%');
    html += buildDetailRow('25-Year Total Production', formatNum(Math.round(calculate25YearTotal(annual, degradation))) + ' kWh');
    html += '</div>';

    // Monthly breakdown mini-table
    var monthly = prod.monthlyProduction || prod.monthly || [];
    if (monthly.length > 0) {
      html += '<div class="table-responsive mt-3"><table class="table table-sm table-striped">';
      html += '<thead><tr><th>Month</th><th>Production (kWh)</th></tr></thead><tbody>';
      var monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      for (var i = 0; i < Math.min(monthly.length, 12); i++) {
        var energy = monthly[i].kwhAC || monthly[i].energy || monthly[i].value || 0;
        html += '<tr><td>' + monthNames[i] + '</td><td>' + formatNum(Math.round(energy)) + '</td></tr>';
      }
      html += '</tbody></table></div>';
    }

    container.innerHTML = html;
  }

  function renderFinancialDetails(fin, summary, metrics) {
    var container = document.getElementById('prevFinancialDetails');
    if (!container) return;

    var costs = fin.costs || fin.costBreakdown || {};

    var html = '<div class="row g-3">';
    html += buildDetailRow('Total System Cost', formatCurrency(summary.totalCost || costs.totalCost || 0));
    html += buildDetailRow('Federal ITC (30%)', '-' + formatCurrency(summary.itc || 0));
    html += buildDetailRow('Net System Cost', formatCurrency(summary.netCost || 0));
    html += buildDetailRow('Simple Payback', (metrics.simplePayback || metrics.paybackYears || '--') + ' years');
    html += buildDetailRow('Net Present Value', formatCurrency(metrics.npv || metrics.netPresentValue || 0));
    html += buildDetailRow('Internal Rate of Return', (metrics.irr || metrics.internalRateOfReturn || '--') + '%');
    html += buildDetailRow('LCOE', '$' + (metrics.lcoe || metrics.levelizedCost || '--') + '/kWh');
    html += buildDetailRow('25-Year Net Savings', formatCurrency(metrics.savings25 || metrics.totalSavings || 0));
    html += '</div>';

    container.innerHTML = html;
  }

  function buildDetailRow(label, value) {
    return '<div class="col-md-4 col-6">' +
      '<div class="result-item mb-2">' +
      '<span class="result-label">' + label + '</span>' +
      '<span class="result-value">' + value + '</span>' +
      '</div></div>';
  }

  function calculate25YearTotal(annualProd, degradation) {
    var total = 0;
    for (var y = 0; y < 25; y++) {
      total += annualProd * Math.pow(1 - degradation, y);
    }
    return total;
  }

  async function downloadPdf() {
    if (!App.state.proposalId) {
      API.showError('No proposal to export. Please complete all steps first.');
      return;
    }

    try {
      var blob = await API.generatePdf(App.state.proposalId);
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'solar-proposal-' + App.state.proposalId + '.pdf';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('PDF download failed:', err);
    }
  }

  async function saveProposal() {
    if (!App.state.proposalId) {
      API.showError('No proposal to save.');
      return;
    }

    try {
      API.showLoading('Saving proposal...');
      // The proposal is already saved server-side; this is a confirmation action
      await new Promise(function (resolve) { setTimeout(resolve, 500); });
      API.hideLoading();

      var btn = document.getElementById('btnSaveProposal');
      if (btn) {
        btn.innerHTML = '<i class="fas fa-check me-2"></i>Saved!';
        btn.classList.remove('btn-outline-primary');
        btn.classList.add('btn-success');
        setTimeout(function () {
          btn.innerHTML = '<i class="fas fa-save me-2"></i>Save Proposal';
          btn.classList.remove('btn-success');
          btn.classList.add('btn-outline-primary');
        }, 2000);
      }
    } catch (err) {
      console.error('Save failed:', err);
    }
  }

  // Helpers
  function setText(id, val) {
    var el = document.getElementById(id);
    if (el) el.textContent = val;
  }

  function formatNum(n) {
    return Number(n).toLocaleString();
  }

  function formatCurrency(n) {
    if (typeof n !== 'number' || isNaN(n)) return '$0';
    return '$' + Math.round(n).toLocaleString();
  }

  return {
    init: init,
    load: load
  };
})();
