
const API_URL = GiftlyApi.base;

let editingGiftId = null;
let allGifts = [];
let allOrders = [];
// ===== AUTHORIZATION =====

async function checkAdminAccess() {
    try {
        const response = await fetch(`${API_URL}/admin/me`, {
            credentials: "include"
        });

        if (!response.ok) {
            window.location.replace("admin.html");
            return false;
        }

        const data = await response.json();

        if (!data.authenticated) {
            window.location.replace("admin.html");
            return false;
        }

        document.getElementById("authStatus").textContent = "Активна";
        return true;

    } catch (error) {
        window.location.replace("admin.html");
        return false;
    }
}

// ===== API STATUS =====

async function checkAPI() {
    const status = document.getElementById("apiStatus");

    try {
        const response = await fetch(`${API_URL}/health`);

        if (!response.ok) {
            throw new Error("API недоступен");
        }

        status.textContent = "Работает";

    } catch (error) {
        status.textContent = "Недоступен";
    }
}

// ===== GIFT STATISTICS =====

function updateStatistics(gifts) {
    const popular = gifts.filter(
        gift => gift.category === "popular"
    );

    const rare = gifts.filter(
        gift => gift.category === "rare"
    );

    const other = gifts.filter(
        gift => ["special", "limited"].includes(gift.category)
    );

    document.getElementById("totalGifts").textContent = gifts.length;
    document.getElementById("popularGifts").textContent = popular.length;
    document.getElementById("rareGifts").textContent = rare.length;
    document.getElementById("otherGifts").textContent = other.length;
    document.getElementById("giftMenuCount").textContent = gifts.length;
}

// ===== RENDER GIFTS =====

function renderGifts(gifts) {
    const tableBody = document.getElementById("giftTableBody");

    tableBody.replaceChildren();

    if (gifts.length === 0) {
        const row = document.createElement("tr");
        const cell = document.createElement("td");

        cell.colSpan = 5;
        cell.textContent = "Подарки не найдены";
        cell.className = "loading-cell";

        row.appendChild(cell);
        tableBody.appendChild(row);

        return;
    }

    gifts.forEach(gift => {
        const row = document.createElement("tr");

        // Название и эмодзи
        const nameCell = document.createElement("td");
        const nameWrapper = document.createElement("div");
        const emoji = document.createElement("span");
        const name = document.createElement("span");

        nameWrapper.className = "gift-name";
        emoji.className = "gift-emoji";
        name.className = "gift-title";

        emoji.textContent = gift.emoji || "🎁";
        name.textContent = gift.name;

        nameWrapper.append(emoji, name);
        nameCell.appendChild(nameWrapper);

        // Категория
        const categoryCell = document.createElement("td");
        const categoryBadge = document.createElement("span");

        const categoryNames = {
            popular: "Popular",
            rare: "Rare",
            limited: "Limited",
            special: "Special"
        };

        categoryBadge.className =
            `category-badge category-${gift.category}`;

        categoryBadge.textContent =
            categoryNames[gift.category] || gift.category;

        categoryCell.appendChild(categoryBadge);

        // Цена
        const priceCell = document.createElement("td");
        const priceWrapper = document.createElement("div");
        const price = document.createElement("strong");
        const currency = document.createElement("span");

        priceWrapper.className = "gift-price";
        price.className = "gift-price-value";
        currency.className = "gift-currency";

        price.textContent = gift.price;
        currency.textContent = gift.currency || "TON";

        priceWrapper.append(price, currency);
        priceCell.appendChild(priceWrapper);

        // ID
        const idCell = document.createElement("td");
        idCell.className = "gift-id";
        idCell.textContent = `#${gift.id}`;

        // Кнопки действий
        const actionsCell = document.createElement("td");
        actionsCell.className = "gift-actions";

        const editButton = document.createElement("button");
        editButton.textContent = "Изменить";
        editButton.className = "action-edit";

        editButton.addEventListener("click", () => {
            editGift(gift);
        });

        const deleteButton = document.createElement("button");
        deleteButton.textContent = "Удалить";
        deleteButton.className = "action-delete";

        deleteButton.addEventListener("click", () => {
            deleteGift(gift.id);
        });

        const copyButton = document.createElement("button");
        copyButton.textContent = "Копировать";
        copyButton.className = "action-copy";
        copyButton.addEventListener("click", () => {
            editGift(gift);
            editingGiftId = null;
            document.getElementById("modalTitle").textContent = "Копия подарка";
            document.getElementById("giftName").value = gift.name + " (копия)";
            saveButton.textContent = "Создать копию";
        });

        actionsCell.append(editButton, copyButton, deleteButton);

        row.append(
            nameCell,
            categoryCell,
            priceCell,
            idCell,
            actionsCell
        );

        tableBody.appendChild(row);
    });
}


