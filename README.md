# iPhone 18 Pro Max, konsept site

iPhone 18 Pro Max için kaydırdıkça ilerleyen, liquid glass arayüzlü 3D ürün sayfası. Bütün teknik veriler [Apple Türkiye](https://www.apple.com/tr/iphone-18-pro/) sayfalarından alındı.

> Hayran yapımı bir konsept. Apple ile bağlantısı yoktur, Apple tarafından onaylanmamıştır.

![iPhone 18 Pro Max](app/opengraph-image.jpg)

## Neler var

- **Tek telefon, bütün sayfa:** aynı 3D model bölümden bölüme taşınır, döner, dört renge ayrılır ve parçalarına açılır.
- **Liquid glass:** cam paneller arkalarındaki sahneyi gerçekten kırar, ışıkları imleci izler.
- **Hareketli diyafram:** ƒ/1.48 ile ƒ/4.0 arasında lensin kanatları kapanır, vizördeki ışıklar da ona göre küçülür.
- **0,5x ile 8x zoom:** Galata Kulesi'nin penceresine kadar kaydırılır.
- **Canlı ekran:** telefonda ziyaretçinin kendi saati ve tarihi, Dynamic Island etkinlikleri, şarj halkası ve Siri konuşmaları çalışır.
- **Renk seçince her şey değişir:** telefon, duvar kağıdı ve sayfanın bütün renkleri.
- **Kendininkini kur:** renk ve kapasiteye göre güncel fiyat, telefonda artırılmış gerçeklik görünümü.
- **Tur:** sayfayı kendi kendine gezdirir, dokununca durur.

## Çalıştırma

```bash
npm install
```

```bash
npm run dev
```

Site `http://localhost:3000` adresinde açılır. Yayın derlemesi için `npm run build`, ardından `npm start`.

## Yapı

| Klasör | İçerik |
|---|---|
| `components/` | Sayfa bölümleri |
| `lib/stage.ts`, `lib/choreo.ts` | 3D sahne ve telefonun bölümlere göre duruşları |
| `lib/screen.ts` | Telefonun canlı ekranı |
| `lib/liquid.ts` | Cam kırılması |
| `lib/backdrop.ts` | Akan duvar kağıdı |
| `lib/data.ts` | Teknik veriler, fiyatlar ve karşılaştırmalar |
| `public/` | Model, duvar kağıtları, AR dosyaları |

Next.js 16, React 19, TypeScript, three.js ve Lenis ile yazıldı.

## Tarayıcı notları

- Cam kırılması masaüstü Chrome ve Edge'de çalışır. Safari, Firefox ve mobil tarayıcılar aynı panelleri buzlu cam olarak gösterir.
- "Hareketi azalt" ayarı açıksa animasyonlar kapanır.
- WebGL yoksa sayfa 3D telefon olmadan çalışır.

## Kaynaklar

- 3D model: Apple'ın AR Quick Look dosyasından dönüştürüldü.
- Duvar kağıtları: Apple, [iDownloadBlog](https://www.idownloadblog.com) üzerinden.
- Yazı tipi: [Mona Sans](https://github.com/github/mona-sans).

iPhone, Dynamic Island, Siri ve Apple logosu Apple Inc.'in ticari markalarıdır. Model ve duvar kağıtlarının hakları Apple'a aittir.
