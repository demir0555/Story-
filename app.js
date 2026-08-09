// ==========================================
// ИНТЕРНЕТ-МАГАЗИН — ДВИЖОК УПРАВЛЕНИЯ И ПОКУПОК
// ==========================================

// Глобальное состояние
const state = {
  // Товары сохраняются в памяти браузера (LocalStorage)
  products: JSON.parse(localStorage.getItem('my_shop_products') || '[]'),
  cart: JSON.parse(localStorage.getItem('my_shop_cart') || '[]'),
  orders: JSON.parse(localStorage.getItem('my_shop_orders') || '[]'),
  filters: {
    search: '',
    category: 'all',
    sortBy: 'newest',
    inStockOnly: false,
    onSaleOnly: false
  },
  editingProductId: null,
  currentUploadedImage: null
};

// ==========================================
// 1. УВЕДОМЛЕНИЯ (TOASTS)
// ==========================================
function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = 'toast bg-slate-900 text-white px-4 py-3 rounded-xl shadow-lg flex items-center justify-between gap-3 text-sm border border-slate-700 pointer-events-auto';

  let icon = 'ℹ️';
  if (type === 'success') icon = '✅';
  if (type === 'warn') icon = '⚠️';
  if (type === 'error') icon = '❌';

  toast.innerHTML = `
    <div class="flex items-center gap-2.5">
      <span>${icon}</span>
      <span class="text-slate-100 font-medium">${message}</span>
    </div>
    <button onclick="this.parentElement.remove()" class="text-slate-400 hover:text-white text-xs ml-2">✕</button>
  `;

  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(10px)';
    setTimeout(() => toast.remove(), 250);
  }, 3500);
}

// Форматирование рублей
function formatPrice(num) {
  return Number(num || 0).toLocaleString('ru-RU') + ' ₽';
}

