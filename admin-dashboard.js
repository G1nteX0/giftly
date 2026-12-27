
const API_URL = "http://localhost:3000/api";

// Проверяем авторизацию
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

// Проверяем работу API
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

// Загружаем подарки из PostgreSQL

async function loadGifts() {
    const tableBody = document.getElementById("giftTableBody");

    try {
        const response = await fetch(`${API_URL}/gifts`, {
            credentials: "include"
        });

        if (!response.ok) {
            throw new Error("Не удалось получить подарки");
        }

        const data = await response.json();
        const gifts = data.gifts;

        // Статистика
        const popular = gifts.filter(gift => gift.category === "popular");
        const rare = gifts.filter(gift => gift.category === "rare");
        const other = gifts.filter(gift =>
            ["special", "limited"].includes(gift.category)
        );

        document.getElementById("totalGifts").textContent = gifts.length;
        document.getElementById("popularGifts").textContent = popular.length;
        document.getElementById("rareGifts").textContent = rare.length;
        document.getElementById("otherGifts").textContent = other.length;
        document.getElementById("giftMenuCount").textContent = gifts.length;

        document.getElementById("databaseStatus").textContent = "Подключена";

        tableBody.replaceChildren();

        const latestGifts = gifts.slice(-5).reverse();

        if (latestGifts.length === 0) {
            const row = document.createElement("tr");
            const cell = document.createElement("td");

            cell.colSpan = 5;
            cell.textContent = "Подарков пока нет";
            cell.className = "loading-cell";

            row.appendChild(cell);
            tableBody.appendChild(row);
            return;
        }

        latestGifts.forEach(gift => {
            const row = document.createElement("tr");

            const nameCell = document.createElement("td");
            const categoryCell = document.createElement("td");
            const priceCell = document.createElement("td");
            const idCell = document.createElement("td");
            const actionsCell = document.createElement("td");

            nameCell.textContent = `${gift.emoji || "🎁"} ${gift.name}`;
            categoryCell.textContent = gift.category;
            priceCell.textContent = `${gift.price} ${gift.currency}`;
            idCell.textContent = `#${gift.id}`;

            // Кнопка редактирования
            const editButton = document.createElement("button");
            editButton.textContent = "Изменить";
            editButton.className = "action-edit";
            editButton.addEventListener("click", () => {
                editGift(gift);
            });

            // Кнопка удаления
            const deleteButton = document.createElement("button");
            deleteButton.textContent = "Удалить";
            deleteButton.className = "action-delete";
            deleteButton.addEventListener("click", () => {
                deleteGift(gift.id);
            });

            actionsCell.append(editButton, deleteButton);

            row.append(
                nameCell,
                categoryCell,
                priceCell,
                idCell,
                actionsCell
            );

            tableBody.appendChild(row);
        });

    } catch (error) {
        console.error("Ошибка загрузки подарков:", error);

        document.getElementById("databaseStatus").textContent =
            "Ошибка подключения";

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

// Выход из аккаунта
async function logout() {
    const button = document.getElementById("logoutButton");

    button.disabled = true;

    try {
        const response = await fetch(`${API_URL}/admin/logout`, {
            method: "POST",
            credentials: "include"
        });

        if (!response.ok) {
            throw new Error("Не удалось выйти");
        }

        window.location.replace("admin.html");

    } catch (error) {
        alert("Ошибка выхода. Попробуй ещё раз.");
        button.disabled = false;
    }
}

// Обновление данных
document.getElementById("refreshButton").addEventListener("click", async () => {
    await checkAPI();
    await loadGifts();
});

document.getElementById("logoutButton").addEventListener("click", logout);

// Запуск Dashboard
async function initDashboard() {
    const authorized = await checkAdminAccess();

    if (!authorized) return;

    await Promise.all([
        checkAPI(),
        loadGifts()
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

// Открытие окна
function openGiftModal() {
    giftForm.reset();
    document.getElementById("giftFormMessage").textContent = "";
    giftModal.classList.add("active");
}

// Закрытие окна
function closeModal() {
    giftModal.classList.remove("active");
}

// Кнопки открытия
addGiftButton.addEventListener("click", openGiftModal);
quickAddGiftButton.addEventListener("click", openGiftModal);

// Кнопки закрытия
closeGiftModal.addEventListener("click", closeModal);
cancelGiftButton.addEventListener("click", closeModal);

// Закрытие по нажатию на фон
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

// ===== SAVE NEW GIFT =====

giftForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const message = document.getElementById("giftFormMessage");
    const saveButton = document.getElementById("saveGiftButton");

    message.textContent = "";

    const gift = {
        name: document.getElementById("giftName").value.trim(),
        price: Number(document.getElementById("giftPrice").value),
        currency: document.getElementById("giftCurrency").value,
        category: document.getElementById("giftCategory").value,
        emoji: document.getElementById("giftEmoji").value.trim(),
        tagline: document.getElementById("giftTagline").value.trim(),
        description: document.getElementById("giftDescription").value.trim()
    };

    if (!gift.name || !Number.isFinite(gift.price) || gift.price <= 0) {
        message.textContent = "Проверь название и цену подарка.";
        return;
    }

    saveButton.disabled = true;
    saveButton.textContent = "Сохранение...";

    try {
        const response = await fetch(`${API_URL}/gifts`, {
            method: "POST",
            credentials: "include",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(gift)
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Не удалось сохранить подарок.");
        }

        closeModal();

        await loadGifts();

        alert("Подарок успешно добавлен!");

    } catch (error) {
        message.textContent = error.message;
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
            throw new Error(data.message || "Не удалось удалить подарок");
        }

        await loadGifts();

        alert("Подарок успешно удалён!");

    } catch (error) {
        console.error("Ошибка удаления:", error);
        alert(error.message);
    }
}
