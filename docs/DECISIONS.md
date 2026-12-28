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
| Nhịp chơi (đợt 2) | Đêm dài hơn, zombie chậm hơn, nhiều sự kiện hơn |
| Trò chuyện (đợt 2) | Thời gian dừng hẳn khi đang nói chuyện |
| Người trong phòng (đợt 2) | Đã vào phòng thì ngồi trong phòng, nói chuyện trong phòng, không bao giờ xuất hiện ngoài cửa nữa |
| Tòa đối diện (đợt 2) | Mô hình 3D, phòng có chiều sâu, người và zombie là mô hình giống thật |
| Cúp điện (đợt 2) | Tòa bên kia và thành phố tắt hết đèn. Hành lang tối, chỉ thấy bóng đen |

## Lối chơi

| # | Quyết định | Vì sao | Đã cân nhắc | Sửa ở |
|---|---|---|---|---|
| 1 | Một đêm dài khoảng 32 phút ở tốc độ 1×, chưa tính thời gian trò chuyện | Mỗi lần gõ cửa cách nhau khoảng một phút, đủ để quay sang cửa sổ quan sát. Ai thấy chậm thì có nút 2× và 4× | 12 phút (bản đầu, quá gấp); 45 phút (nhiều quãng trống) | `MIN_PER_SEC`, `js/main.js` |
| 2 | Mở sổ tay thì đồng hồ cũng dừng, giống lúc trò chuyện. Nhìn qua mắt mèo thì không | Đọc và suy nghĩ không bị phạt. Mắt mèo là quan sát nên phải trả giá bằng thời gian | Sổ tay vẫn trôi chậm; mắt mèo cũng dừng | `frame`, `js/main.js` |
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
| 15 | Khoảng 2 tới 3 giờ sáng thì cúp điện. Chỉ còn ánh trăng, đám cháy xa và màn hình điện thoại của Duy | Đổi không khí giữa đêm. Qua ống nhòm vẫn thấy được dáng người mờ mờ để còn chơi tiếp | Tối đen hoàn toàn (ống nhòm vô dụng); vài nhà thắp nến (trông như vẫn còn điện) | `powerCutAt`, `js/game.js`; `draw`, `js/tower3d.js` |
| 16 | Ra được tín hiệu gần sáng thì quân đội tới sớm hơn 30 phút | Cho đoạn cuối một mục tiêu chủ động | Luôn đúng 6:00 | `dawn`, `js/game.js` |
| 17 | Chỉ tính là sống sót nếu chưa bị cắn khi trời sáng | Không thì giấu vết cắn lại có lợi | Tính cả người đang nhiễm bệnh | `finish`, `js/game.js` |
| 18 | Nếu bạn chết, tòa kia vẫn chạy tiếp tới sáng rồi mới xét ending | Kết quả đến từ những gì bạn đã làm cho họ, không phải tung xúc xắc | Xét ngay lúc bạn chết | `finish`, `js/game.js` |
| 19 | Cuối game có nhật ký "chuyện gì đã thật sự xảy ra" | Giải thích vì sao thua mà vẫn không lộ con số | Chỉ hiện ending; hiện cả phần trăm | `ending`, `js/main.js` |
| 20 | Độ khó: không trả lời ai thì khoảng 8 trên 10 đêm bạn chết. Máy chọn bừa đạt ending tốt khoảng 1 trên 4 đêm, máy chơi cẩn thận khoảng 9 trên 10 đêm | Đo bằng cách cho máy chơi hàng trăm đêm | Chế độ dễ và khó riêng | `npm run balance` |

## Hình ảnh và âm thanh