// ==========================================
// 2. ОТРИСОВКА КАТАЛОГА ТОВАРОВ
// ==========================================
function renderCatalog() {
  const grid = document.getElementById('products-grid');
  const emptyState = document.getElementById('catalog-empty-state');
  const countBadge = document.getElementById('products-count');
  const categoryContainer = document.getElementById('category-filter-container');
  if (!grid) return;

  // Обновление списка категорий
  updateCategoryPills(categoryContainer);

  // Фильтрация товаров
  let filtered = state.products.filter(p => {
    // Поиск
    if (state.filters.search) {
      const q = state.filters.search.toLowerCase().trim();
      const matchTitle = (p.title || '').toLowerCase().includes(q);
      const matchDesc = (p.description || '').toLowerCase().includes(q);
      const matchCat = (p.category || '').toLowerCase().includes(q);
      if (!matchTitle && !matchDesc && !matchCat) return false;
    }

    // Категория
    if (state.filters.category !== 'all' && p.category !== state.filters.category) {
      return false;
    }

    // Только в наличии
    if (state.filters.inStockOnly && Number(p.stock) <= 0) {
      return false;
    }

    // Со скидкой
    if (state.filters.onSaleOnly && (!p.oldPrice || Number(p.oldPrice) <= Number(p.price))) {
      return false;
    }

    return true;
  });

  // Сортировка
  if (state.filters.sortBy === 'price-asc') {
    filtered.sort((a, b) => Number(a.price) - Number(b.price));
  } else if (state.filters.sortBy === 'price-desc') {
    filtered.sort((a, b) => Number(b.price) - Number(a.price));
  } else if (state.filters.sortBy === 'title') {
    filtered.sort((a, b) => (a.title || '').localeCompare(b.title || ''));
  } else {
    // newest
    filtered.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  }

  if (countBadge) {
    countBadge.textContent = `Товаров: ${filtered.length}`;
  }

  // Если каталог вообще пустой (нет добавленных товаров)
  if (state.products.length === 0) {
    grid.innerHTML = '';
    if (emptyState) emptyState.classList.remove('hidden');
    return;
  } else {
    if (emptyState) emptyState.classList.add('hidden');
  }

  // Если товары есть, но фильтр ничего не нашел
  if (filtered.length === 0) {
    grid.innerHTML = `
      <div class="col-span-full py-16 text-center bg-white rounded-2xl border border-slate-200 p-8">
        <div class="text-4xl mb-3">🔍</div>
        <h3 class="text-base font-semibold text-slate-800 mb-1">Ничего не найдено</h3>
        <p class="text-sm text-slate-500 mb-4">Попробуйте изменить запрос поиска или сбросить фильтры.</p>
        <button onclick="resetFilters()" class="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium rounded-lg">
          Сбросить фильтры
        </button>
      </div>
    `;
    return;
  }

  grid.innerHTML = filtered.map(product => {
    const hasDiscount = product.oldPrice && Number(product.oldPrice) > Number(product.price);
    const discountPercent = hasDiscount 
      ? Math.round(((Number(product.oldPrice) - Number(product.price)) / Number(product.oldPrice)) * 100)
      : null;
    const isOutOfStock = Number(product.stock) <= 0;

    return `
      <div class="bg-white rounded-2xl border border-slate-200 overflow-hidden hover:shadow-md transition-shadow flex flex-col justify-between group">
        <div>
          <!-- Изображение товара -->
          <div class="relative w-full h-52 bg-slate-50 border-b border-slate-100 flex items-center justify-center overflow-hidden cursor-pointer" onclick="openProductDetail('${product.id}')">
            ${product.image ? `
              <img src="${product.image}" alt="${escapeHtml(product.title)}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300">
            ` : `
              <div class="text-5xl text-slate-300">📦</div>
            `}

            <!-- Бейджи -->
            <div class="absolute top-3 left-3 flex flex-col gap-1.5">
              ${hasDiscount ? `
                <span class="bg-rose-500 text-white text-xs font-semibold px-2 py-0.5 rounded-md shadow-sm">
                  -${discountPercent}%
                </span>
              ` : ''}
              ${product.category ? `
                <span class="bg-slate-900/80 backdrop-blur-sm text-white text-[11px] font-medium px-2 py-0.5 rounded-md">
                  ${escapeHtml(product.category)}
                </span>
              ` : ''}
            </div>

            <!-- Кнопки управления товаром (Редактировать / Удалить) -->
            <div class="absolute top-3 right-3 flex items-center gap-1.5 opacity-90 sm:opacity-0 group-hover:opacity-100 transition-opacity">
              <button onclick="event.stopPropagation(); openEditProduct('${product.id}')" title="Редактировать товар" class="w-8 h-8 bg-white/90 hover:bg-white text-slate-700 rounded-lg shadow-sm border border-slate-200 flex items-center justify-center text-xs">
                ✏️
              </button>
              <button onclick="event.stopPropagation(); deleteProduct('${product.id}')" title="Удалить товар" class="w-8 h-8 bg-white/90 hover:bg-rose-50 text-rose-600 rounded-lg shadow-sm border border-slate-200 flex items-center justify-center text-xs">
                🗑️
              </button>
            </div>
          </div>

          <!-- Описание и цена -->
          <div class="p-4">
            <h3 onclick="openProductDetail('${product.id}')" class="font-semibold text-slate-900 text-base mb-1 line-clamp-1 hover:text-blue-600 cursor-pointer transition-colors">
              ${escapeHtml(product.title)}
            </h3>
            
            <p class="text-xs text-slate-500 line-clamp-2 mb-3 min-h-[32px]">
              ${escapeHtml(product.description || 'Описание отсутствует')}
            </p>

            <div class="flex items-baseline gap-2 mb-3">
              <span class="text-lg font-bold text-slate-900">
                ${formatPrice(product.price)}
              </span>
              ${hasDiscount ? `
                <span class="text-xs text-slate-400 line-through">
                  ${formatPrice(product.oldPrice)}
                </span>
              ` : ''}
            </div>

            <!-- Наличие -->
            <div class="text-xs text-slate-500 mb-2 flex items-center gap-1.5">
              ${isOutOfStock ? `
                <span class="w-2 h-2 rounded-full bg-rose-500"></span>
                <span class="text-rose-600 font-medium">Нет в наличии</span>
              ` : `
                <span class="w-2 h-2 rounded-full bg-emerald-500"></span>
                <span>В наличии: <b>${product.stock || 1} шт.</b></span>
              `}
            </div>
          </div>
        </div>

        <!-- Кнопка добавления в корзину -->
        <div class="p-4 pt-0">
          <button 
            onclick="addToCart('${product.id}')" 
            ${isOutOfStock ? 'disabled' : ''}
            class="w-full py-2.5 px-4 rounded-xl text-sm font-medium transition-all flex items-center justify-center gap-2 ${
              isOutOfStock 
                ? 'bg-slate-100 text-slate-400 cursor-not-allowed' 
                : 'bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white shadow-sm'
            }"
          >
            <span>🛒</span>
            <span>${isOutOfStock ? 'Раскуплено' : 'В корзину'}</span>
          </button>
        </div>
      </div>
    `;
  }).join('');
}

// Обновление плашек категорий
function updateCategoryPills(container) {
  if (!container) return;

  const categories = Array.from(
    new Set(state.products.map(p => p.category).filter(Boolean))
  );

  let html = `
    <button onclick="setCategory('all')" class="px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
      state.filters.category === 'all' 
        ? 'bg-blue-600 text-white' 
        : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
    }">
      Все товары (${state.products.length})
    </button>
  `;

  categories.forEach(cat => {
    const count = state.products.filter(p => p.category === cat).length;
    html += `
      <button onclick="setCategory('${escapeHtml(cat)}')" class="px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
        state.filters.category === cat 
          ? 'bg-blue-600 text-white' 
          : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
      }">
        ${escapeHtml(cat)} (${count})
      </button>
    `;
  });

  container.innerHTML = html;
}

