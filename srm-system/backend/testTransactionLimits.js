const db = require("./config/db");
const validateTransactionLimits = require("./utils/validateTransactionLimits");

async function runTests() {
  let originalSettings = [];

  try {
    console.log("\n===== SRM TRANSACTION LIMIT TESTS =====\n");

    // Save current Admin permissions
    const [rows] = await db.query(
      `SELECT setting_key, setting_value
             FROM admin_settings
             WHERE setting_key IN (
                'allow_large_quantity',
                'allow_large_amount'
             )`,
    );

    originalSettings = rows;

    // Temporarily disable both permissions
    await db.query(
      `UPDATE admin_settings
             SET setting_value = 'false'
             WHERE setting_key IN (
                'allow_large_quantity',
                'allow_large_amount'
             )`,
    );

    console.log("TEST 1: Permissions Disabled\n");

    const tests = [
      { name: "Quantity 50", input: { totalQuantity: 50 }, expected: true },
      { name: "Quantity 100", input: { totalQuantity: 100 }, expected: true },
      { name: "Quantity 101", input: { totalQuantity: 101 }, expected: false },
      { name: "Amount 50000", input: { totalAmount: 50000 }, expected: true },
      { name: "Amount 100000", input: { totalAmount: 100000 }, expected: true },
      {
        name: "Amount 100001",
        input: { totalAmount: 100001 },
        expected: false,
      },
    ];

    for (const test of tests) {
      const result = await validateTransactionLimits(test.input);

      const passed = result.valid === test.expected;

      console.log(
        `${passed ? "PASS" : "FAIL"} | ${test.name} | ${result.message}`,
      );
    }

    // Enable both permissions temporarily
    await db.query(
      `UPDATE admin_settings
             SET setting_value = 'true'
             WHERE setting_key IN (
                'allow_large_quantity',
                'allow_large_amount'
             )`,
    );

    console.log("\nTEST 2: Permissions Enabled\n");

    const largeQuantity = await validateTransactionLimits({
      totalQuantity: 1000,
    });

    const largeAmount = await validateTransactionLimits({
      totalAmount: 500000,
    });

    console.log(
      `${largeQuantity.valid ? "PASS" : "FAIL"} | Quantity 1000 | ${largeQuantity.message}`,
    );

    console.log(
      `${largeAmount.valid ? "PASS" : "FAIL"} | Amount 500000 | ${largeAmount.message}`,
    );
  } catch (error) {
    console.error("\nTEST ERROR:", error.message);
  } finally {
    // Restore original Admin permissions
    for (const setting of originalSettings) {
      await db.query(
        `UPDATE admin_settings
                 SET setting_value = ?
                 WHERE setting_key = ?`,
        [setting.setting_value, setting.setting_key],
      );
    }

    console.log("\nOriginal Admin permissions restored.");

    await db.end();
  }
}

runTests();
