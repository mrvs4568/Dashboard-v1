import { Injectable, signal, computed } from '@angular/core';

export interface Order {
  id: string;
  name: string;
  address: string;
  date: string;
  type: string;
  status: 'Completed' | 'Processing' | 'Rejected' | 'On Hold' | 'In Transit';
}

@Injectable({
  providedIn: 'root'
})
export class OrderService {
  private readonly defaultOrders: Order[] = [
    { id: '#00001', name: 'Christine Brooks', address: '089 Kutch Green Apt. 448', date: '14 Feb 2026', type: 'Health & Medicine', status: 'Completed' },
    { id: '#00002', name: 'Rosie Pearson', address: '979 Immanuel Ferry Suite 526', date: '14 Feb 2026', type: 'Book & Stationary', status: 'Processing' },
    { id: '#00003', name: 'Darrell Caldwell', address: '8587 Frida Ports', date: '14 Feb 2026', type: 'Services & Industry', status: 'Rejected' },
    { id: '#00004', name: 'Steve Jobs', address: '1 Apple Park Way', date: '24 Feb 2021', type: 'Electronics', status: 'Completed' },
    { id: '#00005', name: 'Bill Gates', address: '500 5th Ave, NY', date: '15 Oct 2021', type: 'Fashion & Beauty', status: 'On Hold' },
    { id: '#00006', name: 'Jeff Bezos', address: '410 Terry Ave N, Seattle', date: '01 Dec 2021', type: 'Home & Living', status: 'In Transit' },
    { id: '#00007', name: 'Elon Musk', address: '1 Rocket Road, Hawthorne', date: '20 Jan 2022', type: 'Mobile & Phone', status: 'Completed' },
    { id: '#00008', name: 'Mark Zuckerberg', address: '1 Hacker Way, Menlo Park', date: '14 May 2022', type: 'Accessories', status: 'Processing' },
    { id: '#00009', name: 'Sundar Pichai', address: '1600 Amphitheatre Pkwy', date: '10 Aug 2022', type: 'Health & Medicine', status: 'Completed' },
    { id: '#00010', name: 'Satya Nadella', address: 'One Microsoft Way', date: '18 Nov 2022', type: 'Mobile & Phone', status: 'On Hold' },
    { id: '#00011', name: 'Tim Cook', address: 'Infinite Loop, CA', date: '05 Mar 2023', type: 'Electronics', status: 'Completed' },
    { id: '#00012', name: 'Jack Dorsey', address: '1355 Market St, SF', date: '12 Jun 2023', type: 'Electronics', status: 'Rejected' },
    { id: '#00013', name: 'Reed Hastings', address: '100 Winchester Cir', date: '15 Jul 2023', type: 'Home & Living', status: 'Completed' },
    { id: '#00014', name: 'Jensen Huang', address: '2788 San Tomas Expy', date: '22 Sep 2023', type: 'Electronics', status: 'Processing' },
    { id: '#00015', name: 'Lisa Su', address: '2485 Augustine Dr', date: '30 Oct 2023', type: 'Electronics', status: 'In Transit' },
    { id: '#00016', name: 'Travis Kalanick', address: '1455 Market St, SF', date: '12 Nov 2023', type: 'Services & Industry', status: 'Completed' },
    { id: '#00017', name: 'Brian Chesky', address: '888 Brannan St, SF', date: '05 Dec 2023', type: 'Home & Living', status: 'Processing' },
    { id: '#00018', name: 'Evan Spiegel', address: '2700 Ocean Park Blvd', date: '18 Jan 2024', type: 'Mobile & Phone', status: 'On Hold' }
  ];

  private readonly storageKey = 'dashstack-orders-v1';

  readonly statuses: Order['status'][] = [
    'Completed', 'Processing', 'Rejected',
    'On Hold', 'In Transit'
  ];

  readonly types = [
    'Health & Medicine',
    'Book & Stationary',
    'Services & Industry',
    'Fashion & Beauty',
    'Home & Living',
    'Electronics',
    'Mobile & Phone',
    'Accessories'
  ];

  private nextId = 19;

  private readonly ordersSignal = signal<Order[]>(
    this.restoreOrders()
  );

  readonly orders = computed(() => this.ordersSignal());

  readonly summary = computed(() => {
    const orders = this.orders();

    return {
      total: orders.length,
      completed: orders.filter(
        o => o.status === 'Completed'
      ).length,
      processing: orders.filter(
        o => o.status === 'Processing'
      ).length,
      rejected: orders.filter(
        o => o.status === 'Rejected'
      ).length,
      onHold: orders.filter(
        o => o.status === 'On Hold'
      ).length,
      inTransit: orders.filter(
        o => o.status === 'In Transit'
      ).length
    };
  });

