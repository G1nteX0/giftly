const sourceButtons = document.querySelectorAll("[data-catalog-source]");
const localCatalog = document.getElementById("localCatalog");
const telegramCatalog = document.getElementById("telegramCatalog");
const telegramState = document.getElementById("telegramCatalogState");
const telegramMessage = document.getElementById("telegramCatalogMessage");
const telegramGrid = document.getElementById("telegramGiftGrid");
const retryTelegram = document.getElementById("retryTelegramCatalog");
const refreshTelegram = document.getElementById("refreshTelegramCatalog");
let telegramLoaded = false;
let telegramLoading = false;

function renderTelegramGift(gift) {
    const card = document.createElement("article");
    card.className = "gift-card telegram-card";
    if (gift.color) card.style.setProperty("--card-accent", gift.color);

    const art = document.createElement("div");
    art.className = "gift-art";
    const tag = document.createElement("span");
    tag.className = "art-tag";
    tag.textContent = gift.fromBlockchain ? "TON NFT" : "Telegram Unique";
    const fallback = document.createElement("span");
    fallback.className = "gift-emoji";
    fallback.textContent = "🎁";
    fallback.setAttribute("aria-hidden", "true");
    art.append(tag, fallback);
    if (gift.previewUrl) {
        const image = document.createElement("img");
        image.className = "telegram-preview";
        image.alt = gift.baseName;
        image.loading = "lazy";
        image.addEventListener("load", () => { fallback.hidden = true; });
        image.addEventListener("error", () => { image.remove(); fallback.hidden = false; });
        image.src = gift.previewUrl;
        art.append(image);
    }

    const details = document.createElement("div");
    details.className = "gift-details";
    const title = document.createElement("h3");
    title.textContent = gift.baseName + " #" + gift.number;
    const description = document.createElement("p");
    description.textContent = [gift.model, gift.symbol, gift.backdrop].filter(Boolean).join(" · ");
    const footer = document.createElement("div");
    footer.className = "gift-footer";
    const link = document.createElement("a");
    link.className = "telegram-gift-link";
    link.href = gift.telegramUrl;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "Открыть в Telegram ↗";
    footer.append(link);
    details.append(title, description, footer);
    card.append(art, details);
    return card;
}

async function loadTelegramCatalog() {
    if (telegramLoading) return;
    telegramLoading = true;
    refreshTelegram.disabled = true;
    telegramState.hidden = false;
    retryTelegram.hidden = true;
    telegramMessage.textContent = "Загружаем подарки Telegram…";
    telegramGrid.replaceChildren();
    try {
        const response = await fetch("/api/telegram/gifts");
        const data = await response.json();
        if (data.status === "unconfigured") {
            telegramMessage.textContent = "Каталог Telegram ещё не подключён.";
            return;
        }
        if (!response.ok || !Array.isArray(data.gifts)) throw new Error("Telegram unavailable");
        telegramLoaded = true;
        if (!data.gifts.length) {
            telegramMessage.textContent = "У подключённого аккаунта пока нет открытых коллекционных подарков.";
            return;
        }
        telegramGrid.append(...data.gifts.map(renderTelegramGift));
        telegramState.hidden = true;
    } catch {
        telegramLoaded = false;
        telegramMessage.textContent = "Не удалось загрузить подарки Telegram.";
        retryTelegram.hidden = false;
    } finally {
        telegramLoading = false;
        refreshTelegram.disabled = false;
    }
}

const marketCatalog = document.getElementById("marketCatalog");
const marketGrid = document.getElementById("marketGiftGrid");
const marketState = document.getElementById("marketState");
const marketNote = document.getElementById("marketNote");
const marketSearch = document.getElementById("marketSearch");
const marketSort = document.getElementById("marketSort");
const refreshMarket = document.getElementById("refreshMarketCatalog");
let marketGifts = [];
let marketLoaded = false;
let marketLoading = false;

