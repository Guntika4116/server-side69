import bcrypt from 'bcryptjs';
import { pool } from './db.js';

try {
  const fullName = process.env.ADMIN_NAME?.trim();
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;

  if (!fullName || !email || !password) {
    throw new Error('กรุณากำหนด ADMIN_NAME, ADMIN_EMAIL และ ADMIN_PASSWORD');
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('รูปแบบอีเมลไม่ถูกต้อง');
  }

  if (
    password.length < 12 ||
    Buffer.byteLength(password, 'utf8') > 72
  ) {
    throw new Error('รหัสผ่านต้องมีอย่างน้อย 12 ตัวอักษร และไม่เกิน 72 bytes');
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const result = await pool.query(
    `
      INSERT INTO users (
        full_name,
        email,
        password_hash,
        role,
        room_id
      )
      VALUES ($1, $2, $3, 'ADMIN', NULL)
      ON CONFLICT (email) DO NOTHING
      RETURNING id, full_name, email, role
    `,
    [fullName, email, passwordHash]
  );

  if (result.rowCount === 0) {
    console.log('มีบัญชีอีเมลนี้แล้ว ไม่ได้แก้ไขบัญชีเดิม');
  } else {
    console.table(result.rows);
    console.log('สร้างบัญชีเจ้าหน้าที่สำเร็จ');
  }
} catch (error) {
  console.error('สร้างบัญชีไม่สำเร็จ:', error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}