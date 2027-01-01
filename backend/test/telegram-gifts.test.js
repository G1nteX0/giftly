const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const { createTelegramGiftService, mapUniqueGift } = require("../services/telegram-gifts");
const { createTelegramGiftRouter } = require("../routes/telegram-gifts");
const { updateEnv } = require("../setup-telegram");

function unique(name, number, saved = true) {
    return {
        type: "unique",
        is_saved: saved,
        gift: {
            name, number, base_name: "Cake",
            model: { name: "Chocolate", sticker: { thumbnail: { file_id: "thumb" } } },
            symbol: { name: "Star" },
            backdrop: { name: "Purple", colors: { center_color: 0xabcdef } }
        }
    };
}

test("setup preserves unrelated environment entries", () => {
    const result = updateEnv("PORT=3000\nTELEGRAM_BOT_TOKEN=old\n", {
        TELEGRAM_BOT_TOKEN: "123:example",
        TELEGRAM_BUSINESS_CONNECTION_ID: "example-id"
    });
    assert.match(result, /PORT=3000/);
    assert.match(result, /TELEGRAM_BOT_TOKEN="123:example"/);
    assert.match(result, /TELEGRAM_BUSINESS_CONNECTION_ID="example-id"/);
    assert.doesNotMatch(result, /TOKEN=old/);
});

test("maps only saved unique gifts and preserves their Telegram link", () => {
    assert.equal(mapUniqueGift(unique("Cake-1", 1, false)), null);
    assert.equal(mapUniqueGift({ type: "regular", gift: {} }), null);
    const mapped = mapUniqueGift(unique("Cake-1", 1));
    assert.equal(mapped.color, "#abcdef");
    assert.equal(mapped.telegramUrl, "https://t.me/nft/Cake-1");
    assert.equal(mapped.previewUrl, "/api/telegram/gifts/Cake-1/preview");
});

test("loads paginated gifts and reuses the short-lived cache", async () => {
    const calls = [];
    const service = createTelegramGiftService({
        token: "test", connectionId: "connection", now: () => 1000,
        fetchImpl: async (url, options) => {
            assert.ok(url.endsWith("/getBusinessAccountGifts"));
            const body = JSON.parse(options.body);
            calls.push(body.offset);
            return { ok: true, json: async () => ({
                ok: true,
                result: body.offset
                    ? { gifts: [unique("Cake-2", 2)] }
                    : { gifts: [unique("Cake-1", 1)], next_offset: "next" }
            }) };
        }
    });
    const gifts = await service.getCatalog();
    assert.equal(gifts.length, 2);
    assert.equal((await service.getCatalog()).length, 2);
    assert.deepEqual(calls, ["", "next"]);
});

test("unconfigured route reports its state without contacting Telegram", async (t) => {
    const service = createTelegramGiftService({
        token: "", connectionId: "", fetchImpl: () => { throw new Error("unexpected request"); }
    });
    const app = express();
    app.use(createTelegramGiftRouter(service));
    const server = app.listen(0, "127.0.0.1");
    await new Promise(resolve => server.once("listening", resolve));
    t.after(() => new Promise(resolve => server.close(resolve)));
    const response = await fetch("http://127.0.0.1:" + server.address().port + "/api/telegram/gifts");
    assert.equal(response.status, 503);
    assert.equal((await response.json()).status, "unconfigured");
});

test("retries after a Telegram failure and loads a preview for a known gift", async () => {
    let attempts = 0;
    const service = createTelegramGiftService({
        token: "test", connectionId: "connection",
        fetchImpl: async (url) => {
            if (url.endsWith("/getBusinessAccountGifts")) {
                attempts++;
                if (attempts === 1) return { ok: false, json: async () => ({ ok: false }) };
                return { ok: true, json: async () => ({ ok: true, result: { gifts: [unique("Cake-1", 1)] } }) };
            }
            if (url.endsWith("/getFile")) {
                return { ok: true, json: async () => ({ ok: true, result: { file_path: "photos/thumb.jpg" } }) };
            }
            return {
                ok: true,
                headers: new Headers({ "content-type": "image/jpeg" }),
                arrayBuffer: async () => Uint8Array.from([1, 2, 3]).buffer
            };
        }
    });
    await assert.rejects(service.getCatalog());
    await service.getCatalog();
    assert.equal(await service.getPreview("unknown"), null);
    const preview = await service.getPreview("Cake-1");
    assert.equal(preview.contentType, "image/jpeg");
    assert.deepEqual([...preview.bytes], [1, 2, 3]);
});
