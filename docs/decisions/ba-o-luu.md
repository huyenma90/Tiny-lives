# Ba ô lưu
- Có ba ô, mỗi ô giữ một chiến dịch riêng. Màn hình chính vẫn có "Tiếp tục đêm" để vào thẳng ô chơi gần nhất, và "Ô lưu và chiến dịch mới" để chọn ô khác hoặc bắt đầu lại.
- Mỗi ô cho thấy đang ở đêm nào, đã giữ được mấy đêm trên 20, quân số, xe, vàng, chiến công, giờ lưu, và một bản đồ nhỏ vẽ đúng công sự, lính và xe của ván đó. Bản đồ vẽ từ chính bản lưu (`js/slots.js`), nên không tốn thêm chỗ lưu và ván nào nhìn cũng khác nhau.
- Chiến dịch mới chỉ vào được ô trống. Muốn thay một ô đã dùng thì phải xóa nó trước, và game hỏi lại một lần, nút nổi bật là "Giữ lại". Nhờ vậy không thể lỡ tay ghi đè.
- Ô mới chỉ được ghi sau đoạn phim mở đầu, nên đóng trang giữa chừng thì ô vẫn trống.
- Ô 1 dùng đúng tên lưu cũ trong trình duyệt (`tiny-lives-normandy`). Ván đang chơi dở vì thế nằm sẵn trong ô 1 mà không phải chép đi đâu. Bản cũ không ghi giờ lưu nên ô đó ghi "Lưu từ phiên bản trước" cho tới lần lưu kế tiếp.
- Cài đặt và Hồ sơ vẫn dùng chung cho cả ba ô, vì Hồ sơ vốn đã được giữ lại sau mỗi chiến dịch để đọc lại.
- *Đã cân nhắc:* cho ghi đè thẳng lên ô đã dùng. Bỏ, vì mất một chiến dịch 20 đêm chỉ vì một cú bấm.
- *Đã cân nhắc:* lưu ảnh chụp màn hình cho mỗi ô. Bỏ, vì ảnh đầu đêm của ván nào cũng gần giống nhau, và bản đồ cho biết nhiều hơn.