// ===== LOAD GIFTS =====

async function loadGifts() {
    try {
        const response = await fetch(`${API_URL}/gifts`, {
            credentials: "include"
        });

        if (!response.ok) {
            throw new Error("Не удалось получить подарки");
        }

        const data = await response.json();

        allGifts = data.gifts;

        updateStatistics(allGifts);

        document.getElementById("databaseStatus").textContent =
            "Подключена";

        // Учитываем текущий поисковый запрос
        applyGiftSearch();

    } catch (error) {
        console.error("Ошибка загрузки подарков:", error);

        document.getElementById("databaseStatus").textContent =
            "Ошибка подключения";

        const tableBody = document.getElementById("giftTableBody");

        tableBody.replaceChildren();

        const row = document.createElement("tr");
        const cell = document.createElement("td");

        cell.colSpan = 5;
        cell.textContent = "Не удалось загрузить подарки";
        cell.className = "loading-cell";

        row.appendChild(cell);
        tableBody.appendChild(row);
    }
}
// ===== ЗАГРУЗКА ЗАКАЗОВ =====

async function loadOrders() {
    updateOrderInsights("loading");
    const tableBody = document.getElementById("ordersTableBody");

    tableBody.innerHTML = `
        <tr>
            <td colspan="7">Загрузка заказов...</td>
        </tr>
    `;

    try {
        const response = await fetch(`${API_URL}/admin/orders`, {
            credentials: "include"
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Не удалось загрузить заказы.");
        }

        allOrders = data.orders;
        renderOrders();
        updateOrderInsights("ready");

    } catch (error) {
        updateOrderInsights("error");
        console.error("Ошибка загрузки заказов:", error);

        tableBody.innerHTML = `
            <tr>
                <td colspan="7">Ошибка загрузки заказов.</td>
            </tr>
        `;
    }
}
// ===== ОТОБРАЖЕНИЕ ЗАКАЗОВ =====

function renderOrders() {
    const tableBody = document.getElementById("ordersTableBody");

    tableBody.replaceChildren();

    const visibleOrders = getFilteredOrders();
    updateOrderResultCount(visibleOrders.length, allOrders.length);
    if (visibleOrders.length === 0) {
        const row = document.createElement("tr");
        const cell = document.createElement("td");

        cell.colSpan = 7;
        cell.textContent = allOrders.length ? "По выбранным условиям заказов нет." : "Заказов пока нет.";

        row.appendChild(cell);
        tableBody.appendChild(row);
        return;
    }

    const statusNames = {
        pending: "Ожидает обработки",
        paid: "Оплачен",
        completed: "Выполнен",
        cancelled: "Отменён"
    };

    visibleOrders.forEach(order => {
        const row = document.createElement("tr");

        const values = [
            `#${order.id}`,
            `${order.username} (${order.email})`,
            `${order.total_amount} ${order.currency}`,
            order.items_count,
            statusNames[order.status] || order.status,
            new Date(order.created_at).toLocaleString("ru-RU")
        ];

        values.forEach(value => {
            const cell = document.createElement("td");
            cell.textContent = value;
            row.appendChild(cell);
        });

        const actionCell = document.createElement("td");
        const detailsButton = document.createElement("button");

        detailsButton.textContent = "Подробнее";
        detailsButton.className = "secondary-button";

        detailsButton.addEventListener("click", () => {
    console.log("Нажата кнопка заказа:", order.id);
    showOrderDetails(order.id);
});
        actionCell.appendChild(detailsButton);
        row.appendChild(actionCell);

        tableBody.appendChild(row);
    });
}
// ===== ПОДРОБНОСТИ ЗАКАЗА =====

async function showOrderDetails(orderId) {
    const orderModal = document.getElementById("orderModal");
    const orderDetails = document.getElementById("orderDetails");
    const orderModalTitle = document.getElementById("orderModalTitle");

    orderModalTitle.textContent = `Заказ №${orderId}`;
    orderDetails.textContent = "Загрузка информации...";

    orderModal.classList.add("active");

    try {
        const response = await fetch(`${API_URL}/admin/orders/${orderId}`, {
            credentials: "include"
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Не удалось загрузить заказ.");
        }

        const order = data.order;

        orderDetails.replaceChildren();

        const customer = document.createElement("p");
        customer.textContent = `Покупатель: ${order.username} (${order.email})`;

        const total = document.createElement("p");
        total.textContent = `Сумма: ${order.total_amount} ${order.currency}`;

        const status = document.createElement("p");
        status.textContent = `Статус: ${order.status}`;

        const itemsTitle = document.createElement("h3");
        itemsTitle.textContent = "Состав заказа";

        orderDetails.append(customer, total, status, itemsTitle);
        // Выбор нового статуса
const statusLabel = document.createElement("label");
statusLabel.textContent = "Изменить статус заказа:";

const statusSelect = document.createElement("select");
statusSelect.id = "orderStatusSelect";

const statusOptions = [
    { value: "pending", text: "Ожидает обработки" },
    { value: "completed", text: "Выполнен" },
    { value: "cancelled", text: "Отменён" }
];

statusOptions.forEach(option => {
    const optionElement = document.createElement("option");

    optionElement.value = option.value;
    optionElement.textContent = option.text;

    statusSelect.appendChild(optionElement);
});

statusSelect.value = order.status;

const saveStatusButton = document.createElement("button");
saveStatusButton.textContent = "Сохранить статус";
saveStatusButton.className = "primary-button";

orderDetails.append(statusLabel, statusSelect, saveStatusButton);
saveStatusButton.addEventListener("click", async () => {
    saveStatusButton.disabled = true;
    saveStatusButton.textContent = "Сохранение...";

    try {
        const response = await fetch(
            `${API_URL}/admin/orders/${orderId}/status`,
            {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json"
                },
                credentials: "include",
                body: JSON.stringify({
                    status: statusSelect.value
                })
            }
        );

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || "Не удалось изменить статус.");
        }

        showToast(result.message || "Статус обновлён.");

        await loadOrders();
        await showOrderDetails(orderId);

    } catch (error) {
        console.error("Ошибка изменения статуса:", error);
        showToast(error.message);
    } finally {
        saveStatusButton.disabled = false;
        saveStatusButton.textContent = "Сохранить статус";
    }
});
        order.items.forEach(item => {
            const itemElement = document.createElement("p");

            itemElement.textContent =
                `${item.gift_name} — ${item.quantity} шт. × ${item.price} ${order.currency}`;

            orderDetails.appendChild(itemElement);
        });

    } catch (error) {
        console.error("Ошибка загрузки подробностей заказа:", error);
        orderDetails.textContent = error.message;
    }
}
// ===== GIFT SEARCH =====

