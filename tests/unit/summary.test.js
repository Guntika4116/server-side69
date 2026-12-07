import { describe, test, expect } from '@jest/globals';
import { summarize } from '../../public/admin-data.js';

describe('นับสถานะพัสดุบนหน้าภาพรวม', () => {
  test('นับพัสดุรอรับและรับแล้วแยกกัน', () => {
    const parcels = [{ status: 'WAITING' }, { status: 'PICKED_UP' }, { status: 'WAITING' }];
    const result = summarize(parcels);
    expect(result).toEqual({ waiting: 2, collected: 1 });
  });
  test('ไม่มีพัสดุ ยอดทั้งสองเป็นศูนย์', () => {
    expect(summarize([])).toEqual({ waiting: 0, collected: 0 });
  });
  test('มีแต่พัสดุรอรับ', () => {
    expect(summarize([{ status: 'WAITING' }])).toEqual({ waiting: 1, collected: 0 });
  });
  test('มีแต่พัสดุรับแล้ว', () => {
    expect(summarize([{ status: 'PICKED_UP' }])).toEqual({ waiting: 0, collected: 1 });
  });
  test('ไม่รวมสถานะที่ไม่รู้จักในยอดรอรับหรือรับแล้ว', () => {
    expect(summarize([{ status: 'UNKNOWN' }])).toEqual({ waiting: 0, collected: 0 });
  });
});
