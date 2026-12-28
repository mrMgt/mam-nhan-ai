# 🌱 Mầm Nhân Ái — Thư viện Văn học Dân gian Giáo dục Đạo đức Trẻ em

> **Sứ mệnh:** Gìn giữ giá trị văn hóa truyền thống Việt Nam và chuyển hóa thành công cụ giáo dục nhân cách, đạo đức gần gũi, dễ hiểu cho trẻ em từ **4 đến 10 tuổi**, đồng hành cùng phụ huynh và giáo viên.

---

## ✨ Điểm nổi bật của dự án

1. **Kho tư liệu 145 tác phẩm chọn lọc sạch sẽ, giàu tính nhân văn:**
   - **80 câu Ca dao & Tục ngữ** phân theo 5 phẩm chất đạo đức cốt lõi (**Nhân - Nghĩa - Lễ - Trí - Tín**).
   - **20 Truyện ngụ ngôn** ngắn gọn, súc tích kèm bài học nhẹ nhàng cho bé.
   - **15 Bài thơ & Thư thơ Bác Hồ** dành cho thiếu nhi.
   - **15 Bài thơ ca dân gian** giáo dục nếp sống đẹp.
   - **15 Bài học Phép tắc người con (Đệ Tử Quy)** tuyển lọc từ Tổng tựa và cả 7 chương (*Nhập tắc hiếu, Xuất tắc đễ, Cẩn, Tín, Phiếm ái chúng, Thân nhân, Học văn*), chú giải an toàn cho trẻ 4–10 tuổi (tham khảo [detuquy.com](https://detuquy.com/kinh-van/de-tu-quy-phep-tac-nguoi-con/)).
2. **Giao diện Web HTML tương tác trực quan (`index.html`):**
   - Chạy trực tiếp trên trình duyệt (mở file `index.html` hoặc qua GitHub Pages), không cần cài đặt phức tạp.
   - **2 chế độ sử dụng:** *Bé Khám Phá* (chữ to, nút Nghe Đọc tiếng Việt, Vườn Cây Nhân Ái, Trò chơi Đố Vui) và *Phụ huynh / Giáo viên* (gợi ý trò chuyện, chú thích từ khó, xuất Markdown & in phiếu học tập).
3. **Kho lưu trữ Markdown có cấu trúc chuẩn GitHub (`kho-tai-lieu/`):**
   - Phân chia rõ ràng theo 5 thư mục phẩm chất, mỗi tác phẩm là 1 file `.md` hoàn chỉnh gồm: *Tác phẩm → Chú thích từ khó → Ý nghĩa & Bài học → Ví dụ thực tế → Gợi ý giảng dạy*.

---

## 📂 Cấu trúc thư mục

```text
mam-nhan-ai/
├── index.html                  # Ứng dụng Web HTML chính (mở trực tiếp trên trình duyệt)
├── styles.css                  # Giao diện sách tranh thân thiện cho trẻ 4-10 tuổi
├── app.js                      # Logic tìm kiếm, lọc, đọc giọng nói, vườn cây & đố vui
├── data/
│   ├── works.js                # Dữ liệu chuẩn hóa 145 tác phẩm + chú giải từ khó
│   └── quizzes.js              # Ngân hàng 30 câu hỏi trắc nghiệm đạo đức, ca dao & Đệ Tử Quy
├── kho-tai-lieu/               # Kho Markdown thuần (theo kế hoạch GitHub mở)
│   ├── 00_nghien-cuu-de-tu-quy-phep-tac-nguoi-con.md  # Tổng hợp nghiên cứu & nguyên tắc biên tập Đệ Tử Quy
│   ├── 01_nhan_yeu_thuong/     # 30 tác phẩm chủ đề Nhân
│   ├── 02_nghia_biet_on/       # 28 tác phẩm chủ đề Nghĩa
│   ├── 03_le_le_phep/          # 29 tác phẩm chủ đề Lễ
│   ├── 04_tri_ham_hoc/         # 31 tác phẩm chủ đề Trí
│   └── 05_tin_that_tha/        # 27 tác phẩm chủ đề Tín
├── README.md                   # Giới thiệu dự án & hướng dẫn sử dụng
├── CONTRIBUTING.md             # Hướng dẫn phụ huynh, giáo viên đóng góp bài mới
└── LICENSE                     # Giấy phép mở CC BY-NC-SA 4.0
```

---

## 🚀 Hướng dẫn sử dụng nhanh

- **Cách 1 (Mở trực tiếp):** Mở file `index.html` bằng bất kỳ trình duyệt hiện đại nào (Chrome, Edge, Safari, Firefox).
- **Cách 2 (Phục vụ qua web server nội bộ / GitHub Pages):**
  ```bash
  npx serve mam-nhan-ai
  # hoặc: python -m http.server 8080 --directory mam-nhan-ai
  ```
- **Cách 3 (Đọc & in tài liệu Markdown):** Truy cập trực tiếp các thư mục trong `kho-tai-lieu/` trên GitHub hoặc tải file `.md` ngay trong giao diện web.

---

## 📜 Giấy phép

Dự án phát hành theo giấy phép **Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International (CC BY-NC-SA 4.0)** — Tự do sử dụng, chia sẻ cho mục đích giáo dục phi lợi nhuận và ghi nhận nguồn cộng đồng **Mầm Nhân Ái**.
