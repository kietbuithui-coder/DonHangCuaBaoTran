// All player-facing text. Keep it short: this is a game to play, not to read.
const vi = {
  item: {
    bread: 'Bánh mì', rice: 'Cơm', porridge: 'Cháo', soup: 'Súp', beans: 'Đậu', potato: 'Khoai tây sống', potatoCooked: 'Khoai tây luộc',
    apple: 'Táo', carrot: 'Cà rốt', meat: 'Thịt sống', meatCooked: 'Thịt nướng', fish: 'Cá sống', fishCooked: 'Cá nướng', egg: 'Trứng sống',
    eggCooked: 'Trứng luộc', jerky: 'Thịt khô', can: 'Đồ hộp', biscuit: 'Bánh quy', ration: 'Khẩu phần đóng gói', mystery: 'Món không tên',
    water: 'Nước sạch', dirtyWater: 'Nước bẩn', bottle: 'Chai rỗng', medicine: 'Thuốc', stick: 'Gậy gỗ', pipe: 'Ống sắt', shiv: 'Dao tự chế', cloth: 'Dải vải', tin: 'Nắp hộp',
  },
  spoiled: 'ôi',
  faction: { gatherers: 'Người Nhặt', council: 'Hội Khẩu Phần', protectors: 'Người Giữ', cult: 'Giáo Phái Đáy', free: 'Người Tự Do' },
  standing: { hostile: 'Thù địch', neutral: 'Dè chừng', friendly: 'Thân' },
  room: { cell: 'Phòng giam', corridor: 'Hành lang', common: 'Phòng chung', storage: 'Kho', washroom: 'Nhà tắm', medical: 'Y xá', workshop: 'Xưởng', technical: 'Trục kỹ thuật', secret: 'Hốc giấu', gallery: 'Hành lang sau', generator: 'Buồng điện', guardpost: 'Trạm gác', archive: 'Phòng lưu trữ', dormitory: 'Phòng ngủ tập thể', kitchen: 'Bếp bỏ hoang' },
  object: { shelf: 'Kệ hàng', lockers: 'Dãy tủ', medcab: 'Tủ thuốc', toolrack: 'Giá đồ nghề', sink: 'Vòi nước', ladder: 'Thang sắt', table: 'Bàn', barrels: 'Thùng phuy', crates: 'Chồng thùng', debris: 'Đống đổ nát', gurney: 'Cáng', hatch: 'Nắp hầm', bed: 'Giường', locker: 'Tủ sắt', scratches: 'Vết khắc', basin: 'Ống rỉ nước', stove: 'Lò dây điện', door: 'Cửa thép', crate: 'Thùng gỗ', bedroll: 'Đệm của bạn tù', vent: 'Ống thông gió', lift: 'Lồng tiếp tế', chest: 'Hòm đồ', note: 'Mảnh giấy', breaker: 'Tủ điện', cabinet: 'Tủ gác', files: 'Tủ hồ sơ', bunk: 'Giường tầng', counter: 'Bệ bếp' },
  action: {
    leave: 'Ra ngoài', enter: 'Vào', pry: 'Cạy', climbUp: 'Leo lên', climbDown: 'Leo xuống', pay: 'Nộp', stash: 'Mở hòm', unlock: 'Giải mã', pickup: 'Nhặt', swipe: 'Quẹt thẻ', check: 'Kiểm tra cửa', power: 'Gạt cầu dao', map: 'Bản đồ', study: 'Đọc', exit: 'Mở cửa trên', delve: 'Xuống Đáy', nap: 'Chợp mắt', sleep: 'Ngủ', search: 'Lục tìm', read: 'Nhìn', fill: 'Hứng nước', cook: 'Nấu / đun', listen: 'Áp tai', grab: 'Lấy',
    eat: 'Ăn', drink: 'Uống', use: 'Dùng', drop: 'Bỏ', close: 'Đóng', rifle: 'Lục đồ', tear: 'Xé chăn', attack: 'Tấn công', truce: 'Dừng tay', appease: 'Đưa đồ ăn', surrender: 'Đầu hàng', spare: 'Tha', strip: 'Tước đồ', condition: 'Cho, kèm giao kèo', lie: 'Nói dối', equip: 'Cầm', unequip: 'Cất', bandage: 'Băng bó', craft: 'Quấn dao', light: 'Đánh', heavy: 'Mạnh', block: 'Đỡ', dodge: 'Né', shove: 'Đẩy', talk: 'Nói', give: 'Đưa', trade: 'Đổi', ask: 'Xin', pact: 'Chia đôi', threaten: 'Đe dọa', refuse: 'Từ chối', accept: 'Đồng ý', decline: 'Thôi',
  },
  msg: {
    locked: 'Khoá rồi.', needTool: 'Cần thứ gì cứng để cạy.', lockSoon: 'Đèn chớp. Sắp khoá cửa.', doorsOpened: 'Chốt cửa bật mở.', doorsLocked: 'Chốt cửa sập xuống.', dark: 'Tối đặc.', flooded: 'Nước ngập cổ chân.', foul: 'Không khí khét lẹt.', ransacked: 'Đã bị lục tung.', turf: 'Tầng đổi chủ:', got_card: 'Tìm thấy thẻ gác.', got_fuse: 'Tìm thấy cầu chì.', needCard: 'Cửa đọc thẻ. Cần thẻ gác.', needFuse: 'Tủ điện thiếu cầu chì.', needPower: 'Khoá điện. Tầng này chưa có điện.', powerOn: 'Điện chạy. Đâu đó có tiếng lách tách.', powerOff: 'Điện tắt.', burn_steam: 'Hơi nước phụt trúng!', burn_shock: 'Sàn giật điện!', blackout: 'Hôm nay mất điện cả tầng.', tension: 'Không khí căng như dây đàn.', truce: 'Hôm nay đình chiến: không thu phí.', unlocked: 'Khoá bật mở.', shock: 'Sai! Ổ khoá giật điện.', full: 'Không mang thêm được.', tired: 'Kiệt sức.', empty: 'Trống rỗng.', noBottle: 'Cần chai rỗng.', noWater: 'Ống chưa đọng đủ.',
    noCook: 'Không có gì để nấu.', sick: 'Bụng quặn lại…', cured: 'Cơn sốt dịu xuống.', faint: 'Trước mắt tối sầm…', bell: 'Chuông reo.',
    found: 'Tìm thấy:', stolen: 'Mất:', gave: 'Đã đưa:', mateGrab: 'Họ lấy:', nothingToGive: 'Chẳng có gì để đưa.', chooseFirst: 'Chọn một món trong túi trước.', mateDied: 'Họ không dậy nữa.', bandaged: 'Máu đã cầm.', notBleeding: 'Không chảy máu.', bleeding: 'Máu còn chảy, không ngủ được.', broke: 'Gãy:', escaped: 'Thoát ra được.', knockedOut: 'Bị đánh gục.', mateCollapsed: 'Có người ngã xuống.', newcomer: 'Cửa thép mở. Một người bị đẩy vào.', spoiledGone: 'Lồng đã đi.', liftHere: 'Lồng đang ở đây.',
  },
  hints: [
    'Đừng để dành nước cho ngày mai.',
    'Chuông reo. Đừng chậm.',
    'Nước rỉ — đun rồi hẵng uống.',
    'Mốc xanh thì bỏ.',
    'Sau lưới sắt có người giấu đồ.',
    'Càng sâu, mâm càng nhẹ.',
    'Chai rỗng cũng là của.',
  ],
  voices: ['“…còn gì không? Còn gì không?”', '“Ở dưới im lắm rồi.”', '“Đừng nhìn vào phần ăn của tôi.”', '“Trên kia chúng nó vứt cả bánh.”', '“Ngủ đi. Đói khi ngủ đỡ hơn.”'],
  ui: {
    day: 'Ngày', floor: 'Tầng', health: 'Máu', hunger: 'No', thirst: 'Nước', stamina: 'Thể lực', bag: 'Túi', settings: 'Cài đặt', resume: 'Tiếp tục',
    newRun: 'Lượt mới', seed: 'Seed', randomize: 'Ngẫu nhiên', startFloor: 'Tầng bắt đầu', holder: 'Tầng này của', size: 'Nhà tù', floors: 'tầng', difficulty: 'Độ khó', gentle: 'Nhẹ', standard: 'Chuẩn', harsh: 'Khắc nghiệt',
    weight: 'kg', master: 'Âm lượng', music: 'Nhạc', sfx: 'Hiệu ứng', effects: 'Hiệu ứng hình ảnh', textSize: 'Chữ lớn', language: 'Ngôn ngữ',
    controls: 'WASD / mũi tên: đi · Shift: chạy · E: tương tác · 1–8: chọn đồ · F: dùng · G: bỏ · Đánh nhau — J: đánh · K: mạnh · L: đỡ · Space: né · H: đẩy · Esc: cài đặt · Chạm/nhấp: đi tới',
    dead: 'Đã chết', survived: 'Sống được', days: 'ngày', best: 'Kỷ lục', again: 'Thức dậy lần nữa', saveFail: 'Không lưu được trên trình duyệt này.', newWarn: 'Lượt hiện tại sẽ mất.',
  },
  puzzle: {
    code: 'Mật mã', codeHelp: 'Tìm mã gồm các chữ số khác nhau.', sequence: 'Dãy số', sequenceHelp: 'Số tiếp theo là gì?', order: 'Dãy ký hiệu', orderHelp: 'Bấm các ký hiệu theo đúng thứ tự từ trái sang phải.', before: (a, b) => `${a} đứng trước ${b}`, beside: (a, b) => `${a} đứng sát ${b}`, not: (a, n) => `${a} không ở vị trí ${n}`, clear: 'Xoá', lights: 'Cầu dao', lightsHelp: 'Bật sáng cả 9 đèn. Mỗi cầu dao đảo chính nó và các ô kề cạnh.',
    exact: 'đúng chỗ', near: 'đúng số, sai chỗ', none: 'không chữ số nào đúng', submit: 'Mở', tries: 'Số lần sai còn lại trước khi đổi mã', presses: 'Lượt bật còn lại', warn: 'Sai: bị điện giật, mất 30 phút.', leave: 'Bỏ đi',
  },
  map: { title: 'Bản đồ tầng', unknown: 'chưa vào', here: 'bạn ở đây', card: 'Có thẻ gác', fuse: 'Có cầu chì', power: 'Có điện', locks: { puzzle: 'khoá câu đố', card: 'khoá thẻ', power: 'khoá điện', locked: 'khoá' } },
  chest: { title: 'Hòm đồ', help: 'Kéo thả hoặc bấm để cất / lấy', close: 'Đóng' },
  cause: { steam: 'Chết bỏng', shock: 'Chết vì điện giật', gas: 'Chết ngạt', violence: 'Bị đánh chết', bleed: 'Mất máu', starve: 'Chết đói', thirst: 'Chết khát', sick: 'Chết vì bệnh', exhaust: 'Kiệt quệ' },
};

