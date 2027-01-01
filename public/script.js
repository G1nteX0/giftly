
/* =========================
   GIFTLY 2.0 — ДАННЫЕ
========================= */
const API_URL = GiftlyApi.base;
let cards = [];
let products = [];

let favorites = loadData("giftly-favorites", []);
let cart = loadData("giftly-cart", []);

let activeCategory = "all";
let activePrice = "all";
let showFavoritesOnly = false;
let catalogLoadStatus = "loading";
let toastTimer;


/* =========================
   LOCAL STORAGE
========================= */

function loadData(key, fallback) {
    try {
        const saved = localStorage.getItem(key);
        return saved === null ? fallback : JSON.parse(saved);
    } catch (error) {
        console.warn("Ошибка загрузки данных:", error);
        return fallback;
    }
}

function saveData() {
    localStorage.setItem("giftly-favorites", JSON.stringify(favorites));
    localStorage.setItem("giftly-cart", JSON.stringify(cart));
}


/* =========================
   ЭЛЕМЕНТЫ СТРАНИЦЫ
========================= */

const searchInput = document.querySelector("#searchInput");
const sortSelect = document.querySelector("#sortSelect");
const giftGrid = document.querySelector("#giftGrid");

const totalProducts = document.querySelector("#totalProducts");
const resultsText = document.querySelector("#resultsText");
const emptyMessage = document.querySelector("#emptyMessage");

const favoritesList = document.querySelector("#favoritesList");
const favoritesCount = document.querySelector("#favoritesCount");
const favoritesSectionCount = document.querySelector("#favoritesSectionCount");

const cartCount = document.querySelector("#cartCount");
const cartItems = document.querySelector("#cartItems");
const cartTotal = document.querySelector("#cartTotal");

const toast = document.querySelector("#toast");


/* =========================
   УВЕДОМЛЕНИЯ
========================= */

function showToast(message) {
    if (!toast) return;

    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(function() {
        toast.classList.remove("show");
    }, 2500);
}


/* =========================
   СОЗДАНИЕ КАРТОЧЕК
========================= */

function renderProducts() {
    giftGrid.innerHTML = "";
    const categoryNames = {
        popular: "Популярный",
        rare: "Редкий",
        limited: "Лимитированный",
        special: "Особенный"
    };

    products.forEach(function(product) {
        const card = document.createElement("article");

        card.className = "gift-card";
        card.dataset.id = product.id;
        card.dataset.name = product.name || "";
        card.dataset.price = product.price;
        card.dataset.category = product.category || "";
        card.dataset.emoji = product.emoji || "🎁";
        card.dataset.color = product.color || "";
        card.dataset.description = product.description || "";
        if (product.color && CSS.supports("color", product.color)) {
            card.style.setProperty("--card-accent", product.color);
        }

        card.innerHTML = `
            <button class="favorite-button" aria-label="В избранное">♡</button>

            <div class="gift-art art-${product.color || ""}">
                <span class="art-tag">${(product.category || "").toUpperCase()}</span>

                <img
                    class="gift-image"
                    alt="${product.name || "Подарок"}"
                    hidden
                >

                <span class="gift-emoji">${product.emoji || "🎁"}</span>

                <span class="art-number">
                    #${String(product.id).padStart(3, "0")}
                </span>
            </div>

            <div class="gift-details">
                <div class="gift-title-row">
                    <h3></h3>
                    <span class="rarity" aria-hidden="true">✦</span>
                </div>

                <p class="gift-tagline"></p>

                <div class="gift-footer">
                    <div class="gift-price-block">
                        <span>Цена</span>
                        <strong>${product.price} <small>${product.currency || "TON"}</small></strong>
                    </div>
                    <div class="gift-card-actions">
                        <button class="details-button" type="button">Подробнее ↗</button>
                        <button class="card-cart-button" type="button" aria-label="Добавить в корзину" title="Добавить в корзину">+</button>
                    </div>
                </div>
            </div>
        `;

        card.querySelector("h3").textContent = product.name || "Без названия";
        card.querySelector(".art-tag").textContent = categoryNames[product.category] || "Коллекция";
        card.querySelector(".gift-tagline").textContent = product.tagline || "Цифровой подарок GIFTLY";

        const image = card.querySelector(".gift-image");
        const emoji = card.querySelector(".gift-emoji");

        image.addEventListener("load", function() {
            image.hidden = false;
            emoji.hidden = true;
        });

        image.addEventListener("error", function() {
            image.hidden = true;
            emoji.hidden = false;
        });

        if (product.image_url) {
            try {
                const imageUrl = new URL(product.image_url);

                if (imageUrl.protocol === "https:" || imageUrl.protocol === "http:") {
                    image.src = imageUrl.href;
                }
            } catch (error) {
                console.warn("Некорректная ссылка изображения:", product.name);
            }
        }

        giftGrid.appendChild(card);
    });

    cards = [...giftGrid.querySelectorAll(".gift-card")];
}


