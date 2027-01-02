# Tia lửa ở đúng đầu nòng
- Trước đây luật bắn dùng chung một điểm phát lửa cho mọi khẩu súng của lính AI: 95 cm trước ngực. Nòng súng trường G43 thật ra dài tới 120 cm, nên lửa lóe ở giữa nòng, và với người đứng trên nóc xe tăng thì lóe cao hơn nòng. Súng lục thì ngược lại, lửa cách đầu nòng 30 cm. Người nhập vai đứng yên thì lệch 4 cm, đúng chỗ đầu ruồi, nên nhìn như lửa phát ra từ ống ngắm. Khi vừa đi vừa bắn thì lửa chạy trước súng khoảng 15 cm.
- Giờ mỗi khẩu có số đo riêng, lúc đứng và lúc quỳ, lấy từ chính mô hình người lính đang cầm súng (`js/sim/muzzle.js`).
- Lúc vẽ, tia lửa bám theo khẩu súng đang nằm trong tay người lính ở đúng khung hình đó và phụt theo hướng nòng (`js/view/muzzle.js`). Nhờ vậy lúc đang đi, đang xoay người, đang đưa súng lên hay nghiêng theo xe tăng thì lửa vẫn ở đầu nòng. Đo lại trên súng trường, tiểu liên, bắn tỉa, súng máy cầm tay và súng lục: lệch 0 cm.
- Quầng lửa nằm ngay trước miệng nòng chứ không trùm lên nó, nên đầu ruồi luôn nhìn thấy được.
- Súng máy trên giá ba chân cũng tính lại theo chỗ nó nằm trên giá, trước đó thấp hơn nòng tới 12 cm khi lính tự dựng giá.
- Sát thương, độ chính xác và nhịp bắn không đổi. `test/muzzle.test.mjs` so số đo với mô hình, nên đổi mô hình súng hay dáng cầm mà quên sửa số đo thì kiểm thử sẽ báo.
- *Đã cân nhắc:* chỉ sửa số đo. Bỏ, vì trận đánh tính 20 bước mỗi giây còn hình vẽ thì mượt hơn, nên người đang đi vẫn lệch gần 20 cm.
