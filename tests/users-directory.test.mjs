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
  join(process.cwd(), 'tests/.users-test-')
);

let UsersDirectoryService;

try {
  const source = readFileSync(
    'src/app/core/services/users-directory.service.ts',
    'utf8'
  );

  const compiled = ts.transpileModule(source, {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext,
      experimentalDecorators: true
    }
  }).outputText;

  const file = join(temp, 'users-directory.mjs');
  writeFileSync(file, compiled);

  ({ UsersDirectoryService } = await import(
    pathToFileURL(file).href
  ));
} finally {
  rmSync(temp, { recursive: true, force: true });
}

const key = 'dashstack-users-v1';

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

const input = (overrides = {}) => ({
  name: 'Dashboard Test User',
  email: 'dashboard.test@example.com',
  role: 'Editor',
  status: 'Active',
  ...overrides
});

test('Users: eight default users', () => {
  const service = new UsersDirectoryService();
  const users = service.getUsers();

  assert.equal(users.length, 8);
  assert.equal(
    users.filter(u => u.status === 'Active').length, 5
  );
  assert.equal(
    users.filter(u => u.status === 'Inactive').length, 3
  );
  assert.equal(
    users.filter(u => u.role === 'Admin').length, 3
  );
});

test('Users: creates a valid user', () => {
  const service = new UsersDirectoryService();
  const user = service.create(input());

  assert.equal(user.id, '9');
  assert.equal(user.name, 'Dashboard Test User');
  assert.equal(user.lastActive, 'Never');
  assert.equal(service.getUsers().length, 9);
});

test('Users: normalizes names and emails', () => {
  const service = new UsersDirectoryService();

  const user = service.create(input({
    name: '  Test User  ',
    email: '  TEST@EXAMPLE.COM  '
  }));

  assert.equal(user.name, 'Test User');
  assert.equal(user.email, 'test@example.com');
});

test('Users: rejects blank names', () => {
  const service = new UsersDirectoryService();

  assert.equal(
    service.create(input({ name: '   ' })), null
  );
});

test('Users: rejects oversized names', () => {
  const service = new UsersDirectoryService();

  assert.equal(
    service.create(input({ name: 'x'.repeat(101) })),
    null
  );
});

test('Users: rejects invalid email addresses', () => {
  const service = new UsersDirectoryService();

  for (const email of ['', 'invalid', 'a@b', 'a b@c.com']) {
    assert.equal(service.create(input({ email })), null);
  }
});

test('Users: rejects oversized email addresses', () => {
  const service = new UsersDirectoryService();

  assert.equal(
    service.create(input({
      email: 'a'.repeat(250) + '@example.com'
    })),
    null
  );
});

test('Users: rejects duplicate emails ignoring case', () => {
  const service = new UsersDirectoryService();

  assert.equal(
    service.create(input({
      email: ' MONI.ROY@EXAMPLE.COM '
    })),
    null
  );
});

test('Users: rejects unsupported roles', () => {
  const service = new UsersDirectoryService();

  assert.equal(
    service.create(input({ role: 'SuperAdmin' })),
    null
  );
});

test('Users: rejects unsupported statuses', () => {
  const service = new UsersDirectoryService();

  assert.equal(
    service.create(input({ status: 'Unknown' })),
    null
  );
});

test('Users: edits existing users', () => {
  const service = new UsersDirectoryService();

  const user = service.update('1', input({
    role: 'Viewer',
    status: 'Inactive'
  }));

  assert.equal(user.id, '1');
  assert.equal(user.role, 'Viewer');
  assert.equal(user.status, 'Inactive');
  assert.equal(service.getUsers().length, 8);
});

test('Users: editing preserves last active metadata', () => {
  const service = new UsersDirectoryService();

  const original = service.getUsers()[0];

  const updated = service.update(
    original.id,
    { ...original, name: 'Updated Name' }
  );

  assert.equal(updated.lastActive, original.lastActive);
});

test('Users: editing allows unchanged email', () => {
  const service = new UsersDirectoryService();
  const original = service.getUsers()[0];

  const updated = service.update(
    original.id,
    { ...original, name: 'Updated Name' }
  );

  assert.equal(updated.email, original.email);
});

test('Users: editing rejects another users email', () => {
  const service = new UsersDirectoryService();

  assert.equal(
    service.update('1', input({
      email: 'jhon.doe@example.com'
    })),
    null
  );
});

test('Users: rejects editing missing users', () => {
  const service = new UsersDirectoryService();

  assert.equal(service.update('999', input()), null);
});

test('Users: deletes an existing user', () => {
  const service = new UsersDirectoryService();

  assert.equal(service.delete('1'), true);
  assert.equal(service.getUsers().length, 7);
});

test('Users: rejects deleting missing users', () => {
  const service = new UsersDirectoryService();

  assert.equal(service.delete('999'), false);
  assert.equal(service.getUsers().length, 8);
});

