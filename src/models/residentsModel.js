import { pool } from '../db.js';

export function create(fullName, email, passwordHash, roomId) {
  return pool.query(`INSERT INTO users (
         full_name, email, password_hash, role, room_id
       )
       VALUES ($1, $2, $3, 'RESIDENT', $4)
       RETURNING id, full_name, email, role, room_id, is_active`, [fullName, email, passwordHash, roomId]);
}

export function search(keyword, pattern) {
  return pool.query(`SELECT
       u.id,
       u.full_name,
       u.email,
       u.room_id,
       r.room_number,
       u.is_active
     FROM users AS u
     JOIN rooms AS r ON r.id = u.room_id
     WHERE u.role = 'RESIDENT'
       AND (
         $1 = ''
         OR u.full_name ILIKE $2
         OR u.email ILIKE $2
         OR r.room_number ILIKE $2
       )
     ORDER BY r.room_number, u.full_name, u.id`, [keyword, pattern]);
}

export function update(id, changes) {
  const fields = Object.keys(changes);
  if (!fields.length || fields.some(field => !['full_name', 'email', 'room_id', 'is_active'].includes(field))) {
    throw new Error('Invalid update fields');
  }
  const values = fields.map(field => changes[field]);
  const updates = fields.map((field, index) => `${field} = $${index + 1}`);
  values.push(id);
  return pool.query(`UPDATE users
       SET ${updates.join(', ')}
       WHERE id = $${values.length} AND role = 'RESIDENT'
       RETURNING id, full_name, email, role, room_id, is_active`, values);
}

export function findById(id) {
  return pool.query(`SELECT id, full_name, email, room_id, is_active
    FROM users WHERE id = $1 AND role = 'RESIDENT'`, [id]);
}
