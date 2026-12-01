import '@angular/compiler';
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  readFileSync, writeFileSync, mkdtempSync, rmSync
} from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';

const temp = mkdtempSync(
  join(process.cwd(), 'tests/.pricing-test-')
);

let PricingComponent;

try {
  const source = readFileSync(
    'src/app/features/pricing/pricing.component.ts',
    'utf8'
  );

  const compiled = ts.transpileModule(source, {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext,
      experimentalDecorators: true
    }
  }).outputText;

  const file = join(temp, 'pricing.component.mjs');
  writeFileSync(file, compiled);

  ({ PricingComponent } = await import(
    pathToFileURL(file).href
  ));
} finally {
  rmSync(temp, { recursive: true, force: true });
}

const key = 'dashstack-pricing-v1';

const originalStorage = Object.getOwnPropertyDescriptor(
  globalThis, 'localStorage'
);

let storage;

beforeEach(() => {
  storage = new Map();

  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) =>
        storage.set(key, String(value))
    }
  });
});

afterEach(() => {
  if (originalStorage) {
    Object.defineProperty(
      globalThis, 'localStorage', originalStorage
    );
  } else {
    delete globalThis.localStorage;
  }
});

test('Pricing: defaults to Starter monthly', () => {
  const p = new PricingComponent();

  assert.equal(p.plans.length, 3);
  assert.equal(p.currentPlan().id, 'starter');
  assert.equal(p.billingCycle(), 'monthly');
  assert.equal(p.pendingSelection(), null);
  assert.equal(p.isCurrent('starter'), true);
});

test('Pricing: monthly prices are correct', () => {
  const p = new PricingComponent();

  assert.equal(p.priceFor('starter'), 0);
  assert.equal(p.priceFor('standard'), 49);
  assert.equal(p.priceFor('premium'), 99);
});

test('Pricing: yearly equivalent prices are correct', () => {
  const p = new PricingComponent();

  p.setBilling('yearly');

  assert.equal(p.priceFor('starter'), 0);
  assert.equal(p.priceFor('standard'), 39.20);
  assert.equal(p.priceFor('premium'), 79.20);
});

test('Pricing: annual totals are correct', () => {
  const p = new PricingComponent();

  assert.equal(p.annualPrice('starter'), 0);
  assert.equal(p.annualPrice('standard'), 470.40);
  assert.equal(p.annualPrice('premium'), 950.40);
});

test('Pricing: annual savings are correct', () => {
  const p = new PricingComponent();

  assert.equal(p.annualSavings('starter'), 0);
  assert.equal(p.annualSavings('standard'), 117.60);
  assert.equal(p.annualSavings('premium'), 237.60);
});

test('Pricing: currency formatting is correct', () => {
  const p = new PricingComponent();

  assert.equal(p.formatPrice(0), '0');
  assert.equal(p.formatPrice(49), '49');
  assert.equal(p.formatPrice(39.2), '39.20');
  assert.equal(p.formatPrice(470.4), '470.40');
});

test('Pricing: billing toggle preserves active plan', () => {
  const p = new PricingComponent();

  p.setBilling('yearly');

  assert.equal(p.selection().billing, 'monthly');
  assert.equal(p.billingCycle(), 'yearly');
  assert.equal(storage.has(key), false);

  p.setBilling('monthly');

  assert.equal(p.priceFor('standard'), 49);
});

test('Pricing: invalid billing cycle is rejected', () => {
  const p = new PricingComponent();

  p.setBilling('weekly');

  assert.equal(p.billingCycle(), 'monthly');
});

test('Pricing: invalid plan selection is rejected', () => {
  const p = new PricingComponent();

  p.selectPlan('unknown');

  assert.equal(p.pendingSelection(), null);
});

test('Pricing: current plan cannot be selected again', () => {
  const p = new PricingComponent();

  p.selectPlan('starter');

  assert.equal(p.pendingSelection(), null);
});

test('Pricing: selection requires confirmation', () => {
  const p = new PricingComponent();

  p.selectPlan('standard');

  assert.deepEqual(p.pendingSelection(), {
    planId: 'standard',
    billing: 'monthly'
  });

  assert.equal(p.currentPlan().id, 'starter');
  assert.equal(storage.has(key), false);
});

