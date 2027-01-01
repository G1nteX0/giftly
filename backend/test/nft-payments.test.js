const test = require("node:test");
const assert = require("node:assert/strict");
const { createNftPayments } = require("../services/nft-payments");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const express = require("express");
const { createNftPaymentRouter } = require("../routes/nft-payments");

test("local test offers do not require external settings", async () => {
    const service = createNftPayments({ pool: {} });
    assert.equal(service.mode, "local_test");
    assert.equal((await service.offers()).length, 2);
});

test("guest can open and confirm local test checkout", async () => {
    const directory = await fs.mkdtemp(path.join(os.tmpdir(), "giftly-http-"));
    const app = express();
    app.use(express.json());
    app.use(createNftPaymentRouter(createNftPayments({ directory })));
    const server = app.listen(0, "127.0.0.1");
    await new Promise(resolve => server.once("listening", resolve));
    const base = "http://127.0.0.1:" + server.address().port;
    const headers = { "Content-Type": "application/json", Origin: process.env.FRONTEND_URL || "http://localhost:3000" };
    try {
        const response = await fetch(base + "/api/nft-payments", {
            method: "POST", headers, body: JSON.stringify({ slug: "DemoGift1" })
        });
        assert.equal(response.status, 201);
        const order = await response.json();
        const confirmed = await fetch(base + "/api/nft-payments/" + order.id + "/confirm", {
            method: "POST", headers, body: JSON.stringify({ decision: "paid" })
        });
        assert.equal((await confirmed.json()).status, "test_paid");
    } finally {
        await new Promise(resolve => server.close(resolve));
        await fs.rm(directory, { recursive: true, force: true });
    }
});

test("test checkout creates a local order and confirms without external calls", async () => {
    const directory = await fs.mkdtemp(path.join(os.tmpdir(), "giftly-test-"));
    try {
        const service = createNftPayments({ directory });
        const order = await service.create(1, "DemoGift1", "123456");
        assert.ok(order.url.startsWith("/payments.html?order="));
        assert.equal(await service.status(order.id, 2), null);
        const result = await service.confirm(order.id, 1, "paid");
        assert.equal(result.status, "test_paid");
        assert.equal((await service.status(order.id, 1)).kopecks, 150000);
        assert.equal(await service.confirm(order.id, 1, "anything"), null);
        await assert.rejects(() => service.create(1, "Unknown", "123456"));
    } finally { await fs.rm(directory, { recursive: true, force: true }); }
});