// ==========================================
// 3. ДОБАВЛЕНИЕ И РЕДАКТИРОВАНИЕ ТОВАРА (CRUD)
// ==========================================
function openAddProductModal() {
  state.editingProductId = null;
  state.currentUploadedImage = null;

  const form = document.getElementById('product-form');
  if (form) form.reset();

  const titleElem = document.getElementById('product-modal-title');
  const submitBtn = document.getElementById('product-modal-submit');
  const preview = document.getElementById('image-preview-container');

  if (titleElem) titleElem.textContent = 'Добавить новый товар';
  if (submitBtn) submitBtn.textContent = 'Сохранить и выложить товар';
  if (preview) preview.innerHTML = '<span class="text-xs text-slate-400">Изображение не выбрано</span>';

  openModal('product-modal');
}

function openEditProduct(productId) {
  const product = state.products.find(p => p.id === productId);
  if (!product) return;

  state.editingProductId = productId;
  state.currentUploadedImage = product.image || null;

  const titleElem = document.getElementById('product-modal-title');
  const submitBtn = document.getElementById('product-modal-submit');
  const preview = document.getElementById('image-preview-container');

  if (titleElem) titleElem.textContent = 'Редактировать товар';
  if (submitBtn) submitBtn.textContent = 'Сохранить изменения';

  // Заполнение полей формы
  document.getElementById('product-title').value = product.title || '';
  document.getElementById('product-category').value = product.category || '';
  document.getElementById('product-price').value = product.price || '';
  document.getElementById('product-old-price').value = product.oldPrice || '';
  document.getElementById('product-stock').value = product.stock || 1;
  document.getElementById('product-sku').value = product.sku || '';
  document.getElementById('product-desc').value = product.description || '';
  document.getElementById('product-img-url').value = product.image && product.image.startsWith('http') ? product.image : '';

  if (preview) {
    if (product.image) {
      preview.innerHTML = `<img src="${product.image}" class="w-full h-full object-cover rounded-lg">`;
    } else {
      preview.innerHTML = '<span class="text-xs text-slate-400">Изображение не выбрано</span>';
    }
  }

  openModal('product-modal');
}

function handleSaveProduct(e) {
  e.preventDefault();

  const title = document.getElementById('product-title').value.trim();
  const category = document.getElementById('product-category').value.trim() || 'Общее';
  const price = parseFloat(document.getElementById('product-price').value);
  const oldPriceVal = document.getElementById('product-old-price').value;
  const oldPrice = oldPriceVal ? parseFloat(oldPriceVal) : null;
  const stock = parseInt(document.getElementById('product-stock').value) || 1;
  const sku = document.getElementById('product-sku').value.trim() || 'ART-' + Math.floor(1000 + Math.random() * 9000);
  const description = document.getElementById('product-desc').value.trim();
  const urlInput = document.getElementById('product-img-url').value.trim();

  if (!title) {
    showToast('Введите название товара', 'warn');
    return;
  }

  if (isNaN(price) || price < 0) {
    showToast('Укажите корректную цену товара', 'warn');
    return;
  }

  // Финальное изображение: загруженное фото или URL
  let finalImage = state.currentUploadedImage;
  if (urlInput && !finalImage) {
    finalImage = urlInput;
  }

  if (state.editingProductId) {
    // Обновление существующего товара
    const index = state.products.findIndex(p => p.id === state.editingProductId);
    if (index > -1) {
      state.products[index] = {
        ...state.products[index],
        title,
        category,
        price,
        oldPrice,
        stock,
        sku,
        description,
        image: finalImage,
        updatedAt: Date.now()
      };
      showToast('Товар успешно обновлен!', 'success');
    }
  } else {
    // Создание нового товара
    const newProduct = {
      id: 'prod_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
      title,
      category,
      price,
      oldPrice,
      stock,
      sku,
      description,
      image: finalImage,
      createdAt: Date.now()
    };
    state.products.unshift(newProduct);
    showToast('Товар успешно выложен в магазин!', 'success');
  }

  saveProducts();
  renderCatalog();
  closeModal('product-modal');
}

function deleteProduct(productId) {
  const product = state.products.find(p => p.id === productId);
  if (!product) return;

  if (confirm(`Вы уверены, что хотите удалить товар "${product.title}"?`)) {
    state.products = state.products.filter(p => p.id !== productId);
    // Удаление из корзины при необходимости
    state.cart = state.cart.filter(item => item.id !== productId);
    
    saveProducts();
    saveCart();
    renderCatalog();
    updateCartUI();
    showToast('Товар удален из каталога', 'info');
  }
}

