import { describe, test, expect } from '@jest/globals';
import { filterResidents } from '../../public/staff-data.js';

const residents = [
  { id: 1, full_name: 'สมใจ ใจดี', email: 'somjai@example.com', room_number: '203' },
  { id: 2, full_name: 'John Smith', email: 'john@example.com', room_number: '301' },
];

describe('ค้นหาผู้พักอาศัย', () => {
  test.each([
    ['ชื่อภาษาไทย', 'สมใจ', 1],
    ['อีเมลโดยไม่สนตัวพิมพ์', 'JOHN@EXAMPLE.COM', 2],
    ['เลขห้อง', '203', 1],
    ['คำค้นที่มีช่องว่างรอบข้าง', '  john  ', 2],
  ])('ค้นด้วย%s', (_label, query, expectedId) => {
    const result = filterResidents(residents, query);
    expect(result.map(person => person.id)).toEqual([expectedId]);
  });
  test('ไม่พบคำค้น คืนรายการว่าง', () => {
    expect(filterResidents(residents, 'ไม่มีชื่อนี้')).toEqual([]);
  });
  test('คำค้นว่าง แสดงผู้พักอาศัยทุกคน', () => {
    expect(filterResidents(residents, '   ')).toEqual(residents);
  });
  test('รองรับรายการว่าง', () => {
    expect(filterResidents([], '203')).toEqual([]);
  });
  test('ข้อมูลห้องเป็น null ไม่ทำให้ค้นหาล้มเหลว', () => {
    expect(filterResidents([{ full_name: 'Test', email: null, room_number: null }], '203')).toEqual([]);
  });
});
