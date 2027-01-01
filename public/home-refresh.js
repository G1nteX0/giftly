const quickCategories = document.querySelectorAll("[data-quick-category]");
const favoritesFilter = document.getElementById("favoritesFilter");
const featuredButton = document.getElementById("featuredButton");
const catalogLoadState = document.getElementById("catalogLoadState");
const catalogLoadMessage = document.getElementById("catalogLoadMessage");
const retryCatalog = document.getElementById("retryCatalog");
let featuredId = null;

const categoryLabels = {
    popular: "Популярная коллекция",
    rare: "Редкая коллекция",
    limited: "Лимитированная коллекция",
    special: "Особенная коллекция"
};

quickCategories.forEach(button => {
    button.addEventListener("click", () => {
        const category = button.dataset.quickCategory;
        const sidebarButton = document.querySelector(`.category-button[data-category="${category}"]`);
        if (sidebarButton) sidebarButton.click();
    });
});

favoritesFilter.addEventListener("click", () => {
    showFavoritesOnly = !showFavoritesOnly;
    filterProducts();
});

document.addEventListener("giftly:filters-changed", event => {
    quickCategories.forEach(button => {
        button.setAttribute("aria-pressed", String(button.dataset.quickCategory === event.detail.category));
    });
    favoritesFilter.setAttribute("aria-pressed", String(event.detail.favoritesOnly));
    favoritesFilter.textContent = event.detail.favoritesOnly ? "♥ Только избранные" : "♡ Только избранные";
});

document.addEventListener("giftly:catalog-loading", () => {
    catalogLoadState.hidden = false;
    catalogLoadMessage.textContent = "Загружаем подарки…";
    retryCatalog.hidden = true;
});

document.addEventListener("giftly:catalog-error", () => {
    catalogLoadState.hidden = false;
    catalogLoadMessage.textContent = "Не удалось загрузить каталог.";
    retryCatalog.hidden = false;
});

document.addEventListener("giftly:catalog-loaded", event => {
    const gifts = event.detail;
    catalogLoadState.hidden = true;
    document.getElementById("heroProductCount").textContent = gifts.length;
    document.getElementById("heroCategoryCount").textContent = new Set(gifts.map(gift => gift.category).filter(Boolean)).size;
    const sorted = [...gifts].sort((a, b) => Number(a.id) - Number(b.id));
    const day = Math.floor(Date.now() / 86400000);
    const featured = sorted.length ? sorted[day % sorted.length] : null;
    featuredId = featured ? featured.id : null;
    featuredButton.disabled = !featured;
    if (!featured) return;
    document.getElementById("featuredEmoji").textContent = featured.emoji || "🎁";
    document.getElementById("featuredName").textContent = featured.name || "Подарок";
    document.getElementById("featuredCategory").textContent = categoryLabels[featured.category] || "Коллекция GIFTLY";
    featuredButton.setAttribute("aria-label", `Открыть подарок ${featured.name || ""}`);
});

featuredButton.addEventListener("click", () => {
    if (featuredId !== null) openProduct(featuredId);
});
retryCatalog.addEventListener("click", loadGiftsFromServer);

// The catalog may finish loading before this script is downloaded.
if (catalogLoadStatus === "ready") {
    document.dispatchEvent(new CustomEvent("giftly:catalog-loaded", { detail: products }));
} else if (catalogLoadStatus === "error") {
    document.dispatchEvent(new Event("giftly:catalog-error"));
}
