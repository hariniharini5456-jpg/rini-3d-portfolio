const bcrypt = require("bcrypt");

async function generatePassword() {
  const hash = await bcrypt.hash("SRM@Admin2026", 12);
  console.log("New Password Hash:", hash);
}

generatePassword();
