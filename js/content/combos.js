/* 群英戰記 — 組合技：指定英雄同時在場、大招都集滿時，合力施放
   members：成員英雄 key（3～5 人）；power：對全體敵人的威力倍率（以成員平均攻擊計）；
   vfx：每位成員出手時使用的特效；stun：全體暈眩秒數；buff：我方全體攻擊加成；heal：我方全體回復（最大生命比例） */
window.COMBOS = [
  { key: 'wolong', name: '借東風・萬艦齊發', members: ['zhuge', 'zhenghe', 'koxinga'], el: 'wind', power: 3.0, vfx: ['tornado', 'ship_broadside', 'cannon_barrage'], buff: 0.2, desc: '臥龍借來東風，兩支艦隊同時開火。' },
  { key: 'zhongyong', name: '忠義三軍', members: ['guanyu', 'mulan', 'yisunsin'], el: 'physical', power: 3.2, vfx: ['heavy_cleave', 'spin_slash', 'ship_ram'], stun: 1.2, desc: '關羽、木蘭與李舜臣並肩衝陣。' },
  { key: 'science', name: '相對論・電鐳風暴', members: ['tesla', 'curie', 'einstein'], el: 'lightning', power: 3.4, vfx: ['lightning_storm', 'radiance', 'gravity_well'], stun: 1.0, desc: '交流電、放射光與扭曲的時空一起爆發。' },
  { key: 'conqueror', name: '萬王鐵蹄', members: ['genghis', 'alexander', 'caesar'], el: 'earth', power: 3.3, vfx: ['horse_archer_whirl', 'charge_dust', 'shockwave'], buff: 0.25, desc: '三位征服者同時揮軍，大地為之震動。' },
  { key: 'gloire', name: '法蘭西與聖光', members: ['joan', 'napoleon', 'elcid'], el: 'holy', power: 3.0, vfx: ['holy_banner', 'musket_volley', 'sun_beam'], heal: 0.25, desc: '聖女的旗幟下，炮火與騎士一同前進。' },
  { key: 'golden', name: '黃金帝國', members: ['cleopatra', 'cyrus', 'suleiman', 'mansamusa'], el: 'holy', power: 3.6, vfx: ['gold_rain', 'sun_beam', 'holy_light', 'radiance'], buff: 0.3, heal: 0.15, desc: '四位帝王傾國之富，黃金如雨落下。' },
  { key: 'mediterranean', name: '地中海之盾', members: ['hannibal', 'leonidas', 'archimedes'], el: 'earth', power: 3.2, vfx: ['elephant_stampede', 'shield_dome', 'mirror_beam'], stun: 1.0, desc: '戰象衝鋒、方陣死守，再補上一道聚光。' },
  { key: 'renaissance', name: '天才交響曲', members: ['davinci', 'beethoven', 'nightingale'], el: 'sound', power: 2.8, vfx: ['gear_construct', 'sound_wave', 'heal_aura'], heal: 0.35, desc: '機械、樂章與護理之光交織成一首交響曲。' },
  { key: 'otherworld', name: '異界共鳴', members: ['homaru', 'raiga', 'breya', 'mira', 'jin'], el: 'star', power: 4.2, vfx: ['shadow_clone', 'energy_beam', 'giant_fist', 'starfall', 'robot_drop'], stun: 1.5, buff: 0.2, desc: '五位異界英雄同時解放力量。' },
  { key: 'heroines', name: '巾幗不讓', members: ['trung', 'lakshmibai', 'nzinga', 'mulan'], el: 'fire', power: 3.6, vfx: ['flame_wave', 'fire_burst', 'serpent_strike', 'spin_slash'], buff: 0.25, desc: '四位女傑一同殺入敵陣。' },
  { key: 'sakura', name: '櫻吹雪・千本', members: ['nobunaga', 'kohaku', 'oboro', 'chizuru'], el: 'wind', power: 3.5, vfx: ['musket_volley', 'iaido_flash', 'smoke_bomb', 'paper_cranes'], stun: 1.0, desc: '鐵砲、居合與千紙鶴化作滿天櫻吹雪。' },
  { key: 'highland', name: '天空與海港', members: ['pachacuti', 'peter', 'monarudao'], el: 'earth', power: 3.0, vfx: ['earth_upheaval', 'ship_broadside', 'spirit_wolf'], buff: 0.2, desc: '高原之王、海港之帝與山林勇士的合擊。' }
];
