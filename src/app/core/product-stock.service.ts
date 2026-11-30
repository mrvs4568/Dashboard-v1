import { Injectable, signal, computed, inject } from '@angular/core';
import { NotificationService } from './services/notification.service';

export interface ProductStock {
  id: string;
  image: string;
  name: string;
  category: string;
  price: string;
  piece: number;
  availableColors: string[];
}

@Injectable({
  providedIn: 'root'
})
export class ProductStockService {
  private notificationService = inject(NotificationService);
  private notifiedLowStock = new Set<string>();
  private readonly LOW_STOCK_THRESHOLD = 20;

  private stockSignal = signal<ProductStock[]>([
    {
      id: '1',
      image: '/images/products/apple-watch-1.jpg',
      name: 'Apple Watch Series 4',
      category: 'Digital Product',
      price: '$690.00',
      piece: 63,
      availableColors: ['#FFC107', '#E91E63', '#00BCD4', '#4CAF50']
    },
    {
      id: '2',
      image: '/images/products/surface-tablet.svg',
      name: 'Microsoft Surface 7',
      category: 'Digital Product',
      price: '$1,299.00',
      piece: 13,
      availableColors: ['#202224', '#00BCD4', '#4CAF50']
    },
    {
      id: '3',
      image: '/images/products/galaxy-phone.svg',
      name: 'Samsung Galaxy S10',
      category: 'Digital Product',
      price: '$399.00',
      piece: 125,
      availableColors: ['#FFC107', '#E91E63', '#4880FF']
    },
    {
      id: '4',
      image: '/images/products/macbook-laptop.svg',
      name: 'MacBook Air M2',
      category: 'Digital Product',
      price: '$1,199.00',
      piece: 63,
      availableColors: ['#FFC107', '#E91E63', '#00BCD4']
    },
    {
      id: '5',
      image: '/images/products/ipad-tablet.svg',
      name: 'iPad Pro 12.9',
      category: 'Digital Product',
      price: '$1,099.00',
      piece: 7,
      availableColors: ['#FFC107', '#E91E63', '#00BCD4']
    }
  ]);


  private readonly storageKey = 'dashstack-stock-v1';

  private nextId = 6;

  constructor() {
    this.restoreStock();
    this.checkStockLevels();
  }

  readonly stock = computed(() => this.stockSignal());

  private validQuantity(piece: number): boolean {
    return Number.isSafeInteger(piece) &&
      piece >= 0 && piece <= 10000000;
  }

  private normalizePrice(value: string): string | null {
    if (typeof value !== 'string') return null;

    const cleaned = value.trim()
      .replace(/^[$]/, '')
      .replace(/,/g, '');

    if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;

    const amount = Number(cleaned);

    if (!Number.isFinite(amount) || amount > 9999999) {
      return null;
    }

    return '$' + amount.toFixed(2);
  }

  private validateItem(item: ProductStock): boolean {
    return !!item &&
      typeof item.id === 'string' &&
      /^\d+$/.test(item.id) &&
      Number.isSafeInteger(Number(item.id)) &&
      Number(item.id) > 0 &&
      typeof item.name === 'string' &&
      !!item.name.trim() &&
      item.name.length <= 120 &&
      typeof item.category === 'string' &&
      !!item.category.trim() &&
      item.category.length <= 80 &&
      typeof item.image === 'string' &&
      this.normalizePrice(item.price) !== null &&
      this.validQuantity(item.piece) &&
      Array.isArray(item.availableColors) &&
      item.availableColors.length <= 12 &&
      item.availableColors.every(
        color => typeof color === 'string' &&
          /^#[0-9a-fA-F]{6}$/.test(color)
      );
  }

  private persistStock(): void {
    try {
      localStorage.setItem(
        this.storageKey,
        JSON.stringify({
          nextId: this.nextId,
          items: this.stockSignal()
        })
      );
    } catch {
      // In-memory operations remain available.
    }
  }

  private restoreStock(): void {
    try {
      const raw = localStorage.getItem(this.storageKey);
      if (!raw) return;

      const saved = JSON.parse(raw);

      if (!Array.isArray(saved?.items)) return;

      const items: ProductStock[] = saved.items;

      if (!items.every(item => this.validateItem(item))) return;

      if (new Set(items.map(item => item.id)).size !== items.length) {
        return;
      }

      this.nextId = Math.max(
        6,
        ...items.map(item => Number(item.id) + 1),
        Number.isSafeInteger(saved.nextId) ? saved.nextId : 6
      );

      const legacyImages: Record<string, string> = {
        'https://picsum.photos/seed/watch1/40/40': '/images/products/apple-watch-1.jpg',
        'https://picsum.photos/seed/phone1/40/40': '/images/products/surface-tablet.svg',
        'https://picsum.photos/seed/camera1/40/40': '/images/products/galaxy-phone.svg',
        'https://picsum.photos/seed/laptop1/40/40': '/images/products/macbook-laptop.svg',
        'https://picsum.photos/seed/mac/40/40': '/images/products/ipad-tablet.svg',
      };

      const migratedItems = items.map(item => ({
        ...item,
        image: legacyImages[item.image] ?? item.image
      }));

      this.stockSignal.set(migratedItems);

      if (items.some((item, index) =>
          item.image !== migratedItems[index].image)) {
        this.persistStock();
      }
    } catch {
      // Retain demo defaults if storage is invalid.
    }
  }

  addStock(input: Omit<ProductStock, 'id'>): ProductStock | null {
    const item: ProductStock = {
      ...input,
      id: String(this.nextId)
    };

    if (!this.validateItem(item)) return null;

    item.name = item.name.trim();
    item.category = item.category.trim();
    item.price = this.normalizePrice(item.price)!;
    item.availableColors = [...item.availableColors];

    this.nextId++;

    this.stockSignal.update(items => [item, ...items]);
    this.persistStock();
    this.checkStockLevels();

    return item;
  }

  updateItem(item: ProductStock): boolean {
    if (!this.validateItem(item)) return false;

    if (!this.stockSignal().some(p => p.id === item.id)) {
      return false;
    }

    this.stockSignal.update(items =>
      items.map(p => p.id === item.id ? {
        ...item,
        name: item.name.trim(),
        category: item.category.trim(),
        price: this.normalizePrice(item.price)!,
        availableColors: [...item.availableColors]
      } : p)
    );

    this.persistStock();
    this.checkStockLevels();

    return true;
  }

  updateStock(id: string, piece: number): boolean {
    const item = this.stockSignal().find(p => p.id === id);

    if (!item || !this.validQuantity(piece)) return false;

    return this.updateItem({ ...item, piece });
  }

  deleteStock(id: string): boolean {
    if (!this.stockSignal().some(p => p.id === id)) {
      return false;
    }

    this.stockSignal.update(items =>
      items.filter(item => item.id !== id)
    );

    this.notifiedLowStock.delete(id);
    this.persistStock();

    return true;
  }

  private checkStockLevels() {
    this.stockSignal().forEach(item => {
      if (item.piece < this.LOW_STOCK_THRESHOLD) {
        if (!this.notifiedLowStock.has(item.id)) {
          this.notificationService.addNotification({
            title: 'Low Stock Alert',
            message: `${item.name} is running low on stock (${item.piece} pieces left).`,
            type: 'stock'
          });
          this.notifiedLowStock.add(item.id);
        }
      } else {
        // If stock was replenished, allow another notification later if it drops again
        this.notifiedLowStock.delete(item.id);
      }
    });
  }
}