// ===== GIFT SEARCH, FILTER AND SORT =====

const giftSearch = document.getElementById("giftSearch");
const categoryFilter = document.getElementById("categoryFilter");
const giftSort = document.getElementById("giftSort");

function applyGiftSearch() {
    const query = giftSearch.value.trim().toLowerCase();
    const category = categoryFilter.value;
    const sort = giftSort.value;

    // Поиск и фильтрация
    let filteredGifts = allGifts.filter(gift => {
        const name = String(gift.name).toLowerCase();
        const id = String(gift.id);

        const matchesSearch =
            name.includes(query) || id.includes(query);

        const matchesCategory =
            category === "all" || gift.category === category;

        return matchesSearch && matchesCategory;
    });

    // Сортировка
    if (sort === "newest") {
        filteredGifts.sort((a, b) => Number(b.id) - Number(a.id));
    }

    if (sort === "priceAsc") {
        filteredGifts.sort((a, b) => Number(a.price) - Number(b.price));
    }

    if (sort === "priceDesc") {
        filteredGifts.sort((a, b) => Number(b.price) - Number(a.price));
    }

    if (sort === "nameAsc") {
        filteredGifts.sort((a, b) =>
            String(a.name).localeCompare(String(b.name), "ru")
        );
    }

    renderGifts(filteredGifts);
}

