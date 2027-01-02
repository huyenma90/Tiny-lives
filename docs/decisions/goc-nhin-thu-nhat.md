# Góc nhìn thứ nhất: toàn màn hình là mắt người lính, chỉ thấy hai tay cầm súng

Áp dụng cho mọi người nhập vai được: súng trường, tiểu liên, bắn tỉa, phun lửa, sĩ quan, kể cả khi sĩ quan đứng trên xe tăng và khi cầm ổ súng máy hoặc súng máy trong lô cốt.

- Nhập vai là vào thẳng góc nhìn này. Trước đây chỉ sĩ quan được vậy, các lính khác bắt đầu bằng camera sau vai. Trên máy tính phím V vẫn đổi sang camera sau lưng và đổi lại. Trên điện thoại chỉ có góc nhìn thứ nhất.
- Hai tay và khẩu súng được đặt riêng cho mắt người chơi trong từng khung hình (`js/view/hands.js`). Thân người không hiện ra, chỉ còn bóng đổ dưới đất. Lính khác nhìn vào vẫn thấy đủ cả người.
- Giữ chuột phải thì súng đưa lên ngang mắt, đầu ruồi và khe ngắm nằm đúng tâm màn hình, và dấu thập trắng biến mất vì đã có đầu ruồi. Lính bắn tỉa nhìn qua ống kính, sĩ quan nhìn qua ống nhòm như cũ.
- Khi chạy, súng bắt chéo trước ngực. Thay đạn thì thấy tay trái rút băng cũ, lấy băng mới ở túi, lắp vào rồi kéo khóa nòng. Kar98k thì kéo khóa nòng sau mỗi phát và nạp từng viên.
- Lửa đầu nòng và tia lửa của súng phun lửa bắt đầu ở đúng đầu nòng đang thấy.
- Leo thang thì hai tay nắm từng bậc. Trèo tường thì hai tay chống lên mặt tường. Lúc đó súng ở sau lưng.
- Ở ổ súng máy và lô cốt, khi chưa ngắm thì mắt lùi ra sau 25 xentimét, vì trước đây đứng sát quá nên không thấy tay.
- Súng luôn vẽ trước mọi vật, nên đứng sát tường nòng súng không chui vào tường.
- *Đã cân nhắc:* dùng luôn thân người ngoài trận và chỉ giấu cái đầu, như trước. Bỏ, vì khi chạy súng và tay đâm vào mặt, khi cúi xuống thì thấy bụng rỗng, và khi ngắm đầu ruồi không nằm ở tâm.
- *Đã cân nhắc:* cho sĩ quan cầm súng lục một tay như sĩ quan thật thời đó. Bỏ, vì góc nhìn này cần thấy hai tay, nên tay trái đỡ dưới băng đạn.
