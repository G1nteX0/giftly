
const express = require("express");
const cors = require("cors");

const app = express();
const PORT = 3000;

// Разрешаем подключение сайта
app.use(cors());
app.use(express.json());

// Каталог подарков

   
const gifts = [
    {
        id: 1,
        name: "Birthday Cake",
        price: 12,
        currency: "TON",
        category: "special",
        emoji: "🎂",
        color: "purple",
        description: "Праздничный цифровой подарок для особенного момента.",
        tagline: "Праздничная коллекция"
    },
    {
        id: 2,
        name: "Plush Pepe",
        price: 25,
        currency: "TON",
        category: "rare",
        emoji: "🐸",
        color: "green",
        description: "Редкий цифровой подарок для коллекционеров.",
        tagline: "Редкая коллекция"
    },
    {
        id: 3,
        name: "Heart Locket",
        price: 18,
        currency: "TON",
        category: "limited",
        emoji: "💝",
        color: "pink",
        description: "Особенный подарок с романтическим настроением.",
        tagline: "Лимитированная коллекция"
    },
    {
        id: 4,
        name: "Stellar",
        price: 9,
        currency: "TON",
        category: "popular",
        emoji: "⭐",
        color: "blue",
        description: "Яркий цифровой подарок для твоей коллекции.",
        tagline: "Популярная коллекция"
    }
];

// Проверка сервера
app.get("/api/health", (req, res) => {
    res.json({
        status: "success",
        message: "GIFTLY server is running!"
    });
});

// Получение подарков
app.get("/api/gifts", (req, res) => {
    res.json({
        status: "success",
        count: gifts.length,
        gifts
    });
});

// Запуск
app.listen(PORT, () => {
    console.log(`GIFTLY server started: http://localhost:${PORT}`);
});
