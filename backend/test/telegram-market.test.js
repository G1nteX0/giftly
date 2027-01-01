const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { mapMarketGift, createMarketStore } = require("../services/telegram-market");

test("maps collectible resale prices without losing integer precision", () => {
    const gift = mapMarketGift({
        slug: "PlushPepe123", title: "Plush Pepe", num: 123,
        model: { name: "Green" }, pattern: { name: "Stars" },
        backdrop: { name: "Blue", centerColor: 255 },
        resellPriceStars: { toString: () => "9007199254740993" },
        resellPriceTon: { toString: () => "1234567890" }
    });
    assert.equal(gift.color, "#0000ff");
    assert.equal(gift.prices[0].amount, "9007199254740993");
    assert.equal(gift.prices[1].currency, "NANOTON");
    assert.equal(gift.telegramUrl, "https://t.me/nft/PlushPepe123");
    assert.equal(mapMarketGift({ slug: "../bad" }), null);
    assert.equal(mapMarketGift({ slug: "Burned1", isBurned: true }), null);
});

test("reads a local snapshot and restricts preview filenames", async () => {
    const directory = await fs.mkdtemp(path.join(os.tmpdir(), "giftly-market-"));
    try {
        const store = createMarketStore(directory);
        assert.equal((await store.read()).status, "unconfigured");
        await fs.writeFile(path.join(directory, "telegram-market.json"), JSON.stringify({
            updatedAt: "2027-01-01T00:00:00Z",
            coverage: { completedTypes: 1, totalTypes: 1, perTypeLimit: 5 },
            gifts: [{ slug: "Gift1", previewFile: "p123.webp" }, { slug: "../bad" }]
        }));
        const result = await store.read();
        assert.equal(result.gifts.length, 1);
        assert.equal(result.gifts[0].previewUrl, "/api/telegram/market/preview/p123.webp");
        assert.equal(result.gifts[0].telegramUrl, "https://t.me/nft/Gift1");
        assert.equal(await store.preview("../secret"), null);
    } finally {
        await fs.rm(directory, { recursive: true, force: true });
    }
});
