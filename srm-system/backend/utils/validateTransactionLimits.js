const db = require("../config/db");

const validateTransactionLimits = async ({ totalQuantity, totalAmount }) => {
  try {
    const [rows] = await db.query(
      `SELECT setting_key, setting_value
             FROM admin_settings
             WHERE setting_key IN (
                'allow_large_quantity',
                'allow_large_amount',
                'max_transaction_quantity',
                'max_transaction_amount'
             )`,
    );

    const settings = {};

    rows.forEach((row) => {
      settings[row.setting_key] = row.setting_value;
    });

    const allowLargeQuantity = settings.allow_large_quantity === "true";

    const allowLargeAmount = settings.allow_large_amount === "true";

    const maxQuantity = Number(settings.max_transaction_quantity || 100);

    const maxAmount = Number(settings.max_transaction_amount || 100000);

    // Validate quantity when provided
    if (totalQuantity !== undefined) {
      const quantity = Number(totalQuantity);

      if (!Number.isFinite(quantity) || quantity < 0) {
        return {
          valid: false,
          message: "Invalid transaction quantity",
        };
      }

      if (!allowLargeQuantity && quantity > maxQuantity) {
        return {
          valid: false,
          message: `Maximum allowed transaction quantity is ${maxQuantity} units`,
        };
      }
    }

    // Validate amount when provided
    if (totalAmount !== undefined) {
      const amount = Number(totalAmount);

      if (!Number.isFinite(amount) || amount < 0) {
        return {
          valid: false,
          message: "Invalid transaction amount",
        };
      }

      if (!allowLargeAmount && amount > maxAmount) {
        return {
          valid: false,
          message: `Maximum allowed transaction amount is ₹${maxAmount.toLocaleString("en-IN")}`,
        };
      }
    }

    return {
      valid: true,
      message: "Transaction limits validated successfully",
    };
  } catch (error) {
    console.error("Transaction Limit Error:", error);

    throw new Error("Unable to validate transaction limits");
  }
};

module.exports = validateTransactionLimits;
