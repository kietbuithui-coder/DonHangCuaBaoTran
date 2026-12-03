/* Locked brand palette */
(() => {
  const PP = (globalThis.PP ||= {});
  PP.pal = {
    cream:    '#f6e7d3', creamD: '#e8d3b4', creamDD:'#d8bd97',
    peach:    '#f7c8b4', peachD: '#eba98f',
    rose:     '#c98b8b', roseD:  '#a76b6b', roseL: '#e0b3b3',
    lavender: '#b9a7d6', lavD:   '#9682bd', lavL:  '#d3c7e8',
    cocoa:    '#6b4a3a', cocoaD: '#4a3229', cocoaL: '#8a6650',
    gold:     '#e8b85c', goldD:  '#c9963c', goldL: '#f3d491',
    teal:     '#6fa8a0', tealD:  '#4f8a82', tealL: '#a3c9c3',
    beige:    '#e3cba8', beigeD: '#cbb08a',
    ink:      '#2b1d26',
    white:    '#fff8ee',
    red:      '#c9556b', green: '#7ba05b',
  };
  // UI helpers colors
  PP.pal.panelBg = '#fbf1e0';
  PP.pal.panelBg2 = '#f3e2c8';
  PP.pal.shadow = 'rgba(43,29,38,0.22)';
})();