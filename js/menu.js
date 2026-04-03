(function () {
  function el(id) {
    return document.getElementById(id);
  }

  function renderMenuGrid() {
    const items = window.RMStorage.getMenuItems();
    const grid = el("menuGrid");
    if (!grid) return;
    grid.innerHTML = "";

    if (!items || items.length === 0) {
      grid.innerHTML =
        '<div class="muted">No menu items. Add items in "Manage Menu".</div>';
      return;
    }

    items.forEach(function (item) {
      const card = document.createElement("div");
      card.className = "menu-card";
      card.tabIndex = 0;
      card.setAttribute("role", "button");
      card.setAttribute("aria-label", "Add " + item.name + " to cart");

      const img = document.createElement("div");
      img.className = "menu-card__img";
      const imgEl = document.createElement("img");
      imgEl.alt = item.name;
      imgEl.src = item.imageDataUrl || "";
      img.appendChild(imgEl);

      const body = document.createElement("div");
      body.className = "menu-card__body";

      const name = document.createElement("div");
      name.className = "menu-card__name";
      name.textContent = item.name;

      const meta = document.createElement("div");
      meta.className = "menu-card__meta";

      const price = document.createElement("div");
      price.className = "money";
      price.textContent = window.RMStorage.moneyFormat(
        item.price,
        window.RMStorage.getSettings().currency,
      );

      const action = document.createElement("div");
      action.className = "muted";
      action.textContent = "Tap to add";

      meta.appendChild(price);
      meta.appendChild(action);

      body.appendChild(name);
      body.appendChild(meta);

      card.appendChild(img);
      card.appendChild(body);

      function addOne() {
        window.RMStorage.addToCart(item.id, 1);
        renderCartAndBilling();
      }

      card.addEventListener("click", addOne);
      card.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") addOne();
      });

      grid.appendChild(card);
    });
  }

  function renderCart() {
    const cart = window.RMStorage.getCart();
    const menuItems = window.RMStorage.getMenuItems();
    const detailed = window.RMStorage.buildCartDetailed(cart, menuItems);
    const settings = window.RMStorage.getSettings();

    const cartItemsEl = el("cartItems");
    const cartMetaEl = el("cartMeta");
    const subtotalEl = el("cartSubtotal");
    const totalEl = el("cartTotal");

    if (cartMetaEl) {
      const count = window.RMStorage.getCartItemCount(cart);
      cartMetaEl.textContent =
        count > 0 ? count + " item(s) in cart" : "Cart is empty";
    }

    if (!cartItemsEl) return;
    cartItemsEl.innerHTML = "";

    if (detailed.items.length === 0) {
      cartItemsEl.innerHTML =
        '<div class="muted">Tap menu items to add to your cart.</div>';
    } else {
      detailed.items.forEach(function (it) {
        const row = document.createElement("div");
        row.className = "cart-item";

        const top = document.createElement("div");
        top.className = "cart-item__top";

        const left = document.createElement("div");
        const nm = document.createElement("div");
        nm.className = "cart-item__name";
        nm.textContent = it.name;

        const amt = document.createElement("div");
        amt.className = "cart-item__amount money";
        amt.textContent = window.RMStorage.moneyFormat(
          it.lineTotal,
          settings.currency,
        );

        left.appendChild(nm);
        left.appendChild(amt);

        const right = document.createElement("div");
        right.className = "cart-item__controls";

        const qtyControls = document.createElement("div");
        qtyControls.className = "qty-controls";

        const minusBtn = document.createElement("button");
        minusBtn.className = "qty-btn";
        minusBtn.type = "button";
        minusBtn.textContent = "-";
        minusBtn.setAttribute("aria-label", "Decrease quantity for " + it.name);
        minusBtn.addEventListener("click", function () {
          window.RMStorage.addToCart(it.menuId, -1);
          renderCartAndBilling();
        });

        const qtyVal = document.createElement("div");
        qtyVal.className = "qty-value";
        qtyVal.textContent = it.qty;

        const plusBtn = document.createElement("button");
        plusBtn.className = "qty-btn";
        plusBtn.type = "button";
        plusBtn.textContent = "+";
        plusBtn.setAttribute("aria-label", "Increase quantity for " + it.name);
        plusBtn.addEventListener("click", function () {
          window.RMStorage.addToCart(it.menuId, 1);
          renderCartAndBilling();
        });

        qtyControls.appendChild(minusBtn);
        qtyControls.appendChild(qtyVal);
        qtyControls.appendChild(plusBtn);

        const removeBtn = document.createElement("button");
        removeBtn.type = "button";
        removeBtn.className = "btn btn-ghost";
        removeBtn.textContent = "Remove";
        removeBtn.addEventListener("click", function () {
          window.RMStorage.removeFromCart(it.menuId);
          renderCartAndBilling();
        });

        right.appendChild(qtyControls);
        right.appendChild(removeBtn);

        top.appendChild(left);
        top.appendChild(right);

        row.appendChild(top);
        cartItemsEl.appendChild(row);
      });
    }

    if (subtotalEl)
      subtotalEl.textContent = window.RMStorage.moneyFormat(
        detailed.subtotal,
        settings.currency,
      );
    if (totalEl)
      totalEl.textContent = window.RMStorage.moneyFormat(
        detailed.total,
        settings.currency,
      );

    // Update QR and the cart-based receipt preview.
    if (window.RMBilling && window.RMBilling.updatePayUI) {
      window.RMBilling.updatePayUI({
        detailed: detailed,
        settings: settings,
      });
    }

    if (window.RMBilling && window.RMBilling.renderReceiptFromCart) {
      window.RMBilling.renderReceiptFromCart({
        restaurantName: settings.restaurantName,
        detailed: detailed,
        paidAtISO: null,
      });
    }
  }

  function renderCartAndBilling() {
    renderCart();
    // QR + receipt are updated inside renderCart().
  }

  function wireEvents() {
    const clearCartBtn = el("clearCartBtn");
    const printBillBtn = el("printBillBtn");

    if (clearCartBtn) {
      clearCartBtn.addEventListener("click", function () {
        window.RMStorage.clearCart();
        renderCartAndBilling();
      });
    }

    if (printBillBtn) {
      printBillBtn.addEventListener("click", function () {
        const cart = window.RMStorage.getCart();
        const menuItems = window.RMStorage.getMenuItems();
        const settings = window.RMStorage.getSettings();
        const itemCount = window.RMStorage.getCartItemCount(cart);

        if (itemCount > 0) {
          const detailed = window.RMStorage.buildCartDetailed(cart, menuItems);
          if (window.RMBilling && window.RMBilling.renderReceiptFromCart) {
            window.RMBilling.renderReceiptFromCart({
              restaurantName: settings.restaurantName,
              detailed: detailed,
              paidAtISO: null,
            });
          }
        } else {
          if (window.RMBilling && window.RMBilling.renderReceiptFromLastSale) {
            window.RMBilling.renderReceiptFromLastSale(settings.restaurantName);
          }
        }

        window.print();
      });
    }
  }

  function init() {
    window.RMStorage.initStorage();

    const settings = window.RMStorage.getSettings();
    const brandEl = el("restaurantBrand");
    if (brandEl)
      brandEl.textContent = settings.restaurantName || "Restaurant Billing";

    renderMenuGrid();
    renderCartAndBilling();
    wireEvents();

    // Mark-paid QR button wiring is in billing.js
    if (window.RMBilling && window.RMBilling.wirePaidButton) {
      window.RMBilling.wirePaidButton();
    }
  }

  // Allow billing.js to force a re-render after payment.
  window.RMMenu = {
    renderCartAndBilling: renderCartAndBilling,
  };

  document.addEventListener("DOMContentLoaded", init);
})();
