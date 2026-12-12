const express = require("express");
const router = express.Router();

const {
  getSettings,
  updateSetting,
} = require("../controllers/settingsController");

const { verifyToken, adminOnly } = require("../middleware/authMiddleware");

// Admin-only access
router.use(verifyToken, adminOnly);

router.get("/", getSettings);
router.put("/", updateSetting);

module.exports = router;
