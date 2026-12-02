import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import * as core from '@angular/core';

const source = readFileSync(
  'src/app/features/analytics/analytics.component.ts',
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
    isDarkMode: darkMode
  };

  const mockRequire = name => {

    if (name === 'ngx-echarts') {
      return {
        NgxEchartsModule: {},
        provideEchartsCore: () => ({})
      };
    }

    if (name === '@angular/core') {
      return {
        ...core,
        Component: () => target => target,
        inject: token => token
      };
    }

    return { ThemeService: themeService };
  };

  new Function('require', 'module', 'exports', compiled)(
    mockRequire, module, module.exports
  );

  return new module.exports.AnalyticsComponent();
}

function verify(name, callback) {
  test('Analytics Insights: ' + name,
    () => callback(createComponent()));
}

const ranges = [
  'Today',
  'Last 7 Days',
  'Last 30 Days',
  'This Year'
];

const sum = values => values.reduce((a, b) => a + b, 0);
const cents = value => Math.round(value * 100);

verify('default state is correct', c => {
  assert.equal(c.selectedRange(), 'Last 30 Days');
  assert.equal(c.compareEnabled(), false);
  assert.equal(c.kpis().length, 5);
  assert.equal(c.bottomMetrics().length, 8);
});

verify('invalid ranges are rejected', c => {
  c.setRange('invalid');
  assert.equal(c.selectedRange(), 'Last 30 Days');
});

verify('all four ranges update totals', c => {
  const values = ranges.map(range => {
    c.setRange(range);
    return c.summary().revenue;
  });

  assert.equal(new Set(values).size, 4);
});

verify('revenue chart reconciles with KPI', c => {
  for (const range of ranges) {
    c.setRange(range);

    assert.equal(
      cents(sum(c.revenueSeries())),
      cents(c.summary().revenue)
    );
  }
});

verify('sales chart reconciles with KPI', c => {
  for (const range of ranges) {
    c.setRange(range);

    assert.equal(
      sum(c.salesSeries()),
      c.summary().sales
    );
  }
});

verify('chart labels match datasets', c => {
  for (const range of ranges) {
    c.setRange(range);

    assert.equal(
      c.chartLabels().length,
      c.revenueSeries().length
    );

    assert.equal(
      c.chartLabels().length,
      c.salesSeries().length
    );
  }
});

verify('average order value reconciles', c => {
  for (const range of ranges) {
    c.setRange(range);

    const s = c.summary();
    assert.equal(s.averageOrder, s.revenue / s.orders);
  }
});

verify('conversion funnel reconciles', c => {
  for (const range of ranges) {
    c.setRange(range);

    const data = c.funnelData();
    const s = c.summary();

    assert.equal(data[0].value, s.visitors);
    assert.equal(data[3].value, s.orders);
    assert.equal(s.conversion, s.orders / s.visitors * 100);

    assert.ok(data.every((v, i) =>
      i === 0 || v.value <= data[i - 1].value
    ));
  }
});

verify('comparison adds and removes series', c => {
  assert.equal(c.revenueChartOptions().series.length, 1);

  c.toggleComparison();

  assert.equal(c.revenueChartOptions().series.length, 2);
  assert.equal(c.salesChartOptions().series.length, 2);

  c.toggleComparison();

  assert.equal(c.revenueChartOptions().series.length, 1);
  assert.equal(c.salesChartOptions().series.length, 1);
});

verify('previous period totals reconcile', c => {
  for (const range of ranges) {
    c.setRange(range);

    assert.equal(
      cents(sum(c.previousRevenue())),
      cents(c.summary().revenue * 0.89)
    );

    assert.equal(
      sum(c.previousSales()),
      Math.round(c.summary().sales * 0.92)
    );
  }
});

verify('demo prediction follows selected range', c => {
  for (const range of ranges) {
    c.setRange(range);

    assert.equal(
      cents(c.predictedRevenue()),
      cents(c.summary().revenue * 1.08)
    );
  }
});

verify('activity chart reconciles with sessions', c => {
  for (const range of ranges) {
    c.setRange(range);

    assert.equal(
      sum(c.activityOptions().series[0].data),
      c.summary().sessions
    );
  }
});

verify('heatmap and retention remain valid', c => {
  for (const range of ranges) {
    c.setRange(range);

    assert.equal(c.heatmap().length, 28);
    assert.ok(c.heatmap().every(v => v >= 1 && v <= 4));

    assert.ok(
      c.retentionOptions().series[0].data
        .every(v => v >= 0 && v <= 100)
    );
  }
});

verify('CSV follows selected range and comparison', c => {
  for (const range of ranges) {
    c.setRange(range);
    c.compareEnabled.set(false);

    const csv = c.buildCsv();

    assert.equal(csv.split('\r\n').length, 11);
    assert.ok(csv.includes(`"${range}"`));
    assert.ok(csv.includes('"Demo"'));
    assert.ok(csv.includes(c.summary().revenue.toFixed(2)));

    c.compareEnabled.set(true);

    assert.notEqual(c.buildCsv(), csv);
    assert.ok(
      c.buildCsv().includes(
        sum(c.previousRevenue()).toFixed(2)
      )
    );
  }
});

verify('theme switching preserves state', c => {
  c.setRange('This Year');
  c.compareEnabled.set(true);

  c.isDark.set(true);

  assert.equal(c.isDark(), true);
  assert.equal(c.selectedRange(), 'This Year');
  assert.equal(c.compareEnabled(), true);
  assert.equal(c.revenueChartOptions().series.length, 2);
});
