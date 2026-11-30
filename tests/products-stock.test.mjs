import test, { beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import * as core from '@angular/core';

let storage;
let notifications;
let dialogs;
let snackMessages;

const dialogMock = {
  open(component, config) {
    const entry = {
      config,
      close: null
    };

    dialogs.push(entry);

    return {
      afterClosed: () => ({
        subscribe: callback => {
          entry.close = callback;
        }
      })
    };
  }
};

const popupDependencies = {
  '@angular/material/dialog': {
    MatDialog: dialogMock
  },
  '@angular/material/snack-bar': {
    MatSnackBar: {
      open: message => snackMessages.push(message)
    }
  }
};

function closeDialog(result) {
  dialogs.at(-1).close(result);
}

const clickEvent = {
  preventDefault() {},
  stopPropagation() {}
};

const popupResult = {
  name: 'New Demo Product',
  category: 'Electronics',
  price: '$45.00',
  image: '/images/products/product-placeholder.svg',
  quantity: 15,
  colors: '#4880FF'
};

function createDialog(data) {
  const Component = loadClass(
    'src/app/shared/components/product-dialog/product-dialog.component.ts',
    'ProductDialogComponent',
    {
      '@angular/material/dialog': {
        MAT_DIALOG_DATA: data,
        MatDialogRef: {
          close: result => closeDialog(result)
        }
      }
    }
  );

  return new Component();
}

const originalStorage = Object.getOwnPropertyDescriptor(
  globalThis, 'localStorage'
);

beforeEach(() => {
  storage = new Map();
  notifications = [];
  dialogs = [];
  snackMessages = [];

  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, String(value)),
      removeItem: key => storage.delete(key)
    }
  });
});

afterEach(() => {
  if (originalStorage) {
    Object.defineProperty(
      globalThis, 'localStorage', originalStorage
    );
  } else {
    delete globalThis.localStorage;
  }
});

function loadClass(path, className, dependencies = {}) {
  const source = readFileSync(path, 'utf8');

  const compiled = ts.transpileModule(source, {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
      experimentalDecorators: true
    }
  }).outputText;

  const module = { exports: {} };

  const mockRequire = name => {
    if (name === '@angular/core') {
      return {
        ...core,
        Injectable: () => target => target,
        Component: () => target => target,
        inject: token => token
      };
    }

    return dependencies[name] ?? {};
  };

  new Function('require', 'module', 'exports', compiled)(
    mockRequire, module, module.exports
  );

  return module.exports[className];
}

function createProducts() {
  const Service = loadClass(
    'src/app/core/product.service.ts',
    'ProductService'
  );

  return new Service();
}

function createStock() {
  const Service = loadClass(
    'src/app/core/product-stock.service.ts',
    'ProductStockService',
    {
      './services/notification.service': {
        NotificationService: {
          addNotification: notification =>
            notifications.push(notification)
        }
      }
    }
  );

  return new Service();
}

function createProductsComponent(service = createProducts()) {
  const Component = loadClass(
    'src/app/features/products/products.component.ts',
    'ProductsComponent',
    {
      ...popupDependencies,
      '../../core/product.service': {
        ProductService: service
      }
    }
  );

  return new Component();
}

function createStockComponent(service = createStock()) {
  const Component = loadClass(
    'src/app/features/product-stock/product-stock.component.ts',
    'ProductStockComponent',
    {
      ...popupDependencies,
      '../../core/product-stock.service': {
        ProductStockService: service
      }
    }
  );

  return new Component();
}

const productInput = {
  name: 'Test Product',
  price: '99.50',
  category: 'Electronics'
};

const stockInput = {
  name: 'Test Inventory',
  category: 'Electronics',
  price: '$125.00',
  piece: 30,
  image: '/images/products/apple-watch-1.jpg',
  availableColors: ['#4880FF']
};

test('Products: default catalog contains 12 products', () => {
  assert.equal(createProducts().products().length, 12);
});

test('Products: creates and normalizes a valid product', () => {
  const service = createProducts();
  const product = service.addProduct(productInput);

  assert.ok(product);
  assert.equal(product.price, '$99.50');
  assert.equal(service.products().length, 13);
});