// Загрузка фото с компьютера через FileReader
function handleImageFileUpload(e) {
  const file = e.target.files[0];
  if (!file) return;

  if (!file.type.startsWith('image/')) {
    showToast('Пожалуйста, выберите файл изображения (JPG, PNG, WebP)', 'warn');
    return;
  }

  const reader = new FileReader();
  reader.onload = function(evt) {
    state.currentUploadedImage = evt.target.result;
    const preview = document.getElementById('image-preview-container');
    if (preview) {
      preview.innerHTML = `<img src="${state.currentUploadedImage}" class="w-full h-full object-cover rounded-lg">`;
    }
  };
  reader.readAsDataURL(file);
}

function selectPresetIcon(presetUrl) {
  state.currentUploadedImage = presetUrl;
  const preview = document.getElementById('image-preview-container');
  if (preview) {
    preview.innerHTML = `<img src="${presetUrl}" class="w-full h-full object-cover rounded-lg">`;
  }
}

function removeImage() {
  state.currentUploadedImage = null;
  const preview = document.getElementById('image-preview-container');
  const fileInput = document.getElementById('product-img-file');
  const urlInput = document.getElementById('product-img-url');
  if (preview) preview.innerHTML = '<span class="text-xs text-slate-400">Изображение не выбрано</span>';
  if (fileInput) fileInput.value = '';
  if (urlInput) urlInput.value = '';
}

// Добавление демо-товаров для наглядности (если пользователь хочет быстро протестировать)
function addDemoProducts() {
  const demoItems = [
    {
      id: 'demo_1',
      title: 'Хлопковая футболка Oversize',
      category: 'Одежда',
      price: 2490,
      oldPrice: 3200,
      stock: 15,
      sku: 'CLO-101',
      description: 'Базовая футболка свободного кроя из 100% органического плотного хлопка (240 г/м²). Идеально садится и держит форму.',
      image: 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=500&auto=format&fit=crop&q=60',
      createdAt: Date.now() - 300000
    },
    {
      id: 'demo_2',
      title: 'Беспроводные наушники Pro ANC',
      category: 'Электроника',
      price: 6990,
      oldPrice: 8500,
      stock: 8,
      sku: 'EL-204',
      description: 'Активное шумоподавление до 35 дБ, кристально чистый звук с глубокими басами и до 30 часов автономной работы с кейсом.',
      image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=500&auto=format&fit=crop&q=60',
      createdAt: Date.now() - 200000
    },
    {
      id: 'demo_3',
      title: 'Керамическая кружка ручной работы',
      category: 'Дом и уют',
      price: 1250,
      oldPrice: null,
      stock: 20,
      sku: 'HOME-03',
      description: 'Минималистичная кружка объемом 350 мл из полуфарфора с матовой глазурью. Подходит для кофе, чая и микроволновой печи.',
      image: 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=500&auto=format&fit=crop&q=60',
      createdAt: Date.now() - 100000
    },
    {
      id: 'demo_4',
      title: 'Кожаный картхолдер / кошелек',
      category: 'Аксессуары',
      price: 1890,
      oldPrice: 2200,
      stock: 12,
      sku: 'ACC-88',
      description: 'Компактный кошелек из натуральной винтажной кожи Crazy Horse. Вмещает до 8 пластиковых карт и сложенные купюры.',
      image: 'https://images.unsplash.com/photo-1627123424574-724758594e93?w=500&auto=format&fit=crop&q=60',
      createdAt: Date.now()
    }
  ];

  state.products = [...demoItems, ...state.products];
  saveProducts();
  renderCatalog();
  showToast('Добавлено 4 примера товаров! Вы можете их редактировать или удалить.', 'success');
}

function clearAllProducts() {
  if (state.products.length === 0) return;
  if (confirm('Очистить весь каталог товаров?')) {
    state.products = [];
    state.cart = [];
    saveProducts();
    saveCart();
    renderCatalog();
    updateCartUI();
    showToast('Каталог товаров очищен', 'info');
  }
}

function saveProducts() {
  localStorage.setItem('my_shop_products', JSON.stringify(state.products));
}

