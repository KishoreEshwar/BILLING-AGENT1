(function () {
  function el(id) {
    return document.getElementById(id);
  }

  function monthKeyToLabel(monthKey) {
    // monthKey format: YYYY-MM
    if (!monthKey || typeof monthKey !== "string") return monthKey;
    const [y, m] = monthKey.split("-");
    const dt = new Date(Number(y), Number(m) - 1, 1);
    const monthName = dt.toLocaleString(undefined, { month: "short" });
    return monthName + " " + y;
  }

  function renderReport() {
    const body = el("reportBody");
    const empty = el("reportEmpty");
    const settings = window.RMStorage.getSettings();
    if (!body) return;

    const sales = window.RMStorage.getSales();
    if (!sales || sales.length === 0) {
      body.innerHTML = "";
      if (empty) empty.style.display = "block";
      return;
    }

    if (empty) empty.style.display = "none";

    // Group by monthKey
    const byMonth = {};
    sales.forEach(function (sale) {
      const mk =
        sale.monthKey || window.RMStorage.formatMonthKey(sale.paidAtISO);
      if (!byMonth[mk]) {
        byMonth[mk] = { monthKey: mk, orders: 0, totalQty: 0, revenue: 0 };
      }
      byMonth[mk].orders += 1;
      byMonth[mk].revenue += Number(sale.total || 0);
      const items = Array.isArray(sale.items) ? sale.items : [];
      items.forEach(function (it) {
        byMonth[mk].totalQty += Number(it.qty || 0);
      });
    });

    const months = Object.keys(byMonth).sort(function (a, b) {
      return b.localeCompare(a);
    });

    body.innerHTML = "";
    months.forEach(function (mk) {
      const agg = byMonth[mk];
      const tr = document.createElement("tr");

      const tdMonth = document.createElement("td");
      tdMonth.textContent = monthKeyToLabel(mk);

      const tdOrders = document.createElement("td");
      tdOrders.textContent = String(agg.orders);

      const tdQty = document.createElement("td");
      tdQty.textContent = String(agg.totalQty);

      const tdRevenue = document.createElement("td");
      tdRevenue.textContent = window.RMStorage.moneyFormat(
        agg.revenue,
        settings.currency,
      );

      tr.appendChild(tdMonth);
      tr.appendChild(tdOrders);
      tr.appendChild(tdQty);
      tr.appendChild(tdRevenue);
      body.appendChild(tr);
    });
  }

  function wire() {
    const refreshBtn = el("refreshReportBtn");
    const clearBtn = el("clearReportBtn");

    if (refreshBtn) {
      refreshBtn.addEventListener("click", function () {
        renderReport();
      });
    }

    if (clearBtn) {
      clearBtn.addEventListener("click", function () {
        const ok = window.confirm(
          "Clear saved receipts? This cannot be undone.",
        );
        if (!ok) return;
        window.localStorage.setItem(
          window.RMStorage.keys.sales,
          JSON.stringify([]),
        );
        window.localStorage.removeItem(window.RMStorage.keys.lastReceipt);
        renderReport();
      });
    }
  }

  function init() {
    window.RMStorage.initStorage();
    wire();
    renderReport();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
