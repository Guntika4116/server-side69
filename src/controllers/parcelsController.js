import * as parcelsModel from '../models/parcelsModel.js';

export function validateStatus(req, res, next) {
  const status = req.query.status;

  if (
    status !== undefined &&
    !['WAITING', 'PICKED_UP'].includes(status)
  ) {
    return res.status(400).json({
      message: 'สถานะต้องเป็น WAITING หรือ PICKED_UP',
    });
  }

  req.parcelStatus = status ?? null;
  next();
}

export async function listParcels(req, res) {
  const result = await parcelsModel.list(req.parcelStatus);

  res.status(200).json({
    parcels: result.rows,
  });
}

export async function listMyParcels(req, res) {
  if (req.user.role !== 'RESIDENT') {
    return res.status(403).json({
      message: 'เฉพาะผู้พักอาศัยเท่านั้น',
    });
  }

  const result = await parcelsModel.listForResident(req.user.id, req.parcelStatus);

  res.status(200).json({
    parcels: result.rows,
  });
}

export async function createParcel(req, res, next) {
  const { tracking_number, courier, recipient_id, note } = req.body ?? {};

  if (
    typeof tracking_number !== 'string' ||
    tracking_number.trim().length === 0 ||
    tracking_number.trim().length > 100
  ) {
    return res.status(400).json({
      message: 'เลขพัสดุต้องยาว 1–100 ตัวอักษร',
    });
  }

  if (
    typeof courier !== 'string' ||
    courier.trim().length === 0 ||
    courier.trim().length > 50
  ) {
    return res.status(400).json({
      message: 'ชื่อบริษัทขนส่งต้องยาว 1–50 ตัวอักษร',
    });
  }

  if (
    !Number.isInteger(recipient_id) ||
    recipient_id < 1 ||
    recipient_id > 2147483647
  ) {
    return res.status(400).json({
      message: 'รหัสผู้รับไม่ถูกต้อง',
    });
  }

  if (
    note !== undefined &&
    (typeof note !== 'string' || note.length > 1000)
  ) {
    return res.status(400).json({
      message: 'หมายเหตุต้องเป็นข้อความไม่เกิน 1000 ตัวอักษร',
    });
  }

  try {
    const result = await parcelsModel.create(tracking_number.trim(),
        courier.trim(),
        recipient_id,
        req.user.id,
        note?.trim() || null);

    if (result.rowCount === 0) {
      return res.status(400).json({
        message: 'ไม่พบผู้พักอาศัยที่ใช้งานได้และมีห้องพัก',
      });
    }

    return res.status(201).json({
      message: 'บันทึกพัสดุสำเร็จ',
      parcel: result.rows[0],
    });
  } catch (error) {
    if (
      error.code === '23505' &&
      error.constraint === 'parcels_tracking_number_key'
    ) {
      return res.status(409).json({
        message: 'เลขพัสดุนี้ถูกบันทึกแล้ว',
      });
    }

    next(error);
  }
}

export async function pickupParcel(req, res) {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id < 1 || id > 2147483647) {
    return res.status(400).json({
      message: 'รหัสพัสดุไม่ถูกต้อง',
    });
  }

  const result = await parcelsModel.pickup(req.user.id, id);

  if (result.rowCount > 0) {
    return res.status(200).json({
      message: 'ยืนยันรับพัสดุสำเร็จ',
      parcel: result.rows[0],
    });
  }

  const existing = await parcelsModel.exists(id);

  if (existing.rowCount === 0) {
    return res.status(404).json({
      message: 'ไม่พบพัสดุ',
    });
  }

  return res.status(409).json({
    message: 'พัสดุนี้รับไปแล้ว ไม่สามารถยืนยันซ้ำได้',
  });
}

export async function getParcel(req, res) {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id < 1 || id > 2147483647) {
    return res.status(400).json({
      message: 'รหัสพัสดุไม่ถูกต้อง',
    });
  }

  const result = await parcelsModel.findVisible(id, req.user.role, req.user.id);

  if (result.rowCount === 0) {
    return res.status(404).json({
      message: 'ไม่พบพัสดุ',
    });
  }

  res.status(200).json({
    parcel: result.rows[0],
  });
}

export async function updateParcel(req, res, next) {
  const id = Number(req.params.id);
  const body = req.body;

  if (!Number.isInteger(id) || id < 1 || id > 2147483647) {
    return res.status(400).json({
      message: 'รหัสพัสดุไม่ถูกต้อง',
    });
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return res.status(400).json({
      message: 'กรุณาส่งข้อมูลเป็น JSON object',
    });
  }

  const allowedFields = ['tracking_number', 'courier', 'note'];
  const fields = Object.keys(body);

  if (
    fields.length === 0 ||
    fields.some((field) => !allowedFields.includes(field))
  ) {
    return res.status(400).json({
      message: 'ส่งได้เฉพาะ tracking_number, courier และ note อย่างน้อยหนึ่งฟิลด์',
    });
  }

  const limits = {
    tracking_number: 100,
    courier: 50,
    note: 1000,
  };

  const changes = {};

  for (const field of fields) {
    const value = body[field];

    if (
      typeof value !== 'string' ||
      value.trim().length > limits[field] ||
      (field !== 'note' && value.trim().length === 0)
    ) {
      return res.status(400).json({
        message: `ข้อมูล ${field} ไม่ถูกต้อง หรือยาวเกิน ${limits[field]} ตัวอักษร`,
      });
    }

    changes[field] = field === 'note' ? value.trim() || null : value.trim();
  }


  try {
    const result = await parcelsModel.update(id, changes);

    if (result.rowCount > 0) {
      return res.status(200).json({
        message: 'แก้ไขพัสดุสำเร็จ',
        parcel: result.rows[0],
      });
    }

    const existing = await parcelsModel.exists(id);

    if (existing.rowCount === 0) {
      return res.status(404).json({
        message: 'ไม่พบพัสดุ',
      });
    }

    return res.status(409).json({
      message: 'พัสดุที่รับแล้วไม่สามารถแก้ไขได้',
    });
  } catch (error) {
    if (
      error.code === '23505' &&
      error.constraint === 'parcels_tracking_number_key'
    ) {
      return res.status(409).json({
        message: 'เลขพัสดุนี้ถูกบันทึกแล้ว',
      });
    }

    next(error);
  }
}
