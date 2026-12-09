/**
 * Soruna — K-Beauty Perú
 * Catálogo interactivo alimentado por productos.json + Carrito con pedido directo por WhatsApp
 */

(() => {
  'use strict';

  const STORAGE_KEY = 'soruna_cart_v1';
  const LOW_STOCK_THRESHOLD = 3;

  const state = {
    tienda: {
      nombre: 'Soruna',
      whatsapp: '51999999999',
      moneda: 'S/',
      envioGratisDesde: 199,
      appsScriptUrl: '',
      usarPrecioPromo: false,
      mensajeAsesoria: 'Hola Soruna, me gustaría recibir asesoría para mi rutina coreana.'
    },
    productos: [],
    filtros: {
      busqueda: '',
      marca: 'todas',
      categoria: 'todas',
      tipoPiel: 'todos',
      soloStock: false,
      orden: 'destacados'
    },
    carrito: [], // [{ id, cantidad }]
    modalProductoId: null,
    modalCantidad: 1
  };

  // Cached DOM references
  const dom = {
    navbar: document.getElementById('mainNavbar'),
    announcementFreeShipping: document.getElementById('announcementFreeShipping'),
    shippingFreeThreshold: document.getElementById('shippingFreeThreshold'),
    heroWhatsappConsult: document.getElementById('heroWhatsappConsult'),
    footerWhatsappLink: document.getElementById('footerWhatsappLink'),
    currentYear: document.getElementById('currentYear'),

    // Search & Filters
    navSearchTrigger: document.getElementById('navSearchTrigger'),
    searchInput: document.getElementById('searchInput'),
    clearSearchBtn: document.getElementById('clearSearchBtn'),
    brandFilter: document.getElementById('brandFilter'),
    categoryFilter: document.getElementById('categoryFilter'),
    sortSelect: document.getElementById('sortSelect'),
    skinTypeFilters: document.getElementById('skinTypeFilters'),
    inStockOnly: document.getElementById('inStockOnly'),
    resetFiltersBtn: document.getElementById('resetFiltersBtn'),
    emptyResetBtn: document.getElementById('emptyResetBtn'),

    // Catalog output
    resultsCounter: document.getElementById('resultsCounter'),
    productsGrid: document.getElementById('productsGrid'),
    emptyState: document.getElementById('emptyState'),
    catalogError: document.getElementById('catalogError'),

    // Navbar & Mobile Cart triggers
    navCartCount: document.getElementById('navCartCount'),
    navCartSubtotal: document.getElementById('navCartSubtotal'),
    mobileCartBar: document.getElementById('mobileCartBar'),
    mobileCartItemsLabel: document.getElementById('mobileCartItemsLabel'),
    mobileCartTotal: document.getElementById('mobileCartTotal'),

    // Product Detail Modal
    productModalEl: document.getElementById('productModal'),
    modalBrand: document.getElementById('modalBrand'),
    modalTitle: document.getElementById('productModalTitle'),
    modalImage: document.getElementById('modalImage'),
    modalMetaTags: document.getElementById('modalMetaTags'),
    modalIngredients: document.getElementById('modalIngredients'),
    modalPrice: document.getElementById('modalPrice'),
    modalOldPrice: document.getElementById('modalOldPrice'),
    modalStockBadge: document.getElementById('modalStockBadge'),
    modalSummary: document.getElementById('modalSummary'),
    modalSkinTypes: document.getElementById('modalSkinTypes'),
    modalMoment: document.getElementById('modalMoment'),
    modalUsageSteps: document.getElementById('modalUsageSteps'),
    modalTipBox: document.getElementById('modalTipBox'),
    modalTipText: document.getElementById('modalTipText'),
    modalQtyWrap: document.getElementById('modalQtyWrap'),
    modalQtyMinus: document.getElementById('modalQtyMinus'),
    modalQtyValue: document.getElementById('modalQtyValue'),
    modalQtyPlus: document.getElementById('modalQtyPlus'),
    modalAddToCartBtn: document.getElementById('modalAddToCartBtn'),
    modalDirectWhatsappBtn: document.getElementById('modalDirectWhatsappBtn'),

    // Cart Offcanvas
    cartHeaderCount: document.getElementById('cartHeaderCount'),
    shippingProgressText: document.getElementById('shippingProgressText'),
    shippingProgressBar: document.getElementById('shippingProgressBar'),
    cartEmptyState: document.getElementById('cartEmptyState'),
    cartItemsContainer: document.getElementById('cartItemsContainer'),
    cartFooter: document.getElementById('cartFooter'),
    cartSubtotal: document.getElementById('cartSubtotal'),
    cartShippingEstimate: document.getElementById('cartShippingEstimate'),
    customerName: document.getElementById('customerName'),
    customerDistrict: document.getElementById('customerDistrict'),
    customerPayment: document.getElementById('customerPayment'),
    whatsappOrderBtn: document.getElementById('whatsappOrderBtn'),
    clearCartBtn: document.getElementById('clearCartBtn'),

    // Toast
    cartToastEl: document.getElementById('cartToast'),
    cartToastMessage: document.getElementById('cartToastMessage')
  };

  let productModalInstance = null;
  let toastInstance = null;

  /* ========================================================================
     Utilities
     ======================================================================== */

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normalizeText(value) {
    return String(value ?? '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();
  }

  function formatPrice(amount) {
    const num = Number(amount) || 0;
    return `${state.tienda.moneda} ${num.toFixed(2)}`;
  }

  /**
   * Convierte enlaces compartidos de Google Drive (columna G de la hoja PRODUCTOS)
   * a URLs directas de imagen compatibles con <img>.
   */
  function normalizeImageUrl(rawUrl) {
    const url = String(rawUrl || '').trim();
    if (!url) return '';

    const fileMatch = url.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (fileMatch) {
      return `https://drive.google.com/thumbnail?id=${fileMatch[1]}&sz=w1000`;
    }

    const idParamMatch = url.match(/drive\.google\.com\/(?:open|uc)\?[^#]*\bid=([a-zA-Z0-9_-]+)/);
    if (idParamMatch) {
      return `https://drive.google.com/thumbnail?id=${idParamMatch[1]}&sz=w1000`;
    }

    return url;
  }

  function getCategoryFallbackImage(categoria) {
    const cat = normalizeText(categoria);
    if (cat.includes('protector')) return 'assets/img/relief-sun.jpg';
    if (cat.includes('mascarilla')) return 'assets/img/sheet-mask.jpg';
    if (cat.includes('kit')) return 'assets/img/skincare-kit.jpg';
    if (cat.includes('limpia')) return 'assets/img/cleansing-oil.jpg';
    if (cat.includes('hidrat')) return 'assets/img/birch-cream.jpg';
    if (cat.includes('serum') || cat.includes('esencia')) return 'assets/img/centella-ampoule.jpg';
    return 'assets/img/hero-soruna.jpg';
  }

  function getProductImageSources(product) {
    const driveOrRemote = normalizeImageUrl(product.imagenUrl || product.imagen_url || '');
    const localFallback =
      normalizeImageUrl(product.imagen || '') || getCategoryFallbackImage(product.categoria);
    return {
      primary: driveOrRemote || localFallback,
      fallback: localFallback
    };
  }

  function applyEffectivePricing(product) {
    const lista = Number(product.precio) || 0;
    const promo = Number(product.precioPromo);
    if (state.tienda.usarPrecioPromo && promo > 0 && promo < lista) {
      return {
        ...product,
        precio: promo,
        precioAnterior: lista
      };
    }
    return product;
  }

  function buildWhatsAppUrl(message) {
    const cleanPhone = String(state.tienda.whatsapp || '').replace(/\D/g, '');
    return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
  }

  function showToast(message) {
    if (!dom.cartToastEl) return;
    dom.cartToastMessage.textContent = message;
    if (!toastInstance && window.bootstrap) {
      toastInstance = new bootstrap.Toast(dom.cartToastEl, { delay: 2300 });
    }
    toastInstance?.show();
  }

  function getProductById(id) {
    return state.productos.find((p) => p.id === id) || null;
  }

  function getCartQuantity(id) {
    const item = state.carrito.find((entry) => entry.id === id);
    return item ? item.cantidad : 0;
  }

  /* ========================================================================
     Cart Persistence & Logic
     ======================================================================== */

  function loadCartFromStorage() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        state.carrito = parsed
          .filter((item) => item && typeof item.id === 'string' && Number(item.cantidad) > 0)
          .map((item) => ({ id: item.id, cantidad: Math.floor(Number(item.cantidad)) }));
      }
    } catch {
      state.carrito = [];
    }
  }

  function saveCartToStorage() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.carrito));
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }

  function reconcileCartWithStock() {
    state.carrito = state.carrito
      .map((entry) => {
        const product = getProductById(entry.id);
        if (!product || product.stock <= 0) return null;
        return {
          id: entry.id,
          cantidad: Math.min(entry.cantidad, product.stock)
        };
      })
      .filter(Boolean);
    saveCartToStorage();
  }

  function addToCart(productId, qtyToAdd = 1) {
    const product = getProductById(productId);
    if (!product || product.stock <= 0) return;

    const existing = state.carrito.find((item) => item.id === productId);
    if (existing) {
      const nextQty = Math.min(existing.cantidad + qtyToAdd, product.stock);
      if (nextQty === existing.cantidad) {
        showToast(`Stock máximo alcanzado (${product.stock} uds.) para ${product.nombre}`);
        return;
      }
      existing.cantidad = nextQty;
    } else {
      state.carrito.push({
        id: productId,
        cantidad: Math.min(qtyToAdd, product.stock)
      });
    }

    saveCartToStorage();
    renderCart();
    renderProducts();
    showToast(`Agregado: ${product.nombre}`);
  }

  function updateCartQuantity(productId, delta) {
    const product = getProductById(productId);
    if (!product) return;

    const idx = state.carrito.findIndex((item) => item.id === productId);
    if (idx === -1) return;

    const nextQty = state.carrito[idx].cantidad + delta;
    if (nextQty <= 0) {
      state.carrito.splice(idx, 1);
    } else {
      state.carrito[idx].cantidad = Math.min(nextQty, product.stock);
    }

    saveCartToStorage();
    renderCart();
    renderProducts();
  }

  function removeFromCart(productId) {
    state.carrito = state.carrito.filter((item) => item.id !== productId);
    saveCartToStorage();
    renderCart();
    renderProducts();
  }

  function clearCart() {
    state.carrito = [];
    saveCartToStorage();
    renderCart();
    renderProducts();
  }

  function getCartSummary() {
    let totalItems = 0;
    let subtotal = 0;
    const detailedItems = [];

    for (const entry of state.carrito) {
      const product = getProductById(entry.id);
      if (!product) continue;
      const lineTotal = product.precio * entry.cantidad;
      totalItems += entry.cantidad;
      subtotal += lineTotal;
      detailedItems.push({ product, cantidad: entry.cantidad, lineTotal });
    }

    return { totalItems, subtotal, detailedItems };
  }

  /* ========================================================================
     WhatsApp Message Builders
     ======================================================================== */

  function buildCartWhatsAppMessage() {
    const { detailedItems, subtotal } = getCartSummary();
    if (!detailedItems.length) return '';

    const nombreCliente = dom.customerName?.value.trim();
    const distrito = dom.customerDistrict?.value.trim();
    const metodoPago = dom.customerPayment?.value || 'Yape / Plin';
    const envioGratis = subtotal >= state.tienda.envioGratisDesde;

    const lines = [
      `Hola *${state.tienda.nombre}*, quiero realizar el siguiente pedido:`,
      ''
    ];

    detailedItems.forEach(({ product, cantidad, lineTotal }, index) => {
      lines.push(
        `${index + 1}. *${product.marca} — ${product.nombre}* (${product.volumen})`,
        `   Cantidad: ${cantidad} x ${formatPrice(product.precio)} = *${formatPrice(lineTotal)}*`
      );
    });

    lines.push(
      '',
      `*Subtotal:* ${formatPrice(subtotal)}`,
      `*Envío:* ${envioGratis ? 'Envío gratis (supera el monto mínimo)' : 'A coordinar según destino'}`,
      `*Método de pago:* ${metodoPago}`
    );

    if (nombreCliente) {
      lines.push(`*Nombre:* ${nombreCliente}`);
    }
    if (distrito) {
      lines.push(`*Distrito / Ciudad:* ${distrito}`);
    }

    lines.push('', 'Quedo atenta/o para confirmar stock y coordinar el pago. ¡Gracias!');
    return lines.join('\n');
  }

  function buildSingleProductWhatsAppUrl(product, qty = 1) {
    const total = product.precio * qty;
    const msg = [
      `Hola *${state.tienda.nombre}*, deseo pedir este producto:`,
      '',
      `• *${product.marca} — ${product.nombre}* (${product.volumen})`,
      `• Cantidad: ${qty}`,
      `• Total estimado: *${formatPrice(total)}*`,
      '',
      '¿Me confirmas disponibilidad y coordinación de envío, por favor?'
    ].join('\n');
    return buildWhatsAppUrl(msg);
  }

  function buildRestockWhatsAppUrl(product) {
    const msg = `Hola ${state.tienda.nombre}, vi que *${product.marca} — ${product.nombre}* figura agotado en el catálogo. ¿Me podrías avisar cuando vuelva a ingresar stock?`;
    return buildWhatsAppUrl(msg);
  }

  /* ========================================================================
     Dynamic Filter Population & Filtering
     ======================================================================== */

  function populateDynamicFilters() {
    // Brands
    const brands = [...new Set(state.productos.map((p) => p.marca))].sort((a, b) =>
      a.localeCompare(b, 'es')
    );
    dom.brandFilter.innerHTML = '<option value="todas">Todas las marcas</option>';
    brands.forEach((brand) => {
      const opt = document.createElement('option');
      opt.value = brand;
      opt.textContent = brand;
      dom.brandFilter.appendChild(opt);
    });

    // Categories
    const categories = [...new Set(state.productos.map((p) => p.categoria))];
    dom.categoryFilter.innerHTML = '<option value="todas">Todas</option>';
    categories.forEach((cat) => {
      const opt = document.createElement('option');
      opt.value = cat;
      opt.textContent = cat;
      dom.categoryFilter.appendChild(opt);
    });

    // Skin Types
    const preferredOrder = ['Todo tipo', 'Seca', 'Mixta', 'Grasa', 'Sensible', 'Con acné'];
    const discoveredSkins = [...new Set(state.productos.flatMap((p) => p.tiposPiel || []))];
    discoveredSkins.sort((a, b) => {
      const idxA = preferredOrder.indexOf(a);
      const idxB = preferredOrder.indexOf(b);
      if (idxA === -1 && idxB === -1) return a.localeCompare(b, 'es');
      if (idxA === -1) return 1;
      if (idxB === -1) return -1;
      return idxA - idxB;
    });

    const chips = ['todos', ...discoveredSkins];
    dom.skinTypeFilters.innerHTML = chips
      .map((skin) => {
        const isActive = state.filtros.tipoPiel === skin;
        const label = skin === 'todos' ? 'Todos los tipos' : skin;
        return `<button type="button" class="skin-chip ${isActive ? 'is-active' : ''}" data-skin="${escapeHtml(skin)}" aria-pressed="${isActive}">${escapeHtml(label)}</button>`;
      })
      .join('');
  }

  function hasActiveFilters() {
    const f = state.filtros;
    return (
      f.busqueda.trim() !== '' ||
      f.marca !== 'todas' ||
      f.categoria !== 'todas' ||
      f.tipoPiel !== 'todos' ||
      f.soloStock
    );
  }

  function getFilteredProducts() {
    const query = normalizeText(state.filtros.busqueda);

    const filtered = state.productos.filter((product) => {
      if (state.filtros.marca !== 'todas' && product.marca !== state.filtros.marca) {
        return false;
      }

      if (state.filtros.categoria !== 'todas' && product.categoria !== state.filtros.categoria) {
        return false;
      }

      if (state.filtros.tipoPiel !== 'todos') {
        const skins = product.tiposPiel || [];
        const matchesExact = skins.includes(state.filtros.tipoPiel);
        const matchesUniversal =
          state.filtros.tipoPiel !== 'Todo tipo' && skins.includes('Todo tipo');
        if (!matchesExact && !matchesUniversal) {
          return false;
        }
      }

      if (state.filtros.soloStock && product.stock <= 0) {
        return false;
      }

      if (query) {
        const searchable = normalizeText(
          [
            product.nombre,
            product.marca,
            product.categoria,
            product.resumen,
            product.usoCorto,
            ...(product.tiposPiel || []),
            ...(product.ingredientesClave || [])
          ].join(' ')
        );
        if (!searchable.includes(query)) {
          return false;
        }
      }

      return true;
    });

    // Sort
    const sorted = [...filtered];
    switch (state.filtros.orden) {
      case 'precio-asc':
        sorted.sort((a, b) => a.precio - b.precio);
        break;
      case 'precio-desc':
        sorted.sort((a, b) => b.precio - a.precio);
        break;
      case 'nombre-asc':
        sorted.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
        break;
      case 'destacados':
      default:
        sorted.sort((a, b) => {
          const stockDiff = (b.stock > 0 ? 1 : 0) - (a.stock > 0 ? 1 : 0);
          if (stockDiff !== 0) return stockDiff;
          return (b.destacado ? 1 : 0) - (a.destacado ? 1 : 0);
        });
        break;
    }

    return sorted;
  }

  function resetAllFilters() {
    state.filtros = {
      busqueda: '',
      marca: 'todas',
      categoria: 'todas',
      tipoPiel: 'todos',
      soloStock: false,
      orden: 'destacados'
    };

    dom.searchInput.value = '';
    dom.clearSearchBtn.classList.add('d-none');
    dom.brandFilter.value = 'todas';
    dom.categoryFilter.value = 'todas';
    dom.sortSelect.value = 'destacados';
    dom.inStockOnly.checked = false;

    dom.skinTypeFilters.querySelectorAll('.skin-chip').forEach((chip) => {
      const active = chip.dataset.skin === 'todos';
      chip.classList.toggle('is-active', active);
      chip.setAttribute('aria-pressed', String(active));
    });

    renderProducts();
  }

  /* ========================================================================
     Render Product Grid
     ======================================================================== */

  function renderProducts() {
    const items = getFilteredProducts();
    const total = state.productos.length;

    dom.resultsCounter.textContent = `Mostrando ${items.length} de ${total} productos`;
    dom.resetFiltersBtn.classList.toggle('d-none', !hasActiveFilters());

    if (items.length === 0) {
      dom.productsGrid.innerHTML = '';
      dom.emptyState.classList.remove('d-none');
      return;
    }

    dom.emptyState.classList.add('d-none');

    dom.productsGrid.innerHTML = items
      .map((product) => {
        const isOut = product.stock <= 0;
        const isLow = product.stock > 0 && product.stock <= LOW_STOCK_THRESHOLD;
        const inCartQty = getCartQuantity(product.id);

        let topBadgeHtml = '';
        if (isOut) {
          topBadgeHtml = '<span class="product-tag product-tag--out">Agotado</span>';
        } else if (isLow) {
          topBadgeHtml = `<span class="product-tag product-tag--low">Últimas ${product.stock} uds.</span>`;
        } else if (product.badge) {
          topBadgeHtml = `<span class="product-tag">${escapeHtml(product.badge)}</span>`;
        }

        let stockTextHtml = '';
        if (isOut) {
          stockTextHtml = '<span class="stock-indicator stock-indicator--out">Sin stock</span>';
        } else if (isLow) {
          stockTextHtml = `<span class="stock-indicator stock-indicator--low">Quedan ${product.stock}</span>`;
        } else {
          stockTextHtml = `<span class="stock-indicator stock-indicator--ok">En stock (${product.stock})</span>`;
        }

        const oldPriceHtml = product.precioAnterior
          ? `<span class="price-old tabular-nums">${formatPrice(product.precioAnterior)}</span>`
          : '';

        const skinTagsHtml = (product.tiposPiel || [])
          .slice(0, 3)
          .map((skin) => `<span class="skin-mini-tag">${escapeHtml(skin)}</span>`)
          .join('');

        let primaryActionHtml = '';
        if (isOut) {
          primaryActionHtml = `
            <a
              href="${buildRestockWhatsAppUrl(product)}"
              target="_blank"
              rel="noopener noreferrer"
              class="btn-card-restock"
              aria-label="Consultar reposición de ${escapeHtml(product.nombre)} por WhatsApp"
            >
              <i class="bi bi-whatsapp"></i> Consultar
            </a>
          `;
        } else if (inCartQty > 0) {
          primaryActionHtml = `
            <div class="card-qty-control" aria-label="Cantidad en carrito de ${escapeHtml(product.nombre)}">
              <button type="button" data-action="card-dec" data-id="${escapeHtml(product.id)}" aria-label="Quitar uno">−</button>
              <span class="tabular-nums">${inCartQty}</span>
              <button type="button" data-action="card-inc" data-id="${escapeHtml(product.id)}" ${inCartQty >= product.stock ? 'disabled' : ''} aria-label="Agregar uno más">+</button>
            </div>
          `;
        } else {
          primaryActionHtml = `
            <button
              type="button"
              class="btn-card-add"
              data-action="add-cart"
              data-id="${escapeHtml(product.id)}"
            >
              <i class="bi bi-bag-plus" aria-hidden="true"></i> Agregar
            </button>
          `;
        }

        const imgSrc = getProductImageSources(product);

        return `
          <div class="col">
            <article class="product-card ${isOut ? 'is-out-of-stock' : ''}">
              <div class="product-card__media" data-action="open-detail" data-id="${escapeHtml(product.id)}" role="button" tabindex="0" aria-label="Ver detalle y modo de uso de ${escapeHtml(product.nombre)}">
                <img src="${escapeHtml(imgSrc.primary)}" data-fallback="${escapeHtml(imgSrc.fallback)}" onerror="if(this.dataset.fallback && this.src !== this.dataset.fallback){this.src=this.dataset.fallback;this.removeAttribute('data-fallback');}" alt="${escapeHtml(product.marca)} ${escapeHtml(product.nombre)}" loading="lazy" width="600" height="600">
                <div class="product-card__badges">
                  ${topBadgeHtml || '<span></span>'}
                  <span class="product-tag product-tag--moment">${escapeHtml(product.momento)}</span>
                </div>
              </div>

              <div class="product-card__body">
                <div class="product-card__meta">
                  <span>${escapeHtml(product.marca)}</span>
                  <span class="product-card__volume">${escapeHtml(product.categoria)} · ${escapeHtml(product.volumen)}</span>
                </div>

                <h3 class="product-card__title" data-action="open-detail" data-id="${escapeHtml(product.id)}">
                  ${escapeHtml(product.nombre)}
                </h3>

                <div class="product-card__skins">
                  ${skinTagsHtml}
                </div>

                <p class="product-card__usage">
                  <strong>Uso:</strong> ${escapeHtml(product.usoCorto)}
                </p>

                <div class="product-card__footer">
                  <div class="price-row">
                    <div>
                      <span class="price-current tabular-nums">${formatPrice(product.precio)}</span>
                      ${oldPriceHtml}
                    </div>
                    ${stockTextHtml}
                  </div>

                  <div class="card-actions">
                    <button
                      type="button"
                      class="btn-card-detail"
                      data-action="open-detail"
                      data-id="${escapeHtml(product.id)}"
                      title="Ver detalle y modo de uso"
                    >
                      Modo de uso
                    </button>
                    ${primaryActionHtml}
                  </div>
                </div>
              </div>
            </article>
          </div>
        `;
      })
      .join('');
  }

  /* ========================================================================
     Product Detail & Usage Modal
     ======================================================================== */

  function openProductModal(productId) {
    const product = getProductById(productId);
    if (!product) return;

    state.modalProductoId = product.id;
    state.modalCantidad = 1;

    const imgSrc = getProductImageSources(product);
    dom.modalBrand.textContent = `${product.marca} · ${product.categoria}`;
    dom.modalTitle.textContent = product.nombre;
    dom.modalImage.onerror = () => {
      if (dom.modalImage.dataset.fallback && dom.modalImage.src !== dom.modalImage.dataset.fallback) {
        dom.modalImage.src = dom.modalImage.dataset.fallback;
        delete dom.modalImage.dataset.fallback;
      }
    };
    dom.modalImage.dataset.fallback = imgSrc.fallback;
    dom.modalImage.src = imgSrc.primary;
    dom.modalImage.alt = `${product.marca} ${product.nombre}`;

    dom.modalMetaTags.innerHTML = `
      <span class="ingredient-chip"><i class="bi bi-droplet-half me-1"></i>${escapeHtml(product.volumen)}</span>
      <span class="ingredient-chip"><i class="bi bi-sun me-1"></i>${escapeHtml(product.momento)}</span>
    `;

    dom.modalIngredients.innerHTML = (product.ingredientesClave || [])
      .map((ing) => `<span class="ingredient-chip">${escapeHtml(ing)}</span>`)
      .join('');

    dom.modalPrice.textContent = formatPrice(product.precio);
    if (product.precioAnterior) {
      dom.modalOldPrice.textContent = formatPrice(product.precioAnterior);
      dom.modalOldPrice.classList.remove('d-none');
    } else {
      dom.modalOldPrice.classList.add('d-none');
    }

    if (product.stock <= 0) {
      dom.modalStockBadge.textContent = 'Temporalmente agotado';
      dom.modalStockBadge.className = 'small fw-semibold stock-indicator--out';
    } else if (product.stock <= LOW_STOCK_THRESHOLD) {
      dom.modalStockBadge.textContent = `Últimas ${product.stock} unidades`;
      dom.modalStockBadge.className = 'small fw-semibold stock-indicator--low';
    } else {
      dom.modalStockBadge.textContent = `Disponible (${product.stock} en stock)`;
      dom.modalStockBadge.className = 'small fw-semibold stock-indicator--ok';
    }

    dom.modalSummary.textContent = product.resumen;

    dom.modalSkinTypes.innerHTML = (product.tiposPiel || [])
      .map((skin) => `<span class="skin-mini-tag">${escapeHtml(skin)}</span>`)
      .join('');

    dom.modalMoment.textContent = `Rutina ${product.momento}`;

    const steps = Array.isArray(product.modoUso) ? product.modoUso : [product.modoUso];
    dom.modalUsageSteps.innerHTML = steps.map((step) => `<li>${escapeHtml(step)}</li>`).join('');

    if (product.tipSoruna) {
      dom.modalTipText.textContent = product.tipSoruna;
      dom.modalTipBox.classList.remove('d-none');
    } else {
      dom.modalTipBox.classList.add('d-none');
    }

    syncModalPurchaseControls(product);

    if (!productModalInstance && window.bootstrap) {
      productModalInstance = new bootstrap.Modal(dom.productModalEl);
    }
    productModalInstance?.show();
  }

  function syncModalPurchaseControls(product) {
    const isOut = product.stock <= 0;

    if (isOut) {
      dom.modalQtyWrap.classList.add('d-none');
      dom.modalAddToCartBtn.disabled = true;
      dom.modalAddToCartBtn.innerHTML = '<i class="bi bi-x-circle"></i> Agotado';
      dom.modalDirectWhatsappBtn.href = buildRestockWhatsAppUrl(product);
      dom.modalDirectWhatsappBtn.innerHTML =
        '<i class="bi bi-whatsapp"></i> Avisarme cuando vuelva a ingresar';
      return;
    }

    dom.modalQtyWrap.classList.remove('d-none');
    dom.modalQtyValue.textContent = String(state.modalCantidad);
    dom.modalQtyMinus.disabled = state.modalCantidad <= 1;
    dom.modalQtyPlus.disabled = state.modalCantidad >= product.stock;

    dom.modalAddToCartBtn.disabled = false;
    dom.modalAddToCartBtn.innerHTML = `<i class="bi bi-bag-plus"></i> Agregar (${formatPrice(product.precio * state.modalCantidad)})`;

    dom.modalDirectWhatsappBtn.href = buildSingleProductWhatsAppUrl(product, state.modalCantidad);
    dom.modalDirectWhatsappBtn.innerHTML =
      '<i class="bi bi-whatsapp"></i> Pedir solo este producto por WhatsApp';
  }

  /* ========================================================================
     Render Shopping Cart Offcanvas
     ======================================================================== */

  function renderCart() {
    const { totalItems, subtotal, detailedItems } = getCartSummary();
    const threshold = state.tienda.envioGratisDesde || 199;

    // Navbar & mobile bar counters
    dom.navCartCount.textContent = String(totalItems);
    dom.navCartSubtotal.textContent = formatPrice(subtotal);
    dom.cartHeaderCount.textContent =
      totalItems === 1 ? '1 producto seleccionado' : `${totalItems} productos seleccionados`;

    if (totalItems > 0) {
      dom.mobileCartBar.classList.remove('d-none');
      document.body.classList.add('has-mobile-cart');
      dom.mobileCartItemsLabel.textContent =
        totalItems === 1 ? '1 producto' : `${totalItems} productos`;
      dom.mobileCartTotal.textContent = formatPrice(subtotal);
    } else {
      dom.mobileCartBar.classList.add('d-none');
      document.body.classList.remove('has-mobile-cart');
    }

    // Free shipping progress bar
    const progress = Math.min(100, Math.round((subtotal / threshold) * 100));
    dom.shippingProgressBar.style.width = `${progress}%`;

    if (subtotal === 0) {
      dom.shippingProgressText.innerHTML = `Envío gratis en pedidos desde <strong>${formatPrice(threshold)}</strong>.`;
    } else if (subtotal >= threshold) {
      dom.shippingProgressText.innerHTML =
        '<i class="bi bi-check-circle-fill me-1" style="color: var(--soruna-sage);"></i><strong>¡Genial! Tu pedido califica para envío gratis.</strong>';
    } else {
      const remaining = threshold - subtotal;
      dom.shippingProgressText.innerHTML = `Te faltan <strong>${formatPrice(remaining)}</strong> para obtener envío gratis.`;
    }

    if (detailedItems.length === 0) {
      dom.cartEmptyState.classList.remove('d-none');
      dom.cartItemsContainer.classList.add('d-none');
      dom.cartFooter.classList.add('d-none');
      dom.cartItemsContainer.innerHTML = '';
      return;
    }

    dom.cartEmptyState.classList.add('d-none');
    dom.cartItemsContainer.classList.remove('d-none');
    dom.cartFooter.classList.remove('d-none');

    dom.cartItemsContainer.innerHTML = detailedItems
      .map(({ product, cantidad, lineTotal }) => {
        const imgSrc = getProductImageSources(product);
        return `
          <div class="cart-item-row">
            <img src="${escapeHtml(imgSrc.primary)}" data-fallback="${escapeHtml(imgSrc.fallback)}" onerror="if(this.dataset.fallback && this.src !== this.dataset.fallback){this.src=this.dataset.fallback;this.removeAttribute('data-fallback');}" alt="${escapeHtml(product.nombre)}" class="cart-item-thumb">
            <div class="cart-item-info">
              <div class="d-flex justify-content-between align-items-start gap-2">
                <div class="cart-item-head">
                  <span class="d-block text-uppercase fw-bold" style="font-size: 0.65rem; letter-spacing: 0.1em; color: var(--soruna-sage);">
                    ${escapeHtml(product.marca)}
                  </span>
                  <h4 class="cart-item-title mb-0">
                    ${escapeHtml(product.nombre)}
                  </h4>
                  <span class="small text-muted tabular-nums">${formatPrice(product.precio)} c/u</span>
                </div>
                <button
                  type="button"
                  class="btn btn-sm p-1 text-muted border-0 flex-shrink-0"
                  data-cart-action="remove"
                  data-id="${escapeHtml(product.id)}"
                  aria-label="Eliminar ${escapeHtml(product.nombre)}"
                >
                  <i class="bi bi-trash3"></i>
                </button>
              </div>

              <div class="d-flex align-items-center justify-content-between gap-2 mt-2">
                <div class="cart-qty-pill">
                  <button type="button" data-cart-action="dec" data-id="${escapeHtml(product.id)}" aria-label="Disminuir">−</button>
                  <span class="tabular-nums">${cantidad}</span>
                  <button type="button" data-cart-action="inc" data-id="${escapeHtml(product.id)}" ${cantidad >= product.stock ? 'disabled' : ''} aria-label="Aumentar">+</button>
                </div>
                <strong class="small tabular-nums text-nowrap">${formatPrice(lineTotal)}</strong>
              </div>
            </div>
          </div>
        `;
      })
      .join('');

    dom.cartSubtotal.textContent = formatPrice(subtotal);
    dom.cartShippingEstimate.textContent =
      subtotal >= threshold ? 'Gratis' : 'A coordinar por WhatsApp';
  }

  /* ========================================================================
     Event Listeners
     ======================================================================== */

  function bindEvents() {
    // Sticky navbar scroll polish
    window.addEventListener(
      'scroll',
      () => {
        dom.navbar?.classList.toggle('is-scrolled', window.scrollY > 12);
      },
      { passive: true }
    );

    // Quick search focus button in navbar
    dom.navSearchTrigger?.addEventListener('click', () => {
      document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth' });
      setTimeout(() => dom.searchInput?.focus(), 350);
    });

    // Search input
    dom.searchInput?.addEventListener('input', (event) => {
      state.filtros.busqueda = event.target.value;
      dom.clearSearchBtn.classList.toggle('d-none', !event.target.value);
      renderProducts();
    });

    dom.clearSearchBtn?.addEventListener('click', () => {
      dom.searchInput.value = '';
      state.filtros.busqueda = '';
      dom.clearSearchBtn.classList.add('d-none');
      renderProducts();
      dom.searchInput.focus();
    });

    // Brand, category, sort & stock switch
    dom.brandFilter?.addEventListener('change', (e) => {
      state.filtros.marca = e.target.value;
      renderProducts();
    });

    dom.categoryFilter?.addEventListener('change', (e) => {
      state.filtros.categoria = e.target.value;
      renderProducts();
    });

    dom.sortSelect?.addEventListener('change', (e) => {
      state.filtros.orden = e.target.value;
      renderProducts();
    });

    dom.inStockOnly?.addEventListener('change', (e) => {
      state.filtros.soloStock = e.target.checked;
      renderProducts();
    });

    // Skin type chips delegation
    dom.skinTypeFilters?.addEventListener('click', (e) => {
      const chip = e.target.closest('.skin-chip');
      if (!chip) return;
      state.filtros.tipoPiel = chip.dataset.skin || 'todos';
      dom.skinTypeFilters.querySelectorAll('.skin-chip').forEach((btn) => {
        const isActive = btn === chip;
        btn.classList.toggle('is-active', isActive);
        btn.setAttribute('aria-pressed', String(isActive));
      });
      renderProducts();
    });

    // Reset buttons
    dom.resetFiltersBtn?.addEventListener('click', resetAllFilters);
    dom.emptyResetBtn?.addEventListener('click', resetAllFilters);

    // Product grid delegation (detail modal + add/inc/dec)
    dom.productsGrid?.addEventListener('click', (e) => {
      const actionEl = e.target.closest('[data-action]');
      if (!actionEl) return;

      const { action, id } = actionEl.dataset;
      if (action === 'open-detail') {
        openProductModal(id);
      } else if (action === 'add-cart') {
        addToCart(id, 1);
      } else if (action === 'card-inc') {
        updateCartQuantity(id, 1);
      } else if (action === 'card-dec') {
        updateCartQuantity(id, -1);
      }
    });

    dom.productsGrid?.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const mediaEl = e.target.closest('[data-action="open-detail"]');
      if (!mediaEl) return;
      e.preventDefault();
      openProductModal(mediaEl.dataset.id);
    });

    // Routine step cards -> filter catalog by category
    document.querySelectorAll('[data-filter-category]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetCategory = btn.dataset.filterCategory;
        const hasOption = [...dom.categoryFilter.options].some(
          (opt) => opt.value === targetCategory
        );
        if (hasOption) {
          state.filtros.categoria = targetCategory;
          dom.categoryFilter.value = targetCategory;
          renderProducts();
        }
        document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth' });
      });
    });

    // Modal quantity & add to cart
    dom.modalQtyMinus?.addEventListener('click', () => {
      const product = getProductById(state.modalProductoId);
      if (!product || state.modalCantidad <= 1) return;
      state.modalCantidad -= 1;
      syncModalPurchaseControls(product);
    });

    dom.modalQtyPlus?.addEventListener('click', () => {
      const product = getProductById(state.modalProductoId);
      if (!product || state.modalCantidad >= product.stock) return;
      state.modalCantidad += 1;
      syncModalPurchaseControls(product);
    });

    dom.modalAddToCartBtn?.addEventListener('click', () => {
      if (!state.modalProductoId) return;
      addToCart(state.modalProductoId, state.modalCantidad);
      productModalInstance?.hide();
    });

    // Cart items delegation
    dom.cartItemsContainer?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-cart-action]');
      if (!btn) return;
      const { cartAction, id } = btn.dataset;
      if (cartAction === 'inc') updateCartQuantity(id, 1);
      if (cartAction === 'dec') updateCartQuantity(id, -1);
      if (cartAction === 'remove') removeFromCart(id);
    });

    // Clear cart
    dom.clearCartBtn?.addEventListener('click', () => {
      clearCart();
      showToast('Carrito vaciado');
    });

    // Send Cart Order via WhatsApp
    dom.whatsappOrderBtn?.addEventListener('click', () => {
      const message = buildCartWhatsAppMessage();
      if (!message) return;
      window.open(buildWhatsAppUrl(message), '_blank', 'noopener,noreferrer');
    });
  }

  /* ========================================================================
     Initialization
     ======================================================================== */

  function applyStoreConfig() {
    const freeThresholdFormatted = `${state.tienda.moneda} ${state.tienda.envioGratisDesde}`;
    if (dom.announcementFreeShipping) {
      dom.announcementFreeShipping.textContent = freeThresholdFormatted;
    }
    if (dom.shippingFreeThreshold) {
      dom.shippingFreeThreshold.textContent = freeThresholdFormatted;
    }

    const consultUrl = buildWhatsAppUrl(state.tienda.mensajeAsesoria);
    if (dom.heroWhatsappConsult) dom.heroWhatsappConsult.href = consultUrl;
    if (dom.footerWhatsappLink) dom.footerWhatsappLink.href = consultUrl;
    if (dom.currentYear) dom.currentYear.textContent = String(new Date().getFullYear());
  }

  function normalizeRemoteCategory(rawCat) {
    const key = normalizeText(rawCat);
    const map = {
      protector: 'Protector Solar',
      'protector solar': 'Protector Solar',
      serum: 'Sérum',
      hidratante: 'Hidratante',
      limpiador: 'Limpiador',
      mascarilla: 'Mascarilla',
      kit: 'Kit',
      promocion: 'Promoción'
    };
    return map[key] || rawCat || 'Skincare';
  }

  async function tryMergeAppsScriptCatalog(baseProducts) {
    const endpoint = String(state.tienda.appsScriptUrl || '').trim();
    if (!endpoint) return baseProducts;

    try {
      const res = await fetch(endpoint, { cache: 'no-store' });
      if (!res.ok) return baseProducts;
      const payload = await res.json();
      const rows = Array.isArray(payload) ? payload : payload.productos || payload.data || [];
      if (!Array.isArray(rows) || !rows.length) return baseProducts;

      const byCode = new Map(baseProducts.map((p) => [String(p.cod_pro || p.id), { ...p }]));
      rows.forEach((row) => {
        const code = String(row.cod_pro || row.id || '').trim();
        if (!code) return;
        const existing = byCode.get(code);
        const liveStock =
          row.stock_actual !== undefined ? Number(row.stock_actual) : Number(row.stock);
        const livePrecio =
          row.precio_venta_lista !== undefined
            ? Number(String(row.precio_venta_lista).replace(/[^0-9.]/g, ''))
            : Number(row.precio);
        const livePromo =
          row.precio_promo !== undefined
            ? Number(String(row.precio_promo).replace(/[^0-9.]/g, ''))
            : Number(row.precioPromo);
        const liveImg = String(row.imagen_url || row.imagenUrl || '').trim();

        if (existing) {
          if (!Number.isNaN(liveStock)) existing.stock = liveStock;
          if (!Number.isNaN(livePrecio) && livePrecio > 0) existing.precio = livePrecio;
          if (!Number.isNaN(livePromo) && livePromo > 0) existing.precioPromo = livePromo;
          if (liveImg) existing.imagenUrl = liveImg;
          if (row.detalle_producto) existing.resumen = String(row.detalle_producto).trim();
          byCode.set(code, existing);
        } else {
          const cat = normalizeRemoteCategory(row.categoria);
          byCode.set(code, {
            id: code,
            cod_pro: code,
            nombre: String(row.nombre_pro || row.nombre || code).trim(),
            marca: String(row.marca || 'Soruna').trim(),
            categoria: cat,
            precio: !Number.isNaN(livePrecio) ? livePrecio : 0,
            precioPromo: !Number.isNaN(livePromo) ? livePromo : null,
            stock: !Number.isNaN(liveStock) ? liveStock : 0,
            volumen: `${row.contenido || ''} ${String(row.medida || '').toLowerCase()}`.trim() || '1 und',
            momento: cat === 'Protector Solar' ? 'AM' : 'AM / PM',
            tiposPiel: ['Todo tipo'],
            ingredientesClave: ['Fórmula K-Beauty'],
            resumen: String(row.detalle_producto || '').trim(),
            usoCorto: 'Aplicar según el paso correspondiente de tu rutina diaria.',
            modoUso: ['Aplica una cantidad moderada sobre la piel limpia siguiendo el orden de tu rutina coreana.'],
            tipSoruna: '',
            destacado: false,
            badge: '',
            imagenUrl: liveImg,
            imagen: getCategoryFallbackImage(cat)
          });
        }
      });

      return Array.from(byCode.values());
    } catch (err) {
      console.warn('No se pudo sincronizar con Apps Script; usando productos.json local.', err);
      return baseProducts;
    }
  }

  async function init() {
    loadCartFromStorage();
    bindEvents();

    try {
      const response = await fetch('./productos.json', { cache: 'no-store' });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const data = await response.json();

      if (data.tienda) {
        state.tienda = { ...state.tienda, ...data.tienda };
      }
      const baseProducts = Array.isArray(data.productos) ? data.productos : [];
      const mergedProducts = await tryMergeAppsScriptCatalog(baseProducts);
      state.productos = mergedProducts.map(applyEffectivePricing);

      applyStoreConfig();
      reconcileCartWithStock();
      populateDynamicFilters();
      renderProducts();
      renderCart();
    } catch (error) {
      console.error('Error cargando productos.json:', error);
      applyStoreConfig();
      dom.productsGrid.innerHTML = '';
      dom.resultsCounter.textContent = 'No se pudo cargar el catálogo';
      dom.catalogError.classList.remove('d-none');
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
