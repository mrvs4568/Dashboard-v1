import {
  Component,
  signal,
  computed,
  inject,
  ChangeDetectionStrategy
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';

import {
  CalendarService,
  CalendarEvent
} from '../../core/services/calendar.service';

import {
  AddEventModalComponent
} from '../../shared/components/add-event-modal/add-event-modal.component';

type CalendarView = 'month' | 'week' | 'day';

interface Day {
  date: Date;
  isCurrentMonth: boolean;
  isToday: boolean;
  events: CalendarEvent[];
}

@Component({
  selector: 'app-calendar',
  standalone: true,
  imports: [
    CommonModule,
    MatButtonModule,
    MatIconModule,
    MatDialogModule
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="calendar-container">
      <div class="header-section">
        <div>
          <h1 class="page-title">Calendar</h1>
          <p class="page-subtitle">
            Add or manage events and schedules.
          </p>
        </div>

        <button mat-flat-button
          color="primary"
          class="add-event-btn"
          (click)="addEvent()">
          <mat-icon>add</mat-icon>
          Add Event
        </button>
      </div>

      <div class="calendar-card">
        <div class="calendar-header">
          <div class="month-title">
            {{ periodTitle() }}
          </div>

          <div class="calendar-controls">
            <div class="view-switcher"
              role="group"
              aria-label="Calendar view">

              @for (mode of viewOptions; track mode) {
                <button type="button"
                  [class.active]="viewMode() === mode"
                  [attr.aria-pressed]="viewMode() === mode"
                  (click)="setView(mode)">
                  {{ mode | titlecase }}
                </button>
              }
            </div>

            <div class="navigation-controls">
              <button mat-stroked-button
                (click)="goToToday()">
                Today
              </button>

              <button mat-icon-button
                aria-label="Previous period"
                (click)="navigate(-1)">
                <mat-icon>chevron_left</mat-icon>
              </button>

              <button mat-icon-button
                aria-label="Next period"
                (click)="navigate(1)">
                <mat-icon>chevron_right</mat-icon>
              </button>
            </div>
          </div>
        </div>

        @if (viewMode() === 'month') {
          <div class="calendar-grid">
            @for (weekday of weekdays; track weekday) {
              <div class="weekday-header">
                {{ weekday }}
              </div>
            }

            @for (day of calendarDays(); track day.date.getTime()) {
              <div class="calendar-cell"
                [class.not-current-month]="!day.isCurrentMonth"
                [class.selected-day]="isSelectedDay(day.date)">

                <button type="button"
                  class="day-number"
                  [class.today]="day.isToday"
                  [attr.aria-label]="day.date | date:'fullDate'"
                  [attr.aria-pressed]="isSelectedDay(day.date)"
                  (click)="selectDay(day.date)">
                  {{ day.date.getDate() }}
                </button>

                <div class="events-container">
                  @for (event of day.events; track event.id) {
                    <button type="button"
                      class="event-capsule"
                      [ngClass]="event.colorClass"
                      [title]="event.title"
                      (click)="editEvent(event)">

                      @if (event.startTime) {
                        <span>{{ event.startTime }} </span>
                      }

                      {{ event.title }}
                    </button>
                  }
                </div>
              </div>
            }
          </div>
        } @else {
          <div class="schedule-grid"
            [class.day-view]="viewMode() === 'day'">

            @for (day of visibleDays(); track day.date.getTime()) {
              <section class="schedule-day">
                <div class="schedule-heading">
                  <div>
                    <span>{{ day.date | date:'EEEE' }}</span>

                    <strong [class.today-text]="day.isToday">
                      {{ day.date | date:'d MMM' }}
                    </strong>
                  </div>

                  <button mat-icon-button
                    aria-label="Add event for this date"
                    (click)="addEvent(day.date)">
                    <mat-icon>add</mat-icon>
                  </button>
                </div>

                @for (event of day.events; track event.id) {
                  <button type="button"
                    class="schedule-event event-capsule"
                    [ngClass]="event.colorClass"
                    (click)="editEvent(event)">

                    <strong>{{ event.title }}</strong>

                    <span>
                      {{ event.startTime || 'All day' }}

                      @if (event.endTime) {
                        – {{ event.endTime }}
                      }
                    </span>

                    @if (event.description) {
                      <small>{{ event.description }}</small>
                    }
                  </button>
                } @empty {
                  <p class="empty-day">
                    No events scheduled
                  </p>
                }
              </section>
            }
          </div>
        }

        @if (viewMode() === 'month') {
          <section class="agenda-panel">
            <div class="agenda-heading">
              <div>
                <h3>
                  {{ selectedDate() | date:'EEEE, d MMMM y' }}
                </h3>

                <p>
                  {{ selectedEvents().length }} scheduled events
                </p>
              </div>

              <button mat-stroked-button
                (click)="addEvent(selectedDate())">
                <mat-icon>add</mat-icon>
                Add Event
              </button>
            </div>

            @for (event of selectedEvents(); track event.id) {
              <button type="button"
                class="agenda-event event-capsule"
                [ngClass]="event.colorClass"
                (click)="editEvent(event)">

                <strong>{{ event.title }}</strong>

                <span>
                  {{ event.startTime || 'All day' }}

                  @if (event.endTime) {
                    – {{ event.endTime }}
                  }
                </span>

                @if (event.description) {
                  <small>{{ event.description }}</small>
                }
              </button>
            } @empty {
              <p class="empty-day">
                No events for this date.
              </p>
            }
          </section>
        }
      </div>
    </div>
  `,
  styles: [`
    :host {
      display: block;
      min-width: 0;
    }

    * {
      box-sizing: border-box;
    }

    .calendar-container {
      display: flex;
      flex-direction: column;
      gap: 24px;
      max-width: 1400px;
      margin: 0 auto;
      min-width: 0;
    }

    .header-section {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 16px;
    }

    .page-title {
      font-size: 32px;
      font-weight: 800;
      letter-spacing: -.04em;
      margin: 0 0 4px;
      color: var(--text-main);
      background: linear-gradient(
        135deg, var(--text-main), var(--primary)
      );
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }

    .page-subtitle {
      margin: 0;
      font-size: 15px;
      color: var(--text-muted);
    }

    .add-event-btn {
      min-height: 48px;
      border-radius: 12px;
      padding: 0 24px;
      font-weight: 600;
      background: linear-gradient(
        135deg, var(--primary), #8b5cf6
      ) !important;
      color: white !important;
    }

    .calendar-card {
      min-width: 0;
      padding: 24px;
      border-radius: 24px;
      border: 1px solid var(--border-color);
      background: var(--surface);
      box-shadow: var(--shadow-sm);
    }

    .calendar-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
      margin-bottom: 24px;
      padding: 12px 16px;
      border: 1px solid var(--border-color);
      border-radius: 14px;
      background: var(--surface);
    }

    .month-title {
      font-size: 20px;
      font-weight: 700;
      color: var(--text-main);
    }

    .calendar-controls,
    .navigation-controls {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
    }

    .view-switcher {
      display: flex;
      padding: 4px;
      gap: 3px;
      border: 1px solid var(--border-color);
      border-radius: 10px;
      background: var(--bg-color);
    }

    .view-switcher button {
      padding: 8px 12px;
      border: 0;
      border-radius: 7px;
      background: transparent;
      color: var(--text-main);
      font: inherit;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
    }

    .view-switcher button.active {
      color: white;
      background: var(--primary);
    }

    .calendar-grid {
      display: grid;
      grid-template-columns: repeat(7, minmax(0, 1fr));
      gap: 1px;
      background: var(--border-color);
      border: 1px solid var(--border-color);
      border-radius: 14px;
      overflow: hidden;
    }

    .weekday-header {
      padding: 16px 4px;
      text-align: center;
      font-size: 12px;
      font-weight: 700;
      text-transform: uppercase;
      color: var(--text-muted);
      background: var(--bg-color);
    }

    .calendar-cell {
      min-width: 0;
      min-height: 124px;
      display: flex;
      flex-direction: column;
      gap: 6px;
      padding: 10px;
      background: var(--surface);
    }

    .calendar-cell.not-current-month {
      background: var(--bg-color);
    }

    .not-current-month .day-number {
      opacity: .55;
    }

    .calendar-cell.selected-day {
      box-shadow: inset 0 0 0 2px var(--primary);
    }

    .day-number {
      display: grid;
      place-items: center;
      width: 32px;
      height: 32px;
      border: 0;
      border-radius: 50%;
      background: transparent;
      color: var(--text-main);
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
    }

    .day-number.today {
      background: var(--primary);
      color: white;
      opacity: 1;
    }

    .events-container {
      display: flex;
      flex-direction: column;
      gap: 6px;
      min-width: 0;
    }

    .event-capsule {
      width: 100%;
      min-width: 0;
      padding: 6px 8px;
      border: 1px solid transparent;
      border-radius: 7px;
      font: inherit;
      font-size: 12px;
      font-weight: 600;
      text-align: left;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      cursor: pointer;
    }

    .event-capsule:hover {
      filter: brightness(1.1);
    }

    .event-capsule.bg-blue {
      background: rgba(72,128,255,.12);
      color: #4880ff;
      border-color: rgba(72,128,255,.25);
    }

    .event-capsule.bg-orange {
      background: rgba(255,143,107,.12);
      color: #d97706;
      border-color: rgba(255,143,107,.25);
    }

    .event-capsule.bg-green {
      background: rgba(16,185,129,.12);
      color: #059669;
      border-color: rgba(16,185,129,.25);
    }

    .event-capsule.bg-purple {
      background: rgba(139,92,246,.12);
      color: #8b5cf6;
      border-color: rgba(139,92,246,.25);
    }

    .event-capsule.bg-red {
      background: rgba(225,29,72,.12);
      color: #e11d48;
      border-color: rgba(225,29,72,.25);
    }

    .schedule-grid {
      display: grid;
      grid-template-columns: repeat(7, minmax(0, 1fr));
      gap: 12px;
    }

    .schedule-grid.day-view {
      grid-template-columns: 1fr;
    }

    .schedule-day {
      min-width: 0;
      min-height: 200px;
      padding: 12px;
      border: 1px solid var(--border-color);
      border-radius: 12px;
      background: var(--surface);
    }

    .schedule-heading,
    .agenda-heading {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 16px;
    }

    .schedule-heading strong {
      display: block;
      color: var(--text-main);
      margin-top: 4px;
    }

    .schedule-heading span,
    .agenda-heading p {
      font-size: 13px;
      color: var(--text-muted);
    }

    .today-text {
      color: var(--primary) !important;
    }

    .schedule-event,
    .agenda-event {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 6px;
      margin-bottom: 8px;
      padding: 12px;
      white-space: normal;
      overflow-wrap: anywhere;
    }

    .schedule-event span,
    .agenda-event span,
    .schedule-event small,
    .agenda-event small {
      font-size: 12px;
    }

    .empty-day {
      margin: 0;
      padding: 12px 0;
      color: var(--text-muted);
      font-size: 13px;
    }

    .agenda-panel {
      margin-top: 24px;
      padding: 16px;
      border: 1px solid var(--border-color);
      border-radius: 14px;
    }

    .agenda-heading h3 {
      margin: 0 0 4px;
      color: var(--text-main);
      font-size: 16px;
    }

    .agenda-heading p {
      margin: 0;
    }

    button:focus-visible {
      outline: 2px solid var(--primary);
      outline-offset: 2px;
    }

    @media (max-width: 1400px) {
      .schedule-grid {
        grid-template-columns: repeat(4, minmax(0, 1fr));
      }
    }

    @media (max-width: 1100px) {
      .schedule-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }

      .calendar-cell {
        padding: 6px;
      }
    }

    @media (max-width: 640px) {
      .calendar-container {
        gap: 16px;
      }

      .header-section {
        flex-direction: column;
        align-items: stretch;
      }

      .calendar-card {
        padding: 10px;
        border-radius: 12px;
      }

      .calendar-header {
        padding: 10px;
        margin-bottom: 12px;
      }

      .calendar-controls,
      .view-switcher {
        width: 100%;
        min-width: 0;
      }

      .view-switcher button {
        flex: 1;
        padding: 8px 4px;
      }

      .navigation-controls {
        justify-content: space-between;
        width: 100%;
      }

      .month-title {
        font-size: 18px;
      }

      .weekday-header {
        padding: 8px 0;
        font-size: 10px;
      }

      .calendar-cell {
        min-height: 68px;
        padding: 3px;
        gap: 2px;
      }

      .day-number {
        width: 26px;
        height: 26px;
        font-size: 12px;
        margin: 0 auto;
      }

      .calendar-grid .event-capsule {
        padding: 3px;
        font-size: 9px;
        border-radius: 4px;
      }

      .schedule-grid {
        grid-template-columns: 1fr;
      }

      .schedule-day {
        min-height: 100px;
      }

      .agenda-panel {
        padding: 10px;
      }

      .agenda-heading {
        flex-wrap: wrap;
      }
    }
  `]
})
export class CalendarComponent {
  private readonly dialog = inject(MatDialog);
  private readonly calendarService = inject(CalendarService);

  readonly weekdays = [
    'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'
  ];

  readonly viewOptions: CalendarView[] = [
    'month', 'week', 'day'
  ];

  readonly viewMode = signal<CalendarView>('month');

  readonly currentDate = signal(new Date());

  readonly selectedDate = signal(
    new Date(this.currentDate())
  );

  readonly currentMonthName = computed(() =>
    this.currentDate().toLocaleString(
      'en-US', { month: 'long' }
    )
  );

  readonly currentYear = computed(() =>
    this.currentDate().getFullYear()
  );

  readonly selectedEvents = computed(() =>
    this.calendarService.eventsForDate(
      this.selectedDate()
    )
  );

  private makeDay(date: Date): Day {
    return {
      date,
      isCurrentMonth:
        date.getMonth() === this.currentDate().getMonth() &&
        date.getFullYear() === this.currentDate().getFullYear(),
      isToday:
        date.toDateString() === new Date().toDateString(),
      events: this.calendarService.eventsForDate(date)
    };
  }

  private addDays(date: Date, count: number): Date {
    return new Date(
      date.getFullYear(),
      date.getMonth(),
      date.getDate() + count
    );
  }

  readonly calendarDays = computed(() => {
    const current = this.currentDate();

    const first = new Date(
      current.getFullYear(),
      current.getMonth(),
      1
    );

    const start = this.addDays(
      first, -first.getDay()
    );

    return Array.from(
      { length: 42 },
      (_, index) =>
        this.makeDay(this.addDays(start, index))
    );
  });

  readonly visibleDays = computed(() => {
    const current = this.currentDate();

    if (this.viewMode() === 'day') {
      return [this.makeDay(current)];
    }

    if (this.viewMode() === 'month') {
      return this.calendarDays();
    }

    const start = this.addDays(
      current, -current.getDay()
    );

    return Array.from(
      { length: 7 },
      (_, index) =>
        this.makeDay(this.addDays(start, index))
    );
  });

  readonly periodTitle = computed(() => {
    const mode = this.viewMode();

    if (mode === 'month') {
      return this.currentMonthName() +
        ' ' + this.currentYear();
    }

    if (mode === 'day') {
      return this.currentDate().toLocaleDateString(
        'en-GB',
        {
          day: 'numeric',
          month: 'long',
          year: 'numeric'
        }
      );
    }

    const days = this.visibleDays();

    const format = (date: Date) =>
      date.toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      });

    return format(days[0].date) +
      ' – ' + format(days[6].date);
  });

  setView(mode: CalendarView): void {
    if (!this.viewOptions.includes(mode)) return;

    this.viewMode.set(mode);

    this.currentDate.set(
      new Date(this.selectedDate())
    );
  }

  selectDay(date: Date): void {
    if (!Number.isFinite(date.getTime())) return;

    if (
      date.getFullYear() < 1000 ||
      date.getFullYear() > 9999
    ) return;

    this.selectedDate.set(new Date(date));
    this.currentDate.set(new Date(date));
  }

  isSelectedDay(date: Date): boolean {
    return this.calendarService.formatDate(date) ===
      this.calendarService.formatDate(this.selectedDate());
  }

  navigate(direction: number): void {
    if (direction !== -1 && direction !== 1) return;

    const current = this.currentDate();

    const next = this.viewMode() === 'month'
      ? new Date(
          current.getFullYear(),
          current.getMonth() + direction,
          1
        )
      : this.addDays(
          current,
          direction * (this.viewMode() === 'week' ? 7 : 1)
        );

    this.selectDay(next);
  }

  previousMonth(): void {
    this.selectDay(new Date(
      this.currentDate().getFullYear(),
      this.currentDate().getMonth() - 1,
      1
    ));
  }

  nextMonth(): void {
    this.selectDay(new Date(
      this.currentDate().getFullYear(),
      this.currentDate().getMonth() + 1,
      1
    ));
  }

  goToToday(): void {
    this.selectDay(new Date());
  }

  addEvent(date: Date = this.selectedDate()): void {
    this.dialog.open(AddEventModalComponent, {
      width: '480px',
      maxWidth: 'calc(100vw - 24px)',
      maxHeight: '90dvh',
      panelClass: 'add-event-dialog',
      ariaLabel: 'Add calendar event',
      data: { date: new Date(date) }
    });
  }

  editEvent(event: CalendarEvent): void {
    this.dialog.open(AddEventModalComponent, {
      width: '480px',
      maxWidth: 'calc(100vw - 24px)',
      maxHeight: '90dvh',
      panelClass: 'add-event-dialog',
      ariaLabel: 'Edit calendar event',
      data: { event }
    });
  }
}
