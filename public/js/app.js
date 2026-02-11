/* ============================================================
   App Module - Main wizard controller
   ============================================================ */

var App = (function () {
  'use strict';

  var currentStep = 1;
  var maxCompletedStep = 0;

  var state = {
    proposalId: null,
    formData: null,
    siteAssessment: null,
    systemDesign: null,
    production: null,
    financial: null,
    financialSummary: null
  };

  function init() {
    // Initialize all step modules
    SiteAssessment.init();
    SystemDesign.init();
    ProductionView.init();
    FinancialView.init();
    ProposalPreview.init();

    // Wire up step indicator clicks
    var stepItems = document.querySelectorAll('.step-item');
    stepItems.forEach(function (item) {
      item.addEventListener('click', function () {
        var step = parseInt(item.dataset.step);
        if (step <= maxCompletedStep + 1 && step !== currentStep) {
          showStep(step);
        }
      });
    });

    // Load proposal button
    var btnLoad = document.getElementById('btnLoadProposal');
    if (btnLoad) {
      btnLoad.addEventListener('click', loadExistingProposal);
    }

    // Show step 1
    showStep(1);
  }

  function showStep(n) {
    // Hide all steps
    var steps = document.querySelectorAll('.wizard-step');
    steps.forEach(function (s) { s.style.display = 'none'; });

    // Show target step
    var target = document.getElementById('step' + n);
    if (target) target.style.display = 'block';

    // Update step indicator
    currentStep = n;
    if (n - 1 > maxCompletedStep) {
      maxCompletedStep = n - 1;
    }
    updateStepIndicator();

    // Scroll to top
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function updateStepIndicator() {
    var items = document.querySelectorAll('.step-item');
    var lines = document.querySelectorAll('.step-line');

    items.forEach(function (item, idx) {
      var step = idx + 1;
      item.classList.remove('active', 'completed', 'clickable');

      if (step === currentStep) {
        item.classList.add('active');
      } else if (step <= maxCompletedStep) {
        item.classList.add('completed', 'clickable');
      }

      // Allow clicking on completed steps and the next available step
      if (step <= maxCompletedStep + 1) {
        item.classList.add('clickable');
      }
    });

    // Update lines between steps
    lines.forEach(function (line, idx) {
      line.classList.remove('completed');
      if (idx + 1 < currentStep || idx + 1 <= maxCompletedStep) {
        line.classList.add('completed');
      }
    });
  }

  async function loadExistingProposal() {
    var id = prompt('Enter Proposal ID:');
    if (!id) return;

    try {
      var data = await API.getProposal(id.trim());
      if (data) {
        state.proposalId = data.id || data.proposalId || id.trim();
        state.formData = data.formData || data.siteAssessment || {};
        state.siteAssessment = data.siteAssessment || {};
        state.systemDesign = data.systemDesign || {};
        state.production = data.production || {};
        state.financial = data.financial || {};
        state.financialSummary = data.financialSummary || {};

        // Show proposal ID
        var badge = document.getElementById('proposalIdBadge');
        var display = document.getElementById('proposalIdDisplay');
        if (badge && display) {
          display.textContent = state.proposalId;
          badge.style.display = 'inline-block';
        }

        // Jump to the last completed step
        maxCompletedStep = 4;
        showStep(5);
        ProposalPreview.load();
      }
    } catch (err) {
      console.error('Failed to load proposal:', err);
    }
  }

  // Initialize on DOM ready
  document.addEventListener('DOMContentLoaded', init);

  return {
    state: state,
    showStep: showStep,
    currentStep: function () { return currentStep; }
  };
})();
