import * as roomsModel from '../models/roomsModel.js';

export async function createRoom(req, res, next) {
  const { room_number, floor } = req.body ?? {};

  if (
    typeof room_number !== 'string' ||
    room_number.trim().length === 0 ||
    room_number.trim().length > 20
  ) {
    return res.status(400).json({
      message: 'เลขห้องต้องเป็นข้อความยาว 1–20 ตัวอักษร',
    });
  }

  if (
    !Number.isInteger(floor) ||
    floor < 1 ||
    floor > 2147483647
  ) {
    return res.status(400).json({
      message: 'ชั้นต้องเป็นจำนวนเต็มตั้งแต่ 1 ถึง 2147483647',
    });
  }

  try {
    const result = await roomsModel.create(room_number.trim(), floor);

    return res.status(201).json({
      message: 'เพิ่มห้องสำเร็จ',
      room: result.rows[0],
    });
  } catch (error) {
    if (
      error.code === '23505' &&
      error.constraint === 'rooms_room_number_key'
    ) {
      return res.status(409).json({
        message: 'เลขห้องนี้มีอยู่แล้ว',
      });
    }

    next(error);
  }
}

export async function listRooms(req, res) {
  const result = await roomsModel.list();

  res.status(200).json({
    rooms: result.rows,
  });
}

export async function updateRoom(req, res, next) {
  const id = Number(req.params.id);
  const { room_number, floor } = req.body ?? {};

  if (!Number.isInteger(id) || id < 1 || id > 2147483647) {
    return res.status(400).json({
      message: 'รหัสห้องไม่ถูกต้อง',
    });
  }

  if (
    typeof room_number !== 'string' ||
    room_number.trim().length === 0 ||
    room_number.trim().length > 20
  ) {
    return res.status(400).json({
      message: 'เลขห้องต้องเป็นข้อความยาว 1–20 ตัวอักษร',
    });
  }

  if (
    !Number.isInteger(floor) ||
    floor < 1 ||
    floor > 2147483647
  ) {
    return res.status(400).json({
      message: 'ชั้นต้องเป็นจำนวนเต็มตั้งแต่ 1 ถึง 2147483647',
    });
  }

  try {
    const result = await roomsModel.update(room_number.trim(), floor, id);

    if (result.rowCount === 0) {
      return res.status(404).json({
        message: 'ไม่พบห้องที่ต้องการแก้ไข',
      });
    }

    return res.status(200).json({
      message: 'แก้ไขห้องสำเร็จ',
      room: result.rows[0],
    });
  } catch (error) {
    if (
      error.code === '23505' &&
      error.constraint === 'rooms_room_number_key'
    ) {
      return res.status(409).json({
        message: 'เลขห้องนี้มีอยู่แล้ว',
      });
    }

    next(error);
  }
}

export async function deleteRoom(req, res, next) {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id < 1 || id > 2147483647) {
    return res.status(400).json({
      message: 'รหัสห้องไม่ถูกต้อง',
    });
  }

  try {
    const result = await roomsModel.remove(id);

    if (result.rowCount === 0) {
      return res.status(404).json({
        message: 'ไม่พบห้องที่ต้องการลบ',
      });
    }

    return res.status(204).send();
  } catch (error) {
    if (error.code === '23503') {
      return res.status(409).json({
        message: 'ลบห้องไม่ได้ เพราะมีผู้ใช้หรือพัสดุอ้างอิงอยู่',
      });
    }

    next(error);
  }
}
