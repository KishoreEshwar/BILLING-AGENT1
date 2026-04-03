(function () {
  function el(id) {
    return document.getElementById(id);
  }

  function toUpiLink(amount, settings) {
    const upiId = encodeURIComponent((settings.upiId || "").trim());
    const restaurantName = encodeURIComponent(
      (settings.restaurantName || "Restaurant").trim(),
    );
    const am = encodeURIComponent(String(Number(amount || 0).toFixed(2)));
    const cu = encodeURIComponent(String(settings.currency || "INR"));
    return (
      "upi://pay?pa=" +
      upiId +
      "&pn=" +
      restaurantName +
      "&am=" +
      am +
      "&cu=" +
      cu
    );
  }

  async function renderQr(upiLink) {
    const container = el("qrContainer");
    if (!container) return;
    container.innerHTML = "";

    if (!upiLink) return;

    const canvas = document.createElement("canvas");
    container.appendChild(canvas);

    // QRCode is loaded from CDN in menu.html.
    if (window.QRCode && typeof window.QRCode.toCanvas === "function") {
      await window.QRCode.toCanvas(canvas, upiLink, { margin: 1, width: 220 });
    } else {
      const fallback = document.createElement("div");
      fallback.className = "muted";
      fallback.textContent = "QR library not available.";
      container.appendChild(fallback);
    }
  }

  function setPaidButtonEnabled(enabled) {
    const btn = el("markPaidBtn");
    if (!btn) return;
    btn.disabled = !enabled;
  }

  function renderReceiptFromCart(params) {
    const receiptRestaurant = el("receiptRestaurant");
    const receiptMeta = el("receiptMeta");
    const receiptItems = el("receiptItems");
    const receiptSubtotal = el("receiptSubtotal");
    const receiptTotal = el("receiptTotal");

    if (!receiptRestaurant || !receiptItems) return;

    const settings = window.RMStorage.getSettings();
    const detailed =
      params && params.detailed
        ? params.detailed
        : { items: [], subtotal: 0, total: 0 };

    receiptRestaurant.textContent =
      params.restaurantName || settings.restaurantName || "Restaurant";
    receiptMeta.textContent = params.paidAtISO ? "Paid receipt" : "Unpaid bill";

    receiptItems.innerHTML = "";
    if (!detailed.items || detailed.items.length === 0) {
      const row = document.createElement("div");
      row.className = "receipt__row";
      row.style.justifyContent = "center";
      row.style.opacity = "0.7";
      row.textContent = "No items";
      receiptItems.appendChild(row);
    } else {
      detailed.items.forEach(function (it) {
        const row = document.createElement("div");
        row.className = "receipt__row";

        const left = document.createElement("div");
        left.textContent = it.name;

        const qty = document.createElement("div");
        qty.textContent = " " + it.qty;
        qty.className = "right";

        const amt = document.createElement("div");
        amt.textContent = window.RMStorage.moneyFormat(
          it.lineTotal,
          settings.currency,
        );
        amt.className = "right";

        row.appendChild(left);
        row.appendChild(qty);
        row.appendChild(amt);
        receiptItems.appendChild(row);
      });
    }

    receiptSubtotal.textContent = window.RMStorage.moneyFormat(
      detailed.subtotal,
      settings.currency,
    );
    receiptTotal.textContent = window.RMStorage.moneyFormat(
      detailed.total,
      settings.currency,
    );
  }

  function renderReceiptFromLastSale(restaurantName) {
    const receiptRestaurant = el("receiptRestaurant");
    const receiptMeta = el("receiptMeta");
    const receiptItems = el("receiptItems");
    const receiptSubtotal = el("receiptSubtotal");
    const receiptTotal = el("receiptTotal");

    if (!receiptRestaurant || !receiptItems) return;

    const settings = window.RMStorage.getSettings();
    const sale = window.RMStorage.getLastReceipt();

    receiptRestaurant.textContent =
      restaurantName || (settings && settings.restaurantName) || "Restaurant";
    if (!sale) {
      receiptMeta.textContent = "No paid receipts yet";
      receiptItems.innerHTML =
        '<div class="muted">Pay a bill to generate receipts.</div>';
      receiptSubtotal.textContent = "0";
      receiptTotal.textContent = "0";
      return;
    }

    const paidDate = new Date(sale.paidAtISO);
    receiptMeta.textContent = "Paid receipt · " + paidDate.toLocaleString();

    receiptItems.innerHTML = "";
    (sale.items || []).forEach(function (it) {
      const row = document.createElement("div");
      row.className = "receipt__row";

      const left = document.createElement("div");
      left.textContent = it.name;

      const qty = document.createElement("div");
      qty.textContent = " " + it.qty;
      qty.className = "right";

      const amt = document.createElement("div");
      amt.textContent = window.RMStorage.moneyFormat(
        it.lineTotal,
        settings.currency,
      );
      amt.className = "right";

      row.appendChild(left);
      row.appendChild(qty);
      row.appendChild(amt);
      receiptItems.appendChild(row);
    });

    receiptSubtotal.textContent = window.RMStorage.moneyFormat(
      sale.subtotal,
      settings.currency,
    );
    receiptTotal.textContent = window.RMStorage.moneyFormat(
      sale.total,
      settings.currency,
    );
  }

  function renderQrMeta(detailed, settings) {
    const qrMeta = el("qrMeta");
    const metaHint = el("qrHint");
    if (!qrMeta) return;
    if (!detailed || !detailed.total || Number(detailed.total) <= 0) {
      qrMeta.textContent = "";
      if (metaHint)
        metaHint.textContent = "QR will be generated from your cart total.";
      return;
    }
    if (metaHint)
      metaHint.textContent =
        "Scan to pay " +
        window.RMStorage.moneyFormat(detailed.total, settings.currency);
    qrMeta.textContent = "UPI: " + settings.upiId;
  }

  async function updatePayUI(params) {
    const settings = params.settings || window.RMStorage.getSettings();
    const detailed = params.detailed || { items: [], subtotal: 0, total: 0 };

    const amount = Number(detailed.total || 0);
    setPaidButtonEnabled(amount > 0);
    renderQrMeta(detailed, settings);

    if (amount <= 0) {
      const container = el("qrContainer");
      if (container) container.innerHTML = "";
      window.RMBillingLatestUpiLink = "";
      return;
    }

    const upiLink = toUpiLink(amount, settings);
    await renderQr(upiLink);

    // Store latest upi link for recordSale call.
    window.RMBillingLatestUpiLink = upiLink;
  }

  function wirePaidButton() {
    const btn = el("markPaidBtn");
    if (!btn) return;

    btn.addEventListener("click", async function () {
      const cart = window.RMStorage.getCart();
      const menuItems = window.RMStorage.getMenuItems();
      const settings = window.RMStorage.getSettings();

      const itemCount = window.RMStorage.getCartItemCount(cart);
      if (itemCount <= 0) return;

      const detailed = window.RMStorage.buildCartDetailed(cart, menuItems);
      const total = Number(detailed.total || 0);
      if (total <= 0) return;

      const upiLink =
        window.RMBillingLatestUpiLink || toUpiLink(total, settings);

      // Simple UX: user confirms payment on their device.
      const ok = window.confirm(
        "Mark as paid and clear cart? Total: " +
          window.RMStorage.moneyFormat(total, settings.currency),
      );
      if (!ok) return;

      const sale = window.RMStorage.recordSale({
        paidAtISO: new Date().toISOString(),
        items: (detailed.items || []).map(function (it) {
          return {
            menuId: it.menuId,
            name: it.name,
            price: it.price,
            qty: it.qty,
            lineTotal: it.lineTotal,
          };
        }),
        subtotal: detailed.subtotal,
        total: detailed.total,
        upiLink: upiLink,
      });

      window.RMStorage.clearCart();
      if (window.RMMenu && window.RMMenu.renderCartAndBilling) {
        window.RMMenu.renderCartAndBilling();
      }
      // Ensure printing uses the paid receipt even though cart is now empty.
      renderReceiptFromLastSale(settings.restaurantName);
    });
  }

  // Public API
  window.RMBilling = {
    toUpiLink: toUpiLink,
    updatePayUI: updatePayUI,
    renderReceiptFromCart: renderReceiptFromCart,
    renderReceiptFromLastSale: renderReceiptFromLastSale,
    wirePaidButton: wirePaidButton,
  };
})();
