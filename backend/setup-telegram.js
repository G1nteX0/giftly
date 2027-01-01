const fs = require("node:fs/promises");
const path = require("node:path");
const readline = require("node:readline/promises");

function updateEnv(content, values) {
    let result = content;
    for (const [key, value] of Object.entries(values)) {
        const line = key + "=" + JSON.stringify(value);
        const pattern = new RegExp("^\\s*" + key + "\\s*=.*$", "gm");
        result = pattern.test(result) ? result.replace(pattern, () => line) : result.trimEnd() + "\n" + line + "\n";
    }
    return result;
}

async function main() {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    try {
        const token = (await rl.question("Введи токен бота локально: ")).trim();
        if (!/^\d+:[A-Za-z0-9_-]+$/.test(token)) throw new Error("Неверный формат токена.");

        async function telegram(method, body = {}) {
            let response;
            let data;
            try {
                response = await fetch("https://api.telegram.org/bot" + token + "/" + method, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(body),
                    signal: AbortSignal.timeout(15000)
                });
                data = await response.json();
            } catch {
                throw new Error("Не удалось связаться с Telegram.");
            }
            if (!response.ok || !data.ok) {
                if (method === "getUpdates" && response.status === 409) {
                    throw new Error("У бота настроен webhook или другой получатель обновлений. Возьми business_connection.id из его обработчика.");
                }
                throw new Error("Telegram отклонил запрос " + method + ".");
            }
            return data.result;
        }

        const bot = await telegram("getMe");
        if (bot.username?.toLowerCase() !== "giftlynftbot") {
            throw new Error("Этот токен принадлежит другому боту. Нужен @GiftlyNFTBot.");
        }
        console.log("Бот @GiftlyNFTBot подтверждён.");
        const updates = await telegram("getUpdates", { timeout: 0 });
        const connections = [...new Map(updates
            .map(update => update.business_connection)
            .filter(connection => connection?.id)
            .map(connection => [connection.id, connection])).values()]
            .filter(connection => connection.is_enabled !== false);
        if (!connections.length) {
            throw new Error("Нет обновления business_connection. Подключи бота к Telegram Business и запусти команду снова.");
        }
        let connection = connections[0];
        if (connections.length > 1) {
            connections.forEach((item, index) => {
                console.log((index + 1) + ". " + (item.user?.first_name || "Аккаунт") + " (" + (item.user?.id || item.id) + ")");
            });
            const index = Number(await rl.question("Номер своего подключения: ")) - 1;
            connection = connections[index];
            if (!connection) throw new Error("Подключение не выбрано.");
        }
        const account = connection.user?.first_name || connection.user?.id || connection.id;
        const confirmed = (await rl.question("Использовать подключение аккаунта " + account + "? [y/N]: ")).trim().toLowerCase();
        if (confirmed !== "y" && confirmed !== "д") throw new Error("Настройка отменена.");
        const catalog = await telegram("getBusinessAccountGifts", {
            business_connection_id: connection.id, exclude_unsaved: true, limit: 100
        });
        const envPath = path.resolve(__dirname, "../.env.local");
        let content = "";
        try {
            content = await fs.readFile(envPath, "utf8");
        } catch (error) {
            if (error.code !== "ENOENT") throw error;
        }
        await fs.writeFile(envPath, updateEnv(content, {
            TELEGRAM_BOT_TOKEN: token,
            TELEGRAM_BUSINESS_CONNECTION_ID: connection.id
        }), "utf8");
        const uniqueCount = (catalog.gifts || []).filter(gift => gift.type === "unique").length;
        console.log("Подключение сохранено в .env.local. Уникальных подарков на первой странице: " + uniqueCount + ".");
        console.log("Перезапусти GIFTLY командой npm.cmd start.");
    } finally {
        rl.close();
    }
}

if (require.main === module) {
    main().catch(error => {
        console.error(error.message);
        process.exitCode = 1;
    });
}

module.exports = { updateEnv };
