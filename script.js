/* =========================
   GIFTLY 2.0 — ДАННЫЕ
========================= */

let cards = [];
let products = [];


/* =========================
   LOCAL STORAGE
========================= */

function loadData(key, fallback) {
    try {
        const saved = localStorage.getItem(key);

        if (saved === null) {
            return fallback;
        }

        return JSON.parse(saved);
    } catch (error) {
        console.warn("Не удалось загрузить данные:", error);
        return fallback;
    }
}

let favorites = loadData("giftly-favorites", []);
let cart = loadData("giftly-cart", []);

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

const cartOverlay = document.querySelector("#cartOverlay");
const productOverlay = document.querySelector("#productOverlay");

const toast = document.querySelector("#toast");

/* =========================
   СОЗДАНИЕ КАРТОЧЕК
========================= */

function renderProducts() {
    giftGrid.innerHTML = "";

    products.forEach(function(product) {
        const card = document.createElement("article");

        card.className = "gift-card";
        card.dataset.id = product.id;
        card.dataset.name = product.name;
        card.dataset.price = product.price;
        card.dataset.category = product.category;
        card.dataset.emoji = product.emoji;
        card.dataset.color = product.color;
        card.dataset.description = product.description;

        card.innerHTML = `
            <button class="favorite-button" aria-label="В избранное">♡</button>

            <div class="gift-art art-${product.color}">
                <span class="art-tag">${product.category.toUpperCase()}</span>
                <span class="gift-emoji">${product.emoji}</span>
                <span class="art-number">#${String(product.id).padStart(3, "0")}</span>
            </div>

            <div class="gift-details">
                <div class="gift-title-row">
                    <h3>${product.name}</h3>
                    <span class="rarity">★</span>
                </div>

                <p>${product.tagline}</p>

                <div class="gift-footer">
                    <strong>${product.price} <small>${product.currency}</small></strong>
                    <button class="details-button">Подробнее ↗</button>
                </div>
            </div>
        `;

        giftGrid.appendChild(card);
    });

    cards = [...document.querySelectorAll(".gift-card")];
}


/* =========================
   УВЕДОМЛЕНИЯ
========================= */

let toastTimer;

function showToast(message) {
    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(function() {
        toast.classList.remove("show");
    }, 2500);
}


/* =========================
   ПОИСК И ФИЛЬТРЫ
========================= */

let activeCategory = "all";
let activePrice = "all";

function filterProducts() {
    const searchText = searchInput.value.trim().toLowerCase();

    let filteredProducts = products.filter(function(product) {
        const matchesName = product.name.toLowerCase().includes(searchText);

        const matchesCategory =
            activeCategory === "all" ||
            product.category === activeCategory;

        let matchesPrice = true;

        if (activePrice === "low") {
            matchesPrice = product.price <= 15;
        }

        if (activePrice === "high") {
            matchesPrice = product.price > 15;
        }

        return matchesName && matchesCategory && matchesPrice;
    });

    const sortType = sortSelect.value;

    if (sortType === "cheap") {
        filteredProducts.sort(function(a, b) {
            return a.price - b.price;
        });
    }

    if (sortType === "expensive") {
        filteredProducts.sort(function(a, b) {
            return b.price - a.price;
        });
    }

    if (sortType === "name") {
        filteredProducts.sort(function(a, b) {
            return a.name.localeCompare(b.name);
        });
    }

    cards.forEach(function(card) {
        card.style.display = "none";
    });

    filteredProducts.forEach(function(product) {
        const card = cards.find(function(item) {
            return item.dataset.id === product.id;
        });

        card.style.display = "block";
        giftGrid.appendChild(card);
        });

    totalProducts.textContent = filteredProducts.length;

    resultsText.textContent =
        filteredProducts.length === products.length
            ? "Все подарки"
            : "Найдено: " + filteredProducts.length;

    emptyMessage.hidden = filteredProducts.length !== 0;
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

    document.querySelectorAll(".category-button").forEach(function(button) {
        button.classList.toggle(
            "active",
            button.dataset.category === "all"
        );
    });

    document.querySelectorAll(".price-button").forEach(function(button) {
        button.classList.toggle(
            "active",
            button.dataset.price === "all"
        );
    });

    filterProducts();
});


/* =========================
   ИЗБРАННОЕ
========================= */

