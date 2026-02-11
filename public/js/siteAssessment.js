/* ============================================================
   Site Assessment Module - Step 1
   ============================================================ */

var SiteAssessment = (function () {
  'use strict';

  var EMBASSY_DATA = {
    uae: {
      name: 'UAE Embassy',
      address: '3522 International Ct NW #100, Washington, DC 20008'
    },
    saudi: {
      name: 'Saudi Embassy',
      address: '601 New Hampshire Ave NW, Washington, DC 20037'
    }
  };

  function init() {
    var embassySelect = document.getElementById('embassySelect');
    var shadingSlider = document.getElementById('shadingFactor');
    var form = document.getElementById('siteAssessmentForm');

    if (embassySelect) {
      embassySelect.addEventListener('change', onEmbassyChange);
    }

    if (shadingSlider) {
      shadingSlider.addEventListener('input', function () {
        document.getElementById('shadingValue').textContent = this.value + '%';
      });
    }

    if (form) {
      form.addEventListener('submit', onSubmit);
    }
  }

  function onEmbassyChange(e) {
    var val = e.target.value;
    var nameField = document.getElementById('propertyName');
    var addressField = document.getElementById('address');

    if (EMBASSY_DATA[val]) {
      nameField.value = EMBASSY_DATA[val].name;
      addressField.value = EMBASSY_DATA[val].address;
      nameField.readOnly = true;
      addressField.readOnly = true;
    } else {
      nameField.value = '';
      addressField.value = '';
      nameField.readOnly = false;
      addressField.readOnly = false;
      if (val === 'custom') {
        nameField.focus();
      }
    }
  }

  async function onSubmit(e) {
    e.preventDefault();

    var form = e.target;
    if (!form.checkValidity()) {
      form.classList.add('was-validated');
      return;
    }

    var data = collectFormData();

    try {
      var result = await API.submitSiteAssessment(data);

      // Store the result in the app state
      App.state.proposalId = result.proposalId || result.id;
      App.state.siteAssessment = result;
      App.state.formData = data;

      // Show proposal ID badge
      var badge = document.getElementById('proposalIdBadge');
      var display = document.getElementById('proposalIdDisplay');
      if (badge && display && App.state.proposalId) {
        display.textContent = App.state.proposalId;
        badge.style.display = 'inline-block';
      }

      // Move to step 2
      App.showStep(2);
      SystemDesign.populate(result);
    } catch (err) {
      console.error('Site assessment failed:', err);
    }
  }

  function collectFormData() {
    var shadingPct = parseFloat(document.getElementById('shadingFactor').value) || 5;
    return {
      clientName: document.getElementById('propertyName').value.trim(),
      address: document.getElementById('address').value.trim(),
      contactName: document.getElementById('contactName').value.trim(),
      contactEmail: document.getElementById('contactEmail').value.trim(),
      roofType: document.getElementById('roofType').value,
      grossRoofArea: parseFloat(document.getElementById('roofArea').value) || 20000,
      tilt: parseFloat(document.getElementById('roofTilt').value) || 0,
      azimuth: parseFloat(document.getElementById('azimuth').value) || 180,
      shadingFactor: shadingPct / 100,
      targetSystemSizeKw: parseFloat(document.getElementById('targetSize').value) || 300
    };
  }

  function getFormData() {
    return collectFormData();
  }

  return {
    init: init,
    getFormData: getFormData
  };
})();
