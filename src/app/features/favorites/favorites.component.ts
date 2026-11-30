import { Component, inject, ChangeDetectionStrategy } from '@angular/core';

import { RouterLink } from '@angular/router';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { CartService } from '../../core/cart.service';
import {
  ProductDialogComponent,
  ProductDialogData,
  ProductDialogResult
} from '../../shared/components/product-dialog/product-dialog.component';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { ProductService, Product } from '../../core/product.service';

@Component({
  selector: 'app-favorites',
  standalone: true,
  imports: [RouterLink, MatCardModule, MatIconModule, MatButtonModule, MatDialogModule, MatSnackBarModule],
  template: `
    <div class="favorites-container">
      <div class="header-section">
        <h1 class="page-title">Favorites</h1>
        <button mat-flat-button color="primary" class="add-btn" routerLink="/products">
          <mat-icon>add</mat-icon>
          Browse Products
        </button>
      </div>

      @if (productService.favorites().length === 0) {
        <div class="empty-state">
          <div class="empty-icon-wrapper">
            <mat-icon>favorite_border</mat-icon>
          </div>
          <h3>No Favorites Yet</h3>
          <p>Your favorite items will appear here once you add them from our products page.</p>
          <button mat-flat-button color="primary" routerLink="/products" class="explore-btn">
            Explore Products
          </button>
        </div>
      } @else {
        <div class="products-grid">
          @for (product of productService.favorites(); track product.id) {
            <div class="product-card">
              <div class="product-image-container">
                @if (product.badge) {
                  <span class="badge" [style.background-color]="product.badgeColor">
                    {{product.badge}}
                  </span>
                }
                <div class="image-slider">
                  <div class="image-wrapper" [style.transform]="'translateX(-' + (product.currentImageIndex || 0) * 100 + '%)'">
                    @for (img of (product.images?.length ? product.images : [product.image]); track img) {
                      <img [src]="img" [alt]="product.name" class="product-img">
                    }
                  </div>
                </div>
                <!-- Mini Carousel Nav -->
                @if (product.images && product.images.length > 1) {
                  <div class="mini-nav">
                    <button class="m-nav-btn prev" aria-label="Previous image" (click)="prevProductImg($event, product)">
                      <mat-icon>chevron_left</mat-icon>
                    </button>
                    <button class="m-nav-btn next" aria-label="Next image" (click)="nextProductImg($event, product)">
                      <mat-icon>chevron_right</mat-icon>
                    </button>
                  </div>
                  <div class="mini-indicators">
                    @for (img of product.images; track img; let i = $index) {
                      <span
                        class="m-indicator"
                        [class.active]="(product.currentImageIndex || 0) === i">
                      </span>
                    }
                  </div>
                }
                <button class="favorite-btn active" (click)="toggleFavorite($event, product)" title="Remove from favorites" aria-label="Remove from favorites">
                  <mat-icon>favorite</mat-icon>
                </button>
              </div>
              <div class="product-content">
                <div class="product-info">
                  <a class="product-name"
                     [routerLink]="['/product', product.id]">
                    {{ product.name }}
                  </a>

                  <div class="price-row">
                    <span class="current-price">
                      {{ product.price }}
                    </span>

                    @if (product.oldPrice) {
                      <span class="old-price">
                        {{ product.oldPrice }}
                      </span>
                    }
                  </div>
                </div>

                <div class="rating">
                  <mat-icon class="star-icon">star</mat-icon>
                  <span>{{ product.rating }}</span>
                  <span>({{ product.reviews }})</span>
                </div>

                <div class="favorite-actions">
                  <a mat-stroked-button
                     [routerLink]="['/product', product.id]">
                    View Details
                  </a>

                  <button mat-stroked-button
                          (click)="openEdit(product)">
                    <mat-icon>edit</mat-icon>
                    Edit
                  </button>

                  <button mat-flat-button
                          class="favorite-cart-btn"
                          (click)="addToCart(product)">
                    <mat-icon>shopping_cart</mat-icon>
                    Add to Cart
                  </button>
                </div>
              </div>
            </div>
          }
        </div>
      }
    </div>
    `,
  changeDetection: ChangeDetectionStrategy.Eager,
  styles: [`
    .favorites-container .header-section {
      flex-wrap: wrap;
      gap: 16px;
    }

    .product-card .product-content {
      flex: 1;
      min-width: 0;
    }

    a.product-name {
      text-decoration: none;
      overflow-wrap: anywhere;
    }

    a.product-name:hover {
      color: var(--primary);
    }

    .favorite-actions {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
      padding-top: 16px;
      margin-top: auto;
    }

    .favorite-actions a,
    .favorite-actions button {
      min-width: 0;
      min-height: 44px;
      font-size: 12px;
      padding: 0 8px;
    }

    .favorite-actions .favorite-cart-btn {
      grid-column: 1 / -1;
      background: #4880ff;
      color: white;
    }

    .product-card:focus-within .mini-nav {
      opacity: 1;
    }

    @media (hover: none) {
      .product-card .mini-nav {
        opacity: 1;
      }
    }

    @media (max-width: 580px) {
      .favorites-container .header-section {
        align-items: flex-start;
      }

      .favorites-container .empty-state {
        padding: 40px 16px;
      }

      .favorites-container .products-grid {
        grid-template-columns: minmax(0, 1fr);
      }
    }

    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after {
        animation: none !important;
        transition: none !important;
      }
    }

    .favorites-container {
      display: flex;
      flex-direction: column;
      gap: 32px;
    }

    .header-section {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .page-title {
      font-size: 28px;
      font-weight: 800;
      margin: 0;
      color: var(--text-main);
    }

    .add-btn {
      font-weight: 700;
      border-radius: 8px;
      height: 44px;
      padding: 0 20px;
      mat-icon { margin-right: 8px; }
    }

    .empty-state {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 80px 0;
      text-align: center;
      background: var(--surface);
      border-radius: 12px;
      border: 1px dashed var(--border-color);

      .empty-icon-wrapper {
        width: 80px;
        height: 80px;
        background: rgba(72, 128, 255, 0.05);
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        margin-bottom: 24px;
        mat-icon {
          font-size: 40px;
          width: 40px;
          height: 40px;
          color: var(--primary);
          opacity: 0.5;
        }
      }

      h3 {
        font-size: 20px;
        font-weight: 700;
        margin-bottom: 12px;
        color: var(--text-main);
      }

      p {
        font-size: 14px;
        color: var(--text-main);
        opacity: 0.6;
        max-width: 400px;
        margin-bottom: 32px;
        line-height: 1.6;
      }

      .explore-btn {
        padding: 0 32px;
        height: 48px;
        font-weight: 700;
        border-radius: 8px;
      }
    }

    .products-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 24px;
      @media (max-width: 1280px) {
        grid-template-columns: repeat(3, 1fr);
      }
      @media (max-width: 1024px) {
        grid-template-columns: repeat(2, 1fr);
      }
      @media (max-width: 580px) {
        grid-template-columns: 1fr;
      }
    }

    .product-card {
      background: var(--surface);
      border: 1px solid var(--border-color);
      border-radius: 12px;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      transition: transform 0.2s;

      &:hover {
        transform: translateY(-4px);
      }
    }

    .product-image-container {
      position: relative;
      height: 200px;
      background: var(--bg-color);
      overflow: hidden;
    }

    .image-slider {
      width: 100%;
      height: 100%;
      z-index: 1;
    }

    .image-wrapper {
      display: flex;
      width: 100%;
      height: 100%;
      transition: transform 0.6s cubic-bezier(0.22, 1, 0.36, 1);
    }

    .product-img {
      min-width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .badge {
      position: absolute;
      top: 12px;
      left: 12px;
      padding: 4px 12px;
      border-radius: 100px;
      font-size: 10px;
      font-weight: 800;
      color: white;
      z-index: 10;
    }

    .favorite-btn {
      position: absolute;
      top: 12px;
      right: 12px;
      width: 32px;
      height: 32px;
      border-radius: 50%;
      background: var(--surface);
      border: none;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      color: var(--text-main);
      opacity: 0.8;
      box-shadow: 0 4px 10px rgba(0,0,0,0.1);
      transition: all 0.2s ease;
      z-index: 10;

      mat-icon {
        font-size: 18px;
        width: 18px;
        height: 18px;
      }

      &:hover, &.active {
        background: #F93C65;
        color: white;
        opacity: 1;
        transform: scale(1.1);
      }
    }

    .mini-nav {
      position: absolute;
      top: 50%;
      left: 0;
      right: 0;
      transform: translateY(-50%);
      display: flex;
      justify-content: space-between;
      padding: 0 8px;
      opacity: 0;
      transition: opacity 0.3s;
      z-index: 5;
    }

    .product-card:hover .mini-nav {
      opacity: 1;
    }

    .m-nav-btn {
      width: 32px;
      height: 32px;
      border-radius: 50%;
      background: var(--surface);
      border: 1px solid var(--border-color);
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      color: var(--text-main);
      opacity: 0.7;
      &:hover { color: var(--primary); opacity: 1; border-color: var(--primary); }
      mat-icon { font-size: 20px; width: 20px; height: 20px; }
    }

    .mini-indicators {
      position: absolute;
      bottom: 12px;
      left: 50%;
      transform: translateX(-50%);
      display: flex;
      gap: 6px;
      z-index: 5;
    }

    .m-indicator {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: var(--text-main);
      opacity: 0.2;
      transition: all 0.3s;
      &.active {
        background: var(--primary);
        opacity: 1;
        width: 12px;
        border-radius: 100px;
      }
    }

    .product-content {
      padding: 16px;
      display: flex;
      flex-direction: column;
    }

    .product-info {
      display: flex;
      flex-direction: column;
      margin-bottom: 8px;
    }

    .product-name {
      font-size: 16px;
      font-weight: 700;
      margin: 0;
      color: var(--text-main);
    }

    .price-row {
      margin-bottom: 16px;
    }

    .current-price {
      font-size: 18px;
      font-weight: 800;
      color: #4880FF;
      margin-right: 8px;
    }

    .old-price {
      font-size: 14px;
      text-decoration: line-through;
      color: #94a3b8;
    }

    .product-footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-top: auto;
    }

    .rating {
      display: flex;
      align-items: center;
      gap: 4px;
      font-size: 12px;
      font-weight: 600;
      color: var(--text-main);
      opacity: 0.6;

      .star-icon {
        font-size: 16px;
        width: 16px;
        height: 16px;
        color: #FFAD33;
      }
    }

    .edit-btn {
      width: 100%;
      padding: 10px;
      border: 1px solid var(--border-color);
      background: var(--bg-color);
      color: var(--text-main);
      font-weight: 700;
      font-size: 12px;
      border-radius: 8px;
      cursor: pointer;
      transition: all 0.2s;
      &:hover {
        background: var(--border-color);
      }
    }

    .edit-mode {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .edit-input {
      width: 100%;
      padding: 8px 12px;
      border: 1px solid var(--border-color);
      border-radius: 6px;
      font-size: 13px;
      background: var(--surface);
      color: var(--text-main);
      &:focus {
        border-color: var(--primary);
        outline: none;
      }
    }

    .edit-actions {
      display: flex;
      gap: 8px;
    }

    .save-btn, .cancel-btn {
      flex: 1;
      padding: 8px;
      border: none;
      border-radius: 6px;
      font-weight: 700;
      font-size: 12px;
      cursor: pointer;
    }

    .save-btn {
      background: var(--primary);
      color: white;
    }

    .cancel-btn {
      background: var(--border-color);
      color: var(--text-main);
    }
  `]

})
export class FavoritesComponent {
  productService = inject(ProductService);

  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly cartService = inject(CartService);