/* =========================
   ПОИСК И ФИЛЬТРЫ
========================= */

function filterProducts() {
    const searchText = searchInput.value.trim().toLowerCase();

    let filteredProducts = products.filter(function(product) {
        const matchesName = (product.name || "")
            .toLowerCase()
            .includes(searchText);

        const matchesCategory =
            activeCategory === "all" ||
            product.category === activeCategory;

        let matchesPrice = true;

        if (activePrice === "low") {
            matchesPrice = Number(product.price) <= 15;
        }

        if (activePrice === "high") {
            matchesPrice = Number(product.price) > 15;
        }

        const matchesFavorites = !showFavoritesOnly || favorites.includes(product.id);
        return matchesName && matchesCategory && matchesPrice && matchesFavorites;
    });

    const sortType = sortSelect.value;

    if (sortType === "cheap") {
        filteredProducts.sort((a, b) => Number(a.price) - Number(b.price));
    }

    if (sortType === "expensive") {
        filteredProducts.sort((a, b) => Number(b.price) - Number(a.price));
    }

    if (sortType === "name") {
        filteredProducts.sort((a, b) =>
            (a.name || "").localeCompare(b.name || "")
        );
    }

    if (sortType === "newest") {
        filteredProducts.sort((a, b) => Number(b.id) - Number(a.id));
    }

    cards.forEach(function(card) {
        card.style.display = "none";
    });

    filteredProducts.forEach(function(product) {
        const card = cards.find(function(item) {
            return item.dataset.id === product.id;
        });

        if (card) {
            card.style.display = "block";
            giftGrid.appendChild(card);
        }
    });

    totalProducts.textContent = filteredProducts.length;

    resultsText.textContent =
        filteredProducts.length === products.length
            ? "Все подарки"
            : "Найдено: " + filteredProducts.length;

    emptyMessage.hidden = filteredProducts.length !== 0;
    document.dispatchEvent(new CustomEvent("giftly:filters-changed", {
        detail: { category: activeCategory, favoritesOnly: showFavoritesOnly }
    }));
}

searchInput.addEventListener("input", filterProducts);
sortSelect.addEventListener("change", filterProducts);


/* =========================
   КАТЕГОРИИ
========================= */

document.querySelectorAll(".category-button").forEach(function(button) {
    button.addEventListener("click", function() {
        document.querySelectorAll(".category-button").forEach(function(item) {
            item.classList.remove("active");
        });

        button.classList.add("active");
        activeCategory = button.dataset.category;

        filterProducts();
    });
});


/* =========================
   ФИЛЬТР ЦЕНЫ
========================= */

document.querySelectorAll(".price-button").forEach(function(button) {
    button.addEventListener("click", function() {
        document.querySelectorAll(".price-button").forEach(function(item) {
            item.classList.remove("active");
        });

        button.classList.add("active");
        activePrice = button.dataset.price;

        filterProducts();
    });
});


/* =========================
   СБРОС ФИЛЬТРОВ
========================= */

document.querySelector("#resetFilters").addEventListener("click", function() {
    searchInput.value = "";
    sortSelect.value = "default";

    activeCategory = "all";
    activePrice = "all";
    showFavoritesOnly = false;

    document.querySelectorAll(".category-button").forEach(function(button) {
        button.classList.toggle("active", button.dataset.category === "all");
    });

    document.querySelectorAll(".price-button").forEach(function(button) {
        button.classList.toggle("active", button.dataset.price === "all");
    });

    filterProducts();
});


/* =========================
   ИЗБРАННОЕ
========================= */