// ==========================================
// 4. ДЕТАЛЬНЫЙ ПРОСМОТР ТОВАРА
// ==========================================
function openProductDetail(productId) {
  const product = state.products.find(p => p.id === productId);
  if (!product) return;

  const modal = document.getElementById('detail-modal');
  const body = document.getElementById('detail-modal-body');
  if (!modal || !body) return;

  const hasDiscount = product.oldPrice && Number(product.oldPrice) > Number(product.price);
  const isOutOfStock = Number(product.stock) <= 0;

  body.innerHTML = `
    <div class="grid grid-cols-1 md:grid-cols-2 gap-6 p-6">
      <div class="w-full h-72 md:h-84 bg-slate-50 rounded-xl border border-slate-100 overflow-hidden flex items-center justify-center">
        ${product.image ? `
          <img src="${product.image}" class="w-full h-full object-cover">
        ` : `
          <div class="text-6xl text-slate-300">📦</div>
        `}
      </div>

      <div class="flex flex-col justify-between">
        <div>
          <div class="text-xs font-medium text-blue-600 uppercase tracking-wider mb-1">
            ${escapeHtml(product.category || 'Без категории')}
          </div>
          <h2 class="text-xl font-bold text-slate-900 mb-2">
            ${escapeHtml(product.title)}
          </h2>

          <div class="flex items-baseline gap-3 mb-4">
            <span class="text-2xl font-bold text-slate-900">${formatPrice(product.price)}</span>
            ${hasDiscount ? `
              <span class="text-sm text-slate-400 line-through">${formatPrice(product.oldPrice)}</span>
            ` : ''}
          </div>

          <div class="space-y-2 text-xs text-slate-600 border-t border-b border-slate-100 py-3 mb-4">
            <div class="flex justify-between">
              <span class="text-slate-400">Артикул:</span>
              <span class="font-medium text-slate-700">${escapeHtml(product.sku || '—')}</span>
            </div>
            <div class="flex justify-between">
              <span class="text-slate-400">Наличие на складе:</span>
              <span class="font-medium ${isOutOfStock ? 'text-rose-600' : 'text-emerald-600'}">
                ${isOutOfStock ? 'Нет в наличии' : product.stock + ' шт.'}
              </span>
            </div>
          </div>

          <div class="text-xs text-slate-600 leading-relaxed mb-6">
            <div class="font-semibold text-slate-900 mb-1">Описание:</div>
            ${escapeHtml(product.description || 'Описание не указано.')}
          </div>
        </div>

        <div class="flex items-center gap-3 pt-4 border-t border-slate-100">
          <button 
            onclick="addToCart('${product.id}'); closeModal('detail-modal');" 
            ${isOutOfStock ? 'disabled' : ''}
            class="flex-1 py-3 px-4 rounded-xl text-sm font-semibold transition-all flex items-center justify-center gap-2 ${
              isOutOfStock 
                ? 'bg-slate-100 text-slate-400 cursor-not-allowed' 
                : 'bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white shadow-sm'
            }"
          >
            <span>🛒</span>
            <span>${isOutOfStock ? 'Товар раскуплен' : 'Добавить в корзину'}</span>
          </button>
        </div>
      </div>
    </div>
  `;

  openModal('detail-modal');
}

// ==========================================
// 5. КОРЗИНА ПОКУПАТЕЛЯ
// ==========================================
function addToCart(productId, quantity = 1) {
  const product = state.products.find(p => p.id === productId);
  if (!product) return;

  if (Number(product.stock) <= 0) {
    showToast('Товара нет в наличии', 'warn');
    return;
  }

  const existing = state.cart.find(item => item.id === productId);
  if (existing) {
    if (existing.quantity + quantity > Number(product.stock)) {
      showToast(`Доступно только ${product.stock} шт. этого товара`, 'warn');
      return;
    }
    existing.quantity += quantity;
  } else {
    state.cart.push({
      id: product.id,
      title: product.title,
      price: Number(product.price),
      image: product.image,
      quantity: quantity
    });
  }

  saveCart();
  updateCartUI();
  showToast(`«${product.title}» добавлен в корзину`, 'success');
}

function updateCartQuantity(index, delta) {
  if (!state.cart[index]) return;
  const item = state.cart[index];
  const product = state.products.find(p => p.id === item.id);

  const maxStock = product ? Number(product.stock) : 999;
  const newQty = item.quantity + delta;

  if (newQty <= 0) {
    removeFromCart(index);
    return;
  }

  if (newQty > maxStock) {
    showToast(`В наличии только ${maxStock} шт.`, 'warn');
    return;
  }

  item.quantity = newQty;
  saveCart();
  updateCartUI();
}

function removeFromCart(index) {
  if (state.cart[index]) {
    const item = state.cart[index];
    state.cart.splice(index, 1);
    saveCart();
    updateCartUI();
    showToast(`«${item.title}» удален из корзины`, 'info');
  }
}

function clearCart() {
  if (state.cart.length === 0) return;
  state.cart = [];
  saveCart();
  updateCartUI();
  showToast('Корзина очищена', 'info');
}

function saveCart() {
  localStorage.setItem('my_shop_cart', JSON.stringify(state.cart));
}

