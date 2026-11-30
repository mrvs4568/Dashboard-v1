import { Injectable, signal, computed } from '@angular/core';

export interface Review {
  id: string;
  user: string;
  rating: number;
  comment: string;
  date: string;
  avatar?: string;
}

export interface Specification {
  label: string;
  value: string;
}

export interface Product {
  id: number;
  name: string;
  price: string;
  oldPrice?: string;
  rating: number;
  reviews: number;
  image: string;
  images?: string[];
  currentImageIndex?: number;
  category: string;
  badge?: string;
  badgeColor?: string;
  isEditing?: boolean;
  isFavorite?: boolean;
  description?: string;
  specifications?: Specification[];
  productReviews?: Review[];
}

@Injectable({
  providedIn: 'root'
})
export class ProductService {
  private productsSignal = signal<Product[]>([
    {
      id: 1,
      name: 'Apple Watch Series 4',
      price: '$120.00',
      oldPrice: '$150.00',
      rating: 4.8,
      reviews: 120,
      image: '/images/products/apple-watch-1.jpg',
      images: [
        '/images/products/apple-watch-1.jpg',
        '/images/products/apple-watch-2.jpg'
      ],
      currentImageIndex: 0,
      category: 'Electronics',
      badge: 'New',
      badgeColor: '#00B69B',
      description: 'The redefined Apple Watch Series 4. Radically re-engineered and redesigned to help you stay even more active, healthy, and connected.',
      specifications: [
        { label: 'Display', value: 'LTPO OLED Retina display' },
        { label: 'Processor', value: 'S4 with 64-bit dual-core processor' },
        { label: 'Sensors', value: 'Electrical heart sensor, Second-gen optical heart sensor' },
        { label: 'Water Resistance', value: '50 meters' }
      ],
      productReviews: [
        { id: '1', user: 'Jason Borne', rating: 5, comment: 'Best watch I ever had. The battery life is impressive!', date: '2023-10-12', avatar: 'https://i.pravatar.cc/150?u=jason' },
        { id: '2', user: 'Sarah Connor', rating: 4, comment: 'Great for tracking my workouts.', date: '2023-09-25', avatar: 'https://i.pravatar.cc/150?u=sarah' }
      ]
    },
    {
      id: 2,
      name: 'Microsoft Surface Laptop',
      price: '$899.00',
      rating: 4.5,
      reviews: 85,
      image: 'https://images.unsplash.com/photo-1496181133206-80ce9b88a853?w=400&q=80',
      images: [
        'https://images.unsplash.com/photo-1496181133206-80ce9b88a853?w=400&q=80',
        'https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?w=400&q=80'
      ],
      currentImageIndex: 0,
      category: 'Electronics'
    },
    {
      id: 3,
      name: 'iPhone 13 Pro Max',
      price: '$1099.00',
      rating: 4.9,
      reviews: 240,
      image: 'https://images.unsplash.com/photo-1510557880182-3d4d3cba35a5?w=400&q=80',
      images: [
        'https://images.unsplash.com/photo-1510557880182-3d4d3cba35a5?w=400&q=80',
        'https://images.unsplash.com/photo-1603891128711-11b4b03bb138?w=400&q=80',
        'https://images.unsplash.com/photo-1616348436168-de43ad0db179?w=400&q=80'
      ],
      currentImageIndex: 0,
      category: 'Electronics',
      badge: 'Hot',
      badgeColor: '#F93C65'
    },
    {
      id: 4,
      name: 'Noise Cancelling Headphones',
      price: '$299.00',
      rating: 4.7,
      reviews: 156,
      image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=400&q=80',
      category: 'Electronics'
    },
    {
      id: 5,
      name: 'Cozy Wool Sweater',
      price: '$45.00',
      oldPrice: '$60.00',
      rating: 4.2,
      reviews: 42,
      image: '/images/products/wool-sweater.jpg',
      category: 'Fashion'
    },
    {
      id: 6,
      name: 'Classic White Sneakers',
      price: '$75.00',
      rating: 4.6,
      reviews: 98,
      image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=400&q=80',
      category: 'Fashion',
      badge: 'Sale',
      badgeColor: '#FFA800'
    },
    {
      id: 7,
      name: 'Modern Sofa',
      price: '$650.00',
      rating: 4.6,
      reviews: 28,
      image: 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=400&q=80',
      category: 'Furniture'
    },
    {
      id: 8,
      name: 'Leather Watch',
      price: '$85.00',
      oldPrice: '$110.00',
      rating: 4.4,
      reviews: 56,
      image: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=400&q=80',
      category: 'Fashion'
    },
    {
      id: 9,
      name: 'Running Shoes',
      price: '$120.00',
      rating: 4.8,
      reviews: 156,
      image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=400&q=80',
      category: 'Sports',
      badge: 'Best Seller',
      badgeColor: '#4880FF'
    },
    {
      id: 10,
      name: 'Yoga Mat',
      price: '$25.00',
      rating: 4.3,
      reviews: 88,
      image: 'https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?w=400&q=80',
      category: 'Sports'
    },
    {
      id: 11,
      name: 'Minimalist Clock',
      price: '$45.00',
      rating: 4.5,
      reviews: 32,
      image: 'https://images.unsplash.com/photo-1563861826100-9cb868fdbe1c?w=400&q=80',
      category: 'Furniture'
    },
    {
      id: 12,
      name: 'Wireless Mouse',
      price: '$29.00',
      rating: 4.1,
      reviews: 112,
      image: 'https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?w=400&q=80',
      category: 'Electronics'
    }
  ]);


