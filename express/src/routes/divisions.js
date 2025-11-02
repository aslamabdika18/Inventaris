const express = require("express");
const router = express.Router();
const {
  getDivisions,
  getDivision,
  createDivision,
  updateDivision,
  deleteDivision,
} = require("../controllers/divisionController");
const { protect } = require("../middlewares/auth");
const { authorize } = require("../middlewares/authorize");

router.use(protect); // Semua route butuh authentication

router.get("/", getDivisions);
router.get("/:id", getDivision);
router.post("/", authorize("ADMIN"), createDivision);
router.put("/:id", authorize("ADMIN"), updateDivision);
router.delete("/:id", authorize("ADMIN"), deleteDivision);

module.exports = router;
