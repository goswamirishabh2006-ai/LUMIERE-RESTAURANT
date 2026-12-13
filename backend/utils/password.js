import bcrypt from "bcryptjs";

function rounds() {
  const parsed = Number(process.env.BCRYPT_ROUNDS || 12);
  if (!Number.isInteger(parsed) || parsed < 4 || parsed > 15) return 12;
  return parsed;
}

export function hashPassword(password) {
  return bcrypt.hash(password, rounds());
}

export function comparePassword(password, passwordHash) {
  return bcrypt.compare(password, passwordHash);
}
