# Lính nói tiếng Việt cũng hét như lính nói tiếng Anh
- Người chơi nghe thử vài khẩu lệnh tiếng Việt hô theo chất giọng của bản tiếng Anh và chọn đưa vào game. Giọng đọc máy cũ (VieNeu-TTS) nghe như đang đọc bài, không ra tiếng hô giữa trận.
- Cùng sáu người với bản tiếng Anh: năm lính và một sĩ quan. Đổi ngôn ngữ thì người lính vẫn là người đó. Vẫn ba mức: hét trong trận, gọi lúc làm việc, nói nhỏ lúc canh gác.
- Sáu giọng là giọng do máy nghĩ ra, không phải giọng của diễn viên trong gói Army Voice Pack (lý do ở `giong-linh-tieng-anh.md`). Tiếng Việt do VoxCPM2 đọc (Apache 2.0). Mỗi người được tập nói một câu tiếng Việt trước, chọn bản rõ nhất làm mẫu, rồi mới thu các câu còn lại. Nếu lấy thẳng mẫu tiếng Anh thì giọng bị lơ lớ.
- Khi hét, dấu nặng và dấu ngã dễ bị mất: "đạn" nghe thành "đàn", "lựu" thành "lưu". Vì vậy mỗi câu được máy nghe lại, câu nào chưa rõ thì thu lại nhiều lần và giữ bản rõ nhất.
- Thêm khẩu lệnh ở cả hai thứ tiếng: lắp lưỡi lê, bắn pháo sáng, chưa được bắn, khai hỏa, xung phong. Khi chỗ đến có tên thì sĩ quan gọi đúng tên: "Rút về chiến hào!" chỉ khi lùi về một chiến hào, "Ra tường chắn biển!" chỉ khi được lệnh ra chân tường.
- Câu thu từ gói tiếng Anh được đánh số riêng từ 100 (`TAPE` trong `js/lines.js`), nên thêm cách nói mới không làm lệch chữ trên đầu lính, và người thêm câu không cần có gói.
- Người dẫn chuyện, thượng sĩ Weber và các manh mối không đổi.
- Cách thu câu mới: `tools/voice/README.md`.
- *Đã cân nhắc:* giữ giọng cũ và chỉ kéo cao, bóp méo cho giống hét. Bỏ, vì nhịp nói vẫn là nhịp đọc.
