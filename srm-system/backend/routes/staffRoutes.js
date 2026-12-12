const express = require("express");
const router = express.Router();

const {
  getStaff,
  createStaff,
  updateStaff,
  updateStaffStatus,
  deleteStaff,
} = require("../controllers/staffController");

const { verifyToken, adminOnly } = require("../middleware/authMiddleware");

// All staff management routes require Admin authentication
router.use(verifyToken, adminOnly);

router.get("/", getStaff);
router.post("/", createStaff);
router.put("/:id", updateStaff);
router.patch("/:id/status", updateStaffStatus);
router.delete("/:id", deleteStaff);

module.exports = router;
