const { randomUUID } = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");

// Симулятор работает локально и не вызывает платёжные API или Telegram.
function createNftPayments({ directory = path.resolve(__dirname, "../../.local/test-payments") } = {}) {
    const mode = "local_test";
    const demoOffers = [
        { slug: "DemoGift1", title: "Тестовый подарок", number: 1, kopecks: 150000 },
        { slug: "DemoGift2", title: "Тестовый подарок", number: 2, kopecks: 75000 }
    ];
    const validId = id => typeof id === "string" &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

    async function read(id) {
        if (!validId(id)) return null;
        try { return JSON.parse(await fs.readFile(path.join(directory, id + ".json"), "utf8")); }
        catch (error) { if (error.code === "ENOENT") return null; throw error; }
    }

    async function offers() {
        return demoOffers.map(gift => ({ ...gift }));
    }

    async function create(userId, slug, recipient) {
        const gift = demoOffers.find(item => item.slug === slug);
        if (!gift || !/^[1-9][0-9]{0,14}$/.test(String(recipient || ""))) {
            throw new Error("Invalid test checkout");
        }
        const id = randomUUID();
        const order = {
            id, userId, slug, recipient: String(recipient), kopecks: gift.kopecks,
            mode, status: "pending", created_at: new Date().toISOString()
        };
        await fs.mkdir(directory, { recursive: true });
        await fs.writeFile(path.join(directory, id + ".json"), JSON.stringify(order), { flag: "wx" });
        return { id, url: "/payments.html?order=" + id };
    }

    async function status(id, userId) {
        const order = await read(id);
        if (!order || String(order.userId) !== String(userId)) return null;
        const { userId: ignored, ...result } = order;
        return result;
    }

    async function confirm(id, userId, decision) {
        if (!["paid","cancel"].includes(decision)) return null;
        const order = await read(id);
        if (!order || String(order.userId) !== String(userId) || order.status !== "pending") return null;
        order.status = decision === "paid" ? "test_paid" : "canceled";
        const temp = path.join(directory, id + "." + randomUUID() + ".tmp");
        await fs.writeFile(temp, JSON.stringify(order));
        await fs.rename(temp, path.join(directory, id + ".json"));
        return { id, status: order.status, mode };
    }

    async function list() {
        let files;
        try { files = await fs.readdir(directory); }
        catch (error) { if (error.code === "ENOENT") return []; throw error; }
        const orders = await Promise.all(files.filter(f => f.endsWith(".json") && validId(f.slice(0, -5)))
            .map(f => read(f.slice(0, -5))));
        return orders.filter(Boolean).sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 200)
            .map(({ userId, ...order }) => order);
    }

    return { configured: true, mode, offers, create, status, confirm, list };
}

module.exports = { createNftPayments };
