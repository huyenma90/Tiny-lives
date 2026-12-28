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
| E | Mở cửa, nhấc máy, nói chuyện với người trong phòng · Open, pick up, talk to a guest |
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
| `js/events-more.js` | Sự kiện trong phòng bạn và sự kiện bổ sung · Guests and extra events |
| `js/tower3d.js`, `js/people3d.js` | Tòa đối diện và cư dân 3D · The opposite tower in 3D |
| `js/tower.js` | Bản 2D dự phòng, mở bằng `?flat` · Flat fallback |
| `js/main.js` | Giao diện · Interface |
| `docs/DECISIONS.md` | Các quyết định thiết kế · Design decisions |

Mỗi lần merge vào `main`, GitHub Actions chạy test rồi deploy lên GitHub Pages. *Every merge to `main` is tested and deployed.*

## Nguồn hình và phông chữ · Credits

Chân dung và phòng được tạo bằng AI (SDXL-Lightning, giấy phép CreativeML Open RAIL++-M), không dựa trên người thật nào. Phông chữ Be Vietnam Pro, Saira Extra Condensed và Patrick Hand dùng giấy phép SIL OFL, xem `assets/fonts/LICENSES.txt`. *Portraits and rooms are AI-generated and depict no real person.*

Người trong tòa đối diện dùng [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) (MIT, xem `assets/people/LICENSE.txt`), đã giảm chi tiết và vẽ lại da, tóc, vết máu. Đồ họa 3D dùng [Three.js](https://threejs.org) (MIT, xem `vendor/three/LICENSE`). *People in the opposite tower are adapted from Microsoft Rocketbox; 3D uses Three.js. Both are MIT.*
