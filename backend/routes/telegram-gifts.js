const express = require("express");
const { createTelegramGiftService } = require("../services/telegram-gifts");

function createTelegramGiftRouter(service = createTelegramGiftService()) {
    const router = express.Router();

    router.get("/api/telegram/gifts", async (req, res) => {
        res.set("Cache-Control", "no-store");
        if (!service.configured) {
            return res.status(503).json({ status: "unconfigured", gifts: [] });
        }
        try {
            const gifts = (await service.getCatalog()).map(({ previewId, ...gift }) => gift);
            return res.json({ status: "success", gifts });
        } catch {
            return res.status(502).json({ status: "error", message: "Telegram недоступен." });
        }
    });

    router.get("/api/telegram/gifts/:name/preview", async (req, res) => {
        if (!service.configured) return res.sendStatus(503);
        try {
            const preview = await service.getPreview(req.params.name);
            if (!preview) return res.sendStatus(404);
            res.set("Cache-Control", "public, max-age=300");
            return res.type(preview.contentType).send(preview.bytes);
        } catch {
            return res.sendStatus(502);
        }
    });

    return router;
}

module.exports = { createTelegramGiftRouter };