| # | Quyết định | Vì sao | Đã cân nhắc | Sửa ở |
|---|---|---|---|---|
| 21 | Chân dung và phòng tạo bằng AI rồi chọn lọc, không dựa trên người thật nào | Gần người thật nhất có thể trong tranh 2D | Vẽ vector bằng code (trông như hoạt hình); ảnh người mẫu có bản quyền | `assets/` |
| 22 | Góc máy ngang vai, người đứng giữa hành lang mờ | Giống như bạn vừa mở cửa và thấy họ | Toàn thân (mặt quá nhỏ); nền trống | `assets/portraits/` |
| 23 | Hai người trẻ nhất (bé Na và Huy) không có hình bị thương hay hóa zombie. Bé Na cũng không bao giờ bị cử đi làm nhiệm vụ | Trẻ em bị thương gây sốc mà không làm game hay hơn | Đối xử như mọi nhân vật | `unharmed`, `child`, `js/cast.js` |
| 24 | Tòa đối diện là mô hình 3D với 36 căn phòng thật, có đồ đạc, cửa và cầu thang gấp khúc. Góc nhìn hơi chếch sang một bên | Nhìn chếch mới thấy tường ngăn và chiều sâu của phòng | Nhìn thẳng (phẳng như tranh); cho xoay tự do quanh tòa nhà (không hợp với việc đang đứng ở cửa sổ) | `js/tower3d.js` |
| 25 | Phân biệt zombie bằng dáng gù, đầu nghẹo, da xanh xám và máu khô | Nhận ra được từ xa mà không cần nhãn hay viền đỏ | Tô viền màu quanh zombie | `haunt`, `js/people3d.js` |
| 26 | Người bị cắn đi khập khiễng, đứng không vững. Rọi ống nhòm gần họ thì sổ tay ghi lại | Thưởng cho người quan sát kỹ | Hiện biểu tượng cảnh báo | `clipFor`, `js/people3d.js` |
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
| 34 | Không có bước build. Thư viện duy nhất là Three.js, để sẵn trong repo | Bấm vào là chạy, dễ sửa, không phụ thuộc máy chủ khác | Phaser, React; tải Three.js từ CDN |
| 35 | Không lưu game giữa chừng | Không thể tải lại để thử đáp án khác. Đêm giờ đã dài hơn nên đây là mục đáng xem lại nhất | Tự động lưu sau mỗi giờ |
| 36 | Chuyển sang tab khác thì game tự tạm dừng | Không chết oan vì một tin nhắn | Chạy tiếp |

## Bổ sung ở đợt sửa thứ hai

