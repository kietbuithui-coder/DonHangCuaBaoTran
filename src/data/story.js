// The pit's story, told in scraps left behind locks, and the ways a run can end.
export const FRAGMENTS = 10;
export const TRUTH_NEEDS = 7; // scraps needed to understand what you are looking at
export const BEAST_KILLS = 3;
export const ENDING_IDS = ['truth', 'together', 'alone', 'beast', 'shutdown', 'faithful', 'swallowed', 'chain', 'exodus', 'keeper'];

export const STORY = {
  vi: {
    fragments: [
      'Phiếu nhận: “Đối tượng tình nguyện. Thời hạn: đến khi có kết quả.” Chỗ ký tên bỏ trống.',
      'Sổ bếp: mỗi ngày một mâm, đủ cho tất cả — nếu tầng nào cũng chỉ lấy phần mình.',
      'Biên bản: “Không can thiệp khi có bạo lực. Can thiệp làm sai số liệu.”',
      'Thư chưa gửi: “Con đếm được hơn tám mươi tầng rồi mẹ ạ. Con không còn tin con số trên tường.”',
      'Sơ đồ: lồng tiếp tế không đi lên từ Đáy. Nó được thả từ trên xuống, rồi đi vào một buồng máy dưới cùng.',
      'Ghi chú của người vận hành: “Khẩu phần giảm theo đúng kế hoạch. Theo dõi xem họ đổ lỗi cho ai.”',
      'Băng ghi âm chép tay: “Tầng trên không xấu hơn. Họ chỉ được ăn trước.”',
      'Danh sách ca trực: tên cuối cùng bị gạch cách đây bốn năm. Không ai còn đứng xem. Máy vẫn chạy.',
      'Bản thiết kế: một cầu dao tổng nằm trong buồng máy ở tầng đáy. Cửa thoát ở tầng một mở từ bên trong.',
      'Chữ viết bằng than: “Mang những gì mày biết lên trên. Hoặc xuống dưới mà tắt nó đi.”',
    ],
    endings: {
      chain: ['Sợi xích', 'Bạn leo theo đoạn xích đứt, tay rách toạc qua từng tầng. Không ai thả được gì xuống nữa. Ở trên cùng, người ta đang nhìn xuống và không hiểu chuyện gì.'],
      exodus: ['Cả Hố cùng leo', 'Bạn thả dây xuống. Rồi tầng dưới thả dây xuống nữa. Những kẻ từng giành nhau một mẩu bánh giờ giữ đầu dây cho nhau.'],
      keeper: ['Người cuối giữ mâm', 'Không còn lồng nào tới. Bạn chia những gì còn lại qua khe gạch, từng miếng một, và họ bắt đầu gọi bạn bằng một cái tên khác.'],
      truth: ['Người làm chứng', 'Bạn bước ra ánh sáng với những mảnh giấy giấu trong áo. Lần này có người phải trả lời.'],
      together: ['Hai cái bóng', 'Cửa mở. Hai người nheo mắt cùng một lúc. Không ai nói gì, và không ai cần nói.'],
      alone: ['Ánh sáng', 'Bạn thoát ra. Phía sau, tiếng chuông mâm cơm vẫn reo đúng giờ.'],
      beast: ['Con thú', 'Bạn thoát ra. Ngoài đó không ai biết bạn đã làm gì để sống. Bạn thì biết.'],
      shutdown: ['Tắt máy', 'Cầu dao sập xuống. Lần đầu tiên sau nhiều năm, mọi cánh cửa trong Hố cùng mở.'],
      faithful: ['Người của Đáy', 'Những kẻ chờ dưới đó đón bạn như người nhà. Từ nay bạn là người chia mâm.'],
      swallowed: ['Bị nuốt', 'Bạn xuống tới nơi và chỉ thấy máy móc, bóng tối, cùng tiếng nhai đều đặn của nó.'],
    },
    locked: { chain: 'Cần dây thừng và đủ sức.', exodus: 'Cần dây thừng, và ít nhất hai phe coi bạn là bạn.', keeper: 'Phải trụ được bảy ngày không có lồng.', truth: 'Bạn chưa hiểu đủ để kể lại.', together: 'Không có ai đi cùng bạn.', shutdown: 'Bạn không biết phải tắt cái gì.', faithful: 'Giáo Phái Đáy chưa coi bạn là người nhà.' },
    ui: { note: 'Mảnh ghi chép', journal: 'Sổ tay', goal: 'Mục tiêu: leo lên tầng 1, hoặc xuống tầng đáy.', close: 'Cất đi', topTitle: 'Cửa trên cùng', shaftTitle: 'Giếng lồng trống', bottomTitle: 'Đáy', warn: 'Chọn một đường là kết thúc lượt này.', back: 'Chưa', ending: 'Kết thúc', seen: 'Kết thúc đã thấy' },
  },
  en: {
    fragments: [
      'Intake slip: “Subject volunteered. Term: until results.” The signature line is blank.',
      'Kitchen ledger: one table a day, enough for everyone — if every floor takes only its share.',
      'Minutes: “Do not intervene in violence. Intervention spoils the data.”',
      'Unsent letter: “I have counted more than eighty floors, Mum. I no longer believe the number on the wall.”',
      'Diagram: the supply cage does not rise from below. It is lowered from the top into an engine room at the bottom.',
      'Operator’s note: “Rations reduced as planned. Watch whom they blame.”',
      'A tape, copied by hand: “The ones above are not worse. They only eat first.”',
      'Shift roster: the last name was struck off four years ago. No one is watching. The machine still runs.',
      'Blueprint: a master breaker sits in the engine room on the lowest floor. The exit on floor one opens from inside.',
      'Charcoal on the wall: “Carry what you know upward. Or go down and switch it off.”',
    ],
    endings: {
      chain: ['The chain', 'You climb the broken chain, palms opening floor by floor. Nothing will be lowered again. At the top, people look down and do not understand.'],
      exodus: ['Everyone climbs', 'You let a rope down. The floor below lets down another. People who fought over a crust now hold the line for each other.'],
      keeper: ['Keeper of the last table', 'No cage comes. You pass what is left through the cracks, a bite at a time, and they start to call you by another name.'],
      truth: ['Witness', 'You step into daylight with the scraps under your shirt. This time someone will have to answer.'],
      together: ['Two shadows', 'The door opens. Two people squint at the same moment. Neither speaks, and neither needs to.'],
      alone: ['Daylight', 'You get out. Behind you the dinner bell still rings on time.'],
      beast: ['The animal', 'You get out. No one out here knows what you did to live. You do.'],
      shutdown: ['Switched off', 'The breaker drops. For the first time in years, every door in the pit opens at once.'],
      faithful: ['Of the Deep', 'Those waiting below welcome you as kin. From now on, you share out the table.'],
      swallowed: ['Swallowed', 'You reach the bottom and find only machinery, dark, and the steady sound of it chewing.'],
    },
    locked: { chain: 'You need a rope and your strength.', exodus: 'You need a rope, and two factions on your side.', keeper: 'Last seven days without the cage first.', truth: 'You do not understand enough to tell it.', together: 'No one came with you.', shutdown: 'You do not know what to switch off.', faithful: 'The Deep Cult does not count you as kin.' },
    ui: { note: 'Scrap of paper', journal: 'Journal', goal: 'Goal: climb to floor 1, or go down to the lowest floor.', close: 'Put it away', topTitle: 'The top door', shaftTitle: 'The empty shaft', bottomTitle: 'The bottom', warn: 'Choosing a way ends this run.', back: 'Not yet', ending: 'Ending', seen: 'Endings seen' },
  },
};
