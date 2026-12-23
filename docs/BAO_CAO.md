# Báo cáo tiến độ: Hố Rỗng: Cơn Đói

**Link chơi:** https://kietbuithui-coder.github.io/DonHangCuaBaoTran/

GitHub báo trang đã dựng xong từ bản mới nhất trên `main` (PR #4 đã merge). 147 bài kiểm thử đạt ở bản đó.

**Cập nhật sau báo cáo (PR #5, chưa merge):** lính canh đi vòng đồ đạc và tù nhân tránh ông ta; 6 sự việc bằng hình; câu chuyện ông già qua 4 cảnh; đánh hai người một lúc; việc vặt chuyển gói và hạ đối thủ; 4 kiểu phòng mới; đảo chuỗi mở khoá; lửa và chướng ngại cháy khi bạo loạn; README đã sửa. Bảng "Còn lại" bên dưới viết trước các thay đổi này; phần còn thực sự thiếu nằm ở mục "Known gaps" của `docs/ROADMAP.md`.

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
| 1 | Chơi thử và cân bằng (đồ giảm một nửa, lính canh, không hướng dẫn) | Chưa ai đánh giá độ khó của bản này | Bạn chơi, mình chỉnh |
| 1 | Thử trên điện thoại thật, Safari, Firefox | Chưa kiểm tra | Bạn |
| 2 | Thêm sự kiện nhìn thấy được | Mới có 5 loại và viên gạch 3 nấc, nhanh lặp | Code |
| 2 | Lính canh khôn hơn, người khác phản ứng khi hắn tới | Hắn đi thẳng, người xung quanh lờ đi | Code |
| 2 | Cốt truyện có cảnh và nhân vật | Hiện chỉ là chữ | Code |
| 2 | Cập nhật `README.md` | Còn nhắc màn hướng dẫn và các bảng sự kiện đã bỏ | Code |
| 3 | Phòng khác hình dạng, chuỗi mở khoá đa dạng | Tầng nào cũng giống nhau | Code |
| 3 | Việc vặt nhiều kiểu, phòng riêng cho bạo loạn | Việc vặt mới chỉ là đi lấy đồ | Code |
| 3 | Đánh nhiều người, quan hệ giữa các NPC | Chưa có | Code |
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
2. Thêm ít nhất 8 sự kiện nhìn thấy được, có cái xảy ra ở hành lang và các khu,
   có cái để lại hậu quả cho những ngày sau.
3. Lính canh đi vòng qua chướng ngại; người trong phòng phản ứng khi hắn tới
   (giấu đồ, ngừng đánh, lảng đi).
4. Kể cốt truyện bằng cảnh và nhân vật trong game.
5. Phòng có hình dạng khác nhau; chuỗi mở khoá khác nhau giữa các tầng.
6. Việc vặt nhiều kiểu hơn; phòng riêng khi bạo loạn; đánh nhau nhiều người.
7. Cập nhật README.md cho đúng với game hiện tại.

Ràng buộc:
- Mọi tầng luôn giải được, có test trên nhiều seed.
- Cùng seed cho cùng kết quả; save cũ nâng cấp được.
- Chữ tiếng Việt và tiếng Anh; chơi được bằng chuột, bàn phím, cảm ứng.
- Chạy npm test và npm run build, xem lại bằng ảnh chụp trong trình duyệt.
- Cập nhật ROADMAP, ghi rõ phần chưa làm và chưa kiểm chứng.
```
