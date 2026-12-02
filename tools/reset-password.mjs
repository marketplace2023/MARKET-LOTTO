// Sets a new password for an existing account in the local database.
//
//   npm run reset-password -- correo@ejemplo.com nueva-contraseña
//
// Closes that account's open sessions. Stop `npm run dev` / `npm start` first, or
// restart it afterwards: the running server keeps its own copy of the database
// in memory and would overwrite this change on its next write.
import path from "node:path";
import { openDatabase } from "../server/database.mjs";
import { hashPassword } from "../server/security.mjs";

const [email, password] = process.argv.slice(2);
if (!email || !password) {
  console.error("Uso: npm run reset-password -- correo@ejemplo.com nueva-contraseña");
  process.exit(1);
}
if (password.length < 8 || password.length > 128) {
  console.error("La contraseña debe tener entre 8 y 128 caracteres.");
  process.exit(1);
}

const dataDir = process.env.DATA_DIR || path.resolve(import.meta.dirname, "..", "data");
const db = await openDatabase(dataDir);
const user = db.get("SELECT id, name, role FROM users WHERE lower(email)=lower(?)", [email.trim()]);
if (!user) {
  console.error(`No existe ninguna cuenta con el correo ${email}.`);
  process.exit(1);
}
db.transaction(() => {
  db.run("UPDATE users SET password=? WHERE id=?", [hashPassword(password), user.id]);
  db.run("DELETE FROM sessions WHERE user_id=?", [user.id]);
});
console.log(`Contraseña actualizada para ${user.name} (${user.role}). Reinicia el servidor si está en marcha.`);
