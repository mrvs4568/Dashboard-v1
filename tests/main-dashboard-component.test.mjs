import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import * as core from '@angular/core';

const source = readFileSync(
  'src/app/features/dashboard/dashboard.component.ts',
  'utf8'
);

const compiled = ts.transpileModule(source, {
  compilerOptions: {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.CommonJS,
    experimentalDecorators: true
  }
}).outputText;

function createComponent(storage = new Map()) {
  const darkMode = core.signal(false);
  const notifications = core.signal([]);
  const sales = core.signal([
    65, 59, 80, 81, 56, 55,
    40, 70, 80, 90, 85, 95
  ]);

  const services = {
    DashboardService: {},
    MatDialog: {},
    NotificationService: {
      notifications,
      clearAll: () => notifications.set([])
    },
    ThemeService: {
      isDarkMode: darkMode
    }
  };

  const module = { exports: {} };

  const mockRequire = name => {

    if (name === 'ng2-charts') {
      return {
        BaseChartDirective: {},
        provideCharts: () => ({}),
        withDefaultRegisterables: () => ({})
      };
    }

    if (name === '@angular/core') {
      return {
        ...core,
        Component: () => target => target,
        inject: token => token
      };
    }

    if (name === '@angular/core/rxjs-interop') {
      return { toSignal: () => sales };
    }

    if (name === '@angular/cdk/drag-drop') {
      return {
        moveItemInArray: (items, from, to) => {
          items.splice(to, 0, items.splice(from, 1)[0]);
        }
      };
    }

    return {
      ...services,
      DashboardService: {
        getRealTimeSalesData: () => null
      }
    };
  };

  const descriptor = Object.getOwnPropertyDescriptor(
    globalThis, 'localStorage'
  );

  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
      removeItem: key => storage.delete(key)
    }
  });

  new Function('require', 'module', 'exports', compiled)(
    mockRequire, module, module.exports
  );

  const component = new module.exports.DashboardComponent();

  function cleanup() {
    if (descriptor) {
      Object.defineProperty(
        globalThis, 'localStorage', descriptor
      );
    } else {
      delete globalThis.localStorage;
    }
  }

  return { component, cleanup };
}

function verify(name, callback) {
  test(name, () => {
    const { component, cleanup } = createComponent();

    try {
      callback(component);
    } finally {
      cleanup();
    }
  });
}

verify('Main dashboard defaults are correct', c => {
  assert.equal(c.stats.length, 4);
  assert.equal(c.chartPeriod(), 'year');
  assert.equal(c.compareEnabled(), false);
  assert.deepEqual(c.rowWidgets, [
    'analytics', 'orders', 'activity'
  ]);
});

verify('Main dashboard adds valid widgets', c => {
  c.addWidget('inventory');
  assert.ok(c.rowWidgets.includes('inventory'));
});

verify('Main dashboard rejects duplicate widgets', c => {
  c.addWidget('analytics');
  assert.equal(c.rowWidgets.length, 3);
});

verify('Main dashboard rejects unknown widgets', c => {
  c.addWidget('invalid');
  assert.equal(c.rowWidgets.length, 3);
});

verify('Main dashboard removes widgets', c => {
  c.removeWidget('orders');
  assert.ok(!c.rowWidgets.includes('orders'));
});

verify('Main dashboard resets layout', c => {
  c.removeWidget('orders');
  c.addWidget('inventory');
  c.resetLayout();

  assert.deepEqual(c.rowWidgets, [
    'analytics', 'orders', 'activity'
  ]);
});

verify('Main dashboard reorders widgets', c => {
  c.onWidgetDrop({
    previousIndex: 0,
    currentIndex: 2
  });

  assert.deepEqual(c.rowWidgets, [
    'orders', 'activity', 'analytics'
  ]);
});

verify('Main dashboard reorders KPI cards', c => {
  const first = c.stats[0].label;

  c.onStatsDrop({
    previousIndex: 0,
    currentIndex: 3
  });

  assert.equal(c.stats[3].label, first);
});

verify('Main dashboard chart periods update data', c => {
  for (const [period, length] of Object.entries({
    month: 1,
    quarter: 3,
    half: 6,
    year: 12
  })) {
    c.setChartPeriod(period);

    const chart = c.lineChartData();

    assert.equal(chart.labels.length, length);
    assert.equal(chart.datasets[0].data.length, length);
  }
});

verify('Main dashboard rejects invalid periods', c => {
  c.setChartPeriod('invalid');
  assert.equal(c.chartPeriod(), 'year');
});

verify('Main dashboard comparison updates series', c => {
  assert.equal(c.lineChartData().datasets.length, 1);

  c.compareEnabled.set(true);
  assert.equal(c.lineChartData().datasets.length, 2);

  c.compareEnabled.set(false);
  assert.equal(c.lineChartData().datasets.length, 1);
});

verify('Main dashboard CSV follows selected period', c => {
  c.setChartPeriod('quarter');

  const csv = c.buildCsv();

  assert.equal(csv.split('\r\n').length, 8);
  assert.ok(csv.includes('"KPI Snapshot"'));
  assert.ok(csv.includes('"Sales Analytics"'));
});

verify('Main dashboard CSV includes comparison data', c => {
  c.setChartPeriod('month');
  const before = c.buildCsv();

  c.compareEnabled.set(true);

  assert.notEqual(c.buildCsv(), before);
});

verify('Main dashboard restores saved layout', c => {
  c.addWidget('inventory');
  c.removeWidget('orders');

  c.rowWidgets = [];
  c.restoreLayout();

  assert.deepEqual(c.rowWidgets, [
    'analytics', 'activity', 'inventory'
  ]);
});