function updateFavorites() {
    const validFavorites = favorites.filter(function(id) {
        return products.some(function(product) {
            return product.id === id;
        });
    });

    favorites = validFavorites;

    saveData();

    favoritesCount.textContent = favorites.length;

    favoritesSectionCount.textContent =
        favorites.length + " сохранено";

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
        const product = products.find(function(item) {
            return item.id === id;
        });

        if (!product) return;

        const item = document.createElement("div");
        item.className = "favorite-item";

        const emoji = document.createElement("span");
        emoji.className = "favorite-item-emoji";
        emoji.textContent = product.emoji;

        const info = document.createElement("div");

        const name = document.createElement("div");
        name.className = "favorite-item-name";
        name.textContent = product.name;

        const price = document.createElement("span");
        price.className = "favorite-item-price";
        price.textContent = product.price + " TON";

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
        favorites = favorites.filter(function(item) {
            return item !== id;
        });

        showToast("Удалено из избранного");
    } else {
        favorites.push(id);
        showToast("Добавлено в избранное ♥");
    }

    updateFavorites();
});


/* =========================
   КОРЗИНА
========================= */

function addToCart(id) {
    const existingItem = cart.find(function(item) {
        return item.id === id;
    });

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
        return products.some(function(product) {
            return product.id === item.id;
        }) && Number.isInteger(item.quantity) && item.quantity > 0;
    });

    const totalQuantity = cart.reduce(function(sum, item) {
        return sum + item.quantity;
    }, 0);

    const totalPrice = cart.reduce(function(sum, item) {
        const product = products.find(function(product) {
            return product.id === item.id;
        });

        return sum + product.price * item.quantity;
    }, 0);

    cartCount.textContent = totalQuantity;
    cartTotal.textContent = totalPrice + " TON";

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
        const product = products.find(function(product) {
            return product.id === item.id;
        });

        const row = document.createElement("div");
        row.className = "cart-item";

        const emoji = document.createElement("span");
        emoji.className = "cart-item-emoji";
        emoji.textContent = product.emoji;

        const info = document.createElement("div");
        info.className = "cart-item-info";

        const name = document.createElement("strong");
        name.textContent = product.name;

        const price = document.createElement("span");
        price.textContent =
            product.price + " TON × " + item.quantity;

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
    cart = cart.filter(function(item) {
        return item.id !== id;
    });

    updateCart();
    showToast("Подарок удалён из корзины");
}


/* =========================
   КНОПКИ ДОБАВЛЕНИЯ
========================= */

giftGrid.addEventListener("click", function(event) {
    const button = event.target.closest(".details-button");

    if (!button) return;

    const card = button.closest(".gift-card");
    openProduct(card.dataset.id);
});


/* =========================
   ПОДРОБНОСТИ ТОВАРА
========================= */

function openProduct(id) {
    const product = products.find(function(item) {
        return item.id === id;
    });

    if (!product) return;

    const content = document.querySelector("#productModalContent");

    content.innerHTML = `
        <div class="product-modal-art art-${product.color}">
        ${product.emoji}
        </div>

        <p class="eyebrow">${product.category.toUpperCase()} COLLECTION</p>

        <h2>${product.name}</h2>

        <p class="product-modal-description">
            ${product.description}
        </p>

        <div class="product-modal-price">
            ${product.price} TON
        </div>

        <button class="primary-button full-button" id="modalAddToCart">
            Добавить в корзину
        </button>
    `;

    document.querySelector("#modalAddToCart").addEventListener("click", function() {
        addToCart(id);
        closeModal("productOverlay");
    });

    openModal("productOverlay");
}


/* =========================
   ОКНА И МОДАЛЬНЫЕ ОКНА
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
   ОФОРМЛЕНИЕ ЗАКАЗА
========================= */

document.querySelector("#checkoutButton").addEventListener("click", function() {
    if (cart.length === 0) {
        showToast("Сначала добавь подарок в корзину");
        return;
    }

    const orderNumber = Math.floor(100000 + Math.random() * 900000);

    cart = [];

    updateCart();
    closeModal("cartOverlay");

    showToast("Демо-заказ №" + orderNumber + " оформлен!");
});


/* =========================
   ЗАПУСК ПРИ ОТКРЫТИИ САЙТА
========================= */

filterProducts();
updateFavorites();
updateCart();

console.log("GIFTLY 2.0 успешно запущен!");

// Получаем каталог подарков с сервера GIFTLY

async function loadGiftsFromServer() {
    try {
        const response = await fetch("http://localhost:3000/api/gifts");

        if (!response.ok) {
            throw new Error("Ошибка получения каталога");
        }

        const data = await response.json();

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

        console.log("GIFTLY: каталог загружен!", products);

    } catch (error) {
        console.error("Ошибка загрузки каталога:", error);
        showToast("Не удалось загрузить каталог");
    }
}

loadGiftsFromServer();

loadGiftsFromServer();
