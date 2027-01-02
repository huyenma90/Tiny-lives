# Mỗi người lính một tính cách
- Mỗi người lính có một, hai hoặc ba tính cách, bốc ngẫu nhiên lúc mới tới và giữ tới khi ngã xuống. Khoảng một phần ba có một, gần một nửa có hai, còn lại có ba.
- Có 24 tính cách, xếp thành 12 cặp trái ngược. Không ai có cả hai nửa của một cặp. Vài tính cách khác cũng không đi chung vì đá nhau, ví dụ Nhút nhát với Săn quái to, hay Siêng năng với Hay ngủ gật.
- Không tính cách nào chỉ tốt hoặc chỉ xấu, theo lời Chip. Cái nào cũng có lúc được việc và lúc hỏng việc:

| Cặp | Lúc được việc | Lúc hỏng việc |
| --- | --- | --- |
| **Liều mạng** | gần như không biết sợ, quái ngoài tầm bắn thì lao lên phía trước để bắn | bỏ chỗ nấp nên dễ bị vây |
| **Nhút nhát** | chạy rút lui nhanh hơn 35% | quái bé tới gần cũng hoảng |
| **Săn quái to** | nhắm quái to trước, bắn trúng hơn 30%, ít sợ chúng | hay bắn trượt quái bé |
| **Sợ quái to** | bắn trúng quái bé hơn 20% | thấy quái to thì hoảng nhanh hơn 70% |
| **Tỉ mỉ** | bắn trúng hơn 25% | bắn chậm hơn 20%, thay đạn chậm |
| **Nóng vội** | bắn nhanh hơn 30%, thay đạn nhanh hơn 35% | hay bắn trượt, mau hết đạn |
| **Nhanh chân** | chạy nhanh hơn 20% | vừa chạy xong thì bắn kém trong 3 giây |
| **Chậm mà chắc** | đã vào vị trí thì bắn trúng hơn 13% | chạy chậm hơn 16% |
| **To xác** | khỏe hơn 30% | quái nhắm vào trước |
| **Gầy nhom** | quái ít để ý | yếu hơn 20% |
| **Mắt cú** | trong tối nhìn xa hơn 50%, bắn trúng hơn 30% | dưới đèn sáng thì bắn kém |
| **Quáng gà** | chỗ sáng đèn bắn trúng hơn 18% | trong tối nhìn gần và bắn kém |
| **Truyền lửa** | người đứng cạnh đỡ sợ, mau bình tĩnh | ngã hoặc bỏ chạy thì xung quanh hoảng gấp đôi |
| **Bi quan** | đồng đội ngã hay đêm trước thua đau cũng không nao núng | người đứng cạnh lâu hết sợ hơn |
| **Sói đơn độc** | ở một mình thì ít sợ, bắn trúng hơn 15% | đông người thì bắn kém |
| **Sợ cô đơn** | có hai đồng đội ở cạnh thì vững, bắn trúng hơn 12% | một mình thì hoảng nhanh hơn 70% |
| **Siêng năng** | xây nhanh hơn 40%, đi xây cả giữa trận | hay rời chỗ bắn |
| **Lười biếng** | ở yên lâu thì bình tĩnh và bắn trúng hơn 10% | để người khác đi xây trước, xây chậm hơn 35% |
| **Thù dai** | đồng đội ngã thì nổi giận 12 giây: hết sợ, bắn nhanh hơn 35% | lúc đó hay lao ra khỏi chỗ nấp, bắn kém chính xác |
| **Mềm lòng** | lúc yên ắng thì băng bó cho người đứng cạnh | đồng đội ngã thì đứng sững gần 2 giây |
| **Cứng đầu** | ít sợ, giữ chỗ lâu, không chạy theo người khác | không nghe lệnh của người chơi, của sĩ quan hay của sở chỉ huy |
| **Kỷ luật** | có lệnh hoặc có sĩ quan thì vững, bắn trúng hơn 12% | không ai ra lệnh thì bắn kém |
| **Bồn chồn** | phát hiện quái từ xa hơn 30% | cứ một lúc lại đổi vị trí |
| **Hay ngủ gật** | ngủ xong thì khỏe ra, bắn trúng hơn 20% trong 25 giây | yên ắng là ngủ, quái tới sát mới dậy |