function updateFavorites() {
    favorites = favorites.filter(function(id) {
        return products.some(product => product.id === id);
    });

    saveData();

    favoritesCount.textContent = favorites.length;
    favoritesSectionCount.textContent = favorites.length + " сохранено";

    cards.forEach(function(card) {
        const button = card.querySelector(".favorite-button");
        const isFavorite = favorites.includes(card.dataset.id);

        button.classList.toggle("active", isFavorite);
        button.textContent = isFavorite ? "♥" : "♡";

        button.setAttribute(
            "aria-label",
            isFavorite ? "Удалить из избранного" : "Добавить в избранное"
        );
    });

    favoritesList.innerHTML = "";

    if (favorites.length === 0) {
        favoritesList.innerHTML = `
            <div class="empty-favorites">
                <span>♡</span>
                <p>Здесь пока пусто. Добавь подарок в избранное.</p>
            </div>
        `;
        return;
    }

    favorites.forEach(function(id) {
        const product = products.find(item => item.id === id);
        if (!product) return;

        const item = document.createElement("div");
        item.className = "favorite-item";

        const emoji = document.createElement("span");
        emoji.className = "favorite-item-emoji";
        emoji.textContent = product.emoji || "🎁";

        const info = document.createElement("div");

        const name = document.createElement("div");
        name.className = "favorite-item-name";
        name.textContent = product.name;

        const price = document.createElement("span");
        price.className = "favorite-item-price";
        price.textContent = product.price + " " + (product.currency || "TON");

        info.append(name, price);
        item.append(emoji, info);
        favoritesList.appendChild(item);
    });
}

giftGrid.addEventListener("click", function(event) {
    const button = event.target.closest(".favorite-button");
    if (!button) return;

    const card = button.closest(".gift-card");
    const id = card.dataset.id;

    if (favorites.includes(id)) {
        favorites = favorites.filter(item => item !== id);
        showToast("Удалено из избранного");
    } else {
        favorites.push(id);
        showToast("Добавлено в избранное ♥");
    }

    updateFavorites();
    if (showFavoritesOnly) filterProducts();
});


/* =========================
   КОРЗИНА
========================= */

function addToCart(id) {
    const existingItem = cart.find(item => item.id === id);

    if (existingItem) {
        existingItem.quantity++;
    } else {
        cart.push({
            id: id,
            quantity: 1
        });
    }

    saveData();
    updateCart();

    showToast("Подарок добавлен в корзину 🛒");
}

function updateCart() {
    cart = cart.filter(function(item) {
        return products.some(product => product.id === item.id) &&
            Number.isInteger(item.quantity) &&
            item.quantity > 0;
    });

    const totalQuantity = cart.reduce(function(sum, item) {
        return sum + item.quantity;
    }, 0);

    const totals = new Map();
    for (const item of cart) {
        const product = products.find(product => product.id === item.id);
        const currency = product.currency || "TON";
        totals.set(currency, (totals.get(currency) || 0) + Number(product.price) * item.quantity);
    }

    cartCount.textContent = totalQuantity;
    cartTotal.textContent = [...totals].map(([currency, amount]) =>
        amount.toLocaleString("ru-RU", { maximumFractionDigits: 2 }) + " " + currency
    ).join(" + ") || "0 TON";

    cartItems.innerHTML = "";

    if (cart.length === 0) {
        cartItems.innerHTML = `
            <div class="cart-empty">
                🛒<br><br>
                Корзина пока пустая.
            </div>
        `;
    }

    cart.forEach(function(item) {
        const product = products.find(product => product.id === item.id);
        if (!product) return;

        const row = document.createElement("div");
        row.className = "cart-item";

        const emoji = document.createElement("span");
        emoji.className = "cart-item-emoji";
        emoji.textContent = product.emoji || "🎁";

        const info = document.createElement("div");
        info.className = "cart-item-info";

        const name = document.createElement("strong");
        name.textContent = product.name;

        const price = document.createElement("span");
        price.textContent = product.price + " " + (product.currency || "TON") + " × " + item.quantity;

        info.append(name, price);

        const removeButton = document.createElement("button");
        removeButton.className = "cart-remove";
        removeButton.textContent = "×";
        removeButton.setAttribute("aria-label", "Удалить из корзины");

        removeButton.addEventListener("click", function() {
            removeFromCart(product.id);
        });

        row.append(emoji, info, removeButton);
        cartItems.appendChild(row);
    });

    saveData();
}

function removeFromCart(id) {
    cart = cart.filter(item => item.id !== id);

    updateCart();
    showToast("Подарок удалён из корзины");
}


/* =========================
   КНОПКА ПОДРОБНОСТЕЙ
========================= */

giftGrid.addEventListener("click", function(event) {
    const cartButton = event.target.closest(".card-cart-button");
    if (cartButton) {
        addToCart(cartButton.closest(".gift-card").dataset.id);
        return;
    }
    const button = event.target.closest(".details-button");
    if (!button) return;

    const card = button.closest(".gift-card");
    openProduct(card.dataset.id);
});


/* =========================
   ПОДРОБНОСТИ ТОВАРА
========================= */

