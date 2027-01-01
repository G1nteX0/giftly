const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:3000";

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

module.exports = { requireFrontendOrigin, requireAdmin, requireUser };