test('Products: rejects invalid names and prices', () => {
  const service = createProducts();

  assert.equal(
    service.addProduct({ ...productInput, name: ' ' }),
    null
  );

  for (const price of ['-5', 'abc', '', '12.345']) {
    assert.equal(
      service.addProduct({ ...productInput, price }),
      null
    );
  }

  assert.equal(service.products().length, 12);
});

test('Products: updates name, price and category', () => {
  const service = createProducts();
  const product = service.products()[0];

  assert.equal(service.updateProduct({
    ...product,
    name: 'Updated Product',
    price: '150',
    category: 'Other'
  }), true);

  const updated = service.products()[0];

  assert.equal(updated.name, 'Updated Product');
  assert.equal(updated.price, '$150.00');
  assert.equal(updated.category, 'Other');
});

test('Products: rejects updates for missing products', () => {
  const service = createProducts();

  assert.equal(service.updateProduct({
    ...service.products()[0],
    id: 999
  }), false);
});

test('Products: deletes products without reusing IDs', () => {
  const service = createProducts();
  const first = service.addProduct(productInput);

  assert.equal(service.deleteProduct(first.id), true);
  assert.equal(service.deleteProduct(first.id), false);

  const second = service.addProduct(productInput);
  assert.ok(second.id > first.id);
});

test('Products: favorites survive service recreation', () => {
  const service = createProducts();

  service.toggleFavorite(1);

  const restored = createProducts();
  assert.ok(restored.favorites().some(p => p.id === 1));
});

test('Products: CRUD changes survive recreation', () => {
  const service = createProducts();
  const product = service.addProduct(productInput);

  service.updateProduct({
    ...product,
    name: 'Saved Product'
  });

  service.deleteProduct(1);

  const restored = createProducts();

  assert.equal(
    restored.products().find(p => p.id === product.id).name,
    'Saved Product'
  );

  assert.ok(!restored.products().some(p => p.id === 1));
});

test('Products: corrupted storage restores defaults', () => {
  storage.set('dashstack-products-v1', '{invalid');

  assert.equal(createProducts().products().length, 12);
});

test('Products: empty saved catalog remains empty', () => {
  const service = createProducts();

  for (const product of service.products()) {
    service.deleteProduct(product.id);
  }

  assert.equal(createProducts().products().length, 0);
});

test('Products UI: search ignores case and whitespace', () => {
  const component = createProductsComponent();

  component.updateSearch('  APPLE WATCH  ');

  assert.equal(component.filteredProducts().length, 1);
});

test('Products UI: category filtering resets pagination', () => {
  const component = createProductsComponent();

  component.currentPage.set(2);
  component.updateCategory('Electronics');

  assert.equal(component.currentPage(), 1);
  assert.ok(component.filteredProducts().every(
    p => p.category === 'Electronics'
  ));
});

test('Products UI: cancelling popup preserves original data', () => {
  const service = createProducts();
  const component = createProductsComponent(service);
  const product = service.products()[0];

  component.startEdit(clickEvent, product);

  assert.equal(dialogs.at(-1).config.data.mode, 'edit');

  const popup = createDialog(dialogs.at(-1).config.data);
  popup.name = 'Unsaved Name';
  popup.cancel();

  assert.equal(service.products()[0].name, product.name);
});

test('Products UI: creation requires popup Save', () => {
  const service = createProducts();
  const component = createProductsComponent(service);

  component.addNewProduct();
  assert.equal(service.products().length, 12);
  assert.equal(dialogs.at(-1).config.data.mode, 'add');

  const popup = createDialog(dialogs.at(-1).config.data);
  popup.name = popupResult.name;
  popup.price = '45';
  popup.category = popupResult.category;
  popup.save();

  assert.equal(service.products().length, 13);
  assert.equal(service.products()[0].price, '$45.00');
  assert.equal(service.products()[0].image, popupResult.image);
  assert.ok(snackMessages.length);
});

test('Products UI: invalid popup does not create a product', () => {
  const service = createProducts();
  const component = createProductsComponent(service);

  component.addNewProduct();

  const popup = createDialog(dialogs.at(-1).config.data);
  popup.name = '';
  popup.price = '-10';
  popup.save();

  assert.equal(service.products().length, 12);
  assert.ok(popup.error());
});

