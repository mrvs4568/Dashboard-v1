
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import {
  ProductDialogComponent,
  ProductDialogData,
  ProductDialogResult
} from '../../shared/components/product-dialog/product-dialog.component';
import { Component, inject, signal, computed, ChangeDetectionStrategy } from '@angular/core';

import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { ProductStockService, ProductStock } from '../../core/product-stock.service';

@Component({
  selector: 'app-product-stock',
  imports: [MatDialogModule, MatSnackBarModule, MatIconModule, FormsModule],
  template: `
    <div class="product-stock-container">
      <header class="page-header">
        <div class="header-content">
          <h1 class="page-title">Product Stock</h1>
          <p class="page-subtitle">Manage your inventory levels and product variations</p>
        </div>
        <div class="header-actions">
          <div class="search-box">
            <mat-icon>search</mat-icon>
            <input type="text"
              aria-label="Search inventory"
              placeholder="Search products..."
              [ngModel]="searchTerm()"
              (ngModelChange)="searchTerm.set($event); currentPage.set(1)">
          </div>
          <button class="add-btn" (click)="startAdd()">
            <mat-icon>add</mat-icon>
            <span>Add Product</span>
          </button>
        </div>
      </header>


      <div class="inventory-summary">
        <div class="summary-card">
          <mat-icon>inventory_2</mat-icon>
          <span>Total Products</span>
          <strong>{{ stock().length }}</strong>
        </div>
        <div class="summary-card">
          <mat-icon>widgets</mat-icon>
          <span>Total Units</span>
          <strong>{{ totalUnits() }}</strong>
        </div>
        <div class="summary-card warning">
          <mat-icon>warning_amber</mat-icon>
          <span>Low Stock</span>
          <strong>{{ lowStockCount() }}</strong>
        </div>
        <div class="summary-card danger">
          <mat-icon>remove_shopping_cart</mat-icon>
          <span>Out of Stock</span>
          <strong>{{ outOfStockCount() }}</strong>
        </div>
      </div>



      <div class="stock-filters">
        <select aria-label="Filter stock level"
                [ngModel]="stockFilter()"
                (ngModelChange)="stockFilter.set($event); currentPage.set(1)">
          <option value="all">All Stock</option>
          <option value="available">In Stock</option>
          <option value="low">Low Stock</option>
          <option value="out">Out of Stock</option>
        </select>

        <select aria-label="Sort inventory"
                [ngModel]="sortBy()"
                (ngModelChange)="sortBy.set($event); currentPage.set(1)">
          <option value="default">Default Order</option>
          <option value="name">Product Name</option>
          <option value="low">Quantity: Low to High</option>
          <option value="high">Quantity: High to Low</option>
        </select>

        <button class="secondary-btn" (click)="resetFilters()">
          Reset Filters
        </button>

        <span>{{ filteredStock().length }} products found</span>
      </div>

      <div class="table-card shadow-premium">
        <div class="table-container">
          <table>
            <thead>
              <tr>
                <th >Product</th>
                <th>Category</th>
                <th>Price</th>
                <th>Stock Level</th>
                <th>Available Colors</th>
                <th class="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (item of paginatedStock(); track item.id) {
                <tr class="stock-row">
                  <td >
                    <div class="product-cell">
                      <div class="img-wrapper shadow-sm">
                        <img [src]="item.image" [alt]="item.name" referrerpolicy="no-referrer">
                      </div>
                      <span class="product-name">{{ item.name }}</span>
                    </div>
                  </td>
                  <td>
                    <span class="category-badge">{{ item.category }}</span>
                  </td>
                  <td class="font-bold text-slate-700">{{ item.price }}</td>
                  <td>
                    <div class="stock-badge" [class.low-stock]="item.piece < 20">
                      <span class="indicator"></span>
                      {{ item.piece === 0 ? 'Out of stock' : item.piece + ' Pieces' }}
                    </div>
                  </td>
                  <td>
                    <div class="color-swatch">
                      @for (color of item.availableColors; track color) {
                        <span class="color-dot" [style.background-color]="color" [title]="color"></span>
                      }
                    </div>
                  </td>
                  <td class="text-right">
                    <div class="action-btns-group">
                      <button class="icon-btn edit"
               aria-label="Edit inventory product"
               (click)="startEdit(item)">
                        <mat-icon>edit_square</mat-icon>
                      </button>
                      <button class="icon-btn delete"
               aria-label="Delete inventory product"
               (click)="deleteItem(item)">
                        <mat-icon>delete_outline</mat-icon>
                      </button>
                    </div>
                  </td>
                </tr>
              }

              @if (filteredStock().length === 0) {
                <tr>
                  <td colspan="6" class="empty-state">
                    No inventory products found.
                  </td>
                </tr>
              }
          </tbody>
          </table>
        </div>

        <div class="mobile-stock-list">
          @for (item of paginatedStock(); track item.id) {
            <article class="mobile-stock-card">
              <div class="mobile-product-header">
                <div class="img-wrapper">
                  <img [src]="item.image"
                       [alt]="item.name"
                       referrerpolicy="no-referrer">
                </div>

                <div class="mobile-product-info">
                  <h3>{{ item.name }}</h3>
                  <span class="category-badge">
                    {{ item.category }}
                  </span>
                </div>
              </div>

              <div class="mobile-stock-details">
                <div class="mobile-detail">
                  <span class="detail-label">Price</span>
                  <strong>{{ item.price }}</strong>
                </div>

                <div class="mobile-detail">
                  <span class="detail-label">Stock Level</span>
                  <div class="stock-badge"
                       [class.low-stock]="item.piece < 20">
                    <span class="indicator"></span>
                    {{ item.piece === 0
                       ? 'Out of stock'
                       : item.piece + ' Pieces' }}
                  </div>
                </div>

                <div class="mobile-detail mobile-colors">
                  <span class="detail-label">
                    Available Colors
                  </span>

                  <div class="color-swatch">
                    @for (color of item.availableColors;
                          track $index) {
                      <span class="color-dot"
                            [style.background-color]="color"
                            [title]="color"
                            [attr.aria-label]="color">
                      </span>
                    } @empty {
                      <span class="detail-label">
                        No colors specified
                      </span>
                    }
                  </div>
                </div>
              </div>

              <div class="mobile-stock-actions">
                <button type="button"
                        class="mobile-edit"
                        [attr.aria-label]="'Edit ' + item.name"
                        (click)="startEdit(item)">
                  <mat-icon>edit_square</mat-icon>
                  Edit
                </button>

                <button type="button"
                        class="mobile-delete"
                        [attr.aria-label]="'Delete ' + item.name"
                        (click)="deleteItem(item)">
                  <mat-icon>delete_outline</mat-icon>
                  Delete
                </button>
              </div>
            </article>
          } @empty {
            <div class="empty-state">
              No inventory products found.
            </div>
          }
        </div>

        @if (filteredStock().length > 0) {
          <div class="stock-pagination">
            <span>
              Showing {{ (activePage() - 1) * pageSize + 1 }}
              to {{ (activePage() - 1) * pageSize + paginatedStock().length }}
              of {{ filteredStock().length }} products
            </span>

            <div class="pagination-controls">
              <button class="secondary-btn"
                      aria-label="Previous page"
                      [disabled]="activePage() === 1"
                      (click)="changePage(activePage() - 1)">
                Previous
              </button>

              <span>{{ activePage() }} / {{ totalPages() }}</span>

              <button class="secondary-btn"
                      aria-label="Next page"
                      [disabled]="activePage() === totalPages()"
                      (click)="changePage(activePage() + 1)">
                Next
              </button>
            </div>
          </div>
        }

      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
  styles: [`
    .mobile-stock-list {
      display: none;
    }

    .mobile-stock-card {
      background: var(--surface);
      border: 1px solid var(--border-color);
      border-radius: 16px;
      padding: 16px;
      color: var(--text-main);
      min-width: 0;
    }

    .mobile-product-header {
      display: flex;
      align-items: center;
      gap: 12px;
      margin-bottom: 16px;
    }

    .mobile-product-header .img-wrapper {
      width: 60px;
      height: 60px;
      flex-shrink: 0;
    }

    .mobile-product-info {
      min-width: 0;
    }

    .mobile-product-info h3 {
      margin: 0 0 6px;
      font-size: 15px;
      font-weight: 750;
      line-height: 1.4;
      overflow-wrap: anywhere;
    }

    .mobile-product-info .category-badge {
      white-space: normal;
      overflow-wrap: anywhere;
    }

    .mobile-stock-details {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 16px 8px;
    }

    .mobile-detail {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 6px;
      min-width: 0;
    }

    .detail-label {
      font-size: 12px;
      opacity: .7;
    }

    .mobile-detail strong {
      font-size: 16px;
      overflow-wrap: anywhere;
    }

    .mobile-colors {
      grid-column: 1 / -1;
    }

    .mobile-colors .color-swatch {
      flex-wrap: wrap;
      gap: 5px;
    }

    .mobile-colors .color-dot {
      margin-right: 0;
      border-color: var(--border-color);
    }

    .mobile-stock-actions {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
      padding-top: 14px;
      margin-top: 16px;
      border-top: 1px solid var(--border-color);
    }

    .mobile-stock-actions button {
      display: flex;
      justify-content: center;
      align-items: center;
      gap: 6px;
      min-height: 44px;
      padding: 8px;
      border: 1px solid var(--border-color);
      border-radius: 9px;
      font-size: 13px;
      font-weight: 700;
      background: var(--bg-color);
      cursor: pointer;
    }

    .mobile-edit {
      color: var(--text-main);
    }

    .mobile-delete {
      color: #ef4444;
    }

    .mobile-stock-actions mat-icon {
      width: 18px;
      height: 18px;
      font-size: 18px;
    }

    @container (max-width: 680px) {
      .table-card .table-container {
        display: none;
      }

      .table-card .mobile-stock-list {
        display: grid;
        gap: 12px;
      }

      .product-stock-container .table-card {
        background: transparent;
        border: none;
        box-shadow: none;
      }

      .mobile-stock-card .stock-badge {
        padding: 6px 8px;
        font-size: 11px;
        gap: 5px;
        white-space: normal;
      }

      .product-stock-container .header-actions
      .search-box:focus-within {
        width: 100%;
      }
    }


    .stock-pagination {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 16px;
      padding: 16px;
      color: var(--text-main);
      font-size: 13px;
    }

    .pagination-controls {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
    }

    .secondary-btn:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }

    .table-container {
      max-width: 100%;
    }


    :host {
      display: block;
      min-width: 0;
      container-type: inline-size;
    }

    .inventory-summary {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 16px;
      margin-bottom: 24px;
    }

    .summary-card, .stock-editor {
      background: var(--surface);
      border: 1px solid var(--border-color);
      border-radius: 14px;
      padding: 20px;
      color: var(--text-main);
      min-width: 0;
    }

    .summary-card {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .summary-card mat-icon { color: var(--primary); }
    .summary-card.warning mat-icon { color: #d97706; }
    .summary-card.danger mat-icon { color: #ef4444; }
    .summary-card strong { font-size: 28px; }
    .summary-card span { font-size: 14px; }

    .stock-editor { margin-bottom: 24px; }

    .stock-editor h2 { margin: 0 0 20px; }

    .editor-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 16px;
    }

    .editor-grid label {
      display: flex;
      flex-direction: column;
      gap: 8px;
      font-size: 13px;
      font-weight: 600;
    }

    .editor-grid input, .stock-filters select {
      box-sizing: border-box;
      width: 100%;
      min-width: 0;
      padding: 12px;
      border: 1px solid var(--border-color);
      background: var(--bg-color);
      color: var(--text-main);
      border-radius: 8px;
    }

    .stock-filters select { width: auto; }

    .stock-filters, .editor-actions {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
      margin: 20px 0;
      color: var(--text-main);
    }

    .secondary-btn {
      padding: 12px 16px;
      border: 1px solid var(--border-color);
      background: var(--surface);
      color: var(--text-main);
      border-radius: 8px;
      cursor: pointer;
    }

    .error-message { color: #ef4444; }

    .empty-state {
      text-align: center;
      padding: 40px;
      color: var(--text-main);
    }

    button:focus-visible, input:focus-visible, select:focus-visible {
      outline: 2px solid var(--primary);
      outline-offset: 3px;
    }

    @container (max-width: 850px) {
      .inventory-summary {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }

    @container (max-width: 500px) {
      .editor-grid { grid-template-columns: 1fr; }

      .product-stock-container .header-actions .search-box {
        width: 100%;
        box-sizing: border-box;
      }

      .product-stock-container { padding: 12px; }

      .summary-card { padding: 12px; }
      .summary-card strong { font-size: 22px; }
    }

    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after {
        transition: none !important;
        animation: none !important;
      }
    }


    .product-stock-container {
      padding: 40px;
      max-width: 1400px;
      margin: 0 auto;
      animation: fadeIn 0.5s cubic-bezier(0.16, 1, 0.3, 1);

      @media (max-width: 768px) {
        padding: 20px;
      }
    }

    @keyframes fadeIn {
      from { opacity: 0; transform: translateY(20px); }
      to { opacity: 1; transform: translateY(0); }
    }

    .page-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      margin-bottom: 32px;
      flex-wrap: wrap;
      gap: 20px;
    }

    .page-title {
      font-size: 32px;
      font-weight: 800;
      color: var(--text-main);
      margin: 0;
      letter-spacing: -0.5px;
    }

    .page-subtitle {
      color: var(--text-main);
      opacity: 0.6;
      margin: 4px 0 0 0;
      font-weight: 500;
    }

    .header-actions {
      display: flex;
      gap: 12px;
      align-items: center;
      flex-wrap: wrap;
      @media (max-width: 768px) {
        width: 100%;
      }
    }

    .search-box {
      background: var(--surface);
      border: 1px solid var(--border-color);
      border-radius: 12px;
      padding: 0 16px;
      height: 48px;
      display: flex;
      align-items: center;
      gap: 12px;
      width: 280px;
      transition: all 0.2s ease;

      @media (max-width: 640px) {
        width: 100%;
      }

      &:focus-within {
        border-color: var(--primary);
        box-shadow: 0 0 0 4px rgba(72, 128, 255, 0.1);
        width: 320px;
      }

      mat-icon { color: var(--text-main); opacity: 0.5; font-size: 20px; width: 20px; height: 20px; }
      input {
        border: none;
        outline: none;
        font-size: 14px;
        font-weight: 500;
        width: 100%;
        color: var(--text-main);
        background: transparent;
        &::placeholder { color: var(--text-main); opacity: 0.5; }
      }
    }

    .add-btn {
      height: 48px;
      padding: 0 24px;
      background: #4880ff;
      color: white;
      border: none;
      border-radius: 12px;
      font-weight: 700;
      display: flex;
      align-items: center;
      gap: 8px;
      cursor: pointer;
      transition: all 0.2s ease;
      box-shadow: 0 4px 12px rgba(72, 128, 255, 0.25);

      &:hover {
        background: #3a6ede;
        transform: translateY(-2px);
        box-shadow: 0 6px 16px rgba(72, 128, 255, 0.35);
      }
    }

    .table-card {
      background: var(--surface);
      border-radius: 20px;
      border: 1px solid var(--border-color);
      overflow: hidden;
    }

    .shadow-premium {
      box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.04), 0 8px 10px -6px rgba(0, 0, 0, 0.04);
    }

    .table-container {
      overflow-x: auto;
      -webkit-overflow-scrolling: touch;
    }

    table {
      width: 100%;
      min-width: 760px;
      border-collapse: collapse;

      th {
        padding: 14px 12px;
        background: var(--bg-color);
        text-align: left;
        font-size: 13px;
        font-weight: 700;
        color: var(--text-main);
        opacity: 0.8;
        text-transform: uppercase;
        letter-spacing: 0.5px;
        border-bottom: 1px solid var(--border-color);
      }

      td {
        padding: 14px 12px;
        border-bottom: 1px solid var(--border-color);
        font-size: 14px;
        font-weight: 500;
        color: var(--text-main);
      }
    }

    .product-cell {
      min-width: 0;
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .img-wrapper {
      flex-shrink: 0;
      width: 48px;
      height: 48px;
      border-radius: 12px;
      overflow: hidden;
      background: var(--bg-color);

      img { width: 100%; height: 100%; object-fit: cover; }
    }

    .product-name {
      font-weight: 700;
      color: var(--text-main);
    }

    .category-badge {
      display: inline-block;
      white-space: nowrap;
      background: var(--bg-color);
      color: var(--text-main);
      opacity: 0.8;
      padding: 4px 8px;
      border-radius: 8px;
      font-size: 12px;
      font-weight: 600;
    }

    .stock-badge {
      white-space: nowrap;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 6px 10px;
      background: rgba(16, 185, 129, 0.1);
      color: #10b981;
      border-radius: 99px;
      font-weight: 700;
      font-size: 13px;

      .indicator {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: currentColor;
      }

      &.low-stock {
        background: rgba(239, 68, 68, 0.1);
        color: #ef4444;
      }
    }

    .color-swatch {
      display: flex;
      gap: 0; /* Stacked effect */

      .color-dot {
        width: 24px;
        height: 24px;
        border-radius: 50%;
        border: 2px solid white;
        margin-right: -8px;
        transition: transform 0.2s ease;
        cursor: pointer;

        &:hover {
          transform: scale(1.2) translateY(-2px);
          z-index: 10;
        }
      }
    }

    .action-btns-group {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
    }

    .icon-btn {
      width: 36px;
      height: 36px;
      border-radius: 10px;
      border: 1px solid var(--border-color);
      background: var(--surface);
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: all 0.2s ease;

      mat-icon { font-size: 18px; width: 18px; height: 18px; color: var(--text-main); opacity: 0.6; }

      &:hover {
        background: var(--bg-color);
        transform: translateY(-2px);

        &.edit mat-icon { color: var(--primary); opacity: 1; }
        &.delete mat-icon { color: var(--error); opacity: 1; }
      }
    }

    .stock-row:hover {
      background: rgba(72, 128, 255, 0.02);
    }
  `]

})
export class ProductStockComponent {
  productStockService = inject(ProductStockService);
  stock = this.productStockService.stock;

  readonly searchTerm = signal('');
  readonly stockFilter = signal('all');
  readonly sortBy = signal('default');


  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);

  private notify(message: string): void {
    this.snackBar.open(message, 'Close', {
      duration: 3500
    });
  }

  readonly totalUnits = computed(() =>
    this.stock().reduce((sum, item) => sum + item.piece, 0)
  );

  readonly lowStockCount = computed(() =>
    this.stock().filter(item =>
      item.piece > 0 && item.piece < 20
    ).length
  );

  readonly outOfStockCount = computed(() =>
    this.stock().filter(item => item.piece === 0).length
  );

  readonly filteredStock = computed(() => {
    const term = this.searchTerm().trim().toLowerCase();
    const filter = this.stockFilter();

    const items = this.stock().filter(item => {
      const matchesSearch =
        item.name.toLowerCase().includes(term) ||
        item.category.toLowerCase().includes(term);

      const matchesStock =
        filter === 'all' ||
        (filter === 'available' && item.piece > 0) ||
        (filter === 'low' && item.piece > 0 && item.piece < 20) ||
        (filter === 'out' && item.piece === 0);

      return matchesSearch && matchesStock;
    });

    switch (this.sortBy()) {
      case 'name':
        return items.sort((a, b) => a.name.localeCompare(b.name));
      case 'low':
        return items.sort((a, b) => a.piece - b.piece);
      case 'high':
        return items.sort((a, b) => b.piece - a.piece);
      default:
        return items;
    }
  });


  readonly currentPage = signal(1);
  readonly pageSize = 10;

  readonly totalPages = computed(() =>
    Math.max(1, Math.ceil(
      this.filteredStock().length / this.pageSize
    ))
  );

  readonly activePage = computed(() =>
    Math.max(1, Math.min(
      this.currentPage(), this.totalPages()
    ))
  );

  readonly paginatedStock = computed(() => {
    const start = (this.activePage() - 1) * this.pageSize;
    return this.filteredStock().slice(
      start, start + this.pageSize
    );
  });

  changePage(page: number): void {
    if (Number.isInteger(page) &&
        page >= 1 && page <= this.totalPages()) {
      this.currentPage.set(page);
    }
  }

  resetFilters(): void {
    this.currentPage.set(1);
    this.searchTerm.set('');
    this.stockFilter.set('all');
    this.sortBy.set('default');
  }


  startAdd(): void {
    this.openStockDialog();
  }

  startEdit(item: ProductStock): void {
    this.openStockDialog(item);
  }

  private openStockDialog(item?: ProductStock): void {
    this.dialog.open<
      ProductDialogComponent,
      ProductDialogData,
      ProductDialogResult
    >(ProductDialogComponent, {
      data: {
        mode: item ? 'edit' : 'add',
        inventory: true,
        name: item?.name,
        category: item?.category,
        price: item?.price,
        image: item?.image,
        quantity: item?.piece,
        colors: item?.availableColors.join(', ')
      },
      width: '560px',
      maxWidth: 'calc(100vw - 24px)',
      maxHeight: '90dvh',
      autoFocus: 'first-tabbable',
      restoreFocus: true
    }).afterClosed().subscribe(result => {
      if (!result) return;

      const input = {
        name: result.name,
        category: result.category,
        price: result.price,
        piece: result.quantity,
        image: result.image,
        availableColors: result.colors.split(',')
          .map(color => color.trim())
          .filter(Boolean)
      };

      const saved = item
        ? this.productStockService.updateItem({
            ...input, id: item.id
          })
        : this.productStockService.addStock(input);

      if (!saved) {
        this.notify('Unable to save inventory product.');
        return;
      }

      this.resetFilters();
      this.notify(item
        ? 'Inventory product updated successfully.'
        : 'Inventory product added successfully.');
    });
  }

  deleteItem(item: ProductStock): void {
    this.dialog.open<
      ProductDialogComponent,
      ProductDialogData,
      boolean
    >(ProductDialogComponent, {
      data: {
        mode: 'delete',
        inventory: true,
        name: item.name
      },
      width: '440px',
      maxWidth: 'calc(100vw - 24px)',
      autoFocus: 'first-tabbable',
      restoreFocus: true
    }).afterClosed().subscribe(confirmed => {
      if (confirmed !== true) return;

      if (!this.productStockService.deleteStock(item.id)) {
        this.notify('Inventory product no longer exists.');
        return;
      }

      this.currentPage.set(this.activePage());
      this.notify('Inventory product deleted successfully.');
    });
  }

}
