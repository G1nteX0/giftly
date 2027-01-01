const express = require("express");
const router = express.Router();
const pool = require("../db");
const { requireFrontendOrigin, requireAdmin, requireUser } = require("../lib/middleware");
const { formatGift, validateGift, cleanGift } = require("../lib/gifts");

// Получить все подарки
router.get("/api/gifts", async (req, res) => {
    try {
        const result = await pool.query(
            "SELECT * FROM gifts ORDER BY id ASC"
        );

        const gifts = result.rows.map(formatGift);

        res.json({
            status: "success",
            count: gifts.length,
            gifts
        });
    } catch (error) {
        console.error("Ошибка получения подарков:", error.message);

        res.status(500).json({
            status: "error",
            message: "Не удалось получить подарки."
        });
    }
});

// Получить один подарок
router.get("/api/gifts/:id", async (req, res) => {
    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                status: "error",
                message: "Некорректный ID."
            });
        }

        const result = await pool.query(
            "SELECT * FROM gifts WHERE id = $1",
            [id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                status: "error",
                message: "Подарок не найден."
            });
        }

        res.json({
            status: "success",
            gift: formatGift(result.rows[0])
        });
    } catch (error) {
        console.error("Ошибка получения подарка:", error.message);

        res.status(500).json({
            status: "error",
            message: "Не удалось получить подарок."
        });
    }
});

// Добавить подарок — только администратор
router.post(
    "/api/gifts",
    requireFrontendOrigin,
    requireAdmin,
    async (req, res) => {
        try {
            const gift = {
                currency: "TON",
                emoji: "🎁",
                color: "purple",
                description: "",
                tagline: "Новая коллекция",
                ...cleanGift(req.body)
            };

            if (!validateGift(gift)) {
                return res.status(400).json({
                    status: "error",
                    message: "Проверь название, цену и категорию."
                });
            }

       const result = await pool.query(
    `INSERT INTO gifts (
        name, price, currency, category,
        emoji, color, description, tagline, image_url
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
    RETURNING *`,
    [
        gift.name.trim(),
        gift.price,
        gift.currency,
        gift.category,
        gift.emoji,
        gift.color,
        gift.description,
        gift.tagline,
        gift.image_url || null
    ]
);

            res.status(201).json({
                status: "success",
                gift: formatGift(result.rows[0])
            });
        } catch (error) {
            console.error("Ошибка добавления подарка:", error.message);

            res.status(500).json({
                status: "error",
                message: "Не удалось добавить подарок."
            });
        }
    }
);

// Изменить подарок — только администратор
router.put(
    "/api/gifts/:id",
    requireFrontendOrigin,
    requireAdmin,
    async (req, res) => {
        try {
            const id = Number(req.params.id);

            if (!Number.isInteger(id) || id <= 0) {
                return res.status(400).json({
                    status: "error",
                    message: "Некорректный ID."
                });
            }

            const existing = await pool.query(
                "SELECT * FROM gifts WHERE id = $1",
                [id]
            );

            if (existing.rows.length === 0) {
                return res.status(404).json({
                    status: "error",
                    message: "Подарок не найден."
                });
            }

            const currentGift = formatGift(existing.rows[0]);

            const fields = cleanGift(req.body);
            const entries = Object.entries(fields);

            if (entries.length === 0) {
                return res.status(400).json({
                    status: "error",
                    message: "Нет данных для обновления."
                });
            }

            const updatedGift = {
                ...currentGift,
                ...fields
            };

            if (!validateGift(updatedGift)) {
                return res.status(400).json({
                    status: "error",
                    message: "Некорректные данные подарка."
                });
            }

            const values = entries.map(([key, value]) => {
                return key === "name" ? value.trim() : value;
            });

            const setClause = entries
                .map(([key], index) => `${key} = $${index + 1}`)
                .join(", ");

            values.push(id);

            const result = await pool.query(
                `UPDATE gifts
                 SET ${setClause}
                 WHERE id = $${values.length}
                 RETURNING *`,
                values
            );

            res.json({
                status: "success",
                gift: formatGift(result.rows[0])
            });
        } catch (error) {
            console.error("Ошибка обновления подарка:", error.message);

            res.status(500).json({
                status: "error",
                message: "Не удалось обновить подарок."
            });
        }
    }
);

// Удалить подарок — только администратор
router.delete(
    "/api/gifts/:id",
    requireFrontendOrigin,
    requireAdmin,
    async (req, res) => {
        try {
            const id = Number(req.params.id);

            if (!Number.isInteger(id) || id <= 0) {
                return res.status(400).json({
                    status: "error",
                    message: "Некорректный ID."
                });
            }

            const result = await pool.query(
                "DELETE FROM gifts WHERE id = $1 RETURNING *",
                [id]
            );

            if (result.rows.length === 0) {
                return res.status(404).json({
                    status: "error",
                    message: "Подарок не найден."
                });
            }

            res.json({
                status: "success",
                deleted: formatGift(result.rows[0])
            });
        } catch (error) {
            console.error("Ошибка удаления подарка:", error.message);

            res.status(500).json({
                status: "error",
                message: "Не удалось удалить подарок."
            });
        }
    }
);


module.exports = router;
