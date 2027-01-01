const paymentMessage = document.getElementById("paymentMessage");
const checkout = document.getElementById("nftCheckout");
const offerSelect = document.getElementById("nftOffer");
const recipientInput = document.getElementById("nftRecipient");
const orderId = new URLSearchParams(location.search).get("order");
const labels = {
    pending: "Ожидаем подтверждения оплаты.",
    test_paid: "Тестовая оплата завершена. Подарок не передавался.",
    transferring: "Передача подарка выполняется.",
    delivered: "Подарок передан.",
    delivery_review: "Нужна проверка передачи администратором.",
    creation_review: "Нужна проверка платежа администратором.",
    canceled: "Платёж отменён."
};

async function showStatus() {
    const data = await GiftlyApi.request("/nft-payments/" + encodeURIComponent(orderId));
    paymentMessage.textContent = data.status === "pending" ? "Тестовый заказ ожидает подтверждения." :
        labels[data.status] || "Тестовый заказ завершён.";
    document.getElementById("testConfirmation").hidden = data.status !== "pending";
}

document.querySelectorAll("[data-decision]").forEach(button => button.addEventListener("click", async () => {
    button.disabled = true;
    try {
        await GiftlyApi.request("/nft-payments/" + encodeURIComponent(orderId) + "/confirm", {
            method: "POST", json: { decision: button.dataset.decision }
        });
        await showStatus();
    } catch { paymentMessage.textContent = "Не удалось завершить тест. Обновите страницу."; }
    finally { button.disabled = false; }
}));

async function initPayments() {
    if (orderId) return showStatus();
    const data = await GiftlyApi.request("/nft-payments/offers");
    if (!data.configured) {
        paymentMessage.textContent = "Оплата пока не настроена.";
        return;
    }
    paymentMessage.textContent = "Локальная тестовая оплата. Подарки демонстрационные, деньги не списываются.";
    for (const gift of data.offers) {
        const option = document.createElement("option");
        option.value = gift.slug;
        option.textContent = gift.title + " #" + gift.number + " · " +
            (gift.kopecks / 100).toLocaleString("ru-RU") + " ₽";
        offerSelect.append(option);
    }
    if (!data.offers.length) {
        paymentMessage.textContent += " Нет доступных предложений.";
        return;
    }
    checkout.hidden = false;
}

checkout.addEventListener("submit", async event => {
    event.preventDefault();
    const button = checkout.querySelector("button");
    button.disabled = true;
    try {
        const data = await GiftlyApi.request("/nft-payments", {
            method: "POST", json: { slug: offerSelect.value, recipient: recipientInput.value }
        });
        location.assign(data.url);
    } catch (error) {
        paymentMessage.textContent = error.message || "Ошибка оплаты.";
        button.disabled = false;
    }
});
initPayments().catch(() => {
    paymentMessage.textContent = "Не удалось загрузить оплату. Войдите в GIFTLY или попробуйте позже.";
});
