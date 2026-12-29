
const API_URL = location.hostname === "localhost"
    ? "http://localhost:3000/api"
    : "/api";

function showOrderError(container, message) {
    const errorText = document.createElement("p");

    errorText.textContent = message;
    errorText.style.color = "#f28ac4";

    container.innerHTML = "";
    container.appendChild(errorText);
}
async function loadOrders() {
    const ordersList = document.getElementById("ordersList");

    try {
        const response = await fetch(`${API_URL}/orders`, {
            credentials: "include"
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Не удалось загрузить заказы.");
        }

        ordersList.innerHTML = "";

        if (data.orders.length === 0) {
            ordersList.textContent = "У вас пока нет заказов.";
            return;
        }

        data.orders.forEach(order => {
            const orderCard = document.createElement("div");
            orderCard.className = "order-card";

            const orderTitle = document.createElement("h3");
            orderTitle.textContent = `Заказ №${order.id}`;

            const orderPrice = document.createElement("p");
            orderPrice.textContent =
                `Сумма: ${order.total_amount} ${order.currency}`;

const statusNames = {
    pending: "Ожидает обработки",
    paid: "Оплачен",
    completed: "Выполнен",
    cancelled: "Отменён"
};

const orderStatus = document.createElement("p");
orderStatus.textContent =
    `Статус: ${statusNames[order.status] || "Неизвестный статус"}`;


            const orderDate = document.createElement("p");
            orderDate.textContent =
                `Дата: ${new Date(order.created_at).toLocaleString("ru-RU")}`;

            orderCard.append(
                orderTitle,
                orderPrice,
                orderStatus,
                orderDate
            );

const detailsButton = document.createElement("button");
detailsButton.className = "order-details-button";
detailsButton.textContent = "Подробнее о заказе";

const detailsContainer = document.createElement("div");
detailsContainer.className = "order-details";
detailsContainer.hidden = true;

detailsButton.addEventListener("click", async () => {
    if (!detailsContainer.hidden) {
        detailsContainer.hidden = true;
        detailsButton.textContent = "Подробнее о заказе";
        return;
    }

    detailsButton.disabled = true;
    detailsButton.textContent = "Загрузка...";

    try {
        const response = await fetch(
            `${API_URL}/orders/${order.id}`,
            { credentials: "include" }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Не удалось загрузить заказ.");
        }

        detailsContainer.innerHTML = "";

        data.order.items.forEach(item => {
            const itemElement = document.createElement("p");

            itemElement.textContent =
                `${item.gift_name} × ${item.quantity} — ${item.price} ${data.order.currency}`;

            detailsContainer.appendChild(itemElement);
        });

        detailsContainer.hidden = false;
        detailsButton.textContent = "Скрыть подробности";

    } catch (error) {
        console.error("Ошибка загрузки подробностей:", error);
        showOrderError(detailsContainer, error.message);
        detailsContainer.hidden = false;
    } finally {
        detailsButton.disabled = false;
    }
});

orderCard.append(detailsButton, detailsContainer);

            ordersList.appendChild(orderCard);
        });

    } catch (error) {
        console.error("Ошибка загрузки заказов:", error);
        ordersList.textContent = error.message;
    }
}

async function loadProfile() {
    try {
        const response = await fetch(`${API_URL}/auth/me`, {
            credentials: "include"
        });

        if (!response.ok) {
            window.location.href = "auth.html";
            return;
        }

        const data = await response.json();

        document.getElementById("profileUsername").textContent =
            data.user.username;

        document.getElementById("profileEmail").textContent =
            data.user.email;
        await loadOrders();
    } catch (error) {
        console.error("Ошибка загрузки профиля:", error);
    }
}

loadProfile();

const logoutButton = document.getElementById("logoutButton");

logoutButton.addEventListener("click", async () => {
    try {
        const response = await fetch(`${API_URL}/auth/logout`, {
            method: "POST",
            credentials: "include"
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Не удалось выйти.");
        }

        window.location.href = "index.html";

    } catch (error) {
        console.error("Ошибка выхода:", error);
        alert(error.message);
    }
});
