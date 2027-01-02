# Nebelwerfer, Panzerschreck và Wirbelwind
Ba món này giúp quân ta theo kịp quái ở các đêm sau mà không làm game thành dễ. Mỗi món lo một mối nguy, và món nào cũng có điểm yếu.

| | Trị gì | Giá, mở khóa | Điểm yếu |
|---|---|---|---|
| Giàn rocket Nebelwerfer | Bầy đông | 300 vàng, 2 chiến công, cần súng cối | Cần 3 người. Bắn tản 7 mét, nạp khoảng 20 giây, không bắn được gần hơn 46 mét, khói làm lộ vị trí |
| Tổ Panzerschreck 2 người | Khổng lồ, ốc mượn hồn, trùm | 160 vàng, 2 chiến công | Bó tay trước bầy nhỏ, nạp 7 giây, chỉ có 7 quả |
| Xe phòng không Wirbelwind | Quái bay, sứa mây | 690 vàng, 3 chiến công, cần xe bán xích | Phải đủ 5 lính lên xe. Tháp hở nóc, 2.700 máu, Panzer IV là 4.200 |

- **Không có lính thì không dùng được.** Wirbelwind đứng yên và im lặng cho tới khi đủ năm người đã vào xe, y như xe tăng. Nebelwerfer chỉ bắn khi có người giữ. Hai người của tổ Panzerschreck không bao giờ bị gọi đi giữ pháo hay lái xe.
- **Nebelwerfer chờ bầy đông.** Nó chỉ bắn khi chỗ nhắm có ít nhất khoảng 5 con đứng gần nhau. Sáu quả rời ống lần lượt, mỗi quả từ một ống riêng, cách nhau 0,45 giây.
- **Khói bắn nằm lại 15 giây.** Trong lúc đó quái không thấy ai gần thì đi thẳng tới giàn rocket: loài đi bộ từ 48 mét, loài phá công sự và loài bay từ 90 mét.
- **Người bắn và người nạp.** Người nạp đeo giá rocket, luôn đi cạnh người bắn. Nạp một mình thì lâu gần gấp đôi. Người bắn ngã thì 3 giây sau người nạp cầm ống.
- **Tổ Panzerschreck chờ trên bờ dốc.** Lúc đầu họ đứng sát biển như lính súng trường và bị chó biển giết trước khi con Khổng lồ nào lên bờ. Ống bắn xa 88 mét nên không cần đứng gần.
- **Ống phóng xuyên được tấm thép của ốc mượn hồn từ phía trước**, như pháo 88 và xe Tiger. Nhân đó sửa một lỗi cũ: pháo 88 trước đây không xuyên được, dù chữ trên thẻ vẫn nói là xuyên.
- **Wirbelwind đứng trên mép dốc**, không xuống sát biển như xe tăng. Có quái bay thì bắn quái bay trước, hết thì quét bầy dưới đất.
- **Lính tự tới giữ Nebelwerfer ngay từ đầu đêm.** Lúc đầu họ chấm điểm chỗ đứng theo tầm nhìn ra biển như các khẩu pháo khác, nên giàn rocket nằm sau đồi bị bỏ trống cả đêm. Nó bắn cầu vồng nên giờ tầm nhìn không còn được tính.
- Máy chơi thử với cùng số vàng và cùng số chiến công, trận nào cũng giữ được. Đêm 11, mỗi cách ba trận: có ba món thì mất 38, 61 và 80 lính, không có thì mất 96, 70 và 113. Đêm 15, mỗi cách hai trận: 38 và 49 so với 54 và 95. Lúc đo, Nebelwerfer giá 340 và Panzerschreck giá 190, sau đó hạ xuống một chút. Số trận ít nên con số chỉ để tham khảo.
- Luật ở `js/sim/rockets.js`, mô hình ở `js/view/arsenal.js` và `js/view/schreck.js`, kiểm thử ở `test/rockets.test.mjs`.
- *Đã cân nhắc:* cho một người dùng ống phóng một mình. Bỏ, vì tổ hai người đúng với thật và cho người chơi một lý do để giữ cả hai cùng sống.
- *Đã cân nhắc:* cho Nebelwerfer tự bắn không cần lính. Bỏ, vì mọi khẩu pháo trong game đều cần người.
