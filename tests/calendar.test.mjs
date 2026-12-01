import test, { beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import * as core from '@angular/core';

const storageKey = 'dashstack-calendar-v1';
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

function createService() {
  const Service = loadClass(
    'src/app/core/services/calendar.service.ts',
    'CalendarService'
  );

  return new Service();
}

function input(overrides = {}) {
  return {
    title: 'Project Meeting',
    date: new Date(2026, 11, 15),
    colorClass: 'bg-blue',
    description: 'Review dashboard progress',
    startTime: '10:00',
    endTime: '11:00',
    ...overrides
  };
}

function createCalendar(service = createService()) {
  const calls = [];

  const dialog = {
    open: (component, config) => {
      calls.push({ component, config });
    }
  };

  const Component = loadClass(
    'src/app/features/calendar/calendar.component.ts',
    'CalendarComponent',
    {
      '@angular/material/dialog': {
        MatDialog: dialog
      },
      '../../core/services/calendar.service': {
        CalendarService: service
      },
      '../../shared/components/add-event-modal/add-event-modal.component': {
        AddEventModalComponent: class {}
      }
    }
  );

  return {
    calendar: new Component(),
    service,
    calls
  };
}

function createModal(service, data = {}) {
  const closed = [];

  const Component = loadClass(
    'src/app/shared/components/add-event-modal/add-event-modal.component.ts',
    'AddEventModalComponent',
    {
      '@angular/material/dialog': {
        MAT_DIALOG_DATA: data,
        MatDialogRef: {
          close: value => closed.push(value)
        }
      },
      '../../../core/services/calendar.service': {
        CalendarService: service
      }
    }
  );

  return {
    modal: new Component(),
    closed
  };
}

// Calendar Service

test('Calendar: six default events', () => {
  assert.equal(createService().totalEvents(), 6);
});

test('Calendar: creates event with sequential ID', () => {
  const service = createService();
  const event = service.addEvent(input());

  assert.ok(event);
  assert.equal(event.id, 7);
  assert.equal(service.totalEvents(), 7);
});

test('Calendar: trims title and description', () => {
  const event = createService().addEvent(input({
    title: '  Meeting  ',
    description: '  Review  '
  }));

  assert.equal(event.title, 'Meeting');
  assert.equal(event.description, 'Review');
});

test('Calendar: rejects blank title', () => {
  assert.equal(
    createService().addEvent(input({ title: '   ' })),
    null
  );
});

test('Calendar: rejects oversized title', () => {
  assert.equal(
    createService().addEvent(input({
      title: 'x'.repeat(121)
    })),
    null
  );
});

test('Calendar: rejects oversized description', () => {
  assert.equal(
    createService().addEvent(input({
      description: 'x'.repeat(2001)
    })),
    null
  );
});

test('Calendar: rejects invalid color', () => {
  assert.equal(
    createService().addEvent(input({
      colorClass: 'invalid'
    })),
    null
  );
});

test('Calendar: rejects invalid Date object', () => {
  assert.equal(
    createService().addEvent(input({
      date: new Date(NaN)
    })),
    null
  );
});

test('Calendar: validates leap year dates', () => {
  const service = createService();

  assert.ok(service.parseDate('2028-02-29'));
  assert.equal(service.parseDate('2027-02-29'), null);
});

test('Calendar: rejects impossible calendar dates', () => {
  const service = createService();

  assert.equal(service.parseDate('2026-04-31'), null);
  assert.equal(service.parseDate('2026-13-01'), null);
  assert.equal(service.parseDate('2026-00-10'), null);
});

test('Calendar: local date round trip', () => {
  const service = createService();

  assert.equal(
    service.formatDate(service.parseDate('2026-12-15')),
    '2026-12-15'
  );
});

test('Calendar: rejects invalid start time', () => {
  assert.equal(
    createService().addEvent(input({
      startTime: '25:00'
    })),
    null
  );
});

test('Calendar: rejects earlier end time', () => {
  assert.equal(
    createService().addEvent(input({
      endTime: '09:00'
    })),
    null
  );
});

test('Calendar: rejects equal start and end time', () => {
  assert.equal(
    createService().addEvent(input({
      endTime: '10:00'
    })),
    null
  );
});

test('Calendar: rejects end time without start time', () => {
  assert.equal(
    createService().addEvent(input({
      startTime: ''
    })),
    null
  );
});

test('Calendar: accepts all-day events', () => {
  const event = createService().addEvent(input({
    startTime: '',
    endTime: ''
  }));

  assert.ok(event);
  assert.equal(event.startTime, '');
});

test('Calendar: edits existing event', () => {
  const service = createService();
  const event = service.addEvent(input());

  assert.equal(service.updateEvent({
    ...event,
    title: 'Updated Meeting'
  }), true);

  assert.equal(
    service.events().find(e => e.id === event.id).title,
    'Updated Meeting'
  );
});

test('Calendar: rejects editing missing event', () => {
  assert.equal(
    createService().updateEvent({
      ...input(),
      id: 9999
    }),
    false
  );
});

test('Calendar: deletes existing event', () => {
  const service = createService();
  const event = service.addEvent(input());

  assert.equal(service.deleteEvent(event.id), true);
  assert.equal(service.totalEvents(), 6);
});

test('Calendar: rejects deleting missing event', () => {
  assert.equal(createService().deleteEvent(9999), false);
});

test('Calendar: creation survives recreation', () => {
  const event = createService().addEvent(input());
  const restored = createService();

  const saved = restored.events().find(
    e => e.id === event.id
  );

  assert.ok(saved);
  assert.equal(saved.title, event.title);
  assert.equal(saved.startTime, '10:00');
  assert.equal(saved.endTime, '11:00');
  assert.equal(
    restored.formatDate(saved.date),
    '2026-12-15'
  );
});

test('Calendar: edits survive recreation', () => {
  const service = createService();
  const event = service.addEvent(input());

  service.updateEvent({
    ...event,
    title: 'Saved Update'
  });

  assert.equal(
    createService().events().find(
      e => e.id === event.id
    ).title,
    'Saved Update'
  );
});

test('Calendar: deletion survives recreation', () => {
  const service = createService();
  const event = service.addEvent(input());

  service.deleteEvent(event.id);

  assert.equal(
    createService().events().some(
      e => e.id === event.id
    ),
    false
  );
});

test('Calendar: deleted IDs are not reused', () => {
  const service = createService();
  const event = service.addEvent(input());

  service.deleteEvent(event.id);

  const next = createService().addEvent(input());

  assert.ok(next.id > event.id);
});

test('Calendar: corrupted storage restores defaults', () => {
  storage.set(storageKey, '{broken-json');

  assert.equal(createService().totalEvents(), 6);
});

test('Calendar: duplicate stored IDs restore defaults', () => {
  const service = createService();
  service.addEvent(input());

  const saved = JSON.parse(storage.get(storageKey));

  saved.events.push(saved.events[0]);

  storage.set(storageKey, JSON.stringify(saved));

  assert.equal(createService().totalEvents(), 6);
});

test('Calendar: empty saved calendar stays empty', () => {
  const service = createService();

  for (const event of service.events()) {
    service.deleteEvent(event.id);
  }

  assert.equal(createService().totalEvents(), 0);
});

test('Calendar: events sorted by time', () => {
  const service = createService();

  const date = new Date(2030, 0, 10);

  service.addEvent(input({
    date,
    title: 'Later',
    startTime: '15:00',
    endTime: '16:00'
  }));

  service.addEvent(input({
    date,
    title: 'Earlier',
    startTime: '09:00',
    endTime: '10:00'
  }));

  assert.deepEqual(
    service.eventsForDate(date).map(e => e.title),
    ['Earlier', 'Later']
  );
});

// Calendar Component

test('Calendar UI: defaults to month view', () => {
  const { calendar } = createCalendar();

  assert.equal(calendar.viewMode(), 'month');
  assert.equal(calendar.calendarDays().length, 42);
});

test('Calendar UI: February leap year grid', () => {
  const { calendar } = createCalendar();

  calendar.selectDay(new Date(2028, 1, 1));

  assert.equal(
    calendar.calendarDays().filter(
      day => day.isCurrentMonth
    ).length,
    29
  );
});

test('Calendar UI: month navigation crosses year', () => {
  const { calendar, service } = createCalendar();

  calendar.selectDay(new Date(2026, 11, 1));
  calendar.navigate(1);

  assert.equal(
    service.formatDate(calendar.currentDate()),
    '2027-01-01'
  );

  calendar.navigate(-1);

  assert.equal(
    service.formatDate(calendar.currentDate()),
    '2026-12-01'
  );
});

test('Calendar UI: week view contains seven days', () => {
  const { calendar } = createCalendar();

  calendar.setView('week');

  assert.equal(calendar.visibleDays().length, 7);
  assert.equal(calendar.visibleDays()[0].date.getDay(), 0);
});

test('Calendar UI: week navigation advances seven days', () => {
  const { calendar, service } = createCalendar();

  calendar.selectDay(new Date(2026, 11, 15));
  calendar.setView('week');
  calendar.navigate(1);

  assert.equal(
    service.formatDate(calendar.currentDate()),
    '2026-12-22'
  );
});

test('Calendar UI: day navigation advances one day', () => {
  const { calendar, service } = createCalendar();

  calendar.selectDay(new Date(2026, 11, 31));
  calendar.setView('day');
  calendar.navigate(1);

  assert.equal(calendar.visibleDays().length, 1);
  assert.equal(
    service.formatDate(calendar.currentDate()),
    '2027-01-01'
  );
});

test('Calendar UI: view switching preserves date', () => {
  const { calendar, service } = createCalendar();

  calendar.selectDay(new Date(2026, 11, 15));
  calendar.setView('week');
  calendar.setView('day');
  calendar.setView('month');

  assert.equal(
    service.formatDate(calendar.selectedDate()),
    '2026-12-15'
  );
});

test('Calendar UI: rejects invalid view', () => {
  const { calendar } = createCalendar();

  calendar.setView('invalid');

  assert.equal(calendar.viewMode(), 'month');
});

test('Calendar UI: rejects invalid navigation', () => {
  const { calendar } = createCalendar();

  const previous = calendar.currentDate().getTime();

  calendar.navigate(10);

  assert.equal(
    calendar.currentDate().getTime(),
    previous
  );
});

test('Calendar UI: Today selects current date', () => {
  const { calendar } = createCalendar();

  calendar.selectDay(new Date(2020, 0, 1));
  calendar.goToToday();

  assert.equal(
    calendar.selectedDate().toDateString(),
    new Date().toDateString()
  );
});

test('Calendar UI: selected agenda updates after creation', () => {
  const { calendar, service } = createCalendar();

  calendar.selectDay(new Date(2030, 0, 15));

  assert.equal(calendar.selectedEvents().length, 0);

  service.addEvent(input({
    date: new Date(2030, 0, 15)
  }));

  assert.equal(calendar.selectedEvents().length, 1);
});

test('Calendar UI: Add Event passes selected date', () => {
  const { calendar, calls, service } = createCalendar();

  calendar.selectDay(new Date(2026, 11, 15));
  calendar.addEvent();

  assert.equal(calls.length, 1);
  assert.equal(
    service.formatDate(calls[0].config.data.date),
    '2026-12-15'
  );
});

test('Calendar UI: Edit Event passes existing event', () => {
  const { calendar, calls, service } = createCalendar();

  const event = service.events()[0];

  calendar.editEvent(event);

  assert.equal(
    calls[0].config.data.event.id,
    event.id
  );
});

// Add/Edit Event Modal

test('Calendar modal: selected date is prefilled', () => {
  const { modal } = createModal(createService(), {
    date: new Date(2026, 11, 15)
  });

  assert.equal(modal.date, '2026-12-15');
  assert.equal(modal.isEdit, false);
});

test('Calendar modal: saves a valid new event', () => {
  const service = createService();
  const { modal, closed } = createModal(service);

  modal.title = 'Demo Meeting';
  modal.date = '2026-12-15';
  modal.startTime = '10:00';
  modal.endTime = '11:00';

  modal.onSubmit();

  assert.equal(service.totalEvents(), 7);
  assert.deepEqual(closed, [true]);
});

test('Calendar modal: rejects blank title', () => {
  const service = createService();
  const { modal, closed } = createModal(service);

  modal.title = ' ';
  modal.onSubmit();

  assert.ok(modal.error());
  assert.equal(service.totalEvents(), 6);
  assert.equal(closed.length, 0);
});

test('Calendar modal: rejects invalid date', () => {
  const service = createService();
  const { modal } = createModal(service);

  modal.title = 'Meeting';
  modal.date = '2026-02-31';

  modal.onSubmit();

  assert.ok(modal.error());
  assert.equal(service.totalEvents(), 6);
});

test('Calendar modal: rejects invalid time range', () => {
  const service = createService();
  const { modal } = createModal(service);

  modal.title = 'Meeting';
  modal.startTime = '11:00';
  modal.endTime = '10:00';

  modal.onSubmit();

  assert.ok(modal.error());
  assert.equal(service.totalEvents(), 6);
});

test('Calendar modal: editing preserves event ID', () => {
  const service = createService();
  const event = service.events()[0];

  const { modal, closed } = createModal(service, {
    event
  });

  assert.equal(modal.isEdit, true);
  assert.equal(modal.title, event.title);

  modal.title = 'Updated Event';
  modal.onSubmit();

  assert.equal(service.totalEvents(), 6);
  assert.equal(
    service.events().find(e => e.id === event.id).title,
    'Updated Event'
  );

  assert.deepEqual(closed, [true]);
});

test('Calendar modal: cancelling preserves event', () => {
  const service = createService();
  const event = service.events()[0];

  const { modal, closed } = createModal(service, {
    event
  });

  modal.title = 'Unsaved Change';
  modal.onClose();

  assert.equal(service.events()[0].title, event.title);
  assert.deepEqual(closed, [undefined]);
});

test('Calendar modal: deletion requires confirmation', () => {
  const service = createService();
  const event = service.events()[0];

  const { modal } = createModal(service, { event });

  modal.deleteEvent();

  assert.equal(service.totalEvents(), 6);
});

test('Calendar modal: confirmed deletion removes event', () => {
  const service = createService();
  const event = service.events()[0];

  const { modal, closed } = createModal(service, {
    event
  });

  modal.confirmingDelete.set(true);
  modal.deleteEvent();

  assert.equal(service.totalEvents(), 5);
  assert.deepEqual(closed, [true]);
});

test('Calendar modal: cancelling deletion preserves event', () => {
  const service = createService();
  const event = service.events()[0];

  const { modal } = createModal(service, { event });

  modal.confirmingDelete.set(true);
  modal.confirmingDelete.set(false);
  modal.deleteEvent();

  assert.equal(service.totalEvents(), 6);
});
