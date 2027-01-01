const express = require("express");
const cors = require("cors");
const session = require("express-session");
const PgSession = require("connect-pg-simple")(session);
const pool = require("./db");
const path = require("path");
const app = express();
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

app.use(require("./routes/auth"));
app.use(require("./routes/orders"));
app.use(require("./routes/gifts"));
app.use(require("./routes/telegram-gifts").createTelegramGiftRouter());
app.use(require("./routes/telegram-market").createTelegramMarketRouter());
const nftPayments = require("./services/nft-payments").createNftPayments({ pool });
app.use(require("./routes/nft-payments").createNftPaymentRouter(nftPayments));
app.locals.nftPayments = nftPayments;

module.exports = app;
