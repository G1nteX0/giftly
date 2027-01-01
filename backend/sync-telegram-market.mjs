import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { TelegramClient, MemoryStorage } from "@mtcute/node";
import market from "./services/telegram-market.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
dotenv.config({ path: path.join(root, ".env.local"), quiet: true });
const directory = market.marketDirectory;
const sessionPath = path.join(directory, "telegram-market.session");
const previewDirectory = path.join(directory, "telegram-market-previews");

function imageExtension(bytes) {
    if (bytes.length > 12 && Buffer.from(bytes.subarray(0, 4)).toString() === "RIFF" &&
        Buffer.from(bytes.subarray(8, 12)).toString() === "WEBP") return "webp";
    if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpg";
    if (Buffer.from(bytes.subarray(0, 8)).equals(Buffer.from([137,80,78,71,13,10,26,10]))) return "png";
    return null;
}

async function main() {
    const apiId = Number(process.env.TELEGRAM_API_ID);
    const apiHash = process.env.TELEGRAM_API_HASH;
    if (!Number.isSafeInteger(apiId) || apiId <= 0 || !apiHash) {
        console.error("Укажите TELEGRAM_API_ID и TELEGRAM_API_HASH в .env.local (my.telegram.org/apps).");
        process.exitCode = 1;
        return;
    }
    await fs.mkdir(previewDirectory, { recursive: true });
    const client = new TelegramClient({ apiId, apiHash, storage: new MemoryStorage() });
    try {
        let session;
        try { session = await fs.readFile(sessionPath, "utf8"); }
        catch (error) { if (error.code !== "ENOENT") throw error; }
        await client.start(session ? { session: session.trim() } : {});
        await fs.writeFile(sessionPath, await client.exportSession(), { mode: 0o600 });

        const catalog = await client.call({ _: "payments.getStarGifts", hash: 0 });
        if (!Array.isArray(catalog.gifts)) throw new Error("Каталог типов недоступен");
        const types = catalog.gifts.filter(g => g._ === "starGift" && g.availabilityResale?.toString() !== "0" && g.availabilityResale != null);
        const gifts = new Map();
        const previews = new Map();
        let completedTypes = 0;
        for (const [index, type] of types.entries()) {
            try {
                const page = await client.getStarGiftResaleOptions({ giftId: type.id, sort: "price", limit: 5 });
                for (const item of page) {
                    const gift = market.mapMarketGift(item);
                    if (!gift) continue;
                    const sticker = item.model.sticker;
                    const key = item.model.raw.document.id.toString().replace("-", "n");
                    if (!previews.has(key)) {
                        let filename = null;
                        try {
                            const thumb = sticker.thumbnails.find(t => !t.isVideo && t.type !== "j" && t.type !== "i");
                            const source = thumb || (sticker.sourceType === "static" ? sticker : null);
                            if (source) {
                                const bytes = await client.downloadAsBuffer(source);
                                const ext = imageExtension(bytes);
                                if (ext && bytes.length <= 2 * 1024 * 1024) {
                                    filename = "p" + key + "." + ext;
                                    await fs.writeFile(path.join(previewDirectory, filename), bytes);
                                }
                            }
                        } catch { /* Превью необязательно для карточки. */ }
                        previews.set(key, filename);
                    }
                    gift.previewFile = previews.get(key);
                    gifts.set(gift.slug, gift);
                }
                completedTypes++;
            } catch {
                console.warn("Не удалось загрузить тип " + (index + 1) + " из " + types.length + ".");
            }
            console.log("Типы подарков: " + (index + 1) + "/" + types.length);
        }
        if (types.length && !completedTypes) throw new Error("Не удалось загрузить предложения");
        const snapshot = {
            updatedAt: new Date().toISOString(),
            coverage: { totalTypes: types.length, completedTypes, perTypeLimit: 5 },
            gifts: [...gifts.values()]
        };
        const temp = path.join(directory, "telegram-market.tmp");
        await fs.writeFile(temp, JSON.stringify(snapshot, null, 2));
        await fs.rename(temp, path.join(directory, "telegram-market.json"));
        console.log("Каталог рынка сохранён. Предложений: " + gifts.size);
    } finally {
        await client.destroy();
    }
}

main().catch(() => {
    console.error("Синхронизация не завершена. Проверьте подключение и повторите команду.");
    process.exitCode = 1;
});