  private normalizeOrder(order: Order): Order | null {
    if (!order || typeof order !== 'object') return null;

    if (typeof order.id !== 'string' ||
        typeof order.name !== 'string' ||
        typeof order.address !== 'string' ||
        typeof order.date !== 'string' ||
        typeof order.type !== 'string') {
      return null;
    }

    const name = order.name.trim();
    const address = order.address.trim();
    const date = order.date.trim();
    const type = order.type.trim();

    if (!/^#[0-9]{5,}$/.test(order.id) ||
        !Number.isSafeInteger(Number(order.id.slice(1))) ||
        Number(order.id.slice(1)) < 1 ||
        !name || name.length > 120 ||
        !address || address.length > 250 ||
        !this.types.includes(type) ||
        !this.statuses.includes(order.status)) {
      return null;
    }

    const match = date.match(
      /^([0-9]{2}) ([A-Za-z]{3,4}) ([0-9]{4})$/
    );

    if (!match) return null;

    const months = [
      'Jan', 'Feb', 'Mar', 'Apr',
      'May', 'Jun', 'Jul', 'Aug',
      'Sep', 'Oct', 'Nov', 'Dec'
    ];

    const day = Number(match[1]);
    const month = months.indexOf(
      match[2].slice(0, 3)
    );
    const year = Number(match[3]);

    if (month === -1 || year < 1000 ||
        day < 1 || day > 31) {
      return null;
    }

    const parsed = new Date(
      Date.UTC(year, month, day)
    );

    if (parsed.getUTCFullYear() !== year ||
        parsed.getUTCMonth() !== month ||
        parsed.getUTCDate() !== day) {
      return null;
    }

    const normalizedDate =
      String(day).padStart(2, '0') + ' ' +
      months[month] + ' ' + year;

    return {
      id: order.id,
      name,
      address,
      date: normalizedDate,
      type,
      status: order.status
    };
  }

  createOrder(input: Omit<Order, 'id'>): Order | null {
    if (this.nextId >= Number.MAX_SAFE_INTEGER) {
      return null;
    }

    const id = '#' + String(this.nextId).padStart(5, '0');
    const order = this.normalizeOrder({ ...input, id });

    if (!order) return null;

    this.nextId++;

    this.ordersSignal.update(orders => [
      order, ...orders
    ]);

    this.persistOrders();
    return order;
  }

  addOrder(order: Order): boolean {
    const valid = this.normalizeOrder(order);

    if (!valid || this.orders().some(
      o => Number(o.id.slice(1)) === Number(valid.id.slice(1))
    )) {
      return false;
    }

    const numericId = Number(valid.id.slice(1));

    if (numericId >= Number.MAX_SAFE_INTEGER) {
      return false;
    }

    this.nextId = Math.max(this.nextId, numericId + 1);

    this.ordersSignal.update(orders => [
      valid, ...orders
    ]);

    this.persistOrders();
    return true;
  }

  updateOrder(order: Order): boolean {
    const valid = this.normalizeOrder(order);

    if (!valid || !this.orders().some(
      o => o.id === valid.id
    )) {
      return false;
    }

    this.ordersSignal.update(orders =>
      orders.map(o => o.id === valid.id ? valid : o)
    );

    this.persistOrders();
    return true;
  }

  updateOrderStatus(
    id: string,
    status: Order['status']
  ): boolean {
    return this.bulkUpdateStatus([id], status) > 0;
  }

  bulkUpdateStatus(
    ids: string[],
    status: Order['status']
  ): number {
    if (!this.statuses.includes(status)) return 0;

    const selected = new Set(ids);

    const count = this.orders().filter(
      o => selected.has(o.id)
    ).length;

    if (!count) return 0;

    this.ordersSignal.update(orders =>
      orders.map(o =>
        selected.has(o.id) ? { ...o, status } : o
      )
    );

    this.persistOrders();
    return count;
  }

  deleteOrder(id: string): boolean {
    return this.bulkDeleteOrders([id]) > 0;
  }

  bulkDeleteOrders(ids: string[]): number {
    const selected = new Set(ids);
    const before = this.orders().length;

    this.ordersSignal.update(orders =>
      orders.filter(o => !selected.has(o.id))
    );

    const removed = before - this.orders().length;

    if (removed) this.persistOrders();

    return removed;
  }

  private persistOrders(): void {
    try {
      localStorage.setItem(
        this.storageKey,
        JSON.stringify({
          nextId: this.nextId,
          orders: this.orders()
        })
      );
    } catch {
      // Keep in-memory functionality when storage is unavailable.
    }
  }

  private restoreOrders(): Order[] {
    const defaults = () =>
      this.defaultOrders.map(order => ({ ...order }));

    try {
      const raw = localStorage.getItem(this.storageKey);

      if (!raw) return defaults();

      const saved = JSON.parse(raw);

      if (!saved || !Array.isArray(saved.orders)) {
        return defaults();
      }

      const restored: Order[] = [];
      const ids = new Set<number>();
      let maxId = 0;

      for (const item of saved.orders) {
        const order = this.normalizeOrder(item);

        if (!order) return defaults();

        const numericId = Number(order.id.slice(1));

        if (ids.has(numericId) ||
            numericId >= Number.MAX_SAFE_INTEGER) {
          return defaults();
        }

        ids.add(numericId);
        restored.push(order);
        maxId = Math.max(maxId, numericId);
      }

      this.nextId = Math.max(
        19,
        maxId + 1,
        Number.isSafeInteger(saved.nextId)
          ? saved.nextId
          : 19
      );

      return restored;
    } catch {
      return defaults();
    }
  }
}
