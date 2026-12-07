# DormBox — ผลทดสอบ Browser E2E รอบ 261118B

ทดสอบจริงตาม [browser-e2e-test-cases.md](../../browser-e2e-test-cases.md) วันที่ 18 พฤศจิกายน 2026 เวลาประมาณ 14:58–15:05 น. (Asia/Bangkok) โดย Codex ผ่าน Playwright MCP

| ทั้งหมด | Pass | Fail | Blocked | Not Run |
|---:|---:|---:|---:|---:|
| 23 | 23 | 0 | 0 | 0 |

## สภาพแวดล้อมและวิธีทดสอบ

- http://localhost:3000, Chrome 153.0.8010.48 แบบ headed, macOS 26.2 (25C56)
- ตรวจ launch command ของ Chrome พบ --remote-debugging-pipe และไม่มี --headless; ใช้ Playwright MCP browser_run_code_unsafe ควบคุมหน้าเว็บจริง
- npm run db:check เชื่อมต่อ PostgreSQL สำเร็จ; ไม่ reset ฐานข้อมูลหรือ Docker volume
- ใช้ session เจ้าหน้าที่ใน context หลัก และ A ใน non-persistent isolated BrowserContext (เทียบเท่า Incognito); สองแท็บของ A ใช้ context เดียวกัน
- การเขียนข้อมูลทั้งหมดทำผ่านฟอร์มและปุ่มบนเว็บ; ตรวจฐานข้อมูลท้ายรอบแบบอ่านอย่างเดียว
- ตรวจ request/status ผ่าน Playwright response events และ cookie flags ผ่าน BrowserContext API แทนการคลิก DevTools; Offline และลบ cookie ผ่าน Context API
- ภาพเป็น screenshot จากเบราว์เซอร์จริง ปิดบังช่องรหัสผ่านด้วยสีชมพู ไม่บันทึกรหัสผ่านหรือค่า session cookie ในรายงาน

## ข้อมูลทดสอบ

| รายการ | ค่า | ID |
|---|---|---:|
| R1 | T-261118B-01 ชั้น 9 | 8 |
| R2 | T-261118B-02 ชั้น 9 | 9 |
| R-DELETE | T-261118B-DEL (ลบแล้ว) | 10 |
| A | e2e.a.261118b@example.test | 6 |
| B | e2e.b.261118b@example.test | 7 |
| P1 | E2E-261118B-001 | 7 |
| P2 | E2E-261118B-002 | 8 |

## ผลจริงรายเคส

### AUTH-01 — Pass

เปิด /admin.html และ /my-parcels.html ขณะยังไม่ล็อกอิน ทั้งคู่ redirect ไป / ไม่มีข้อมูลส่วนตัว

หลักฐาน: [AUTH-01-admin](AUTH-01-admin.png) · [AUTH-01-resident](AUTH-01-resident.png)

### AUTH-02 — Pass

รหัสผ่านผิดตอบ 401 แสดงข้อความอีเมล/รหัสผ่านไม่ถูกต้องหรือบัญชีปิด และลองล็อกอินใหม่ได้

หลักฐาน: [AUTH-02](AUTH-02.png)

### AUTH-03 — Pass

ล็อกอินตอบ 200 ไป /admin.html; Refresh และเปิดเมนูห้องได้ พบ dormbox.sid: HttpOnly=true, SameSite=Lax, Secure=false, expires=1795017600.633319 (18 พ.ย. 2026 23:00 Asia/Bangkok)

หลักฐาน: [AUTH-03](AUTH-03.png)

### ROOM-01 — Pass

สร้าง R1/R2/R-DELETE ตอบ 201 ทั้งหมด ชั้น 9; Refresh และค้นหาพบทั้งสามห้อง IDs 8/9/10

หลักฐาน: [ROOM-01-01](ROOM-01-01.png) · [ROOM-01-02](ROOM-01-02.png) · [ROOM-01-DEL](ROOM-01-DEL.png)

### ROOM-02 — Pass

เลขห้องซ้ำตอบ 409; ชั้น 0 ถูก browser min validation และ 1.5 ถูก step validation ปฏิเสธ ไม่มีห้อง INVALID เพิ่ม

หลักฐาน: [ROOM-02-duplicate](ROOM-02-duplicate.png) · [ROOM-02-floor-0](ROOM-02-floor-0.png) · [ROOM-02-floor-1.5](ROOM-02-floor-1.5.png)

### ROOM-03 — Pass

R-DELETE เปลี่ยนชั้นเป็น 10 หลัง Refresh; ยกเลิกลบแล้วยังอยู่ ยืนยันลบตอบ 204 และค้นไม่พบหลัง Refresh

หลักฐาน: [ROOM-03-deleted](ROOM-03-deleted.png) · [ROOM-03-edited](ROOM-03-edited.png)