test('Products UI: empty results remain safe', () => {
  const component = createProductsComponent();

  component.updateSearch('nonexistent product');

  assert.equal(component.filteredProducts().length, 0);
  assert.equal(component.paginatedProducts().length, 0);
  assert.equal(component.totalPages(), 1);
});

test('Stock: default inventory contains five products', () => {
  assert.equal(createStock().stock().length, 5);
});

test('Stock: creates valid inventory records', () => {
  const service = createStock();

  assert.ok(service.addStock(stockInput));
  assert.equal(service.stock().length, 6);
});

test('Stock: rejects invalid quantities', () => {
  const service = createStock();

  for (const piece of [-1, 1.5, NaN, Infinity]) {
    assert.equal(service.addStock({
      ...stockInput, piece
    }), null);

    assert.equal(service.updateStock('1', piece), false);
  }
});

test('Stock: rejects invalid prices and colors', () => {
  const service = createStock();

  assert.equal(service.addStock({
    ...stockInput, price: 'invalid'
  }), null);

  assert.equal(service.addStock({
    ...stockInput, availableColors: ['invalid']
  }), null);
});

test('Stock: updates inventory quantity', () => {
  const service = createStock();

  assert.equal(service.updateStock('1', 50), true);
  assert.equal(service.stock()[0].piece, 50);
  assert.equal(service.updateStock('missing', 20), false);
});

test('Stock: allows zero quantity', () => {
  const service = createStock();

  assert.equal(service.updateStock('1', 0), true);
  assert.equal(service.stock()[0].piece, 0);
});

test('Stock: low-stock notification is not repeated', () => {
  const service = createStock();
  const initialCount = notifications.length;

  service.updateStock('1', 10);

  assert.equal(notifications.length, initialCount + 1);

  service.updateStock('1', 5);

  assert.equal(notifications.length, initialCount + 1);
});

test('Stock: replenishment resets notification eligibility', () => {
  const service = createStock();
  const initialCount = notifications.length;

  service.updateStock('1', 10);
  service.updateStock('1', 50);
  service.updateStock('1', 8);

  assert.equal(notifications.length, initialCount + 2);
});

test('Stock: deletion persists across recreation', () => {
  const service = createStock();

  assert.equal(service.deleteStock('1'), true);
  assert.equal(service.deleteStock('1'), false);

  assert.equal(createStock().stock().length, 4);
});

test('Stock: quantity changes persist across recreation', () => {
  const service = createStock();

  service.updateStock('1', 42);

  assert.equal(createStock().stock()[0].piece, 42);
});

test('Stock: corrupted storage restores defaults', () => {
  storage.set('dashstack-stock-v1', '{invalid');

  assert.equal(createStock().stock().length, 5);
});

test('Stock UI: default summary cards reconcile', () => {
  const component = createStockComponent();

  assert.equal(component.totalUnits(), 271);
  assert.equal(component.lowStockCount(), 2);
  assert.equal(component.outOfStockCount(), 0);
});

test('Stock UI: filters low and out-of-stock products', () => {
  const service = createStock();
  const component = createStockComponent(service);

  service.updateStock('1', 0);

  component.stockFilter.set('out');
  assert.equal(component.filteredStock().length, 1);

  component.stockFilter.set('low');
  assert.equal(component.filteredStock().length, 2);
});

test('Stock UI: search ignores case and whitespace', () => {
  const component = createStockComponent();

  component.searchTerm.set('  APPLE WATCH  ');

  assert.equal(component.filteredStock().length, 1);
});

test('Stock UI: quantity sorting works', () => {
  const component = createStockComponent();

  component.sortBy.set('low');

  const quantities = component.filteredStock().map(p => p.piece);

  assert.deepEqual(
    quantities,
    [...quantities].sort((a, b) => a - b)
  );
});

test('Stock UI: pagination limits rows to ten', () => {
  const service = createStock();

  for (let i = 0; i < 8; i++) {
    service.addStock({
      ...stockInput,
      name: 'Inventory ' + i
    });
  }

  const component = createStockComponent(service);

  assert.equal(component.totalPages(), 2);
  assert.equal(component.paginatedStock().length, 10);

  component.changePage(2);
  assert.equal(component.paginatedStock().length, 3);

  component.changePage(99);
  assert.equal(component.activePage(), 2);
});

