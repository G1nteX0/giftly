const express = require("express");
const app = require("./backend/server");

const PORT = process.env.PORT || 3000;

if (require.main === module) {
    app.listen(PORT, () => {
        console.log(`GIFTLY server started: http://localhost:${PORT}`);
    });
}

module.exports = app;