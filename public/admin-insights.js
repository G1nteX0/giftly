const orderStatusLabels = {
    pending: "Ожидает обработки",
    paid: "Оплачен",
    completed: "Выполнен",
    cancelled: "Отменён"
};

let ordersDataState = "loading";
let toastTimer;

function showToast(message) {
    let toast = document.getElementById("dashboardToast");
    if (!toast) {
        toast = document.createElement("div");
        toast.id = "dashboardToast";
        toast.className = "dashboard-toast";
        toast.setAttribute("role", "status");
        document.body.append(toast);
    }
    toast.textContent = message;
    toast.classList.add("visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("visible"), 3500);
}

function getFilteredOrders() {
    const query = document.getElementById("orderSearch").value.trim().toLowerCase();
    const status = document.getElementById("orderStatusFilter").value;
    const direction = document.getElementById("orderSort").value === "oldest" ? 1 : -1;

    return allOrders.filter(order => {
        const searchable = [order.id, order.username, order.email].join(" ").toLowerCase();
        return searchable.includes(query) && (status === "all" || order.status === status);
    }).sort((a, b) => direction * (new Date(a.created_at) - new Date(b.created_at)));
}

function updateOrderResultCount(visible, total) {
    document.getElementById("orderResultCount").textContent = `Показано ${visible} из ${total}`;
}

function updateOrderInsights(state) {
    ordersDataState = state;
    document.getElementById("exportOrdersButton").disabled = state !== "ready";
    if (state !== "ready") {
        const message = state === "loading" ? "Загрузка…" : "Нет данных";
        ["metricOrders", "metricRevenue", "metricCustomers"].forEach(id => {
            document.getElementById(id).textContent = message;
        });
        document.getElementById("statusDistribution").textContent = message;
        document.getElementById("orderResultCount").textContent = message;
        return;
    }
    renderOrderInsights();
}

function renderOrderInsights() {
    if (ordersDataState !== "ready") return;
    const period = document.getElementById("analyticsPeriod").value;
    const cutoff = period === "all" ? -Infinity : Date.now() - Number(period) * 86400000;
    const orders = allOrders.filter(order => new Date(order.created_at).getTime() >= cutoff);
    const customers = new Set(orders.map(order => order.user_id || order.email).filter(Boolean));
    const totals = new Map();
    orders.filter(order => ["paid", "completed"].includes(order.status)).forEach(order => {
        const currency = order.currency || "TON";
        totals.set(currency, (totals.get(currency) || 0) + Number(order.total_amount || 0));
    });
    const numberFormat = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 2 });
    document.getElementById("metricOrders").textContent = orders.length;
    document.getElementById("metricCustomers").textContent = customers.size;
    document.getElementById("metricRevenue").textContent = [...totals].map(
        ([currency, amount]) => `${numberFormat.format(amount)} ${currency}`
    ).join(" · ") || "0";

    const distribution = document.getElementById("statusDistribution");
    distribution.replaceChildren();
    Object.entries(orderStatusLabels).forEach(([status, label]) => {
        const count = orders.filter(order => order.status === status).length;
        const percent = orders.length ? Math.round(count / orders.length * 100) : 0;
        const row = document.createElement("div");
        row.className = "distribution-row";
        const name = document.createElement("span");
        name.textContent = label;
        const track = document.createElement("div");
        track.className = "distribution-track";
        const fill = document.createElement("div");
        fill.className = `distribution-fill status-${status}`;
        fill.style.width = percent + "%";
        track.append(fill);
        const value = document.createElement("strong");
        value.textContent = `${count} · ${percent}%`;
        row.append(name, track, value);
        distribution.append(row);
    });
}

function exportFilteredOrders() {
    if (ordersDataState !== "ready") return;
    const orders = getFilteredOrders();
    if (!orders.length) {
        showToast("Нет заказов для экспорта.");
        return;
    }
    const rows = [
        ["ID", "Покупатель", "Email", "Сумма", "Валюта", "Позиций", "Статус", "Дата"],
        ...orders.map(order => [
            order.id, order.username, order.email, order.total_amount, order.currency,
            order.items_count, orderStatusLabels[order.status] || order.status, order.created_at
        ])
    ];
    const csv = rows.map(row => row.map(value => {
        let text = String(value ?? "");
        if (/^[=+@\-\t\r]/.test(text)) text = "'" + text;
        return '"' + text.replace(/"/g, '""') + '"';
    }).join(";")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `giftly-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function showDashboardView() {
    const views = {
        overview: { title: "Обзор", sections: ["welcomeSection", "statsSection", "giftsSection", "bottomSection"] },
        gifts: { title: "Подарки", sections: ["giftsSection"] },
        orders: { title: "Заказы", sections: ["ordersSection"] },
        analytics: { title: "Аналитика", sections: ["analyticsSection"] }
    };
    const requested = location.hash.slice(1);
    const current = Object.hasOwn(views, requested) ? requested : "overview";
    const ids = ["welcomeSection", "statsSection", "giftsSection", "bottomSection", "ordersSection", "analyticsSection"];
    ids.forEach(id => {
        document.getElementById(id).hidden = !views[current].sections.includes(id);
    });
    document.getElementById("dashboardTitle").textContent = views[current].title;
    document.querySelectorAll("[data-view]").forEach(link => {
        const active = link.dataset.view === current;
        link.classList.toggle("active", active);
        if (active) link.setAttribute("aria-current", "page");
        else link.removeAttribute("aria-current");
    });
    if (current === "analytics") renderOrderInsights();
}

["orderSearch", "orderStatusFilter", "orderSort"].forEach(id => {
    const element = document.getElementById(id);
    element.addEventListener(id === "orderSearch" ? "input" : "change", () => {
        if (ordersDataState === "ready") renderOrders();
    });
});
document.getElementById("analyticsPeriod").addEventListener("change", renderOrderInsights);
document.getElementById("exportOrdersButton").addEventListener("click", exportFilteredOrders);
document.getElementById("refreshOrdersButton").addEventListener("click", () => loadOrders());
window.addEventListener("hashchange", showDashboardView);
showDashboardView();
