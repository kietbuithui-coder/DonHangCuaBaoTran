# Báo cáo tiến độ: Hố Rỗng: Cơn Đói

**Link chơi:** https://kietbuithui-coder.github.io/DonHangCuaBaoTran/

GitHub báo trang đã dựng xong từ bản mới nhất trên `main` (PR #4 đã merge). 147 bài kiểm thử đạt ở bản đó.

**Trong PR #5, chưa merge (link chơi vẫn là bản cũ):** lính canh và người trong phòng đi vòng vật cản; tù nhân tránh lính canh; 6 sự việc bằng hình; câu chuyện ông già qua 4 cảnh; hình vẽ trên 10 mảnh ghi chép; đánh hai người một lúc; việc vặt chuyển gói và hạ đối thủ; 4 kiểu phòng mới; đảo chuỗi mở khoá; lửa và chướng ngại cháy khi bạo loạn; README đã sửa. 169 bài kiểm thử đạt.

**Nguồn đối chiếu:** `docs/ROADMAP.md` và `docs/EXPANSION_PROMPT.md`. Trong repo không có prompt gốc đầy đủ của dự án, nên báo cáo này không đối chiếu từng dòng với nó.

"Cơ bản" nghĩa là chạy được nhưng còn đơn giản, chưa được người chơi thật đánh giá.

## 1. Đã làm

| Giai đoạn | Nội dung | Mức |
|---|---|---|
| 0–1 | Phòng giam, di chuyển, đói/khát/máu/thể lực, nấu ăn, bệnh, túi đồ, ngủ, lồng tiếp tế, lưu game, tiếng Việt/Anh, âm thanh tổng hợp | Xong |
| 2 | Bạn tù: tính cách, tranh đồ, trao đổi, trộm ban đêm, chết và thay người | Xong |
| 3 | Đánh nhau thời gian thực, vũ khí, chảy máu, băng bó, đầu hàng, bỏ chạy | Xong |
| 4 | Nhiều phòng theo seed, khoá, leo tầng, nhà tù 30–100 tầng | Xong |
| 5 | Năm phe, danh tiếng, phí qua đường, mua bán bằng đổi đồ | Cơ bản |
| 6 | Mảnh ghi chép, mười kết thúc, sổ tay | Cơ bản |
| Mở rộng | Phòng sau, thẻ gác → cầu chì → điện, câu đố, bẫy, bản đồ, người biết phản ứng | Xong |
| 7 | Chế độ vô tận | Cơ bản |
| Thêm | Việc vặt, gia nhập phe, bạn tù đi cùng, chế đồ, cưa xích lồng, cảnh khám phòng | Cơ bản |
| 8 | Hai phe đánh nhau, ba cấp bậc trong phe, kẻ trộm | Cơ bản |
| Điện thoại | Toàn màn hình, chỉnh cỡ nút, bố cục cảm ứng | Chưa thử máy thật |
| 9 | Ít đồ hơn, lính canh, mỗi ngày một khu, nội quy trên tường, suy nghĩ thay hướng dẫn, sự kiện bằng hình | Cơ bản |

## 2. Còn lại

| Ưu tiên | Việc | Vì sao | Ai làm |
|---|---|---|---|
| 1 | Chơi thử và cân bằng độ khó | Chưa có người chơi thật đánh giá | Bạn chơi, mình chỉnh |
| 1 | Thử trên điện thoại thật, Safari, Firefox | Mới chỉ giả lập kích thước trên Chromium | Bạn |
| 3 | Phòng riêng cho bạo loạn | Bạo loạn mới đổi hành lang | Code |
| 3 | Nhận nhiều việc vặt cùng lúc | Mỗi lúc chỉ một việc | Code |
| 3 | Cảnh riêng cho các kết thúc và phe | Chỉ truyện ông già có cảnh | Code |
| 3 | Lồng tiếng, chỉnh âm thanh | Giọng nói chỉ là tiếng ậm ừ | Cần người nghe |

## 3. Prompt đầy đủ cho phần còn lại

Chép nguyên khối dưới đây để giao việc tiếp.

```text
Phát triển tiếp game "Hố Rỗng: Cơn Đói" (repo kietbuithui-coder/DonHangCuaBaoTran).
Đây là công việc phức tạp, yêu cầu chỉn chu nghiêm túc. Trả lời bằng tiếng Việt.

Hiện trạng: game sinh tồn trong nhà tù thẳng đứng, JavaScript thuần, đóng gói thành HoRong.html.
Đọc docs/ROADMAP.md, docs/ARCHITECTURE.md, docs/ART_BIBLE.md trước khi làm.

Giữ nguyên các quyết định đã có:
- Đồ lục được phải khan hiếm.
- Ra ngoài mỗi ngày chỉ được vào một khu, có lính canh đi theo.
- Nội quy dán trên tường cho tù nhân đọc.
- Không hướng dẫn người chơi; chỉ thỉnh thoảng hiện suy nghĩ của nhân vật chính.
- Sự kiện phải là hình ảnh thật trong game, không phải bảng chữ khó hiểu.

Việc cần làm, theo thứ tự:
1. Sửa theo phản hồi chơi thử của tôi: [ghi vào đây: chết vì gì, đoạn nào chán, đoạn nào không hiểu].
2. Phòng sự kiện riêng khi bạo loạn.
3. Nhận nhiều việc vặt cùng lúc.
4. Cảnh trong game cho các kết thúc.

Ràng buộc:
- Mọi tầng luôn giải được, có test trên nhiều seed.
- Cùng seed cho cùng kết quả; save cũ nâng cấp được.
- Chữ tiếng Việt và tiếng Anh; chơi được bằng chuột, bàn phím, cảm ứng.
- Chạy npm test và npm run build, xem lại bằng ảnh chụp trong trình duyệt.
- Cập nhật ROADMAP, ghi rõ phần chưa làm và chưa kiểm chứng.
```
