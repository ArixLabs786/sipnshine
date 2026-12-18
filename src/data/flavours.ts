/**
 * Flavour + size configuration. Every section of the site (hero, 3D cup colours,
 * floating ingredients, cards, shop, cart) is driven from this one file.
 * Ingredient keys used in `inside`, `float` and `top`:
 * straw, mango, pine, mint, tea, ice, drop, caramel, bean, choc, puff, cream, blue, lav, coco
 */
export interface Flavour {
  id: string; name: string; short: string; word: string; kick: string; tag: string; desc: string; price: number;
  bg: string; bg2: string; ink: string; acc: string; soft: string; dark: string;
  /** liquid colours: [bottom, middle, top, drizzle] */
  liq: [string, string, string, string]; cream: string; chips: string[];
  stats: [string, string][]; inside: [string, string, string][]; float: string[]; top: string;
}
export interface Size { n: string; ml: number; add: number; /** cup scale */ k: number }

export const F: Flavour[] = [
 {id:'strawberry',name:'Strawberry Cloud',short:'Strawberry',word:'STRAWBERRY',kick:'Strawberry smoothie',tag:'Soft as a pink sky.',
  desc:'Ripe strawberries blended with Greek yogurt, crowned with a whipped vanilla cloud and a ribbon of berry syrup.',price:6.5,
  bg:'#FF8FAB',bg2:'#FF7598',ink:'#3D0817',acc:'#D3103A',soft:'#FFE4EB',dark:'#4A0A1C',
  liq:['#C8123F','#EE4C73','#FFB3C4','#A50E30'],cream:'#FFF2F4',chips:['Real strawberries','Greek yogurt','No added colour'],
  stats:[['kcal','240'],['Caffeine','0mg'],['Protein','7g']],
  inside:[['straw','Fresh strawberries','Hand-hulled, never frozen'],['cream','Vanilla cloud cream','Whipped to order'],['ice','Crushed ice','For that slushy edge'],['drop','Berry syrup','Swirled down the cup']],
  float:['straw','ice','straw','drop','straw','ice','cream','straw','drop','ice','straw','drop','ice','straw'],top:'straw'},
 {id:'mango',name:'Mango Rush',short:'Mango',word:'MANGO',kick:'Mango cooler',tag:'Sunshine, shaken loud.',
  desc:'Alphonso mango, a squeeze of lime and crushed ice, finished with fresh mint for a bright, juicy rush.',price:6.25,
  bg:'#FFBE3B',bg2:'#FFAA1C',ink:'#3A1A00',acc:'#D94F00',soft:'#FFF1D1',dark:'#4A2200',
  liq:['#FF6A00','#FF9A12','#FFD45C','#E04400'],cream:'#FFF6E2',chips:['Alphonso mango','Fresh mint','Vegan'],
  stats:[['kcal','190'],['Caffeine','0mg'],['Vit C','80%']],
  inside:[['mango','Alphonso mango','Cut into juicy cubes'],['mint','Fresh mint','Picked that morning'],['ice','Crushed ice','Shaken hard'],['drop','Lime & mango syrup','The bright finish']],
  float:['mango','mint','mango','ice','drop','mango','ice','mint','mango','drop','ice','mango','mint','drop'],top:'mango'},
 {id:'matcha',name:'Matcha Mood',short:'Matcha',word:'MATCHA',kick:'Iced matcha latte',tag:'Calm, but make it vivid.',
  desc:'Ceremonial-grade matcha whisked into oat milk over ice, topped with a soft matcha cream and a dusting of powder.',price:6.75,
  bg:'#8DCB60',bg2:'#7CBD4F',ink:'#0F2A10',acc:'#1C6A2A',soft:'#ECF7E1',dark:'#123A16',
  liq:['#3D8A2E','#6FB548','#D4EBBB','#2A6A20'],cream:'#F1F9E6',chips:['Ceremonial grade','Oat milk','Gentle caffeine'],
  stats:[['kcal','170'],['Caffeine','70mg'],['Sugar','9g']],
  inside:[['tea','Matcha leaves','Stone-ground in Uji'],['puff','Matcha powder','Whisked, never shaken'],['ice','Ice','Slow-melting cubes'],['cream','Matcha cream','A soft green crown']],
  float:['tea','puff','tea','ice','cream','tea','ice','puff','tea','ice','tea','puff','ice','tea'],top:'tea'},
 {id:'blueberry',name:'Blueberry Bliss',short:'Blueberry',word:'BLUEBERRY',kick:'Blueberry lavender shake',tag:'Dreamy, a little bit wild.',
  desc:'Wild blueberries, a hint of lavender and coconut milk, swirled with vanilla cream and blueberry compote.',price:6.6,
  bg:'#8C6FE6',bg2:'#7A5AD9',ink:'#FBF8FF',acc:'#3D1D96',soft:'#EAE3FF',dark:'#2A1468',
  liq:['#3E2090','#7E55D0','#D7C6FF','#2E1470'],cream:'#F8F4FF',chips:['Wild blueberries','Lavender','Coconut milk'],
  stats:[['kcal','220'],['Caffeine','0mg'],['Fibre','5g']],
  inside:[['blue','Wild blueberries','Folded in whole'],['lav','Lavender','Just a whisper'],['cream','Vanilla cream','Piped to order'],['ice','Ice','Blended frosty']],
  float:['blue','lav','blue','ice','cream','blue','drop','ice','blue','lav','blue','ice','drop','blue'],top:'blue'},
 {id:'ocean',name:'Ocean Breeze',short:'Ocean',word:'OCEAN',kick:'Blue coconut cooler',tag:'A holiday in a cup.',
  desc:'Blue spirulina and coconut water shaken with golden pineapple and lime, finished with toasted coconut.',price:6.45,
  bg:'#55C4EE',bg2:'#36B2E0',ink:'#04263A',acc:'#0A64A0',soft:'#E2F6FD',dark:'#06324D',
  liq:['#0A62B0','#2AA2E4','#C2ECFF','#084A88'],cream:'#F4FCFF',chips:['Blue spirulina','Coconut water','Pineapple'],
  stats:[['kcal','160'],['Caffeine','0mg'],['Vit C','60%']],
  inside:[['pine','Golden pineapple','Ripe, sweet chunks'],['coco','Toasted coconut','Shaved fresh'],['drop','Spirulina & lime','Naturally blue'],['ice','Crushed ice','Shaken cold']],
  float:['pine','coco','ice','pine','drop','mint','ice','pine','coco','drop','ice','pine','mint','coco'],top:'pine'},
 {id:'mocha',name:'Mocha Dream',short:'Mocha',word:'MOCHA',kick:'Iced mocha',tag:'Dark, sweet, a little dramatic.',
  desc:'Double espresso and dark chocolate over ice, layered with salted caramel and finished with cold foam.',price:6.95,
  bg:'#7A4A2E',bg2:'#6A3D23',ink:'#FFF0DF',acc:'#F2A65A',soft:'#F6E3CF',dark:'#2A140A',
  liq:['#3A1C0F','#6B3A1E','#C9935F','#E3953F'],cream:'#FFF7EC',chips:['Double espresso','70% dark chocolate','Salted caramel'],
  stats:[['kcal','280'],['Caffeine','150mg'],['Shots','2']],
  inside:[['bean','Espresso beans','Medium-dark roast'],['choc','Dark chocolate','70% cocoa, melted in'],['caramel','Salted caramel','Drizzled down the wall'],['ice','Ice','To keep it bold']],
  float:['bean','choc','bean','ice','caramel','bean','choc','ice','bean','caramel','bean','ice','choc','bean'],top:'bean'}
];
export const SIZES: Size[] = [{n:'Regular',ml:350,add:0,k:.78},{n:'Large',ml:500,add:1.25,k:.89},{n:'Jumbo',ml:700,add:2.25,k:1}];
