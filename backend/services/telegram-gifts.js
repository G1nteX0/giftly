function rgbHex(value) {
    if (!Number.isInteger(value) || value < 0 || value > 0xffffff) return null;
    return "#" + value.toString(16).padStart(6, "0");
}

function mapUniqueGift(entry) {
    const gift = entry?.gift;
    if (entry?.type !== "unique" || entry.is_saved !== true || !gift ||
        gift.is_burned || typeof gift.name !== "string" ||
        !/^[A-Za-z0-9_-]{1,128}$/.test(gift.name)) return null;

    const sticker = gift.model?.sticker;
    const previewId = sticker?.thumbnail?.file_id ||
        (sticker && !sticker.is_animated && !sticker.is_video ? sticker.file_id : null);
    return {
        name: gift.name,
        baseName: gift.base_name || gift.name,
        number: gift.number,
        model: gift.model?.name || "",
        symbol: gift.symbol?.name || "",
        backdrop: gift.backdrop?.name || "",
        color: rgbHex(gift.backdrop?.colors?.center_color),
        fromBlockchain: gift.is_from_blockchain === true,
        telegramUrl: "https://t.me/nft/" + encodeURIComponent(gift.name),
        previewUrl: previewId ? "/api/telegram/gifts/" + encodeURIComponent(gift.name) + "/preview" : null,
        previewId
    };
}

function createTelegramGiftService({
    token = process.env.TELEGRAM_BOT_TOKEN,
    connectionId = process.env.TELEGRAM_BUSINESS_CONNECTION_ID,
    fetchImpl = globalThis.fetch,
    now = Date.now
} = {}) {
    const configured = Boolean(token && connectionId);
    let cache = null;
    let pending = null;

    async function callTelegram(method, body) {
        const response = await fetchImpl("https://api.telegram.org/bot" + token + "/" + method, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
            signal: AbortSignal.timeout(10000)
        });
        const data = await response.json();
        if (!response.ok || !data.ok) throw new Error("Telegram API request failed");
        return data.result;
    }

    async function fetchCatalog() {
        const gifts = new Map();
        const seenOffsets = new Set();
        let offset = "";
        do {
            if (seenOffsets.has(offset) || seenOffsets.size >= 100) {
                throw new Error("Telegram pagination limit reached");
            }
            seenOffsets.add(offset);
            const page = await callTelegram("getBusinessAccountGifts", {
                business_connection_id: connectionId,
                exclude_unsaved: true,
                limit: 100,
                offset
            });
            if (!Array.isArray(page?.gifts)) throw new Error("Invalid Telegram response");
            for (const entry of page.gifts) {
                const gift = mapUniqueGift(entry);
                if (gift) gifts.set(gift.name, gift);
            }
            offset = page.next_offset || "";
        } while (offset);
        const result = [...gifts.values()];
        cache = { gifts: result, expires: now() + 60000 };
        return result;
    }

    async function getCatalog() {
        if (!configured) throw new Error("Telegram is not configured");
        if (cache && cache.expires > now()) return cache.gifts;
        if (!pending) pending = fetchCatalog().finally(() => { pending = null; });
        return pending;
    }

    async function getPreview(name) {
        const gift = (await getCatalog()).find(item => item.name === name);
        if (!gift?.previewId) return null;
        const file = await callTelegram("getFile", { file_id: gift.previewId });
        const path = file?.file_path;
        if (typeof path !== "string" || !/^[A-Za-z0-9_./-]+$/.test(path) || path.includes("..")) {
            return null;
        }
        const response = await fetchImpl("https://api.telegram.org/file/bot" + token + "/" + path, {
            signal: AbortSignal.timeout(10000)
        });
        const contentType = (response.headers.get("content-type") || "").split(";")[0];
        const allowed = ["image/webp", "image/jpeg", "image/png"];
        if (!response.ok || !allowed.includes(contentType) ||
            Number(response.headers.get("content-length")) > 2 * 1024 * 1024) return null;
        const bytes = Buffer.from(await response.arrayBuffer());
        if (bytes.length > 2 * 1024 * 1024) return null;
        return { bytes, contentType };
    }

    return { configured, getCatalog, getPreview };
}

module.exports = { createTelegramGiftService, mapUniqueGift };
