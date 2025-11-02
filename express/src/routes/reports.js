const express = require("express");
const router = express.Router();
const {
  exportStockReport,
  exportTransactionReport,
  getDashboardStats,
} = require("../controllers/reportController");
const { protect } = require("../middlewares/auth");

router.use(protect);

router.get("/dashboard", getDashboardStats);
router.get("/stock/export", exportStockReport);
router.get("/transaction/export", exportTransactionReport);

module.exports = router;
