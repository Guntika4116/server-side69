import { findActiveProfile } from '../models/authModel.js';

export async function requireAuth(req, res, next) {
  if (!req.session.userId) {
    return res.status(401).json({
      message: 'กรุณาเข้าสู่ระบบ',
    });
  }

  const result = await findActiveProfile(req.session.userId);

  if (result.rows.length === 0) {
    return res.status(401).json({
      message: 'บัญชีนี้ไม่สามารถใช้งานได้',
    });
  }

  req.user = result.rows[0];
  next();
}

export function requireAdmin(req, res, next) {
  if (req.user.role !== 'ADMIN') {
    return res.status(403).json({
      message: 'เฉพาะเจ้าหน้าที่เท่านั้น',
    });
  }

  next();
}
