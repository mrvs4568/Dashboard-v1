import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import * as core from '@angular/core';

const source = readFileSync(
  'src/app/features/analytics/analytics-dashboard.component.ts',
  'utf8'
);

const compiled = ts.transpileModule(source, {
  compilerOptions: {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.CommonJS,
    experimentalDecorators: true
  }
}).outputText;

function createComponent() {
  const darkMode = core.signal(false);
  const module = { exports: {} };

  const themeService = {
    isDarkMode: darkMode,
    toggleTheme: () => darkMode.update(v => !v)
  };

  const mockRequire = name => {
    if (name === '@angular/core') {
      return {
        ...core,
        Component: () => target => target,
        inject: token => token
      };
    }

    if (name === 'echarts/core') {
      return {
        use: () => {},
        graphic: {
          LinearGradient: class {
            constructor(...args) {
              this.args = args;
            }
          }
        }
      };
    }

    return {
      ThemeService: themeService,
      provideEchartsCore: () => ({})
    };
  };

  new Function('require', 'module', 'exports', compiled)(
    mockRequire, module, module.exports
  );

  return new module.exports.AnalyticsDashboardComponent();
}

function verify(name, callback) {
  test(name, () => callback(createComponent()));
}

const periods = [
  'Last 7 Days',
  'Last 30 Days',
  'Last 3 Months',
  'Last 12 Months'
];

const sum = values => values.reduce((a, b) => a + b, 0);
const cents = value => Math.round(value * 100);

verify('Analytics defaults are correct', c => {
  assert.equal(c.selectedPeriod(), 'Last 30 Days');
  assert.equal(c.compareEnabled(), false);
  assert.equal(c.topMetrics().length, 5);
});

verify('Analytics rejects invalid periods', c => {
  c.setPeriod('invalid');
  assert.equal(c.selectedPeriod(), 'Last 30 Days');
});

verify('Analytics all periods update revenue', c => {
  const values = periods.map(period => {
    c.setPeriod(period);
    return c.summary().revenue;
  });

  assert.equal(new Set(values).size, 4);
});

verify('Analytics revenue series reconciles', c => {
  for (const period of periods) {
    c.setPeriod(period);

    assert.equal(
      cents(sum(c.revenueSeries())),
      cents(c.summary().revenue)
    );
  }
});

verify('Analytics sales series reconciles', c => {
  for (const period of periods) {
    c.setPeriod(period);

    assert.equal(
      cents(sum(c.salesSeries())),
      cents(c.summary().sales)
    );
  }
});

verify('Analytics chart labels match series', c => {
  for (const period of periods) {
    c.setPeriod(period);

    const labels = c.chartLabels();

    assert.equal(labels.length, c.revenueSeries().length);
    assert.equal(labels.length, c.salesSeries().length);
  }
});

verify('Analytics conversion reconciles with purchases', c => {
  for (const period of periods) {
    c.setPeriod(period);

    const s = c.summary();

    assert.equal(
      s.conversion,
      s.purchases / s.visitors * 100
    );
  }
});

verify('Analytics average order reconciles', c => {
  for (const period of periods) {
    c.setPeriod(period);

    const s = c.summary();

    assert.equal(s.averageOrder, s.revenue / s.orders);
  }
});

verify('Analytics comparison toggles chart series', c => {
  assert.equal(c.revenueChartOpts.series.length, 1);
  assert.equal(c.salesChartOpts.series.length, 1);

  c.toggleComparison();

  assert.equal(c.revenueChartOpts.series.length, 2);
  assert.equal(c.salesChartOpts.series.length, 2);

  c.toggleComparison();

  assert.equal(c.revenueChartOpts.series.length, 1);
  assert.equal(c.salesChartOpts.series.length, 1);
});

verify('Analytics previous series reconcile', c => {
  for (const period of periods) {
    c.setPeriod(period);

    assert.equal(
      cents(sum(c.previousRevenueSeries())),
      cents(c.previousRevenue())
    );

    assert.equal(
      cents(sum(c.previousSalesSeries())),
      cents(c.previousSales())
    );
  }
});

verify('Analytics heatmap remains deterministic', c => {
  const before = c.heatmapOpts.series[0].data;

  c.toggleTheme();

  assert.deepEqual(c.heatmapOpts.series[0].data, before);
  assert.equal(before.length, 42);
});

verify('Analytics retention stays within valid bounds', c => {
  for (const period of periods) {
    c.setPeriod(period);

    const values = c.customerRetentionOpts.series[0].data;

    assert.ok(values.every(v => v >= 0 && v <= 100));
  }
});

verify('Analytics CSV follows period and comparison', c => {
  for (const period of periods) {
    c.setPeriod(period);
    c.compareEnabled.set(false);

    const csv = c.buildCsv();

    assert.equal(csv.split('\r\n').length, 11);
    assert.ok(csv.includes(`"${period}"`));
    assert.ok(csv.includes('"Demo"'));
    assert.ok(csv.includes(c.summary().revenue.toFixed(2)));

    c.compareEnabled.set(true);

    assert.notEqual(c.buildCsv(), csv);
    assert.ok(
      c.buildCsv().includes(c.previousRevenue().toFixed(2))
    );
  }
});

verify('Analytics theme preserves period and comparison', c => {
  c.setPeriod('Last 12 Months');
  c.compareEnabled.set(true);
  c.toggleTheme();

  assert.equal(c.isDarkMode(), true);
  assert.equal(c.selectedPeriod(), 'Last 12 Months');
  assert.equal(c.compareEnabled(), true);
});
