export function filterResidents(rows, query) {
  const term = query.trim().toLocaleLowerCase('th');
  return rows.filter(r => [r.full_name, r.email, r.room_number].some(v => String(v ?? '').toLocaleLowerCase('th').includes(term)));
}
export function filterRooms(rows, query) {
  const term = query.trim().toLocaleLowerCase('th');
  return rows.filter(r => [r.room_number, r.floor].some(v => String(v).toLocaleLowerCase('th').includes(term)));
}
export function residentError(body, isNew) {
  if (!body.full_name || body.full_name.length > 100) return 'กรุณากรอกชื่อไม่เกิน 100 ตัวอักษร';
  if (body.email.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email)) return 'กรุณากรอกอีเมลให้ถูกต้อง';
  if (!Number.isInteger(body.room_id) || body.room_id < 1 || body.room_id > 2147483647) return 'กรุณาเลือกห้องพัก';
  if (isNew && (body.password.length < 12 || new TextEncoder().encode(body.password).length > 72)) return 'รหัสผ่านต้องมีอย่างน้อย 12 ตัวอักษร และไม่เกิน 72 bytes';
  return '';
}
export function roomError(body) {
  if (!body.room_number || body.room_number.length > 20) return 'เลขห้องต้องยาว 1–20 ตัวอักษร';
  if (!Number.isInteger(body.floor) || body.floor < 1 || body.floor > 2147483647) return 'ชั้นต้องเป็นจำนวนเต็มตั้งแต่ 1 ถึง 2147483647';
  return '';
}
