import { describe, test, expect } from '@jest/globals';
import { residentError } from '../../public/staff-data.js';

const validResident = () => ({
  full_name: 'สมใจ ใจดี', email: 'resident@example.com',
  room_id: 1, password: 'a'.repeat(12),
});

describe('ตรวจข้อมูลผู้พักอาศัย', () => {
  test('ยอมรับข้อมูลสร้างบัญชีที่ถูกต้อง', () => {
    const input = validResident(); // Arrange
    const result = residentError(input, true); // Act
    expect(result).toBe(''); // Assert
  });

  test.each([
    ['ชื่อว่าง', { full_name: '' }],
    ['ชื่อเกิน 100 ตัว', { full_name: 'ก'.repeat(101) }],
    ['อีเมลไม่มี @', { email: 'invalid-email' }],
    ['อีเมลเกิน 255 ตัว', { email: 'a'.repeat(244) + '@example.com' }],
    ['รหัสห้องเป็น 0', { room_id: 0 }],
    ['รหัสห้องเป็นทศนิยม', { room_id: 1.5 }],
    ['รหัสห้องเกินค่าสูงสุด', { room_id: 2147483648 }],
    ['รหัสผ่านมีเพียง 11 ตัว', { password: 'a'.repeat(11) }],
    ['รหัสผ่านเกิน 72 bytes', { password: 'a'.repeat(73) }],
    ['รหัสผ่านภาษาไทย 75 bytes', { password: 'ก'.repeat(25) }],
  ])('ปฏิเสธ%s', (_label, changes) => {
    expect(residentError({ ...validResident(), ...changes }, true)).not.toBe('');
  });

  test.each([
    ['ชื่อยาว 100 ตัว', { full_name: 'ก'.repeat(100) }],
    ['อีเมลยาว 255 ตัว', { email: 'a'.repeat(243) + '@example.com' }],
    ['รหัสห้องสูงสุด', { room_id: 2147483647 }],
    ['รหัสผ่าน 12 ตัว', { password: 'a'.repeat(12) }],
    ['รหัสผ่าน 72 bytes', { password: 'a'.repeat(72) }],
    ['รหัสผ่านภาษาไทย 72 bytes', { password: 'ก'.repeat(24) }],
  ])('ยอมรับค่าขอบเขต: %s', (_label, changes) => {
    expect(residentError({ ...validResident(), ...changes }, true)).toBe('');
  });

  test('แก้ไขข้อมูลบัญชีเดิมโดยไม่ต้องส่งรหัสผ่านใหม่', () => {
    const { password, ...input } = validResident();
    expect(residentError(input, false)).toBe('');
  });
});
