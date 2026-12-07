import { pages } from './pageConfig.js';
import * as authModel from '../models/authModel.js';
import * as roomsModel from '../models/roomsModel.js';
import * as residentsModel from '../models/residentsModel.js';
import * as parcelsModel from '../models/parcelsModel.js';

export const formatTime = value => value ? new Intl.DateTimeFormat('th-TH', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Bangkok',
}).format(new Date(value)) : '—';

export function renderPage(pageName) {
  const config = pages[pageName];
  return async (req, res) => {
    res.set('Cache-Control', 'no-store');
    let user = null;
    if (config.role) {
      if (!req.session.userId) return res.redirect('/');
      user = (await authModel.findActiveProfile(req.session.userId)).rows[0];
      if (!user) return res.redirect('/');
      if (user.role !== config.role) {
        return res.status(403).render('error', { title: 'ไม่มีสิทธิ์เข้าถึง', message: 'บัญชีนี้ไม่มีสิทธิ์เปิดหน้านี้' });
      }
    }
    let records = [];
    let record = null;
    let rooms = [];
    if (['parcel-detail', 'parcel-edit', 'my-parcel', 'resident-edit'].includes(pageName)) {
      const id = Number(req.query.id);
      if (!Number.isInteger(id) || id < 1 || id > 2147483647) {
        return res.status(400).render('error', { title: 'ข้อมูลไม่ถูกต้อง', message: 'รหัสรายการไม่ถูกต้อง' });
      }
      record = pageName === 'resident-edit'
        ? (await residentsModel.findById(id)).rows[0]
        : (await parcelsModel.findVisible(id, user.role, user.id)).rows[0];
      if (!record) return res.status(404).render('error', { title: 'ไม่พบข้อมูล', message: 'ไม่พบรายการที่ต้องการ' });
    }
    if (['resident-new', 'resident-edit'].includes(pageName)) rooms = (await roomsModel.list()).rows;
    if (pageName === 'rooms') records = (await roomsModel.list()).rows;
    if (pageName === 'residents') records = (await residentsModel.search('', '')).rows;
    if (['parcels', 'admin', 'my-parcels'].includes(pageName)) {
      const status = req.query.status ?? null;
      if (status !== null && !['WAITING', 'PICKED_UP'].includes(status)) {
        return res.status(400).render('error', { title: 'ข้อมูลไม่ถูกต้อง', message: 'สถานะต้องเป็น WAITING หรือ PICKED_UP' });
      }
      records = pageName === 'my-parcels'
        ? (await parcelsModel.listForResident(user.id, status)).rows
        : (await parcelsModel.list(status)).rows;
    }
    const activeNav = pageName.startsWith('parcel-') ? 'parcels'
      : pageName.startsWith('resident-') ? 'residents'
      : pageName === 'my-parcel' ? 'my-parcels' : pageName;
    res.render(pageName, { title: config.title, pageName, activeNav, user, records, record, rooms, formatTime });
  };
}
