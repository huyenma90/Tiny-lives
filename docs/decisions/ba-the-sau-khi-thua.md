# Thua một đêm thì được chọn một trong ba thẻ
- Mỗi lần sở chỉ huy thất thủ, màn hình thua chia ra ba thẻ: 1 chiến công, vàng, hoặc bỏ qua. Bấm thẻ nào thì mang thẻ đó vào lần chơi lại. Thua tiếp thì được chọn tiếp, và những gì đã lấy vẫn còn.
- Thẻ vàng cho 300 vàng ở đêm 1, mỗi đêm sau thêm 200: đêm 5 là 1.100, đêm 14 là 2.900, đêm 20 là 4.100. Mức đó gần bằng số vàng cả một đêm mang lại, tính cả tiền hạ quái. Số nằm ở `AID` trong `data.js`.
- Lý do: ai mất nhiều lính và xe ở một đêm thì đêm sau càng yếu, rồi kẹt hẳn. Trả số quái về mức cũ cũng không gỡ được, xem `them-linh-va-kho-hon.md`.
- Chọn mức vàng bằng bốn bản lưu mà người chơi máy từng kẹt hẳn (một ở đêm 9, hai ở đêm 16, một ở đêm 17). Lần nào thua cũng lấy thẻ vàng và mua xe tăng trước: cả bốn đều thắng sau 3 hoặc 4 lần thua. Nếu chỉ cho bằng tiền thưởng của đêm đó (420 vàng cộng 70 mỗi đêm) và để máy mua như thường lệ thì 4 đến 8 lần vẫn thua.
- Chưa chọn mà về màn hình chính hay đóng trang thì không mất: bản lưu ghi `due`, và lần vào lại sẽ thấy ba thẻ trước. Lấy thẻ xong thì `due` mất, nên bấm nhanh hai thẻ cũng chỉ được một.
- Thua ngay đêm 1 rồi lấy chiến công thì đêm 1 cũng có trang nâng cấp. Bình thường trang đó chỉ có từ đêm 2.
- Buổi tập không có thẻ, vì không có gì của nó được giữ lại.
- *Đã cân nhắc:* tự cộng cả vàng lẫn chiến công mỗi lần thua. Bỏ, vì người chơi muốn tự chọn.
- *Đã cân nhắc:* giới hạn số lần nhận. Không làm, vì yêu cầu là lần thua nào cũng có thẻ. Ai cố tình thua để gom vàng thì mất cả một đêm chơi cho mỗi thẻ.
