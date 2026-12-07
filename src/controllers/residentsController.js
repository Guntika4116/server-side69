import * as residentsModel from '../models/residentsModel.js';
import bcrypt from 'bcryptjs';

export async function createResident(req, res, next) {
  const { full_name, email, password, room_id } = req.body ?? {};

  if (
    typeof full_name !== 'string' ||
    full_name.trim().length === 0 ||
    full_name.trim().length > 100
  ) {
    return res.status(400).json({
      message: 'ชื่อต้องยาว 1–100 ตัวอักษร',
    });
  }

  if (
    typeof email !== 'string' ||
    email.trim().length > 255 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  ) {
    return res.status(400).json({
      message: 'รูปแบบอีเมลไม่ถูกต้อง',
    });
  }

  if (
    typeof password !== 'string' ||
    password.length < 12 ||
    Buffer.byteLength(password, 'utf8') > 72
  ) {
    return res.status(400).json({
      message: 'รหัสผ่านต้องมีอย่างน้อย 12 ตัวอักษร และไม่เกิน 72 bytes',
    });
  }

  if (
    !Number.isInteger(room_id) ||
    room_id < 1 ||
    room_id > 2147483647
  ) {
    return res.status(400).json({
      message: 'รหัสห้องไม่ถูกต้อง',
    });
  }

  try {
    const passwordHash = await bcrypt.hash(password, 12);

    const result = await residentsModel.create(full_name.trim(),
        email.trim().toLowerCase(),
        passwordHash,
        room_id);

    return res.status(201).json({
      message: 'สร้างบัญชีผู้พักอาศัยสำเร็จ',
      resident: result.rows[0],
    });
  } catch (error) {
    if (
      error.code === '23505' &&
      error.constraint === 'users_email_key'
    ) {
      return res.status(409).json({
        message: 'อีเมลนี้มีบัญชีอยู่แล้ว',
      });
    }

    if (
      error.code === '23503' &&
      error.constraint === 'users_room_id_fkey'
    ) {
      return res.status(400).json({
        message: 'ไม่พบห้องที่ระบุ',
      });
    }

    next(error);
  }
}

export async function listResidents(req, res) {
  const search = req.query.search ?? '';

  if (typeof search !== 'string' || search.length > 100) {
    return res.status(400).json({
      message: 'คำค้นหาต้องเป็นข้อความไม่เกิน 100 ตัวอักษร',
    });
  }

  const keyword = search.trim();

  const result = await residentsModel.search(keyword, `%${keyword}%`);

  res.status(200).json({
    residents: result.rows,
  });
}

export async function updateResident(req, res, next) {
  const id = Number(req.params.id);
  const body = req.body;

  if (!Number.isInteger(id) || id < 1 || id > 2147483647) {
    return res.status(400).json({
      message: 'รหัสผู้พักอาศัยไม่ถูกต้อง',
    });
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return res.status(400).json({
      message: 'กรุณาส่งข้อมูลเป็น JSON object',
    });
  }

  const allowedFields = ['full_name', 'email', 'room_id', 'is_active'];
  const fields = Object.keys(body);

  if (
    fields.length === 0 ||
    fields.some((field) => !allowedFields.includes(field))
  ) {
    return res.status(400).json({
      message: 'ส่งได้เฉพาะ full_name, email, room_id และ is_active อย่างน้อยหนึ่งฟิลด์',
    });
  }

  const changes = {};

  for (const field of fields) {
    let value = body[field];

    if (field === 'full_name') {
      if (
        typeof value !== 'string' ||
        value.trim().length === 0 ||
        value.trim().length > 100
      ) {
        return res.status(400).json({
          message: 'ชื่อต้องยาว 1–100 ตัวอักษร',
        });
      }

      value = value.trim();
    }

    if (field === 'email') {
      if (
        typeof value !== 'string' ||
        value.trim().length > 255 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
      ) {
        return res.status(400).json({
          message: 'รูปแบบอีเมลไม่ถูกต้อง',
        });
      }

      value = value.trim().toLowerCase();
    }

    if (
      field === 'room_id' &&
      (!Number.isInteger(value) || value < 1 || value > 2147483647)
    ) {
      return res.status(400).json({
        message: 'รหัสห้องไม่ถูกต้อง',
      });
    }

    if (field === 'is_active' && typeof value !== 'boolean') {
      return res.status(400).json({
        message: 'is_active ต้องเป็น true หรือ false',
      });
    }

    changes[field] = value;
  }


  try {
    const result = await residentsModel.update(id, changes);

    if (result.rowCount === 0) {
      return res.status(404).json({
        message: 'ไม่พบผู้พักอาศัย',
      });
    }

    return res.status(200).json({
      message: 'แก้ไขผู้พักอาศัยสำเร็จ',
      resident: result.rows[0],
    });
  } catch (error) {
    if (
      error.code === '23505' &&
      error.constraint === 'users_email_key'
    ) {
      return res.status(409).json({
        message: 'อีเมลนี้มีบัญชีอยู่แล้ว',
      });
    }

    if (
      error.code === '23503' &&
      error.constraint === 'users_room_id_fkey'
    ) {
      return res.status(400).json({
        message: 'ไม่พบห้องที่ระบุ',
      });
    }

    next(error);
  }
}
