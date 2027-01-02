# Kẻ chết đuối chạy thẳng chân
- Dáng chạy cũ được cắt từ khung 556 tới 577 của mô hình gốc. Giữa đoạn đó con quái bắt đầu rẽ sang bên, nên hông vặn dần gần 40 độ, hai gối chụm lại và bàn chân phải xoay ra ngoài tới 47 độ. Lặp đi lặp lại thì thành dáng chạy xiên xẹo.
- Dáng mới lấy đoạn chạy thẳng trong mô hình gốc (khung 688 tới 706). Đoạn này là chạy nước rút, sải chân dài hơn 3 mét, không hợp với con quái chỉ đi khoảng 2 mét một giây. Vì vậy nó được trộn 70% với bước đi bộ (`mix` trong `tools/bake/models.js`), ra dáng chạy lúp xúp có sải chân bằng dáng cũ.
- Tốc độ của quái, lúc nào nó đổi từ đi sang chạy, và mọi động tác khác giữ nguyên.
- `test/facing.test.mjs` so bước chân trái với bước chân phải soi gương, cho mọi loài đi hai chân cân đối. Dáng chạy cũ lệch 7,2% chiều cao, dáng mới 2,8%, mức cho phép là 5%.
- *Đã cân nhắc:* dùng thẳng đoạn nước rút. Bỏ, vì ở tốc độ của nó thì trông như phim quay chậm.
