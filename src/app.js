import express from 'express';
import session from 'express-session';
import authRouter from './routes/auth.js';
import roomsRouter from './routes/rooms.js';
import residentsRouter from './routes/residents.js';
import parcelsRouter from './routes/parcels.js';
import webRouter from './routes/web.js';
import { fileURLToPath } from 'node:url';

const app = express();
app.set('view engine', 'ejs');
app.set('views', fileURLToPath(new URL('./views', import.meta.url)));
app.disable('x-powered-by');


// อ่านข้อมูล JSON ที่ส่งมากับ request
app.use(express.json());
if (!process.env.SESSION_SECRET) {
  throw new Error('กรุณากำหนด SESSION_SECRET ใน .env');
}

app.use(session({
  name: 'dormbox.sid',
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: false, // สำหรับ localhost ที่ใช้ HTTP ในขั้นนี้
    maxAge: 1000 * 60 * 60 * 8,
  },
}));

app.use('/api/v1/auth', authRouter);
app.use('/api/v1/rooms', roomsRouter);
app.use('/api/v1/residents', residentsRouter);
app.use('/api/v1/parcels', parcelsRouter);

app.use('/', webRouter);

// Static assets only; HTML is rendered by web controllers.
app.use(express.static(fileURLToPath(new URL('../public', import.meta.url))));

// API สำหรับตรวจสอบว่าแอปตอบคำขอได้
app.get('/api/v1/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    message: 'DormBox API is ready',
  });
});

// คำขอที่ไม่ตรงกับ route ด้านบน
app.use((req, res) => {
  res.status(404).json({
    message: 'ไม่พบเส้นทางที่ร้องขอ',
  });
});
app.use((error, req, res, next) => {
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({
      message: 'รูปแบบ JSON ไม่ถูกต้อง',
    });
  }

  console.error(error.message);

  if (!req.path.startsWith('/api/')) {
    return res.status(500).render('error', { title: 'ระบบขัดข้อง', message: 'กรุณาลองใหม่อีกครั้ง' });
  }

  res.status(500).json({
    message: 'เกิดข้อผิดพลาดภายในระบบ',
  });
});

export default app;
