const express = require("express");
const router = express.Router();
const {
  getTransactions,
  getTransaction,
  createTransaction,
  deleteTransaction,
} = require("../controllers/transactionController");
const { protect } = require("../middlewares/auth");
const { authorize } = require("../middlewares/authorize");

router.use(protect);

router.get("/", getTransactions);
router.get("/:id", getTransaction);
router.post("/", authorize("ADMIN", "STAFF"), createTransaction);
router.delete("/:id", authorize("ADMIN"), deleteTransaction);

module.exports = router;