### RES-01 — Pass

อีเมล invalid ถูก browser ปฏิเสธ; รหัสผ่าน ASCII 11 ตัวถูก minlength=12 ปฏิเสธ ก่อนสร้างจริงใน RES-02

หลักฐาน: [RES-01-email](RES-01-email.png) · [RES-01-password](RES-01-password.png)

### RES-02 — Pass

สร้าง A/B ได้ 201 IDs 6/7; อีเมล A ซ้ำตอบ 409; ค้นด้วยชื่อ อีเมล และห้องพบ A หลัง Refresh ระบบเก็บอีเมลเป็นตัวพิมพ์เล็ก

หลักฐาน: [RES-02-duplicate](RES-02-duplicate.png) · [RES-02-search-1](RES-02-search-1.png) · [RES-02-search-2](RES-02-search-2.png) · [RES-02-search-3](RES-02-search-3.png)

### PAR-01 — Pass

สร้าง P1/P2 ได้ 201 IDs 7/8; เปิดใหม่และ Refresh แล้วยังรอรับ ผู้รับ ห้อง Flash/Kerry และหมายเหตุ E2E note ถูกต้อง

หลักฐาน: [PAR-01-A](PAR-01-A.png) · [PAR-01-B](PAR-01-B.png)

### PAR-02 — Pass

เลขพัสดุเป็นช่องว่างถูก JavaScript ปฏิเสธ: กรุณากรอกเลขพัสดุและบริษัทขนส่ง; เลข P1 ซ้ำตอบ 409 ไม่มีรายการซ้ำ

หลักฐาน: [PAR-02-blank](PAR-02-blank.png) · [PAR-02-duplicate](PAR-02-duplicate.png)

### PAR-03 — Pass

ค้น P1 พบเฉพาะ P1; กรองรับแล้วไม่พบ; ภาพรวมแสดงรอรับ 4 รับแล้ว 1 รวมข้อมูลเดิมในระบบ

หลักฐาน: [PAR-03-dashboard](PAR-03-dashboard.png) · [PAR-03-filter](PAR-03-filter.png) · [PAR-03-search](PAR-03-search.png)

### PAR-04 — Pass

หลังแก้ไขและ Refresh พบ Flash Express / E2E updated ยังรอรับ เลขพัสดุและผู้รับเดิม

หลักฐาน: [PAR-04](PAR-04.png)

### RES-03 — Pass

A เปลี่ยนไป R2; P1 ยังแสดงห้อง ณ วันที่รับเข้าเป็น R1

หลักฐาน: [RES-03-parcel](RES-03-parcel.png) · [RES-03-resident](RES-03-resident.png)

### ROOM-04 — Pass

ลบ R1/R2 ตอบ 409 พร้อมข้อความมีผู้ใช้หรือพัสดุอ้างอิง ทั้งสองห้องยังอยู่หลัง Refresh

หลักฐาน: [ROOM-04-01](ROOM-04-01.png) · [ROOM-04-02](ROOM-04-02.png)

### AUTH-04 — Pass

ล็อกอิน A ใน isolated BrowserContext เห็น P1 ไม่เห็น P2; หน้าบัญชีหลัง Refresh แสดงชื่อ อีเมล A และห้อง R2

หลักฐาน: [AUTH-04-account](AUTH-04-account.png) · [AUTH-04-parcels](AUTH-04-parcels.png)

### AUTH-05 — Pass

พัสดุ A ตอบ 200; พัสดุ B ตอบ 404 ไม่เปิดเผยรายละเอียด; /admin.html, /rooms.html, /parcel-edit.html?id=7 ตอบ 403 ทั้งหมด

หลักฐาน: [AUTH-05-1](AUTH-05-1.png) · [AUTH-05-2](AUTH-05-2.png) · [AUTH-05-3](AUTH-05-3.png) · [AUTH-05-4](AUTH-05-4.png) · [AUTH-05-5](AUTH-05-5.png)

### AUTH-06 — Pass

ยกเลิกปิดบัญชีแล้ว A ยังเข้าได้; ยืนยันปิดแล้ว Refresh กลับ / และล็อกอินได้ 401; เปิดบัญชีใหม่ล็อกอินได้ ประวัติ P1 อยู่ครบ

หลักฐาน: [AUTH-06-canceled](AUTH-06-canceled.png) · [AUTH-06-disabled](AUTH-06-disabled.png) · [AUTH-06-restored](AUTH-06-restored.png)

### PAR-05 — Pass

ยกเลิกรับออกแล้วยังรอรับ; ยืนยันแล้วรับแล้ว เวลา 18 พ.ย. 2569 15:03 มีเจ้าหน้าที่ผู้ยืนยัน; ปุ่มแก้ไข/รับออกไม่แสดง; ภาพรวมรอรับ 4→3 รับแล้ว 1→2

