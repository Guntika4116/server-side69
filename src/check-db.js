import { pool } from './db.js';

try {
  const result = await pool.query(`
    SELECT id, room_number, floor
    FROM rooms
    ORDER BY room_number
  `);

  console.table(result.rows);
  console.log('เชื่อมต่อฐานข้อมูลสำเร็จ');
} catch (error) {
  console.error('เชื่อมต่อหรืออ่านข้อมูลไม่สำเร็จ:', error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}