import { pool } from '../db.js';

export function create(roomNumber, floor) {
  return pool.query(`INSERT INTO rooms (room_number, floor)
       VALUES ($1, $2)
       RETURNING id, room_number, floor`, [roomNumber, floor]);
}

export function list() {
  return pool.query(`
    SELECT id, room_number, floor
    FROM rooms
    ORDER BY room_number
  `);
}

export function update(roomNumber, floor, id) {
  return pool.query(`UPDATE rooms
       SET room_number = $1, floor = $2
       WHERE id = $3
       RETURNING id, room_number, floor`, [roomNumber, floor, id]);
}

export function remove(id) {
  return pool.query('DELETE FROM rooms WHERE id = $1 RETURNING id', [id]);
}
