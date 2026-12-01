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

const source = readFileSync(
  'src/app/features/inbox/inbox.component.ts',
  'utf8'
);

const compiled = ts.transpileModule(source, {
  compilerOptions: {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.CommonJS,
    experimentalDecorators: true
  }
}).outputText;

function createInbox() {
  const module = { exports: {} };

  const mockRequire = name => {
    if (name === '@angular/core') {
      return {
        ...core,
        Component: () => target => target
      };
    }

    return {};
  };

  new Function('require', 'module', 'exports', compiled)(
    mockRequire, module, module.exports
  );

  return new module.exports.InboxComponent();
}

function compose(inbox, recipient = 'customer@example.com') {
  inbox.setView('compose');
  inbox.composeTo = recipient;
  inbox.composeSubject = 'Project Update';
  inbox.composeBody = 'Dashboard development completed.';
}

test('Inbox: defaults contain seven messages', () => {
  const inbox = createInbox();

  assert.equal(inbox.filteredEmails().length, 7);
  assert.equal(inbox.unreadCount(), 2);
  assert.equal(inbox.currentFilter(), 'inbox');
});

test('Inbox: starred folder contains two messages', () => {
  const inbox = createInbox();

  inbox.setFilter('starred');

  assert.equal(inbox.filteredEmails().length, 2);
});

test('Inbox: search ignores case and whitespace', () => {
  const inbox = createInbox();

  inbox.onSearch('  JULLU  ');

  assert.equal(inbox.filteredEmails().length, 1);
  assert.equal(inbox.filteredEmails()[0].id, 1);
});

test('Inbox: searches message subjects', () => {
  const inbox = createInbox();

  inbox.onSearch('Dashboard UI');

  assert.equal(inbox.filteredEmails().length, 1);
});

test('Inbox: empty search handles pagination safely', () => {
  const inbox = createInbox();

  inbox.onSearch('no-matching-message');

  assert.equal(inbox.filteredEmails().length, 0);
  assert.equal(inbox.pageStart(), 0);
  assert.equal(inbox.pageEnd(), 0);
  assert.equal(inbox.totalPages(), 1);
});

test('Inbox: opening message marks it as read', () => {
  const inbox = createInbox();

  inbox.openEmail(inbox.emails()[0]);

  assert.equal(inbox.view(), 'detail');
  assert.equal(inbox.selectedEmail().isRead, true);
  assert.equal(inbox.unreadCount(), 1);
});

test('Inbox: read state survives recreation', () => {
  const inbox = createInbox();

  inbox.openEmail(inbox.emails()[0]);

  assert.equal(createInbox().unreadCount(), 1);
});

test('Inbox: star updates survive recreation', () => {
  const inbox = createInbox();

  inbox.toggleStar(
    { stopPropagation() {} },
    inbox.emails()[1]
  );

  assert.equal(createInbox().emails()[1].isStarred, true);
});

test('Inbox: invalid folders are ignored', () => {
  const inbox = createInbox();

  inbox.setFilter('unknown');

  assert.equal(inbox.currentFilter(), 'inbox');
});

test('Inbox: selection respects filtered messages', () => {
  const inbox = createInbox();

  inbox.onSearch('Jullu');
  inbox.toggleAll();

  assert.equal(inbox.selectedIds().size, 1);
  assert.equal(inbox.isAllSelected(), true);
});

test('Inbox: searching clears previous selection', () => {
  const inbox = createInbox();

  inbox.toggleSelection(1);
  inbox.onSearch('Peter');

  assert.equal(inbox.selectedIds().size, 0);
});

test('Inbox: bulk archive preserves messages', () => {
  const inbox = createInbox();

  inbox.toggleSelection(1);
  inbox.toggleSelection(2);
  inbox.archiveSelected();

  assert.equal(inbox.emails().length, 7);
  assert.equal(inbox.filteredEmails().length, 5);

  inbox.setFilter('archive');

  assert.equal(inbox.filteredEmails().length, 2);
});

test('Inbox: archived messages can be restored', () => {
  const inbox = createInbox();

  inbox.archiveEmail(inbox.emails()[0]);
  inbox.setFilter('archive');
  inbox.toggleAll();
  inbox.restoreSelected();
  inbox.setFilter('inbox');

  assert.equal(inbox.filteredEmails().length, 7);
});

test('Inbox: deleted messages move to trash', () => {
  const inbox = createInbox();

  inbox.deleteEmail(inbox.emails()[0]);
  inbox.setFilter('trash');

  assert.equal(inbox.filteredEmails().length, 1);
  assert.equal(inbox.emails().length, 7);
});

test('Inbox: trash restoration returns original message', () => {
  const inbox = createInbox();

  inbox.deleteEmail(inbox.emails()[0]);
  inbox.setFilter('trash');
  inbox.restoreEmail(inbox.filteredEmails()[0]);
  inbox.setFilter('inbox');

  assert.equal(inbox.filteredEmails().length, 7);
});

test('Inbox: spam messages remain recoverable', () => {
  const inbox = createInbox();

  inbox.reportSpam(inbox.emails()[0]);
  inbox.setFilter('spam');

  assert.equal(inbox.filteredEmails().length, 1);

  inbox.restoreEmail(inbox.filteredEmails()[0]);
  inbox.setFilter('inbox');

  assert.equal(inbox.filteredEmails().length, 7);
});

test('Inbox: bulk mark read updates unread count', () => {
  const inbox = createInbox();

  inbox.toggleAll();
  inbox.markSelectedAsRead();

  assert.equal(inbox.unreadCount(), 0);
});

