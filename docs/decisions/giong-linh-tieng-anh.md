# Lính nói tiếng Anh bằng giọng của gói Army Voice Pack
- Giọng đọc máy cũ nghe như đang đọc bài. Giờ 84 tiếng hô lấy thẳng từ gói Army Voice Pack của raketenfaust mà người chơi mua: "Man down!", "Fall back!", "Grenade!", "Medic!", "Incoming!", "Reloading!". Năm giọng lính dùng chung, mỗi người phát nhanh chậm lệch nhau một chút như trước.
- Tình huống nào gói có từ ba câu trở lên thì chỉ dùng câu của gói. Ít hơn thì câu của gói xen với câu làm thêm. Chữ trên đầu lính luôn đúng với câu đang nghe, vì câu của gói cũng nằm trong `js/lines.js` (`RECORDED`).
- Câu gói không có (xây công sự, gọi tên từng loại quái, lái xe, bộ đàm của sở chỉ huy) do sáu giọng dựng mới hô: năm lính và một sĩ quan. Đo gói trước rồi dựng theo: cao độ khi hét quanh 340 Hz, câu ngắn, dồn dập. Mỗi người có ba mức: hét trong trận, gọi lúc làm việc, nói nhỏ lúc canh gác. Âm sắc được chỉnh theo phổ trung bình của gói.
- **Không sao chép giọng của diễn viên trong gói.** Giấy phép cho dùng và chỉnh sửa trong game, kể cả game bán, nhưng không nói gì về việc nhái giọng. Sáu giọng mới được máy (Qwen3-TTS, Apache 2.0) nghĩ ra từ lời mô tả, không phải của ai.
- Giấy phép cấm phát lại gói, nên tệp gốc không nằm trong kho mã. Trong game chỉ có bản đã cắt, nén và gói chung vào `assets/voice/en.bin`.
- Luật ở mục 32 của `docs/DECISIONS.md` vẫn giữ: câu có "I", "me" thì không dùng ("Cover me!", "Follow me!", "I owe you one"), hoặc cắt bớt chữ đầu ("I need ammo!" thành "Need ammo!"). Mấy câu đùa không hợp không khí cũng bỏ.
- Người dẫn chuyện, thượng sĩ Weber và các manh mối không đổi. Lính nói tiếng Việt: xem `giong-linh-tieng-viet.md`.
- Cách thu câu mới: `tools/voice/README.md`. Mẫu của sáu giọng nằm trong `tools/voice/men/`, nên câu thêm sau này vẫn đúng giọng cũ.
- *Đã cân nhắc:* giữ giọng cũ và chỉ làm cho gắt hơn. Bỏ, vì đặt cạnh tiếng hét thật thì nghe rõ là hai thứ khác nhau.
