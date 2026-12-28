# Nhật ký quyết định thiết kế

Những quyết định về gu thẩm mỹ và thiết kế mà bản mô tả game không nói tới, kèm các lựa chọn khác đã cân nhắc. Cột cuối cho biết sửa ở đâu nếu bạn muốn đổi.

## Bạn đã chọn

| | Lựa chọn |
|---|---|
| Mốc thời gian | 22:00 tới 06:00. Bỏ chi tiết "giữa đêm" và "còn say ngủ" |
| Động cơ | Bạn thân ở tòa kia gọi cầu cứu ngay sau khi ông bảo vệ bị cắn (2A) |
| Lựa chọn mở đầu | Chỉ có hai: mặc kệ số phận hoặc cứu người (3B) |
| Tòa của mình | Zombie đã ở tầng trệt từ trước khi bắt đầu (4B) |
| Tỉ lệ thành công | Ẩn số, gợi ý qua lời thoại (5A) |
| Ending | Tính gộp hai tòa: dưới 25% buồn, từ 25% tốt, từ 60% tốt nhất. Nếu bạn chết thì tùy tòa kia (6A) |
| Nhân vật | Tranh 2D bán tả thực (7A) |

## Lối chơi

| # | Quyết định | Vì sao | Đã cân nhắc | Sửa ở |
|---|---|---|---|---|
| 1 | Một đêm dài khoảng 12 phút ở tốc độ 1×, cộng thời gian đọc thoại | Vừa một lần ngồi chơi, đủ ngắn để chơi lại lấy ending khác | 25 phút; hoặc chia đêm thành nhiều màn | `MIN_PER_SEC`, `js/main.js` |
| 2 | Khi nói chuyện hoặc mở sổ tay, đồng hồ chậm còn khoảng 1/5 | Đọc kịp mà vẫn thấy sốt ruột | Dừng hẳn (mất áp lực); chạy bình thường (phạt người đọc chậm) | `TALK_SLOW`, `js/main.js` |
| 3 | Tạm dừng thì không được chọn hay quan sát | Nếu được, tạm dừng sẽ thành cách chơi tốt nhất | Cho xem nhưng không cho chọn | `needsTime`, `js/main.js` |
| 4 | Mỗi tòa 9 tầng, khoảng 40 cư dân | Đủ đông để thấy mất mát, đủ ít để theo dõi | 15 tầng (không nhìn rõ mặt ai); 5 tầng (hết đường lùi quá sớm) | `js/sim.js` |
| 5 | Căn phòng có 4 góc: cửa sổ, bàn điện thoại, tivi, cửa phòng | Mỗi góc là một nguồn thông tin, nên quay mặt là một quyết định | 3 góc (bỏ tivi); thêm bếp và giường | `VIEWS`, `js/main.js` |
| 6 | Tivi có 4 bản tin, mỗi bản tin dạy một quy luật thật và làm tăng tỉ lệ thành công | Biến việc xem tin tức thành chiến thuật | Tivi chỉ để trang trí | `NEWS`, `js/events.js` |
| 7 | Người được giao việc không báo kết quả ngay. Họ phải gõ cửa lại, và nếu bạn bỏ lỡ thì không biết chuyện gì đã xảy ra | Đúng tinh thần "chỉ biết qua lời kể" | Hiện thông báo ngay khi xong việc | `resolve`, `js/game.js` |
| 8 | Sổ tay ghi tin kèm thời gian. Tin quá một giờ bị mờ đi | Tin cũ có thể đã sai, bạn phải tự đánh giá | Bản đồ luôn đúng theo thời gian thực | `notebook`, `js/main.js` |
| 9 | Ba người (Khang, ông Vĩnh, Phong) luôn khoe mình làm được. Cô Hạnh là người bóc mẽ họ | Có người đáng tin, có người không. Mất cô Hạnh là mất luôn nguồn này | Ai cũng nói thật; gắn nhãn "không đáng tin" | `bluff`, `js/cast.js` |
| 10 | Mỗi việc chỉ có tối đa 4 người rảnh để chọn | Dễ quyết định, và mỗi đêm mỗi khác | Cho chọn trong cả danh sách | `candidates`, `js/game.js` |
| 11 | Cô Hạnh chết hoặc bận thì người quen khác nghe bạn gọi. Duy bị cắn thì có một cuộc gọi cuối, và có thể dạy cô bé Vy thay mình | Game không bị kẹt khi mất một nhân vật quan trọng | Hai người đó bất tử; mất họ là mất hẳn liên lạc | `deputy`, `friend`, `js/game.js` |
| 12 | Có 3 loại đột biến. Con chạy nhanh làm việc ra ngoài nguy hiểm hơn, con khổng lồ phá rào, con hét làm giảm cơ hội của mọi nhiệm vụ ngoài hành lang | Mỗi loại làm khó một kiểu lựa chọn | Một loại mạnh hơn toàn diện | `ZOMBIE_TYPES`, `js/sim.js` |
| 13 | Người đứng sau rào chắn đánh trả được nếu cả tòa đủ tin nhau | Lòng tin phải có tác dụng thấy được | Chỉ có súng mới giết được zombie | `CREW`, `js/sim.js` |
| 14 | Bạn chèn thêm đồ vào cửa phòng được 3 lần, và quay đi là bỏ dở | Có việc để tự làm, nhưng phải đánh đổi thời gian | Không cho; cho không giới hạn | `reinforce`, `js/game.js` |
| 15 | Khoảng 2 tới 3 giờ sáng thì cúp điện | Đổi không khí giữa đêm, tắt luôn tivi | Có điện suốt đêm | `powerCutAt`, `js/game.js` |
| 16 | Ra được tín hiệu gần sáng thì quân đội tới sớm hơn 30 phút | Cho đoạn cuối một mục tiêu chủ động | Luôn đúng 6:00 | `dawn`, `js/game.js` |
| 17 | Chỉ tính là sống sót nếu chưa bị cắn khi trời sáng | Không thì giấu vết cắn lại có lợi | Tính cả người đang nhiễm bệnh | `finish`, `js/game.js` |
| 18 | Nếu bạn chết, tòa kia vẫn chạy tiếp tới sáng rồi mới xét ending | Kết quả đến từ những gì bạn đã làm cho họ, không phải tung xúc xắc | Xét ngay lúc bạn chết | `finish`, `js/game.js` |
| 19 | Cuối game có nhật ký "chuyện gì đã thật sự xảy ra" | Giải thích vì sao thua mà vẫn không lộ con số | Chỉ hiện ending; hiện cả phần trăm | `ending`, `js/main.js` |
| 20 | Độ khó: không trả lời ai thì khoảng 9 trên 10 đêm bạn chết. Máy chơi cẩn thận đạt ending tốt trở lên khoảng 3 trên 4 đêm | Đo bằng cách cho máy chơi hàng trăm đêm | Chế độ dễ và khó riêng | `npm run balance` |

