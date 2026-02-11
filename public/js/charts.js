/* ============================================================
   Charts Module - Chart.js builder functions
   ============================================================ */

var Charts = (function () {
  'use strict';

  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
                'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  var instances = {};

  function destroy(id) {
    if (instances[id]) {
      instances[id].destroy();
      delete instances[id];
    }
  }

  function formatNumber(n) {
    if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M';
    if (n >= 1000) return (n / 1000).toFixed(0) + 'k';
    return n.toLocaleString();
  }

  // ---------- Monthly Production Bar Chart ----------

  function createMonthlyProductionChart(canvasId, monthlyData) {
    destroy(canvasId);
    var ctx = document.getElementById(canvasId);
    if (!ctx) return null;

    // Accept {labels, values} object or array of objects
    var labels, values;
    if (monthlyData.labels && monthlyData.values) {
      labels = monthlyData.labels;
      values = monthlyData.values;
    } else {
      labels = MONTHS;
      values = monthlyData.map(function (d) { return d.kwhAC || d.energy || d.value || d; });
    }

    instances[canvasId] = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: labels,
        datasets: [{
          label: 'Monthly Production (kWh)',
          data: values,
          backgroundColor: 'rgba(246, 173, 85, 0.75)',
          borderColor: '#dd9a3c',
          borderWidth: 1,
          borderRadius: 4,
          hoverBackgroundColor: 'rgba(246, 173, 85, 1)'
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#1a365d',
            titleFont: { family: 'Inter' },
            bodyFont: { family: 'Inter' },
            callbacks: {
              label: function (ctx) {
                return ctx.parsed.y.toLocaleString() + ' kWh';
              }
            }
          }
        },
        scales: {
          y: {
            beginAtZero: true,
            grid: { color: 'rgba(0,0,0,0.05)' },
            ticks: {
              font: { family: 'Inter', size: 11 },
              callback: function (v) { return formatNumber(v); }
            },
            title: {
              display: true,
              text: 'Energy (kWh)',
              font: { family: 'Inter', size: 12, weight: '500' }
            }
          },
          x: {
            grid: { display: false },
            ticks: { font: { family: 'Inter', size: 11 } }
          }
        }
      }
    });

    return instances[canvasId];
  }

  // ---------- Cumulative Savings Line Chart ----------

  function createCumulativeSavingsChart(canvasId, yearlyData) {
    destroy(canvasId);
    var ctx = document.getElementById(canvasId);
    if (!ctx) return null;

    var years = yearlyData.map(function (d) { return d.year || d.label; });
    var cumSavings = yearlyData.map(function (d) { return d.cumSavings || d.savings; });
    var systemCost = yearlyData.length > 0 ? yearlyData[0].systemCost || 0 : 0;

    var costLine = years.map(function () { return systemCost; });

    instances[canvasId] = new Chart(ctx, {
      type: 'line',
      data: {
        labels: years,
        datasets: [
          {
            label: 'Cumulative Savings',
            data: cumSavings,
            borderColor: '#38a169',
            backgroundColor: 'rgba(56, 161, 105, 0.1)',
            borderWidth: 2.5,
            fill: true,
            tension: 0.3,
            pointRadius: 2,
            pointHoverRadius: 5
          },
          {
            label: 'Net System Cost',
            data: costLine,
            borderColor: '#e53e3e',
            borderWidth: 2,
            borderDash: [6, 4],
            fill: false,
            pointRadius: 0,
            pointHoverRadius: 0
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'top',
            labels: { font: { family: 'Inter', size: 12 }, usePointStyle: true }
          },
          tooltip: {
            backgroundColor: '#1a365d',
            titleFont: { family: 'Inter' },
            bodyFont: { family: 'Inter' },
            callbacks: {
              label: function (ctx) {
                return ctx.dataset.label + ': $' + ctx.parsed.y.toLocaleString();
              }
            }
          }
        },
        scales: {
          y: {
            grid: { color: 'rgba(0,0,0,0.05)' },
            ticks: {
              font: { family: 'Inter', size: 11 },
              callback: function (v) { return '$' + formatNumber(v); }
            },
            title: {
              display: true,
              text: 'Dollars ($)',
              font: { family: 'Inter', size: 12, weight: '500' }
            }
          },
          x: {
            grid: { display: false },
            ticks: { font: { family: 'Inter', size: 11 } },
            title: {
              display: true,
              text: 'Year',
              font: { family: 'Inter', size: 12, weight: '500' }
            }
          }
        }
      }
    });

    return instances[canvasId];
  }

  // ---------- Cost Breakdown Doughnut Chart ----------

  function createCostBreakdownChart(canvasId, costData) {
    destroy(canvasId);
    var ctx = document.getElementById(canvasId);
    if (!ctx) return null;

    var labels = costData.map(function (d) { return d.label; });
    var values = costData.map(function (d) { return d.value; });
    var colors = [
      '#3182ce',  // Equipment - blue
      '#38a169',  // Labor - green
      '#f6ad55',  // Racking/BOS - gold
      '#805ad5',  // Permits - purple
      '#e53e3e'   // Other - red
    ];

    instances[canvasId] = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: labels,
        datasets: [{
          data: values,
          backgroundColor: colors.slice(0, values.length),
          borderWidth: 2,
          borderColor: '#fff',
          hoverOffset: 8
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '55%',
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              font: { family: 'Inter', size: 11 },
              padding: 16,
              usePointStyle: true
            }
          },
          tooltip: {
            backgroundColor: '#1a365d',
            titleFont: { family: 'Inter' },
            bodyFont: { family: 'Inter' },
            callbacks: {
              label: function (ctx) {
                var total = ctx.dataset.data.reduce(function (a, b) { return a + b; }, 0);
                var pct = ((ctx.parsed / total) * 100).toFixed(1);
                return ctx.label + ': $' + ctx.parsed.toLocaleString() + ' (' + pct + '%)';
              }
            }
          }
        }
      }
    });

    return instances[canvasId];
  }

  // ---------- Payback / Cash Flow Chart ----------

  function createPaybackChart(canvasId, cashFlows) {
    destroy(canvasId);
    var ctx = document.getElementById(canvasId);
    if (!ctx) return null;

    var years = cashFlows.map(function (d) { return d.year; });
    var annual = cashFlows.map(function (d) { return d.annual; });
    var cumulative = cashFlows.map(function (d) { return d.cumulative; });

    instances[canvasId] = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: years,
        datasets: [
          {
            label: 'Annual Cash Flow',
            data: annual,
            backgroundColor: 'rgba(49, 130, 206, 0.6)',
            borderColor: '#3182ce',
            borderWidth: 1,
            borderRadius: 3,
            order: 2,
            yAxisID: 'y'
          },
          {
            label: 'Cumulative Cash Flow',
            data: cumulative,
            type: 'line',
            borderColor: '#38a169',
            backgroundColor: 'transparent',
            borderWidth: 2.5,
            tension: 0.3,
            pointRadius: 2,
            pointHoverRadius: 5,
            order: 1,
            yAxisID: 'y'
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'top',
            labels: { font: { family: 'Inter', size: 12 }, usePointStyle: true }
          },
          tooltip: {
            backgroundColor: '#1a365d',
            callbacks: {
              label: function (ctx) {
                return ctx.dataset.label + ': $' + ctx.parsed.y.toLocaleString();
              }
            }
          }
        },
        scales: {
          y: {
            grid: { color: 'rgba(0,0,0,0.05)' },
            ticks: {
              font: { family: 'Inter', size: 11 },
              callback: function (v) { return '$' + formatNumber(v); }
            }
          },
          x: {
            grid: { display: false },
            ticks: { font: { family: 'Inter', size: 11 } }
          }
        }
      }
    });

    return instances[canvasId];
  }

  // ---------- Chart to Image Export ----------

  function chartToImage(canvasId) {
    var chart = instances[canvasId];
    if (!chart) return null;
    return chart.toBase64Image('image/png', 1);
  }

  return {
    createMonthlyProductionChart: createMonthlyProductionChart,
    createCumulativeSavingsChart: createCumulativeSavingsChart,
    createCostBreakdownChart: createCostBreakdownChart,
    createPaybackChart: createPaybackChart,
    chartToImage: chartToImage,
    destroy: destroy
  };
})();