function updateCartUI() {
  const totalQty = state.cart.reduce((sum, i) => sum + i.quantity, 0);
  const totalPrice = state.cart.reduce((sum, i) => sum + (i.price * i.quantity), 0);

  // Бейджи в шапке
  const badges = document.querySelectorAll('.cart-count-badge');
  badges.forEach(b => {
    b.textContent = totalQty;
    if (totalQty > 0) {
      b.classList.remove('hidden');
    } else {
      b.classList.add('hidden');
    }
  });

  // Элементы в боковой корзине
  const container = document.getElementById('cart-items-container');
  const emptyState = document.getElementById('cart-empty-state');
  const footerState = document.getElementById('cart-footer-state');
  const totalElem = document.getElementById('cart-total-price');

  if (totalElem) totalElem.textContent = formatPrice(totalPrice);

  if (container) {
    if (state.cart.length === 0) {
      if (emptyState) emptyState.classList.remove('hidden');
      if (footerState) footerState.classList.add('hidden');
      container.innerHTML = '';
    } else {
      if (emptyState) emptyState.classList.add('hidden');
      if (footerState) footerState.classList.remove('hidden');

      container.innerHTML = state.cart.map((item, idx) => `
        <div class="flex items-center gap-3 p-3 bg-slate-50 rounded-xl border border-slate-100">
          <div class="w-14 h-14 bg-white rounded-lg border border-slate-200 overflow-hidden flex-shrink-0 flex items-center justify-center">
            ${item.image ? `
              <img src="${item.image}" class="w-full h-full object-cover">
            ` : `
              <span class="text-xl">📦</span>
            `}
          </div>

          <div class="flex-1 min-w-0">
            <h4 class="text-xs font-semibold text-slate-800 truncate mb-0.5">${escapeHtml(item.title)}</h4>
            <div class="text-xs font-bold text-slate-900">${formatPrice(item.price)}</div>
          </div>

          <!-- Изменение количества -->
          <div class="flex items-center bg-white border border-slate-200 rounded-lg p-0.5 shadow-sm">
            <button onclick="updateCartQuantity(${idx}, -1)" class="w-6 h-6 flex items-center justify-center text-slate-500 hover:text-slate-800 font-bold text-xs">-</button>
            <span class="w-6 text-center text-xs font-semibold text-slate-800">${item.quantity}</span>
            <button onclick="updateCartQuantity(${idx}, 1)" class="w-6 h-6 flex items-center justify-center text-slate-500 hover:text-slate-800 font-bold text-xs">+</button>
          </div>

          <button onclick="removeFromCart(${idx})" title="Удалить" class="text-slate-400 hover:text-rose-500 p-1 text-sm">
            ✕
          </button>
        </div>
      `).join('');
    }
  }
}

// ==========================================
// 6. ОФОРМЛЕНИЕ ЗАКАЗА (CHECKOUT)
// ==========================================
function openCheckoutModal() {
  if (state.cart.length === 0) {
    showToast('Корзина пуста. Добавьте товары перед заказом.', 'warn');
    return;
  }

  closeDrawer('cart-drawer');

  const container = document.getElementById('checkout-items-preview');
  const totalElem = document.getElementById('checkout-total-sum');
  const totalPrice = state.cart.reduce((sum, i) => sum + (i.price * i.quantity), 0);

  if (totalElem) totalElem.textContent = formatPrice(totalPrice);

  if (container) {
    container.innerHTML = state.cart.map(item => `
      <div class="flex justify-between items-center text-xs py-1 text-slate-600">
        <span class="truncate max-w-[220px]">${escapeHtml(item.title)} × ${item.quantity}</span>
        <span class="font-semibold text-slate-900">${formatPrice(item.price * item.quantity)}</span>
      </div>
    `).join('');
  }

  openModal('checkout-modal');
}

function handlePlaceOrder(e) {
  e.preventDefault();

  if (state.cart.length === 0) {
    showToast('В корзине нет товаров', 'warn');
    return;
  }

  const name = document.getElementById('order-name').value.trim();
  const phone = document.getElementById('order-phone').value.trim();
  const address = document.getElementById('order-address').value.trim();
  const delivery = document.querySelector('input[name="delivery_method"]:checked')?.value || 'Курьер';
  const payment = document.querySelector('input[name="payment_method"]:checked')?.value || 'При получении';
  const comment = document.getElementById('order-comment').value.trim();

  if (!name || !phone) {
    showToast('Пожалуйста, укажите имя и номер телефона для связи', 'warn');
    return;
  }

  const totalPrice = state.cart.reduce((sum, i) => sum + (i.price * i.quantity), 0);
  const orderNumber = Math.floor(1000 + Math.random() * 9000);

  const newOrder = {
    id: 'ord_' + Date.now(),
    number: orderNumber,
    customerName: name,
    phone: phone,
    address: address || 'Самовывоз / Не указан',
    deliveryMethod: delivery,
    paymentMethod: payment,
    comment: comment,
    items: [...state.cart],
    totalPrice: totalPrice,
    status: 'Новый',
    createdAt: Date.now()
  };

  // Уменьшение остатков на складе
  state.cart.forEach(cartItem => {
    const prod = state.products.find(p => p.id === cartItem.id);
    if (prod) {
      prod.stock = Math.max(0, Number(prod.stock || 1) - cartItem.quantity);
    }
  });

  // Сохранение заказа в список
  state.orders.unshift(newOrder);
  localStorage.setItem('my_shop_orders', JSON.stringify(state.orders));
  saveProducts();

  // Очистка корзины
  state.cart = [];
  saveCart();
  updateCartUI();
  renderCatalog();
  updateOrdersBadge();

  closeModal('checkout-modal');

  // Показ окна успешного заказа
  showOrderSuccessModal(newOrder);
}

