// All player-facing text. Keep it short: this is a game to play, not to read.
const vi = {
  item: {
    bread: 'Bánh mì', rice: 'Cơm', porridge: 'Cháo', soup: 'Súp', beans: 'Đậu', potato: 'Khoai tây sống', potatoCooked: 'Khoai tây luộc',
    apple: 'Táo', carrot: 'Cà rốt', meat: 'Thịt sống', meatCooked: 'Thịt nướng', fish: 'Cá sống', fishCooked: 'Cá nướng', egg: 'Trứng sống',
    eggCooked: 'Trứng luộc', jerky: 'Thịt khô', can: 'Đồ hộp', biscuit: 'Bánh quy', ration: 'Khẩu phần đóng gói', mystery: 'Món không tên',
    water: 'Nước sạch', dirtyWater: 'Nước bẩn', bottle: 'Chai rỗng', medicine: 'Thuốc', stick: 'Gậy gỗ', pipe: 'Ống sắt', shiv: 'Dao tự chế', cloth: 'Dải vải', tin: 'Nắp hộp',
  },
  spoiled: 'ôi',
  object: { bed: 'Giường', locker: 'Tủ sắt', scratches: 'Vết khắc', basin: 'Ống rỉ nước', stove: 'Lò dây điện', door: 'Cửa thép', crate: 'Thùng gỗ', bedroll: 'Đệm của bạn tù', vent: 'Ống thông gió', lift: 'Lồng tiếp tế' },
  action: {
    nap: 'Chợp mắt', sleep: 'Ngủ', search: 'Lục tìm', read: 'Nhìn', fill: 'Hứng nước', cook: 'Nấu / đun', listen: 'Áp tai', grab: 'Lấy',
    eat: 'Ăn', drink: 'Uống', use: 'Dùng', drop: 'Bỏ', close: 'Đóng', rifle: 'Lục đồ', tear: 'Xé chăn', attack: 'Tấn công', truce: 'Dừng tay', appease: 'Đưa đồ ăn', surrender: 'Đầu hàng', spare: 'Tha', strip: 'Tước đồ', condition: 'Cho, kèm giao kèo', lie: 'Nói dối', equip: 'Cầm', unequip: 'Cất', bandage: 'Băng bó', craft: 'Quấn dao', light: 'Đánh', heavy: 'Mạnh', block: 'Đỡ', dodge: 'Né', shove: 'Đẩy', talk: 'Nói', give: 'Đưa', trade: 'Đổi', ask: 'Xin', pact: 'Chia đôi', threaten: 'Đe dọa', refuse: 'Từ chối', accept: 'Đồng ý', decline: 'Thôi',
  },
  msg: {
    full: 'Không mang thêm được.', tired: 'Kiệt sức.', empty: 'Trống rỗng.', noBottle: 'Cần chai rỗng.', noWater: 'Ống chưa đọng đủ.',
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
    newRun: 'Lượt mới', seed: 'Seed', randomize: 'Ngẫu nhiên', startFloor: 'Tầng bắt đầu', difficulty: 'Độ khó', gentle: 'Nhẹ', standard: 'Chuẩn', harsh: 'Khắc nghiệt',
    weight: 'kg', master: 'Âm lượng', music: 'Nhạc', sfx: 'Hiệu ứng', effects: 'Hiệu ứng hình ảnh', textSize: 'Chữ lớn', language: 'Ngôn ngữ',
    controls: 'WASD / mũi tên: đi · Shift: chạy · E: tương tác · 1–8: chọn đồ · F: dùng · G: bỏ · Đánh nhau — J: đánh · K: mạnh · L: đỡ · Space: né · H: đẩy · Esc: cài đặt · Chạm/nhấp: đi tới',
    dead: 'Đã chết', survived: 'Sống được', days: 'ngày', best: 'Kỷ lục', again: 'Thức dậy lần nữa', saveFail: 'Không lưu được trên trình duyệt này.', newWarn: 'Lượt hiện tại sẽ mất.',
  },
  cause: { violence: 'Bị đánh chết', bleed: 'Mất máu', starve: 'Chết đói', thirst: 'Chết khát', sick: 'Chết vì bệnh', exhaust: 'Kiệt quệ' },
};

