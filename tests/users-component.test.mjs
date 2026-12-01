import '@angular/compiler';
import test, { beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import * as core from '@angular/core';
import * as forms from '@angular/forms';
import * as table from '@angular/material/table';
import { of } from 'rxjs';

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

function loadModule(path, dependencies = {}) {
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
        ViewChild: () => () => {},
        Inject: () => () => {},
        Optional: () => () => {},
        inject: token => token
      };
    }

    return dependencies[name] ?? {};
  };

  new Function('require', 'module', 'exports', compiled)(
    mockRequire, module, module.exports
  );

  return module.exports;
}

const directoryModule = loadModule(
  'src/app/core/services/users-directory.service.ts'
);

const input = {
  name: 'Dashboard Test User',
  email: 'dashboard.test@example.com',
  role: 'Editor',
  status: 'Active'
};

function setup() {
  const directory =
    new directoryModule.UsersDirectoryService();

  const logs = [];
  const opened = [];

  let dialogResult;

  const dialog = {
    open(component, config) {
      opened.push({ component, config });

      return {
        afterClosed: () => of(dialogResult)
      };
    }
  };

  const activity = {
    addLog: log => logs.push(log),
    logs$: of([])
  };

  const profile = {
    currentUser: () => ({
      name: 'Demo User'
    })
  };

  const components = loadModule(
    'src/app/features/users/users.component.ts',
    {
      '@angular/forms': forms,
      '@angular/material/table': table,
      '@angular/material/dialog': {
        MatDialog: dialog
      },
      '../../core/services/users-directory.service': {
        ...directoryModule,
        UsersDirectoryService: directory
      },
      '../../core/services/activity-log.service': {
        ActivityLogService: activity
      },
      '../../core/services/user.service': {
        UserService: profile
      },
      'rxjs/operators': {
        map: callback => callback
      }
    }
  );

  const ui = new components.UsersComponent();
  ui.ngOnInit();

  return {
    ui,
    directory,
    logs,
    opened,
    components,
    setResult(value) {
      dialogResult = value;
    }
  };
}

function search(ui, value) {
  ui.applyFilter({
    target: { value }
  });
}

test('Users UI: default summary is correct', () => {
  const { ui } = setup();

  assert.equal(ui.totalUsers, 8);
  assert.equal(ui.activeUsers, 5);
  assert.equal(ui.inactiveUsers, 3);
  assert.equal(ui.adminUsers, 3);
});

test('Users UI: search ignores case and whitespace', () => {
  const { ui } = setup();

  search(ui, '  MONI  ');

  assert.equal(ui.dataSource.filteredData.length, 1);
  assert.equal(
    ui.dataSource.filteredData[0].name,
    'Moni Roy'
  );
});

test('Users UI: searches email addresses', () => {
  const { ui } = setup();

  search(ui, 'sarah.c@example.com');

  assert.equal(ui.dataSource.filteredData.length, 1);
});

test('Users UI: role filter works', () => {
  const { ui } = setup();

  ui.setRoleFilter('Admin');

  assert.equal(ui.dataSource.filteredData.length, 3);
});

test('Users UI: status filter works', () => {
  const { ui } = setup();

  ui.setStatusFilter('Inactive');

  assert.equal(ui.dataSource.filteredData.length, 3);
});

test('Users UI: combined filters work', () => {
  const { ui } = setup();

  ui.setRoleFilter('Editor');
  ui.setStatusFilter('Active');
  search(ui, 'Lily');

  assert.equal(ui.dataSource.filteredData.length, 1);
  assert.equal(
    ui.dataSource.filteredData[0].name,
    'Lily Evans'
  );
});

test('Users UI: invalid filters are ignored', () => {
  const { ui } = setup();

  ui.setRoleFilter('Unknown');
  ui.setStatusFilter('Unknown');

  assert.equal(ui.roleFilter, 'all');
  assert.equal(ui.statusFilter, 'all');
});

