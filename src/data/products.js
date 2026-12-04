/* Product catalog — 100+ SKUs across 24 categories. Data-driven, unique sprites via id hash. */
(() => {
  const PP = (globalThis.PP ||= {});

  const CATS = [
    { id: 'foundation',  name: 'Foundation' },
    { id: 'concealer',   name: 'Concealer' },
    { id: 'powder',      name: 'Powder' },
    { id: 'primer',      name: 'Primer' },
    { id: 'toner',       name: 'Toner' },
    { id: 'serum',       name: 'Serum' },
    { id: 'moisturizer', name: 'Moisturizer' },
    { id: 'cleanser',    name: 'Cleanser' },
    { id: 'cleaning',    name: 'Cleaning' },
    { id: 'brow',        name: 'Brow' },
    { id: 'eyeshadow',   name: 'Eyeshadow' },
    { id: 'eyeliner',    name: 'Eyeliner' },
    { id: 'mascara',     name: 'Mascara' },
    { id: 'lashes',      name: 'Lashes' },
    { id: 'blush',       name: 'Blush' },
    { id: 'contour',     name: 'Contour' },
    { id: 'highlighter', name: 'Highlighter' },
    { id: 'lipstick',    name: 'Lipstick' },
    { id: 'gloss',       name: 'Lip Gloss' },
    { id: 'tint',        name: 'Lip Tint' },
    { id: 'lip liner',   name: 'Lip Liner' },
    { id: 'setting',     name: 'Setting Spray' },
    { id: 'brushes',     name: 'Brushes' },
    { id: 'sponges',     name: 'Sponges' },
    { id: 'storage',     name: 'Storage' },
  ];

  const SHADES = [
    { tone: 1, name: 'Porcelain', hex: '#f7e3d4' },
    { tone: 2, name: 'Ivory',     hex: '#f0d3ba' },
    { tone: 3, name: 'Bisque',    hex: '#e0b592' },
    { tone: 4, name: 'Honey',     hex: '#c99567' },
    { tone: 5, name: 'Cinnamon',  hex: '#a5714a' },
    { tone: 6, name: 'Cocoa',     hex: '#7c5136' },
  ];

  const P = [];
  let n = 0;
  function add(p) {
    p.id = p.id || ('p' + (++n));
    p.sell = p.sell || Math.round(p.buy * 1.8);
    P.push(p);
    return p;
  }

  // ---- FOUNDATIONS: 3 lines x 6 shades = 18 ----
  const fLines = [
    { line: 'Dewy Silk', brand: 'whisker', q: 3, finish: 'dewy', cov: 'sheer', buy: 14 },
    { line: 'Velvet Veil', brand: 'velvet', q: 4, finish: 'matte', cov: 'medium', buy: 22 },
    { line: 'Platinum Couture', brand: 'golden', q: 5, finish: 'satin', cov: 'full', buy: 38 },
  ];
  for (const L of fLines) for (const S of SHADES) {
    add({
      name: `${L.line} ${S.name}`, cat: 'foundation', brand: L.brand,
      buy: L.buy, q: L.q, color: S.hex, finish: L.finish, coverage: L.cov,
      shade: { tone: S.tone, name: S.name, hex: S.hex },
      unlock: L.brand === 'golden' ? 4 : 1,
      desc: `${L.cov} coverage, ${L.finish} finish.`,
    });
  }

  // ---- CONCEALERS: 2 lines x 4 = 8 ----
  const cLines = [
    { line: 'Bright Eyes', brand: 'velvet', q: 4, buy: 18, tones: [2, 3, 4, 5] },
    { line: 'Full Cover Cream', brand: 'moonlit', q: 5, buy: 30, tones: [1, 3, 5, 6] },
  ];
  for (const L of cLines) for (const t of L.tones) {
    const S = SHADES[t - 1];
    add({
      name: `${L.line} ${S.name}`, cat: 'concealer', brand: L.brand, buy: L.buy, q: L.q,
      color: S.hex, shade: { tone: S.tone, name: S.name, hex: S.hex }, unlock: L.brand === 'moonlit' ? 3 : 1,
      desc: 'High-pigment corrector for under-eyes and blemishes.',
    });
  }

  // ---- POWDER ----
  add({ name: 'Finishing Loose Powder', cat: 'powder', brand: 'whisker', buy: 12, q: 3, color: '#efe0cc', unlock: 1, desc: 'Light setting powder, natural finish.' });
  add({ name: 'Pressed Setting Powder', cat: 'powder', brand: 'velvet', buy: 20, q: 4, color: '#e8d5bd', unlock: 1, desc: 'Controls shine for 6h.' });
  add({ name: 'HD Micro Powder', cat: 'powder', brand: 'golden', buy: 34, q: 5, color: '#f2e6d4', unlock: 4, desc: 'Invisible soft-focus finish.' });

  // ---- PRIMER / TONER / SERUM / MOISTURIZER / CLEANSER ----
  add({ name: 'Pore Veil Primer', cat: 'primer', brand: 'teal', buy: 16, q: 3, color: '#dce8e4', unlock: 1, desc: 'Smooths and grips foundation.' });
  add({ name: 'Glow Getter Primer', cat: 'primer', brand: 'moonlit', buy: 26, q: 4, color: '#f0e2d0', unlock: 2, desc: 'Luminous base for dry fur.' });
  add({ name: 'Rose Water Toner', cat: 'toner', brand: 'rose', buy: 10, q: 3, color: '#f0d4d8', unlock: 2, desc: 'Calms and refreshes skin.' });
  add({ name: 'Lavender Calm Toner', cat: 'toner', brand: 'rose', buy: 15, q: 4, color: '#ddd2ec', unlock: 2, desc: 'Alcohol-free gentle toner.' });
  add({ name: 'Hydra Purr Serum', cat: 'serum', brand: 'teal', buy: 18, q: 3, color: '#cfe4ea', unlock: 1, desc: 'Deep hydration droplet serum.' });
  add({ name: 'Vitamin C Dew Serum', cat: 'serum', brand: 'cocoa', buy: 26, q: 4, color: '#f3d9a8', unlock: 2, desc: 'Brightening antioxidant serum.' });
  add({ name: 'Collagen Elixir', cat: 'serum', brand: 'golden', buy: 42, q: 5, color: '#f0e3c0', unlock: 4, desc: 'Plumping anti-aging elixir.' });
  add({ name: 'Cloud Cream Moisturizer', cat: 'moisturizer', brand: 'teal', buy: 14, q: 3, color: '#e9e2f0', unlock: 1, desc: 'Light daily moisturizer.' });
  add({ name: 'Barrier Repair Cream', cat: 'moisturizer', brand: 'rose', buy: 24, q: 4, color: '#f2ded2', unlock: 2, desc: 'Ceramide-rich comfort cream.' });
  add({ name: 'Micellar Gentle Water', cat: 'cleanser', brand: 'teal', buy: 9, q: 3, color: '#e4eef2', unlock: 1, desc: 'No-rinse cleansing micellar water.' });
  add({ name: 'Cocoa Butter Cleansing Balm', cat: 'cleanser', brand: 'cocoa', buy: 19, q: 4, color: '#e8cfa8', unlock: 1, desc: 'Melts away makeup and oil.' });

  // ---- CLEANING SUPPLIES (consumables) ----
  add({ name: 'Cotton Pads x30', cat: 'cleaning', brand: 'whisker', buy: 6, q: 3, color: '#f5f0e6', unlock: 1, uses: 'consumable', desc: 'Soft pads for cleansing and toner.' });
  add({ name: 'Brush Shampoo', cat: 'cleaning', brand: 'teal', buy: 11, q: 4, color: '#cfe0d8', unlock: 1, uses: 'consumable', desc: 'Gentle soap for tool hygiene.' });

  // ---- BROW ----
  add({ name: 'Brow Pencil - Soft Brown', cat: 'brow', brand: 'velvet', buy: 10, q: 3, color: '#8a6248', unlock: 1, desc: 'Fine tip brow pencil.' });
  add({ name: 'Brow Pencil - Ash', cat: 'brow', brand: 'kitty', buy: 12, q: 4, color: '#5d5a58', unlock: 3, desc: 'Cool-toned brow pencil.' });
  add({ name: 'Brow Pomade - Ebony', cat: 'brow', brand: 'golden', buy: 22, q: 5, color: '#33282a', unlock: 4, desc: 'Precision pomade for bold brows.' });

  // ---- EYESHADOW: 5 palettes + 6 singles ----
  add({ name: 'Nudes Palette', cat: 'eyeshadow', brand: 'velvet', buy: 24, q: 4, unlock: 1, colors: ['#e8d3ba', '#d4b294', '#b98d6f', '#96694e', '#c9a88f', '#7a5540'], desc: '6 warm everyday neutrals.' });
  add({ name: 'Rosé Palette', cat: 'eyeshadow', brand: 'moonlit', buy: 30, q: 4, unlock: 2, colors: ['#f2d4d8', '#e0aeb8', '#c98b9b', '#a76b7f', '#e8c4cc', '#8a5566'], desc: '6 rosy pink shades.' });
  add({ name: 'Sunset Palette', cat: 'eyeshadow', brand: 'kitty', buy: 32, q: 4, unlock: 3, colors: ['#f7c87f', '#f0a05a', '#e87f5f', '#d45f6b', '#b95f8a', '#8a5596'], desc: '6 warm sunset gradients.' });
  add({ name: 'Party Brights Palette', cat: 'eyeshadow', brand: 'kitty', buy: 34, q: 3, unlock: 3, colors: ['#6fb8e8', '#7bd4a8', '#e8d45f', '#f08fb8', '#b98ae8', '#f0a06f'], desc: '6 bold festive colors.' });
  add({ name: 'Vintage Noir Palette', cat: 'eyeshadow', brand: 'golden', buy: 40, q: 5, unlock: 4, colors: ['#d8c8b8', '#a89078', '#6b5548', '#4a3a35', '#8a7568', '#2e2426'], desc: '6 classic smoky tones.' });
  const singles = [
    ['Champagne Shimmer', '#ead6b0', 'whisker', 8, 1],
    ['Peach Cream', '#f0b894', 'cocoa', 8, 2],
    ['Dusty Rose Matte', '#c08a8a', 'rose', 9, 2],
    ['Lavender Dream', '#b39ad4', 'kitty', 10, 3],
    ['Teal Splash', '#5f9e96', 'kitty', 10, 3],
    ['Midnight Gold', '#8a6f3c', 'golden', 16, 4],
  ];
  for (const [name, hex, brand, buy, unlock] of singles) {
    add({ name: name + ' Single', cat: 'eyeshadow', brand, buy, q: 3, unlock, colors: [hex], desc: 'Single shadow, buildable pigment.' });
  }

  // ---- EYELINER / MASCARA / LASHES ----
  add({ name: 'Liquid Liner - Black', cat: 'eyeliner', brand: 'velvet', buy: 14, q: 4, color: '#241c22', unlock: 1, desc: 'Precision felt tip, smudge-proof.' });
  add({ name: 'Pencil Liner - Brown', cat: 'eyeliner', brand: 'cocoa', buy: 10, q: 3, color: '#5a4032', unlock: 1, desc: 'Soft brown for natural looks.' });
  add({ name: 'Gel Liner - Grape', cat: 'eyeliner', brand: 'kitty', buy: 16, q: 4, color: '#6b4a8a', unlock: 3, desc: 'Vivid violet gel liner.' });
  add({ name: 'Gold Flake Liner', cat: 'eyeliner', brand: 'golden', buy: 24, q: 5, color: '#c9a24a', unlock: 4, desc: 'Metallic gold for glam eyes.' });
  add({ name: 'Lengthen Mascara', cat: 'mascara', brand: 'whisker', buy: 12, q: 3, color: '#241c22', unlock: 1, desc: 'Fiber-lengthening black mascara.' });
  add({ name: 'Volume Mascara - Brown', cat: 'mascara', brand: 'cocoa', buy: 16, q: 4, color: '#3a2a22', unlock: 2, desc: 'Plumping brown-black mascara.' });
  add({ name: 'Sapphire Mascara', cat: 'mascara', brand: 'kitty', buy: 18, q: 4, color: '#2a4a8a', unlock: 3, desc: 'Deep blue dramatic mascara.' });
  add({ name: 'Natural Wispy Lashes', cat: 'lashes', brand: 'moonlit', buy: 15, q: 4, unlock: 2, desc: 'Feather-light everyday lashes.' });
  add({ name: 'Drama Queen Lashes', cat: 'lashes', brand: 'golden', buy: 28, q: 5, unlock: 4, desc: 'Full voluminous strip lashes.' });

  // ---- BLUSH / CONTOUR / HIGHLIGHT ----
  add({ name: 'Blush - Peach Fizz', cat: 'blush', brand: 'cocoa', buy: 11, q: 3, color: '#f0a882', unlock: 1, desc: 'Sunny youthful peach.' });
  add({ name: 'Blush - Dusty Rose', cat: 'blush', brand: 'rose', buy: 13, q: 4, color: '#d49090', unlock: 1, desc: 'Classic soft rose.' });
  add({ name: 'Blush - Coral Crush', cat: 'blush', brand: 'kitty', buy: 13, q: 4, color: '#e87f6b', unlock: 2, desc: 'Vibrant coral flush.' });
  add({ name: 'Blush - Mauve Mist', cat: 'blush', brand: 'moonlit', buy: 15, q: 4, color: '#b98a9b', unlock: 2, desc: 'Cool muted mauve.' });
  add({ name: 'Blush - Berry Pop', cat: 'blush', brand: 'kitty', buy: 14, q: 3, color: '#c95f7f', unlock: 3, desc: 'Playful berry stain.' });
  add({ name: 'Blush - Apricot Glow', cat: 'blush', brand: 'whisker', buy: 11, q: 3, color: '#f0b87f', unlock: 1, desc: 'Warm apricot wash.' });
  add({ name: 'Contour - Cool Taupe', cat: 'contour', brand: 'velvet', buy: 15, q: 4, color: '#9b8578', unlock: 1, desc: 'Gray-toned shadow for chiseling.' });
  add({ name: 'Contour - Warm Beta', cat: 'contour', brand: 'cocoa', buy: 14, q: 3, color: '#a5806a', unlock: 1, desc: 'Warm bronzy contour cream.' });
  add({ name: 'Contour Duo Stick', cat: 'contour', brand: 'moonlit', buy: 24, q: 5, color: '#8a7060', unlock: 3, desc: 'Sculpt + highlight in one.' });
  add({ name: 'Highlighter - Champagne', cat: 'highlighter', brand: 'velvet', buy: 14, q: 4, color: '#eed9b4', unlock: 1, desc: 'Soft golden glow.' });
  add({ name: 'Highlighter - Rose Gold', cat: 'highlighter', brand: 'moonlit', buy: 18, q: 4, color: '#e8b8a8', unlock: 2, desc: 'Pearly rose sheen.' });
  add({ name: 'Highlighter - Pearl Ice', cat: 'highlighter', brand: 'kitty', buy: 16, q: 4, color: '#dfe4ea', unlock: 3, desc: 'Cool pearl flash.' });
  add({ name: 'Highlighter - Holo Lavender', cat: 'highlighter', brand: 'kitty', buy: 20, q: 4, color: '#cbb8e8', unlock: 3, desc: 'Iridescent party glow.' });

  // ---- LIPS ----
  const lips = [
    ['Classic Red', '#c9424f', 'velvet', 15, 1], ['Rose Whisper', '#c97f8a', 'rose', 13, 1],
    ['Coral Pop', '#e8735f', 'cocoa', 13, 2], ['Mauve Court', '#a5708a', 'moonlit', 17, 2],
    ['Berry Ink', '#8a4a6b', 'kitty', 15, 3], ['Nude Peach', '#d9a184', 'whisker', 11, 1],
    ['Plum Noir', '#6b4257', 'golden', 22, 4], ['Shimmer Pink', '#e8a0b8', 'moonlit', 19, 2],
  ];
  for (const [name, hex, brand, buy, unlock] of lips) {
    add({ name: name + ' Lipstick', cat: 'lipstick', brand, buy, q: unlock >= 4 ? 5 : 4, color: hex, unlock, desc: 'Creamy full-color lipstick.' });
  }
  const glosses = [['Clear Gloss', '#f0e8e0'], ['Pink Sparkle', '#f0b8c8'], ['Peach Shine', '#f0c8a0'], ['Lavender Frost', '#d8c8f0']];
  for (const [name, hex] of glosses) add({ name, cat: 'gloss', brand: 'whisker', buy: 9, q: 3, color: hex, unlock: 1, desc: 'High-shine lip gloss.' });
  const tints = [['Cherry Stain', '#c94a5a'], ['Berry Stain', '#9b4a6b'], ['Coral Stain', '#e87f6b'], ['Plum Stain', '#7f4a63']];
  for (const [name, hex] of tints) add({ name, cat: 'tint', brand: 'rose', buy: 12, q: 4, color: hex, unlock: 2, desc: 'Water-glow lip tint.' });
  const lliners = [['Nude Liner', '#c9a08a'], ['Rose Liner', '#b97f8a'], ['Red Brown Liner', '#9b5a52']];
  for (const [name, hex] of lliners) add({ name, cat: 'lip liner', brand: 'velvet', buy: 8, q: 3, color: hex, unlock: 1, desc: 'Anti-feathering lip liner.' });

  // ---- SETTING ----
  add({ name: 'Matte Fix Spray', cat: 'setting', brand: 'teal', buy: 13, q: 3, color: '#d8e4e8', unlock: 1, desc: 'Locks look for 12h, matte.' });
  add({ name: 'Dew Lock Spray', cat: 'setting', brand: 'moonlit', buy: 20, q: 4, color: '#e8dce8', unlock: 2, desc: 'Melts powdery finish into a glow.' });

  // ---- TOOLS (durable, one per inventory) ----
  add({ name: 'Foundation Brush', cat: 'brushes', brand: 'whisker', buy: 18, q: 2, unlock: 1, tool: true, desc: 'Basic flat foundation brush.' });
  add({ name: 'Buffing Brush', cat: 'brushes', brand: 'velvet', buy: 34, q: 4, unlock: 2, tool: true, desc: 'Dense dome for airbrush finish.' });
  add({ name: 'Fluffy Blending Brush', cat: 'brushes', brand: 'cocoa', buy: 26, q: 3, unlock: 1, tool: true, desc: 'Soft diffuse brush for shadow.' });
  add({ name: 'Detail Shader Brush', cat: 'brushes', brand: 'kitty', buy: 22, q: 3, unlock: 1, tool: true, desc: 'Precise lid and liner work.' });
  add({ name: 'Angled Liner Brush', cat: 'brushes', brand: 'golden', buy: 30, q: 5, unlock: 4, tool: true, desc: 'Pro angled brush for wings.' });
  add({ name: 'Latex-Free Sponge Pack x5', cat: 'sponges', brand: 'whisker', buy: 8, q: 3, unlock: 1, uses: 'consumable', stack: 5, desc: 'Damp sponges for foundation.' });
  add({ name: 'Velvet Puffs x10', cat: 'sponges', brand: 'velvet', buy: 7, q: 3, unlock: 1, uses: 'consumable', stack: 10, desc: 'Soft puffs for powder.' });

  // ---- STORAGE (capacity effects) ----
  add({ name: 'Drawer Organizer', cat: 'storage', brand: 'teal', buy: 40, q: 4, unlock: 2, tool: true, effect: 'capacity', amount: 30, desc: '+30 storage capacity.' });
  add({ name: 'Bin Rack', cat: 'storage', brand: 'whisker', buy: 55, q: 3, unlock: 2, tool: true, effect: 'capacity', amount: 50, desc: '+50 storage capacity.' });

  // ---- Vietnamese display names (i18n; falls back to EN via PP.products.vi) ----
  const VI_SHADE = { Porcelain: 'Trắng Sứ', Ivory: 'Ngà', Bisque: 'Be Nâu', Honey: 'Mật Ong', Cinnamon: 'Quế', Cocoa: 'Cacao' };
  const VI_LINE = {
    'Dewy Silk': 'Lụa Mọng', 'Velvet Veil': 'Nhung Mềm', 'Platinum Couture': 'Couture Platinum',
    'Bright Eyes': 'Mắt Sáng', 'Full Cover Cream': 'Kem Che Khuyết',
  };
  const VI_NAMES = {
    'Finishing Loose Powder': 'Phấn Phủ Hoàn Thiện', 'Pressed Setting Powder': 'Phấn Ép Cố Định', 'HD Micro Powder': 'Phấn Micro HD',
    'Pore Veil Primer': 'Primer Mịn Lỗ', 'Glow Getter Primer': 'Primer Phát Sáng',
    'Rose Water Toner': 'Toner Hoa Hồng', 'Lavender Calm Toner': 'Toner Oải Hương',
    'Hydra Purr Serum': 'Serum Cấp Nước', 'Vitamin C Dew Serum': 'Serum Vitamin C', 'Collagen Elixir': 'Tinh Chất Collagen',
    'Cloud Cream Moisturizer': 'Kem Dưỡng Mây', 'Barrier Repair Cream': 'Kem Phục Hồi Da',
    'Micellar Gentle Water': 'Nước Micellar', 'Cocoa Butter Cleansing Balm': 'Balm Tẩy Trang Bơ Cacao',
    'Cotton Pads x30': 'Bông Tẩy Trang x30', 'Brush Shampoo': 'Dầu Gội Cọ',
    'Brow Pencil - Soft Brown': 'Chì Mày - Nâu Nhẹ', 'Brow Pencil - Ash': 'Chì Mày - Xám', 'Brow Pomade - Ebony': 'Pomade Mày - Đen',
    'Nudes Palette': 'Bảng Màu Nude', 'Rosé Palette': 'Bảng Màu Hồng', 'Sunset Palette': 'Bảng Màu Hoàng Hôn',
    'Party Brights Palette': 'Bảng Màu Tiệc Bữa', 'Vintage Noir Palette': 'Bảng Màu Noir Cổ Điển',
    'Champagne Shimmer Single': 'Single Nhũ Champagne', 'Peach Cream Single': 'Single Kem Đào',
    'Dusty Rose Matte Single': 'Single Hồng Xám', 'Lavender Dream Single': 'Single Oải Hương',
    'Teal Splash Single': 'Single Xanh Teal', 'Midnight Gold Single': 'Single Vàng Đêm',
    'Liquid Liner - Black': 'Kẻ Mắt Nước - Đen', 'Pencil Liner - Brown': 'Kẻ Mắt Bút - Nâu',
    'Gel Liner - Grape': 'Kẻ Gel - Tím', 'Gold Flake Liner': 'Kẻ Mắt Flake Vàng',
    'Lengthen Mascara': 'Mascara Dài', 'Volume Mascara - Brown': 'Mascara Dày - Nâu', 'Sapphire Mascara': 'Mascara Sapphire',
    'Natural Wispy Lashes': 'Mi Giả Tự Nhiên', 'Drama Queen Lashes': 'Mi Giả Dramatic',
    'Blush - Peach Fizz': 'Phấn Má - Đào', 'Blush - Dusty Rose': 'Phấn Má - Hồng Xám', 'Blush - Coral Crush': 'Phấn Má - Coral',
    'Blush - Mauve Mist': 'Phấn Má - Mauve', 'Blush - Berry Pop': 'Phấn Má - Dâu', 'Blush - Apricot Glow': 'Phấn Má - Mơ',
    'Contour - Cool Taupe': 'Tạo Khối - Nâu Xám', 'Contour - Warm Beta': 'Tạo Khối - Nâu Ấm', 'Contour Duo Stick': 'Thỏi Tạo Khối Kép',
    'Highlighter - Champagne': 'Bắt Sáng - Champagne', 'Highlighter - Rose Gold': 'Bắt Sáng - Hồng Vàng',
    'Highlighter - Pearl Ice': 'Bắt Sáng - Ngọc Trai', 'Highlighter - Holo Lavender': 'Bắt Sáng - Oải Hương Holo',
    'Classic Red Lipstick': 'Son Đỏ Cổ Điển', 'Rose Whisper Lipstick': 'Son Hồng Nhẹ Nhàng', 'Coral Pop Lipstick': 'Son Coral',
    'Mauve Court Lipstick': 'Son Mauve', 'Berry Ink Lipstick': 'Son Dâu', 'Nude Peach Lipstick': 'Son Đào Nude',
    'Plum Noir Lipstick': 'Son Mận Tím', 'Shimmer Pink Lipstick': 'Son Hồng Nhũ',
    'Clear Gloss': 'Son Bóng Trong', 'Pink Sparkle': 'Son Bóng Nhũ Hồng', 'Peach Shine': 'Son Bóng Đào', 'Lavender Frost': 'Son Bóng Oải Hương',
    'Cherry Stain': 'Tint Anh Đào', 'Berry Stain': 'Tint Dâu', 'Coral Stain': 'Tint Coral', 'Plum Stain': 'Tint Mận',
    'Nude Liner': 'Kẻ Môi Nude', 'Rose Liner': 'Kẻ Môi Hồng', 'Red Brown Liner': 'Kẻ Môi Nâu Đỏ',
    'Matte Fix Spray': 'Xịt Cố Định Mild', 'Dew Lock Spray': 'Xịt Khoá Ẩm',
    'Foundation Brush': 'Cọ Kem Nền', 'Buffing Brush': 'Cọ Tròn Pha', 'Fluffy Blending Brush': 'Cọ Phồng Pha Màu',
    'Detail Shader Brush': 'Cọ Chi Tiết Mắt', 'Angled Liner Brush': 'Cọ Chếch Kẻ Mắt',
    'Latex-Free Sponge Pack x5': 'Mút Không Latex x5', 'Velvet Puffs x10': 'Bột Nhồi Nhung x10',
    'Drawer Organizer': 'Ngăn Kéo Sắp Xếp', 'Bin Rack': 'Kệ Ngăn',
  };
  for (const p of P) {
    if (VI_NAMES[p.name]) { p.vi = VI_NAMES[p.name]; continue; }
    const parts = p.name.split(' ');
    const shade = parts[parts.length - 1];
    const line = parts.slice(0, -1).join(' ');
    if (VI_SHADE[shade] && VI_LINE[line]) p.vi = VI_LINE[line] + ' ' + VI_SHADE[shade];
  }

  PP.products = {
    CATS, SHADES,
    list: P,
    byId: Object.fromEntries(P.map(p => [p.id, p])),
    byCat: (cat) => P.filter(p => p.cat === cat),
    get: (id) => P.find(p => p.id === id),
    count: () => P.length,
    // localized display name (VI when the game language is vi, else EN)
    vi: (p) => (p && PP.i18n && PP.i18n.lang === 'vi' && p.vi) ? p.vi : (p ? p.name : ''),
  };
  // id assignment pass (ensure stable): use index-based ids
  PP.products.list.forEach((p, i) => { if (!p.id.startsWith('p')) p.id = 'p' + (i + 1); });
  PP.products.byId = Object.fromEntries(P.map(p => [p.id, p]));

  // starter kit so the vertical slice is playable on day 1
  PP.products.starterKit = () => {
    const find = (name) => P.find(p => p.name.startsWith(name))?.id;
    const inv = {};
    const give = (name, n) => { const id = find(name); if (id) inv[id] = (inv[id] || 0) + n; };
    give('Micellar Gentle Water', 2);
    give('Cotton Pads', 6);
    give('Brush Shampoo', 1);
    give('Rose Water Toner', 2);
    give('Hydra Purr Serum', 2);
    give('Cloud Cream Moisturizer', 2);
    give('Pore Veil Primer', 2);
    give('Dewy Silk Bisque', 4);      // starter foundation (tone 3)
    give('Bright Eyes Bisque', 3);    // concealer
    give('Finishing Loose Powder', 3);
    give('Brow Pencil - Soft Brown', 2);
    give('Nudes Palette', 1);
    give('Liquid Liner - Black', 2);
    give('Lengthen Mascara', 2);
    give('Blush - Peach Fizz', 2);
    give('Contour - Warm Beta', 1);
    give('Highlighter - Champagne', 1);
    give('Nude Peach Lipstick', 2);
    give('Clear Gloss', 1);
    give('Matte Fix Spray', 2);
    give('Foundation Brush', 1);
    give('Fluffy Blending Brush', 1);
    give('Detail Shader Brush', 1);
    give('Latex-Free Sponge Pack', 4);
    give('Velvet Puffs', 4);
    return inv;
  };
})();