const express = require("express");
const router = express.Router();
const pool = require("../db");
const { requireFrontendOrigin, requireAdmin, requireUser } = require("../lib/middleware");
const { parseOrderItems } = require("../lib/order-items");

// Создание заказа
router.post(
    "/api/orders",
    requireFrontendOrigin,
    requireUser,
    async (req, res) => {
        const client = await pool.connect();
        let transactionStarted = false;

        try {
            const parsed = parseOrderItems(req.body?.items);
            if (parsed.error) return res.status(400).json({ status: "error", message: parsed.error });
            const { giftIds, quantities } = parsed;

            await client.query("BEGIN");
            transactionStarted = true;

            const giftsResult = await client.query(
                `SELECT id, name, price, currency
                 FROM gifts
                 WHERE id = ANY($1::int[])`,
                [giftIds]
            );

            if (giftsResult.rows.length !== giftIds.length) {
                await client.query("ROLLBACK");
                transactionStarted = false;

                return res.status(400).json({
                    status: "error",
                    message: "Некоторые подарки больше недоступны."
                });
            }

            const currency = giftsResult.rows[0].currency;

            if (
                giftsResult.rows.some(
                    gift => gift.currency !== currency
                )
            ) {
                await client.query("ROLLBACK");
                transactionStarted = false;

                return res.status(400).json({
                    status: "error",
                    message: "В одном заказе должна быть одна валюта."
                });
            }

            const orderResult = await client.query(
                `INSERT INTO orders (user_id, total_amount, currency)
                 VALUES ($1, 0, $2)
                 RETURNING id, user_id, total_amount, currency, status, created_at`,
                [req.session.userId, currency]
            );

            const order = orderResult.rows[0];

            for (const gift of giftsResult.rows) {
                await client.query(
                    `INSERT INTO order_items
                     (order_id, gift_id, gift_name, quantity, price)
                     VALUES ($1, $2, $3, $4, $5)`,
                    [
                        order.id,
                        gift.id,
                        gift.name,
                        quantities.get(gift.id),
                        gift.price
                    ]
                );
            }

            const totalResult = await client.query(
                `UPDATE orders
                 SET total_amount = (
                     SELECT SUM(price * quantity)
                     FROM order_items
                     WHERE order_id = $1
                 )
                 WHERE id = $1
                 RETURNING total_amount`,
                [order.id]
            );

            await client.query("COMMIT");
            transactionStarted = false;

            res.status(201).json({
                status: "success",
                message: "Заказ успешно создан.",
                order: {
                    ...order,
                    total_amount: Number(totalResult.rows[0].total_amount)
                }
            });

        } catch (error) {
            if (transactionStarted) {
                await client.query("ROLLBACK");
            }

            console.error("Ошибка создания заказа:", error.message);

            res.status(500).json({
                status: "error",
                message: "Не удалось создать заказ."
            });

        } finally {
            client.release();
        }
    }
);


// ===== ADMIN ORDERS =====