test('Stock UI: cancelling popup preserves quantity', () => {
  const service = createStock();
  const component = createStockComponent(service);

  component.startEdit(service.stock()[0]);

  const popup = createDialog(dialogs.at(-1).config.data);
  popup.quantity = 999;
  popup.cancel();

  assert.equal(service.stock()[0].piece, 63);
});

test('Stock UI: invalid popup quantity prevents saving', () => {
  const service = createStock();
  const component = createStockComponent(service);

  component.startEdit(service.stock()[0]);

  const popup = createDialog(dialogs.at(-1).config.data);
  popup.quantity = -1;
  popup.save();

  assert.equal(service.stock()[0].piece, 63);
  assert.ok(popup.error());
});


test('Products UI: popup edits existing product', () => {
  const service = createProducts();
  const component = createProductsComponent(service);
  const product = service.products()[0];

  component.startEdit(clickEvent, product);

  closeDialog({
    ...popupResult,
    name: 'Updated Product',
    price: '$89.99'
  });

  const updated = service.products().find(p => p.id === product.id);

  assert.equal(updated.name, 'Updated Product');
  assert.equal(updated.price, '$89.99');
  assert.equal(updated.image, popupResult.image);
  assert.deepEqual(updated.images, [popupResult.image]);
});

test('Products UI: delete requires confirmation', () => {
  const service = createProducts();
  const component = createProductsComponent(service);
  const product = service.products()[0];

  component.deleteProduct(clickEvent, product);
  closeDialog(false);
  assert.equal(service.products().length, 12);

  component.deleteProduct(clickEvent, product);
  closeDialog(true);
  assert.equal(service.products().length, 11);
});

test('Products UI: unrated products are not popular products', () => {
  const service = createProducts();
  const component = createProductsComponent(service);
  const product = service.addProduct(productInput);

  const popular = component.trendingSlides().flat();

  assert.ok(!popular.some(p => p.id === product.id));
  assert.ok(popular.every(p => p.reviews > 0));
});

test('Products UI: popular products ordered by reviews', () => {
  const component = createProductsComponent();
  const reviews = component.trendingSlides()
    .flat().map(p => p.reviews);

  assert.deepEqual(reviews, [...reviews].sort((a,b) => b-a));
});

test('Stock UI: popup creates inventory product', () => {
  const service = createStock();
  const component = createStockComponent(service);

  component.startAdd();
  assert.equal(component.stock().length, 5);

  closeDialog(popupResult);

  assert.equal(component.stock().length, 6);
  assert.equal(component.totalUnits(), 286);
  assert.equal(component.lowStockCount(), 3);
});

test('Stock UI: popup updates inventory to zero quantity', () => {
  const service = createStock();
  const component = createStockComponent(service);

  component.startEdit(service.stock()[0]);
  closeDialog({ ...popupResult, quantity: 0 });

  assert.equal(component.outOfStockCount(), 1);
  assert.equal(component.totalUnits(), 208);
});

test('Stock UI: deletion requires confirmation', () => {
  const service = createStock();
  const component = createStockComponent(service);
  const item = service.stock()[0];

  component.deleteItem(item);
  closeDialog(false);
  assert.equal(component.stock().length, 5);

  component.deleteItem(item);
  closeDialog(true);
  assert.equal(component.stock().length, 4);
});

test('Stock UI: popup rejects invalid colors', () => {
  const service = createStock();
  const component = createStockComponent(service);

  component.startAdd();

  const popup = createDialog(dialogs.at(-1).config.data);
  popup.name = 'Inventory Test';
  popup.price = '50';
  popup.colors = 'invalid-color';
  popup.save();

  assert.ok(popup.error());
  assert.equal(component.stock().length, 5);
});

test('Product dialog: adds and removes selected colors', () => {
  const popup = createDialog({
    mode: 'add',
    inventory: true
  });

  popup.selectedColor = '#ff0000';
  popup.addColor();

  popup.selectedColor = '#0000ff';
  popup.addColor();

  assert.deepEqual(
    popup.selectedColors,
    ['#FF0000', '#0000FF']
  );

  popup.removeColor('#FF0000');

  assert.deepEqual(
    popup.selectedColors,
    ['#0000FF']
  );
});