| # | Quyết định | Vì sao | Đã cân nhắc | Sửa ở |
|---|---|---|---|---|
| 37 | Zombie khởi đầu uể oải và hung dần tới khoảng 3 giờ sáng | Đầu đêm có thời gian làm quen, cuối đêm vẫn căng. Chậm đều cả đêm thì máy không làm gì cũng thắng 7 trên 10 đêm | Chậm đều cả đêm; giảm số lượng | `HUNGER`, `js/sim.js` |
| 38 | Ba người có thể vào phòng bạn: bé Na, bà Sáu và Phong. Mỗi người có chỗ ngồi và chuyện riêng | Mỗi người một kiểu: bé Na nghe ngóng, bà Sáu có thuốc, Phong là mối nguy | Ai cũng vào được (phòng thành trại tị nạn, mất cảm giác cô độc) | `SEATS`, `js/main.js`; `js/events-more.js` |
| 39 | Người trong phòng chỉ hắng giọng và đợi. Không trả lời thì họ thôi, không mất lòng tin | Họ đang ở ngay cạnh bạn, không việc gì phải vội | Có đồng hồ đếm như ngoài cửa | `ROOM_PATIENCE`, `js/game.js` |
| 40 | Cho Phong vào thì nên nói chuyện với anh ta, vì sau khoảng 40 phút trong game anh ta hóa zombie ngay trong phòng | Bạn thấy trước dấu hiệu và vẫn kịp cứu cánh cửa | Biến đổi bất ngờ; không cho Phong vào | `phong_shiver`, `js/events-more.js` |
| 41 | Trong bóng tối bạn vẫn biết tên người gõ cửa nhờ giọng nói, nhưng không thấy vết cắn | Vẫn theo được câu chuyện mà việc mở cửa đáng sợ hơn | Giấu luôn cả tên | `dark`, `js/main.js` |
| 42 | Zombie trong tòa đối diện mặc đúng quần áo lúc còn sống | Nhận ra người vừa đứng ở cửa sổ hồi nãy | Một bộ zombie chung | `bodyOf`, `js/people3d.js` |
| 43 | Người và zombie bên kia dùng mô hình Microsoft Rocketbox, tóc nhuộm đen cho hợp bối cảnh | Bộ mô hình người giống thật có giấy phép dùng tự do và đủ cử động | Nhân vật khối vuông; mua mô hình riêng | `assets/people/` |
| 44 | Máy không chạy được 3D thì tự chuyển về hình 2D cũ | Không ai bị chặn ngoài cửa | Báo lỗi | `makeTower`, `js/main.js` |
| 45 | Người bên kia đi bộ theo đường thật: qua cửa, vòng theo cầu thang, bước chân khớp tốc độ. Cửa sát cầu thang dời ra phía trước bậc thang | Hết giật và hết đi xuyên tường. Luật chơi và độ khó không đổi | Dùng máy tìm đường tự động (nặng hơn mà tòa nhà chỉ có một kiểu phòng) | `js/motion.js` |
| 46 | Zombie tụ ở chân cầu thang để phá rào chắn, lưng quay về phía bạn, và đứng ngoài cửa để đập cửa | Nhìn là biết chúng đang phá cái gì, và không ai trông như đang đập vào kính | Xếp hàng trên bậc thang, mặt hướng ra kính (bản trước, gây hiểu nhầm) | `zombieGoal`, `js/motion.js` |
| 47 | Mũi tên vàng luôn chỉ Duy, kèm tầng và việc đang làm. Ngoài tầm ống nhòm thì mũi tên nằm ở mép và chỉ hướng | Duy là lý do bạn quan tâm tòa bên kia, nên không phải đi tìm | Chỉ hiện khi cầm ống nhòm; đánh dấu mọi người quen | `friendMark`, `js/main.js` |
| 48 | Duy bị cắn thì nhãn chỉ ghi "trông không ổn" | Giữ hồi hộp mà vẫn công bằng | Ghi thẳng là đã bị cắn | `m_sick`, `js/i18n.js` |
| 49 | Người và zombie có thân thể: giữ khoảng cách khoảng 60 cm, xếp hàng và nhường nhau ở cửa. Chỉ ảnh hưởng hình ảnh | Hết xuyên qua nhau mà độ khó giữ nguyên | Đưa va chạm vào luật chơi (kẹt cửa làm chết người, phải cân bằng lại) | `crowd`, `js/motion.js` |
| 50 | Ai thấy zombie trong phòng thì lùi vào góc xa nhất, co rúm, rồi chống trả khi nó tới gần. Zombie với tay vồ người ở trong tầm | Không ai đứng cạnh nhau như không có chuyện gì. Ai bị cắn vẫn do luật chơi quyết định | Cho người thấy zombie luôn chạy lên tầng (đổi độ khó) | `fear`, `hungerFor`, `js/motion.js` |
| 51 | Khi giáp mặt, người thủ hai tay trước mặt rồi đấm trả, zombie vồ thẳng tới. Người chưa bị áp sát thì trốn riêng từng chỗ | Nhìn là biết ai đánh ai. Bản trước dang tay thẳng và dồn vào một góc nên trông kỳ lạ | Mua thêm cử động đánh nhau thu sẵn | `grapple`, `js/people3d.js`; `fear`, `js/motion.js` |
| 52 | Zombie tìm người dễ tới nhất trên tầng. Có cửa đóng chắn đường thì tới đập cửa, cửa vỡ thì xông vào vồ. Cửa giảm từ 9 xuống 5 điểm bền | Thấy người ở phòng bên là chúng hành động ngay. Cửa yếu hơn để cảnh đập cửa không kéo dài | Cho zombie đi xuyên cửa (mất ý nghĩa của việc khóa cửa) | `stepZombies`, `DOOR_HP`, `js/sim.js` |
| 53 | Người bị zombie chặn lối ra cầu thang thì trốn trong phòng, không chạy qua chúng | Trước đây họ chạy thẳng vào giữa đám zombie | Cho họ liều chạy qua với tỉ lệ sống thấp | `stepPeople`, `js/sim.js` |
| 54 | Duy có sinh hoạt riêng: nhìn xuống đường, nhắn tin, nghe ngóng ở cửa, bồn chồn, suy nghĩ, nói chuyện với hàng xóm. Mỗi việc kéo dài 11 đến 20 giây, có zombie trên tầng thì chỉ nghe ngóng và bồn chồn | Duy trông như người đang sống qua một đêm đáng sợ. Chỉ là hình ảnh, không đổi luật chơi | Cho mọi người trong tòa cùng có sinh hoạt như vậy (nhiều chuyển động hơn, khó nhìn ra điều bất thường) | `Routine`, `js/motion.js` |
| 55 | Duy chỉ vẫy tay khoảng 3 giây khi bạn vừa cầm ống nhòm hoặc vừa cúp máy, cách nhau ít nhất 75 giây | Giữ cảm giác hai người nhìn thấy nhau mà không lặp lại | Bỏ hẳn vẫy tay; chỉ vẫy lần đầu | `Routine`, `js/motion.js` |
| 56 | Việc bạn dặn Duy qua điện thoại là việc thật: Duy đi cầu thang tới nơi, gặp từng người để kiểm tra vết cắn, hoặc khuân đồ ra chất lên rào. Kiểm tra vết cắn và củng cố không còn tung xúc xắc, kết quả là những gì đội làm được | Nhìn qua ống nhòm là thấy lời mình nói có tác dụng | Chỉ diễn hình ảnh, kết quả vẫn may rủi như cũ | `js/crew.js` |
| 57 | Thêm lệnh "đi rủ thêm người vào đội". Tòa càng tin nhau thì càng dễ rủ, người nhát dễ từ chối và phải một tiếng sau mới rủ lại được. Đội tối đa 8 người. Khi không có việc, Duy tự rủ người ở gần cho tới khi đội có 3 người | Có đội là nhờ thuyết phục, và người chơi không bị kẹt nếu quên lệnh này | Người ta tự vào đội khi đủ niềm tin; không giới hạn số người | `meet`, `stepJobs`, `js/crew.js` |
| 58 | Một mình thì rất lâu: củng cố mất khoảng 60 phút trong game, có 4 người theo thì khoảng 25 phút. Kiểm tra vết cắn cả tòa là khoảng 100 và 45 phút. Các việc khẩn khác chậm hơn 1,7 lần và khó thành công hơn khi không có ai giúp | Theo yêu cầu của Chip | Một mình thì không làm được | `slowness`, `handsBonus`, `js/crew.js` |
| 59 | Lệnh mới luôn được làm trước, xong thì Duy quay lại việc đang dở | Gọi báo khẩn mà phải chờ thì vô lý | Xếp hàng theo thứ tự; không cho ra lệnh khi Duy đang bận | `assign`, `js/crew.js` |
| 60 | Đội không xuống dưới rào chắn hay vào tầng có zombie. Người trong đội có chấm vàng trên đầu khi nhìn qua ống nhòm | Duy không chết vì một lệnh mà người chơi không biết là nguy hiểm | Cho đi mọi nơi với rủi ro | `lowest`, `js/crew.js`; `badge`, `js/tower3d.js` |
| 61 | Cảnh 21:46 là một đoạn diễn khoảng 20 giây: zombie phá cửa phòng bảo vệ, ông bảo vệ chống trả rồi bị vồ xuống, hai con khác đi vào sảnh. Người chơi bấm tiếp lúc nào cũng được | Đây là lúc bạn hiểu chuyện gì đang xảy ra, nên phải nhìn thấy chứ không chỉ đọc | Tranh tĩnh; bắt người chơi xem hết | `js/intro.js` |
| 62 | Phòng bảo vệ là chốt kính sáng đèn cạnh lối vào, có biển "BẢO VỆ", không nằm trong nhà | Từ cửa sổ của bạn nhìn chéo xuống, trong nhà bị tường che gần hết | Đặt trong căn tầng trệt | `booth`, `js/tower3d.js` |
| 63 | Ông bảo vệ lớn tuổi, áo xanh nhạt, đội mũ. Sau cảnh mở đầu ông thành một zombie lang thang dưới đường, cửa chốt vẫn đổ và vết máu vẫn còn | Cả đêm nhìn xuống vẫn nhớ chuyện đã xảy ra | Dọn sạch sau cảnh mở đầu | `assets/people/guard.*` |
| 64 | Ai nói chuyện với Duy thì cả hai bước tới chỗ trống giữa phòng, không bị cột hay rèm che, rồi mới bắt đầu nói | Trước đây người kia hay đứng khuất, trông như Duy nói một mình | Bỏ cột và rèm | `face`, `hosted`, `js/motion.js` |
| 65 | Người trong phòng muốn nói chuyện thì có bong bóng ba chấm trên đầu, bấm vào bất cứ chỗ nào trên người họ đều được. Rê chuột thì người đó sáng lên. Phím E vẫn dùng được | Theo yêu cầu của Chip. Vùng bấm rộng nên dễ dùng trên điện thoại | Chỉ bấm được vào bong bóng; giữ thêm nút ở dưới | `#folk`, `js/main.js` |
| 66 | Ai không có gì để nói thì không có ba chấm và không bấm được | Có ba chấm là biết ngay ai đang cần mình | Bấm lúc nào cũng được, họ nói một câu xã giao | `hud`, `js/main.js` |
| 67 | Bản tin hiện thành phụ đề ngay khi phát, chữ chạy theo lời đọc, rồi ở lại thêm 14 giây. Tivi chiếu người dẫn rồi cảnh minh họa. Nghe rồi thì có nút xem lại, không tốn gì | Trước đây nội dung chỉ hiện sau 20 giây chờ, quay đi sớm là mất luôn | Hiện cả bài một lần; chỉ ghi vào sổ tay | `hud`, `js/main.js`, `assets/news/` |
| 68 | Zombie phá rào hoặc cửa có ba kiểu: giáng hai tay, cào liên tục, lao vai vào húc. Hàng sau với tay qua vai hàng trước, rào rung theo | Cử động có sẵn trông như gõ cửa lịch sự | Tìm bộ cử động khác; giữ một kiểu cho tất cả | `lunge`, `assault`, `js/people3d.js` |
| 69 | Cầu thang rộng 5,4 m thay vì 2,9 m, phòng rộng và sâu hơn khoảng 20%. Luật chơi vẫn tính theo cột như cũ | Theo yêu cầu của Chip. Cầu thang là chỗ đông nhất nên được nới nhiều nhất | Phóng to đều cả tòa nhà; bớt số zombie | `wx`, `colOf`, `js/motion.js` |
| 70 | Mỗi zombie ưu tiên người chưa bị ai đuổi. Người bị níu thì chạy chậm còn một nửa | Trước đây cả bầy dồn vào một người, những người khác đi xuyên qua | Người bị níu đứng hẳn lại | `stepZombies`, `js/sim.js` |
| 71 | Thấy zombie thì không ai đi bộ: họ khom người chạy, một tay che đầu. Zombie đứng ngay đầu cầu thang tầng trên thì không ai leo lên. Người đứng sau rào đánh trả qua rào | Đi bộ thong thả giữa bầy zombie trông như không thấy gì | Đứng chết lặng vì sợ | `fear`, `js/motion.js`, `dash`, `js/people3d.js` |
