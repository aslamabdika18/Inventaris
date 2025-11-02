const express = require("express");
const router = express.Router();

// Import routes
const authRoutes = require("./auth");
const divisionRoutes = require("./divisions");
const categoryRoutes = require("./categories");
const itemRoutes = require("./items");
const stockRoutes = require("./stocks");
const transactionRoutes = require("./transactions");
const reportRoutes = require("./reports");

// Mount routes
router.use("/auth", authRoutes);
router.use("/divisions", divisionRoutes);
router.use("/categories", categoryRoutes);
router.use("/items", itemRoutes);
router.use("/stocks", stockRoutes);
router.use("/transactions", transactionRoutes);
router.use("/reports", reportRoutes);

// Root API
router.get("/", (req, res) => {
  res.json({
    success: true,
    message: "API Inventaris v1.0",
    endpoints: {
      auth: "/api/auth",
      divisions: "/api/divisions",
      categories: "/api/categories",
      items: "/api/items",
      stocks: "/api/stocks",
      transactions: "/api/transactions",
      reports: "/api/reports",
    },
  });
});

module.exports = router;
