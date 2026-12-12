const db = require("../config/db");

// ALLOWED ADMIN SETTINGS
const allowedSettings = ["allow_low_quantity", "allow_high_quantity"];

// GET: Fetch all admin settings
const getSettings = async (req, res) => {
  try {
    const [settings] = await db.query(
      `SELECT setting_key, setting_value, description, updated_at
       FROM admin_settings
       WHERE setting_key IN (?, ?)`,
      allowedSettings,
    );

    const result = {
      allow_low_quantity: false,
      allow_high_quantity: false,
    };

    settings.forEach((setting) => {
      result[setting.setting_key] = setting.setting_value === "true";
    });

    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error("Get Settings Error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to fetch admin settings",
    });
  }
};

// PUT: Update an admin permission
const updateSetting = async (req, res) => {
  try {
    const { setting_key, setting_value } = req.body;

    if (!allowedSettings.includes(setting_key)) {
      return res.status(400).json({
        success: false,
        message: "Invalid setting key",
      });
    }

    if (typeof setting_value !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "Setting value must be true or false",
      });
    }

    const [result] = await db.query(
      `UPDATE admin_settings
       SET setting_value = ?
       WHERE setting_key = ?`,
      [String(setting_value), setting_key],
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: "Setting not found in database",
      });
    }

    res.json({
      success: true,
      message: "Admin permission updated successfully",
      setting_key,
      setting_value,
    });
  } catch (error) {
    console.error("Update Settings Error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to update admin permission",
    });
  }
};

module.exports = {
  getSettings,
  updateSetting,
};
