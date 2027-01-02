# Lính phải đứng cạnh thì công trình mới được xây
- Trước đây thanh vàng có lúc chạy khi chưa có ai tới nơi. Mỗi nhịp game chỉ tìm đường cho tám người, để không bị giật. Khi đông lính cùng nhận việc, ai chưa tới lượt thì không có đường đi, và game tưởng người đó đã tới nơi nên cho xây luôn từ chỗ đang đứng. Đo với 60 tới 120 lính thì có người xây từ cách 150 mét.
- Giờ xây hay sửa gì cũng phải ở trong tầm tay (`atHand` trong `js/sim/mend.js`). Ai chưa có đường thì đứng chờ vài phần mười giây rồi tìm lại.
- Việc nhỏ cần hai người, việc lớn cần bốn người. Ai thấy đã đủ người gần hơn mình đang đi thì ở lại chỗ của mình. Không có luật này thì 100 lính cùng bỏ vị trí chạy ra xây một hàng bao cát.
- Nhờ chia việc như vậy, 12 lính với 14 công trình rải khắp bãi giờ xây xong hết trong khoảng 50 giây. Trước đây họ đi cả đám từ chỗ này sang chỗ khác, hết giờ vẫn còn 2 tới 5 cái dở dang.
- Công trình ở xa vì thế xong muộn hơn lúc trước khi đông lính: lính phải chạy ra tận nơi, khoảng 3,5 mét mỗi giây.
- Nạp đạn cũng mắc đúng lỗi này: người hết đạn mà chưa tìm được đường thì được nạp đầy tại chỗ, có lần cách điểm nạp gần 75 mét. Giờ phải tới sát điểm nạp mới được nạp. Nếu tới nơi mà xe bán xích chở đạn đã chạy mất thì tìm điểm nạp khác gần nhất.
- *Đã cân nhắc:* chỉ giấu thanh vàng cho tới khi có người tới. Bỏ, vì công trình vẫn tự mọc lên mà không có ai xây.
