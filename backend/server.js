
const express = require("express");
const cors = require("cors");
const session = require("express-session");
const PgSession = require("connect-pg-simple")(session);
const bcrypt = require("bcryptjs");
const pool = require("./db");
const path = require("path");
const app = express();
const PORT = 3000;
app.set("trust proxy", 1);
const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:3000";

if (!process.env.SESSION_SECRET ||
    !process.env.ADMIN_USERNAME ||
    !process.env.ADMIN_PASSWORD_HASH) {
    throw new Error(
        "В .env отсутствуют SESSION_SECRET, ADMIN_USERNAME или ADMIN_PASSWORD_HASH"
    );
}

// Настройки сервера
app.use(cors({
    origin: FRONTEND_URL,
    credentials: true
}));

app.use(express.json({ limit: "20kb" }));

app.use(express.static(path.join(__dirname, "../public")));

// Проверяем источник запросов, изменяющих данные
function requireFrontendOrigin(req, res, next) {
    if (req.get("Origin") !== FRONTEND_URL) {
        return res.status(403).json({
            status: "error",
            message: "Запрос отклонён."
        });
    }

    next();
}

// Сессии хранятся в PostgreSQL
app.use(session({
    store: new PgSession({
        pool,
        tableName: "user_sessions",
        createTableIfMissing: true
    }),
    name: "giftly.sid",
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 1000 * 60 * 60 * 8
}
}));

// Проверка авторизации
function requireAdmin(req, res, next) {
    if (!req.session || req.session.admin !== true) {
        return res.status(401).json({
            status: "error",
            message: "Необходим вход администратора."
        });
    }

    next();
}
// Проверка авторизации обычного пользователя
function requireUser(req, res, next) {
    if (!req.session || !req.session.userId) {
        return res.status(401).json({
            status: "error",
            message: "Необходимо войти в аккаунт."
        });
    }

    next();
}
// Разрешённые поля подарка
const allowedFields = [
    "name",
    "price",
    "currency",
    "category",
    "emoji",
    "color",
    "description",
    "tagline",
    "image_url"
];

function formatGift(row) {
    return {
        ...row,
        price: Number(row.price)
    };
}

function validateGift(data) {
    const validCategories = [
        "special",
        "rare",
        "limited",
        "popular"
    ];

    return Boolean(
        data &&
        typeof data.name === "string" &&
        data.name.trim() &&
        data.name.trim().length <= 100 &&
        typeof data.price === "number" &&
        Number.isFinite(data.price) &&
        data.price > 0 &&
        typeof data.category === "string" &&
        validCategories.includes(data.category)
    );
}

