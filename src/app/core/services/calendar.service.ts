import { Injectable, signal, computed } from '@angular/core';

export interface CalendarEvent {
  id: number;
  title: string;
  date: Date;
  colorClass: string;
  description?: string;
  startTime?: string;
  endTime?: string;
}

export type CalendarEventInput = Omit<CalendarEvent, 'id'>;

@Injectable({
  providedIn: 'root'
})
export class CalendarService {
  private readonly storageKey = 'dashstack-calendar-v1';

  readonly colors = [
    'bg-blue',
    'bg-orange',
    'bg-green',
    'bg-purple',
    'bg-red'
  ];

  private nextId = 7;

  private readonly eventsSignal = signal<CalendarEvent[]>(
    this.restoreEvents()
  );

  readonly events = this.eventsSignal.asReadonly();

  readonly totalEvents = computed(() => this.events().length);

  private defaultEvents(): CalendarEvent[] {
    const now = new Date();

    const entries = [
      { title: 'Product Review', day: 4, colorClass: 'bg-blue' },
      { title: 'Team Meeting', day: 4, colorClass: 'bg-orange' },
      { title: 'Design Sync', day: 12, colorClass: 'bg-purple' },
      { title: 'Client Call', day: 18, colorClass: 'bg-green' },
      { title: 'UI Kit Update', day: 22, colorClass: 'bg-red' },
      { title: 'Development', day: 26, colorClass: 'bg-blue' }
    ];

    return entries.map((entry, index) => ({
      id: index + 1,
      title: entry.title,
      date: new Date(
        now.getFullYear(),
        now.getMonth(),
        entry.day
      ),
      colorClass: entry.colorClass,
      description: '',
      startTime: '',
      endTime: ''
    }));
  }

  formatDate(date: Date): string {
    return [
      String(date.getFullYear()).padStart(4, '0'),
      String(date.getMonth() + 1).padStart(2, '0'),
      String(date.getDate()).padStart(2, '0')
    ].join('-');
  }

  parseDate(value: string): Date | null {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return null;
    }

    const [year, month, day] = value.split('-').map(Number);

    if (year < 1000 || year > 9999) return null;

    const date = new Date(year, month - 1, day);

    return this.formatDate(date) === value ? date : null;
  }

  private validTime(value: string): boolean {
    return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
  }

  private normalize(
    event: CalendarEventInput
  ): CalendarEventInput | null {
    if (
      !event ||
      typeof event.title !== 'string' ||
      !(event.date instanceof Date) ||
      !Number.isFinite(event.date.getTime()) ||
      event.date.getFullYear() < 1000 ||
      event.date.getFullYear() > 9999 ||
      !this.colors.includes(event.colorClass)
    ) {
      return null;
    }

    if (
      (event.description !== undefined &&
        typeof event.description !== 'string') ||
      (event.startTime !== undefined &&
        typeof event.startTime !== 'string') ||
      (event.endTime !== undefined &&
        typeof event.endTime !== 'string')
    ) {
      return null;
    }

    const title = event.title.trim();
    const description = (event.description ?? '').trim();
    const startTime = event.startTime ?? '';
    const endTime = event.endTime ?? '';

    if (!title || title.length > 120 ||
        description.length > 2000) {
      return null;
    }

    if (startTime && !this.validTime(startTime)) return null;
    if (endTime && !this.validTime(endTime)) return null;

    if (endTime && (!startTime || endTime <= startTime)) {
      return null;
    }

    return {
      title,
      date: new Date(
        event.date.getFullYear(),
        event.date.getMonth(),
        event.date.getDate()
      ),
      colorClass: event.colorClass,
      description,
      startTime,
      endTime
    };
  }

  addEvent(input: CalendarEventInput): CalendarEvent | null {
    const normalized = this.normalize(input);

    if (!normalized ||
        !Number.isSafeInteger(this.nextId) ||
        this.nextId >= Number.MAX_SAFE_INTEGER) {
      return null;
    }

    const event: CalendarEvent = {
      ...normalized,
      id: this.nextId++
    };

    this.eventsSignal.update(events => [...events, event]);
    this.persist();

    return event;
  }

  updateEvent(event: CalendarEvent): boolean {
    const normalized = this.normalize(event);

    if (
      !normalized ||
      !this.events().some(item => item.id === event.id)
    ) {
      return false;
    }

    this.eventsSignal.update(events =>
      events.map(item =>
        item.id === event.id
          ? { ...normalized, id: event.id }
          : item
      )
    );

    this.persist();

    return true;
  }

  deleteEvent(id: number): boolean {
    if (!this.events().some(event => event.id === id)) {
      return false;
    }

    this.eventsSignal.update(events =>
      events.filter(event => event.id !== id)
    );

    this.persist();

    return true;
  }

  eventsForDate(date: Date): CalendarEvent[] {
    const key = this.formatDate(date);

    return this.events()
      .filter(event => this.formatDate(event.date) === key)
      .sort((a, b) =>
        (a.startTime || '').localeCompare(b.startTime || '') ||
        a.title.localeCompare(b.title) ||
        a.id - b.id
      );
  }

  private persist(): void {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify({
        nextId: this.nextId,
        events: this.events().map(event => ({
          ...event,
          date: this.formatDate(event.date)
        }))
      }));
    } catch {
      // Storage unavailable; retain the current in-memory events.
    }
  }

  private restoreEvents(): CalendarEvent[] {
    try {
      const raw = localStorage.getItem(this.storageKey);

      if (!raw) return this.defaultEvents();

      const data = JSON.parse(raw);

      if (!Array.isArray(data.events)) {
        return this.defaultEvents();
      }

      const restored: CalendarEvent[] = [];
      const ids = new Set<number>();

      for (const item of data.events) {
        if (
          !item ||
          !Number.isSafeInteger(item.id) ||
          item.id < 1 ||
          item.id >= Number.MAX_SAFE_INTEGER ||
          ids.has(item.id) ||
          typeof item.date !== 'string'
        ) {
          return this.defaultEvents();
        }

        const date = this.parseDate(item.date);

        if (!date) return this.defaultEvents();

        const normalized = this.normalize({
          ...item,
          date
        });

        if (!normalized) return this.defaultEvents();

        ids.add(item.id);

        restored.push({
          ...normalized,
          id: item.id
        });
      }

      this.nextId = restored.reduce(
        (next, event) => Math.max(next, event.id + 1),
        7
      );

      if (
        Number.isSafeInteger(data.nextId) &&
        data.nextId >= this.nextId
      ) {
        this.nextId = data.nextId;
      }

      return restored;

    } catch {
      return this.defaultEvents();
    }
  }
}
