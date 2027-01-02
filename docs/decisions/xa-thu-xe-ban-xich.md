# Xạ thủ xe bán xích đứng gọn trong thùng xe
- Trước đây xạ thủ xoay quanh khẩu súng như một cái compa: súng quay ngang thì cả người bị đẩy sang bên, mông, túi đeo và một chân xuyên ra ngoài vỏ thép.
- Giờ hai chân đứng yên trên sàn, sau hai ghế trước. Súng quay tới đâu thì hông xoay một ít, lưng và vai nghiêng theo, hai tay vẫn nắm đúng chỗ trên súng. Súng chúc lên thì người hạ thấp, vì báng súng thấp xuống.
- Quay sang phải khác quay sang trái, vì báng súng tì vai phải. Từ khoảng 60 độ trở đi về bên phải, người lính không tì vai được nữa mà đứng sau súng, hai tay giữ ngang trước ngực.
- Luật chơi không đổi: góc bắn vẫn 97 độ mỗi bên, tốc độ bắn và sát thương như cũ. Chỗ đứng nằm trong `STANCE` ở `js/view/serve.js`.
- Kiểm tra bằng máy: `test/serve.test.mjs` quay súng hết mọi góc, đo từng điểm trên người lính với thành xe, không cho lọt ra quá 2 cm.
- *Đã cân nhắc:* thu hẹp góc bắn để khỏi phải sửa tư thế. Bỏ, vì xe vừa chạy vừa bắn sẽ yếu đi.
