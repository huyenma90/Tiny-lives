# Bạch tuộc khổng lồ, con lao vào chỗ đông người
- Xuất hiện từ đêm 19 (một con), đêm 20 có hai con. Theo ý Chip nó không trâu (6.500 máu, trong khi Leviathan có 42.000) nhưng trườn rất nhanh: 7,6 m mỗi giây, nhanh nhất trong những con to, băng hết bãi cát trong khoảng 24 giây.
- Cứ 2,5 giây nó tìm lại chỗ có nhiều lính đứng gần nhau nhất (vòng 11 m) và lao tới đó. Nó chỉ đổi hướng khi chỗ mới đông hơn hẳn (gấp 1,35 lần), để không chạy qua chạy lại. Không còn đám đông nào thì nó tìm xe.
- Mười xúc tu, mỗi cái vươn được 14 m. Trước khi đánh, xúc tu giơ cao và các vòng trên đó sáng xanh một giây. Đó là lúc để bắn. Nhiều nhất sáu cái giơ lên cùng lúc, bốn cái còn lại giữ thân.
- Trúng lính thì xúc tu quấn hơn hai vòng quanh người, nhấc lên cao cho cả trận địa nhìn thấy, rồi đưa vào miệng sau 3,6 giây. Người bị ăn là mất hẳn, không cứu được. Ai kịp chạy khỏi chỗ bị nhắm 1,7 m thì thoát.
- Mỗi xúc tu là một mục tiêu riêng (300 máu). Bắn đứt thì người rơi xuống, bị thương nhẹ và đánh tiếp. Mỗi xúc tu đứt làm thân mất 7% máu, mất sáu cái là nó chết. Xúc tu đang nằm trên đất thì không bắn trúng được, để lính không phí đạn.
- Hai đến ba xúc tu cuốn quanh một chiếc xe, nhấc lên 3,6 m rồi bóp, mỗi giây mất 13% máu xe. Xe bị nhấc thì không chạy và không bắn được. Còn một xúc tu thì không đủ sức giữ: xe rơi xuống và hỏng thêm 12%.
- Lính do người chơi nhập vai bị xúc tu quật (55 máu) chứ không bị nhấc đi, vì mất quyền điều khiển vài giây rồi chết thì rất bực.
- Nó đi qua được công sự thấp và làm đổ rào, nhưng không đánh công sự hay sở chỉ huy.
- Lúc vẽ, mỗi xúc tu là một mô hình thẳng dài 14 m được uốn theo một đường 81 điểm tính lại mỗi khung hình (`js/view/kraken.js`), cùng cách với con trùng cát. Nhờ vậy xúc tu quấn khít quanh người và xe ở mọi khoảng cách, điều mà chuyển động dựng sẵn không làm được.
- Hình, da và chuyển động thân được nặn bằng mã, không lấy từ mô hình của ai: `python tools/bake/beasts/kraken.py body arm`.
- *Đã cân nhắc:* cho xúc tu kéo lính ra khỏi lô cốt kín. Bỏ, vì lô cốt cần là chỗ trú chắc chắn trước con này. Lính trong hố cá nhân và hào thì vẫn bị kéo lên.

# Đêm 20 có mọi loài
- Theo ý Chip, đêm 20 có đủ 19 loài từng xuất hiện. Có bài kiểm tra giữ điều này: thêm loài mới mà quên đêm 20 thì bài kiểm tra báo.
- Nhiều loài hơn nhưng ít con hơn mỗi loài: tổng máu cả đêm giảm gần một nửa (từ khoảng 4,6 xuống 2,5 triệu) và đợt cuối dứt ở 83% đêm, không phải 94%. Lý do là sau khi trời sáng người chơi còn phải cầm cự hai phút với những con còn sống trên bãi.
- Đo bằng bản lưu đầu đêm 20 và người chơi máy giỏi (`normandy/dem20/` trong thư mục dự án), hạt 11, 21, 31: trận nào cũng thắng, sở chỉ huy còn 99 đến 100%, còn 130 đến 151 lính. Lúc trời sáng còn khoảng 725 đến 770 con trên bãi. Bạch tuộc ăn 7 đến 9 người, Áo trắng biến 8 đến 9 người.

# Đêm 19
- Một Bạch tuộc thay cho một số goonch, và bớt 25 ripper. Đo cùng cách: số lính mất trước khi có ba con mới là 276, 194 và 195, sau là 204, 173 và 235. Trận nào cũng thắng.
