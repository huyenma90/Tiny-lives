# Các quyết định thiết kế

Mỗi mục ghi điều đã chọn, lý do, và những cách khác đã cân nhắc. Các con số nằm trong `js/sim/data.js`.

## 1. Bỏ hẳn game cũ, viết lại từ đầu
Game cũ là hai tòa chung cư trong một đêm. Nó không có bản đồ rộng, đám đông hay xây dựng nên gần như không dùng lại được gì ngoài cách đóng gói trang web.
- *Đã cân nhắc:* giữ cả hai game trong một trang. Bỏ, vì yêu cầu là xóa toàn bộ.
- Bản cũ vẫn còn trong lịch sử git, ở commit `70c2467`.

## 2. Bãi biển dựng theo Omaha
Bản đồ lấy hình dáng bãi Omaha: bãi cát rất rộng khi triều rút, dải đá cuội, tường chắn sóng, đồi cỏ phía sau, và hai lối thoát lên đồi đặt theo D-1 Vierville và E-3 Colleville. Vật cản có đủ loại từng dùng ở đó: chông thép chữ X, cọc gỗ gắn mìn, dốc gỗ, cổng Bỉ. Phía sau là làng đá Normandie, nhà thờ, hàng rào cây kiểu bocage và biển "Achtung Minen".
- *Đã cân nhắc:* bản sao đúng tỉ lệ của một đoạn bãi thật. Bỏ, vì bãi thật dài nhiều cây số, quái sẽ mất cả đêm để đi tới nơi.

## 3. Càng gần sở chỉ huy càng sáng
Sở chỉ huy và làng có đèn đường. Ra tới bãi chỉ còn ánh trăng. Ánh sáng là luật chơi chứ không chỉ để nhìn: lính bắn mục tiêu trong tối trúng ít hơn nhiều, không thấy mục tiêu ở xa, và Kẻ rình rập chỉ lộ ra dưới đèn. Vì thế đèn pha, đèn đường, tháp canh và pháo sáng đều đáng tiền.
- *Đã cân nhắc:* chỉ làm tối hình ảnh. Bỏ, vì khi đó đèn pha chỉ để trang trí.

## 4. Mỗi người lính tự quyết định
Mỗi lính có đạn, máu, nỗi sợ và việc đang làm riêng. Thứ tự ưu tiên là: hết đạn thì đi lấy, có lệnh thì theo lệnh, có việc xây dở thì xây, còn lại thì chấm điểm mọi chỗ nấp quanh đó theo tầm nhìn, độ che chắn, độ cao, ánh sáng và nơi quái đang dồn tới. Cứ mười người có một người ở lại canh sở chỉ huy.
- *Đã cân nhắc:* điều khiển theo tiểu đội. Bỏ, vì yêu cầu ghi rõ mỗi lính là một AI.

## 5. Bốn dòng quái thay cho một
Quái đi theo bốn hướng: thẳng qua bãi, hai lối thoát hai bên, và trèo qua đồi. Mỗi con lệch một chút so với đường chung và tránh chỗ đông.
- *Đã cân nhắc:* một đường ngắn nhất cho tất cả. Đã thử, và chúng đi thành hàng một rồi dồn cục.

## 6. Tối đa 1.400 con cùng lúc
Mỗi đêm có từ vài trăm tới hơn một nghìn con. Phần tính toán chạy khoảng 0,5 tới 2 mili giây mỗi bước. Con ở xa dùng mô hình ít chi tiết hơn.
- *Chưa đo:* tốc độ vẽ với cả nghìn con trên card đồ họa thật. Máy dùng để làm game không có card đồ họa. Trong Cài đặt có ba mức đồ họa cho máy yếu.

## 7. Độ khó đo bằng máy chơi thử
Một người chơi máy đơn giản chơi trọn mười đêm nhiều lần. Bốn đêm đầu gần như không mất ai, đêm 5 và 6 bắt đầu đau, đêm 7 sở chỉ huy bị đánh tới, đêm 9 là chỗ hay thua nhất. Trong bốn lần chạy cuối, hai lần thắng cả mười đêm, hai lần thua ở đêm 9.
- Thua thì chơi lại đúng đêm đó, không mất cả chiến dịch. Sau đêm 10 game vẫn đi tiếp và khó dần.

## 8. Nhập vai chỉ dành cho lính súng trường
Có góc nhìn sau lưng và góc nhìn thứ nhất. Cùng số đạn, cùng điểm nạp như lính máy. Nếu người bạn nhập vai ngã xuống, bạn quay về góc nhìn trên cao.

## 9. Không có biểu tượng Đức Quốc xã
Câu chuyện kể về lính Đức năm 1944 đúng như yêu cầu, nhưng không có chữ vạn hay phù hiệu của đảng Quốc xã ở bất cứ đâu, kể cả trên mũ và đuôi máy bay. Chữ thập đen Balkenkreuz trên xe được giữ vì đó là dấu quân sự thông thường. Lời kể nghiêm và buồn, không ca ngợi phe nào.
- *Lý do:* trưng bày các biểu tượng đó bị cấm ở Đức trừ vài ngoại lệ, và game không cần tới chúng.

## 10. Mô hình
Lính ghép từ một mô hình người mặc quân phục Thế chiến thứ hai và mũ sắt M40, cử động lấy từ bộ Rocketbox của Microsoft. Bộ quân phục gốc là của Liên Xô, đã đổi sang màu xám xanh của quân Đức, nên người rành quân phục có thể nhận ra vài chi tiết may chưa đúng. Vũ khí, xe và máy bay là mô hình đúng loại: Gewehr 43, MP 40, MG 42, PaK 40, Flak 88, Sd.Kfz. 251, Panzer IV, Stuka, Ju 52.
- Băng 25 viên của súng trường theo đúng yêu cầu. Khẩu G43 thật dùng băng 10 viên.

## 11. Tiếng động tạo bằng máy
Toàn bộ âm thanh được tạo ngay trong trình duyệt, không có file ghi âm, nên không vướng bản quyền và trang tải nhanh hơn. Đổi lại, tiếng súng và tiếng nổ không giàu bằng bản thu thật.

## 12. Chân chạm đất
Người chơi thấy quái như đang lơ lửng. Đo từng khung hình thì có bốn lỗi thật: dáng chạy của Khổng lồ bị nhấc lên tới nửa mét, Leviathan dùng động tác bơi nên cách mặt đất từ 1 tới 3 mét, thân của Kẻ chết đuối vẽ lệch hơn một mét so với chỗ nó đứng, và bóng trăng bị tách khỏi bàn chân gần nửa mét.
- Mỗi dáng của mỗi con giờ được hạ đúng xuống đất theo từng khung hình (`tools/bake/plant.mjs`). Leviathan và Bọ ngựa có bước chân thật. Trên dốc, chân co duỗi theo mặt đất. Dưới mỗi thân có thêm một vệt tối nhỏ ở chỗ chạm đất.
- *Đã cân nhắc:* chỉ kéo cả mô hình xuống một mức cố định. Bỏ, vì mỗi khung hình lệch một mức khác nhau nên chân sẽ lúc nổi lúc chìm.
