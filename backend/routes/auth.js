const express = require("express");
const router = express.Router();
const pool = require("../db");
const bcrypt = require("bcryptjs");
const { requireFrontendOrigin, requireAdmin, requireUser } = require("../lib/middleware");

// Регистрация пользователя
router.post("/api/auth/register", requireFrontendOrigin, async (req, res) => {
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
router.post("/api/auth/login", requireFrontendOrigin, async (req, res) => {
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
router.post("/api/auth/logout", requireFrontendOrigin, requireUser, (req, res) => {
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
router.get("/api/auth/me", requireUser, async (req, res) => {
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
router.post(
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
router.get("/api/admin/me", (req, res) => {
    res.json({
        authenticated: req.session?.admin === true
    });
});

// Выход администратора
router.post(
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



module.exports = router;