test('Users UI: empty results remain safe', () => {
  const { ui } = setup();

  search(ui, 'No matching user');

  assert.equal(ui.dataSource.filteredData.length, 0);
  assert.equal(ui.allSelected, false);
  assert.equal(ui.totalUsers, 8);
});

test('Users UI: reset restores all users', () => {
  const { ui } = setup();

  ui.setRoleFilter('Admin');
  ui.setStatusFilter('Inactive');

  ui.resetFilters();

  assert.equal(ui.dataSource.filteredData.length, 8);
  assert.equal(ui.searchQuery, '');
  assert.equal(ui.roleFilter, 'all');
  assert.equal(ui.statusFilter, 'all');
});

test('Users UI: filtering preserves global summary', () => {
  const { ui } = setup();

  ui.setRoleFilter('Admin');

  assert.equal(ui.totalUsers, 8);
  assert.equal(ui.activeUsers, 5);
});

test('Users UI: select all selects filtered records', () => {
  const { ui } = setup();

  ui.setRoleFilter('Admin');
  ui.toggleAll(true);

  assert.equal(ui.selectedIds.size, 3);
  assert.equal(ui.allSelected, true);
});

test('Users UI: partial selection is recognized', () => {
  const { ui } = setup();

  ui.toggleUser('1', true);

  assert.equal(ui.selectedIds.size, 1);
  assert.equal(ui.partiallySelected, true);
  assert.equal(ui.allSelected, false);
});

test('Users UI: hidden users cannot be selected', () => {
  const { ui } = setup();

  ui.setRoleFilter('Admin');
  ui.toggleUser('2', true);

  assert.equal(ui.selectedIds.size, 0);
});

test('Users UI: changing filters clears selection', () => {
  const { ui } = setup();

  ui.toggleAll(true);
  ui.setStatusFilter('Active');

  assert.equal(ui.selectedIds.size, 0);
});

test('Users UI: clear selection works', () => {
  const { ui } = setup();

  ui.toggleAll(true);
  ui.clearSelection();

  assert.equal(ui.selectedIds.size, 0);
});

test('Users UI: bulk status updates selected users', () => {
  const { ui, logs } = setup();

  ui.toggleUser('1', true);
  ui.toggleUser('2', true);

  ui.bulkUpdateStatus('Inactive');

  assert.equal(ui.activeUsers, 3);
  assert.equal(ui.inactiveUsers, 5);
  assert.equal(ui.selectedIds.size, 0);
  assert.equal(logs.length, 2);
  assert.equal(logs[0].userName, 'Demo User');
});

test('Users UI: invalid bulk status is ignored', () => {
  const { ui } = setup();

  ui.toggleAll(true);
  ui.bulkUpdateStatus('Invalid');

  assert.equal(ui.activeUsers, 5);
  assert.equal(ui.inactiveUsers, 3);
});

test('Users UI: cancelling bulk delete preserves records', () => {
  const ctx = setup();

  ctx.ui.toggleUser('1', true);
  ctx.setResult(false);
  ctx.ui.bulkDeleteUsers();

  assert.equal(ctx.ui.totalUsers, 8);
  assert.equal(ctx.logs.length, 0);
});

test('Users UI: confirmed bulk deletion removes records', () => {
  const ctx = setup();

  ctx.ui.toggleUser('1', true);
  ctx.ui.toggleUser('2', true);

  ctx.setResult(true);
  ctx.ui.bulkDeleteUsers();

  assert.equal(ctx.ui.totalUsers, 6);
  assert.equal(ctx.ui.selectedIds.size, 0);
  assert.equal(ctx.logs.length, 2);
});

test('Users UI: cancelling add dialog preserves records', () => {
  const ctx = setup();

  ctx.setResult(undefined);
  ctx.ui.openAddUserDialog();

  assert.equal(ctx.ui.totalUsers, 8);
});

test('Users UI: add dialog creates user', () => {
  const ctx = setup();

  ctx.setResult(input);
  ctx.ui.openAddUserDialog();

  assert.equal(ctx.ui.totalUsers, 9);
  assert.equal(ctx.ui.activeUsers, 6);
  assert.equal(ctx.ui.dataSource.data[0].id, '9');
  assert.equal(ctx.logs[0].action, 'Created');
});

