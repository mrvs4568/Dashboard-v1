import test, { beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import * as core from '@angular/core';

let storage;

const originalStorage = Object.getOwnPropertyDescriptor(
  globalThis, 'localStorage'
);

beforeEach(() => {
  storage = new Map();

  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, String(value)),
      removeItem: key => storage.delete(key)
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

function loadClass(path, className, dependencies = {}) {
  const source = readFileSync(path, 'utf8');

  const compiled = ts.transpileModule(source, {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
      experimentalDecorators: true
    }
  }).outputText;

  const module = { exports: {} };

  const mockRequire = name => {
    if (name === '@angular/core') {
      return {
        ...core,
        Injectable: () => target => target,
        Component: () => target => target,
        inject: token => token
      };
    }

    return dependencies[name] ?? {};
  };

  new Function('require', 'module', 'exports', compiled)(
    mockRequire, module, module.exports
  );

  return module.exports[className];
}

function createOrders() {
  const Service = loadClass(
    'src/app/core/order.service.ts',
    'OrderService'
  );

  return new Service();
}

const input = {
  name: 'Demo Customer',
  address: 'Demo Address',
  date: '30 Nov 2026',
  type: 'Electronics',
  status: 'Processing'
};

test('Orders: default inventory contains 18 orders', () => {
  assert.equal(createOrders().orders().length, 18);
});

test('Orders: default summary reconciles', () => {
  assert.deepEqual(createOrders().summary(), {
    total: 18,
    completed: 7,
    processing: 4,
    rejected: 2,
    onHold: 3,
    inTransit: 2
  });
});

test('Orders: creates valid order with sequential ID', () => {
  const service = createOrders();
  const order = service.createOrder(input);

  assert.ok(order);
  assert.equal(order.id, '#00019');
  assert.equal(service.orders().length, 19);
  assert.equal(service.summary().processing, 5);
});

test('Orders: trims customer name and address', () => {
  const service = createOrders();

  const order = service.createOrder({
    ...input,
    name: '  Demo Customer  ',
    address: '  Demo Address  '
  });

  assert.equal(order.name, 'Demo Customer');
  assert.equal(order.address, 'Demo Address');
});

test('Orders: rejects empty customer name', () => {
  const service = createOrders();

  assert.equal(
    service.createOrder({ ...input, name: ' ' }),
    null
  );

  assert.equal(service.orders().length, 18);
});

test('Orders: rejects empty address', () => {
  assert.equal(
    createOrders().createOrder({ ...input, address: '' }),
    null
  );
});

test('Orders: rejects unsupported status and category', () => {
  const service = createOrders();

  assert.equal(
    service.createOrder({ ...input, status: 'Unknown' }),
    null
  );

  assert.equal(
    service.createOrder({ ...input, type: 'Unknown' }),
    null
  );
});

test('Orders: rejects invalid calendar dates', () => {
  const service = createOrders();

  for (const date of [
    '31 Feb 2026',
    '29 Feb 2025',
    '00 Jan 2026',
    '32 Jan 2026',
    '14 Xxx 2026'
  ]) {
    assert.equal(
      service.createOrder({ ...input, date }),
      null
    );
  }
});

test('Orders: accepts valid leap year date', () => {
  assert.ok(createOrders().createOrder({
    ...input,
    date: '29 Feb 2024'
  }));
});

test('Orders: supports Sep and Sept date formats', () => {
  const service = createOrders();

  for (const date of ['22 Sep 2023', '22 Sept 2023']) {
    const order = service.createOrder({ ...input, date });

    assert.ok(order);
    assert.equal(order.date, '22 Sep 2023');
  }
});

test('Orders: saved orders survive service recreation', () => {
  const service = createOrders();
  service.createOrder(input);

  const restored = createOrders();

  assert.equal(restored.orders().length, 19);
  assert.equal(restored.orders()[0].name, 'Demo Customer');
  assert.equal(restored.summary().processing, 5);
});

test('Orders: restores legacy September records', () => {
  const service = createOrders();

  const orders = service.orders().map(order =>
    order.id === '#00014'
      ? { ...order, date: '22 Sept 2023' }
      : order
  );

  storage.set('dashstack-orders-v1', JSON.stringify({
    nextId: 19,
    orders
  }));

  const restored = createOrders();

  assert.equal(restored.orders().length, 18);

  assert.equal(
    restored.orders().find(o => o.id === '#00014').date,
    '22 Sep 2023'
  );
});

test('Orders: edits customer and updates summary', () => {
  const service = createOrders();
  const order = service.createOrder(input);

  assert.equal(service.updateOrder({
    ...order,
    name: 'Updated Customer',
    status: 'Completed'
  }), true);

  assert.equal(service.summary().total, 19);
  assert.equal(service.summary().completed, 8);
  assert.equal(service.summary().processing, 4);

  const restored = createOrders();

  assert.equal(restored.orders()[0].name, 'Updated Customer');
  assert.equal(restored.orders()[0].status, 'Completed');
});

test('Orders: rejects updating missing order', () => {
  assert.equal(createOrders().updateOrder({
    ...input,
    id: '#99999'
  }), false);
});

test('Orders: rejects duplicate IDs', () => {
  const service = createOrders();

  assert.equal(
    service.addOrder({ ...input, id: '#00001' }),
    false
  );
});

test('Orders: deletion persists after recreation', () => {
  const service = createOrders();
  const order = service.createOrder(input);

  assert.equal(service.deleteOrder(order.id), true);
  assert.equal(service.orders().length, 18);
  assert.equal(createOrders().orders().length, 18);
});

test('Orders: deleted IDs are not reused', () => {
  const service = createOrders();
  const first = service.createOrder(input);

  service.deleteOrder(first.id);

  const second = createOrders().createOrder(input);

  assert.equal(second.id, '#00020');
});

test('Orders: bulk status updates selected orders only', () => {
  const service = createOrders();
  const first = service.createOrder(input);
  const second = service.createOrder(input);

  assert.equal(
    service.bulkUpdateStatus(
      [first.id, second.id], 'Completed'
    ),
    2
  );

  assert.equal(service.summary().total, 20);
  assert.equal(service.summary().completed, 9);
  assert.equal(service.summary().processing, 4);
});

test('Orders: rejects invalid bulk status', () => {
  const service = createOrders();

  assert.equal(
    service.bulkUpdateStatus(['#00001'], 'Invalid'),
    0
  );

  assert.equal(service.summary().completed, 7);
});

test('Orders: bulk deletion removes unique selected IDs', () => {
  const service = createOrders();
  const first = service.createOrder(input);
  const second = service.createOrder(input);

  assert.equal(service.bulkDeleteOrders([
    first.id, first.id, second.id, '#99999'
  ]), 2);

  assert.equal(service.orders().length, 18);
  assert.equal(createOrders().orders().length, 18);
});

test('Orders: corrupted storage restores defaults', () => {
  storage.set('dashstack-orders-v1', '{invalid');

  assert.equal(createOrders().orders().length, 18);
});

test('Orders: empty saved order list remains empty', () => {
  const service = createOrders();

  service.bulkDeleteOrders(
    service.orders().map(order => order.id)
  );

  const restored = createOrders();

  assert.equal(restored.orders().length, 0);
  assert.equal(restored.summary().total, 0);
});

function createOrderList(service = createOrders()) {
  const dialogs = [];
  const messages = [];

  const Component = loadClass(
    'src/app/features/order-list/order-list.component.ts',
    'OrderListComponent',
    {
      '../../core/order.service': {
        OrderService: service
      },
      '@angular/material/dialog': {
        MatDialog: {
          open(component, config) {
            const entry = {
              config,
              close: () => {}
            };

            dialogs.push(entry);

            return {
              afterClosed: () => ({
                subscribe: callback => {
                  entry.close = callback;
                }
              })
            };
          }
        }
      },
      '@angular/material/snack-bar': {
        MatSnackBar: {
          open: message => messages.push(message)
        }
      }
    }
  );

  return {
    component: new Component(),
    service,
    dialogs,
    messages
  };
}

function createOrderDialog(context) {
  const entry = context.dialogs.at(-1);

  const Component = loadClass(
    'src/app/shared/components/order-dialog/order-dialog.component.ts',
    'OrderDialogComponent',
    {
      '../../../core/order.service': {
        OrderService: context.service
      },
      '@angular/material/dialog': {
        MAT_DIALOG_DATA: entry.config.data,
        MatDialogRef: {
          close: result => entry.close(result)
        }
      }
    }
  );

  return new Component();
}

function search(component, value) {
  component.onSearch({ target: { value } });
}

test('Orders UI: search ignores case and whitespace', () => {
  const { component } = createOrderList();

  search(component, '  CHRISTINE  ');

  assert.equal(component.filteredOrders().length, 1);
  assert.equal(component.filteredOrders()[0].id, '#00001');
});

test('Orders UI: searches customer addresses', () => {
  const { component } = createOrderList();

  search(component, 'Hawthorne');

  assert.equal(component.filteredOrders().length, 1);
});

test('Orders UI: status filter returns completed orders', () => {
  const { component } = createOrderList();

  component.toggleStatus('Completed');

  assert.equal(component.filteredOrders().length, 7);
  assert.ok(component.filteredOrders().every(
    order => order.status === 'Completed'
  ));
});

test('Orders UI: type filter applies pending selection', () => {
  const { component } = createOrderList();

  component.onTypeMenuOpen();
  component.togglePendingType('Electronics');

  assert.equal(component.filteredOrders().length, 18);

  component.applyTypes();

  assert.equal(component.filteredOrders().length, 5);
});

test('Orders UI: date filter supports September', () => {
  const { component } = createOrderList();

  component.onDateChange(new Date(2023, 8, 22));

  assert.equal(component.filteredOrders().length, 1);
  assert.equal(component.filteredOrders()[0].id, '#00014');
});

test('Orders UI: alphabetical sorting ascending', () => {
  const { component } = createOrderList();

  component.setSort('name-asc');

  assert.equal(component.filteredOrders()[0].name, 'Bill Gates');
});

test('Orders UI: alphabetical sorting descending', () => {
  const { component } = createOrderList();

  component.setSort('name-desc');

  assert.equal(
    component.filteredOrders()[0].name,
    'Travis Kalanick'
  );
});

test('Orders UI: newest and oldest date sorting', () => {
  const { component } = createOrderList();

  component.setSort('newest');

  assert.equal(component.filteredOrders()[0].date, '14 Feb 2026');

  component.setSort('oldest');

  assert.equal(component.filteredOrders()[0].date, '24 Feb 2021');
});

test('Orders UI: invalid sorting option is ignored', () => {
  const { component } = createOrderList();

  component.setSort('invalid');

  assert.equal(component.sortBy(), 'default');
});

test('Orders UI: pagination returns ten and eight records', () => {
  const { component } = createOrderList();

  assert.equal(component.paginatedOrders().length, 10);

  component.nextPage();

  assert.equal(component.currentPage(), 2);
  assert.equal(component.paginatedOrders().length, 8);
});

test('Orders UI: invalid page numbers are rejected', () => {
  const { component } = createOrderList();

  for (const page of [0, -1, 3, 1.5, NaN]) {
    component.setPage(page);
  }

  assert.equal(component.currentPage(), 1);
});

test('Orders UI: search resets pagination and selection', () => {
  const { component } = createOrderList();

  component.setPage(2);
  component.toggleSelection('#00011');

  search(component, 'Christine');

  assert.equal(component.currentPage(), 1);
  assert.equal(component.selectedIds().size, 0);
});

test('Orders UI: empty search results remain safe', () => {
  const { component } = createOrderList();

  search(component, 'no-matching-customer');

  assert.equal(component.filteredOrders().length, 0);
  assert.equal(component.paginatedOrders().length, 0);
  assert.equal(component.totalPages(), 1);
  assert.equal(component.isAllSelected(), false);
});

test('Orders UI: select all selects filtered orders only', () => {
  const { component } = createOrderList();

  component.toggleStatus('Completed');
  component.toggleAllSelection(true);

  assert.equal(component.selectedIds().size, 7);
  assert.equal(component.isAllSelected(), true);

  component.toggleAllSelection(false);

  assert.equal(component.selectedIds().size, 0);
});

test('Orders UI: partial selection is recognized', () => {
  const { component } = createOrderList();

  component.toggleSelection('#00001');

  assert.equal(component.isPartiallySelected(), true);
  assert.equal(component.isAllSelected(), false);
});

test('Orders UI: reset restores default filters', () => {
  const { component } = createOrderList();

  search(component, 'Christine');
  component.setSort('name-desc');
  component.toggleStatus('Completed');

  component.resetFilters();

  assert.equal(component.filteredOrders().length, 18);
  assert.equal(component.sortBy(), 'default');
  assert.equal(component.searchTerm(), '');
  assert.equal(component.selectedIds().size, 0);
});

test('Orders UI: cancelling add dialog preserves orders', () => {
  const context = createOrderList();

  context.component.addNewOrder();

  const popup = createOrderDialog(context);
  popup.cancel();

  assert.equal(context.service.orders().length, 18);
  assert.equal(context.messages.length, 0);
});

test('Orders UI: add dialog creates valid order', () => {
  const context = createOrderList();

  context.component.addNewOrder();

  const popup = createOrderDialog(context);

  popup.name = input.name;
  popup.address = input.address;
  popup.date = '2026-11-30';
  popup.type = input.type;
  popup.status = input.status;

  popup.save();

  assert.equal(context.service.orders().length, 19);
  assert.equal(context.service.orders()[0].id, '#00019');
  assert.match(context.messages.at(-1), /created successfully/);
});

test('Orders UI: invalid popup date prevents creation', () => {
  const context = createOrderList();

  context.component.addNewOrder();

  const popup = createOrderDialog(context);

  popup.name = input.name;
  popup.address = input.address;
  popup.date = '2026-02-31';

  popup.save();

  assert.ok(popup.error());
  assert.equal(context.service.orders().length, 18);
});

test('Orders UI: edit popup updates selected record', () => {
  const context = createOrderList();
  const order = context.service.createOrder(input);

  context.component.editOrder(order);

  const popup = createOrderDialog(context);

  popup.name = 'Updated Customer';
  popup.status = 'Completed';
  popup.save();

  assert.equal(context.service.orders()[0].name, 'Updated Customer');
  assert.equal(context.service.summary().completed, 8);
});

test('Orders UI: individual delete cancellation preserves record', () => {
  const context = createOrderList();

  context.component.deleteOrder(
    context.service.orders()[0]
  );

  createOrderDialog(context).cancel();

  assert.equal(context.service.orders().length, 18);
});

test('Orders UI: individual deletion requires confirmation', () => {
  const context = createOrderList();
  const order = context.service.createOrder(input);

  context.component.deleteOrder(order);

  createOrderDialog(context).confirmDelete();

  assert.equal(context.service.orders().length, 18);
  assert.ok(!context.service.orders().some(
    item => item.id === order.id
  ));
});

test('Orders UI: bulk deletion cancellation preserves records', () => {
  const context = createOrderList();

  context.component.toggleSelection('#00001');
  context.component.toggleSelection('#00002');

  context.component.bulkDelete();

  assert.equal(context.dialogs.at(-1).config.data.count, 2);

  createOrderDialog(context).cancel();

  assert.equal(context.service.orders().length, 18);
});

test('Orders UI: confirmed bulk deletion removes selected orders', () => {
  const context = createOrderList();
  const first = context.service.createOrder(input);
  const second = context.service.createOrder(input);

  context.component.toggleSelection(first.id);
  context.component.toggleSelection(second.id);

  context.component.bulkDelete();

  createOrderDialog(context).confirmDelete();

  assert.equal(context.service.orders().length, 18);
  assert.equal(context.component.selectedIds().size, 0);
});

test('Orders UI: bulk status updates selected orders', () => {
  const context = createOrderList();

  context.component.toggleSelection('#00001');
  context.component.toggleSelection('#00002');

  context.component.bulkUpdateStatus('Completed');

  assert.equal(context.service.summary().completed, 8);
  assert.equal(context.service.summary().processing, 3);
  assert.equal(context.component.selectedIds().size, 0);
});

test('Orders UI: CSV includes all headers and records', () => {
  const { component, service } = createOrderList();

  const csv = component.buildOrdersCsv(service.orders());

  assert.equal(csv.split('\r\n').length, 19);
  assert.match(csv, /"Order ID","Customer Name","Address"/);
  assert.match(csv, /"#00001"/);
});

test('Orders UI: CSV escapes quotes and formula prefixes', () => {
  const { component } = createOrderList();

  const csv = component.buildOrdersCsv([{
    ...input,
    id: '#00019',
    name: '=1+1',
    address: 'Street "A", Building B'
  }]);

  assert.ok(csv.includes("\"'=1+1\""));
  assert.ok(csv.includes('"Street ""A"", Building B"'));
});

test('Orders UI: Insights calculates correct statistics', () => {
  const { component } = createOrderList();

  component.generateAnalysis();

  assert.match(component.aiAnalysis(), /Total orders: 18/);
  assert.match(component.aiAnalysis(), /Completion rate: 38.9%/);
  assert.match(component.aiAnalysis(), /Rejection rate: 11.1%/);
  assert.match(component.aiAnalysis(), /Pending orders: 9/);
  assert.match(component.aiAnalysis(), /Leading categories: Electronics/);
});

test('Orders UI: Insights handles empty order records', () => {
  const { component, service } = createOrderList();

  service.bulkDeleteOrders(
    service.orders().map(order => order.id)
  );

  component.generateAnalysis();

  assert.equal(
    component.aiAnalysis(),
    'No orders available for analysis.'
  );
});
