import { pool } from '../db.js';

export function findByEmail(email) {
  return pool.query(`SELECT id, full_name, email, password_hash, role, is_active
     FROM users
     WHERE email = $1`, [email]);
}

export function findActiveProfile(id) {
  return pool.query(`SELECT u.id, u.full_name, u.email, u.role, u.room_id, r.room_number, r.floor
     FROM users AS u
     LEFT JOIN rooms AS r ON r.id = u.room_id
     WHERE u.id = $1 AND u.is_active = TRUE`, [id]);
}
