import * as authModel from '../models/authModel.js';
import bcrypt from 'bcryptjs';

export async function login(req, res, next) {
  const { email, password } = req.body ?? {};

  if (
    typeof email !== 'string' ||
    typeof password !== 'string' ||
    !email.trim() ||
    !password ||
    Buffer.byteLength(password, 'utf8') > 72
  ) {
    return res.status(400).json({
      message: 'กรุณาส่งอีเมลและรหัสผ่านให้ถูกต้อง',
    });
  }

  const result = await authModel.findByEmail(email.trim().toLowerCase());

  const user = result.rows[0];

  if (
    !user ||
    !user.is_active ||
    !(await bcrypt.compare(password, user.password_hash))
  ) {
    return res.status(401).json({
      message: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง หรือบัญชีถูกปิดใช้งาน',
    });
  }

  // เปลี่ยน Session ID หลังตรวจรหัสผ่านสำเร็จ
  req.session.regenerate((error) => {
    if (error) return next(error);

    req.session.userId = user.id;

    req.session.save((error) => {
      if (error) return next(error);

      res.status(200).json({
        message: 'เข้าสู่ระบบสำเร็จ',
        user: {
          id: user.id,
          full_name: user.full_name,
          email: user.email,
          role: user.role,
        },
      });
    });
  });
}

export async function me(req, res) {
  if (!req.session.userId) {
    return res.status(401).json({
      message: 'กรุณาเข้าสู่ระบบ',
    });
  }

  const result = await authModel.findActiveProfile(req.session.userId);

  const user = result.rows[0];

  if (!user) {
    return res.status(401).json({
      message: 'บัญชีนี้ไม่สามารถใช้งานได้',
    });
  }

  res.status(200).json({ user });
}

export function logout(req, res, next) {
  req.session.destroy((error) => {
    if (error) return next(error);

    res.clearCookie('dormbox.sid', {
      path: '/',
      httpOnly: true,
      sameSite: 'lax',
      secure: false,
    });

    res.status(200).json({
      message: 'ออกจากระบบสำเร็จ',
    });
  });
}
