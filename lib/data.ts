// Bütün veriler: apple.com/tr/iphone-18-pro, /specs, /iphone/compare ve Apple Store TR (31 Aralık 2026).

export const APPLE = 'https://www.apple.com/tr/iphone-18-pro/';
export const APPLE_STORE = 'https://www.apple.com/tr/shop/buy-iphone/iphone-18-pro';
export const APPLE_USDZ =
  'https://www.apple.com/105/media/us/iphone-18-pro/2026/591df885-5ee2-4173-86e6-401021249f7c/ar/iphone-18-pro-p-sim.usdz';

export const NAV = [
  { id: 'tasarim', label: 'Tasarım' },
  { id: 'diyafram', label: 'Diyafram' },
  { id: 'zoom', label: 'Zoom' },
  { id: 'performans', label: 'Performans' },
  { id: 'pil', label: 'Pil' },
  { id: 'ada', label: 'Dynamic Island' },
  { id: 'siri', label: 'Siri AI' },
  { id: 'gecis', label: 'Karşılaştır' },
  { id: 'teknik', label: 'Özellikler' },
];

export const STOPS = [
  { f: 1.48, label: 'ƒ/1.48', title: 'En çok ışık', text: 'Kanatlar sonuna kadar açık. Loş ışıkta önceki nesle göre yaklaşık yüzde 50 daha iyi performans.' },
  { f: 1.8, label: 'ƒ/1.8', title: 'Denge', text: 'Loş ışık ile alan derinliği arasında, çoğu sahneye uyan orta yol.' },
  { f: 2.8, label: 'ƒ/2.8', title: 'Daha fazla derinlik', text: 'Açıklık daralıyor, sahnenin gerisindeki ayrıntılar da netleşmeye başlıyor.' },
  { f: 4.0, label: 'ƒ/4.0', title: 'Yıldız patlaması', text: 'En geniş alan derinliği. Parlak ışıklar yıldız gibi açılıyor; profesyonel denetimlerden elle seçiyorsun.' },
];

export const LENSES = [
  { zoom: 0.5, label: '0,5', mm: '13 mm', name: 'Fusion Ultra Geniş', ap: 'ƒ/2.2' },
  { zoom: 1, label: '1', mm: '24 mm', name: 'Fusion Ana', ap: 'ƒ/1.48 – ƒ/4.0' },
  { zoom: 2, label: '2', mm: '48 mm', name: 'Fusion Ana', ap: 'ƒ/1.48 – ƒ/4.0' },
  { zoom: 4, label: '4', mm: '100 mm', name: 'Fusion Telefoto', ap: 'ƒ/2.8' },
  { zoom: 8, label: '8', mm: '200 mm', name: 'Fusion Telefoto', ap: 'ƒ/2.8' },
];

export const LAYERS = [
  { name: 'Super Retina XDR ekran', text: '6,9 inç OLED, 2868 × 1320 piksel, açık havada 3000 nit.' },
  { name: 'Buhar haznesi', text: 'Üç kat daha geniş yüzey alanı. 17 Pro’ya göre yüzde 40’a kadar daha iyi performans sürekliliği.' },
  { name: 'A20 Pro', text: 'Çip ve bellek yan yana: 6 çekirdekli CPU, 7 çekirdekli GPU, çift 16 çekirdekli Neural Engine.' },
  { name: 'Alüminyum yekpare kasa', text: 'Yüzde 85 geri dönüştürülmüş alüminyum, IP68.' },
  { name: 'Ceramic Shield arka yüzey', text: 'Gövdeyle aynı renkte cam, 25 W’a kadar MagSafe.' },
];

export type Upgrade = { id: string; hours: number; cpu: number; gpu: string };
export const UPGRADES: Upgrade[] = [
  { id: 'iPhone 17 Pro Max', hours: 6, cpu: 20, gpu: '%40' },
  { id: 'iPhone 17 Pro', hours: 12, cpu: 20, gpu: '%40' },
  { id: 'iPhone 17', hours: 15, cpu: 20, gpu: '%60' },
  { id: 'iPhone 16 Pro Max', hours: 10, cpu: 30, gpu: '%80' },
  { id: 'iPhone 16 Pro', hours: 16, cpu: 30, gpu: '%80' },
  { id: 'iPhone 16', hours: 21, cpu: 30, gpu: '2 kat' },
  { id: 'iPhone 15 Pro Max', hours: 14, cpu: 50, gpu: '2,1 kat' },
  { id: 'iPhone 15 Pro', hours: 20, cpu: 50, gpu: '2,1 kat' },
  { id: 'iPhone 15', hours: 23, cpu: 60, gpu: '2,8 kat' },
  { id: 'iPhone 14 Pro Max', hours: 14, cpu: 60, gpu: '2,8 kat' },
  { id: 'iPhone 14 Pro', hours: 20, cpu: 60, gpu: '2,8 kat' },
  { id: 'iPhone 14', hours: 23, cpu: 80, gpu: '4 kat' },
];

