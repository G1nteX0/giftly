const test = require("node:test");
const assert = require("node:assert/strict");
const { EventEmitter } = require("node:events");

// Use a local stub so tests never connect to the configured database.
const pool = new EventEmitter();
pool.query = async () => ({
    rows: [{ id: 1, name: "Cake", price: "12.00", category: "popular" }]
});
const dbPath = require.resolve("../db");
require.cache[dbPath] = { id: dbPath, filename: dbPath, loaded: true, exports: pool };

process.env.SESSION_SECRET = "test-session-value";
process.env.ADMIN_USERNAME = "test-admin";
process.env.ADMIN_PASSWORD_HASH = "test-value";

const app = require("../server");

test("health and catalog endpoints respond", async (t) => {
    const server = app.listen(0, "127.0.0.1");
    await new Promise((resolve) => server.once("listening", resolve));
    t.after(() => new Promise((resolve) => server.close(resolve)));
    const base = "http://127.0.0.1:" + server.address().port;

    const health = await fetch(base + "/api/health");
    assert.equal(health.status, 200);
    assert.equal((await health.json()).status, "success");

    const catalog = await fetch(base + "/api/gifts");
    assert.equal(catalog.status, 200);
    const body = await catalog.json();
    assert.equal(body.gifts[0].price, 12);
});