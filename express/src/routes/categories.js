const express = require("express");
const router = express.Router();
const {
  getCategories,
  getCategory,
  createCategory,
  updateCategory,
  deleteCategory,
} = require("../controllers/categoryController");
const { protect } = require("../middlewares/auth");
const { authorize } = require("../middlewares/authorize");

router.use(protect);

router.get("/", getCategories);
router.get("/:id", getCategory);
router.post("/", authorize("ADMIN"), createCategory);
router.put("/:id", authorize("ADMIN"), updateCategory);
router.delete("/:id", authorize("ADMIN"), deleteCategory);

module.exports = router;
