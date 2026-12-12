const db = require("./config/db");
const bcrypt = require("bcryptjs");

async function resetStaffPassword() {
  try {
    const hashedPassword = await bcrypt.hash("Staff@123", 10);

    const [result] = await db.query(
      `UPDATE users
       SET password = ?, status = 'active'
       WHERE id = 4 AND role = 'staff'`,
      [hashedPassword],
    );

    if (result.affectedRows > 0) {
      console.log("Staff account updated successfully!");
      console.log("Email: arun@example.com");
      console.log("Password: Staff@123");
      console.log("Status: Active");
    } else {
      console.log("Staff account not found. Check ID and role.");
    }
  } catch (error) {
    console.error("Error:", error);
  } finally {
    await db.end();
  }
}

resetStaffPassword();