test('Users: deleted IDs are not reused', () => {
  const service = new UsersDirectoryService();

  const first = service.create(input());
  service.delete(first.id);

  const second = service.create(input());

  assert.equal(first.id, '9');
  assert.equal(second.id, '10');
});

test('Users: creation survives recreation', () => {
  const service = new UsersDirectoryService();
  service.create(input());

  const restored = new UsersDirectoryService();

  assert.equal(restored.getUsers().length, 9);
  assert.equal(restored.getUsers()[0].id, '9');
});

test('Users: edits survive recreation', () => {
  const service = new UsersDirectoryService();

  service.update('1', input({ name: 'Persisted Name' }));

  const restored = new UsersDirectoryService();

  assert.equal(
    restored.getUsers().find(u => u.id === '1').name,
    'Persisted Name'
  );
});

test('Users: deletion survives recreation', () => {
  const service = new UsersDirectoryService();
  service.delete('1');

  const restored = new UsersDirectoryService();

  assert.equal(restored.getUsers().length, 7);
  assert.equal(
    restored.getUsers().some(u => u.id === '1'),
    false
  );
});

test('Users: sequential IDs survive recreation', () => {
  const service = new UsersDirectoryService();

  const first = service.create(input());
  service.delete(first.id);

  const restored = new UsersDirectoryService();
  const second = restored.create(input());

  assert.equal(second.id, '10');
});

test('Users: bulk status updates selected users only', () => {
  const service = new UsersDirectoryService();

  const changed = service.bulkStatus(
    ['1', '2'], 'Inactive'
  );

  const users = service.getUsers();

  assert.equal(changed, 2);
  assert.equal(users.find(u => u.id === '1').status, 'Inactive');
  assert.equal(users.find(u => u.id === '2').status, 'Inactive');
  assert.equal(users.find(u => u.id === '4').status, 'Active');
});

test('Users: bulk status rejects invalid status', () => {
  const service = new UsersDirectoryService();

  assert.equal(
    service.bulkStatus(['1', '2'], 'Invalid'),
    0
  );

  assert.equal(service.getUsers()[0].status, 'Active');
});

test('Users: bulk status ignores unchanged and missing users', () => {
  const service = new UsersDirectoryService();

  assert.equal(
    service.bulkStatus(['1', '1', '999'], 'Active'),
    0
  );
});

test('Users: bulk deletion deduplicates selected IDs', () => {
  const service = new UsersDirectoryService();

  assert.equal(
    service.bulkDelete(['1', '1', '2', '999']),
    2
  );

  assert.equal(service.getUsers().length, 6);
});

test('Users: bulk changes survive recreation', () => {
  const service = new UsersDirectoryService();

  service.bulkStatus(['1', '2'], 'Inactive');
  service.bulkDelete(['3', '4']);

  const restored = new UsersDirectoryService();

  assert.equal(restored.getUsers().length, 6);
  assert.equal(
    restored.getUsers().find(u => u.id === '1').status,
    'Inactive'
  );
});

test('Users: empty saved directory remains empty', () => {
  const service = new UsersDirectoryService();

  service.bulkDelete(service.getUsers().map(u => u.id));

  const restored = new UsersDirectoryService();

  assert.equal(restored.getUsers().length, 0);
});

test('Users: corrupted storage restores defaults', () => {
  storage.set(key, '{invalid');

  const service = new UsersDirectoryService();

  assert.equal(service.getUsers().length, 8);
});

test('Users: duplicate stored IDs restore defaults', () => {
  const service = new UsersDirectoryService();
  const users = service.getUsers();

  storage.set(key, JSON.stringify({
    users: [users[0], users[0]],
    nextId: 9
  }));

  const restored = new UsersDirectoryService();

  assert.equal(restored.getUsers().length, 8);
});

test('Users: duplicate stored emails restore defaults', () => {
  const service = new UsersDirectoryService();
  const users = service.getUsers();

  storage.set(key, JSON.stringify({
    users: [
      users[0],
      { ...users[1], email: users[0].email.toUpperCase() }
    ],
    nextId: 9
  }));

  const restored = new UsersDirectoryService();

  assert.equal(restored.getUsers().length, 8);
});

test('Users: invalid stored sequence restores defaults', () => {
  const service = new UsersDirectoryService();

  storage.set(key, JSON.stringify({
    users: service.getUsers(),
    nextId: 2
  }));

  const restored = new UsersDirectoryService();

  assert.equal(restored.create(input()).id, '9');
});

test('Users: returned records cannot mutate internal state', () => {
  const service = new UsersDirectoryService();

  const users = service.getUsers();
  users[0].name = 'Unexpected Mutation';
  users.pop();

  assert.equal(service.getUsers()[0].name, 'Moni Roy');
  assert.equal(service.getUsers().length, 8);
});

test('Users: unavailable storage preserves session changes', () => {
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

  const service = new UsersDirectoryService();

  assert.equal(service.getUsers().length, 8);
  assert.ok(service.create(input()));
  assert.equal(service.getUsers().length, 9);
  assert.equal(service.storageUnavailable(), true);
});