test('Product dialog: prevents duplicate colors', () => {
  const popup = createDialog({
    mode: 'add',
    inventory: true
  });

  popup.selectedColor = '#4880ff';
  popup.addColor();
  popup.addColor();

  assert.equal(popup.selectedColors.length, 1);
});

test('Product dialog: limits selection to 12 colors', () => {
  const popup = createDialog({
    mode: 'add',
    inventory: true
  });

  for (let i = 0; i < 13; i++) {
    popup.selectedColor =
      '#' + i.toString(16).padStart(6, '0');

    popup.addColor();
  }

  assert.equal(popup.selectedColors.length, 12);
  assert.ok(popup.error());
});

test('Stock: legacy image migration preserves inventory', () => {
  const service = createStock();

  const items = service.stock().map(item => ({
    ...item
  }));

  items[0].image =
    'https://picsum.photos/seed/watch1/40/40';

  items[0].piece = 42;

  storage.set('dashstack-stock-v1', JSON.stringify({
    nextId: 6,
    items
  }));

  const restored = createStock().stock();

  assert.equal(restored[0].piece, 42);
  assert.equal(
    restored[0].image,
    '/images/products/apple-watch-1.jpg'
  );
  assert.equal(restored.length, 5);
});

test('Stock: migration preserves custom uploaded images', () => {
  const service = createStock();

  const items = service.stock().map(item => ({
    ...item
  }));

  const customImage = 'data:image/png;base64,AAAA';

  items[0].image = customImage;

  storage.set('dashstack-stock-v1', JSON.stringify({
    nextId: 6,
    items
  }));

  assert.equal(
    createStock().stock()[0].image,
    customImage
  );
});

function createActualCart(service) {
  const Service = loadClass(
    'src/app/core/cart.service.ts',
    'CartService',
    {
      './product.service': {
        ProductService: service
      }
    }
  );

  return new Service();
}

function createProductDetail(id = '1', service = createProducts()) {
  let routeCallback;
  const cart = createActualCart(service);

  const paramMap = {
    pipe() {
      return this;
    },
    subscribe(callback) {
      routeCallback = callback;
      callback({ get: () => id });
    }
  };

  const Component = loadClass(
    'src/app/features/products/product-detail.component.ts',
    'ProductDetailComponent',
    {
      ...popupDependencies,
      '@angular/router': {
        ActivatedRoute: { paramMap }
      },
      '@angular/core/rxjs-interop': {
        takeUntilDestroyed: () => source => source
      },
      '../../core/product.service': {
        ProductService: service
      },
      '../../core/cart.service': {
        CartService: cart
      }
    }
  );

  const component = new Component();
  component.ngOnInit();

  return {
    component,
    service,
    cart,
    navigate: id => routeCallback({ get: () => id })
  };
}

function createFavoritesComponent(service = createProducts()) {
  const cart = createActualCart(service);

  const Component = loadClass(
    'src/app/features/favorites/favorites.component.ts',
    'FavoritesComponent',
    {
      ...popupDependencies,
      '../../core/product.service': {
        ProductService: service
      },
      '../../core/cart.service': {
        CartService: cart
      }
    }
  );

  return {
    component: new Component(),
    service,
    cart
  };
}

test('Product Details: valid ID loads correct product', () => {
  const { component } = createProductDetail('1');

  assert.equal(component.product().id, 1);
  assert.equal(component.product().name, 'Apple Watch Series 4');
  assert.equal(component.quantity(), 1);
});

test('Product Details: invalid IDs remain safe', () => {
  const { component, navigate } = createProductDetail();

  for (const id of [
    null, '', 'abc', '0', '-1', '1.5',
    '1e0', '999999', '9007199254740992'
  ]) {
    navigate(id);
    assert.equal(component.product(), undefined);
  }
});

test('Product Details: route changes reset selection', () => {
  const { component, navigate } = createProductDetail();

  component.updateQty(1);
  component.selectImage(component.images()[1]);

  navigate('2');

  assert.equal(component.product().id, 2);
  assert.equal(component.quantity(), 1);
  assert.equal(component.activeImage(), component.images()[0]);
});

test('Product Details: image selection validates gallery', () => {
  const { component } = createProductDetail();
  const images = component.images();

  assert.ok(images.length > 1);

  component.selectImage(images[1]);
  assert.equal(component.activeImage(), images[1]);

  component.selectImage('/invalid-image.png');
  assert.equal(component.activeImage(), images[1]);
});

