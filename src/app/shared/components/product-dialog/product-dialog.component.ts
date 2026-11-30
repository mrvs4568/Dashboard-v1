import {
  Component, inject, signal, ChangeDetectionStrategy
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  MAT_DIALOG_DATA, MatDialogRef, MatDialogModule
} from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';

export interface ProductDialogData {
  mode: 'add' | 'edit' | 'delete';
  inventory?: boolean;
  name?: string;
  category?: string;
  price?: string;
  image?: string;
  quantity?: number;
  colors?: string;
}

export interface ProductDialogResult {
  name: string;
  category: string;
  price: string;
  image: string;
  quantity: number;
  colors: string;
}

@Component({
  selector: 'app-product-dialog',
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
          <div class="heading-icon"
               [class.danger]="data.mode === 'delete'">
            <mat-icon>
              {{ data.mode === 'delete' ? 'delete_outline' :
                 data.mode === 'edit' ? 'edit' : 'inventory_2' }}
            </mat-icon>
          </div>
          <div>
            <h2 mat-dialog-title>{{ title }}</h2>
            <p>{{ data.inventory ? 'Inventory management' :
                'Product catalog management' }}</p>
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
            Are you sure you want to delete
            <strong>{{ data.name }}</strong>?
          </p>
          <p class="muted">This action cannot be undone.</p>
        </mat-dialog-content>

        <mat-dialog-actions align="end">
          <button class="secondary" (click)="cancel()">
            Cancel
          </button>
          <button class="danger-button"
                  (click)="dialogRef.close(true)">
            Delete Product
          </button>
        </mat-dialog-actions>
      } @else {
        <form (ngSubmit)="save()">
          <mat-dialog-content>
            <div class="form-grid">

              <label class="full-width">
                Product Name
                <input name="productName"
                       required maxlength="120"
                       [(ngModel)]="name"
                       placeholder="Enter product name">
              </label>

              <label>
                Category
                @if (data.inventory) {
                  <input name="category" required
                         maxlength="80"
                         [(ngModel)]="category">
                } @else {
                  <select name="category"
                          [(ngModel)]="category">
                    @for (cat of categories; track cat) {
                      <option [value]="cat">{{ cat }}</option>
                    }
                  </select>
                }
              </label>

              <label>
                Price (USD)
                <input name="price"
                       required inputmode="decimal"
                       [(ngModel)]="price"
                       placeholder="0.00">
              </label>

              @if (data.inventory) {
                <label>
                  Stock Quantity
                  <input name="quantity"
                         type="number" min="0"
                         step="1" required
                         [(ngModel)]="quantity">
                </label>

                <div class="color-picker-field">
                  <label for="inventory-colors">
                    Available Colors
                  </label>

                  <div class="color-picker-row">
                    <input type="color"
                           name="selectedColor"
                           aria-label="Choose product color"
                           [(ngModel)]="selectedColor">

                    <button type="button"
                            class="secondary"
                            (click)="addColor()">
                      + Add Color
                    </button>
                  </div>

                  <div class="selected-colors">
                    @for (color of selectedColors; track color) {
                      <button type="button"
                              class="color-chip"
                              [attr.aria-label]="'Remove color ' + color"
                              [title]="'Remove ' + color"
                              (click)="removeColor(color)">
                        <span [style.background]="color"></span>
                        <mat-icon>close</mat-icon>
                      </button>
                    }
                  </div>

                  <input id="inventory-colors"
                         name="colors"
                         [(ngModel)]="colors"
                         placeholder="#4880FF, #000000">

                  <small>Choose up to 12 colors.</small>
                </div>
              }

              <div class="full-width image-field">
                <span>Product Image (Optional)</span>

                <label class="image-upload"
                  [class.drag-active]="isDragging()"
                  (dragover)="onDragOver($event)"
                  (dragleave)="onDragLeave($event)"
                  (drop)="onDrop($event)">
                  <img [src]="image()" alt="Product preview">
                  <mat-icon>cloud_upload</mat-icon>
                  <strong>Drag &amp; drop your image here</strong>
                  <span class="browse-text">or click to browse</span>
                  <small>JPG, PNG or WebP — maximum 500 KB</small>
                  <input type="file" aria-label="Choose product image"
                         accept="image/jpeg,image/png,image/webp"
                         (change)="selectImage($event)">
                </label>

                <button type="button"
                        class="secondary"
                        (click)="resetImage()">
                  Remove Image
                </button>
              </div>

            </div>

            @if (error()) {
              <p class="error-message" role="alert">
                {{ error() }}
              </p>
            }
          </mat-dialog-content>

          <mat-dialog-actions align="end">
            <button type="button" class="secondary"
                    (click)="cancel()">
              Cancel
            </button>
            <button type="submit" class="primary"
                    [disabled]="imageLoading()">
              {{ data.mode === 'edit' ?
                 'Save Changes' : 'Add Product' }}
            </button>
          </mat-dialog-actions>
        </form>
      }
    </div>
  `,
  styles: [`
    :host {
      display: block;
      color: var(--text-main);
      background: var(--surface);
    }

    .dialog-shell {
      width: 100%;
      box-sizing: border-box;
    }

    .dialog-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 24px;
      border-bottom: 1px solid var(--border-color);
      gap: 12px;
    }

    .heading {
      display: flex;
      align-items: center;
      gap: 14px;
      min-width: 0;
    }

    .heading-icon {
      width: 44px;
      height: 44px;
      border-radius: 12px;
      background: rgba(72,128,255,.12);
      color: var(--primary);
      display: grid;
      place-items: center;
      flex-shrink: 0;
    }

    .heading-icon.danger {
      background: rgba(239,68,68,.12);
      color: #ef4444;
    }

    h2[mat-dialog-title] {
      padding: 0;
      margin: 0;
      font-size: 21px;
      font-weight: 800;
      color: var(--text-main);
    }

    h2[mat-dialog-title]::before {
      display: none;
    }

    .heading p {
      margin: 4px 0 0;
      font-size: 12px;
      opacity: .7;
    }

    .close-button {
      background: var(--bg-color);
      color: var(--text-main);
      border: 1px solid var(--border-color);
      border-radius: 10px;
      width: 36px;
      height: 36px;
      display: grid;
      place-items: center;
      cursor: pointer;
      flex-shrink: 0;
    }

    mat-dialog-content {
      padding: 24px !important;
      color: var(--text-main);
    }

    .form-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 18px;
    }

    .form-grid label, .image-field {
      display: flex;
      flex-direction: column;
      gap: 8px;
      font-size: 13px;
      font-weight: 600;
    }

    .full-width {
      grid-column: 1 / -1;
    }

    input:not([type=file]), select {
      box-sizing: border-box;
      width: 100%;
      min-width: 0;
      padding: 12px;
      border: 1px solid var(--border-color);
      background: var(--bg-color);
      color: var(--text-main);
      border-radius: 9px;
      font-size: 14px;
    }

    .image-upload {
      align-items: center;
      padding: 16px;
      border: 1px dashed var(--border-color);
      border-radius: 12px;
      background: var(--bg-color);
      cursor: pointer;
    }


    .image-upload {
      transition: border-color .2s, background .2s;
    }

    .image-upload:hover,
    .image-upload.drag-active {
      border-color: #4880ff;
      background: rgba(72, 128, 255, .08);
    }

    .image-upload.drag-active {
      outline: 2px dashed #4880ff;
      outline-offset: 3px;
    }

    .browse-text {
      color: #4880ff;
      font-size: 13px;
      font-weight: 600;
    }

    .image-upload img {
      width: 90px;
      height: 90px;
      object-fit: contain;
      border-radius: 10px;
    }

    .image-upload {
      position: relative;
    }

    .image-upload input[type="file"] {
      position: absolute;
      width: 1px;
      height: 1px;
      padding: 0;
      margin: -1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
      border: 0;
    }

    .image-upload:focus-within {
      outline: 2px solid #4880ff;
      outline-offset: 3px;
    }

    .color-picker-field {
      display: flex;
      flex-direction: column;
      gap: 8px;
      min-width: 0;
    }

    .color-picker-row {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .color-picker-row input[type="color"] {
      width: 44px;
      height: 44px;
      padding: 4px;
      flex-shrink: 0;
      cursor: pointer;
    }

    .color-picker-row button {
      flex: 1;
      font-size: 12px;
      padding: 10px;
    }

    .selected-colors {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }

    .color-chip {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 4px;
      border-radius: 8px;
      border: 1px solid var(--border-color);
      background: var(--bg-color);
      color: var(--text-main);
      cursor: pointer;
    }

    .color-chip span {
      width: 20px;
      height: 20px;
      border-radius: 50%;
      border: 1px solid var(--border-color);
    }

    .color-chip mat-icon {
      width: 14px;
      height: 14px;
      font-size: 14px;
    }

    .color-picker-field small {
      font-size: 11px;
      opacity: .7;
    }

    .image-upload small, .muted {
      opacity: .7;
      font-weight: 400;
    }

    mat-dialog-actions {
      padding: 16px 24px !important;
      border-top: 1px solid var(--border-color);
      gap: 10px;
    }

    .primary, .secondary, .danger-button {
      padding: 12px 18px;
      border-radius: 9px;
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
      border: 1px solid #4880ff;
    }

    .danger-button {
      background: #dc2626;
      color: white;
      border: 1px solid #dc2626;
    }

    button:disabled {
      opacity: .5;
      cursor: not-allowed;
    }

    button:focus-visible, input:focus-visible,
    select:focus-visible {
      outline: 2px solid var(--primary);
      outline-offset: 3px;
    }

    .error-message {
      color: #ef4444;
      font-size: 13px;
    }

    .delete-message {
      overflow-wrap: anywhere;
      line-height: 1.6;
    }


    :host {
      display: flex;
      flex-direction: column;
      min-height: 0;
      max-height: 85dvh;
      overflow: hidden;
    }

    .dialog-shell {
      display: flex;
      flex-direction: column;
      min-height: 0;
      overflow: hidden;
      max-height: 85dvh;
    }

    .dialog-header {
      flex-shrink: 0;
      padding: 18px 24px;
    }

    form {
      display: flex;
      flex-direction: column;
      min-height: 0;
      overflow: hidden;
      flex: 1;
    }

    mat-dialog-content {
      flex: 1 1 auto;
      min-height: 0;
      max-height: none !important;
      overflow-y: auto;
      overscroll-behavior: contain;
      padding: 20px 24px !important;
    }

    mat-dialog-actions {
      flex-shrink: 0;
      background: var(--surface);
      margin: 0;
    }

    .form-grid {
      gap: 14px;
    }

    .image-upload {
      padding: 12px;
      gap: 6px !important;
    }

    .image-upload img {
      width: 72px;
      height: 72px;
    }

    @media (max-width: 600px) {
      .form-grid { grid-template-columns: 1fr; }
      .dialog-header { padding: 16px; }
      mat-dialog-content { padding: 16px !important; }
      mat-dialog-actions { padding: 16px !important; }
    }
  `]
})
export class ProductDialogComponent {
  readonly data: ProductDialogData = inject(MAT_DIALOG_DATA);

  readonly dialogRef = inject(
    MatDialogRef<ProductDialogComponent>
  );

  readonly categories = [
    'Electronics', 'Fashion', 'Furniture', 'Sports', 'Other'
  ];

  readonly placeholder =
    '/images/products/product-placeholder.svg';

  name = this.data.name ?? '';
  category = this.data.category ?? 'Other';
  price = this.data.price ?? '';
  quantity: number | null = this.data.quantity ?? 0;
  colors = this.data.colors ?? '';

  readonly image = signal(
    this.data.image || this.placeholder
  );

  readonly error = signal('');
  readonly imageLoading = signal(false);
  readonly isDragging = signal(false);

  selectedColor = '#4880ff';

  get selectedColors(): string[] {
    return [...new Set(
      this.colors.split(',')
        .map(color => color.trim().toUpperCase())
        .filter(color => /^#[0-9A-F]{6}$/.test(color))
    )];
  }

  addColor(): void {
    const color = this.selectedColor.toUpperCase();

    if (!/^#[0-9A-F]{6}$/.test(color)) return;

    const colors = this.colors.split(',')
      .map(value => value.trim().toUpperCase())
      .filter(Boolean);

    if (colors.includes(color)) return;

    if (colors.length >= 12) {
      this.error.set('Maximum 12 colors allowed.');
      return;
    }

    this.colors = [...colors, color].join(', ');
    this.error.set('');
  }

  removeColor(color: string): void {
    this.colors = this.colors.split(',')
      .map(value => value.trim().toUpperCase())
      .filter(value => value && value !== color.toUpperCase())
      .join(', ');

    this.error.set('');
  }


  onDragOver(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging.set(true);

    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'copy';
    }
  }

  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();

    const zone = event.currentTarget as HTMLElement;
    const next = event.relatedTarget as Node | null;

    if (!next || !zone.contains(next)) {
      this.isDragging.set(false);
    }
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging.set(false);

    const files = event.dataTransfer?.files;

    if (!files?.length) return;

    if (files.length > 1) {
      this.error.set('Please upload only one image.');
      return;
    }

    this.loadImage(files[0]);
  }

  private imageRequest = 0;

  get title(): string {
    switch (this.data.mode) {
      case 'delete': return 'Delete Product?';
      case 'edit': return 'Edit Product';
      default: return 'Add New Product';
    }
  }

  cancel(): void {
    this.imageRequest++;
    this.dialogRef.close();
  }

  resetImage(): void {
    this.imageRequest++;
    this.imageLoading.set(false);
    this.image.set(this.placeholder);
    this.error.set('');
  }

  selectImage(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];

    if (!file) return;

    this.loadImage(file);
    input.value = '';
  }

  private loadImage(file: File): void {
    const request = ++this.imageRequest;
    this.imageLoading.set(false);

    if (!['image/jpeg', 'image/png', 'image/webp']
          .includes(file.type) ||
        file.size > 500 * 1024) {
      this.error.set(
        'Choose a JPG, PNG or WebP image under 500 KB.'
      );
      return;
    }

    this.error.set('');
    this.imageLoading.set(true);

    const reader = new FileReader();

    reader.onload = () => {
      if (request !== this.imageRequest) return;
      this.imageLoading.set(false);

      if (typeof reader.result === 'string') {
        this.image.set(reader.result);
      }
    };

    reader.onerror = () => {
      if (request !== this.imageRequest) return;
      this.imageLoading.set(false);
      this.error.set('Unable to read the selected image.');
    };

    reader.readAsDataURL(file);
  }

  save(): void {
    if (this.imageLoading()) return;

    const name = this.name.trim();
    const category = this.category.trim();
    const price = this.price.trim()
      .replace(/^\$/, '').replace(/,/g, '');

    if (!name || name.length > 120 ||
        !category || category.length > 80 ||
        !/^\d+(\.\d{1,2})?$/.test(price) ||
        Number(price) > 9999999) {
      this.error.set(
        'Enter a valid product name, category and price.'
      );
      return;
    }

    if (this.data.inventory) {
      if (this.quantity === null ||
          !Number.isSafeInteger(this.quantity) ||
          this.quantity < 0 ||
          this.quantity > 10000000) {
        this.error.set('Enter a valid whole-number quantity.');
        return;
      }

      const colors = this.colors.split(',')
        .map(color => color.trim()).filter(Boolean);

      if (colors.length > 12 ||
          colors.some(color =>
            !/^#[0-9a-fA-F]{6}$/.test(color))) {
        this.error.set('Enter valid hexadecimal colors.');
        return;
      }
    }

    const result: ProductDialogResult = {
      name,
      category,
      price: '$' + Number(price).toFixed(2),
      image: this.image(),
      quantity: this.quantity ?? 0,
      colors: this.colors
    };

    this.dialogRef.close(result);
  }
}