test('Users UI: duplicate email is rejected', () => {
  const ctx = setup();

  ctx.setResult({
    ...input,
    email: 'moni.roy@example.com'
  });

  ctx.ui.openAddUserDialog();

  assert.equal(ctx.ui.totalUsers, 8);
  assert.equal(ctx.logs.length, 0);
});

test('Users UI: edit dialog updates user', () => {
  const ctx = setup();
  const user = ctx.ui.dataSource.data[0];

  ctx.setResult({
    ...user,
    name: 'Updated User',
    role: 'Viewer'
  });

  ctx.ui.editUser(user);

  assert.equal(
    ctx.ui.dataSource.data[0].name,
    'Updated User'
  );
  assert.equal(ctx.ui.adminUsers, 2);
  assert.equal(ctx.logs[0].action, 'Edited');
});

test('Users UI: cancelling individual delete is safe', () => {
  const ctx = setup();

  ctx.setResult(false);
  ctx.ui.deleteUser(ctx.ui.dataSource.data[0]);

  assert.equal(ctx.ui.totalUsers, 8);
  assert.equal(ctx.logs.length, 0);
});

test('Users UI: confirmed individual deletion works', () => {
  const ctx = setup();

  ctx.setResult(true);
  ctx.ui.deleteUser(ctx.ui.dataSource.data[0]);

  assert.equal(ctx.ui.totalUsers, 7);
  assert.equal(ctx.logs[0].action, 'Deleted');
});

test('Users UI: individual activity uses correct user ID', () => {
  const ctx = setup();
  const user = ctx.ui.dataSource.data[0];

  ctx.ui.viewUserActivity(user);

  assert.equal(
    ctx.opened[0].config.data.userId,
    user.id
  );

  assert.equal(
    ctx.opened[0].config.data.userName,
    user.name
  );
});

test('Users UI: CSV includes headers and all users', () => {
  const { ui } = setup();

  const csv = ui.buildCsv();

  assert.match(csv, /"ID","Name","Email"/);
  assert.equal(csv.split('\r\n').length, 9);
  assert.match(csv, /Moni Roy/);
});

test('Users UI: CSV follows filters', () => {
  const { ui } = setup();

  ui.setRoleFilter('Admin');

  const csv = ui.buildCsv();

  assert.equal(csv.split('\r\n').length, 4);
  assert.doesNotMatch(csv, /Jhon Doe/);
});

test('Users UI: CSV escapes quotes and formula prefixes', () => {
  const ctx = setup();

  ctx.setResult({
    ...input,
    name: '=SUM("demo")'
  });

  ctx.ui.openAddUserDialog();

  assert.ok(
    ctx.ui.buildCsv().includes(
      `"'=SUM(""demo"")"`
    )
  );
});

test('Users UI: local avatar initials are correct', () => {
  const { ui } = setup();

  assert.equal(ui.getInitials('Moni Roy'), 'MR');
  assert.equal(ui.getInitials('  Dashboard User  '), 'DU');
});

test('Users dialog: duplicate email prevents submission', () => {
  const ctx = setup();
  const closed = [];

  const dialog = new ctx.components.UserDialogComponent(
    { close: value => closed.push(value) },
    new forms.FormBuilder(),
    null
  );

  dialog.userForm.setValue({
    ...input,
    email: 'moni.roy@example.com'
  });

  dialog.onSubmit();

  assert.equal(closed.length, 0);
  assert.match(dialog.validationError, /already in use/);
});

test('Users dialog: valid form submits user details', () => {
  const ctx = setup();
  const closed = [];

  const dialog = new ctx.components.UserDialogComponent(
    { close: value => closed.push(value) },
    new forms.FormBuilder(),
    null
  );

  dialog.userForm.setValue(input);
  dialog.onSubmit();

  assert.equal(closed.length, 1);
  assert.deepEqual(closed[0], input);
});

