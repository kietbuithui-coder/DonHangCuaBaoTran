// Strange things that happen in a cell. Each choice has weighted outcomes; effects are applied by systems/schemes.js.
// cost: 'food' | 'water' | stamina number. Outcome: [weight, textKey, effects].
export const ENCOUNTERS = {
  knock: {
    answer: { outcomes: [[6, 'gift', { give: ['jerky'] }], [4, 'wire', { give: ['wire'] }]] },
    dig: { cost: 25, outcomes: [[5, 'cache', { give: ['wire', 'wire', 'tin'] }], [5, 'heard', { suspicion: 0.35 }]] },
    ignore: { outcomes: [[1, 'quiet', {}]] },
  },
  bundle: {
    open: { outcomes: [[4, 'bread', { give: ['bread'] }], [3, 'med', { give: ['medicine'] }], [3, 'rotten', { health: -12, sick: 10 }]] },
    keep: { outcomes: [[1, 'kept', { give: ['mystery'] }]] },
    burn: { outcomes: [[1, 'burnt', { suspicion: -0.3 }]] },
  },
  beggar: {
    feed: { cost: 'food', outcomes: [[6, 'thanks', { give: ['pick'], rep: ['free', 10] }], [4, 'thanksOnly', { rep: ['free', 10] }]] },
    grab: { cost: 20, outcomes: [[5, 'took', { give: ['wire', 'cloth'], rep: ['free', -15] }], [5, 'bitten', { bleed: 1, rep: ['free', -15] }]] },
    refuse: { outcomes: [[1, 'leftAlone', {}]] },
  },
  guard: {
    buy: { cost: 'water', outcomes: [[7, 'tip', { tip: true, suspicion: -0.2 }], [3, 'cheated', {}]] },
    snitch: { mate: true, outcomes: [[1, 'snitched', { suspicion: -0.5, trust: -25 }]] },
    silent: { outcomes: [[7, 'shrug', {}], [3, 'marked', { suspicion: 0.2 }]] },
  },
  voice: {
    reach: { outcomes: [[4, 'found', { give: ['can'] }], [3, 'foundTool', { give: ['wire', 'pick'] }], [3, 'cut', { bleed: 1 }]] },
    listen: { outcomes: [[5, 'pins', { pins: true }], [5, 'babble', {}]] },
    plug: { outcomes: [[1, 'plugged', {}]] },
  },
  rats: {
    hunt: { cost: 20, outcomes: [[6, 'caught', { give: ['ratMeat'] }], [4, 'ratBite', { health: -8, sick: 6 }]] },
    follow: { outcomes: [[5, 'nest', { give: ['biscuit', 'wire'] }], [5, 'nothing', {}]] },
    leave: { outcomes: [[1, 'gone', {}]] },
  },
  leak: {
    catch: { cost: 'bottle', outcomes: [[7, 'clean', { give: ['water'] }], [3, 'foulWater', { give: ['dirtyWater'] }]] },
    pry: { cost: 25, outcomes: [[5, 'behindPipe', { give: ['wire', 'tin'] }], [5, 'burst', { health: -8, suspicion: 0.2 }]] },
    mop: { outcomes: [[1, 'dry', {}]] },
  },
  fever: {
    medicine: { mate: true, cost: 'medicine', outcomes: [[1, 'healed', { trust: 30 }]] },
    water: { mate: true, cost: 'water', outcomes: [[6, 'eased', { trust: 15 }], [4, 'raving', { trust: 8, tip: true }]] },
    sleep: { mate: true, outcomes: [[1, 'ignored', { trust: -15 }]] },
  },
  hawker: {
    wire: { cost: 'wire', outcomes: [[7, 'dealt', { give: ['jerky'] }], [3, 'swindled', {}]] },
    cloth: { cost: 'cloth', outcomes: [[1, 'dealtTin', { give: ['tin', 'tin'] }]] },
    pass: { outcomes: [[1, 'movedOn', {}]] },
  },
  // The one who had this cell before you, in three parts.
  thread1: {
    scrape: { cost: 15, outcomes: [[1, 'name', { thread: true }]] },
    later: { outcomes: [[1, 'wait', {}]] },
  },
  thread2: {
    stitch: { cost: 'cloth', outcomes: [[1, 'map', { thread: true, give: ['wire', 'wire'] }]] },
    later: { outcomes: [[1, 'wait', {}]] },
  },
  thread3: {
    lift: { cost: 30, outcomes: [[1, 'inheritance', { thread: true, give: ['masterpick', 'can'] }]] },
    later: { outcomes: [[1, 'wait', {}]] },
  },
};
export const THREAD = ['thread1', 'thread2', 'thread3'];