function openProduct(id) {
    const product = products.find(item => item.id === id);
    if (!product) return;

    const content = document.querySelector("#productModalContent");

    content.innerHTML = `
        <div class="product-modal-art art-${product.color || ""}">
            <span class="product-modal-emoji">${product.emoji || "🎁"}</span>
        </div>

        <p class="eyebrow">${(product.category || "").toUpperCase()} COLLECTION</p>

        <h2 class="product-modal-name"></h2>

        <p class="product-modal-description"></p>

        <div class="product-modal-price">
            ${product.price} ${product.currency || "TON"}
        </div>

        <button class="primary-button full-button" id="modalAddToCart">
            Добавить в корзину
        </button>
    `;

    content.querySelector(".product-modal-name").textContent = product.name || "";
    content.querySelector(".product-modal-description").textContent =
        product.description || "";

    document.querySelector("#modalAddToCart").addEventListener("click", function() {
        addToCart(id);
        closeModal("productOverlay");
    });

    openModal("productOverlay");
}


/* =========================
   МОДАЛЬНЫЕ ОКНА
========================= */

function openModal(id) {
    document.querySelector("#" + id).classList.add("show");
    document.body.style.overflow = "hidden";
}

function closeModal(id) {
    document.querySelector("#" + id).classList.remove("show");

    if (!document.querySelector(".overlay.show")) {
        document.body.style.overflow = "";
    }
}

document.querySelector("#openCart").addEventListener("click", function() {
    updateCart();
    openModal("cartOverlay");
});

document.querySelectorAll("[data-close]").forEach(function(button) {
    button.addEventListener("click", function() {
        closeModal(button.dataset.close);
    });
});

document.querySelectorAll(".overlay").forEach(function(overlay) {
    overlay.addEventListener("click", function(event) {
        if (event.target === overlay) {
            closeModal(overlay.id);
        }
    });
});

document.addEventListener("keydown", function(event) {
    if (event.key === "Escape") {
        document.querySelectorAll(".overlay.show").forEach(function(overlay) {
            closeModal(overlay.id);
        });
    }
});


/* =========================
   ПЕРЕХОД К ИЗБРАННОМУ
========================= */

document.querySelector("#favoritesNav").addEventListener("click", function() {
    document.querySelector("#favorites").scrollIntoView({
        behavior: "smooth"
    });
});


/* =========================
   ДЕМО-ЗАКАЗ
========================= */

/* =========================
   ОФОРМЛЕНИЕ ЗАКАЗА
========================= */

document.querySelector("#checkoutButton").addEventListener("click", async function() {
    if (cart.length === 0) {
        showToast("Сначала добавь подарок в корзину");
        return;
    }

    const checkoutButton = this;

    checkoutButton.disabled = true;

    try {
        const response = await fetch(`${API_URL}/orders`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            credentials: "include",
            body: JSON.stringify({
                items: cart.map(item => ({
                    giftId: item.id,
                    quantity: item.quantity
                }))
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Не удалось оформить заказ.");
        }

        cart = [];

        saveData();
        updateCart();
        closeModal("cartOverlay");

        showToast("Заказ №" + data.order.id + " создан!");

    } catch (error) {
        console.error("Ошибка оформления заказа:", error);
        showToast(error.message);

    } finally {
        checkoutButton.disabled = false;
    }
});


/* =========================
   ЗАГРУЗКА ПОДАРКОВ С СЕРВЕРА
========================= */

async function loadGiftsFromServer() {
    catalogLoadStatus = "loading";
    document.dispatchEvent(new Event("giftly:catalog-loading"));
    try {
        const data = await GiftlyApi.request("/gifts");

        if (!Array.isArray(data.gifts)) {
            throw new Error("Сервер вернул неправильный формат каталога");
        }

        products = data.gifts.map(function(gift) {
            return {
                ...gift,
                id: String(gift.id)
            };
        });

        renderProducts();

        filterProducts();
        updateFavorites();
        updateCart();
        catalogLoadStatus = "ready";
        document.dispatchEvent(new CustomEvent("giftly:catalog-loaded", { detail: products }));

    } catch (error) {
        catalogLoadStatus = "error";
        document.dispatchEvent(new Event("giftly:catalog-error"));
        console.error("Ошибка загрузки каталога:", error);
        showToast("Не удалось загрузить каталог");
    }
}


/* =========================
   ЗАПУСК GIFTLY
========================= */

loadGiftsFromServer();
async function checkAuth() {
    const loginButton = document.querySelector(".login-button");

    if (!loginButton) return;

    try {
        const response = await fetch(`${API_URL}/auth/me`, {
            credentials: "include"
        });

        if (!response.ok) return;

        const data = await response.json();

        if (data.status === "success" && data.user) {
            loginButton.textContent = "Мой профиль";
            loginButton.href = "profile.html";
        }
    } catch (error) {
        console.error("Ошибка проверки авторизации:", error);
    }
}

checkAuth();
