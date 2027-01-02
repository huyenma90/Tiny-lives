# Nhắc người chơi bật GPU
- Trước đây game chỉ ghi tên chip trong Cài đặt và nhắc một dòng đầu đêm, nên ít người thấy. Giờ game nói ngay ở màn hình chính, và dòng đầu đêm được bỏ.
- Trình duyệt không dùng GPU: một bảng tự mở, ghi từng bước cho đúng trình duyệt đang dùng (Chrome, Edge, Firefox; Opera, Brave và Cốc Cốc theo cách của Chrome). Trang web không được phép mở trang cài đặt của trình duyệt, nên địa chỉ có nút "Chép".
- Chip tích hợp: chỉ một thẻ nhỏ ở góc, không chặn gì, vì nhiều máy không có card rời. Chỉ hiện trên Windows, nơi người chơi tự chọn được card cho từng ứng dụng.
- "Không nhắc lại" ghi riêng cho hai trường hợp: ai không muốn nghe về card rời thì vẫn được báo khi trình duyệt ngừng dùng GPU. Các bước vẫn mở lại được trong Cài đặt.
- Chrome trên máy Mac và Linux không còn cho bộ xử lý vẽ thay khi tắt tăng tốc đồ họa, nên game không mở được. Chỗ đó trước chỉ ghi "Trình duyệt này không hỗ trợ WebGL 2", giờ chỉ cách bật.
- Firefox tắt tăng tốc phần cứng mà vẫn khai tên card thì game không biết được. Tùy chọn `failIfMajorPerformanceCaveat` từng dùng cho việc này, nhưng Firefox đã tắt nó từ bản 86, và thử với Chromium vẽ bằng phần mềm thì nó cũng không báo gì.
- Trình duyệt giấu tên chip, hoặc Firefox gọi card AMD bằng tên một card cũ, thì game im lặng. Điện thoại cũng không nhắc, vì ở đó không có gì để bật.
- *Đã cân nhắc:* đo số khung hình mỗi giây rồi mới nhắc. Bỏ, vì máy chậm còn nhiều lý do khác và lời nhắc sẽ sai chỗ.
