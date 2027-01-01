const fs = require("node:fs/promises");
const path = require("node:path");

const marketDirectory = path.resolve(__dirname, "../../.local");
const slugPattern = /^[A-Za-z0-9_-]{1,128}$/;

function mapMarketGift(gift) {
    if (!gift || gift.isBurned || !slugPattern.test(gift.slug || "")) return null;
    const color = gift.backdrop?.centerColor;
    const price = (amount, currency) => amount == null ? null : {
        amount: amount.toString(),
        currency
    };
    return {
        slug: gift.slug,
        title: gift.title || gift.slug,
        number: gift.num,
        model: gift.model?.name || "",
        pattern: gift.pattern?.name || "",
        backdrop: gift.backdrop?.name || "",
        color: Number.isInteger(color) && color >= 0 && color <= 0xffffff
            ? "#" + color.toString(16).padStart(6, "0") : null,
        prices: [price(gift.resellPriceStars, "XTR"), price(gift.resellPriceTon, "NANOTON")].filter(Boolean),
        telegramUrl: "https://t.me/nft/" + encodeURIComponent(gift.slug),
        previewUrl: null
    };
}

function createMarketStore(directory = marketDirectory) {
    async function read() {
        try {
            const data = JSON.parse(await fs.readFile(path.join(directory, "telegram-market.json"), "utf8"));
            if (!Array.isArray(data.gifts) || !data.updatedAt) throw new Error("Invalid market snapshot");
            const gifts = data.gifts.filter(g => g && slugPattern.test(g.slug || "")).map(g => ({
                ...g,
                telegramUrl: "https://t.me/nft/" + encodeURIComponent(g.slug),
                previewUrl: /^[a-z0-9]+\.(webp|png|jpg)$/.test(g.previewFile || "")
                    ? "/api/telegram/market/preview/" + g.previewFile : null,
                previewFile: undefined
            }));
            return { status: "success", updatedAt: data.updatedAt, coverage: data.coverage, gifts };
        } catch (error) {
            if (error.code === "ENOENT") return { status: "unconfigured", gifts: [] };
            throw error;
        }
    }

    async function preview(name) {
        if (!/^[a-z0-9]+\.(webp|png|jpg)$/.test(name)) return null;
        try {
            return await fs.readFile(path.join(directory, "telegram-market-previews", name));
        } catch (error) {
            if (error.code === "ENOENT") return null;
            throw error;
        }
    }
    return { read, preview };
}

module.exports = { marketDirectory, mapMarketGift, createMarketStore };
