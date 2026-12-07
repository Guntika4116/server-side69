import { describe, test, expect } from '@jest/globals';
import { roomError } from '../../public/staff-data.js';

describe('ตรวจข้อมูลห้องพัก', () => {
  test('ยอมรับข้อมูลห้องที่ถูกต้อง', () => {
    // Arrange: เตรียมข้อมูล
    const room = { room_number: '203', floor: 2 };

    // Act: เรียกฟังก์ชัน
    const result = roomError(room);

    // Assert: ตรวจผล — ข้อความว่างหมายถึงไม่มี error
    expect(result).toBe('');
  });

  test('ปฏิเสธเลขห้องว่าง', () => {
    expect(
      roomError({ room_number: '', floor: 2 })
    ).toBe('เลขห้องต้องยาว 1–20 ตัวอักษร');
  });

  test('ปฏิเสธชั้น 0 ซึ่งต่ำกว่าค่าขั้นต่ำ', () => {
    expect(
      roomError({ room_number: '203', floor: 0 })
    ).not.toBe('');
  });

  test('ยอมรับชั้น 1 ซึ่งเป็นค่าขั้นต่ำ', () => {
    expect(
      roomError({ room_number: '203', floor: 1 })
    ).toBe('');
  });

  test('ปฏิเสธชั้นที่เป็นทศนิยม', () => {
    expect(
      roomError({ room_number: '203', floor: 1.5 })
    ).not.toBe('');
  });
});