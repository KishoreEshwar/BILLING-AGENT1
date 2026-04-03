(function () {
  const STORAGE_KEYS = {
    menuItems: "rm_menu_items",
    cart: "rm_cart",
    sales: "rm_sales",
    settings: "rm_settings",
    lastReceipt: "rm_last_receipt",
  };

  const DEFAULT_SETTINGS = {
    restaurantName: "Restaurant",
    upiId: "your-upi-id@upi",
    currency: "INR",
  };

  function safeParseJSON(value, fallback) {
    try {
      return JSON.parse(value);
    } catch (e) {
      return fallback;
    }
  }

  function moneyFormat(amount, currency) {
    // Keep it simple; avoid locale edge cases across browsers.
    const num = Number(amount || 0);
    if (!currency || currency === "INR") {
      return "₹" + num.toFixed(2).replace(/\.00$/, "");
    }
    return num.toFixed(2).replace(/\.00$/, "") + " " + currency;
  }

  function svgPlaceholderDataUrl(label, bg1, bg2) {
    const safeLabel = String(label || "")
      .toLowerCase()
      .replace(/[^a-z0-9 _-]/gi, "");
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="640" height="420">
        <defs>
          <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stop-color="${bg1}" stop-opacity="0.9"/>
            <stop offset="1" stop-color="${bg2}" stop-opacity="0.9"/>
          </linearGradient>
        </defs>
        <rect width="100%" height="100%" fill="url(#g)" rx="24"/>
        <g font-family="Arial, Helvetica, sans-serif" fill="#ffffff" text-anchor="middle">
          <text x="50%" y="52%" font-size="44" font-weight="800" dominant-baseline="middle">${safeLabel}</text>
          <text x="50%" y="68%" font-size="18" font-weight="600" opacity="0.9" dominant-baseline="middle">menu</text>
        </g>
      </svg>
    `.trim();

    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }

  function defaultMenuSeed() {
    const base = [
      { name: "idly", price: 40, colors: ["#4f8cff", "#6d28d9"] },
      { name: "puttu", price: 60, colors: ["#22c55e", "#16a34a"] },
      { name: "poori", price: 50, colors: ["#f59e0b", "#ef4444"] },
      { name: "cofee", price: 30, colors: ["#a78bfa", "#4f46e5"] },
      { name: "dosai", price: 55, colors: ["#f43f5e", "#fb7185"] },
      { name: "vada", price: 35, colors: ["#14b8a6", "#0ea5e9"] },
    ];

    return base.map(function (item, idx) {
      return {
        id: "menu_" + idx + "_" + item.name,
        name: item.name,
        price: Number(item.price || 0),
        imageDataUrl: svgPlaceholderDataUrl(
          item.name,
          item.colors[0],
          item.colors[1],
        ),
      };
    });
  }

  function getSettings() {
    const raw = localStorage.getItem(STORAGE_KEYS.settings);
    return safeParseJSON(raw, DEFAULT_SETTINGS);
  }

  function setSettings(settings) {
    const next = Object.assign({}, DEFAULT_SETTINGS, settings || {});
    localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(next));
    return next;
  }

  function getMenuItems() {
    const raw = localStorage.getItem(STORAGE_KEYS.menuItems);
    const parsed = safeParseJSON(raw, []);
    return Array.isArray(parsed) ? parsed : [];
  }

  function setMenuItems(items) {
    const next = Array.isArray(items) ? items : [];
    localStorage.setItem(STORAGE_KEYS.menuItems, JSON.stringify(next));
    return next;
  }

  function initStorage() {
    // Settings seed
    if (!localStorage.getItem(STORAGE_KEYS.settings)) {
      setSettings(DEFAULT_SETTINGS);
    }

    // Menu seed
    const menuItems = getMenuItems();
    if (!menuItems || menuItems.length === 0) {
      setMenuItems(defaultMenuSeed());
    }

    // Cart seed
    if (!localStorage.getItem(STORAGE_KEYS.cart)) {
      localStorage.setItem(STORAGE_KEYS.cart, JSON.stringify({ items: {} }));
    }

    // Sales seed
    if (!localStorage.getItem(STORAGE_KEYS.sales)) {
      localStorage.setItem(STORAGE_KEYS.sales, JSON.stringify([]));
    }
  }

  function getCart() {
    const raw = localStorage.getItem(STORAGE_KEYS.cart);
    const parsed = safeParseJSON(raw, { items: {} });
    const safe =
      parsed && parsed.items && typeof parsed.items === "object"
        ? parsed
        : { items: {} };
    return { items: safe.items };
  }

  function setCart(cart) {
    const next =
      cart && cart.items && typeof cart.items === "object"
        ? cart
        : { items: {} };
    localStorage.setItem(STORAGE_KEYS.cart, JSON.stringify(next));
    return next;
  }

  function getCartItemCount(cart) {
    const c = cart || getCart();
    return Object.values(c.items || {}).reduce(function (sum, qty) {
      return sum + Number(qty || 0);
    }, 0);
  }

  function addToCart(menuId, qty) {
    const cart = getCart();
    const current = Number(cart.items[menuId] || 0);
    const delta = Number(qty == null ? 1 : qty);
    const nextQty = current + delta;
    cart.items[menuId] = Math.max(0, nextQty);
    if (cart.items[menuId] === 0) delete cart.items[menuId];
    setCart(cart);
    return cart;
  }

  function setCartQty(menuId, qty) {
    const cart = getCart();
    const nextQty = Math.max(0, Number(qty || 0));
    if (nextQty <= 0) delete cart.items[menuId];
    else cart.items[menuId] = nextQty;
    setCart(cart);
    return cart;
  }

  function removeFromCart(menuId) {
    const cart = getCart();
    if (cart.items && menuId in cart.items) {
      delete cart.items[menuId];
    }
    setCart(cart);
    return cart;
  }

  function clearCart() {
    setCart({ items: {} });
  }

  function buildCartDetailed(cart, menuItems) {
    const itemsMap = {};
    (menuItems || []).forEach(function (m) {
      itemsMap[m.id] = m;
    });

    const cartItems = [];
    const c = cart || getCart();
    Object.keys(c.items || {}).forEach(function (menuId) {
      const qty = Number(c.items[menuId] || 0);
      if (qty <= 0) return;
      const menu = itemsMap[menuId];
      if (!menu) return;
      const price = Number(menu.price || 0);
      const lineTotal = price * qty;
      cartItems.push({
        menuId: menuId,
        name: menu.name,
        price: price,
        qty: qty,
        lineTotal: lineTotal,
        imageDataUrl: menu.imageDataUrl,
      });
    });

    // Stable ordering
    cartItems.sort(function (a, b) {
      return a.name.localeCompare(b.name);
    });

    const subtotal = cartItems.reduce(function (sum, it) {
      return sum + Number(it.lineTotal || 0);
    }, 0);

    return {
      items: cartItems,
      subtotal: subtotal,
      total: subtotal,
    };
  }

  function formatMonthKey(isoString) {
    const d = new Date(isoString);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    return y + "-" + m;
  }

  function getSales() {
    const raw = localStorage.getItem(STORAGE_KEYS.sales);
    const parsed = safeParseJSON(raw, []);
    return Array.isArray(parsed) ? parsed : [];
  }

  function setSales(sales) {
    localStorage.setItem(
      STORAGE_KEYS.sales,
      JSON.stringify(Array.isArray(sales) ? sales : []),
    );
  }

  function getLastReceipt() {
    const raw = localStorage.getItem(STORAGE_KEYS.lastReceipt);
    return safeParseJSON(raw, null);
  }

  function setLastReceipt(receipt) {
    if (!receipt) {
      localStorage.removeItem(STORAGE_KEYS.lastReceipt);
      return;
    }
    localStorage.setItem(STORAGE_KEYS.lastReceipt, JSON.stringify(receipt));
  }

  function recordSale(params) {
    const settings = getSettings();
    const paidAtISO = params.paidAtISO || new Date().toISOString();
    const monthKey = formatMonthKey(paidAtISO);
    const upiLink = params.upiLink || "";

    const sale = {
      id: "sale_" + paidAtISO + "_" + Math.random().toString(16).slice(2),
      paidAtISO: paidAtISO,
      monthKey: monthKey,
      items: Array.isArray(params.items) ? params.items : [],
      subtotal: Number(params.subtotal || 0),
      total: Number(params.total || 0),
      upiLink: upiLink,
      restaurantName: settings.restaurantName,
    };

    const sales = getSales();
    sales.push(sale);
    setSales(sales);
    setLastReceipt(sale);
    return sale;
  }

  function upsertMenuItem({ id, name, price, imageDataUrl }) {
    const items = getMenuItems();
    const normalized = {
      id: id || "menu_" + Date.now(),
      name: String(name || "").trim(),
      price: Number(price || 0),
      imageDataUrl:
        imageDataUrl ||
        svgPlaceholderDataUrl(name || "item", "#4f8cff", "#6d28d9"),
    };

    const idx = items.findIndex(function (it) {
      return it.id === normalized.id;
    });

    if (idx >= 0) {
      items[idx] = normalized;
    } else {
      items.push(normalized);
    }
    setMenuItems(items);
    return normalized;
  }

  function deleteMenuItem(id) {
    const items = getMenuItems();
    const next = items.filter(function (it) {
      return it.id !== id;
    });
    setMenuItems(next);
    return next;
  }

  // Expose API
  window.RMStorage = {
    keys: STORAGE_KEYS,
    moneyFormat: moneyFormat,
    initStorage: initStorage,
    getSettings: getSettings,
    setSettings: setSettings,

    getMenuItems: getMenuItems,
    setMenuItems: setMenuItems,

    getCart: getCart,
    setCart: setCart,
    addToCart: addToCart,
    setCartQty: setCartQty,
    removeFromCart: removeFromCart,
    clearCart: clearCart,
    getCartItemCount: getCartItemCount,
    buildCartDetailed: buildCartDetailed,

    getSales: getSales,
    recordSale: recordSale,
    getLastReceipt: getLastReceipt,
    setLastReceipt: setLastReceipt,

    upsertMenuItem: upsertMenuItem,
    deleteMenuItem: deleteMenuItem,

    // Useful for Manage Menu to build new defaults quickly
    defaultMenuSeed: defaultMenuSeed,
    formatMonthKey: formatMonthKey,
  };
})();
