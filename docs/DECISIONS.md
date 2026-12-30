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
Một người chơi máy chơi trọn mười đêm nhiều lần. Sau khi có luật công sự mới, lính trong lô cốt và ổ súng an toàn hơn nhiều, nên từ đêm 4 quái đông hơn khoảng 20%, và từ đêm 6 chúng cứng hơn và phá công sự nhanh hơn. Người chơi máy biết tiêu hết vàng thì qua cả mười đêm, mất nhiều người nhất ở đêm 9. Người chơi máy để vàng nằm không khi trại lính đã đầy thì hay thua ở đêm 8 tới đêm 10.
- Thua thì chơi lại đúng đêm đó, không mất cả chiến dịch. Sau đêm 10 game vẫn đi tiếp và khó dần.

## 8. Nhập vai chỉ dành cho lính súng trường
Có góc nhìn sau lưng và góc nhìn thứ nhất. Cùng số đạn, cùng điểm nạp như lính máy. Nếu người bạn nhập vai ngã xuống, bạn quay về góc nhìn trên cao.

## 9. Không có biểu tượng Đức Quốc xã
Câu chuyện kể về lính Đức năm 1944 đúng như yêu cầu, nhưng không có chữ vạn hay phù hiệu của đảng Quốc xã ở bất cứ đâu, kể cả trên mũ và đuôi máy bay. Chữ thập đen Balkenkreuz trên xe được giữ vì đó là dấu quân sự thông thường. Lời kể nghiêm và buồn, không ca ngợi phe nào.
- *Lý do:* trưng bày các biểu tượng đó bị cấm ở Đức trừ vài ngoại lệ, và game không cần tới chúng.

## 10. Mô hình
Lính ghép từ một mô hình người mặc quân phục Thế chiến thứ hai và mũ sắt M40, cử động lấy từ bộ Rocketbox của Microsoft. Bộ quân phục gốc là của Liên Xô, đã đổi sang màu xám xanh của quân Đức, nên người rành quân phục có thể nhận ra vài chi tiết may chưa đúng. Vũ khí, xe và máy bay là mô hình đúng loại: Gewehr 43, MP 40, MG 42, PaK 40, Flak 88, Sd.Kfz. 251, Panzer IV, Stuka, Ju 52.
- Băng 25 viên của súng trường theo đúng yêu cầu. Khẩu G43 thật dùng băng 10 viên.

## 11. Đêm yên lặng
Game chỉ còn tiếng sóng, tiếng súng, tiếng bom đạn và tiếng lính. Đã bỏ nhạc nền, tiếng gió, tiếng mưa, tiếng sấm, tiếng rè điện đài và tiếng gầm của quái.
- **Quái không phát ra tiếng.** Bạn biết chúng tới nhờ nghe lính hô.
- **Mỗi quyết định của lính đi kèm một câu nói:** hết đạn quay về, có đạn trở lại, đông quá rút lui, đi xây gì, giữ súng nào, sang cánh nào, bị vòng ra sau lưng. Chữ hiện trên đầu người nói, câu quan trọng hiện thêm ở cột tin bên trái. Danh sách câu nằm trong `js/lines.js`.
- **Giọng nói** được đọc sẵn bằng máy, năm giọng nam cho mỗi thứ tiếng, dùng VieNeu-TTS và Kokoro (đều Apache 2.0). Mỗi người lính giữ một giọng. Tối đa hai người nói cùng lúc, câu báo động được chen ngang, và tiếng súng nhỏ đi một chút khi có người nói.
- **Sóng biển** ghép từ bản thu thật dùng tự do (CC0). Súng và bom vẫn tạo trong trình duyệt.
- *Đã cân nhắc:* cho lính nói tiếng Đức với phụ đề. Để sau, vì mục đích của lời nói là để người chơi hiểu ngay.

## 12. Chân chạm đất
Người chơi thấy quái như đang lơ lửng. Đo từng khung hình thì có bốn lỗi thật: dáng chạy của Khổng lồ bị nhấc lên tới nửa mét, Leviathan dùng động tác bơi nên cách mặt đất từ 1 tới 3 mét, thân của Kẻ chết đuối vẽ lệch hơn một mét so với chỗ nó đứng, và bóng trăng bị tách khỏi bàn chân gần nửa mét.
- Mỗi dáng của mỗi con giờ được hạ đúng xuống đất theo từng khung hình (`tools/bake/plant.mjs`). Leviathan và Bọ ngựa có bước chân thật. Trên dốc, chân co duỗi theo mặt đất. Dưới mỗi thân có thêm một vệt tối nhỏ ở chỗ chạm đất.
- *Đã cân nhắc:* chỉ kéo cả mô hình xuống một mức cố định. Bỏ, vì mỗi khung hình lệch một mức khác nhau nên chân sẽ lúc nổi lúc chìm.

## 13. Công sự che chở lính thế nào
- **Lô cốt, ổ súng máy, hố súng cối, bệ pháo, tháp canh:** quái dưới đất phải phá công sự rồi mới chạm được lính bên trong. Quái bay vẫn sà xuống được những chỗ không có mái.
- **Lô cốt:** đạn của quái tầm xa chỉ trúng lính khi bay từ phía trước và lọt qua khe, khoảng 3 trên 10 phát. Những phát còn lại bê tông chịu.
- **Hố cá nhân và chiến hào:** đòn cận chiến từ phía trước trượt khoảng 85%, nên quái vòng qua hai đầu rồi đánh từ sau lưng. Đạn từ xa trượt 75% ở hố cá nhân và 60% ở chiến hào. Hai loại này là hố thật đào xuống mặt đất. Quái không phá hố, chúng chỉ tìm người bên trong.
- **Ổ súng máy và hố súng cối:** lính bên trong bắn trúng hơn (15% với súng máy, súng cối chụm hơn 30%) và sát thương hơn 10%.
- Chiến hào là công trình mới, chứa 4 lính, mua được từ đêm đầu.
- *Đã cân nhắc:* cho hố cá nhân chặn hẳn đòn phía trước. Bỏ, vì khi quái đông kín phía trước thì lính trong hố sẽ không bao giờ chết. Quái không vòng được sau khoảng 6 giây thì đánh thẳng.

## 14. Súng máy trên xe bán xích cần một người lính
Xe gọi người lính rảnh gần nhất, đứng chờ người đó chạy tới, trèo lên từ phía sau rồi mới đi tiếp. Không có ai trên thùng xe thì súng im. Xe nổ thì người trên xe bị thương và rơi xuống. Có thể chọn lính rồi bấm chuột phải vào xe để cử đúng người mình muốn, hoặc ra lệnh đi chỗ khác để người đó xuống xe.

## 15. Máy bay và lính dù
Máy bay từng nằm lệch khoảng 19 độ so với đường bay vì công cụ dựng mô hình xoay theo hộp bao nhỏ nhất. Giờ nó tìm trục đối xứng trái phải của mô hình. Lính dù trước đây hiện ra cùng lúc ở một chỗ khác với máy bay. Giờ từng người rời cửa máy bay đúng lúc nó bay qua, rơi tự do một đoạn rồi dù mới mở.