function showOrderSuccessModal(order) {
  const modal = document.getElementById('order-success-modal');
  const body = document.getElementById('order-success-body');
  if (!modal || !body) return;

  body.innerHTML = `
    <div class="text-center p-6 space-y-4">
      <div class="w-14 h-14 mx-auto rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center text-2xl">
        ✓
      </div>

      <div>
        <h3 class="text-xl font-bold text-slate-900">Заказ № ${order.number} успешно оформлен!</h3>
        <p class="text-xs text-slate-500 mt-1">Спасибо за покупку. Мы свяжемся с вами по телефону <b>${escapeHtml(order.phone)}</b> для подтверждения.</p>
      </div>

      <div class="bg-slate-50 rounded-xl p-4 border border-slate-100 text-left text-xs space-y-2">
        <div class="flex justify-between">
          <span class="text-slate-500">Получатель:</span>
          <span class="font-medium text-slate-800">${escapeHtml(order.customerName)}</span>
        </div>
        <div class="flex justify-between">
          <span class="text-slate-500">Доставка:</span>
          <span class="font-medium text-slate-800">${escapeHtml(order.deliveryMethod)}</span>
        </div>
        <div class="flex justify-between">
          <span class="text-slate-500">Оплата:</span>
          <span class="font-medium text-slate-800">${escapeHtml(order.paymentMethod)}</span>
        </div>
        <div class="flex justify-between pt-2 border-t border-slate-200 text-sm font-bold">
          <span class="text-slate-700">Итого к оплате:</span>
          <span class="text-blue-600">${formatPrice(order.totalPrice)}</span>
        </div>
      </div>

      <button onclick="closeModal('order-success-modal')" class="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl transition-colors">
        Вернуться к покупкам
      </button>
    </div>
  `;

  openModal('order-success-modal');
}

// ==========================================
// 7. ПАНЕЛЬ ЗАКАЗОВ ДЛЯ ВЛАДЕЛЬЦА (ADMIN)
// ==========================================
function openOrdersModal() {
  const modal = document.getElementById('orders-modal');
  const list = document.getElementById('orders-list-container');
  if (!modal || !list) return;

  if (state.orders.length === 0) {
    list.innerHTML = `
      <div class="py-12 text-center text-slate-400">
        <div class="text-3xl mb-2">📋</div>
        <div class="text-sm font-medium text-slate-600">Заказов пока нет</div>
        <p class="text-xs text-slate-400">Когда покупатели оформят заказ, он появится в этом списке.</p>
      </div>
    `;
  } else {
    list.innerHTML = state.orders.map(order => `
      <div class="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
          <div class="flex items-center gap-2">
            <span class="font-bold text-slate-900 text-sm">Заказ № ${order.number}</span>
            <span class="text-[11px] px-2 py-0.5 rounded-md font-medium ${
              order.status === 'Выполнен' ? 'bg-emerald-100 text-emerald-700' :
              order.status === 'В обработке' ? 'bg-amber-100 text-amber-700' :
              'bg-blue-100 text-blue-700'
            }">
              ${order.status || 'Новый'}
            </span>
          </div>
          <div class="text-xs text-slate-400">
            ${new Date(order.createdAt).toLocaleString('ru-RU')}
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600">
          <div><b>Клиент:</b> ${escapeHtml(order.customerName)} (${escapeHtml(order.phone)})</div>
          <div><b>Способ доставки:</b> ${escapeHtml(order.deliveryMethod)}</div>
          <div class="sm:col-span-2"><b>Адрес:</b> ${escapeHtml(order.address)}</div>
          ${order.comment ? `<div class="sm:col-span-2 text-slate-500 italic"><b>Комментарий:</b> «${escapeHtml(order.comment)}»</div>` : ''}
        </div>

        <!-- Товары в заказе -->
        <div class="bg-slate-50 rounded-lg p-2.5 text-xs space-y-1">
          <div class="font-semibold text-slate-700 mb-1">Состав заказа:</div>
          ${order.items.map(it => `
            <div class="flex justify-between text-slate-600">
              <span>• ${escapeHtml(it.title)} × ${it.quantity}</span>
              <span class="font-medium text-slate-800">${formatPrice(it.price * it.quantity)}</span>
            </div>
          `).join('')}
          <div class="flex justify-between pt-2 border-t border-slate-200 font-bold text-slate-900">
            <span>Итого:</span>
            <span class="text-blue-600">${formatPrice(order.totalPrice)}</span>
          </div>
        </div>

        <!-- Управление статусом -->
        <div class="flex items-center justify-between pt-1 text-xs">
          <div class="flex items-center gap-2">
            <span class="text-slate-500">Изменить статус:</span>
            <select onchange="updateOrderStatus('${order.id}', this.value)" class="bg-slate-100 border border-slate-200 rounded-lg px-2 py-1 text-xs text-slate-800">
              <option value="Новый" ${order.status === 'Новый' ? 'selected' : ''}>Новый</option>
              <option value="В обработке" ${order.status === 'В обработке' ? 'selected' : ''}>В обработке</option>
              <option value="Выполнен" ${order.status === 'Выполнен' ? 'selected' : ''}>Выполнен</option>
              <option value="Отменен" ${order.status === 'Отменен' ? 'selected' : ''}>Отменен</option>
            </select>
          </div>
          <button onclick="deleteOrder('${order.id}')" class="text-rose-500 hover:text-rose-700 text-xs">Удалить</button>
        </div>
      </div>
    `).join('');
  }

  openModal('orders-modal');
}