function formatMarketPrice(price) {
    if (!/^\d+$/.test(price?.amount || "")) return "";
    const amount = BigInt(price.amount);
    if (price.currency === "XTR") return amount.toLocaleString("ru-RU") + " Stars";
    if (price.currency === "NANOTON") {
        const whole = (amount / 1000000000n).toLocaleString("ru-RU");
        const fraction = (amount % 1000000000n).toString().padStart(9, "0").replace(/0+$/, "");
        return whole + (fraction ? "," + fraction : "") + " TON";
    }
    return "";
}

function renderMarket() {
    const query = marketSearch.value.trim().toLocaleLowerCase();
    const gifts = marketGifts.filter(g => [g.title, g.slug, g.model, g.pattern, g.backdrop]
        .join(" ").toLocaleLowerCase().includes(query));
    const sort = marketSort.value;
    if (sort === "name") gifts.sort((a, b) => a.title.localeCompare(b.title));
    if (sort === "stars" || sort === "ton") {
        const currency = sort === "stars" ? "XTR" : "NANOTON";
        const value = g => g.prices?.find(p => p.currency === currency)?.amount;
        gifts.sort((a, b) => {
            const x = value(a), y = value(b);
            if (x == null) return y == null ? 0 : 1;
            if (y == null) return -1;
            return BigInt(x) < BigInt(y) ? -1 : BigInt(x) > BigInt(y) ? 1 : 0;
        });
    }
    marketGrid.replaceChildren();
    for (const gift of gifts) {
        const card = renderTelegramGift({
            ...gift, baseName: gift.title, symbol: gift.pattern, fromBlockchain: false
        });
        const prices = (gift.prices || []).map(formatMarketPrice).filter(Boolean);
        const price = document.createElement("p");
        price.className = "market-price";
        price.textContent = prices.join(" · ") || "Цена не указана";
        card.querySelector(".gift-details").insertBefore(price, card.querySelector(".gift-footer"));
        marketGrid.append(card);
    }
    marketState.hidden = gifts.length > 0;
    marketState.textContent = query ? "По вашему запросу ничего не найдено." : "Предложений пока нет.";
}

async function loadMarket() {
    if (marketLoading) return;
    marketLoading = true;
    refreshMarket.disabled = true;
    marketState.hidden = false;
    marketState.textContent = "Загружаем каталог рынка…";
    marketGrid.replaceChildren();
    try {
        const response = await fetch("/api/telegram/market");
        const data = await response.json();
        if (data.status === "unconfigured") {
            marketState.textContent = "Каталог ещё не синхронизирован. Запустите npm.cmd run telegram:market в папке проекта.";
            return;
        }
        if (!response.ok || !Array.isArray(data.gifts)) throw new Error("Market unavailable");
        marketGifts = data.gifts;
        marketLoaded = true;
        const coverage = data.coverage;
        marketNote.textContent = "Снимок от " + new Date(data.updatedAt).toLocaleString("ru-RU") +
            (coverage ? " · до " + coverage.perTypeLimit + " предложений на тип · типов " +
                coverage.completedTypes + "/" + coverage.totalTypes : "");
        renderMarket();
    } catch {
        marketLoaded = false;
        marketState.textContent = "Не удалось загрузить каталог рынка. Попробуйте обновить.";
    } finally {
        marketLoading = false;
        refreshMarket.disabled = false;
    }
}

sourceButtons.forEach(button => button.addEventListener("click", () => {
    const source = button.dataset.catalogSource;
    localCatalog.hidden = source !== "local";
    telegramCatalog.hidden = source !== "telegram";
    marketCatalog.hidden = source !== "market";
    document.querySelector(".catalog-total").hidden = source !== "local";
    sourceButtons.forEach(item => item.setAttribute("aria-pressed", String(item === button)));
    if (source === "telegram" && !telegramLoaded) loadTelegramCatalog();
    if (source === "market" && !marketLoaded) loadMarket();
}));
retryTelegram.addEventListener("click", loadTelegramCatalog);
refreshTelegram.addEventListener("click", loadTelegramCatalog);
refreshMarket.addEventListener("click", loadMarket);
marketSearch.addEventListener("input", renderMarket);
marketSort.addEventListener("change", renderMarket);
