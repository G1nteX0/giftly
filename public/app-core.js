// Общие запросы для страниц GIFTLY.
(function (root) {
    function createApiClient(fetchImpl, base = "/api") {
        return {
            base,
            async request(path, options = {}) {
                const headers = { ...options.headers };
                const requestOptions = { credentials: "same-origin", ...options, headers };
                if (options.json !== undefined) {
                    headers["Content-Type"] = "application/json";
                    requestOptions.body = JSON.stringify(options.json);
                    delete requestOptions.json;
                }
                const response = await fetchImpl(base + path, requestOptions);
                let data;
                try { data = await response.json(); }
                catch { throw new Error("Сервер вернул неожиданный ответ."); }
                if (!response.ok) throw new Error(data.message || "Не удалось выполнить запрос.");
                return data;
            }
        };
    }

    if (typeof module !== "undefined" && module.exports) {
        module.exports = { createApiClient };
    } else {
        root.GiftlyApi = createApiClient(root.fetch.bind(root));
    }
})(globalThis);
