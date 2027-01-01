const express = require("express");
const { requireAdmin, requireFrontendOrigin } = require("../lib/middleware");

function createNftPaymentRouter(service) {
    const router = express.Router();
    router.get("/api/admin/nft-payments", requireAdmin, async (req, res) => {
        res.set("Cache-Control", "no-store");
        try {
            res.json({ payments: await service.list() });
        } catch { res.status(503).json({ message: "Не удалось загрузить платежи." }); }
    });
    router.get("/api/nft-payments/offers", async (req, res) => {
        res.set("Cache-Control", "no-store");
        try {
            res.json({ configured: service.configured, mode: service.mode, offers: await service.offers() });
        } catch { res.status(503).json({ message: "Каталог оплаты временно недоступен." }); }
    });
    router.post("/api/nft-payments", requireFrontendOrigin, async (req, res) => {
        try {
            const result = await service.create(req.session?.userId || "guest", req.body.slug, req.body.recipient || "123456");
            res.status(201).json(result);
        } catch { res.status(400).json({ message: "Не удалось создать платёж. Проверьте подарок и настройки оплаты." }); }
    });
    router.get("/api/nft-payments/:id", async (req, res) => {
        res.set("Cache-Control", "no-store");
        try {
            const result = await service.status(req.params.id, req.session?.userId || "guest");
            if (!result) return res.sendStatus(404);
            res.json(result);
        } catch { res.status(503).json({ message: "Статус платежа пока недоступен." }); }
    });
    router.post("/api/nft-payments/:id/confirm", requireFrontendOrigin, async (req, res) => {
        try {
            const result = await service.confirm(req.params.id, req.session?.userId || "guest", req.body.decision);
            if (!result) return res.status(404).json({ message: "Тестовый платёж не найден или уже завершён." });
            res.json(result);
        } catch { res.status(400).json({ message: "Не удалось завершить тестовый платёж." }); }
    });
    return router;
}
module.exports = { createNftPaymentRouter };