const en = {
  item: {
    bread: 'Bread', rice: 'Rice', porridge: 'Porridge', soup: 'Soup', beans: 'Beans', potato: 'Raw potato', potatoCooked: 'Boiled potato',
    apple: 'Apple', carrot: 'Carrot', meat: 'Raw meat', meatCooked: 'Seared meat', fish: 'Raw fish', fishCooked: 'Seared fish', egg: 'Raw egg',
    eggCooked: 'Boiled egg', jerky: 'Jerky', can: 'Canned food', biscuit: 'Biscuits', ration: 'Ration pack', mystery: 'Unnamed stew',
    water: 'Clean water', dirtyWater: 'Dirty water', bottle: 'Empty bottle', medicine: 'Medicine', stick: 'Wooden slat', pipe: 'Iron pipe', shiv: 'Shiv', cloth: 'Cloth strip', tin: 'Can lid',
  },
  spoiled: 'spoiled',
  object: { bed: 'Cot', locker: 'Locker', scratches: 'Scratches', basin: 'Leaking pipe', stove: 'Coil stove', door: 'Steel door', crate: 'Crate', bedroll: 'Their bedroll', vent: 'Vent', lift: 'Supply cage' },
  action: {
    nap: 'Nap', sleep: 'Sleep', search: 'Search', read: 'Look', fill: 'Collect', cook: 'Cook / boil', listen: 'Listen', grab: 'Take',
    eat: 'Eat', drink: 'Drink', use: 'Use', drop: 'Drop', close: 'Close', rifle: 'Rummage', tear: 'Tear blanket', attack: 'Attack', truce: 'Stop', appease: 'Offer food', surrender: 'Give up', spare: 'Spare', strip: 'Strip them', condition: 'Give, on terms', lie: 'Lie', equip: 'Hold', unequip: 'Stow', bandage: 'Bandage', craft: 'Wrap a shiv', light: 'Hit', heavy: 'Heavy', block: 'Block', dodge: 'Dodge', shove: 'Shove', talk: 'Talk', give: 'Give', trade: 'Trade', ask: 'Ask', pact: 'Split halves', threaten: 'Threaten', refuse: 'Refuse', accept: 'Agree', decline: 'No',
  },
  msg: {
    full: 'Can’t carry more.', tired: 'Exhausted.', empty: 'Nothing.', noBottle: 'Need an empty bottle.', noWater: 'Not enough has dripped yet.',
    noCook: 'Nothing to cook.', sick: 'Your gut twists…', cured: 'The fever eases.', faint: 'Everything goes dark…', bell: 'The bell rings.',
    found: 'Found:', stolen: 'Missing:', gave: 'You gave:', mateGrab: 'They take:', nothingToGive: 'Nothing to give.', chooseFirst: 'Pick something in your bag first.', mateDied: 'They don’t get up.', bandaged: 'The bleeding stops.', notBleeding: 'Not bleeding.', bleeding: 'You can’t sleep bleeding.', broke: 'Broke:', escaped: 'You got away.', knockedOut: 'Beaten down.', mateCollapsed: 'Someone falls.', newcomer: 'The steel door opens. Someone is shoved in.', spoiledGone: 'The cage is gone.', liftHere: 'The cage is here.',
  },
  hints: ['Don’t save water for tomorrow.', 'Bell rings. Don’t be slow.', 'Pipe water — boil it first.', 'Green mould: leave it.', 'Someone hid things behind the grate.', 'The deeper, the lighter the tray.', 'An empty bottle is still wealth.'],
  voices: ['“…anything left? Anything?”', '“It’s gone quiet down there.”', '“Don’t look at my share.”', '“Up there they throw bread away.”', '“Sleep. Hunger is easier asleep.”'],
  ui: {
    day: 'Day', floor: 'Floor', health: 'Health', hunger: 'Food', thirst: 'Water', stamina: 'Stamina', bag: 'Bag', settings: 'Settings', resume: 'Resume',
    newRun: 'New run', seed: 'Seed', randomize: 'Random', startFloor: 'Start floor', difficulty: 'Difficulty', gentle: 'Gentle', standard: 'Standard', harsh: 'Harsh',
    weight: 'kg', master: 'Volume', music: 'Music', sfx: 'Effects', effects: 'Visual effects', textSize: 'Large text', language: 'Language',
    controls: 'WASD / arrows: move · Shift: run · E: interact · 1–8: select · F: use · G: drop · Fighting — J: hit · K: heavy · L: block · Space: dodge · H: shove · Esc: settings · Tap/click: walk there',
    dead: 'You died', survived: 'Survived', days: 'days', best: 'Best', again: 'Wake again', saveFail: 'This browser cannot save.', newWarn: 'The current run will be lost.',
  },
  cause: { violence: 'Beaten to death', bleed: 'Blood loss', starve: 'Starvation', thirst: 'Dehydration', sick: 'Sickness', exhaust: 'Exhaustion' },
};

export const STRINGS = { vi, en };
