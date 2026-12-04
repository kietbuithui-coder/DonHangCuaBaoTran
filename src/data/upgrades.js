/* Upgrades: furniture / equipment / interior / decor + staff roles. Effects are real (read by systems). */
(() => {
  const PP = (globalThis.PP ||= {});
  PP.upgrades = [
    // furniture
    { id: 'mirror_t2', cat: 'furniture', name: 'Ornate Gilt Mirror', cost: 220, lvl: 2,
      effect: 'repGain +8%', desc: 'A grand framed mirror. Clients love their reflection.' },
    { id: 'chair_t2', cat: 'furniture', name: 'Plush Client Chair', cost: 180, lvl: 1,
      effect: 'client patience +15%', desc: 'Velvet cushion stops fidgety paws.' },
    { id: 'table_t2', cat: 'furniture', name: 'Pro Makeup Table', cost: 260, lvl: 2,
      effect: 'technique score +4%', desc: 'Organized, lit, roomy work surface.' },
    { id: 'sofa_t2', cat: 'furniture', name: 'Deluxe Waiting Sofa', cost: 150, lvl: 1,
      effect: 'waiting patience +20%', desc: 'Waiting feels like a lounge now.' },
    // equipment
    { id: 'lamp_pro', cat: 'equipment', name: 'Professional Lamp', cost: 300, lvl: 3,
      effect: 'technique score +5%', desc: 'Color-accurate light reveals every blend.' },
    { id: 'computer', cat: 'equipment', name: 'Management Computer', cost: 350, lvl: 2,
      effect: 'supplier discount +5%', desc: 'Order tracking, bulk deals, invoices.' },
    { id: 'storage_sys', cat: 'equipment', name: 'Storage System', cost: 280, lvl: 2,
      effect: 'capacity +40', desc: 'Labeled bins for every shade.' },
    { id: 'steamer', cat: 'equipment', name: 'Face Steamer', cost: 250, lvl: 3,
      effect: 'prep score +10%', desc: 'Pore-perfect preparation boost.' },
    { id: 'uv_box', cat: 'equipment', name: 'UV Tool Sterilizer', cost: 300, lvl: 4,
      effect: 'tools auto-clean daily', desc: 'Hygiene solved forever.' },
    // interior
    { id: 'wall_paper', cat: 'interior', name: 'Rose Wallpaper', cost: 200, lvl: 2,
      effect: '+1 max client/day', desc: 'Chic walls pull in walk-ins.' },
    { id: 'floor_wood', cat: 'interior', name: 'Herringbone Floor', cost: 240, lvl: 3,
      effect: 'repGain +6%', desc: 'Premium bones for a premium studio.' },
    { id: 'curtain', cat: 'interior', name: 'Lace Curtains', cost: 120, lvl: 1,
      effect: 'patience +10%', desc: 'Soft light, softer moods.' },
    { id: 'warm_light', cat: 'interior', name: 'Warm String Lights', cost: 160, lvl: 1,
      effect: 'tips +10%', desc: 'Golden-hour glow all day.' },
    // decor (placeable)
    { id: 'dec_plant', cat: 'decor', name: 'Potted Fern', cost: 60, lvl: 1, decor: 10, spot: 'shelf_top', desc: 'Fresh green touch.' },
    { id: 'dec_painting', cat: 'decor', name: 'Cat Portrait', cost: 90, lvl: 1, decor: 15, spot: 'wall_left', desc: 'Local artist piece.' },
    { id: 'dec_rug', cat: 'decor', name: 'Floral Rug', cost: 80, lvl: 1, decor: 12, spot: 'floor_mid', desc: 'Cosy under paws.' },
    { id: 'dec_lamp', cat: 'decor', name: 'Moon Lamp', cost: 110, lvl: 2, decor: 18, spot: 'sofa_side', desc: 'Dreamy corner glow.' },
    { id: 'dec_vase', cat: 'decor', name: 'Vase of Daisies', cost: 50, lvl: 1, decor: 8, spot: 'counter', desc: 'Fresh flowers daily.' },
    { id: 'dec_books', cat: 'decor', name: 'Beauty Books', cost: 140, lvl: 2, decor: 20, spot: 'shelf_top2', desc: 'Technique literature.' },
    { id: 'dec_fairy', cat: 'decor', name: 'Fairy Lights', cost: 130, lvl: 3, decor: 22, spot: 'mirror_top', desc: 'Twinkle around the mirror.' },
    { id: 'dec_poster', cat: 'decor', name: 'Vintage Poster', cost: 70, lvl: 1, decor: 10, spot: 'wall_right', desc: 'Old-school glam ads.' },
  ];
  PP.upgrades.byId = Object.fromEntries(PP.upgrades.map(u => [u.id, u]));
  PP.decorSpots = [
    { id: 'shelf_top', x: 160, y: 66 }, { id: 'shelf_top2', x: 208, y: 66 },
    { id: 'wall_left', x: 148, y: 40 }, { id: 'wall_right', x: 350, y: 44 },
    { id: 'floor_mid', x: 236, y: 216 }, { id: 'sofa_side', x: 132, y: 160 },
    { id: 'counter', x: 442, y: 128 }, { id: 'mirror_top', x: 268, y: 24 },
  ];

  PP.staffRoles = [
    { id: 'assistant', name: 'Makeup Assistant', wage: 25, lvl: 2,
      effect: 'Duty: tool duty OR prep XP bonus',
      names: ['Mittens','Socks','Peanut'],
      tasks: [
        { id: 'tools', name: 'TOOL DUTY', effect: 'Tools auto-cleaned each morning' },
        { id: 'prep', name: 'PREP HELP', effect: '+15 XP per completed service' },
      ] },
    { id: 'receptionist', name: 'Receptionist', wage: 30, lvl: 2,
      effect: 'Duty: front desk OR bookings',
      names: ['Delores','Bella','Frankie'],
      tasks: [
        { id: 'front', name: 'FRONT DESK', effect: '+1 waiting spot in the shop' },
        { id: 'book', name: 'BOOKINGS', effect: '+1 client arrival per day' },
      ] },
    { id: 'inventory', name: 'Inventory Manager', wage: 20, lvl: 3,
      effect: 'Duty: order discounts OR stock audit',
      names: ['Ledger','Abacus','Clip'],
      tasks: [
        { id: 'orders', name: 'ORDERS', effect: '-5% on all supply orders' },
        { id: 'audit', name: 'AUDIT', effect: '+8 storage capacity' },
      ] },
    { id: 'cleaner', name: 'Cleaning Staff', wage: 18, lvl: 2,
      effect: 'Duty: tip boost OR auto-clean',
      names: ['Sparkle','Duster','Sweep'],
      tasks: [
        { id: 'tips', name: 'TIPS', effect: '+5% tips on every service' },
        { id: 'hygiene', name: 'HYGIENE', effect: 'Tools auto-cleaned each morning' },
      ] },
  ];
})();