const en = {
  item: {
    bread: 'Bread', rice: 'Rice', porridge: 'Porridge', soup: 'Soup', beans: 'Beans', potato: 'Raw potato', potatoCooked: 'Boiled potato',
    apple: 'Apple', carrot: 'Carrot', meat: 'Raw meat', meatCooked: 'Seared meat', fish: 'Raw fish', fishCooked: 'Seared fish', egg: 'Raw egg',
    eggCooked: 'Boiled egg', jerky: 'Jerky', can: 'Canned food', biscuit: 'Biscuits', ration: 'Ration pack', mystery: 'Unnamed stew',
    water: 'Clean water', dirtyWater: 'Dirty water', bottle: 'Empty bottle', medicine: 'Medicine', stick: 'Wooden slat', pipe: 'Iron pipe', shiv: 'Shiv', cloth: 'Cloth strip', tin: 'Can lid',
  },
  spoiled: 'spoiled',
  faction: { gatherers: 'Gatherers', council: 'Ration Council', protectors: 'Protectors', cult: 'Deep Cult', free: 'Free Ones' },
  standing: { hostile: 'Hostile', neutral: 'Wary', friendly: 'Friendly' },
  room: { cell: 'Cell', corridor: 'Corridor', common: 'Mess hall', storage: 'Storage', washroom: 'Washroom', medical: 'Infirmary', workshop: 'Workshop', technical: 'Service shaft', secret: 'Cache', gallery: 'Back gallery', generator: 'Generator room', guardpost: 'Guard post', archive: 'Archive', dormitory: 'Dormitory', kitchen: 'Old kitchen' },
  object: { shelf: 'Shelves', lockers: 'Lockers', medcab: 'Medicine cabinet', toolrack: 'Tool rack', sink: 'Tap', ladder: 'Ladder', table: 'Table', barrels: 'Barrels', crates: 'Crates', debris: 'Rubble', gurney: 'Gurney', hatch: 'Hatch', bed: 'Cot', locker: 'Locker', scratches: 'Scratches', basin: 'Leaking pipe', stove: 'Coil stove', door: 'Steel door', crate: 'Crate', bedroll: 'Their bedroll', vent: 'Vent', lift: 'Supply cage', chest: 'Storage chest', note: 'Scrap of paper', breaker: 'Breaker box', cabinet: 'Guard cabinet', files: 'Filing cabinet', bunk: 'Bunk', counter: 'Kitchen counter' },
  action: {
    leave: 'Go out', enter: 'Enter', pry: 'Force', climbUp: 'Climb up', climbDown: 'Climb down', pay: 'Pay', stash: 'Open chest', unlock: 'Crack the lock', pickup: 'Pick up', swipe: 'Swipe card', check: 'Try the door', power: 'Throw the breaker', map: 'Map', study: 'Read', exit: 'Open the top door', delve: 'Go to the bottom', nap: 'Nap', sleep: 'Sleep', search: 'Search', read: 'Look', fill: 'Collect', cook: 'Cook / boil', listen: 'Listen', grab: 'Take',
    eat: 'Eat', drink: 'Drink', use: 'Use', drop: 'Drop', close: 'Close', rifle: 'Rummage', tear: 'Tear blanket', attack: 'Attack', truce: 'Stop', appease: 'Offer food', surrender: 'Give up', spare: 'Spare', strip: 'Strip them', condition: 'Give, on terms', lie: 'Lie', equip: 'Hold', unequip: 'Stow', bandage: 'Bandage', craft: 'Wrap a shiv', light: 'Hit', heavy: 'Heavy', block: 'Block', dodge: 'Dodge', shove: 'Shove', talk: 'Talk', give: 'Give', trade: 'Trade', ask: 'Ask', pact: 'Split halves', threaten: 'Threaten', refuse: 'Refuse', accept: 'Agree', decline: 'No',
  },
  msg: {
    locked: 'Locked.', needTool: 'Need something hard to force it.', lockSoon: 'The lights blink. Lockup soon.', doorsOpened: 'The bolts snap open.', doorsLocked: 'The bolts slam shut.', dark: 'Pitch dark.', flooded: 'Water over your ankles.', foul: 'The air stings.', ransacked: 'Already turned over.', turf: 'The floor changes hands:', got_card: 'You find a guard card.', got_fuse: 'You find a fuse.', needCard: 'A card reader. You need a guard card.', needFuse: 'The breaker box has no fuse.', needPower: 'Magnetic lock. No power on this floor.', powerOn: 'Power on. Something crackles nearby.', powerOff: 'Power off.', burn_steam: 'Scalded by steam!', burn_shock: 'The floor shocks you!', blackout: 'The whole floor is blacked out today.', tension: 'Tempers are short today.', truce: 'A truce today: no tolls.', unlocked: 'The lock gives.', shock: 'Wrong! The lock shocks you.', full: 'Can’t carry more.', tired: 'Exhausted.', empty: 'Nothing.', noBottle: 'Need an empty bottle.', noWater: 'Not enough has dripped yet.',
    noCook: 'Nothing to cook.', sick: 'Your gut twists…', cured: 'The fever eases.', faint: 'Everything goes dark…', bell: 'The bell rings.',
    found: 'Found:', stolen: 'Missing:', gave: 'You gave:', mateGrab: 'They take:', nothingToGive: 'Nothing to give.', chooseFirst: 'Pick something in your bag first.', mateDied: 'They don’t get up.', bandaged: 'The bleeding stops.', notBleeding: 'Not bleeding.', bleeding: 'You can’t sleep bleeding.', broke: 'Broke:', escaped: 'You got away.', knockedOut: 'Beaten down.', mateCollapsed: 'Someone falls.', newcomer: 'The steel door opens. Someone is shoved in.', spoiledGone: 'The cage is gone.', liftHere: 'The cage is here.',
  },
  hints: ['Don’t save water for tomorrow.', 'Bell rings. Don’t be slow.', 'Pipe water — boil it first.', 'Green mould: leave it.', 'Someone hid things behind the grate.', 'The deeper, the lighter the tray.', 'An empty bottle is still wealth.'],
  voices: ['“…anything left? Anything?”', '“It’s gone quiet down there.”', '“Don’t look at my share.”', '“Up there they throw bread away.”', '“Sleep. Hunger is easier asleep.”'],
  ui: {
    day: 'Day', floor: 'Floor', health: 'Health', hunger: 'Food', thirst: 'Water', stamina: 'Stamina', bag: 'Bag', settings: 'Settings', resume: 'Resume',
    newRun: 'New run', seed: 'Seed', randomize: 'Random', startFloor: 'Start floor', holder: 'This floor belongs to', size: 'Prison', floors: 'floors', difficulty: 'Difficulty', gentle: 'Gentle', standard: 'Standard', harsh: 'Harsh',
    weight: 'kg', master: 'Volume', music: 'Music', sfx: 'Effects', effects: 'Visual effects', textSize: 'Large text', language: 'Language',
    controls: 'WASD / arrows: move · Shift: run · E: interact · 1–8: select · F: use · G: drop · Fighting — J: hit · K: heavy · L: block · Space: dodge · H: shove · Esc: settings · Tap/click: walk there',
    dead: 'You died', survived: 'Survived', days: 'days', best: 'Best', again: 'Wake again', saveFail: 'This browser cannot save.', newWarn: 'The current run will be lost.',
  },
  puzzle: {
    code: 'Code lock', codeHelp: 'Find the code. All digits differ.', sequence: 'Number lock', sequenceHelp: 'What comes next?', order: 'Mark lock', orderHelp: 'Tap the marks in the right order, left to right.', before: (a, b) => `${a} comes before ${b}`, beside: (a, b) => `${a} is next to ${b}`, not: (a, n) => `${a} is not in position ${n}`, clear: 'Clear', lights: 'Breakers', lightsHelp: 'Light all 9. Each breaker flips itself and its neighbours.',
    exact: 'in place', near: 'right digit, wrong place', none: 'no digit is right', submit: 'Open', tries: 'Mistakes left before the code changes', presses: 'Presses left', warn: 'A mistake shocks you and costs 30 minutes.', leave: 'Walk away',
  },
  map: { title: 'Floor map', unknown: 'not seen', here: 'you are here', card: 'Guard card', fuse: 'Fuse', power: 'Power on', locks: { puzzle: 'puzzle lock', card: 'card lock', power: 'power lock', locked: 'locked' } },
  chest: { title: 'Storage chest', help: 'Drag or tap to store / take', close: 'Close' },
  cause: { steam: 'Scalded to death', shock: 'Electrocuted', gas: 'Suffocation', violence: 'Beaten to death', bleed: 'Blood loss', starve: 'Starvation', thirst: 'Dehydration', sick: 'Sickness', exhaust: 'Exhaustion' },
};

export const STRINGS = { vi, en };