function updateOrderStatus(orderId, newStatus) {
  const order = state.orders.find(o => o.id === orderId);
  if (order) {
    order.status = newStatus;
    localStorage.setItem('my_shop_orders', JSON.stringify(state.orders));
    showToast(`Статус заказа № ${order.number} изменен на «${newStatus}»`, 'success');
  }
}

function deleteOrder(orderId) {
  if (confirm('Удалить этот заказ из списка?')) {
    state.orders = state.orders.filter(o => o.id !== orderId);
    localStorage.setItem('my_shop_orders', JSON.stringify(state.orders));
    updateOrdersBadge();
    openOrdersModal();
    showToast('Заказ удален', 'info');
  }
}

function updateOrdersBadge() {
  const badge = document.getElementById('orders-count-badge');
  if (badge) {
    badge.textContent = state.orders.length;
    if (state.orders.length > 0) {
      badge.classList.remove('hidden');
    } else {
      badge.classList.add('hidden');
    }
  }
}

// ==========================================
// 8. УПРАВЛЕНИЕ ФИЛЬТРАМИ И ОКНАМИ
// ==========================================
function setCategory(cat) {
  state.filters.category = cat;
  renderCatalog();
}

function resetFilters() {
  state.filters = {
    search: '',
    category: 'all',
    sortBy: 'newest',
    inStockOnly: false,
    onSaleOnly: false
  };

  const searchInput = document.getElementById('search-input');
  const sortSelect = document.getElementById('sort-select');
  const inStockCheck = document.getElementById('filter-instock');
  const onSaleCheck = document.getElementById('filter-onsale');

  if (searchInput) searchInput.value = '';
  if (sortSelect) sortSelect.value = 'newest';
  if (inStockCheck) inStockCheck.checked = false;
  if (onSaleCheck) onSaleCheck.checked = false;

  renderCatalog();
}

function openModal(id) {
  const elem = document.getElementById(id);
  if (elem) elem.classList.add('active');
}

function closeModal(id) {
  const elem = document.getElementById(id);
  if (elem) elem.classList.remove('active');
}

function openDrawer(id) {
  const elem = document.getElementById(id);
  if (elem) elem.classList.add('active');
}

function closeDrawer(id) {
  const elem = document.getElementById(id);
  if (elem) elem.classList.remove('active');
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// Инициализация при загрузке страницы
document.addEventListener('DOMContentLoaded', () => {
  renderCatalog();
  updateCartUI();
  updateOrdersBadge();

  // Поиск
  const searchInput = document.getElementById('search-input');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      state.filters.search = e.target.value;
      renderCatalog();
    });
  }

  // Сортировка
  const sortSelect = document.getElementById('sort-select');
  if (sortSelect) {
    sortSelect.addEventListener('change', (e) => {
      state.filters.sortBy = e.target.value;
      renderCatalog();
    });
  }

  // Фильтры
  const inStockCheck = document.getElementById('filter-instock');
  if (inStockCheck) {
    inStockCheck.addEventListener('change', (e) => {
      state.filters.inStockOnly = e.target.checked;
      renderCatalog();
    });
  }

  const onSaleCheck = document.getElementById('filter-onsale');
  if (onSaleCheck) {
    onSaleCheck.addEventListener('change', (e) => {
      state.filters.onSaleOnly = e.target.checked;
      renderCatalog();
    });
  }
});
