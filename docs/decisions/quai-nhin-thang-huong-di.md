# Quái nhìn thẳng hướng nó đi
- Lỗi "đi ngang như cua" không nằm ở đường đi mà ở mô hình. Kẻ phá công sự được dựng lệch 90 độ, nên nó tiến lên mà mặt quay sang bên. Đo cả 15 mô hình quái có chân hoặc cánh thì thấy thêm ba con: Kẻ trương phình lệch gần 40 độ cả thân lẫn chân, Nhện mẹ lệch 20 độ khi bước, Kẻ xé xác thân thẳng mà chân bước chéo 23 độ.
- Cả bốn được dựng lại từ mô hình gốc (`tools/bake/models.js`), nên dáng đi, cú đánh và lúc ngã đều theo hướng mới. Bước chân của Kẻ trương phình giờ cũng khớp với quãng đường nó đi.
- Khi vách đá, tường nhà hay đám đông đẩy quái lệch khỏi đường nó muốn đi, nó quay theo đường nó thật sự đi. Thử cho quái đi sát tường nhà: số lúc trượt ngang giảm từ 31% xuống 11%, phần còn lại là lúc nó đang quay người. Đường đi, tốc độ và sức mạnh không đổi.
- Hướng quay của quái được nối mượt giữa hai nhịp tính, giống như lính.
- `test/facing.test.mjs` tìm trục đối xứng của thân và hướng bàn chân của từng loài, nên mô hình mới dựng lệch sẽ bị báo ngay.
- *Đã cân nhắc:* chỉ xoay hình lúc vẽ. Bỏ, vì bước chân và cú đánh của Kẻ phá công sự được dựng theo hướng cũ, xoay hình xong thì chân lại bước ngang.
