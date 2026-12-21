// Each item is tied to a single stop. Names, effects and prices are fictional.
export type Effect = 'food' | 'rest' | 'work' | 'photo'
export type Item = {
  id: string
  title: string
  price: number
  effect: Effect
  power: number
  color: number
  detail: string
}
export const bagLimit = 5
function item(
  n: number,
  title: string,
  price: number,
  effect: Effect,
  power: number,
  color: number,
  detail: string,
): Item {
  return { id: 'shop' + n, title, price, effect, power, color, detail }
}
export const stock = [
  item(
    1,
    '湯気の立つ豚まん',
    180,
    'food',
    65,
    0xf6bd7e,
    '生姜の香りがするふっくらした包み。二つに割ると湯気が立つ。',
  ),
  item(
    2,
    '朝いちブレンド',
    140,
    'food',
    50,
    0xc7855a,
    '焙煎した豆の香ばしさ。乗り換えの合間にひと息。',
  ),
  item(
    3,
    'パイのシュークリーム',
    120,
    'food',
    42,
    0xffb443,
    'さくさくの皮からバニラの香りが広がる。',
  ),
  item(
    4,
    'はちみつレモン',
    90,
    'food',
    35,
    0xffda49,
    '坂道を駆け上がったあとにうれしい、冷たい一本。',
  ),
  item(5, '琥珀のプリン', 160, 'food', 55, 0xda693c, 'ほろ苦いカラメルが底に隠れている。'),
  item(6, '木苺のタルト', 200, 'food', 72, 0xeb5869, '真っ赤な木苺と、香ばしいアーモンドの生地。'),
  item(
    7,
    '柿の葉の包みずし',
    250,
    'food',
    94,
    0x69bd83,
    '笹色の小箱に、葉の香りが移ったすしが三つ。',
  ),
  item(8, '季節のしずく飴', 70, 'food', 26, 0x79d5ef, '光を通す小さな飴。今日は夏みかん味。'),
  item(
    9,
    '金のしおり',
    600,
    'work',
    20,
    0xffb62e,
    '金色の小さなしおり。手渡した相手に名前を覚えてもらえる。',
  ),
  item(
    10,
    'きなこわらび餅',
    130,
    'food',
    48,
    0xdba457,
    '弾力のある小さなわらび餅に、黒蜜をひとさじ。',
  ),
  item(11, '塩サイダー', 80, 'food', 30, 0x7cc8fe, '海の色をした瓶の中で炭酸がはじける。'),
  item(
    12,
    '空色のファインダー',
    550,
    'photo',
    25,
    0x32d8ff,
    'ガラスの向こうで空が広がる、小さな四角いレンズ。',
  ),
  item(
    13,
    '若葉のピン',
    440,
    'rest',
    35,
    0x5affa6,
    'かばんに付ける若葉色のピン。足取りも軽くなる。',
  ),
  item(
    14,
    '桜のコサージュ',
    1050,
    'work',
    35,
    0xff568d,
    '淡い桜色の胸飾り。届け物をすると花の香りが残る。',
  ),
  item(15, '銀の風車', 850, 'rest', 55, 0xdaf5ff, '風が吹くとくるりと回る、軽い銀色の飾り。'),
  item(
    16,
    'すみれのレンズ',
    990,
    'photo',
    45,
    0xc184ff,
    '菫色の縁飾り。広場の端からでも構図を決めやすい。',
  ),
  item(
    17,
    '焼きたて塩バター',
    140,
    'food',
    53,
    0xe8a759,
    'ホームまでバターの香りが漂う、焼きたてのパン。',
  ),
  item(
    18,
    '揚げそば弁当',
    260,
    'food',
    100,
    0xee7d39,
    '甘いお揚げとだしが決め手。食べれば元気いっぱい。',
  ),
  item(
    19,
    '梅のおにぎり',
    115,
    'food',
    45,
    0xfa7191,
    '手のひらに収まる三角形。真ん中に酸っぱい梅干し。',
  ),
  item(20, '麦茶', 60, 'food', 23, 0xc29158, '夏のホームで飲みたい香ばしい麦茶。'),
]
export const supply = (id: string) => stock.find((g) => g.id === id)
export const benefit = (g: Item) =>
  g.effect === 'food'
    ? 'スタミナを ' + g.power + ' 回復'
    : { rest: 'スタミナの自然回復', work: '依頼の基本報酬', photo: '写真の中央枠の許容幅' }[
        g.effect
      ] +
      ' ＋' +
      g.power +
      '%'