หลักฐาน: [PAR-05-canceled](PAR-05-canceled.png) · [PAR-05-dashboard](PAR-05-dashboard.png) · [PAR-05-picked](PAR-05-picked.png)

### PAR-06 — Pass

เปิด URL แก้ไขโดยตรงแล้วปุ่มบันทึก disabled พร้อมข้อความห้ามแก้ไข; A โหลดใหม่ กรองรับแล้ว และเปิด P1 พบเวลารับออกและ E2E updated

หลักฐาน: [PAR-06-disabled](PAR-06-disabled.png) · [PAR-06-resident](PAR-06-resident.png)

### AUTH-07 — Pass

Logout ลบ dormbox.sid; อีกแท็บใน context เดียวกัน Refresh กลับ /; Back แล้ว Refresh และเปิด /my-account.html ใหม่กลับ / เช่นกัน

หลักฐาน: [AUTH-07-back](AUTH-07-back.png) · [AUTH-07-logout](AUTH-07-logout.png) · [AUTH-07-second-tab](AUTH-07-second-tab.png)

### AUTH-08 — Pass

ลบเฉพาะ dormbox.sid แล้ว Refresh กลับ /; ตรวจจากเจ้าหน้าที่ว่าบัญชี A และ P1 ยังคงอยู่

หลักฐาน: [AUTH-08](AUTH-08.png)

### ERR-01 — Pass

id=abc ตอบ 400; id=2147483647 ตอบ 404 และตรวจฐานข้อมูลว่าจำนวน 0; หน้า error ไม่แสดง stack trace/SQL/ข้อมูลลับ

หลักฐาน: [ERR-01-2147483647](ERR-01-2147483647.png) · [ERR-01-abc](ERR-01-abc.png)

### ERR-02 — Pass

Offline แล้วกดโหลดใหม่พบ “เชื่อมต่อไม่ได้ กรุณาลองโหลดใหม่” ปุ่มยังใช้งานได้; คืนออนไลน์แล้วโหลดรายการสำเร็จ

หลักฐาน: [ERR-02-offline](ERR-02-offline.png) · [ERR-02-online](ERR-02-online.png)

## หลักฐานประกอบและข้อจำกัด

- [ผลที่อ่านได้จริง, HTTP status, cookie flags และ environment](results.json)
- [ตรวจฐานข้อมูลหลังทดสอบ](database-check.json): มีห้องทดสอบเหลือ 2 ห้อง ผู้พัก 2 บัญชี พัสดุ 2 รายการ ไม่มีรายการ INVALID/ซ้ำ; ยอดทั้งหมดรอรับ 3 รับแล้ว 2
- ผ่านตาม 23 เคสนี้บน Chrome/localhost รอบนี้ ไม่ได้ครอบคลุม browser อื่นหรือ production HTTPS
- กรณี browser/JavaScript validation ที่ไม่ส่ง request ยืนยันเฉพาะ validation ฝั่งหน้าเว็บ ไม่ใช้เป็นหลักฐาน backend validation
- ระหว่าง automation มีการอ่านหน้ารายละเอียด P1 ก่อนโหลดข้อมูลเสร็จ จึงตรวจใหม่โดยรอ #loading หายและ Refresh ก่อนบันทึกผลสุดท้าย; ไม่ใช่ application failure
- การอ่าน response body หลัง redirect ไม่สำเร็จ จึงอ่าน ID จากลิงก์รายชื่อผู้พัก; การ Back หลัง logout เกิด redirect พร้อม reload จึงรอให้ redirect เสร็จและ Refresh อีกครั้ง ผลยังกลับหน้าเข้าสู่ระบบ
- Console มี HTTP errors ที่คาดไว้จากเคส 401/409/400/404 และ Offline; หน้า login เรียกตรวจ session ขณะยังไม่ล็อกอินได้ 401

## หลังทดสอบ

คืนเครือข่ายเป็นออนไลน์ ปิดบัญชีทดสอบ A/B และ logout ทั้งเจ้าหน้าที่กับผู้พักแล้ว ยืนยัน cookie ไม่เหลือทั้งสอง context ห้อง R1/R2 และพัสดุ P1/P2 คงไว้ตามเอกสาร; P1 รับแล้ว P2 รอรับ ไม่มีการลบประวัติ

หลักฐาน: [บัญชีปิดแล้ว](cleanup-disabled.png) · [เจ้าหน้าที่ออกจากระบบ](cleanup-logout.png)

ผู้ตรวจทาน: Codex (ตรวจหลักฐานอัตโนมัติและภาพตัวอย่าง); ยังไม่มีผู้ตรวจทานมนุษย์ลงนาม