  openEdit(product: Product): void {
    const data: ProductDialogData = {
      mode: 'edit',
      name: product.name,
      category: product.category,
      price: product.price,
      image: product.image
    };

    this.dialog.open<
      ProductDialogComponent,
      ProductDialogData,
      ProductDialogResult
    >(ProductDialogComponent, {
      data,
      width: '560px',
      maxWidth: 'calc(100vw - 24px)',
      maxHeight: '90dvh',
      autoFocus: 'first-tabbable',
      restoreFocus: true
    }).afterClosed().subscribe(result => {
      if (!result) return;

      const existing = this.productService.products()
        .find(item => item.id === product.id);

      if (!existing) {
        this.notify('Product is no longer available.');
        return;
      }

      const saved = this.productService.updateProduct({
        ...existing,
        name: result.name,
        category: result.category,
        price: result.price,
        image: result.image,
        ...(existing.image !== result.image
          ? {
              images: [result.image],
              currentImageIndex: 0
            }
          : {})
      });

      this.notify(saved
        ? 'Product updated successfully.'
        : 'Unable to update product.');
    });
  }

  addToCart(product: Product): void {
    const added = this.cartService.addToCart(product, 1);

    this.notify(added
      ? product.name + ' added to cart.'
      : 'Unable to add product. Check quantity and price.');
  }

  private notify(message: string): void {
    this.snackBar.open(message, 'Close', {
      duration: 3000
    });
  }

  toggleFavorite(event: Event, product: Product) {
    event.stopPropagation();
    this.productService.toggleFavorite(product.id);
  }

  nextProductImg(event: Event, product: Product) {
    event.stopPropagation();
    this.productService.nextImage(product.id);
  }

  prevProductImg(event: Event, product: Product) {
    event.stopPropagation();
    this.productService.prevImage(product.id);
  }
}