test('Pricing: cancellation preserves active plan', () => {
  const p = new PricingComponent();

  p.selectPlan('premium');
  p.cancelSelection();

  assert.equal(p.pendingSelection(), null);
  assert.equal(p.currentPlan().id, 'starter');
  assert.equal(storage.has(key), false);
});

test('Pricing: confirmed selection updates active plan', () => {
  const p = new PricingComponent();

  p.selectPlan('standard');
  p.confirmSelection();

  assert.equal(p.currentPlan().id, 'standard');
  assert.equal(p.isCurrent('standard'), true);
  assert.equal(p.pendingSelection(), null);

  assert.deepEqual(JSON.parse(storage.get(key)), {
    planId: 'standard',
    billing: 'monthly'
  });
});

test('Pricing: yearly confirmation uses annual total', () => {
  const p = new PricingComponent();

  p.setBilling('yearly');
  p.selectPlan('premium');

  assert.equal(
    p.selectionPrice(p.pendingSelection()),
    950.40
  );

  p.confirmSelection();

  assert.equal(p.currentPlan().id, 'premium');
  assert.equal(p.selection().billing, 'yearly');
});

test('Pricing: confirmed selection survives recreation', () => {
  const p = new PricingComponent();

  p.setBilling('yearly');
  p.selectPlan('standard');
  p.confirmSelection();

  const restored = new PricingComponent();

  assert.equal(restored.currentPlan().id, 'standard');
  assert.equal(restored.billingCycle(), 'yearly');
  assert.equal(restored.isCurrent('standard'), true);
});

test('Pricing: billing change cancels pending selection', () => {
  const p = new PricingComponent();

  p.selectPlan('premium');
  p.setBilling('yearly');

  assert.equal(p.pendingSelection(), null);
  assert.equal(p.currentPlan().id, 'starter');
});

test('Pricing: supports changing existing billing cycle', () => {
  const p = new PricingComponent();

  p.selectPlan('standard');
  p.confirmSelection();

  p.setBilling('yearly');

  assert.equal(p.isCurrent('standard'), false);

  p.selectPlan('standard');
  p.confirmSelection();

  assert.equal(p.isCurrent('standard'), true);
  assert.equal(p.selection().billing, 'yearly');
});

test('Pricing: supports downgrade to Starter', () => {
  const p = new PricingComponent();

  p.selectPlan('premium');
  p.confirmSelection();

  p.selectPlan('starter');
  p.confirmSelection();

  assert.equal(p.currentPlan().id, 'starter');
  assert.equal(p.isCurrent('starter'), true);
});

test('Pricing: confirmation without selection is safe', () => {
  const p = new PricingComponent();

  p.confirmSelection();

  assert.equal(p.currentPlan().id, 'starter');
  assert.equal(storage.has(key), false);
});

test('Pricing: corrupted storage restores defaults', () => {
  storage.set(key, '{invalid');

  const p = new PricingComponent();

  assert.equal(p.currentPlan().id, 'starter');
  assert.equal(p.billingCycle(), 'monthly');
});

test('Pricing: invalid saved plan restores defaults', () => {
  storage.set(key, JSON.stringify({
    planId: 'enterprise',
    billing: 'yearly'
  }));

  const p = new PricingComponent();

  assert.equal(p.currentPlan().id, 'starter');
  assert.equal(p.billingCycle(), 'monthly');
});

test('Pricing: invalid saved billing restores defaults', () => {
  storage.set(key, JSON.stringify({
    planId: 'premium',
    billing: 'weekly'
  }));

  const p = new PricingComponent();

  assert.equal(p.currentPlan().id, 'starter');
  assert.equal(p.billingCycle(), 'monthly');
});

test('Pricing: unavailable storage is handled safely', () => {
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem() {
        throw new Error('Storage blocked');
      },
      setItem() {
        throw new Error('Storage blocked');
      }
    }
  });

  const p = new PricingComponent();

  assert.equal(p.currentPlan().id, 'starter');

  p.selectPlan('premium');
  p.confirmSelection();

  assert.equal(p.currentPlan().id, 'premium');
  assert.match(p.notice(), /Storage unavailable/);
});

test('Pricing: comparison includes every plan', () => {
  const p = new PricingComponent();

  assert.equal(p.comparisonRows.length, 5);

  for (const row of p.comparisonRows) {
    assert.equal(row.values.length, p.plans.length);
  }
});

