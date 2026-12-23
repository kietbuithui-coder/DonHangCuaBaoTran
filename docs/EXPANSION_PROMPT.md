# Prompt mở rộng: "Tầng sâu hơn, người biết phản ứng"

Bạn đang phát triển tiếp Hố Rỗng (JavaScript thuần, lõi chạy được không cần DOM, có test).
Mục tiêu: mỗi tầng phải là một bài toán để giải, không chỉ là vài phòng để lục; người trong đó phải để ý việc bạn làm.

## 1. Cấu trúc phòng
- Thêm hành lang sau và các phòng mới: buồng điện, trạm gác, phòng lưu trữ, phòng ngủ tập thể, bếp bỏ hoang.
- Càng sâu tầng càng nhiều phòng (tầng nông 11, tầng giữa 12, tầng đáy 13).
- Có bản đồ: chỉ hiện phòng đã vào, cửa đã thấy, loại khoá và chỗ đang đứng.

## 2. Độ khó và độ phức tạp
- Chuỗi giải nhiều bước: tìm thẻ gác (giấu trong một phòng) → mở trạm gác → lấy cầu chì → giải khoá buồng điện
  → lắp cầu chì bật điện → phòng lưu trữ mới mở.
- Câu đố thứ tư: xếp ký hiệu theo manh mối logic, chỉ có một đáp án.
- Bẫy nhìn thấy được: hơi nước phụt theo nhịp; sàn nhiễm điện khi đang bật điện (bật điện là một lựa chọn đánh đổi).
- Sự kiện theo ngày: mất điện, căng thẳng (người dễ gây sự hơn), đình chiến (không thu phí).

## 3. NPC phản ứng
- Đi lại trong phòng, quay nhìn khi bạn tới gần.
- Thấy bạn lục đồ trước mặt: nhắc lần đầu, lần sau trở mặt.
- Thấy bạn cầm vũ khí: bảo cất đi, không cất thì gây sự.
- Đồ ăn rơi dưới đất: người đói đi tới nhặt và nhớ ơn (dùng để dụ lính gác được).
- Người Giữ băng vết thương cho bạn.
- Nghe tin bạn giết người: kẻ nhát sợ và nộp đồ, kẻ dữ tấn công.
- Đánh nhau thì chạy qua cửa được; kẻ hung hăng đuổi theo.
- Bạn tù đói thì ăn đồ dưới sàn; không tin bạn thì lục hòm khi bạn đi vắng.

## Ràng buộc
- Mọi tầng phải luôn giải được (thẻ và cầu chì không bao giờ nằm sau chính cánh cửa cần chúng). Có test trên nhiều seed.
- Cùng seed cho cùng kết quả; save cũ nâng cấp được.
- Chữ tiếng Việt và tiếng Anh; chơi được bằng chuột, bàn phím, cảm ứng.
- Làm bản cơ bản trước, ghi rõ phần chưa làm và chưa xác minh.