// Обработчики
giftSearch.addEventListener("input", applyGiftSearch);
categoryFilter.addEventListener("change", applyGiftSearch);
giftSort.addEventListener("change", applyGiftSearch);


// ===== DASHBOARD INITIALIZATION =====

document.getElementById("refreshButton").addEventListener("click", async () => {
    await checkAPI();
    await loadGifts();
});
async function logout() {
    try {
        await fetch(`${API_URL}/admin/logout`, {
            method: "POST",
            credentials: "include"
        });

        window.location.href = "admin.html";

    } catch (error) {
        console.error("Ошибка выхода:", error);
        alert("Не удалось выйти из аккаунта.");
    }
}
document.getElementById("logoutButton").addEventListener("click", logout);

async function initDashboard() {
    const authorized = await checkAdminAccess();

    if (!authorized) return;

    await Promise.all([
        checkAPI(),
        loadGifts(),
        loadOrders()
    ]);
}

initDashboard();

// ===== GIFT MODAL =====

const giftModal = document.getElementById("giftModal");
const addGiftButton = document.getElementById("addGiftButton");
const quickAddGiftButton = document.getElementById("quickAddGift");
const closeGiftModal = document.getElementById("closeGiftModal");
const cancelGiftButton = document.getElementById("cancelGiftButton");
const giftForm = document.getElementById("giftForm");

const saveButton = document.getElementById("saveGiftButton");
const formMessage = document.getElementById("giftFormMessage");

// Открытие окна добавления
function openGiftModal() {
    editingGiftId = null;
    document.getElementById("modalTitle").textContent = "Добавить подарок";

    giftForm.reset();
    formMessage.textContent = "";

    saveButton.textContent = "Сохранить подарок";

    giftModal.classList.add("active");
    updateImagePreview("");
}

// Открытие окна редактирования
function editGift(gift) {
    editingGiftId = gift.id;
    document.getElementById("modalTitle").textContent = "Изменить подарок";

    giftForm.reset();
    formMessage.textContent = "";

    document.getElementById("giftName").value = gift.name;
    document.getElementById("giftPrice").value = gift.price;
    document.getElementById("giftCurrency").value = gift.currency;
    document.getElementById("giftCategory").value = gift.category;
    document.getElementById("giftEmoji").value = gift.emoji || "";
    document.getElementById("giftTagline").value = gift.tagline || "";

    document.getElementById("giftDescription").value =
        gift.description || "";
    document.getElementById("giftImage").value =
        gift.image_url || "";

    updateImagePreview(gift.image_url || "");
    saveButton.textContent = "Сохранить изменения";

    giftModal.classList.add("active");
}

// Закрытие окна
function closeModal() {
    giftModal.classList.remove("active");

    editingGiftId = null;

    saveButton.textContent = "Сохранить подарок";
    formMessage.textContent = "";
}

