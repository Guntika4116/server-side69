import { pool } from '../db.js';

export function list(status) {
  return pool.query(`SELECT
       p.id,
       p.tracking_number,
       p.courier,
       p.recipient_id,
       u.full_name AS recipient_name,
       p.room_number_at_receipt,
       p.status,
       p.received_at,
       p.picked_up_at,
       p.note
     FROM parcels AS p
     JOIN users AS u ON u.id = p.recipient_id
     WHERE ($1::varchar IS NULL OR p.status = $1)
     ORDER BY p.received_at DESC, p.id DESC`, [status]);
}

export function listForResident(residentId, status) {
  return pool.query(`SELECT
       id,
       tracking_number,
       courier,
       room_number_at_receipt,
       status,
       received_at,
       picked_up_at,
       note
     FROM parcels
     WHERE recipient_id = $1
       AND ($2::varchar IS NULL OR status = $2)
     ORDER BY received_at DESC, id DESC`, [residentId, status]);
}

export function create(trackingNumber, courier, recipientId, receivedBy, note) {
  return pool.query(`INSERT INTO parcels (
         tracking_number,
         courier,
         recipient_id,
         room_id,
         room_number_at_receipt,
         received_by,
         note
       )
       SELECT $1, $2, u.id, r.id, r.room_number, $4, $5
       FROM users AS u
       JOIN rooms AS r ON r.id = u.room_id
       WHERE u.id = $3
         AND u.role = 'RESIDENT'
         AND u.is_active = TRUE
       RETURNING
         id, tracking_number, courier, recipient_id,
         room_id, room_number_at_receipt, status,
         received_at, received_by, note`, [trackingNumber, courier, recipientId, receivedBy, note]);
}

export function pickup(pickedUpBy, id) {
  return pool.query(`UPDATE parcels
     SET status = 'PICKED_UP',
         picked_up_at = NOW(),
         picked_up_by = $1
     WHERE id = $2 AND status = 'WAITING'
     RETURNING
       id, tracking_number, recipient_id,
       room_number_at_receipt, status,
       received_at, picked_up_at, picked_up_by`, [pickedUpBy, id]);
}

export function exists(id) {
  return pool.query('SELECT id FROM parcels WHERE id = $1', [id]);
}

export function findVisible(id, role, userId) {
  return pool.query(`SELECT
       p.id,
       p.tracking_number,
       p.courier,
       p.recipient_id,
       recipient.full_name AS recipient_name,
       p.room_number_at_receipt,
       p.status,
       p.note,
       p.received_at,
       p.picked_up_at,
       receiver.full_name AS received_by_name,
       dispatcher.full_name AS picked_up_by_name
     FROM parcels AS p
     JOIN users AS recipient ON recipient.id = p.recipient_id
     JOIN users AS receiver ON receiver.id = p.received_by
     LEFT JOIN users AS dispatcher ON dispatcher.id = p.picked_up_by
     WHERE p.id = $1
       AND ($2 = 'ADMIN' OR p.recipient_id = $3)`, [id, role, userId]);
}

export function update(id, changes) {
  const fields = Object.keys(changes);
  if (!fields.length || fields.some(field => !['tracking_number', 'courier', 'note'].includes(field))) {
    throw new Error('Invalid update fields');
  }
  const values = fields.map(field => changes[field]);
  const updates = fields.map((field, index) => `${field} = $${index + 1}`);
  values.push(id);
  return pool.query(`UPDATE parcels
       SET ${updates.join(', ')}
       WHERE id = $${values.length} AND status = 'WAITING'
       RETURNING
         id, tracking_number, courier, recipient_id,
         room_number_at_receipt, status, note`, values);
}
