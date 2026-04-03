(function () {
  function el(id) {
    return document.getElementById(id);
  }

  function setText(elm, text) {
    if (elm) elm.textContent = text;
  }

  function resetForm({ keepImage }) {
    const editingId = el("editingId");
    if (editingId) editingId.value = "";
    const nameInput = el("nameInput");
    const priceInput = el("priceInput");
    if (nameInput) nameInput.value = "";
    if (priceInput) priceInput.value = "";

    if (!keepImage) pendingImageDataUrl = null;
    const preview = el("previewBox");
    if (preview) {
      preview.innerHTML =
        '<div class="img-preview__empty">No image selected</div>';
    }
    const saveBtn = el("saveBtn");
    if (saveBtn) saveBtn.textContent = "Save";
  }

  function showPreview(imageDataUrl) {
    const preview = el("previewBox");
    if (!preview) return;
    if (!imageDataUrl) {
      preview.innerHTML =
        '<div class="img-preview__empty">No image selected</div>';
      return;
    }
    preview.innerHTML = "";
    const img = document.createElement("img");
    img.alt = "preview";
    img.src = imageDataUrl;
    preview.appendChild(img);
  }

  function formatPrice(price) {
    const settings = window.RMStorage.getSettings();
    return window.RMStorage.moneyFormat(Number(price || 0), settings.currency);
  }

  // Compress image client-side to reduce localStorage size.
  function compressImageToDataUrl(file, { maxSizePx, quality }) {
    return new Promise(function (resolve, reject) {
      const reader = new FileReader();
      reader.onerror = reject;
      reader.onload = function () {
        const img = new Image();
        img.onload = function () {
          const canvas = document.createElement("canvas");
          const w = img.width || 1;
          const h = img.height || 1;
          const scale = Math.min(1, maxSizePx / Math.max(w, h));
          const nextW = Math.max(1, Math.round(w * scale));
          const nextH = Math.max(1, Math.round(h * scale));
          canvas.width = nextW;
          canvas.height = nextH;

          const ctx = canvas.getContext("2d");
          if (!ctx) return reject(new Error("Canvas context not available"));
          ctx.drawImage(img, 0, 0, nextW, nextH);
          const mime = "image/jpeg";
          const dataUrl = canvas.toDataURL(mime, quality);
          resolve(dataUrl);
        };
        img.onerror = reject;
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  let pendingImageDataUrl = null;

  async function handleImageUpload(file) {
    if (!file) {
      pendingImageDataUrl = null;
      showPreview(null);
      return;
    }
    // Limit size to keep localStorage manageable.
    const dataUrl = await compressImageToDataUrl(file, {
      maxSizePx: 600,
      quality: 0.82,
    });
    pendingImageDataUrl = dataUrl;
    showPreview(dataUrl);
  }

  function renderAdminGrid() {
    const grid = el("menuAdminGrid");
    if (!grid) return;
    const items = window.RMStorage.getMenuItems();
    grid.innerHTML = "";

    if (!items || items.length === 0) {
      grid.innerHTML = '<div class="muted">No items yet. Add one above.</div>';
      return;
    }

    items.forEach(function (item) {
      const card = document.createElement("div");
      card.className = "menu-admin-card";

      const imgWrap = document.createElement("div");
      imgWrap.className = "menu-admin-card__img";
      const img = document.createElement("img");
      img.alt = item.name;
      img.src = item.imageDataUrl || "";
      imgWrap.appendChild(img);

      const body = document.createElement("div");
      body.className = "menu-admin-card__body";

      const name = document.createElement("div");
      name.className = "menu-admin-card__name";
      name.textContent = item.name;

      const price = document.createElement("div");
      price.className = "menu-admin-card__price";
      price.textContent = formatPrice(item.price);

      const actions = document.createElement("div");
      actions.className = "menu-admin-actions";

      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "btn btn-secondary";
      editBtn.textContent = "Edit";
      editBtn.addEventListener("click", function () {
        const editingId = el("editingId");
        if (editingId) editingId.value = item.id;
        const nameInput = el("nameInput");
        const priceInput = el("priceInput");
        if (nameInput) nameInput.value = item.name;
        if (priceInput) priceInput.value = item.price;

        pendingImageDataUrl = null; // Keep existing image unless user uploads a new one.
        showPreview(item.imageDataUrl);
        const saveBtn = el("saveBtn");
        if (saveBtn) saveBtn.textContent = "Update";
      });

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn btn-danger";
      delBtn.textContent = "Delete";
      delBtn.addEventListener("click", function () {
        const ok = window.confirm("Delete menu item '" + item.name + "'?");
        if (!ok) return;
        window.RMStorage.deleteMenuItem(item.id);
        renderAdminGrid();
      });

      actions.appendChild(editBtn);
      actions.appendChild(delBtn);

      body.appendChild(name);
      body.appendChild(price);
      body.appendChild(actions);

      card.appendChild(imgWrap);
      card.appendChild(body);
      grid.appendChild(card);
    });
  }

  function loadSettingsIntoUI() {
    const settings = window.RMStorage.getSettings();
    const rn = el("settingsRestaurantName");
    const upi = el("settingsUpiId");
    const cur = el("settingsCurrency");
    if (rn) rn.value = settings.restaurantName || "";
    if (upi) upi.value = settings.upiId || "";
    if (cur) cur.value = settings.currency || "INR";
  }

  function wireSettings() {
    const settingsForm = el("settingsForm");
    const resetBtn = el("settingsResetBtn");
    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        const ok = window.confirm("Reset payment settings to defaults?");
        if (!ok) return;
        window.RMStorage.setSettings({
          restaurantName: "Restaurant",
          upiId: "your-upi-id@upi",
          currency: "INR",
        });
        loadSettingsIntoUI();
      });
    }

    if (!settingsForm) return;
    settingsForm.addEventListener("submit", function (e) {
      e.preventDefault();
      const restaurantName = el("settingsRestaurantName").value;
      const upiId = el("settingsUpiId").value;
      const currency = el("settingsCurrency").value;
      window.RMStorage.setSettings({
        restaurantName: restaurantName,
        upiId: upiId,
        currency: currency,
      });
      alert("Settings saved.");
    });
  }

  function wireMenuCRUD() {
    const form = el("menuForm");
    const editingIdEl = el("editingId");
    const nameInput = el("nameInput");
    const priceInput = el("priceInput");
    const imageInput = el("imageInput");
    const saveBtn = el("saveBtn");
    const resetBtn = el("resetBtn");
    const seedDefaultsBtn = el("seedDefaultsBtn");

    if (imageInput) {
      imageInput.addEventListener("change", async function (e) {
        const file = e.target.files && e.target.files[0];
        try {
          await handleImageUpload(file);
        } catch (err) {
          console.error(err);
          alert("Could not process image. Please try another image.");
        }
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        const imageEl = el("imageInput");
        if (imageEl) imageEl.value = "";
        pendingImageDataUrl = null;
        resetForm({ keepImage: false });
      });
    }

    if (seedDefaultsBtn) {
      seedDefaultsBtn.addEventListener("click", function () {
        const ok = window.confirm("Reset menu to default items?");
        if (!ok) return;
        window.RMStorage.setMenuItems(window.RMStorage.defaultMenuSeed());
        resetForm({ keepImage: false });
        renderAdminGrid();
      });
    }

    if (!form) return;
    form.addEventListener("submit", function (e) {
      e.preventDefault();

      const name = (nameInput.value || "").trim();
      const price = Number(priceInput.value || 0);
      const editingId = (editingIdEl.value || "").trim();

      if (!name) {
        alert("Please enter name.");
        return;
      }
      if (Number.isNaN(price) || price < 0) {
        alert("Please enter a valid price.");
        return;
      }

      const items = window.RMStorage.getMenuItems();
      const existing = editingId
        ? items.find(function (it) {
            return it.id === editingId;
          })
        : null;

      const imageDataUrl = pendingImageDataUrl
        ? pendingImageDataUrl
        : existing
          ? existing.imageDataUrl
          : null;

      window.RMStorage.upsertMenuItem({
        id: editingId || undefined,
        name: name,
        price: price,
        imageDataUrl: imageDataUrl || undefined,
      });

      // Reset UI
      const imageEl = el("imageInput");
      if (imageEl) imageEl.value = "";
      pendingImageDataUrl = null;
      resetForm({ keepImage: false });
      renderAdminGrid();
    });
  }

  function init() {
    window.RMStorage.initStorage();
    loadSettingsIntoUI();
    wireSettings();
    renderAdminGrid();
    wireMenuCRUD();
    resetForm({ keepImage: false });
  }

  document.addEventListener("DOMContentLoaded", init);
})();
