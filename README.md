# DormBox

ระบบจัดการพัสดุหอพักด้วย Express, PostgreSQL และ EJS

## Vercel deployment

เว็บ: https://dormbox.vercel.app — โปรเจกต์ `kantika-jangtaisongs-projects/dormbox`

Deploy จากโฟลเดอร์นี้ด้วย `npx vercel deploy --prod --scope kantika-jangtaisongs-projects`
ไฟล์ `vercel.json` กำหนด Express, region Singapore และรวม EJS templates;
`.vercelignore` กันไฟล์ environment, tests และข้อมูลที่ไม่จำเป็นออกจาก deployment
ตั้ง `SESSION_SECRET` สำหรับ production บน Vercel แล้ว โดยแยกจากค่าบนเครื่อง

สถานะ: เปิดหน้า login และ static assets ได้ แต่ยังไม่เชื่อมต่อฐานข้อมูล
PostgreSQL ใน Docker บนเครื่องไม่สามารถเข้าถึงผ่าน localhost จาก Vercel ได้
ก่อนใช้งานจริง ต้องตั้งฐานข้อมูลคลาวด์และ environment variables, ย้าย schema/ข้อมูลตามต้องการ,
และเปลี่ยน session จาก MemoryStore เป็น persistent store พร้อม secure cookies สำหรับ HTTPS
health endpoint ปัจจุบันตรวจเฉพาะแอป ไม่ได้ตรวจการเชื่อมต่อฐานข้อมูล

## โครงสร้าง MVC

```text
src/
  server.js              เปิด HTTP server
  app.js                 ตั้งค่า Express, session, EJS และ mount routes
  db.js                  PostgreSQL connection pool
  routes/                กำหนด URL / HTTP method และ middleware
    web.js               เส้นทางหน้าเว็บ
    auth.js              API เข้าสู่ระบบและ session
    rooms.js
    residents.js
    parcels.js
  controllers/           ตรวจ input, เรียก model และตอบ JSON หรือ render EJS
    webController.js     โหลดข้อมูล/ตรวจสิทธิ์สำหรับหน้าเว็บ
    pageConfig.js        รายชื่อ template และสิทธิ์ที่อนุญาต
  models/                SQL และการเข้าถึงข้อมูล (ไม่รับ req/res)
  middleware/auth.js     ตรวจ session และสิทธิ์ API
  views/                 หน้า EJS
    partials/            ส่วนหัว เมนู ฟอนต์ และแถวตารางที่ใช้ร่วมกัน
public/                  CSS, JavaScript ฝั่ง browser และรูปภาพ
sql/                     สคริปต์สร้างตาราง
 tests/                  ชุดทดสอบ UI, EJS, HTTP และ database flows
```

หน้าเว็บ: Browser → web route → controller → model → PostgreSQL → controller → `res.render()` → EJS → HTML

API: Browser JavaScript → API route → middleware → controller → model → PostgreSQL → JSON

EJS แสดงชื่อบัญชี เมนูตามสิทธิ์ ตารางรายการ ข้อมูลบัญชี รายละเอียดพัสดุ และค่าเริ่มต้นของฟอร์มจากเซิร์ฟเวอร์ ส่วน JavaScript เดิมดูแลการค้นหา การแบ่งหน้า ฟอร์ม กล่องยืนยัน และการโหลดข้อมูลใหม่ผ่าน API การเปลี่ยนข้อมูลยังผ่าน API และตรวจสิทธิ์ทุกครั้ง

URL เดิม เช่น `/admin.html` และ `/parcel-detail.html?id=1` ยังใช้งานได้ และมี URL ไม่มีนามสกุล เช่น `/admin` ให้ใช้ด้วย ไฟล์ HTML ถูกย้ายจาก public เป็น EJS ใน views แล้ว ไม่สามารถเปิด template โดยตรงผ่าน static server ได้

## เริ่มใช้งาน

```sh
npm install
npm run dev
```

ต้องมี PostgreSQL และตัวแปรใน `.env`: `DB_HOST`, `DB_PORT`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `SESSION_SECRET` ใช้ `PORT` ได้หากต้องการเปลี่ยนจาก 3000

ตรวจฐานข้อมูลด้วย `npm run db:check` หากเป็นฐานข้อมูลใหม่ ให้ใช้สคริปต์ใน `sql/` ตามลำดับ และสร้างเจ้าหน้าที่ด้วย `npm run admin:create` หลังตั้ง `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`

## ทดสอบ

```sh
npm test
npm run test:staff-flow
npm run test:parcels-flow
```

- `npm test`: ทดสอบพฤติกรรมหน้าเว็บและ EJS รวมถึง HTTP login/logout, session cookie, การตรวจสิทธิ์ และการ escape ข้อมูล โดยจำลองฐานข้อมูล ชุด HTTP ต้องเปิดพอร์ต localhost ได้
- `test:staff-flow`: ทดสอบ routes/controllers/models กับ PostgreSQL โดยสร้างตารางชั่วคราวและ rollback
- `test:parcels-flow`: ต้องมี schema และบัญชีเจ้าหน้าที่/ผู้พักอาศัยที่ใช้งานได้ ใช้ตารางพัสดุชั่วคราวและ rollback

ยังใช้ Node.js Test Runner; การย้ายเป็น Jest ไม่อยู่ในการเปลี่ยน MVC/EJS ครั้งนี้
