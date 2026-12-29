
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
const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:5500";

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