// Кнопки открытия
addGiftButton.addEventListener("click", openGiftModal);
quickAddGiftButton.addEventListener("click", openGiftModal);

// Кнопки закрытия
closeGiftModal.addEventListener("click", closeModal);
cancelGiftButton.addEventListener("click", closeModal);

// Закрытие по фону
giftModal.addEventListener("click", (event) => {
    if (event.target === giftModal) {
        closeModal();
    }
});

// Закрытие клавишей Escape
document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
        closeModal();
    }
});

// ===== SAVE / UPDATE GIFT =====

giftForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    formMessage.textContent = "";

    const gift = {
    name: document.getElementById("giftName").value.trim(),
    price: Number(document.getElementById("giftPrice").value),
    currency: document.getElementById("giftCurrency").value,
    category: document.getElementById("giftCategory").value,
    emoji: document.getElementById("giftEmoji").value.trim(),
    tagline: document.getElementById("giftTagline").value.trim(),
    description: document.getElementById("giftDescription").value.trim(),
    image_url: document.getElementById("giftImage").value.trim()
};

    if (!gift.name || !Number.isFinite(gift.price) || gift.price <= 0) {
        formMessage.textContent = "Проверь название и цену подарка.";
        return;
    }

    const isEditing = editingGiftId !== null;

    saveButton.disabled = true;

    saveButton.textContent = isEditing
        ? "Обновление..."
        : "Сохранение...";

    try {
        const url = isEditing
            ? `${API_URL}/gifts/${editingGiftId}`
            : `${API_URL}/gifts`;

        const response = await fetch(url, {
            method: isEditing ? "PUT" : "POST",
            credentials: "include",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(gift)
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.message || "Не удалось сохранить подарок."
            );
        }

        closeModal();

        await loadGifts();

        alert(
            isEditing
                ? "Подарок успешно обновлён!"
                : "Подарок успешно добавлен!"
        );

    } catch (error) {
        formMessage.textContent = error.message;

    } finally {
        saveButton.disabled = false;

        saveButton.textContent = "Сохранить подарок";
    }
});

// ===== DELETE GIFT =====

async function deleteGift(giftId) {
    const confirmed = confirm(
        `Ты действительно хочешь удалить подарок #${giftId}?`
    );

    if (!confirmed) return;

    try {
        const response = await fetch(`${API_URL}/gifts/${giftId}`, {
            method: "DELETE",
            credentials: "include"
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.message || "Не удалось удалить подарок"
            );
        }

        await loadGifts();

        alert("Подарок успешно удалён!");

    } catch (error) {
        console.error("Ошибка удаления:", error);
        alert(error.message);
    }
}
// ===== IMAGE PREVIEW =====

const giftImageInput = document.getElementById("giftImage");
const giftImagePreview = document.getElementById("giftImagePreview");

function updateImagePreview(url) {
    giftImagePreview.hidden = true;
    giftImagePreview.removeAttribute("src");

    if (!url) return;

    try {
        const parsedUrl = new URL(url);

        if (parsedUrl.protocol !== "https:") return;

        giftImagePreview.src = parsedUrl.href;
    } catch {
        return;
    }
}

giftImageInput.addEventListener("input", () => {
    updateImagePreview(giftImageInput.value.trim());
});

giftImagePreview.addEventListener("load", () => {
    giftImagePreview.hidden = false;
});

giftImagePreview.addEventListener("error", () => {
    giftImagePreview.hidden = true;
});
// ===== ЗАКРЫТИЕ ОКНА ЗАКАЗА =====

const orderModal = document.getElementById("orderModal");

function closeOrderModal() {
    orderModal.classList.remove("active");
}

document.getElementById("closeOrderModal").addEventListener("click", closeOrderModal);

document.getElementById("closeOrderButton").addEventListener("click", closeOrderModal);

orderModal.addEventListener("click", (event) => {
    if (event.target === orderModal) {
        closeOrderModal();
    }
});