- Tính cách chỉ bốc trong những cái có nghĩa với binh chủng đó: súng cối không có Liều mạng, xạ thủ súng máy không có Siêng năng. Quân y có lời giải thích riêng, ví dụ quân y Liều mạng dám vào chỗ nguy hiểm để cứu người.
- Lính Cứng đầu không vào tiểu đội của sĩ quan, không theo lệnh điều quân của người chơi hay của sở chỉ huy, và không lên xe theo lệnh. Chọn cả nhóm rồi ra lệnh thì những người khác vẫn đi, người cứng đầu ở lại, và có dòng báo ai không nghe. Người chơi vẫn nhập vai được vào họ.
- Những người có mặt ngay từ đầu chiến dịch không ai Cứng đầu, và trong lúc hướng dẫn thì ai cũng nghe lệnh. Nếu không, lệnh đầu tiên người chơi học có thể không chạy.
- Tính cách nhân thêm vào hệ số sợ và bắn trúng đã có của cấp bậc, không ghi đè. Cú hoảng trước quái bé của người Nhút nhát dùng chung với luật lính mới trong `recruit.js`, nên không bị tính hai lần.
- Trong game:
  - Bấm vào một người thì hiện hồ sơ: tên, cấp bậc, tính cách bằng chữ vàng, số quái đã hạ, số ngày sống sót. Quân y thì là số người đã cứu. Dưới mỗi tính cách có một câu lúc được việc (tam giác hướng lên) và một câu lúc hỏng việc (tam giác hướng xuống). Màn hình nhỏ chỉ hiện tên tính cách, bấm vào thì mở hai câu đó.
  - Khi một người làm việc chỉ tính cách đó mới làm, như lao lên hoặc ngủ gật, tên tính cách hiện chữ vàng trên đầu họ.
  - Danh sách đơn vị và danh sách người đã ngã cũng ghi tính cách.
- Lính trong bản lưu cũ chưa có tính cách thì được bốc theo tên và theo chiến dịch, nên mở lại bao nhiêu lần cũng ra đúng những tính cách đó.
- Tính cách bốc bằng bộ số ngẫu nhiên riêng, không đụng tới bộ số của trận đánh. Trong code, các số nằm ở `TRAITS` trong `js/sim/traits.js`. Thêm một tính cách là thêm một dòng ở đó và ba dòng chữ trong `i18n.js`. `new Sim({ plain: true })` cho ra lính không có tính cách, dùng cho các bài kiểm tra đo những gì chung cho mọi người lính, và cho các đoạn phim.
- Đo bằng người chơi máy, 24 đội quân từ đêm 5 đến đêm 8, mỗi đội đánh hai lần cùng một đêm, có và không có tính cách (trước khi gộp luật sợ thì bắn kém ở PR 114):
  - Cả hai bên đều thắng 24 trên 24, sở chỉ huy không mất máu.
  - Mỗi đêm mất trung bình 22 người khi có tính cách và 18 khi không có. Từng cặp lệch rất nhiều về cả hai phía, từ ít hơn 40 người tới nhiều hơn 36 người, nên chưa chắc độ khó có tăng. Nếu có thì tăng ít.
  - So với người cùng binh chủng, lính Siêng năng và Liều mạng dễ ngã hơn khoảng 10 đến 12 điểm phần trăm, vì họ ra ngoài xây hoặc lao lên giữa trận. Các tính cách khác lệch không quá 6 điểm.
- *Đã cân nhắc:* chia thành 12 tính cách tốt và 12 tính cách xấu như lời nhờ đầu tiên. Bỏ sau khi Chip nói không cần phân biệt.
- *Đã cân nhắc:* cho Sói đơn độc né người khác mạnh hơn. Bỏ, vì họ chạy hẳn sang cánh khác để được ở một mình.
- *Đã cân nhắc:* cho Bồn chồn nhìn xa hơn cả trong sương mù. Bỏ, vì sương mù phải che mắt mọi người như nhau.
