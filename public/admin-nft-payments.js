async function loadAdminPayments() {
    const state = document.getElementById("adminPaymentState");
    const list = document.getElementById("adminPaymentList");
    state.textContent = "Загрузка…";
    list.replaceChildren();
    try {
        const response = await fetch("/api/admin/nft-payments");
        if (!response.ok) throw new Error();
        const data = await response.json();
        state.textContent = data.payments.length ? "" : "Платежей пока нет.";
        for (const payment of data.payments) {
            const line = document.createElement("p");
            line.textContent = [payment.slug, (Number(payment.kopecks) / 100).toLocaleString("ru-RU") + " ₽",
                payment.mode, payment.status, "ID " + payment.id].join(" · ");
            list.append(line);
        }
    } catch { state.textContent = "Не удалось загрузить платежи. Проверьте вход администратора."; }
}
document.getElementById("reloadPayments").addEventListener("click", loadAdminPayments);
loadAdminPayments();
