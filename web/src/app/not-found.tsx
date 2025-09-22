export default function NotFound() {
  return (
    <div className="container py-12">
      <h1 className="text-2xl font-bold">ไม่พบหน้าที่ต้องการ</h1>
      <p className="mt-2 text-muted">หน้าที่นี้อาจถูกย้ายหรือไม่มีอยู่จริง</p>
      <a href="/" className="inline-block mt-6 rounded bg-primary text-primary-fg px-4 py-2">
        กลับหน้าหลัก
      </a>
    </div>
  );
}