## Hình ảnh và âm thanh

| # | Quyết định | Vì sao | Đã cân nhắc | Sửa ở |
|---|---|---|---|---|
| 21 | Chân dung và phòng tạo bằng AI rồi chọn lọc, không dựa trên người thật nào | Gần người thật nhất có thể trong tranh 2D | Vẽ vector bằng code (trông như hoạt hình); ảnh người mẫu có bản quyền | `assets/` |
| 22 | Góc máy ngang vai, người đứng giữa hành lang mờ | Giống như bạn vừa mở cửa và thấy họ | Toàn thân (mặt quá nhỏ); nền trống | `assets/portraits/` |
| 23 | Hai người trẻ nhất (bé Na và Huy) không có hình bị thương hay hóa zombie. Bé Na cũng không bao giờ bị cử đi làm nhiệm vụ | Trẻ em bị thương gây sốc mà không làm game hay hơn | Đối xử như mọi nhân vật | `unharmed`, `child`, `js/cast.js` |
| 24 | Tòa đối diện vẽ hoàn toàn bằng code, kiểu mặt cắt nhà búp bê sau các ô cửa | Phải chuyển động theo thời gian thực và vẫn nét khi phóng to | Video hoặc ảnh dựng sẵn; bóng đen hoàn toàn (khó phân biệt người và zombie) | `js/tower.js` |
| 25 | Phân biệt zombie bằng dáng: gù, đầu gục, một chân kéo lê | Nhận ra được từ xa mà không cần nhãn hay viền đỏ | Tô viền màu quanh zombie | `figure`, `js/tower.js` |
| 26 | Người bị cắn ôm cánh tay. Rọi ống nhòm gần họ thì sổ tay ghi lại | Thưởng cho người quan sát kỹ | Hiện biểu tượng cảnh báo | `gaze`, `js/game.js` |
| 27 | Màu chủ đạo: xanh rêu tối và vàng đèn. Đỏ chỉ dùng cho nguy hiểm và máu | Ánh đèn vàng nghĩa là còn người sống | Xanh lục kiểu phim zombie; đen trắng | `css/style.css` |
| 28 | Sổ tay là giấy kẻ với chữ viết tay, mọi thứ khác là bảng tối | Tách "điều bạn tự ghi" khỏi "điều đang xảy ra" | Một kiểu giao diện cho tất cả | `css/style.css` |
| 29 | Chữ thường dùng Be Vietnam Pro, tiêu đề dùng Saira Extra Condensed | Dấu tiếng Việt rõ và cân ở cỡ nhỏ | Phông chữ rùng rợn (thường lỗi dấu tiếng Việt) | `css/style.css` |
| 30 | Âm thanh tạo bằng code: gõ cửa, chuông reo, tiếng cào, nhịp tim. Có hướng trái phải | Không phải tải thêm, và nghe là biết phải quay về phía nào | Nhạc nền; bản ghi âm thật | `js/audio.js` |

## Lời thoại

| # | Quyết định | Vì sao | Đã cân nhắc | Sửa ở |
|---|---|---|---|---|
| 31 | Duy xưng mày tao, cô Hạnh gọi "con" | Nghe là biết ai thân với mình | Xưng hô trung tính cho tất cả | `js/events.js` |
| 32 | Không nói nhân vật chính là nam hay nữ | Ai chơi cũng thấy là mình | Cho chọn giới tính lúc đầu | `js/events.js` |
| 33 | Bản tiếng Anh giữ tên và cách gọi Việt (Aunt Hạnh, Uncle Lực) | Câu chuyện vẫn ở Việt Nam | Đổi sang tên Anh | `js/cast.js` |

## Kỹ thuật

| # | Quyết định | Vì sao | Đã cân nhắc |
|---|---|---|---|
| 34 | Không dùng thư viện hay bước build | Bấm vào là chạy, dễ sửa | Phaser, React, Three.js |
| 35 | Không lưu game giữa chừng | Một đêm ngắn, và không thể tải lại để thử đáp án khác | Tự động lưu sau mỗi giờ |
| 36 | Chuyển sang tab khác thì game tự tạm dừng | Không chết oan vì một tin nhắn | Chạy tiếp |
