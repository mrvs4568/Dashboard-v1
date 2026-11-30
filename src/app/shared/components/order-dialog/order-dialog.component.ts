import {
  Component,
  inject,
  signal,
  ChangeDetectionStrategy
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  MAT_DIALOG_DATA,
  MatDialogRef,
  MatDialogModule
} from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { OrderService, Order } from '../../../core/order.service';

export interface OrderDialogData {
  mode: 'add' | 'edit' | 'view' | 'delete';
  order?: Order;
  count?: number;
}

export type OrderDialogResult = Omit<Order, 'id'>;

@Component({
  selector: 'app-order-dialog',
  standalone: true,
  imports: [
    FormsModule,
    MatDialogModule,
    MatIconModule
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="dialog-shell">
      <header class="dialog-header">
        <div class="heading">
          <div class="header-icon">
            <mat-icon>{{ headerIcon }}</mat-icon>
          </div>

          <div>
            <h2 mat-dialog-title>{{ title }}</h2>
            <p>Order management</p>
          </div>
        </div>

        <button type="button"
                class="close-button"
                aria-label="Close dialog"
                (click)="cancel()">
          <mat-icon>close</mat-icon>
        </button>
      </header>

      @if (data.mode === 'delete') {
        <mat-dialog-content>
          <p class="delete-message">
            @if (data.order) {
              Delete order
              <strong>{{ data.order.id }}</strong>
              for {{ data.order.name }}?
            } @else {
              Delete {{ data.count || 0 }} selected orders?
            }
          </p>
          <p class="muted">
            This action cannot be undone.
          </p>
        </mat-dialog-content>

        <mat-dialog-actions align="end">
          <button type="button"
                  class="secondary"
                  (click)="cancel()">
            Cancel
          </button>

          <button type="button"
                  class="danger"
                  (click)="confirmDelete()">
            Delete
          </button>
        </mat-dialog-actions>

      } @else if (data.mode === 'view') {
        <mat-dialog-content>
          @if (data.order; as order) {
            <div class="details-grid">
              <div class="detail">
                <span>Order ID</span>
                <strong>{{ order.id }}</strong>
              </div>

              <div class="detail">
                <span>Customer Name</span>
                <strong>{{ order.name }}</strong>
              </div>

              <div class="detail full-width">
                <span>Address</span>
                <strong>{{ order.address }}</strong>
              </div>

              <div class="detail">
                <span>Order Date</span>
                <strong>{{ order.date }}</strong>
              </div>

              <div class="detail">
                <span>Order Type</span>
                <strong>{{ order.type }}</strong>
              </div>

              <div class="detail full-width">
                <span>Status</span>
                <strong>{{ order.status }}</strong>
              </div>
            </div>
          }
        </mat-dialog-content>

        <mat-dialog-actions align="end">
          <button type="button"
                  class="primary"
                  (click)="cancel()">
            Close
          </button>
        </mat-dialog-actions>

      } @else {
        <form (ngSubmit)="save()">
          <mat-dialog-content>
            <div class="form-grid">
              <label class="full-width">
                Customer Name
                <input name="customerName"
                       required
                       maxlength="120"
                       [(ngModel)]="name"
                       placeholder="Enter customer name">
              </label>

              <label class="full-width">
                Address
                <textarea name="address"
                          rows="3"
                          required
                          maxlength="250"
                          [(ngModel)]="address"
                          placeholder="Enter customer address">
                </textarea>
              </label>

              <label>
                Order Date
                <input type="date"
                       name="orderDate"
                       required
                       [(ngModel)]="date">
              </label>

              <label>
                Order Status
                <select name="status"
                        [(ngModel)]="status">
                  @for (option of statuses; track option) {
                    <option [value]="option">
                      {{ option }}
                    </option>
                  }
                </select>
              </label>

              <label class="full-width">
                Order Type
                <select name="orderType"
                        [(ngModel)]="type">
                  @for (option of types; track option) {
                    <option [value]="option">
                      {{ option }}
                    </option>
                  }
                </select>
              </label>
            </div>

            @if (error()) {
              <p class="error-message" role="alert">
                {{ error() }}
              </p>
            }
          </mat-dialog-content>

          <mat-dialog-actions align="end">
            <button type="button"
                    class="secondary"
                    (click)="cancel()">
              Cancel
            </button>

            <button type="submit" class="primary">
              {{ data.mode === 'edit'
                 ? 'Save Changes'
                 : 'Add Order' }}
            </button>
          </mat-dialog-actions>
        </form>
      }
    </div>
  `,
  styles: [`
    :host {
      display: block;
      background: var(--surface);
      color: var(--text-main);
      max-height: 85dvh;
      overflow: hidden;
    }

    .dialog-shell {
      display: flex;
      flex-direction: column;
      max-height: 85dvh;
      overflow: hidden;
    }

    .dialog-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 24px;
      border-bottom: 1px solid var(--border-color);
      flex-shrink: 0;
    }

    .heading {
      display: flex;
      align-items: center;
      gap: 14px;
      min-width: 0;
    }

    .header-icon {
      width: 44px;
      height: 44px;
      border-radius: 12px;
      background: rgba(72,128,255,.12);
      color: var(--primary);
      display: grid;
      place-items: center;
      flex-shrink: 0;
    }

    h2[mat-dialog-title] {
      padding: 0;
      margin: 0;
      font-size: 21px;
      font-weight: 800;
      color: var(--text-main);
      line-height: 1.4;
    }

    .heading p {
      margin: 4px 0 0;
      font-size: 12px;
      color: var(--text-muted);
    }

    .close-button {
      display: grid;
      place-items: center;
      width: 36px;
      height: 36px;
      border-radius: 10px;
      border: 1px solid var(--border-color);
      background: var(--bg-color);
      color: var(--text-main);
      cursor: pointer;
      flex-shrink: 0;
    }

    form {
      display: flex;
      flex-direction: column;
      min-height: 0;
      overflow: hidden;
    }

    mat-dialog-content {
      padding: 24px !important;
      color: var(--text-main);
      max-height: none;
      min-height: 0;
      overflow-y: auto;
      flex: 1 1 auto;
    }

    .form-grid,
    .details-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 18px;
    }

    .full-width {
      grid-column: 1 / -1;
    }

    label {
      display: flex;
      flex-direction: column;
      gap: 8px;
      font-size: 13px;
      font-weight: 700;
      min-width: 0;
    }

    input, textarea, select {
      box-sizing: border-box;
      width: 100%;
      min-width: 0;
      border: 1px solid var(--border-color);
      border-radius: 10px;
      background: var(--bg-color);
      color: var(--text-main);
      font: inherit;
      font-weight: 500;
      padding: 12px;
      outline: none;
    }

    textarea {
      resize: vertical;
      min-height: 80px;
    }

    input:focus,
    textarea:focus,
    select:focus {
      border-color: var(--primary);
      box-shadow: 0 0 0 3px rgba(72,128,255,.12);
    }

    .detail {
      display: flex;
      flex-direction: column;
      gap: 8px;
      background: var(--bg-color);
      border-radius: 12px;
      padding: 16px;
      min-width: 0;
    }

    .detail span,
    .muted {
      color: var(--text-muted);
      font-size: 13px;
    }

    .detail strong {
      font-size: 14px;
      overflow-wrap: anywhere;
    }

    .delete-message {
      font-size: 16px;
      line-height: 1.6;
    }

    mat-dialog-actions {
      flex-shrink: 0;
      gap: 10px;
      padding: 16px 24px !important;
      border-top: 1px solid var(--border-color);
      background: var(--surface);
    }

    mat-dialog-actions button {
      min-height: 44px;
      padding: 0 20px;
      border-radius: 10px;
      font-size: 13px;
      font-weight: 700;
      cursor: pointer;
    }

    .secondary {
      background: var(--surface);
      color: var(--text-main);
      border: 1px solid var(--border-color);
    }

    .primary {
      background: #4880ff;
      color: white;
      border: none;
    }

    .danger {
      background: #dc2626;
      color: white;
      border: none;
    }

    .error-message {
      color: #ef4444;
      font-size: 13px;
      font-weight: 600;
      margin-bottom: 0;
    }

    @media (max-width: 600px) {
      .form-grid,
      .details-grid {
        grid-template-columns: minmax(0, 1fr);
      }

      .dialog-header,
      mat-dialog-content,
      mat-dialog-actions {
        padding: 16px !important;
      }

      h2[mat-dialog-title] {
        font-size: 18px;
      }
    }
  `]
})
export class OrderDialogComponent {
  readonly data = inject<OrderDialogData>(MAT_DIALOG_DATA);

  private readonly dialogRef = inject(
    MatDialogRef<OrderDialogComponent>
  );

  private readonly orderService = inject(OrderService);

  readonly statuses = this.orderService.statuses;
  readonly types = this.orderService.types;

  readonly error = signal('');

  name = this.data.order?.name || '';
  address = this.data.order?.address || '';
  date = this.toDateInput(
    this.data.order?.date || new Date()
  );

  type = this.data.order?.type || 'Electronics';

  status: Order['status'] =
    this.data.order?.status || 'Processing';

  get title(): string {
    switch (this.data.mode) {
      case 'edit': return 'Edit Order';
      case 'view': return 'Order Details';
      case 'delete': return 'Delete Order?';
      default: return 'Add New Order';
    }
  }

  get headerIcon(): string {
    switch (this.data.mode) {
      case 'edit': return 'edit';
      case 'view': return 'receipt_long';
      case 'delete': return 'delete_outline';
      default: return 'add_shopping_cart';
    }
  }

  private toDateInput(value: string | Date): string {
    const date = new Date(value);

    if (!Number.isFinite(date.getTime())) {
      return '';
    }

    return [
      String(date.getFullYear()).padStart(4, '0'),
      String(date.getMonth() + 1).padStart(2, '0'),
      String(date.getDate()).padStart(2, '0')
    ].join('-');
  }

  cancel(): void {
    this.dialogRef.close();
  }

  confirmDelete(): void {
    if (this.data.mode === 'delete') {
      this.dialogRef.close(true);
    }
  }

  save(): void {
    if (this.data.mode !== 'add' &&
        this.data.mode !== 'edit') return;

    const name = this.name.trim();
    const address = this.address.trim();

    if (!name || name.length > 120 ||
        !address || address.length > 250 ||
        !this.types.includes(this.type) ||
        !this.statuses.includes(this.status)) {
      this.error.set('Enter valid order information.');
      return;
    }

    if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(this.date)) {
      this.error.set('Select a valid order date.');
      return;
    }

    const parsed = new Date(this.date + 'T00:00:00');

    if (!Number.isFinite(parsed.getTime()) ||
        this.toDateInput(parsed) !== this.date) {
      this.error.set('Select a valid order date.');
      return;
    }

    const result: OrderDialogResult = {
      name,
      address,
      date: parsed.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      }),
      type: this.type,
      status: this.status
    };

    this.dialogRef.close(result);
  }
}