function cleanGift(data) {
    const gift = {};

    allowedFields.forEach((field) => {
        if (data[field] !== undefined) {
            gift[field] = data[field];
        }
    });

    return gift;
}
// Главная страница
app.get("/", (req, res) => {
    res.redirect("/index.html");
});
// Проверка сервера
app.get("/api/health", (req, res) => {
    res.json({
        status: "success",
        message: "GIFTLY server is running!"
    });
});
// Регистрация пользователя
app.post("/api/auth/register", requireFrontendOrigin, async (req, res) => {
    try {
        const { username, email, password } = req.body;

        // Проверяем данные
        if (
            typeof username !== "string" ||
            typeof email !== "string" ||
            typeof password !== "string"
        ) {
            return res.status(400).json({
                status: "error",
                message: "Заполните все поля."
            });
        }

        const cleanUsername = username.trim();
        const cleanEmail = email.trim().toLowerCase();

        if (
            cleanUsername.length < 2 ||
            cleanUsername.length > 50 ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) ||
            password.length < 8 ||
            password.length > 72
        ) {
            return res.status(400).json({
                status: "error",
                message: "Проверьте правильность введённых данных. Пароль должен содержать от 8 символов."
            });
        }

        // Проверяем, существует ли пользователь
        const existingUser = await pool.query(
            "SELECT id FROM users WHERE email = $1",
            [cleanEmail]
        );

        if (existingUser.rows.length > 0) {
            return res.status(409).json({
                status: "error",
                message: "Пользователь с такой почтой уже существует."
            });
        }

        // Хешируем пароль
        const passwordHash = await bcrypt.hash(password, 12);

        // Создаём пользователя
        const result = await pool.query(
            `INSERT INTO users (username, email, password_hash)
             VALUES ($1, $2, $3)
             RETURNING id, username, email, created_at`,
            [cleanUsername, cleanEmail, passwordHash]
        );

        const user = result.rows[0];

        // Создаём новую сессию
        req.session.regenerate((error) => {
            if (error) {
                console.error("Ошибка создания сессии:", error.message);

                return res.status(500).json({
                    status: "error",
                    message: "Аккаунт создан, но не удалось выполнить вход."
                });
            }

            req.session.userId = user.id;

            req.session.save((saveError) => {
                if (saveError) {
                    console.error("Ошибка сохранения сессии:", saveError.message);

                    return res.status(500).json({
                        status: "error",
                        message: "Аккаунт создан, но не удалось выполнить вход."
                    });
                }

                res.status(201).json({
                    status: "success",
                    message: "Аккаунт успешно создан!",
                    user
                });
            });
        });

    } catch (error) {
        console.error("Ошибка регистрации:", error.message);

        res.status(500).json({
            status: "error",
            message: "Не удалось создать аккаунт."
        });
    }
});
// Вход пользователя
app.post("/api/auth/login", requireFrontendOrigin, async (req, res) => {
    try {
        const { email, password } = req.body;

        if (
            typeof email !== "string" ||
            typeof password !== "string" ||
            email.length > 255 ||
            password.length > 72
        ) {
            return res.status(400).json({
                status: "error",
                message: "Проверьте введённые данные."
            });
        }

        const cleanEmail = email.trim().toLowerCase();

        const result = await pool.query(
            "SELECT id, username, email, password_hash FROM users WHERE email = $1",
            [cleanEmail]
        );

        if (result.rows.length === 0) {
            return res.status(401).json({
                status: "error",
                message: "Неверная почта или пароль."
            });
        }

        const user = result.rows[0];

        const passwordMatches = await bcrypt.compare(
            password,
            user.password_hash
        );

        if (!passwordMatches) {
            return res.status(401).json({
                status: "error",
                message: "Неверная почта или пароль."
            });
        }

        req.session.regenerate((error) => {
            if (error) {
                console.error("Ошибка создания сессии:", error.message);

                return res.status(500).json({
                    status: "error",
                    message: "Не удалось выполнить вход."
                });
            }

            req.session.userId = user.id;

            req.session.save((saveError) => {
                if (saveError) {
                    console.error("Ошибка сохранения сессии:", saveError.message);

                    return res.status(500).json({
                        status: "error",
                        message: "Не удалось сохранить сессию."
                    });
                }

                res.json({
                    status: "success",
                    message: "Вы успешно вошли!",
                    user: {
                        id: user.id,
                        username: user.username,
                        email: user.email
                    }
                });
            });
        });

    } catch (error) {
        console.error("Ошибка входа:", error.message);

        res.status(500).json({
            status: "error",
            message: "Ошибка авторизации."
        });
    }
});
// Выход пользователя
app.post("/api/auth/logout", requireFrontendOrigin, requireUser, (req, res) => {
    req.session.destroy((error) => {
        if (error) {
            return res.status(500).json({
                status: "error",
                message: "Не удалось завершить сессию."
            });
        }

        res.clearCookie("giftly.sid", {
            httpOnly: true,
            sameSite: "lax",
            secure: process.env.NODE_ENV === "production"
        });

        res.json({
            status: "success",
            message: "Вы вышли из аккаунта."
        });
    });
});
// Проверка текущего пользователя
app.get("/api/auth/me", requireUser, async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT id, username, email, created_at
             FROM users
             WHERE id = $1`,
            [req.session.userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                status: "error",
                message: "Пользователь не найден."
            });
        }

        res.json({
            status: "success",
            user: result.rows[0]
        });

    } catch (error) {
        console.error("Ошибка получения пользователя:", error.message);

        res.status(500).json({
            status: "error",
            message: "Не удалось получить данные аккаунта."
        });
    }
});
// Вход администратора
app.post(
    "/api/admin/login",
    requireFrontendOrigin,
    async (req, res) => {
        try {
            const { username, password } = req.body;

            if (
                typeof username !== "string" ||
                typeof password !== "string" ||
                username.length > 100 ||
                password.length > 200
            ) {
                return res.status(400).json({
                    status: "error",
                    message: "Проверь логин и пароль."
                });
            }

            const usernameMatches =
                username === process.env.ADMIN_USERNAME;

            const passwordMatches = await bcrypt.compare(
                password,
                process.env.ADMIN_PASSWORD_HASH
            );

            if (!usernameMatches || !passwordMatches) {
                return res.status(401).json({
                    status: "error",
                    message: "Неверный логин или пароль."
                });
            }

            // Создаём новую сессию после входа
            req.session.regenerate((error) => {
                if (error) {
                    console.error("Ошибка сессии:", error.message);

                    return res.status(500).json({
                        status: "error",
                        message: "Не удалось выполнить вход."
                    });
                }

                req.session.admin = true;

                req.session.save((saveError) => {
                    if (saveError) {
                        console.error(
                            "Ошибка сохранения сессии:",
                            saveError.message
                        );

                        return res.status(500).json({
                            status: "error",
                            message: "Не удалось сохранить сессию."
                        });
                    }

                    res.json({
                        status: "success",
                        message: "Вход выполнен."
                    });
                });
            });

        } catch (error) {
            console.error("Ошибка входа:", error.message);

            res.status(500).json({
                status: "error",
                message: "Ошибка авторизации."
            });
        }
    }
);

// Проверка текущей сессии
app.get("/api/admin/me", (req, res) => {
    res.json({
        authenticated: req.session?.admin === true
    });
});

// Выход администратора
app.post(
    "/api/admin/logout",
    requireFrontendOrigin,
    requireAdmin,
    (req, res) => {
        req.session.destroy((error) => {
            if (error) {
                return res.status(500).json({
                    status: "error",
                    message: "Не удалось завершить сессию."
                });
            }

            res.clearCookie("giftly.sid", {
                httpOnly: true,
                sameSite: "lax",
                secure: process.env.NODE_ENV === "production"
            });

            res.json({
                status: "success",
                message: "Вы вышли из панели."
            });
        });
    }
);

/* =========================
   ЗАКАЗЫ
========================= */

// Создание заказа
app.post(
    "/api/orders",
    requireFrontendOrigin,
    requireUser,
    async (req, res) => {
        const client = await pool.connect();
        let transactionStarted = false;

        try {
            const { items } = req.body;

            if (
                !Array.isArray(items) ||
                items.length === 0 ||
                items.length > 30
            ) {
                return res.status(400).json({
                    status: "error",
                    message: "Корзина пуста или содержит слишком много товаров."
                });
            }

            const giftIds = [];
            const quantities = new Map();

            for (const item of items) {
                const giftId = Number(item.giftId);
                const quantity = Number(item.quantity);

                if (
                    !Number.isInteger(giftId) ||
                    giftId <= 0 ||
                    !Number.isInteger(quantity) ||
                    quantity <= 0 ||
                    quantity > 99
                ) {
                    return res.status(400).json({
                        status: "error",
                        message: "Некорректные данные корзины."
                    });
                }

                if (quantities.has(giftId)) {
                    return res.status(400).json({
                        status: "error",
                        message: "В корзине есть повторяющиеся подарки."
                    });
                }

                giftIds.push(giftId);
                quantities.set(giftId, quantity);
            }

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
app.get("/api/admin/orders", requireAdmin, async (req, res) => {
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
app.get("/api/admin/orders/:id", requireAdmin, async (req, res) => {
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
app.patch("/api/admin/orders/:id/status", requireAdmin, async (req, res) => {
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
app.get("/api/orders", requireUser, async (req, res) => {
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
app.get("/api/orders/:id", requireUser, async (req, res) => {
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

// Получить все подарки
app.get("/api/gifts", async (req, res) => {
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
app.get("/api/gifts/:id", async (req, res) => {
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
app.post(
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
app.put(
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
app.delete(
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

// Запуск сервера
// Локальный запуск сервера
if (require.main === module) {
    app.listen(PORT, () => {
        console.log(`GIFTLY server started: http://localhost:${PORT}`);
    });
}

// Экспорт приложения для Vercel
module.exports = app;