export const VERSUS: [string, string, string][] = [
  ['Çip', 'A20 Pro', 'A19 Pro'],
  ['GPU', '7 çekirdek', '6 çekirdek'],
  ['Neural Engine', 'Çift 16 çekirdek', '16 çekirdek'],
  ['Ana kamera', '48 MP, değişken diyafram', '48 MP'],
  ['Profesyonel denetimler', 'Var', 'Yok'],
  ['Fotoğrafik Stiller', '3. nesil', '2. nesil'],
  ['Sinematik mod', '4K, 60 kare/sn', '4K, 30 kare/sn'],
  ['Video oynatma', '43 saate kadar', '37 saate kadar'],
  ['Online video', '38 saate kadar', '33 saate kadar'],
  ['%50 şarj', 'Yaklaşık 15 dakika', '20 dakika'],
  ['Ağırlık', '249 gram', '231 gram'],
];

export const STORAGE = [
  { id: '256 GB', price: 149999 },
  { id: '512 GB', price: 166999 },
  { id: '1 TB', price: 200999 },
  { id: '2 TB', price: 255999 },
];

export const SPECS: { title: string; rows: [string, string][] }[] = [
  {
    title: 'Ekran',
    rows: [
      ['Panel', '6,9 inç Super Retina XDR OLED, Dynamic Island, Hep Açık'],
      ['Çözünürlük', '2868 × 1320 piksel, 460 ppi'],
      ['Yenileme hızı', '120 Hz’e kadar ProMotion'],
      ['Parlaklık', '1000 nit tipik, 1600 nit HDR, 3000 nit açık hava, 1 nit en düşük'],
      ['Yüzey', 'Ceramic Shield 2, yansıma önleyici kaplama'],
    ],
  },
  {
    title: 'Gövde',
    rows: [
      ['Boyut', '163,4 × 78 × 8,75 mm'],
      ['Ağırlık', '249 gram'],
      ['Malzeme', 'Alüminyum yekpare kasa, Ceramic Shield arka yüzey'],
      ['Dayanıklılık', 'IP68: 6 metrede 30 dakikaya kadar'],
      ['Renkler', 'Burgonya, Siyah, Buzul Rengi, Gümüş Rengi'],
    ],
  },
  {
    title: 'Performans',
    rows: [
      ['Çip', 'A20 Pro'],
      ['CPU', '6 çekirdek: 2 süper, 4 verimlilik'],
      ['GPU', '7 çekirdek, Neural Accelerators, donanım hızlandırmalı ışın izleme'],
      ['Neural Engine', 'Çift 16 çekirdek'],
      ['Kapasite', '256 GB, 512 GB, 1 TB, 2 TB'],
    ],
  },
  {
    title: 'Arka kameralar',
    rows: [
      ['Fusion Ana', '48 MP, 24 mm, ƒ/1.48 – ƒ/1.8 – ƒ/2.8 – ƒ/4.0'],
      ['Fusion Ultra Geniş', '48 MP, 13 mm, ƒ/2.2, 120° görüş alanı'],
      ['Fusion Telefoto', '48 MP, 100 mm (4x) ve 200 mm (8x), ƒ/2.8'],
      ['Dijital zoom', 'Fotoğrafta 40 kata, videoda 24 kata kadar'],
      ['Video', '4K Dolby Vision, saniyede 120 kareye kadar; ProRes RAW, Apple Log 2'],
    ],
  },
  {
    title: 'Ön kamera',
    rows: [
      ['Kamera', '18 MP Center Stage, ƒ/1.9, otomatik netleme'],
      ['Video', '4K Dolby Vision, saniyede 60 kareye kadar'],
      ['Kimlik doğrulama', 'Face ID'],
    ],
  },
  {
    title: 'Pil ve şarj',
    rows: [
      ['Video oynatma', '43 saate kadar'],
      ['Online video', '38 saate kadar'],
      ['Normal kullanım', '29 saate kadar'],
      ['Kablolu', '60 W AVS adaptörle yaklaşık 15 dakikada %50'],
      ['Kablosuz', '25 W’a kadar MagSafe ve Qi2'],
    ],
  },
  {
    title: 'Bağlantı',
    rows: [
      ['Hücresel', 'Apple C2 modem, 5G (sub-6 GHz)'],
      ['Kablosuz', 'Apple N1 çip, Wi‑Fi 7, Bluetooth 6, Thread'],
      ['USB‑C', 'USB 3, 10 Gb/sn’ye kadar, DisplayPort'],
      ['SIM', 'nano-SIM ve eSIM, çift eSIM'],
      ['Sistem', 'iOS 27'],
    ],
  },
];
