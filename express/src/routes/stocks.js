const express = require("express");
const router = express.Router();
const {
  getStocks,
  getStockByDivision,
  getStockByItem,
} = require("../controllers/stockController");
const { protect } = require("../middlewares/auth");

router.use(protect);

router.get("/", getStocks);
router.get("/division/:divisionId", getStockByDivision);
router.get("/item/:itemId", getStockByItem);

module.exports = router;
