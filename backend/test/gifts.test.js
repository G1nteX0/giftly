const test = require("node:test");
const assert = require("node:assert/strict");
const { formatGift, validateGift, cleanGift } = require("../lib/gifts");

test("formatGift converts PostgreSQL numeric prices to numbers", () => {
    assert.deepEqual(formatGift({ id: 1, price: "12.50" }), { id: 1, price: 12.5 });
});

test("validateGift accepts a valid catalog item and rejects invalid values", () => {
    const gift = { name: "Cake", price: 12, category: "popular" };
    assert.equal(validateGift(gift), true);
    assert.equal(validateGift({ ...gift, price: 0 }), false);
    assert.equal(validateGift({ ...gift, category: "unknown" }), false);
    assert.equal(validateGift({ ...gift, name: " " }), false);
});

test("cleanGift keeps catalog fields", () => {
    assert.deepEqual(cleanGift({ name: "Cake", price: 12, extra: true }), {
        name: "Cake",
        price: 12
    });
});