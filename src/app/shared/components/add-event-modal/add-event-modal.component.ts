import {
  Component,
  inject,
  signal,
  ChangeDetectionStrategy
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import {
  MAT_DIALOG_DATA,
  MatDialogRef,
  MatDialogModule
} from '@angular/material/dialog';

import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';

import {
  CalendarService,
  CalendarEvent
} from '../../../core/services/calendar.service';

export interface EventDialogData {
  date?: Date;
  event?: CalendarEvent;
}

@Component({
  selector: 'app-add-event-modal',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatDialogModule,
    MatIconModule,
    MatButtonModule
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="event-dialog">
      <header class="dialog-header">
        <div class="header-icon">
          <mat-icon>{{ isEdit ? 'edit_calendar' : 'event_note' }}</mat-icon>
        </div>

        <div class="heading">
          <h2>{{ isEdit ? 'Edit Event' : 'New Event' }}</h2>
          <p>{{ isEdit ? 'Update your schedule' : 'Schedule a new activity' }}</p>
        </div>

        <button mat-icon-button
          aria-label="Close dialog"
          (click)="onClose()">
          <mat-icon>close</mat-icon>
        </button>
      </header>

      <form (ngSubmit)="onSubmit()">
        <div class="dialog-body">
          <label for="event-title">Event title</label>

          <input id="event-title"
            name="title"
            [(ngModel)]="title"
            maxlength="120"
            placeholder="e.g., Design Sync"
            required>

          <label for="event-date">Date</label>

          <input id="event-date"
            name="date"
            type="date"
            [(ngModel)]="date"
            required>

          <div class="time-grid">
            <div class="field">
              <label for="start-time">Start time</label>
              <input id="start-time"
                name="startTime"
                type="time"
                [(ngModel)]="startTime">
            </div>

            <div class="field">
              <label for="end-time">End time</label>
              <input id="end-time"
                name="endTime"
                type="time"
                [(ngModel)]="endTime">
            </div>
          </div>

          <p class="field-hint">
            Leave both times empty for an all-day event.
          </p>

          <label for="event-description">Description</label>

          <textarea id="event-description"
            name="description"
            [(ngModel)]="description"
            maxlength="2000"
            rows="3"
            placeholder="Add event details..."></textarea>

          <label>Event color</label>

          <div class="color-options">
            @for (color of colorOptions; track color.value) {
              <button type="button"
                class="color-swatch"
                [style.background]="color.hex"
                [class.selected]="colorClass === color.value"
                [attr.aria-label]="color.name"
                [attr.aria-pressed]="colorClass === color.value"
                [title]="color.name"
                (click)="colorClass = color.value">

                @if (colorClass === color.value) {
                  <mat-icon>check</mat-icon>
                }
              </button>
            }
          </div>

          @if (error()) {
            <p class="error-message" role="alert">
              {{ error() }}
            </p>
          }

          @if (confirmingDelete()) {
            <div class="delete-confirmation">
              <strong>Delete this event?</strong>
              <p>This action cannot be undone.</p>

              <div class="confirm-actions">
                <button type="button"
                  mat-stroked-button
                  (click)="confirmingDelete.set(false)">
                  Keep Event
                </button>

                <button type="button"
                  class="danger-btn"
                  (click)="deleteEvent()">
                  Confirm Delete
                </button>
              </div>
            </div>
          }
        </div>

        <footer class="dialog-footer">
          @if (isEdit && !confirmingDelete()) {
            <button type="button"
              class="delete-btn"
              (click)="confirmingDelete.set(true)">
              <mat-icon>delete_outline</mat-icon>
              Delete
            </button>
          }

          <div class="save-actions">
            <button type="button"
              mat-stroked-button
              (click)="onClose()">
              Cancel
            </button>

            <button type="submit"
              mat-flat-button
              color="primary"
              [disabled]="confirmingDelete()">
              {{ isEdit ? 'Save Changes' : 'Add Event' }}
            </button>
          </div>
        </footer>
      </form>
    </div>
  `,
  styles: [`
    :host {
      display: block;
      color: var(--text-main);
      background: var(--surface);
    }

    .event-dialog {
      width: 100%;
      max-height: 90dvh;
      overflow-y: auto;
    }

    .dialog-header {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 20px;
      border-bottom: 1px solid var(--border-color);
    }

    .header-icon {
      width: 46px;
      height: 46px;
      display: grid;
      place-items: center;
      border-radius: 12px;
      color: var(--primary);
      background: rgba(72,128,255,.12);
      flex-shrink: 0;
    }

    .heading {
      flex: 1;
      min-width: 0;
    }

    h2 {
      font-size: 21px;
      font-weight: 700;
      margin: 0 0 4px;
    }

    .heading p {
      font-size: 13px;
      color: var(--text-muted);
      margin: 0;
    }

    .dialog-body {
      display: flex;
      flex-direction: column;
      gap: 10px;
      padding: 20px;
    }

    label {
      font-size: 13px;
      font-weight: 600;
    }

    input, textarea {
      width: 100%;
      min-width: 0;
      box-sizing: border-box;
      padding: 12px;
      border: 1px solid var(--border-color);
      border-radius: 9px;
      background: var(--bg-color);
      color: var(--text-main);
      font: inherit;
      font-size: 14px;
    }

    input:focus, textarea:focus {
      outline: 2px solid var(--primary);
      outline-offset: 1px;
    }

    textarea {
      resize: vertical;
    }

    .time-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
    }

    .field {
      display: flex;
      flex-direction: column;
      gap: 8px;
      min-width: 0;
    }

    .field-hint {
      margin: 0 0 6px;
      color: var(--text-muted);
      font-size: 12px;
    }

    .color-options {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      padding: 6px 0;
    }

    .color-swatch {
      width: 36px;
      height: 36px;
      display: grid;
      place-items: center;
      border-radius: 10px;
      border: 0;
      color: white;
      cursor: pointer;
    }

    .color-swatch.selected {
      outline: 2px solid var(--primary);
      outline-offset: 3px;
    }

    .dialog-footer {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      padding: 16px 20px;
      border-top: 1px solid var(--border-color);
      background: var(--surface);
    }

    .save-actions, .confirm-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }

    .save-actions {
      margin-left: auto;
    }

    .delete-btn {
      display: flex;
      align-items: center;
      gap: 4px;
      color: #ef4444;
      border: 0;
      background: transparent;
      cursor: pointer;
    }

    .error-message, .delete-confirmation {
      padding: 12px;
      border-radius: 8px;
      background: rgba(239,68,68,.10);
      color: #ef4444;
      font-size: 13px;
    }

    .delete-confirmation p {
      margin: 8px 0 12px;
    }

    .danger-btn {
      border: 0;
      padding: 10px 14px;
      border-radius: 8px;
      background: #dc2626;
      color: white;
      cursor: pointer;
    }

    @media (max-width: 380px) {
      .dialog-header, .dialog-body {
        padding: 14px;
      }

      .time-grid {
        grid-template-columns: 1fr;
      }

      .dialog-footer {
        padding: 12px;
      }
    }
  `]
})
export class AddEventModalComponent {
  private readonly calendarService = inject(CalendarService);

  private readonly dialogRef = inject(
    MatDialogRef<AddEventModalComponent>
  );

  readonly data = inject(
    MAT_DIALOG_DATA,
    { optional: true }
  ) as EventDialogData | null;

  readonly isEdit = !!this.data?.event;

  readonly error = signal('');
  readonly confirmingDelete = signal(false);

  readonly colorOptions = [
    { value: 'bg-blue', hex: '#4880FF', name: 'Blue' },
    { value: 'bg-orange', hex: '#FF8F6B', name: 'Orange' },
    { value: 'bg-purple', hex: '#8B5CF6', name: 'Purple' },
    { value: 'bg-green', hex: '#10B981', name: 'Green' },
    { value: 'bg-red', hex: '#E11D48', name: 'Red' }
  ];

  title = this.data?.event?.title || '';

  date = this.calendarService.formatDate(
    this.data?.event?.date ||
    this.data?.date ||
    new Date()
  );

  description = this.data?.event?.description || '';
  startTime = this.data?.event?.startTime || '';
  endTime = this.data?.event?.endTime || '';
  colorClass = this.data?.event?.colorClass || 'bg-blue';

  onClose(): void {
    this.dialogRef.close();
  }

  onSubmit(): void {
    if (this.confirmingDelete()) return;

    this.error.set('');

    const date = this.calendarService.parseDate(this.date);

    if (!date) {
      this.error.set('Select a valid event date.');
      return;
    }

    if (!this.title.trim() || this.title.trim().length > 120) {
      this.error.set('Enter a valid event title.');
      return;
    }

    if (this.endTime &&
        (!this.startTime || this.endTime <= this.startTime)) {
      this.error.set('End time must be later than start time.');
      return;
    }

    const input = {
      title: this.title,
      date,
      description: this.description,
      startTime: this.startTime,
      endTime: this.endTime,
      colorClass: this.colorClass
    };

    const saved = this.data?.event
      ? this.calendarService.updateEvent({
          ...input,
          id: this.data.event.id
        })
      : this.calendarService.addEvent(input);

    if (!saved) {
      this.error.set('Unable to save. Check the event information.');
      return;
    }

    this.dialogRef.close(true);
  }

  deleteEvent(): void {
    if (!this.confirmingDelete() || !this.data?.event) {
      return;
    }

    if (this.calendarService.deleteEvent(this.data.event.id)) {
      this.dialogRef.close(true);
    } else {
      this.error.set('Event is no longer available.');
      this.confirmingDelete.set(false);
    }
  }
}
