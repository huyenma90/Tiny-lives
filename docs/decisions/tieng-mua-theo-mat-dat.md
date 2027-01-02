# Tiếng mưa theo mặt đất và độ zoom
- Trước đây chỉ có một tiếng mưa, to như nhau ở mọi nơi và mọi độ zoom. Nó ghép từ những giọt nước rời nên nghe gần với vòi nước rỉ hơn là mưa (một mô hình nhận diện âm thanh cũng xếp như vậy, còn bốn tiếng mới thì nó nhận ra là mưa).
- Giờ có bốn tiếng (`assets/sound/rain-*.mp3`): mưa xuống **biển** có tiếng lóc bóc của bọt nước, mưa xuống **cát** là tiếng lộp độp trầm và khô, mưa xuống **cỏ và đất** lách tách trên lá, và tiếng mưa **trên trời** đều, trầm, nhỏ.
- `js/rainfall.js` lấy 15 điểm quanh chỗ máy quay đang nhìn để biết ở đó là biển, cát hay đất. Ở mép nước thì nghe cả hai.
- Từ 8 mét trở lại thì giọt mưa to nhất, từ 80 mét trở ra thì không còn nghe giọt nào, chỉ còn tiếng mưa trên trời. Tiếng trên trời nhỏ hơn tiếng mưa cũ khoảng 9 dB, tiếng mưa khi zoom sát to hơn tiếng cũ.
- Nhập vai thì nghe mưa quanh chân mình. Vào nhà hay lô cốt thì tiếng mưa đục và nhỏ đi.
- Phim bản đồ mở đầu không có mặt đất nào gần máy quay nên chỉ có tiếng mưa trên trời, to bằng trước.
- Mọi bản thu đều là CC0 trên Freesound, lấy qua bộ FSD50K, tên từng người có trong "Nguồn mô hình". Không tìm được bản thu mưa trên cát dùng tự do, nên tiếng đó ghép từ giọt nước rơi xuống giấy và tiếng mưa trên cỏ đã bỏ dải cao.
- *Đã cân nhắc:* dùng thẳng một bản thu mưa dài cho mỗi nơi. Bỏ, vì các bản thu tự do đều lẫn tiếng xe, tiếng chim hoặc tiếng rè, và người chơi đã không thích tiếng xè xè.
- *Đã cân nhắc:* tính theo độ cao của máy quay thay vì khoảng cách tới chỗ đang nhìn. Bỏ, vì nghiêng máy quay nhìn ngang từ xa cũng làm mưa to lên dù chưa zoom.
