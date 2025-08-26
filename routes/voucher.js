const express = require('express');
const router = express.Router();

// Middleware kiểm tra đăng nhập
function requireLogin(req, res, next) {
    if (!req.user) {
        return res.status(401).json({ message: 'Vui lòng đăng nhập để xem mã ưu đãi' });
    }
    next();
}

// Áp dụng middleware cho route lấy mã ưu đãi
router.get('/ma-uu-dai', requireLogin, (req, res) => {
    // ...existing code lấy mã ưu đãi...
});

// ...existing code khác của router

module.exports = router;