export const ENCOUNTER_TEXT = {
  vi: {
    knock: { title: 'Tiếng gõ trong tường', text: 'Ba tiếng. Ngừng. Rồi ba tiếng nữa, ngay sau lưng bạn.', answer: 'Gõ đáp lại', dig: 'Đục mạch vữa', ignore: 'Lờ đi' },
    bundle: { title: 'Gói vải không tên', text: 'Một gói buộc chặt được đẩy qua khe cửa. Không ai nói gì.', open: 'Mở và ăn thử', keep: 'Cất nguyên gói', burn: 'Đốt đi' },
    beggar: { title: 'Người lạ ngoài cửa', text: '“Một miếng thôi. Tôi biết cách mở khoá.”', feed: 'Đưa đồ ăn', grab: 'Giật túi của hắn', refuse: 'Đuổi đi' },
    guard: { title: 'Lính gác dừng lại', text: 'Hắn gõ dùi cui vào song sắt. “Có gì muốn nói không?”', buy: 'Đổi nước lấy tin', snitch: 'Tố bạn tù', silent: 'Im lặng' },
    voice: { title: 'Giọng nói trong ống gió', text: '“Dưới viên thứ ba… chốt nhấn theo… đừng để họ nghe…”', reach: 'Thò tay vào ống', listen: 'Nghe cho hết', plug: 'Bịt ống lại' },
    rats: { title: 'Đàn chuột', text: 'Chúng tràn qua sàn rồi chui vào một lỗ bạn chưa từng thấy.', hunt: 'Chộp một con', follow: 'Moi cái lỗ', leave: 'Để chúng đi' },
    leak: { title: 'Ống nước vỡ', text: 'Một đường ống trên đầu bỗng rò thành dòng.', catch: 'Hứng vào chai', pry: 'Cạy mối nối', mop: 'Để mặc' },
    fever: { title: 'Bạn tù lên cơn sốt', text: 'Người cùng phòng run bần bật, gọi tên ai đó bạn không biết.', medicine: 'Cho uống thuốc', water: 'Chườm và cho uống nước', sleep: 'Quay mặt vào tường' },
    hawker: { title: 'Sợi dây từ tầng trên', text: 'Một cái túi buộc dây đung đưa trước giếng lồng. Có mảnh giấy: “Đổi không?”', wire: 'Bỏ dây thép vào', cloth: 'Bỏ vải vào', pass: 'Đẩy ra' },
    thread1: { title: 'Chữ dưới lớp sơn', text: 'Sơn tường bong ra một góc. Bên dưới có nét khắc, không giống những vạch đếm ngày.', scrape: 'Cạo hết lớp sơn', later: 'Để sau' },
    thread2: { title: 'Mảnh vải trong khe', text: '“Tôi tên Lành.” Cái tên trên tường cũng ở đây, thêu trên một mảnh vải rách làm đôi.', stitch: 'Khâu lại cho đủ', later: 'Để sau' },
    thread3: { title: 'Viên đá thứ tư', text: 'Hình thêu chỉ vào sàn, bốn viên tính từ giường. Nó nhúc nhích.', lift: 'Nhấc lên', later: 'Để sau' },
    result: {
      clean: 'Nước trong, chảy đầy chai.', foulWater: 'Đầy chai, nhưng đục ngầu.', behindPipe: 'Sau khớp nối có dây và nắp hộp.', burst: 'Ống nứt toác, quất vào người bạn. Ầm cả tầng.', dry: 'Rồi nó tự ngừng.',
      healed: 'Sáng ra cơn sốt lui. Họ nhìn bạn rất lâu.', eased: 'Cơn run dịu dần.', raving: 'Trong cơn mê, họ lẩm bẩm ngày khám phòng.', ignored: 'Họ nhớ cái lưng của bạn.',
      dealt: 'Túi trở lại với một miếng thịt khô.', swindled: 'Sợi dây rút lên và không xuống nữa.', dealtTin: 'Túi trở lại, leng keng hai nắp hộp.', movedOn: 'Cái túi tụt xuống tầng dưới.',
      name: '“LÀNH. 212 NGÀY. ĐỪNG TIN SƠN MỚI.”', wait: 'Nó vẫn ở đó.', map: 'Đường chỉ thành hình căn phòng này, có một dấu chéo. Trong đường may còn dây thép.', inheritance: 'Một que cạy bằng thép tôi và một hộp đồ ăn. Lành đã không quay lại lấy.',
      gift: 'Một miếng thịt khô trượt qua khe gạch.', wire: 'Ai đó đẩy qua một đoạn dây thép.', cache: 'Sau lớp vữa có đồ người trước giấu.', heard: 'Tiếng đục vang xa. Lính để ý bạn rồi.', quiet: 'Tiếng gõ tắt dần.',
      bread: 'Bánh mì. Còn ăn được.', med: 'Thuốc, gói trong giẻ.', rotten: 'Thứ đó đã thối. Bụng bạn quặn lại.', kept: 'Bạn cất nó, không dám hỏi trong đó là gì.', burnt: 'Không còn dấu vết gì.',
      thanks: 'Hắn để lại một que cạy.', thanksOnly: 'Hắn cảm ơn rồi biến mất.', took: 'Bạn giật được cái túi.', bitten: 'Hắn rạch tay bạn.', leftAlone: 'Tiếng chân xa dần.',
      tip: 'Hắn thì thầm ngày khám phòng.', cheated: 'Hắn uống cạn rồi cười.', snitched: 'Hắn gật đầu. Bạn tù nhìn bạn chằm chằm.', shrug: 'Hắn bỏ đi.', marked: 'Hắn ghi gì đó vào sổ.',
      found: 'Một hộp đồ ăn kẹt trong ống.', foundTool: 'Dây thép và một que cạy cũ.', cut: 'Cạnh tôn cứa vào tay bạn.', pins: 'Bạn nghe ra chốt đầu tiên: cửa phòng giam hôm nay đã gạt sẵn một chốt.', babble: 'Chỉ là lảm nhảm.', plugged: 'Im. Nhưng bạn vẫn nghĩ về nó.',
      caught: 'Thịt là thịt.', ratBite: 'Nó cắn trước.', nest: 'Ổ chuột đầy vụn bánh và dây.', nothing: 'Lỗ quá sâu.', gone: 'Sàn lại trống.',
    },
  },
  en: {
    knock: { title: 'Knocking in the wall', text: 'Three knocks. A pause. Three more, right behind you.', answer: 'Knock back', dig: 'Dig out the mortar', ignore: 'Ignore it' },
    bundle: { title: 'An unmarked bundle', text: 'A tightly tied rag is pushed under the door. Nobody speaks.', open: 'Open it and taste', keep: 'Keep it wrapped', burn: 'Burn it' },
    beggar: { title: 'Someone at the door', text: '“Just a bite. I know about locks.”', feed: 'Hand over food', grab: 'Snatch their bag', refuse: 'Send them off' },
    guard: { title: 'A guard stops', text: 'His baton taps the bars. “Anything to tell me?”', buy: 'Trade water for news', snitch: 'Report your cellmate', silent: 'Say nothing' },
    voice: { title: 'A voice in the vent', text: '“Under the third… the pins go… don’t let them hear…”', reach: 'Reach into the duct', listen: 'Hear it out', plug: 'Plug the vent' },
    rats: { title: 'Rats', text: 'They pour across the floor into a hole you never noticed.', hunt: 'Grab one', follow: 'Dig at the hole', leave: 'Let them go' },
    leak: { title: 'A burst pipe', text: 'A pipe overhead starts to run.', catch: 'Fill a bottle', pry: 'Force the joint', mop: 'Leave it' },
    fever: { title: 'Your cellmate has a fever', text: 'They shake and call for someone you do not know.', medicine: 'Give medicine', water: 'Cool them, give water', sleep: 'Face the wall' },
    hawker: { title: 'A line from above', text: 'A bag on a string swings in the shaft. A scrap says: “Trade?”', wire: 'Put wire in', cloth: 'Put cloth in', pass: 'Push it away' },
    thread1: { title: 'Writing under the paint', text: 'The paint has lifted at a corner. Under it are cuts that are not day marks.', scrape: 'Scrape it clear', later: 'Later' },
    thread2: { title: 'Cloth in the crack', text: '“My name is Lanh.” The name from the wall, stitched on a rag torn in two.', stitch: 'Sew it whole', later: 'Later' },
    thread3: { title: 'The fourth flagstone', text: 'The stitching points at the floor, four stones from the cot. One moves.', lift: 'Lift it', later: 'Later' },
    result: {
      clean: 'Clear water fills the bottle.', foulWater: 'A full bottle, but cloudy.', behindPipe: 'Wire and a lid behind the joint.', burst: 'It splits and lashes you. The whole floor hears.', dry: 'It stops by itself.',
      healed: 'By morning the fever breaks. They look at you a long time.', eased: 'The shaking eases.', raving: 'Raving, they mutter the day of the next search.', ignored: 'They will remember your back.',
      dealt: 'The bag comes back with jerky.', swindled: 'The string goes up and stays up.', dealtTin: 'The bag returns, clinking with two lids.', movedOn: 'The bag drops to the floor below.',
      name: '“LANH. 212 DAYS. DO NOT TRUST NEW PAINT.”', wait: 'It will keep.', map: 'The thread draws this room, with a cross. There is wire in the hem.', inheritance: 'A hardened steel pick and a tin. Lanh never came back for them.',
      gift: 'A strip of jerky slides through the brickwork.', wire: 'Someone feeds a length of wire through.', cache: 'Someone hid things behind the mortar.', heard: 'The noise carried. A guard has noticed you.', quiet: 'The knocking fades.',
      bread: 'Bread. Still good.', med: 'Medicine, wrapped in rag.', rotten: 'It had turned. Your stomach cramps.', kept: 'You put it away without asking what it is.', burnt: 'No trace left.',
      thanks: 'They leave you a lockpick.', thanksOnly: 'They thank you and vanish.', took: 'You get the bag.', bitten: 'They slash your hand.', leftAlone: 'The steps fade.',
      tip: 'He whispers the day of the search.', cheated: 'He drains it and laughs.', snitched: 'He nods. Your cellmate stares at you.', shrug: 'He walks on.', marked: 'He writes something down.',
      found: 'A tin of food, jammed in the duct.', foundTool: 'Wire and an old pick.', cut: 'Sheet metal opens your hand.', pins: 'You catch it: the first pin of your cell door is already set today.', babble: 'Only rambling.', plugged: 'Silence. You still think about it.',
      caught: 'Meat is meat.', ratBite: 'It bit first.', nest: 'A nest full of crumbs and wire.', nothing: 'Too deep.', gone: 'The floor is empty again.',
    },
  },
};
