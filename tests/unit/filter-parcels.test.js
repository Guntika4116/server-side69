import { describe, test, expect } from '@jest/globals';
import { filterParcels } from '../../public/admin-data.js';

const parcels = [
  { id: 1, tracking_number: 'TH001', courier: 'Flash', recipient_name: 'สมใจ', room_number_at_receipt: '203', status: 'WAITING' },
  { id: 2, tracking_number: 'TH002', courier: 'Kerry', recipient_name: 'John', room_number_at_receipt: '301', status: 'PICKED_UP' },
  { id: 3, tracking_number: 'TH003', courier: 'Flash', recipient_name: 'สมใจ', room_number_at_receipt: '203', status: 'PICKED_UP' },
];

describe('กรองและค้นหาพัสดุ', () => {
  test.each([
    ['WAITING', [1]],
    ['PICKED_UP', [2, 3]],
    ['', [1, 2, 3]],
  ])('กรองสถานะ "%s"', (status, expectedIds) => {
    expect(filterParcels(parcels, status, '').map(p => p.id)).toEqual(expectedIds);
  });
  test.each([
    ['เลขพัสดุ', 'th002', [2]],
    ['บริษัทขนส่ง', '  FLASH  ', [1, 3]],
    ['ชื่อผู้รับ', 'สมใจ', [1, 3]],
    ['ห้องที่รับเข้า', '301', [2]],
  ])('ค้นด้วย%s', (_label, search, expectedIds) => {
    expect(filterParcels(parcels, '', search).map(p => p.id)).toEqual(expectedIds);
  });
  test('ใช้สถานะและคำค้นพร้อมกัน ต้องตรงทั้งสองเงื่อนไข', () => {
    expect(filterParcels(parcels, 'PICKED_UP', 'Flash')).toEqual([parcels[2]]);
  });
  test('คำค้นตรงแต่สถานะไม่ตรง คืนรายการว่าง', () => {
    expect(filterParcels(parcels, 'WAITING', 'Kerry')).toEqual([]);
  });
  test('รองรับไม่มีพัสดุ', () => {
    expect(filterParcels([], '', '')).toEqual([]);
  });
  test('ค้นไม่พบและฟิลด์เป็น null คืนรายการว่าง', () => {
    expect(filterParcels([{ status: 'WAITING', tracking_number: null }], '', 'unknown')).toEqual([]);
  });
});
