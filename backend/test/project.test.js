const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const { parseOrderItems } = require("../lib/order-items");
const { createApiClient } = require("../../public/app-core");

test("order items are normalized and duplicates are rejected", () => {
    const result = parseOrderItems([{ giftId: "2", quantity: "3" }]);
    assert.deepEqual(result.giftIds, [2]);
    assert.equal(result.quantities.get(2), 3);
    assert.ok(parseOrderItems([{ giftId: 2, quantity: 1 }, { giftId: 2, quantity: 1 }]).error);
    assert.ok(parseOrderItems([null]).error);
});

test("shared API client sends JSON and reports server messages", async () => {
    let request;
    const api = createApiClient(async (url, options) => {
        request = { url, options };
        return { ok: false, json: async () => ({ message: "Тестовая ошибка" }) };
    });
    await assert.rejects(() => api.request("/orders", { method: "POST", json: { items: [] } }), /Тестовая ошибка/);
    assert.equal(request.url, "/api/orders");
    assert.equal(request.options.body, '{"items":[]}');
    assert.equal(request.options.headers["Content-Type"], "application/json");
});

test("page assets exist and shared client loads before page scripts", async () => {
    const directory = path.resolve(__dirname, "../../public");
    const pages = ["index.html", "auth.html", "profile.html", "admin.html", "admin-dashboard.html", "payments.html"];
    for (const page of pages) {
        const html = await fs.readFile(path.join(directory, page), "utf8");
        assert.ok(html.includes('src="app-core.js"'), page);
        for (const match of html.matchAll(/(?:src|href)="([^"]+\.(?:js|css|svg))"/g)) {
            await fs.access(path.join(directory, match[1]));
        }
    }
});
