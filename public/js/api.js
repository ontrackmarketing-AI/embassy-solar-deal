/* ============================================================
   API Module - Fetch wrapper for all backend calls
   ============================================================ */

var API = (function () {
  'use strict';

  var BASE = '';  // Same origin

  // ---------- Helpers ----------

  function showLoading(message) {
    var overlay = document.getElementById('loadingOverlay');
    var text = document.getElementById('loadingText');
    var bar = document.getElementById('loadingProgress');
    if (overlay) overlay.style.display = 'flex';
    if (text) text.textContent = message || 'Processing...';
    if (bar) bar.style.width = '0%';
    animateProgress();
  }

  function hideLoading() {
    var overlay = document.getElementById('loadingOverlay');
    var bar = document.getElementById('loadingProgress');
    if (bar) bar.style.width = '100%';
    setTimeout(function () {
      if (overlay) overlay.style.display = 'none';
    }, 300);
  }

  var progressTimer = null;
  function animateProgress() {
    var bar = document.getElementById('loadingProgress');
    var width = 0;
    clearInterval(progressTimer);
    progressTimer = setInterval(function () {
      if (width >= 90) {
        clearInterval(progressTimer);
        return;
      }
      width += Math.random() * 8;
      if (width > 90) width = 90;
      if (bar) bar.style.width = width + '%';
    }, 400);
  }

  function showError(message) {
    hideLoading();
    var alertHtml = '<div class="alert alert-danger alert-dismissible fade show m-3" role="alert">' +
      '<i class="fas fa-exclamation-circle me-2"></i>' + escapeHtml(message) +
      '<button type="button" class="btn-close" data-bs-dismiss="alert"></button></div>';
    var main = document.querySelector('.main-content .container');
    if (main) main.insertAdjacentHTML('afterbegin', alertHtml);
  }

  function escapeHtml(str) {
    var div = document.createElement('div');
    div.appendChild(document.createTextNode(str));
    return div.innerHTML;
  }

  async function request(method, url, body) {
    var opts = {
      method: method,
      headers: { 'Content-Type': 'application/json' }
    };
    if (body) opts.body = JSON.stringify(body);

    var res;
    try {
      res = await fetch(BASE + url, opts);
    } catch (err) {
      throw new Error('Network error: unable to reach the server. ' + err.message);
    }

    var data;
    try {
      data = await res.json();
    } catch (e) {
      if (!res.ok) throw new Error('Server error (' + res.status + ')');
      data = null;
    }

    if (!res.ok) {
      var msg = (data && data.error) ? data.error : 'Request failed (' + res.status + ')';
      throw new Error(msg);
    }

    return data;
  }

  // ---------- Public API ----------

  return {
    showLoading: showLoading,
    hideLoading: hideLoading,
    showError: showError,

    async submitSiteAssessment(data) {
      showLoading('Running site assessment...');
      try {
        var result = await request('POST', '/api/site-assessment', data);
        hideLoading();
        return result;
      } catch (err) {
        showError(err.message);
        throw err;
      }
    },

    async getSystemDesign(proposalId, data) {
      showLoading('Calculating system design...');
      try {
        var result = await request('POST', '/api/system-design/' + proposalId, data);
        hideLoading();
        return result;
      } catch (err) {
        showError(err.message);
        throw err;
      }
    },

    async getProduction(proposalId) {
      showLoading('Estimating energy production...');
      try {
        var result = await request('POST', '/api/production/' + proposalId);
        hideLoading();
        return result;
      } catch (err) {
        showError(err.message);
        throw err;
      }
    },

    async getFinancial(proposalId, data) {
      showLoading('Running financial analysis...');
      try {
        var result = await request('POST', '/api/financial/' + proposalId, data);
        hideLoading();
        return result;
      } catch (err) {
        showError(err.message);
        throw err;
      }
    },

    async getUtilityRates(utility, state) {
      showLoading('Fetching utility rates...');
      try {
        var url = '/api/utility-rates?utility=' + encodeURIComponent(utility) + '&state=' + encodeURIComponent(state);
        var result = await request('GET', url);
        hideLoading();
        return result;
      } catch (err) {
        showError(err.message);
        throw err;
      }
    },

    async generatePdf(proposalId) {
      showLoading('Generating PDF proposal...');
      try {
        var res = await fetch(BASE + '/api/pdf/' + proposalId, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' }
        });
        if (!res.ok) {
          var errData;
          try { errData = await res.json(); } catch (e) { errData = null; }
          throw new Error((errData && errData.error) ? errData.error : 'PDF generation failed');
        }
        var blob = await res.blob();
        hideLoading();
        return blob;
      } catch (err) {
        showError(err.message);
        throw err;
      }
    },

    async getProposal(proposalId) {
      showLoading('Loading proposal...');
      try {
        var result = await request('GET', '/api/proposals/' + proposalId);
        hideLoading();
        return result;
      } catch (err) {
        showError(err.message);
        throw err;
      }
    },

    async listProposals() {
      try {
        return await request('GET', '/api/proposals');
      } catch (err) {
        showError(err.message);
        throw err;
      }
    }
  };
})();
