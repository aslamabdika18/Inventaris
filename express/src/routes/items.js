const express = require("express");
const router = express.Router();
const {
  getItems,
  getItem,
  createItem,
  updateItem,
  deleteItem,
} = require("../controllers/itemController");
const { protect } = require("../middlewares/auth");
const { authorize } = require("../middlewares/authorize");
const { upload, resizeImage } = require("../middlewares/upload");

router.use(protect);

router.get("/", getItems);
router.get("/:id", getItem);
router.post(
  "/",
  authorize("ADMIN"),
  upload.single("photo"),
  resizeImage(800, 800),
  createItem
);
router.put(
  "/:id",
  authorize("ADMIN"),
  upload.single("photo"),
  resizeImage(800, 800),
  updateItem
);
router.delete("/:id", authorize("ADMIN"), deleteItem);

module.exports = router;
