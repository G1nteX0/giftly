
const app = require("./backend/server");

const PORT = process.env.PORT || 3000;

// Локальный запуск
if (require.main === module) {
    app.listen(PORT, () => {
        console.log(`GIFTLY server started: http://localhost:${PORT}`);
    });
}

// Экспорт для Vercel
module.exports = app;