test('Product Details: quantity remains between 1 and 99', () => {
  const { component } = createProductDetail();

  component.updateQty(-1);
  assert.equal(component.quantity(), 1);

  for (const delta of [2, 0.5, NaN, Infinity]) {
    component.updateQty(delta);
  }

  assert.equal(component.quantity(), 1);

  for (let i = 0; i < 150; i++) {
    component.updateQty(1);
  }

  assert.equal(component.quantity(), 99);

  for (let i = 0; i < 150; i++) {
    component.updateQty(-1);
  }

  assert.equal(component.quantity(), 1);
});

test('Product Details: adds selected quantity to real cart', () => {
  const { component, cart } = createProductDetail();

  component.updateQty(1);
  component.updateQty(1);
  component.addToCart();

  assert.equal(cart.itemCount(), 3);
  assert.equal(cart.subtotalCents(), 36000);
  assert.match(snackMessages.at(-1), /added to cart/i);
});

test('Product Details: favorite state follows catalog', () => {
  const { component, service } = createProductDetail();

  const original = !!component.product().isFavorite;

  component.toggleWishlist();

  assert.equal(component.product().isFavorite, !original);

  service.toggleFavorite(1);

  assert.equal(component.product().isFavorite, original);
});

test('Product Details: reflects updated catalog price', () => {
  const { component, service } = createProductDetail();

  assert.equal(service.updateProduct({
    ...component.product(),
    price: '$150.00'
  }), true);

  assert.equal(component.product().price, '$150.00');
});

test('Product Details: deleted product becomes unavailable', () => {
  const { component, service, cart } = createProductDetail();

  service.deleteProduct(1);

  assert.equal(component.product(), undefined);

  component.addToCart();
  assert.equal(cart.itemCount(), 0);
});

test('Favorites: cancelling actual popup preserves product', () => {
  const { component, service } = createFavoritesComponent();

  const product = service.products()[0];
  const originalPrice = product.price;
  const originalName = product.name;

  component.openEdit(product);

  const popup = createDialog(dialogs.at(-1).config.data);

  popup.price = '$999.00';
  popup.name = 'Cancelled Name';
  popup.cancel();

  const current = service.products()
    .find(item => item.id === product.id);

  assert.equal(current.price, originalPrice);
  assert.equal(current.name, originalName);
  assert.equal(snackMessages.length, 0);
});

test('Favorites: saving actual popup updates catalog', () => {
  const { component, service } = createFavoritesComponent();

  const product = service.products()[0];

  component.openEdit(product);

  const popup = createDialog(dialogs.at(-1).config.data);

  popup.name = 'Updated Favorite Watch';
  popup.price = '$135.00';
  popup.save();

  const current = service.products()
    .find(item => item.id === product.id);

  assert.equal(current.name, 'Updated Favorite Watch');
  assert.equal(current.price, '$135.00');
  assert.equal(current.isFavorite, product.isFavorite);
});

test('Favorites: adds product to real cart', () => {
  const { component, service, cart } =
    createFavoritesComponent();

  component.addToCart(service.products()[0]);

  assert.equal(cart.itemCount(), 1);
  assert.equal(cart.subtotalCents(), 12000);
});

test('Favorites: removal does not delete catalog product', () => {
  const { component, service } = createFavoritesComponent();

  const product = service.products()[0];

  if (!product.isFavorite) {
    service.toggleFavorite(product.id);
  }

  const favorite = service.products()
    .find(item => item.id === product.id);

  component.toggleFavorite(clickEvent, favorite);

  assert.equal(
    service.favorites().some(item => item.id === product.id),
    false
  );

  assert.equal(
    service.products().some(item => item.id === product.id),
    true
  );
});

test('Favorites: editing synchronizes existing cart price', () => {
  const { component, service, cart } =
    createFavoritesComponent();

  const product = service.products()[0];

  component.addToCart(product);
  component.openEdit(product);

  const popup = createDialog(dialogs.at(-1).config.data);

  popup.price = '$140.00';
  popup.save();

  assert.equal(cart.itemCount(), 1);
  assert.equal(cart.subtotalCents(), 14000);
});
