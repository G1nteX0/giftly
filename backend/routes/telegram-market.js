const express = require("express");
const { createMarketStore } = require("../services/telegram-market");

function createTelegramMarketRouter(store = createMarketStore()) {
    const router = express.Router();
    router.get("/api/telegram/market", async (req, res) => {
        res.set("Cache-Control", "no-store");
        try {
            return res.json(await store.read());
        } catch {
            return res.status(500).json({ status: "error", message: "Не удалось прочитать каталог рынка." });
        }
    });
    router.get("/api/telegram/market/preview/:name", async (req, res) => {
        try {
            const bytes = await store.preview(req.params.name);
            if (!bytes) return res.sendStatus(404);
            const extension = req.params.name.split(".").pop();
            res.type({ webp: "image/webp", png: "image/png", jpg: "image/jpeg" }[extension]);
            res.set("Cache-Control", "public, max-age=3600");
            return res.send(bytes);
        } catch {
            return res.sendStatus(500);
        }
    });
    return router;
}

module.exports = { createTelegramMarketRouter };