test('Inbox: bulk mark unread updates unread count', () => {
  const inbox = createInbox();

  inbox.toggleAll();
  inbox.markSelectedAsUnread();

  assert.equal(inbox.unreadCount(), 7);
});

test('Inbox: reply preserves recipient and subject', () => {
  const inbox = createInbox();
  const email = inbox.emails()[0];

  inbox.replyEmail(email);

  assert.equal(inbox.view(), 'compose');
  assert.equal(inbox.composeTo, 'jullu.jalal@example.com');
  assert.equal(inbox.composeSubject, 'Re: ' + email.subject);
  assert.ok(inbox.composeBody.includes(email.snippet));
});

test('Inbox: forward preserves message content', () => {
  const inbox = createInbox();
  const email = inbox.emails()[0];

  inbox.forwardEmail(email);

  assert.equal(inbox.view(), 'compose');
  assert.equal(inbox.composeTo, '');
  assert.equal(inbox.composeSubject, 'Fwd: ' + email.subject);
  assert.ok(inbox.composeBody.includes(email.snippet));
});

test('Inbox: invalid recipient prevents sending', () => {
  const inbox = createInbox();

  compose(inbox, 'invalid-address');
  inbox.sendEmail();

  assert.equal(inbox.emails().length, 7);
  assert.equal(inbox.view(), 'compose');
});

test('Inbox: multiple valid recipients are accepted', () => {
  const inbox = createInbox();

  compose(inbox, 'one@example.com; two@example.com');

  assert.equal(inbox.validRecipients(), true);
});

test('Inbox: sending creates local sent message', () => {
  const inbox = createInbox();

  compose(inbox);
  inbox.sendEmail();

  assert.equal(inbox.currentFilter(), 'sent');
  assert.equal(inbox.filteredEmails().length, 1);
  assert.equal(inbox.filteredEmails()[0].id, 8);
  assert.equal(
    inbox.filteredEmails()[0].recipient,
    'customer@example.com'
  );
});

test('Inbox: sent messages survive recreation', () => {
  const inbox = createInbox();

  compose(inbox);
  inbox.sendEmail();

  const restored = createInbox();

  restored.setFilter('sent');

  assert.equal(restored.filteredEmails().length, 1);
});

test('Inbox: saves incomplete draft', () => {
  const inbox = createInbox();

  inbox.setView('compose');
  inbox.composeSubject = 'Draft Subject';
  inbox.saveDraft();

  assert.equal(inbox.currentFilter(), 'draft');
  assert.equal(inbox.filteredEmails().length, 1);
});

test('Inbox: empty compose does not create draft', () => {
  const inbox = createInbox();

  inbox.setView('compose');
  inbox.saveDraft();

  assert.equal(inbox.emails().length, 7);
});

test('Inbox: editing draft preserves its ID', () => {
  const inbox = createInbox();

  compose(inbox);
  inbox.saveDraft();

  const draft = inbox.filteredEmails()[0];

  inbox.openEmail(draft);
  inbox.composeSubject = 'Updated Draft';
  inbox.saveDraft();

  assert.equal(inbox.filteredEmails().length, 1);
  assert.equal(inbox.filteredEmails()[0].id, draft.id);
  assert.equal(
    inbox.filteredEmails()[0].subject,
    'Updated Draft'
  );
});

test('Inbox: sending draft moves it to sent', () => {
  const inbox = createInbox();

  compose(inbox);
  inbox.saveDraft();

  const draft = inbox.filteredEmails()[0];

  inbox.openEmail(draft);
  inbox.sendEmail();

  assert.equal(inbox.filteredEmails()[0].id, draft.id);

  inbox.setFilter('draft');

  assert.equal(inbox.filteredEmails().length, 0);
  assert.equal(inbox.emails().length, 8);
});

test('Inbox: closing compose saves draft', () => {
  const inbox = createInbox();

  compose(inbox);
  inbox.closeCompose();

  assert.equal(inbox.currentFilter(), 'draft');
  assert.equal(inbox.filteredEmails().length, 1);
});

test('Inbox: discarded saved draft moves to trash', () => {
  const inbox = createInbox();

  compose(inbox);
  inbox.saveDraft();
  inbox.openEmail(inbox.filteredEmails()[0]);
  inbox.discardCompose();
  inbox.setFilter('trash');

  assert.equal(inbox.filteredEmails().length, 1);
});

test('Inbox: pagination handles more than ten messages', () => {
  const inbox = createInbox();

  for (let i = 0; i < 12; i++) {
    compose(inbox);
    inbox.sendEmail();
  }

  assert.equal(inbox.totalPages(), 2);
  assert.equal(inbox.paginatedEmails().length, 10);

  inbox.changePage(1);

  assert.equal(inbox.paginatedEmails().length, 2);
  assert.equal(inbox.pageStart(), 11);
  assert.equal(inbox.pageEnd(), 12);
});

test('Inbox: corrupt storage restores defaults', () => {
  storage.set('dashstack-inbox-v1', '{invalid');

  assert.equal(createInbox().emails().length, 7);
});

test('Inbox: message IDs remain unique after recreation', () => {
  const inbox = createInbox();

  compose(inbox);
  inbox.sendEmail();

  const restored = createInbox();

  compose(restored);
  restored.sendEmail();

  assert.equal(restored.filteredEmails()[0].id, 9);
  assert.equal(restored.filteredEmails().length, 2);
});