  private nextProductId = Math.max(
    0, ...this.productsSignal().map(p => p.id)
  ) + 1;


  private readonly storageKey = 'dashstack-products-v1';

  constructor() {
    this.restoreProducts();
  }

  private persistProducts(): void {
    try {
      localStorage.setItem(
        this.storageKey,
        JSON.stringify({
          nextId: this.nextProductId,
          products: this.productsSignal().map(product => ({
            ...product,
            isEditing: false
          }))
        })
      );
    } catch {
      // Keep in-memory functionality when storage is unavailable.
    }
  }

  private restoreProducts(): void {
    try {
      const raw = localStorage.getItem(this.storageKey);
      if (!raw) return;

      const saved = JSON.parse(raw);

      if (!saved || !Array.isArray(saved.products)) return;

      const ids = new Set<number>();

      const valid = saved.products.every((p: Product) => {
        if (!p ||
            !Number.isSafeInteger(p.id) ||
            p.id <= 0 ||
            ids.has(p.id) ||
            typeof p.name !== 'string' ||
            !p.name.trim() ||
            p.name.length > 120 ||
            typeof p.category !== 'string' ||
            !p.category.trim() ||
            typeof p.image !== 'string' ||
            this.normalizePrice(p.price) === null ||
            typeof p.rating !== 'number' ||
            !Number.isFinite(p.rating) ||
            p.rating < 0 || p.rating > 5 ||
            !Number.isSafeInteger(p.reviews) ||
            p.reviews < 0 ||
            (p.images !== undefined &&
              (!Array.isArray(p.images) ||
                !p.images.every(img => typeof img === 'string')))) {
          return false;
        }

        ids.add(p.id);
        return true;
      });

      if (!valid) return;

      const restored: Product[] = saved.products.map(
        (p: Product) => ({
          ...p,
          isEditing: false,
          currentImageIndex: 0
        })
      );

      const minimumNextId =
        Math.max(0, ...restored.map(p => p.id)) + 1;

      this.nextProductId = Math.max(
        minimumNextId,
        Number.isSafeInteger(saved.nextId)
          ? saved.nextId : minimumNextId
      );

      this.productsSignal.set(restored);
    } catch {
      // Invalid or inaccessible storage retains demo defaults.
    }
  }

  products = this.productsSignal.asReadonly();

  favorites = computed(() => this.productsSignal().filter(p => p.isFavorite));

  toggleFavorite(productId: number) {
    this.productsSignal.update(products => 
      products.map(p => p.id === productId ? { ...p, isFavorite: !p.isFavorite } : p)
    );
    this.persistProducts();
  }

  normalizePrice(value: string): string | null {
    if (typeof value !== 'string') return null;

    const cleaned = value.trim().replace(/^[$]/, '').replace(/,/g, '');

    if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) {
      return null;
    }

    const amount = Number(cleaned);

    if (!Number.isFinite(amount) || amount < 0 || amount > 9999999) {
      return null;
    }

    return '$' + amount.toFixed(2);
  }

  updateProduct(updatedProduct: Product): boolean {
    const name = updatedProduct.name.trim();
    const price = this.normalizePrice(updatedProduct.price);
    const category = updatedProduct.category.trim();

    if (!name || name.length > 120 || price === null || !category) {
      return false;
    }

    if (!this.productsSignal().some(p => p.id === updatedProduct.id)) {
      return false;
    }

    this.productsSignal.update(products =>
      products.map(p => p.id === updatedProduct.id
        ? {
            ...updatedProduct,
            name,
            price,
            category,
            isEditing: false
          }
        : p)
    );

    this.persistProducts();
    return true;
  }

  addProduct(product: Partial<Product>): Product | null {
    const name = (product.name ?? 'New Product').trim();
    const price = this.normalizePrice(product.price ?? '$0.00');
    const category = (product.category ?? 'Other').trim();

    if (!name || name.length > 120 || price === null || !category) {
      return null;
    }

    const newProduct: Product = {
      ...product,
      id: this.nextProductId++,
      name,
      price,
      category,
      rating: product.rating ?? 0,
      reviews: product.reviews ?? 0,
      image: product.image ||
        '/images/products/product-placeholder.svg',
      isFavorite: product.isFavorite ?? false
    };

    this.productsSignal.update(products =>
      [newProduct, ...products]
    );

    this.persistProducts();
    return newProduct;
  }

  deleteProduct(productId: number): boolean {
    if (!this.productsSignal().some(p => p.id === productId)) {
      return false;
    }

    this.productsSignal.update(products =>
      products.filter(p => p.id !== productId)
    );

    this.persistProducts();
    return true;
  }

  nextImage(productId: number) {
    this.productsSignal.update(products => 
      products.map(p => {
        if (p.id === productId && p.images?.length) {
          const nextIndex = ((p.currentImageIndex || 0) + 1) % p.images.length;
          return { ...p, currentImageIndex: nextIndex };
        }
        return p;
      })
    );
  }

  prevImage(productId: number) {
    this.productsSignal.update(products => 
      products.map(p => {
        if (p.id === productId && p.images?.length) {
          const prevIndex = ((p.currentImageIndex || 0) - 1 + p.images.length) % p.images.length;
          return { ...p, currentImageIndex: prevIndex };
        }
        return p;
      })
    );
  }
}