// Получение всех заказов для админ-панели
router.get("/api/admin/orders", requireAdmin, async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT
                o.id,
                o.user_id,
                u.username,
                u.email,
                o.total_amount,
                o.currency,
                o.status,
                o.created_at,
                (
                    SELECT COUNT(*)::int
                    FROM order_items oi
                    WHERE oi.order_id = o.id
                ) AS items_count
            FROM orders o
            JOIN users u ON u.id = o.user_id
            ORDER BY o.created_at DESC
        `);

        res.json({
            status: "success",
            orders: result.rows.map(order => ({
                ...order,
                total_amount: Number(order.total_amount)
            }))
        });

    } catch (error) {
        console.error("Ошибка загрузки заказов администратора:", error.message);

        res.status(500).json({
            status: "error",
            message: "Не удалось загрузить заказы."
        });
    }
});


// Получение подробностей заказа для администратора
router.get("/api/admin/orders/:id", requireAdmin, async (req, res) => {
    try {
        const orderId = Number(req.params.id);

        if (!Number.isInteger(orderId) || orderId <= 0) {
            return res.status(400).json({
                status: "error",
                message: "Некорректный номер заказа."
            });
        }

        const orderResult = await pool.query(`
            SELECT
                o.id,
                o.user_id,
                u.username,
                u.email,
                o.total_amount,
                o.currency,
                o.status,
                o.created_at
            FROM orders o
            JOIN users u ON u.id = o.user_id
            WHERE o.id = $1
        `, [orderId]);

        if (orderResult.rows.length === 0) {
            return res.status(404).json({
                status: "error",
                message: "Заказ не найден."
            });
        }

        const itemsResult = await pool.query(`
            SELECT gift_name, quantity, price
            FROM order_items
            WHERE order_id = $1
        `, [orderId]);

        const order = orderResult.rows[0];

        res.json({
            status: "success",
            order: {
                ...order,
                total_amount: Number(order.total_amount),
                items: itemsResult.rows.map(item => ({
                    ...item,
                    price: Number(item.price)
                }))
            }
        });

    } catch (error) {
        console.error("Ошибка получения заказа администратора:", error.message);

        res.status(500).json({
            status: "error",
            message: "Не удалось получить заказ."
        });
    }
});


// Изменение статуса заказа администратором
router.patch("/api/admin/orders/:id/status", requireAdmin, async (req, res) => {
    try {
        const orderId = Number(req.params.id);
        const { status } = req.body;

        if (!Number.isInteger(orderId) || orderId <= 0) {
            return res.status(400).json({
                status: "error",
                message: "Некорректный номер заказа."
            });
        }

        const allowedStatuses = [
            "pending",
            "completed",
            "cancelled"
        ];

        if (!allowedStatuses.includes(status)) {
            return res.status(400).json({
                status: "error",
                message: "Недопустимый статус заказа."
            });
        }

        const result = await pool.query(`
            UPDATE orders
            SET status = $1
            WHERE id = $2
            RETURNING id, status
        `, [status, orderId]);

        if (result.rows.length === 0) {
            return res.status(404).json({
                status: "error",
                message: "Заказ не найден."
            });
        }

        res.json({
            status: "success",
            message: "Статус заказа обновлён.",
            order: result.rows[0]
        });

    } catch (error) {
        console.error("Ошибка изменения статуса заказа:", error.message);

        res.status(500).json({
            status: "error",
            message: "Не удалось изменить статус заказа."
        });
    }
});


// Получение истории заказов пользователя
router.get("/api/orders", requireUser, async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT id, total_amount, currency, status, created_at
             FROM orders
             WHERE user_id = $1
             ORDER BY created_at DESC`,
            [req.session.userId]
        );

        res.json({
            status: "success",
            orders: result.rows.map(order => ({
                ...order,
                total_amount: Number(order.total_amount)
            }))
        });

    } catch (error) {
        console.error("Ошибка получения заказов:", error.message);

        res.status(500).json({
            status: "error",
            message: "Не удалось получить историю заказов."
        });
    }
});


// Просмотр конкретного заказа
router.get("/api/orders/:id", requireUser, async (req, res) => {
    try {
        const orderId = Number(req.params.id);

        if (!Number.isInteger(orderId) || orderId <= 0) {
            return res.status(400).json({
                status: "error",
                message: "Некорректный номер заказа."
            });
        }

        const orderResult = await pool.query(
            `SELECT id, total_amount, currency, status, created_at
             FROM orders
             WHERE id = $1 AND user_id = $2`,
            [orderId, req.session.userId]
        );

        if (orderResult.rows.length === 0) {
            return res.status(404).json({
                status: "error",
                message: "Заказ не найден."
            });
        }

        const itemsResult = await pool.query(
            `SELECT gift_name, quantity, price
             FROM order_items
             WHERE order_id = $1`,
            [orderId]
        );

        res.json({
            status: "success",
            order: {
                ...orderResult.rows[0],
                total_amount: Number(orderResult.rows[0].total_amount),
                items: itemsResult.rows.map(item => ({
                    ...item,
                    price: Number(item.price)
                }))
            }
        });

    } catch (error) {
        console.error("Ошибка получения заказа:", error.message);

        res.status(500).json({
            status: "error",
            message: "Не удалось получить заказ."
        });
    }
});


module.exports = router;
