# iPhone 18 Pro Max, konsept site

iPhone 18 Pro Max için kaydırdıkça ilerleyen, liquid glass arayüzlü 3D ürün sayfası. Bütün teknik veriler [Apple Türkiye](https://www.apple.com/tr/iphone-18-pro/) sayfalarından alındı.

> Hayran yapımı bir konsept. Apple ile bağlantısı yoktur, Apple tarafından onaylanmamıştır.

![iPhone 18 Pro Max](app/opengraph-image.jpg)

## Neler var

- **Siyah stüdyo:** sade zemin, üstünden ışık geçen krom MAX harfleri ve kaydırmalı öne çıkanlar.
- **Tek telefon, bütün sayfa:** aynı 3D model bölümden bölüme taşınır, döner, dört renge ayrılır ve parçalarına açılır.
- **Liquid glass:** menü, düğmeler ve telefonun üstündeki paneller 3D sahnede çizilen gerçek mercekler. Arkalarındaki telefonu ve duvar kağıdını kenarlarında sıkıştırıp büker, seçim baloncukları sıvı gibi kayar. Menüye ve sekmelere iOS'taki gibi basılı tutup baloncuğu sağa sola sürükleyebilirsin.
- **Hareketli diyafram:** ƒ/1.48 ile ƒ/4.0 arasında lensin kanatları kapanır, vizördeki ışıklar da ona göre küçülür.
- **0,5x ile 8x zoom:** Galata Kulesi'nin penceresine kadar kaydırılır.
- **Canlı ekran:** uzun cam rakamlar duvar kağıdının arkasına giriyor (derinlik efekti); ziyaretçinin kendi saati ve tarihi, Dynamic Island etkinlikleri, şarj halkası ve Siri konuşmaları çalışır.
- **Renk seçince her şey değişir:** telefon, duvar kağıdı ve telefonun arkasındaki ışık.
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
| `lib/glass.ts` | Cam kırılması ve yaylı hareket |
| `lib/scrub.ts` | Basılı tutup kaydırarak seçme |
| `lib/fade.ts` | Bölümler arası yerinde geçiş |
| `lib/chrome.ts`, `lib/view.ts` | Krom harfler ve zoom manzarası |
| `lib/clockface.ts` | Cam saat ve derinlik efekti |
| `lib/backdrop.ts` | Siyah zemin ve telefonun arkasındaki ışık |
| `lib/data.ts` | Teknik veriler, fiyatlar ve karşılaştırmalar |
| `art/` | Zoom manzarasının vektör kaynağı |
| `public/` | Model, duvar kağıtları, AR dosyaları |

Next.js 16, React 19, TypeScript, three.js ve Lenis ile yazıldı.

## Tarayıcı notları

- Cam kırılması WebGL ile çizilir, tarayıcıya özel bir CSS özelliğine dayanmaz.
- İşletim sisteminde "saydamlığı azalt" ayarı açıksa paneller düz renge döner.
- "Hareketi azalt" ayarı açıksa animasyonlar kapanır.
- WebGL yoksa sayfa 3D telefon olmadan çalışır.

## Kaynaklar

- 3D model: Apple'ın AR Quick Look dosyasından dönüştürüldü.
- Duvar kağıtları: Apple, [iDownloadBlog](https://www.idownloadblog.com) üzerinden.
- Cam kırılması: [liquid-glass-webgl](https://github.com/Zqysl/liquid-glass-webgl) (MIT, Qingyu Zhang) yönteminden uyarlandı.
- Yazı tipleri: Safari’de sistemdeki SF Pro, diğerlerinde [Inter](https://rsms.me/inter/); krom MAX harfleri bu site için çizildi.

iPhone, Dynamic Island, Siri ve Apple logosu Apple Inc.'in ticari markalarıdır. Model ve duvar kağıtlarının hakları Apple'a aittir.
