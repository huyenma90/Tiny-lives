# Những sinh mạng nhỏ bé · Tiny Lives

Game chiến thuật sinh tồn trong một đêm. Bạn ở căn hộ cao và xa nhất của một tòa chung cư, từ 22:00 tới 06:00. Tòa của mình thì chỉ biết qua lời kể của người gõ cửa. Tòa đối diện thì nhìn được qua ống nhòm. Hãy giữ cho càng nhiều người sống tới sáng càng tốt.

*A one-night survival strategy game in Vietnamese and English. You hear about your own tower only from whoever knocks; the tower opposite you can watch through binoculars. Keep as many people alive as you can until dawn.*

**Chơi / Play:** https://huyenma90.github.io/Tiny-lives/

## Điều khiển · Controls

| Phím / Key | |
|---|---|
| ← → | Quay mặt giữa cửa sổ, bàn điện thoại, tivi, cửa phòng · Turn around the room |
| Space | Tạm dừng · Pause |
| 1 2 3 4 | Chọn câu trả lời · Pick an answer |
| E | Mở cửa hoặc nhấc máy · Open the door or pick up |
| B, kéo chuột / drag, W A S D | Ống nhòm · Binoculars |
| N / M | Sổ tay / tắt tiếng · Notebook / mute |

Chơi được bằng cảm ứng trên điện thoại. *Touch works too.*

## Chạy trên máy · Run locally

Không cần cài gì ngoài Node 22. *Node 22 is the only requirement.*

```
npm start        # http://localhost:8080
npm test         # kiểm tra luật chơi và lời thoại
npm run balance  # cho máy chơi hàng trăm đêm để xem độ khó
```

`?seed=123` lặp lại đúng một đêm. *replays the same night.*

## Mã nguồn · Code

| | |
|---|---|
| `js/sim.js` | Hai tòa nhà: zombie, cư dân, rào chắn, lây nhiễm · Both towers |
| `js/game.js` | Đồng hồ, gõ cửa, điện thoại, nhiệm vụ, sổ tay, ending · The night |
| `js/events.js` | Mọi sự kiện, lựa chọn và lời thoại · All events and dialogue |
| `js/cast.js` | Cư dân có tên và năng lực của họ · Named residents |
| `js/tower.js` | Vẽ tòa đối diện · Draws the opposite tower |
| `js/main.js` | Giao diện · Interface |
| `docs/DECISIONS.md` | Các quyết định thiết kế · Design decisions |

Mỗi lần merge vào `main`, GitHub Actions chạy test rồi deploy lên GitHub Pages. *Every merge to `main` is tested and deployed.*

## Nguồn hình và phông chữ · Credits

Chân dung và phòng được tạo bằng AI (SDXL-Lightning, giấy phép CreativeML Open RAIL++-M), không dựa trên người thật nào. Phông chữ Be Vietnam Pro, Saira Extra Condensed và Patrick Hand dùng giấy phép SIL OFL, xem `assets/fonts/LICENSES.txt`. *Portraits and rooms are AI-generated and depict no real person.*
