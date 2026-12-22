// Tarçın: yandan görünüşlü kedi; cinsleri aşağıda. Tek bir iskelet (omurga, üç eklemli bacaklar, baş, kuyruk) her kare için
// pozlanır ve tuvale çizilir: yumuşak siluetler, gölge ve ışık, tekir çizgileri. Yüksek çözünürlüklü sayfa bu çizimin
// kendisidir; piksel sayfa aynı çizimin küçültülüp gölge tonlu bir palete oturtulmuş hâlidir.
// Koordinatlar 96×96 mantıksal hücrededir, kedi sağa bakar, zemin y=88.

// Cinsler: her biri ayrı sprite sayfası olarak üretilir (pets/cat/<ad>.png, yavrusu <ad>-kitten.png). Ayar sayfasında bu sırayla,
// Türkiye'deki yaygınlığa göre dizilir; varsayılan Maine Coon (host/Alive.cs), ayarlı cins yoksa ilki. Her cinsin vücut ölçüleri (BREED), tüy uzunluğu ve deseni vardır. point: Siyam uçlarının rengi, patch: Bengal rozetinin içi.
const SHARED = { pupil: '#1d1208', white: '#ffffff', heart: '#e8475a' };
const COOL_HI = [226, 238, 255];
const COATS = {
  // Tekir: Türkiye'nin en yaygın kedisi; orta yapı, kısa tüy, boz-kahve zemin üstünde ince dikey uskumru (mackerel) çizgiler,
  // bacak halkaları, alında M, açık bej karın, kiremit burun, yeşilimsi sarı göz
  tekir: Object.assign({ fur: '#8f7d63', far: '#74644d', stripe: '#272017', cream: '#dfd4c2', line: '#352b1f', ink: '#1c160f', shadow: '45,36,22',
    eye: '#a9bd3c', eyeLight: '#dfe78f', eyeEdge: '#61741a', nose: '#b86a5e', ear: '#cf9a8c' }, SHARED),
  // Tekir kürkleri: aynı tekir gövdesi, yalnız kürk rengi ve beyaz/ikinci renk yamaları (BREED.mk). Ayar sayfasında Tekir kartına basınca açılır.
  // Sarman: sıcak turuncu zemin, bakır çizgiler, krem karın
  sarman: Object.assign({ fur: '#d98c3f', far: '#b9722c', stripe: '#9c501a', cream: '#f6e3c0', line: '#4a2a10', ink: '#26140a', shadow: '90,45,10',
    eye: '#c9b43a', eyeLight: '#eee38c', eyeEdge: '#7a6c18', nose: '#d98a7a', ear: '#e6a592' }, SHARED),
  // Gri tekir: gümüşi mavi-gri zemin, koyu kömür çizgiler
  gri: Object.assign({ fur: '#939aa3', far: '#7a828c', stripe: '#404751', cream: '#dfe2e6', line: '#2a3038', ink: '#161a20', shadow: '30,35,45',
    eye: '#c2bb3a', eyeLight: '#ece88c', eyeEdge: '#757018', nose: '#c28a86', ear: '#d4a7a6', hi: COOL_HI }, SHARED),
  // Krem tekir: soluk bal-krem zemin, yumuşak kumral çizgiler
  krem: Object.assign({ fur: '#e8c993', far: '#cfaa70', stripe: '#c18c50', cream: '#fcf1de', line: '#7a5430', ink: '#3f2a16', shadow: '110,75,35',
    eye: '#d1a22e', eyeLight: '#f2dc90', eyeEdge: '#86620f', nose: '#e0a095', ear: '#efb7a8' }, SHARED),
  // Kömür tekir: koyu kahve-siyah zemin, çizgiler ancak seçilir
  komur: Object.assign({ fur: '#4a423a', far: '#352f29', stripe: '#1a1612', cream: '#9a8d7e', line: '#15110d', ink: '#0d0a07', shadow: '20,15,10',
    eye: '#d3b72a', eyeLight: '#f2e07a', eyeEdge: '#80700f', nose: '#8a5a52', ear: '#7a5a55' }, SHARED),
  // Kara kedi: baştan kuyruğa simsiyah, çizgisiz; sarı göz
  kara: Object.assign({ fur: '#2c2a30', far: '#1e1c21', stripe: '#26242a', cream: '#5a5662', line: '#111014', ink: '#09080a', shadow: '0,0,0',
    eye: '#d9b52a', eyeLight: '#f4e47e', eyeEdge: '#86700e', nose: '#6a4a4c', ear: '#6a5558', hi: COOL_HI }, SHARED),
  // Beyazlı tekir: tekir zemin; beyaz çorap, göğüs, karın ve burun-ağız
  beyazli: Object.assign({ fur: '#8f7d63', far: '#74644d', stripe: '#272017', cream: '#fbfaf6', line: '#352b1f', ink: '#1c160f', shadow: '45,36,22',
    eye: '#a9bd3c', eyeLight: '#dfe78f', eyeEdge: '#61741a', nose: '#d98f86', ear: '#dca79b' }, SHARED),
  // Beyazlı sarman: turuncu tekir, beyaz çorap, göğüs ve burun
  beyazsarman: Object.assign({ fur: '#d98c3f', far: '#b9722c', stripe: '#9c501a', cream: '#fbfaf6', line: '#4a2a10', ink: '#26140a', shadow: '90,45,10',
    eye: '#c9b43a', eyeLight: '#eee38c', eyeEdge: '#7a6c18', nose: '#e49a90', ear: '#ecb0a2' }, SHARED),
  // Beyazlı gri: gri tekir, beyaz çorap, göğüs ve burun
  beyazgri: Object.assign({ fur: '#939aa3', far: '#7a828c', stripe: '#404751', cream: '#fbfaf6', line: '#2a3038', ink: '#161a20', shadow: '30,35,45',
    eye: '#c2bb3a', eyeLight: '#ece88c', eyeEdge: '#757018', nose: '#dc9a96', ear: '#dcaead', hi: COOL_HI }, SHARED),
  // Alaca siyah-beyaz: sırt ve baş siyah, bacaklar-göğüs-karın-yüz beyaz, düzensiz sınırlı
  alacasiyah: Object.assign({ fur: '#2c2a30', far: '#1e1c21', stripe: '#26242a', cream: '#fbfaf6', line: '#111014', ink: '#09080a', shadow: '0,0,0',
    eye: '#b9c53a', eyeLight: '#e8ee98', eyeEdge: '#667a1a', nose: '#e49aa2', ear: '#7a6468', hi: COOL_HI }, SHARED),
  // Alaca sarı-beyaz: turuncu sırt ve baş yamaları, beyaz bacak-karın-göğüs
  alacasari: Object.assign({ fur: '#e0953f', far: '#bf7a30', stripe: '#b05a1e', cream: '#fbfaf6', line: '#4a2a10', ink: '#26140a', shadow: '90,45,10',
    eye: '#c9b43a', eyeLight: '#eee38c', eyeEdge: '#7a6c18', nose: '#e49a90', ear: '#ecb0a2' }, SHARED),
  // Calico (üç renkli): beyaz bacak-karın-göğüs, sırtta siyah ve turuncu iri yamalar
  calico: Object.assign({ fur: '#2b2a2f', far: '#1d1c20', stripe: '#26242a', cream: '#fbfaf6', patch: '#d8842f', line: '#15110d', ink: '#0a0809', shadow: '20,15,10',
    eye: '#c9b43a', eyeLight: '#eee38c', eyeEdge: '#7a6c18', nose: '#e49a90', ear: '#e8a89c' }, SHARED),
  // Karey (tortoiseshell): siyah zeminde turuncu karışık yamalar, beyazsız
  karey: Object.assign({ fur: '#2d2a2d', far: '#1f1c1f', stripe: '#26232a', cream: '#8e8070', patch: '#cb7a2c', line: '#15110d', ink: '#0a0809', shadow: '25,15,8',
    eye: '#d3a82a', eyeLight: '#f2dc7a', eyeEdge: '#80650f', nose: '#8a5a52', ear: '#7a5a55' }, SHARED),
  // Van desenli: gövde, bacak ve karın bembeyaz; yalnız baş üstü-kulaklar ve kuyruk tekir
  vanli: Object.assign({ fur: '#8f7d63', far: '#74644d', stripe: '#272017', cream: '#fbfaf6', line: '#352b1f', ink: '#1c160f', shadow: '45,36,22',
    eye: '#d0a436', eyeLight: '#f4dd92', eyeEdge: '#8a6412', nose: '#e4958c', ear: '#e4a99d' }, SHARED),
  // British Shorthair (British Blue): tıknaz, yuvarlak yüz, küçük kulak, kalın kısa kuyruk, baştan aşağı eşit mavi-gri peluş tüy, derin bakır göz
  british: Object.assign({ fur: '#7d8896', far: '#667180', stripe: '#5f6978', cream: '#8a95a3', line: '#343b45', ink: '#20252c', shadow: '28,34,48',
    eye: '#e07b1a', eyeLight: '#f6bd68', eyeEdge: '#9e4c0e', nose: '#606875', ear: '#9c8a94', hi: COOL_HI }, SHARED),
  // Scottish Fold (Silver Tabby): öne katlı küçük kulaklar, yuvarlak baykuş yüz, parlak gümüş-beyaz zemin üstünde keskin siyah tekir çizgileri, canlı yeşil göz
  scottish: Object.assign({ fur: '#c6ccd4', far: '#a7aeb8', stripe: '#2c313a', cream: '#eef1f5', line: '#333840', ink: '#1d2026', shadow: '30,34,44',
    eye: '#66b858', eyeLight: '#bce6a8', eyeEdge: '#32762c', nose: '#c97e82', ear: '#dba4a4', hi: COOL_HI }, SHARED),
  // İran (Cream Persian): basık yüz, iri yuvarlak bakır göz, küçük alçak kulak, ipeksi pastel krem uzun tüy, kısa gür kuyruk
  persian: Object.assign({ fur: '#f2dcb8', far: '#d8c09a', stripe: '#cfa97a', cream: '#fbf2e2', line: '#8a6c48', ink: '#4a3724', shadow: '120,85,45',
    eye: '#d9741a', eyeLight: '#f4b96e', eyeEdge: '#964b0e', nose: '#e09d94', ear: '#efb3a8' }, SHARED),
  // Maine Coon: iri dikdörtgen kaslı yapı, zengin bakır-kahve klasik tekir, belirgin aslan yelesi, kulak ucunda vaşak püskülü, kare ağız, uzun gür kuyruk
  mainecoon: Object.assign({ fur: '#9c7853', far: '#7e5f40', stripe: '#2e1d12', cream: '#ede0cb', line: '#362314', ink: '#1f140a', shadow: '55,32,14',
    eye: '#c4b83b', eyeLight: '#ece48a', eyeEdge: '#7b701a', nose: '#be6f62', ear: '#d99e8f' }, SHARED),
  // Ragdoll (Seal Mitted): iri yarı uzun tüy; fildişi krem gövde, koyu fok-kahve uçlar, saf beyaz çene-göğüs-karın şeridi, ön beyaz eldiven ve arka beyaz çizme; safir mavi göz
  ragdoll: Object.assign({ fur: '#f2e8d9', far: '#d8cbb7', stripe: '#4c3528', cream: '#ffffff', point: '#4c3528', line: '#4e372a', ink: '#261810', shadow: '95,70,45',
    eye: '#3f8ae0', eyeLight: '#b8dbfc', eyeEdge: '#22529a', nose: '#5a4036', ear: '#7e5f52' }, SHARED),
  // Van kedisi: baştan kuyruğa kar beyazı, kalın yarı uzun tüy, iri güçlü yapı, gür kuyruk; çift renkli göz (yandan görünen kehribar,
  // tepsi simgesinde bir göz mavi, bir göz kehribar). Ankara'dan ayrılır: daha iri ve kaslı, göz kehribar
  van: Object.assign({ fur: '#fbfaf8', far: '#e3ded8', stripe: '#d3ccc3', cream: '#ffffff', line: '#8e8476', ink: '#4a3e34', shadow: '95,80,65',
    eye: '#e0a934', eyeLight: '#f8df8f', eyeEdge: '#9c6814', nose: '#ec9ea4', ear: '#f2b5af', hi: COOL_HI }, SHARED),
  // Ankara: bembeyaz parlak ipeksi tek kat tüy, ince zarif yapı, sorguç kuyruk, parlak gök mavisi badem göz
  angora: Object.assign({ fur: '#faf9f7', far: '#e0dce0', stripe: '#cdc6bd', cream: '#ffffff', line: '#8c857d', ink: '#48433c', shadow: '90,85,80',
    eye: '#5ea8eb', eyeLight: '#c8e5fc', eyeEdge: '#2d68a8', nose: '#ec9ea4', ear: '#f2b5af', hi: COOL_HI }, SHARED),
  // Siyam (Seal Point): ince uzun yapı, sıcak açık krem gövde, koyu fok-kahve yüz-kulak-bacak-kuyruk, derin safir mavi badem göz
  siamese: Object.assign({ fur: '#efe3cf', far: '#d6c5ab', stripe: '#45281c', cream: '#f8f2e6', point: '#45281c', line: '#4d3022', ink: '#24140d', shadow: '95,65,40',
    eye: '#3482e4', eyeLight: '#b6dbfc', eyeEdge: '#1e4e98', nose: '#45281e', ear: '#634338' }, SHARED),
  // Tuxedo (smokin): parlak simsiyah sırt, keskin beyaz göğüs-karın-ağız-patiler, parlak sarı-yeşil göz
  tuxedo: Object.assign({ fur: '#262529', far: '#1a191d', stripe: '#1e1d21', cream: '#f7f6f4', line: '#100f12', ink: '#09080a', shadow: '0,0,0',
    eye: '#aed03a', eyeLight: '#e4f29a', eyeEdge: '#5e821c', nose: '#e49aa2', ear: '#766165', hi: COOL_HI }, SHARED),
  // Bengal: zengin altın-turuncu kürk, yatay iki tonlu koyu kenarlı kızıl içli rozetler, fildişi karın, sürmeli yeşil-altın göz, siyah kuyruk ucu
  bengal: Object.assign({ fur: '#da9842', far: '#ba7e34', stripe: '#23140b', cream: '#f6e8cc', patch: '#a34c18', line: '#351f10', ink: '#1a0e07', shadow: '90,45,10',
    eye: '#8ec23e', eyeLight: '#d5eb90', eyeEdge: '#4d7a18', nose: '#b85c4a', ear: '#d4927c' }, SHARED),
  // Sfenks: tüysüz, şeftali-pembe kadifemsi deri, yumuşak boyun ve alın katları, iri yarasa kulak, ince yapı, kamçı kuyruk
  sphynx: Object.assign({ fur: '#e9bba5', far: '#cf9d86', stripe: '#be816a', cream: '#f4d7c8', line: '#7c4c3b', ink: '#4a2a20', shadow: '120,55,40',
    eye: '#9ed075', eyeLight: '#daf2c0', eyeEdge: '#4b8636', nose: '#d88886', ear: '#eca195' }, SHARED),
  // Rus mavisi: gümüşi parlak mavi-gri eşit peluş tüy (beyaz karın yok), ince zarif yapı, iri kulak, düz profil, canlı zümrüt göz
  russian: Object.assign({ fur: '#7c90a6', far: '#65788e', stripe: '#56687d', cream: '#8da1b6', line: '#313d4b', ink: '#1c242e', shadow: '25,34,48',
    eye: '#3cc448', eyeLight: '#aef2a4', eyeEdge: '#207824', nose: '#5a6776', ear: '#988b9a', hi: COOL_HI }, SHARED),
  // Habeş (Ruddy Abyssinian): sıcak kızıl-bakır ticked tüy (sırtta koyu çikolata şerit, karın sıcak kayısı), çizgisiz bacak, siyah kuyruk ucu, koyu kulak ucu, sürmeli altın göz
  abyssinian: Object.assign({ fur: '#c27234', far: '#a35b28', stripe: '#2e180c', cream: '#ebb878', line: '#452410', ink: '#211007', shadow: '90,42,12',
    eye: '#d4a02c', eyeLight: '#f2d682', eyeEdge: '#8a5d12', nose: '#be6350', ear: '#d99580' }, SHARED),
};
// Cins ölçüleri: gövde/bacak kalınlığı, karın, kulak (boy, taban genişliği), kuyruk kalınlığı ve uzunluğu, baş eni/boyu,
// yanak dolgunluğu, ağız uzunluğu, tüy (short, long, none) ve gürlüğü, desen (tabby, solid, skin, point, tuxedo, rosette,
// ticked), düz tek renk karın, yuvarlak göz, kulak püskülü, koyu kulak ucu, katlı kulak, düz profil, basık yüz, kare ağız, kamçı kuyruk, eldivenli uçlar, göz sürmesi, gümüş uçlu tüy
const BREED_BASE = { body: 1, leg: 1, belly: 1, ear: 1, earWide: 0, tail: 1, tailLen: 1, headW: 1, headH: 1, cheek: 1, muzzle: 0,
  fur: 'short', fluff: 0, pattern: 'tabby', solidBelly: false, roundEye: false, tufts: false, earTip: false, fold: false, straight: false, flat: false,
  squareMuzzle: false, whipTail: false, mitted: false, eyeliner: false, silverTip: false };
// Tekir kürklerinin beyaz ve renk yamaları (açıklama: bodyMarks üstünde)
const MK_SOCKS = { under: [[-.05, 2.5], [.3, 4], [.6, 5], [.9, 5.5], [1.1, 6.5], [1.3, 5]], fore: [1, .5, .6], hind: [2, .3, .4], hd: [['w', 9.6, 3.8, 3.8, 3.2, .3]], ico: [['w', 16, 25.6, 8, 5.6, 0]] };
const MK_ALACA = { under: [[-.15, 9], [.2, 12], [.55, 13], [.9, 14], [1.2, 18], [1.45, 20]], fore: [0, .1, .2], hind: [1, .1, .2], hw: true, tail: [.78, 'w'],
  hd: [['w', 9.5, 4, 4.6, 3.8, .3], ['w', 7.8, -1.6, 1.3, 5.2, .1]], bl: [[.45, 3, 6, 3.4, .2, 'w']], ico: [['w', 16, 25.6, 8, 5.6, 0], ['w', 16, 14, 2.6, 7.5, 0]] };
const BREED = {
  tekir: {},
  sarman: {}, gri: {}, krem: {}, komur: {}, kara: { pattern: 'solid', solidBelly: true },
  beyazli: { mk: MK_SOCKS }, beyazsarman: { mk: MK_SOCKS }, beyazgri: { mk: MK_SOCKS },
  alacasiyah: { pattern: 'solid', solidBelly: true, mk: MK_ALACA },
  alacasari: { mk: MK_ALACA },
  calico: { pattern: 'solid', solidBelly: true, mk: Object.assign({}, MK_ALACA, { bl: [[.0, 8, 7, 5.5, .3, 'p'], [.62, 9, 9, 6, -.1, 'p'], [1.12, 6, 5.5, 5, 0, 'p']], hd: [['p', -1, -3.5, 4, 3, .4], ['w', 9.5, 4, 4.6, 3.8, .3], ['w', 7.8, -1.6, 1.3, 5.2, .1]], ear: ['p', null], tail: [.72, 'p'], ico: [['p', 9, 11, 8, 6.5, .3], ['p', 22, 19, 3.5, 3, 0], ['w', 16, 25.6, 8, 5.6, 0], ['w', 16, 14, 2.6, 7.5, 0]] }) },
  karey: { pattern: 'solid', solidBelly: true, mk: { bl: [[-.1, 9, 5, 4, .3, 'p'], [.12, 1, 4, 3.4, -.3, 'p'], [.3, 10, 6, 4, .1, 'p'], [.5, -2, 5, 3, .4, 'p'], [.62, 8, 5, 4, -.2, 'p'], [.85, 3, 4.5, 4, .3, 'p'], [1.0, 10, 4, 3.5, 0, 'p'], [1.15, -4, 4, 3, .2, 'p'], [1.25, 6, 3.5, 4, 0, 'p'], [.4, -6, 3, 2.5, 0, 'p'], [.95, -5, 3, 2.5, .3, 'p']], hd: [['p', 8.4, -2.4, 1.6, 5, .1], ['p', -4, 2, 3.2, 2.4, .3], ['p', 9, 2, 1.6, 1.4, 0]], ear: ['p', null], ico: [['p', 8, 11, 6.5, 5.5, .3], ['p', 17.5, 17, 2, 7, 0]] } },
  vanli: { mk: { bl: [[.5, 0, 34, 20, 0, 'w']], fore: [0, .05, .12], hind: [0, .05, .12], hw: 2, hd: [['w', 6, 3.5, 8.5, 6.5, 0], ['w', 7.8, -1.6, 1.4, 5.5, .1]], ico: [['w', 16, 24.5, 12, 8, 0], ['w', 16, 14, 2.4, 7, 0]] } },
  sphynx: { body: .93, leg: .9, belly: 1.14, ear: 1.1, earWide: .2, tail: .56, tailLen: 1.0, whipTail: true, headW: .94, headH: .96, cheek: .88, muzzle: .45, fur: 'none', pattern: 'skin', roundEye: true },
  angora: { body: .88, leg: .84, belly: .94, ear: 1.22, tail: 1.04, tailLen: 1.05, headW: .95, cheek: .88, muzzle: .25, fur: 'long', fluff: .65, pattern: 'solid', solidBelly: true },
  van: { body: 1.04, leg: 1.02, ear: 1.0, tail: 1.06, headW: 1.02, cheek: 1.03, fur: 'long', fluff: .85, pattern: 'solid', solidBelly: true },
  siamese: { body: .84, leg: .82, belly: .92, ear: 1.28, tail: .68, tailLen: 1.06, whipTail: true, headW: .92, headH: .96, cheek: .82, muzzle: 1.2, pattern: 'point', straight: true },
  british: { body: 1.10, leg: 1.06, belly: 1.0, ear: .72, tail: 1.15, tailLen: .90, headW: 1.07, headH: 1.04, cheek: 1.14, muzzle: -.6, pattern: 'solid', solidBelly: true, roundEye: true },
  mainecoon: { body: 1.06, leg: 1.06, ear: 1.16, tail: 1.12, tailLen: 1.12, headW: 1.02, cheek: 1.04, muzzle: .45, fur: 'long', fluff: 1.15, tufts: true, squareMuzzle: true },
  tuxedo: { pattern: 'tuxedo' },
  scottish: { body: 1.07, leg: 1.04, belly: 1.0, ear: .95, tail: 1.10, headW: 1.06, headH: 1.03, cheek: 1.12, muzzle: -.55, roundEye: true, fold: true },
  persian: { body: 1.08, leg: 1.06, belly: 1.0, ear: .68, tail: 1.05, tailLen: .64, headW: 1.10, headH: 1.04, cheek: 1.16, muzzle: -1.9, fur: 'long', fluff: 1.25, pattern: 'solid', solidBelly: true, roundEye: true, flat: true },
  bengal: { body: 1.0, leg: 1.0, belly: .92, ear: .86, tail: 1.12, tailLen: 1.02, headW: .97, cheek: .96, muzzle: .3, pattern: 'rosette', eyeliner: true },
  ragdoll: { body: 1.08, leg: 1.06, belly: 1.0, ear: .94, tail: 1.05, tailLen: 1.0, headW: 1.05, headH: 1.03, cheek: 1.10, fur: 'long', fluff: 1.10, pattern: 'point', roundEye: true, mitted: true },
  russian: { body: .88, leg: .86, belly: .92, ear: 1.20, tail: .82, tailLen: 1.04, headW: .95, cheek: .88, muzzle: .45, straight: true, pattern: 'solid', solidBelly: true, silverTip: true },
  abyssinian: { body: .88, leg: .85, belly: .92, ear: 1.26, tail: .82, tailLen: 1.04, headW: .94, cheek: .88, muzzle: .3, pattern: 'ticked', eyeliner: true, earTip: true },
};
let BR = BREED_BASE;   // drawCat o anki cinse göre ayarlar
// Yavru (1-2 aylık): aynı pozlardan türer. Gövde kısa ve tombul, bacaklar kısa, baş iri, ağız kısa, kuyruk kısa ve ince,
// tüy kabarık; gözler bebek mavisinden yetişkin rengine dönmekte (gözbebeği çevresinde yetişkin rengi). Programda
// yetişkinin KITTEN_SCALE katı boyda gösterilir; hız ve sıçrayışlar da bu ölçekle küçülür.
let KITTEN = false;
const KITTEN_SCALE = .7;
const KIT = { head: 1.28, muzzle: -1.1, tail: .72, tailLen: .62, leg: 1.1, body: 1.06, fluff: .9, sx: .84, sy: .92, lift: 1.8, eye: '#86acd2', eyeEdge: '#46699a' };
const mixHex = (a, b, k) => '#' + [1, 3, 5].map(i => Math.round(lerp(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), k)).toString(16).padStart(2, '0')).join('');
function kitColors(c) {
  c = Object.assign({}, c, { eyeLight: c.eye, eye: KIT.eye, eyeEdge: KIT.eyeEdge });
  if (c.point) c.point = mixHex(c.point, c.fur, .35);   // Siyam yavrusunda uçlar henüz açık
  return c;
}
// Pozu yavru oranlarına getirir: sabit nokta (ayaklar ya da animasyonun tutma noktası) çevresinde gövde kısalır ve alçalır.
// Tombul gövde zemine gömülmesin diye gövde ve baş biraz kalkar; tutulurken iri baş öne sarkar (hücreden taşmaz).
function kittenPose(f, cx, cy, held) {
  const map = v => {
    if (Array.isArray(v)) return v.map(map);
    if (!v || typeof v !== 'object') return v;
    const o = {};
    for (const k in v) o[k] = map(v[k]);
    if (typeof v.x === 'number' && typeof v.y === 'number') { o.x = cx + (v.x - cx) * KIT.sx; o.y = cy + (v.y - cy) * KIT.sy; }
    return o;
  };
  const g = map(f);
  const up = held ? 0 : KIT.lift;
  for (const k of ['hip', 'sho', 'shoJoint', 'hipJoint']) if (g[k]) g[k].y -= up;
  if (g.tail) g.tail.base.y -= up;
  if (g.head) { g.head.y += held ? 6.5 : -up; if (held) g.head.x += 1.5; }
  if (g.tail) g.tail.seg *= KIT.tailLen;
  if (g.haunch) { g.haunch.rx *= KIT.sx; g.haunch.ry *= KIT.sy; }
  if (g.arch) g.arch *= KIT.sy;
  if (g.flipY) g.flipY.cy = cy + (g.flipY.cy - cy) * KIT.sy;
  if (f.bowl) g.bowl = Object.assign({}, f.bowl, { x: Math.min(84, f.bowl.x - 1), y: GROUND });
  if (held && g.paws) { g.paws.fn.x += 2; g.paws.ff.x += 2.5; }
  return g;
}
const CAT_COLORS = Object.assign({ fur: '#e8913f', far: '#c97633', stripe: '#a9531a', cream: '#f7e0bb', line: '#6e3512', ink: '#4a2812', shadow: '110,45,8',
    eye: '#c9d649', eyeLight: '#e9e98a', eyeEdge: '#7f9a24', nose: '#d98585', ear: '#e9a493' }, SHARED);   // tepsi simgesi ve varsayılan: turuncu
const LONG = () => BR.fur === 'long', TABBY = () => BR.pattern === 'tabby', SPOTS = () => BR.pattern === 'rosette';
// Bengal rozeti: koyu kenarlı, kızıl içli, gövde yönünde yatık leke; inner false ise düz koyu benek
function rosette(ctx, p, ang, c, s = 1, inner = true) {
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(ang); ctx.scale(s, s);
  ctx.beginPath(); ctx.ellipse(0, 0, 3.3, 2.3, 0, 0, 2 * Math.PI); ctx.fillStyle = c.stripe; ctx.globalAlpha = .88; ctx.fill(); ctx.globalAlpha = 1;
  if (inner) { ctx.beginPath(); ctx.ellipse(.2, 0, 1.9, 1.2, 0, 0, 2 * Math.PI); ctx.fillStyle = c.patch; ctx.fill(); }
  ctx.restore();
}
const fade = hex => `rgba(${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5, 7), 16)},0)`;
let SHADOW = CAT_COLORS.shadow;   // gölge tonu: drawCat o anki renge göre ayarlar
const GROUND = 88;

const lerp = (a, b, t) => a + (b - a) * t;
const P = (x, y) => ({ x, y });
const add = (a, b) => P(a.x + b.x, a.y + b.y), sub = (a, b) => P(a.x - b.x, a.y - b.y), mul = (a, k) => P(a.x * k, a.y * k);
const len = a => Math.hypot(a.x, a.y), norm = a => mul(a, 1 / (len(a) || 1));
const rot = (a, r) => P(a.x * Math.cos(r) - a.y * Math.sin(r), a.x * Math.sin(r) + a.y * Math.cos(r));
const ease = t => t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;

// ---- Yol yardımcıları ----

// ---- Cins kürkleri: her cinsin ayar sayfasında baloncukta açılan renkleri. Aynı cins gövdesi, yalnız kürk ----
// Tekir kürkleri gibi: addCoat(kimlik, cins, renkler, BREED üstüne yazılanlar). Düz renkte far, çizgi, mürekkep ve gölge ana renkten türer.
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const dark = (h, k) => mixHex(h, '#000000', k), lite = (h, k) => mixHex(h, '#ffffff', k);
const EYE = {
  copper: { eye: '#e07b1a', eyeLight: '#f6bd68', eyeEdge: '#9e4c0e' }, amber: { eye: '#d9a33a', eyeLight: '#f4dc90', eyeEdge: '#8a6112' },
  gold: { eye: '#d4b02e', eyeLight: '#f2e07c', eyeEdge: '#80650f' }, green: { eye: '#66b858', eyeLight: '#bce6a8', eyeEdge: '#32762c' },
  blue: { eye: '#3f8ae0', eyeLight: '#b8dbfc', eyeEdge: '#22529a' }, sky: { eye: '#5ea8eb', eyeLight: '#c8e5fc', eyeEdge: '#2d68a8' },
};
function skinTones(fur) {   // burun ve kulak içi: koyu kürkte koyu, açıkta pembe
  const [r, g, b] = hex(fur), lum = r * .299 + g * .587 + b * .114;
  return lum < 100 ? { nose: '#6a4a4c', ear: '#6a5558' } : lum < 190 ? { nose: '#b88a86', ear: '#d0a09c' } : { nose: '#e0a095', ear: '#efb7a8' };
}
const shadowOf = fur => hex(fur).map(v => Math.round(v * .35)).join(',');
const SOLID = (fur, eye, o) => Object.assign({ fur, far: dark(fur, .2), stripe: dark(fur, .3), cream: lite(fur, .2), line: dark(fur, .55), ink: dark(fur, .75), shadow: shadowOf(fur) }, skinTones(fur), eye, o);
const TAB = (fur, stripe, eye, o) => Object.assign({ fur, far: dark(fur, .2), stripe, cream: lite(fur, .5), line: dark(fur, .6), ink: dark(fur, .8), shadow: shadowOf(fur) }, skinTones(fur), eye, o);
const POINT = (fur, point, eye, o) => Object.assign({ fur, far: dark(fur, .12), stripe: point, cream: '#ffffff', point, line: dark(point, .2), ink: dark(point, .55), shadow: shadowOf(point) }, { nose: dark(point, .05), ear: lite(point, .12) }, eye, o);
function addCoat(id, base, colors, over) {
  COATS[id] = Object.assign({}, SHARED, colors);
  BREED[id] = Object.assign({}, BREED[base], over);
}
const FLAT = { pattern: 'solid', solidBelly: true }, WHITEP = { cream: '#fbfaf6' }, NOSE_W = { nose: '#e49aa2', ear: '#e8a8a8' };
const CAL = Object.assign({}, BREED.calico.mk, { hd: [['p', -2.6, -5, 3.6, 2.6, .4]].concat(BREED.calico.mk.hd.slice(1)) }), VAN = BREED.vanli.mk;   // calico: yüz yaması gözü kapatmaz (iri turuncu gözlerde)
const calicoColors = eye => Object.assign({}, COATS.calico, eye);
// British Shorthair
addCoat('british_siyah', 'british', SOLID('#2e2c32', EYE.copper, { hi: COOL_HI }), {});
addCoat('british_krem', 'british', SOLID('#ecd5ae', EYE.copper), {});
addCoat('british_leylak', 'british', SOLID('#a99fa8', EYE.copper), {});
addCoat('british_gumus', 'british', TAB('#c2c8d0', '#2c313a', EYE.green, { hi: COOL_HI }), { pattern: 'tabby', solidBelly: false });
addCoat('british_mavibeyaz', 'british', SOLID('#7d8896', EYE.copper, Object.assign({ hi: COOL_HI }, WHITEP, NOSE_W)), { mk: MK_ALACA });
// Scottish Fold
addCoat('scottish_mavi', 'scottish', SOLID('#7f8a98', EYE.copper, { hi: COOL_HI }), FLAT);
addCoat('scottish_sarman', 'scottish', TAB('#d98c3f', '#9c501a', EYE.copper, { cream: '#f6e3c0', eyeEdge: '#6e3208' }), {});
addCoat('scottish_kara', 'scottish', SOLID('#2e2c32', EYE.copper, { hi: COOL_HI }), FLAT);
addCoat('scottish_mavibeyaz', 'scottish', SOLID('#7f8a98', EYE.copper, Object.assign({ hi: COOL_HI }, WHITEP, NOSE_W)), Object.assign({ mk: MK_ALACA }, FLAT));
addCoat('scottish_calico', 'scottish', calicoColors(EYE.copper), Object.assign({ mk: CAL }, FLAT));
// İran
addCoat('persian_beyaz', 'persian', Object.assign({}, COATS.angora, EYE.copper), {});
addCoat('persian_mavi', 'persian', SOLID('#8792a2', EYE.copper, { hi: COOL_HI }), {});
addCoat('persian_siyah', 'persian', SOLID('#2f2d33', EYE.copper, { hi: COOL_HI }), {});
addCoat('persian_kizil', 'persian', SOLID('#d98a45', EYE.copper, { cream: '#f0c690', eyeEdge: '#6e3208' }), {});
addCoat('persian_chinchilla', 'persian', { fur: '#eceef0', far: '#cfd4da', stripe: '#7a8492', cream: '#f8f9fa', line: '#6a727c', ink: '#363c44', shadow: '80,90,100', eye: '#58b894', eyeLight: '#b8ecd4', eyeEdge: '#2a7a5c', nose: '#c8706a', ear: '#e6b8b4', hi: COOL_HI }, { pattern: 'solid', solidBelly: true, silverTip: true, eyeliner: true });
addCoat('persian_calico', 'persian', calicoColors(EYE.copper), { mk: CAL });
// Maine Coon
addCoat('mainecoon_kizil', 'mainecoon', TAB('#d6823a', '#9a4a18', EYE.gold, { cream: '#f4dcae' }), {});
addCoat('mainecoon_siyah', 'mainecoon', SOLID('#2e2c32', EYE.gold, { hi: COOL_HI }), FLAT);
addCoat('mainecoon_gumus', 'mainecoon', TAB('#bfc5cd', '#23272e', EYE.green, { hi: COOL_HI }), {});
addCoat('mainecoon_mavi', 'mainecoon', SOLID('#7d8896', EYE.gold, { hi: COOL_HI }), FLAT);
addCoat('mainecoon_beyazli', 'mainecoon', Object.assign({}, COATS.mainecoon, { cream: '#fbfaf6', nose: '#d98f86', ear: '#dca79b' }), { mk: Object.assign({}, MK_SOCKS, { ico: [['w', 16, 25, 9, 6.5, 0], ['w', 16, 15, 2.2, 6, 0]] }) });
addCoat('mainecoon_calico', 'mainecoon', calicoColors(EYE.gold), Object.assign({ mk: CAL }, FLAT));
// Ragdoll ve Siyam: uçlu renkler
const BLUE_P = '#6f7a8c', CHOC_P = '#8a6250', LILAC_P = '#a79ba6', RED_P = '#d98a4a';
addCoat('ragdoll_blue', 'ragdoll', POINT('#ecedee', BLUE_P, EYE.blue, { hi: COOL_HI, shadow: '70,80,95' }), {});
addCoat('ragdoll_chocolate', 'ragdoll', POINT('#f4ece2', CHOC_P, EYE.blue, { shadow: '100,75,55' }), {});
addCoat('ragdoll_lilac', 'ragdoll', POINT('#f3eeee', LILAC_P, EYE.blue, { shadow: '110,100,110' }), {});
addCoat('ragdoll_red', 'ragdoll', POINT('#f7ede0', RED_P, EYE.blue, { shadow: '110,75,45' }), {});
addCoat('ragdoll_bicolor', 'ragdoll', Object.assign({}, COATS.ragdoll, { patch: '#8f7564', nose: '#d9969a', ear: '#e0aaa6' }), { mk: { under: [[-.2, 11], [.2, 13], [.6, 14], [1.0, 15], [1.3, 17]], fore: [0, .05, .12], hind: [0, .05, .12], hw: true,
  hd: [['w', 9.4, 3.6, 4.4, 4, .3], ['w', 7.8, -1.8, 1.5, 5.6, .1]], bl: [[.5, 9, 15, 5, 0, 'p']], ico: [['w', 16, 25.6, 8, 5.6, 0], ['w', 16, 14, 2.8, 7.5, 0]] } });
addCoat('siamese_blue', 'siamese', POINT('#f1f1ef', BLUE_P, EYE.blue, { hi: COOL_HI, shadow: '70,80,95' }), {});
addCoat('siamese_chocolate', 'siamese', POINT('#f6efe4', CHOC_P, EYE.blue, { shadow: '100,75,55' }), {});
addCoat('siamese_lilac', 'siamese', POINT('#f6f2f0', LILAC_P, EYE.blue, { shadow: '110,100,110' }), {});
addCoat('siamese_red', 'siamese', POINT('#f7ede0', RED_P, EYE.blue, { shadow: '110,75,45' }), {});
// Ankara
addCoat('angora_siyah', 'angora', SOLID('#2e2c32', EYE.amber, { hi: COOL_HI }), {});
addCoat('angora_gri', 'angora', SOLID('#8d96a3', EYE.amber, { hi: COOL_HI }), {});
addCoat('angora_krem', 'angora', SOLID('#ead2a4', EYE.amber), {});
addCoat('angora_kizil', 'angora', TAB('#d98c3f', '#9c501a', EYE.amber, { cream: '#f6e3c0' }), { pattern: 'tabby', solidBelly: false });
addCoat('angora_tekir', 'angora', TAB('#8f7d63', '#272017', EYE.green), { pattern: 'tabby', solidBelly: false });
addCoat('angora_calico', 'angora', calicoColors(EYE.amber), { mk: CAL });
addCoat('angora_siyahbeyaz', 'angora', Object.assign({}, COATS.alacasiyah, EYE.amber), { mk: MK_ALACA });
// Van: beyaz gövde, renk yalnız baş ve kuyrukta
const VAN_W = { line: '#6a5446', shadow: '95,80,65' };
addCoat('van_kizil', 'van', SOLID('#c4602a', EYE.amber, Object.assign({ cream: '#fbfaf6', nose: '#ec9ea4', ear: '#f2b5af', eyeEdge: '#6e3208' }, VAN_W)), { mk: VAN });
addCoat('van_krem', 'van', SOLID('#e3c08c', EYE.amber, Object.assign({ cream: '#fbfaf6', nose: '#ec9ea4', ear: '#f2b5af' }, VAN_W)), { mk: VAN });
addCoat('van_siyah', 'van', SOLID('#2e2c32', EYE.amber, Object.assign({ hi: COOL_HI, cream: '#fbfaf6', nose: '#e49aa2', ear: '#e8a8a8' }, VAN_W, { line: '#3a3438' })), { mk: VAN });
addCoat('van_tekir', 'van', Object.assign({}, COATS.vanli), { mk: VAN, pattern: 'tabby', solidBelly: false });
// Bengal
addCoat('bengal_snow', 'bengal', { fur: '#f0e4cf', far: '#d8c8ae', stripe: '#7e6048', cream: '#fbf4e6', patch: '#bfa07a', line: '#6a4c30', ink: '#3a281a', shadow: '120,95,65',
  eye: '#4da3e6', eyeLight: '#c0e2fa', eyeEdge: '#2766a8', nose: '#c98a7c', ear: '#e6b0a0' }, {});
addCoat('bengal_silver', 'bengal', { fur: '#e2e5e9', far: '#c3c8ce', stripe: '#26272c', cream: '#f6f7f8', patch: '#8e939b', line: '#3a3d44', ink: '#1a1b1f', shadow: '60,65,75',
  eye: '#8ec23e', eyeLight: '#d5eb90', eyeEdge: '#4d7a18', nose: '#b87878', ear: '#d6a8a6', hi: COOL_HI }, {});
addCoat('bengal_charcoal', 'bengal', { fur: '#5c4c3e', far: '#483a2f', stripe: '#16100b', cream: '#b9a88e', patch: '#3a2c22', line: '#201510', ink: '#0d0806', shadow: '25,18,12',
  eye: '#8ec23e', eyeLight: '#d5eb90', eyeEdge: '#4d7a18', nose: '#6a4038', ear: '#7a5a50' }, {});
// Habeş
addCoat('abyssinian_sorrel', 'abyssinian', { fur: '#d08a66', far: '#b46e4e', stripe: '#7a3e26', cream: '#f2cfb0', line: '#58301a', ink: '#2c160a', shadow: '100,50,25',
  eye: '#c9b43a', eyeLight: '#eee38c', eyeEdge: '#7a6c18', nose: '#c97a62', ear: '#e0a088' }, {});
addCoat('abyssinian_mavi', 'abyssinian', { fur: '#8e98ab', far: '#747e92', stripe: '#4a5568', cream: '#c9bfb4', line: '#34404f', ink: '#1c2430', shadow: '40,48,62',
  eye: '#c9b43a', eyeLight: '#eee38c', eyeEdge: '#7a6c18', nose: '#8a7a84', ear: '#a8a0ab', hi: COOL_HI }, {});
addCoat('abyssinian_fawn', 'abyssinian', { fur: '#cfae8e', far: '#b08e70', stripe: '#7a5a42', cream: '#efdcc4', line: '#5a4030', ink: '#2e2018', shadow: '90,70,50',
  eye: '#d4b02e', eyeLight: '#f2e07c', eyeEdge: '#80650f', nose: '#b8806c', ear: '#d8a898' }, {});
// Sfenks
addCoat('sphynx_siyah', 'sphynx', { fur: '#4a4750', far: '#38353d', stripe: '#2c2a32', cream: '#6a6670', line: '#1e1c22', ink: '#0e0d10', shadow: '10,10,15',
  eye: '#d9b52a', eyeLight: '#f4e47e', eyeEdge: '#86700e', nose: '#6a4a4c', ear: '#6a5a60', hi: COOL_HI }, {});
addCoat('sphynx_beyaz', 'sphynx', { fur: '#f4dcd2', far: '#e0bfb2', stripe: '#d6a89a', cream: '#faeae2', line: '#9a6a58', ink: '#5a382c', shadow: '130,80,65',
  eye: '#5ea8eb', eyeLight: '#c8e5fc', eyeEdge: '#2d68a8', nose: '#e8908e', ear: '#f0a8a0' }, {});
addCoat('sphynx_gri', 'sphynx', { fur: '#a4a8b2', far: '#8a8e99', stripe: '#6c7280', cream: '#c6c9d0', line: '#44485a', ink: '#24262e', shadow: '40,42,55',
  eye: '#c9b43a', eyeLight: '#eee38c', eyeEdge: '#7a6c18', nose: '#a8808a', ear: '#b8a0aa', hi: COOL_HI }, {});
addCoat('sphynx_lekeli', 'sphynx', { fur: '#b7bac3', far: '#9ea2ad', stripe: '#a8a2a8', cream: '#f6dcd0', line: '#54586a', ink: '#2c2e38', shadow: '60,60,70',
  eye: '#9ed075', eyeLight: '#daf2c0', eyeEdge: '#4b8636', nose: '#e0908e', ear: '#eca8a0' }, { mk: MK_ALACA });
addCoat('sphynx_kizil', 'sphynx', { fur: '#e8a272', far: '#cc8456', stripe: '#b86c40', cream: '#f4c8a4', line: '#7c4a30', ink: '#4a281a', shadow: '130,70,40',
  eye: '#c9b43a', eyeLight: '#eee38c', eyeEdge: '#7a6c18', nose: '#d8806a', ear: '#eca08a' }, {});
// Tuxedo
addCoat('tuxedo_gri', 'tuxedo', { fur: '#6e7480', far: '#555b67', stripe: '#4e5460', cream: '#f7f6f4', line: '#2e323a', ink: '#16181c', shadow: '20,24,34',
  eye: '#aed03a', eyeLight: '#e4f29a', eyeEdge: '#5e821c', nose: '#e49aa2', ear: '#8a8e96', hi: COOL_HI }, {});
// Ayar sayfasında bir kart olan gruplar: kartta ilk kürk (cinsin kendisi) görünür, basınca hepsi baloncukta açılır
const COAT_GROUPS = (() => {
  const g = {};
  for (const id of Object.keys(COATS)) {
    const base = id.includes('_') ? id.split('_')[0] : null;
    if (base) (g[base] = g[base] || [base]).push(id);
  }
  g.tekir = ['tekir', 'sarman', 'gri', 'krem', 'komur', 'kara', 'beyazli', 'beyazsarman', 'beyazgri', 'alacasiyah', 'alacasari', 'calico', 'karey', 'vanli'];
  return g;
})();

// Catmull-Rom eğrisi: noktalardan geçen yumuşak yol
function spline(ctx, pts, closed) {
  const n = pts.length, get = i => closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))];
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
    ctx.bezierCurveTo(p1.x + (p2.x - p0.x) / 6, p1.y + (p2.y - p0.y) / 6, p2.x - (p3.x - p1.x) / 6, p2.y - (p3.y - p1.y) / 6, p2.x, p2.y);
  }
  if (closed) ctx.closePath();
}

// İki daireyi saran, uçlara doğru incelen kapsül (hepsi aynı yönde: birleşimler nonzero kuralıyla dolar)
function capsule(ctx, a, ra, b, rb) {
  const d = len(sub(b, a)), th = Math.atan2(b.y - a.y, b.x - a.x);
  if (d < Math.abs(ra - rb) + .01) { const c = ra > rb ? a : b, r = Math.max(ra, rb); ctx.moveTo(c.x + r, c.y); ctx.arc(c.x, c.y, r, 0, 2 * Math.PI); return; }
  const al = Math.acos((ra - rb) / d);
  ctx.moveTo(a.x + Math.cos(th + al) * ra, a.y + Math.sin(th + al) * ra);
  ctx.arc(a.x, a.y, ra, th + al, th - al + 2 * Math.PI);
  ctx.arc(b.x, b.y, rb, th - al, th + al);
  ctx.closePath();
}

// Bir parçayı kenar çizgisiyle doldurur: önce biraz büyütülmüş hâli çizgi renginde, sonra kendisi (iç birleşim çizgisi kalmaz)
function solid(ctx, build, fill, c, outline = .9, except = null) {
  ctx.save();
  if (except) { ctx.beginPath(); ctx.rect(-200, -200, 500, 500); except(ctx); ctx.clip('evenodd'); }   // bu bölgede kontur çizilmez
  // çizgi yerine altındaki parçaya düşen yumuşak temas gölgesi
  // outline > 1: daha belirgin (oturan kedide ön bacağın kalçadan ayrılması)
  if (outline > 0) { ctx.save(); ctx.filter = 'blur(1.2px)'; ctx.beginPath(); build(1.1); ctx.fillStyle = `rgba(${SHADOW},${outline > 1 ? .8 : .45})`; ctx.fill(); ctx.restore(); }
  ctx.restore();
  ctx.beginPath(); build(0); ctx.fillStyle = fill; ctx.fill();
}

// Uçlara doğru incelen tekir çizgisi (mercek biçimi)
function stripe(ctx, from, to, w, bulge, c, alpha = .62) {
  const d = sub(to, from), n = norm(P(-d.y, d.x)), m = add(mul(add(from, to), .5), mul(n, bulge));
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.quadraticCurveTo(m.x + n.x * w, m.y + n.y * w, to.x, to.y);
  ctx.quadraticCurveTo(m.x - n.x * w, m.y - n.y * w, from.x, from.y);
  ctx.fillStyle = c.stripe; ctx.globalAlpha = Math.min(1, alpha * 1.35); ctx.fill(); ctx.globalAlpha = 1;
}

// Uzun tüy perçemi: tabanı siluetin içinde, ucu dışarı (dir yönünde) taşan küçük sivri tutam. Siluetle aynı dönüş yönünde
// çizilir (birleşimde delik kalmaz); o: kontur genişletmesi
function tuft(ctx, p, dir, w, h, o = 0) {
  // alev biçimi: geniş dolgun taban, şişkin kenarlar, sivri ve hafif kıvrık uç
  const d = norm(dir), n = P(-d.y, d.x), a = add(p, mul(n, w / 2 + o)), b = add(p, mul(n, -w / 2 - o)), tip = add(add(p, mul(d, h + o)), mul(n, -w * .18));
  const ca = add(add(p, mul(d, h * .45)), mul(n, w * .52 + o)), cb = add(add(p, mul(d, h * .35)), mul(n, -w * .5 - o));
  const area = (a.x * tip.y - tip.x * a.y) + (tip.x * b.y - b.x * tip.y) + (b.x * a.y - a.x * b.y);
  if (area > 0) { ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo(ca.x, ca.y, tip.x, tip.y); ctx.quadraticCurveTo(cb.x, cb.y, b.x, b.y); ctx.closePath(); }
  else { ctx.moveTo(b.x, b.y); ctx.quadraticCurveTo(cb.x, cb.y, tip.x, tip.y); ctx.quadraticCurveTo(ca.x, ca.y, a.x, a.y); ctx.closePath(); }
}
// Sabit sözde rastgele sayı (kareden kareye değişmez: doku gövdeyle birlikte hareket eder, kaymaz)
const hash = (i, j = 0) => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); };

// ---- Bacaklar: kediler parmak ucunda basar; ön bacakta dirsek geriye, arka bacakta diz ileri, topuk (hock) geriye bakar ----

// İki parçalı ters kinematik: a'dan c'ye, l1 + l2; bend +1 eklemi geriye (sola), -1 ileriye büker
function ik(a, c, l1, l2, bend) {
  let d = sub(c, a), L = len(d);
  const max = l1 + l2 - .05;
  if (L > max) { c = add(a, mul(norm(d), max)); L = max; }
  const ang = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L))));
  const base = Math.atan2(c.y - a.y, c.x - a.x) + bend * ang;
  return P(a.x + Math.cos(base) * l1, a.y + Math.sin(base) * l1);
}

// pati: {x, y, f, up}; f = 0 basıyor, 1 bükülü (adım atarken); up: patinin dönüşü
function frontLeg(sh, paw) {
  const f = paw.f || 0, up = paw.up || 0;
  const wrist = add(paw, rot(P(-1 - f * 3.2, -5.0 + f * 1.5), up));
  const elbow = ik(sh, wrist, 11.2, 11.2, 1);
  // profil: [nokta, yarı kalınlık]; omuz gövdeye yumuşak akar, dirsekte kırılma/yumru olmaz
  const at = (a, b, k) => add(a, mul(sub(b, a), k));
  const prof = [[sh, 7.2], [at(sh, elbow, .5), 5.8], [elbow, 4.6], [at(elbow, wrist, .45), 4.0], [wrist, 3.3], [paw, 3.2]];
  return { pts: [sh, elbow, wrist, paw], prof, toeRot: up + f * .8 };
}
function hindLeg(hip, paw) {
  const f = paw.f || 0, up = paw.up || 0;
  const hock = add(paw, rot(P(-3.4 - f * 2.2, -8.0 + f * 2.4), up));
  const kn = ik(hip, hock, 11.0, 10.2, -1);
  // profil: kalça gövdeyle bütünleşir, diz ve topuk yumuşak incelir
  const at = (a, b, k) => add(a, mul(sub(b, a), k));
  const prof = [[hip, 9.8], [at(hip, kn, .5), 7.6], [kn, 5.4], [at(kn, hock, .35), 4.4], [hock, 3.2], [paw, 3.2]];
  return { pts: [hip, kn, hock, paw], prof, toeRot: up + f * .6, hind: true };
}

// Yakın bacak gövdenin önünde çizilir; gövdenin içinde kalan kökü (omuz, uyluk) ayrı katmanda yumuşakça silinir. Bacak
// gövdenin altından çıkıyormuş gibi görünür: kök hattı, tekir halkası ya da smokin/Siyam rengi göğüste dikiş bırakmaz.
let _layer = null;
function rootFaded(ctx, root, r0, r1, inside, draw) {
  const W = ctx.canvas.width, H = ctx.canvas.height;
  if (!_layer || _layer.canvas.width !== W || _layer.canvas.height !== H) { const cv = document.createElement('canvas'); cv.width = W; cv.height = H; _layer = cv.getContext('2d'); }
  const L = _layer;
  L.setTransform(1, 0, 0, 1, 0, 0); L.clearRect(0, 0, W, H); L.setTransform(ctx.getTransform());
  draw(L);
  L.save(); L.globalCompositeOperation = 'destination-out'; L.beginPath(); inside(L); L.clip();
  const g = L.createRadialGradient(root.x, root.y, r0, root.x, root.y, r1); g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)');
  L.fillStyle = g; L.fillRect(root.x - r1, root.y - r1, 2 * r1, 2 * r1); L.restore();
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(L.canvas, 0, 0); ctx.restore();
}
function drawLeg(ctx, L, near, c, except = null) {
  if (near && except) return rootFaded(ctx, L.pts[0], L.hind ? 8 : 6.5, L.hind ? 15 : 12.5, except, cx => drawLegRaw(cx, L, near, c, except));
  drawLegRaw(ctx, L, near, c, except);
}
function drawLegRaw(ctx, L, near, c, except) {
  const toe = L.pts[3];
  const build = o => {
    // eklem yumruları olmadan, baştan uca incelen tek parça hat
    const pr = L.prof, n = pr.length, left = [], right = [];
    pr.forEach(([p, w], i) => {
      const d = norm(sub(pr[Math.min(n - 1, i + 1)][0], pr[Math.max(0, i - 1)][0])), nn = P(-d.y, d.x);
      left.push(add(p, mul(nn, w * BR.leg + o))); right.push(add(p, mul(nn, -(w * BR.leg + o))));
    });
    let loop = [...left, ...right.reverse()], area = 0;
    loop.forEach((p, i) => { const q = loop[(i + 1) % loop.length]; area += p.x * q.y - q.x * p.y; });
    if (area < 0) loop = loop.reverse();             // pati elipsiyle aynı yön: birleşim delik bırakmasın
    spline(ctx, loop, true);
    // uzun tüylüde uyluğun arkasında "pantolon", ön bacakta dirsek arkasında tüy saçağı
    if (LONG()) {
      const fl = BR.fluff || 1, P0 = L.pts[0], P1 = L.pts[1], P2 = L.pts[2];
      const spots = L.hind ? [[P0, P1, .55, 1.1], [P0, P1, .85, 1.25], [P1, P2, .25, 1.1], [P1, P2, .6, .8]] : [[P0, P1, .8, .8], [P1, P2, .2, .7]];
      spots.forEach(([a, b, k, s], i) => {
        const p = add(a, mul(sub(b, a), k)), dd = norm(sub(b, a)), nn = P(-dd.y, dd.x), back = nn.x < 0 ? nn : mul(nn, -1);
        const w = (L.hind ? (k < .5 && a === P1 ? 5.4 : 7) : 5) * BR.leg;
        tuft(ctx, add(p, mul(back, w * .85)), add(back, mul(dd, .7)), 3.2, (1.4 + fl * 1.4) * s * (.8 + .4 * hash(i, 5)), o);
      });
    }
    // pati: ayakkabı gibi öne uzamaz; bilekten biraz geniş, yuvarlak, parmak ucu hafif önde
    const e = add(toe, rot(P(.9, -1.5), L.toeRot));
    const pw = .5 + .5 * BR.leg;
    ctx.moveTo(e.x + 3.4 * pw + o, e.y); ctx.ellipse(e.x, e.y, 3.4 * pw + o, 2.4 * pw + o, L.toeRot, 0, 2 * Math.PI);
  };
  // yakın bacağın gövde içindeki kökü silindiği için temas gölgesi yalnız kalçaya, kuyruğa ve uzak bacaklara düşer (oturan
  // kedide ön bacak kalçadan ayrılır); uzak bacak derinlik için hafif gölgeli
  solid(ctx, build, near ? c.fur : c.far, c, near ? (L.sitting ? 2 : .5) : .7, except);
  ctx.save(); ctx.beginPath(); build(0); ctx.clip();
  // üst bacakta (gövde birleşiminin altında) ve incikte yumuşak tekir halkaları
  const ring = (a, b, k, w, half) => {
    const p = add(mul(b, k), mul(a, 1 - k)), d = norm(sub(b, a)), n = P(-d.y, d.x);
    stripe(ctx, add(p, mul(n, half)), add(p, mul(n, -half)), w, 1.0, c, near ? .42 : .3);
  };
  if (TABBY()) { ring(L.pts[0], L.pts[1], .68, 1.05, 8); ring(L.pts[1], L.pts[2], .32, .85, 6); ring(L.pts[1], L.pts[2], .68, .75, 5); }
  // Siyam: dirsekten/dizden aşağısı koyulaşır; smokin: bilekten/topuktan aşağısı beyaz çorap
  const fromTo = (a, b, col, s0, s1) => { const g = ctx.createLinearGradient(a.x, a.y, b.x, b.y); g.addColorStop(s0, fade(col)); g.addColorStop(s1, col); g.addColorStop(1, col); ctx.fillStyle = g; ctx.fillRect(-50, -50, 200, 200); };
  if (SPOTS()) { const a = Math.atan2(L.pts[1].y - L.pts[0].y, L.pts[1].x - L.pts[0].x); rosette(ctx, add(mul(L.pts[0], .38), mul(L.pts[1], .62)), a, c, .72, false); rosette(ctx, add(mul(L.pts[1], .5), mul(L.pts[2], .5)), a, c, .55, false); }
  if (BR.pattern === 'point') fromTo(L.pts[0], toe, c.point, .15, .6);
  if (BR.pattern === 'tuxedo') fromTo(L.pts[1], toe, c.cream, .45, .62);
  const sock = BR.mk && (L.hind ? BR.mk.hind : BR.mk.fore);
  if (sock) fromTo(L.pts[sock[0]], toe, near ? c.cream : mixHex(c.cream, c.far, .07), sock[1], sock[2]);
  if (BR.mitted) fromTo(L.pts[1], toe, c.cream, L.hind ? .44 : .6, L.hind ? .54 : .72);   // Ragdoll: önde eldiven, arkada topuğa kadar çizme
  ctx.restore();
}

// ---- Gövde: omurga boyunca sırt ve karın kalınlığı değişen siluet ----

function bodyShape(f) {
  const d = norm(sub(f.sho, f.hip)), up = P(d.y, -d.x), L = len(sub(f.sho, f.hip)), arch = f.arch || 0;
  const at = (t, extra = 0) => add(add(f.hip, mul(d, L * t)), mul(up, extra + Math.sin(Math.max(0, Math.min(1, (t + .1) / 1.2)) * Math.PI) * arch));
  // [omurgadaki konum, sırt kalınlığı, karın/göğüs kalınlığı]: dik duruşta (oturma/yalanma) göğüs öne şişmez
  const upright = Math.max(0, -d.y);
  const spine = [
    [-.1, 12.0, 10.6],
    [.3, 10.8, 10.4 - upright * 1.4],
    [.72, 11.2, 11.4 - upright * 1.2],
    [1.06, 9.6, 9.8 - upright * 1.0],
    [1.3, 7.5, 6.8 - upright * .8],
  ];
  const k = f.bodyScale ? lerp(1, BR.body, .78) * f.bodyScale : BR.body;   // cinse ve poza göre gövde kalınlığı
  const fl = BR.fluff || (BR.fur === 'long' ? 1.0 : 0);
  const fluff = fl + (BR.kitten && BR.fur !== 'none' ? (fl > 0 ? .3 : KIT.fluff * .7) : 0);   // uzun ve yavru tüyü siluete kalınlık katar
  spine.forEach(r => { r[1] = r[1] * k + fluff; r[2] = r[2] * k * BR.belly + fluff * .65; });
  // karın yere değerse yassılır (zeminin altına taşmaz)
  const floor = p => p.y > GROUND + 1 ? P(p.x, GROUND + 1) : p;
  const top = spine.map(([t, rt]) => at(t, rt)), bot = spine.map(([t, , rb]) => floor(at(t, -rb)));
  const rump = add(at(-.36), mul(d, -2)), front = add(at(1.32), mul(d, 4));
  // karın kalınlığı omurga boyunca doğrusal ara değer
  const belly = t => { for (let i = 1; i < spine.length; i++) if (t <= spine[i][0]) { const [t0, , b0] = spine[i - 1], [t1, , b1] = spine[i]; return lerp(b0, b1, (t - t0) / (t1 - t0)); } return spine[spine.length - 1][2]; };
  return { pts: [rump, ...top, front, ...bot.reverse()], d, up, at, top, belly, back: spine[0][1], upright };
}

// Gövdeye bağlı ince doku: koyu ve açık kısa tüy lekeleri (konumlar sabit, gövdeyle birlikte hareket eder)
function grain(ctx, B, c, n, alpha) {
  const ang = Math.atan2(B.d.y, B.d.x);
  for (let i = 0; i < n; i++) {
    const p = B.at(-.3 + hash(i, 11) * 1.6, (-11 + hash(i, 12) * 24) * BR.body);
    ctx.beginPath(); ctx.ellipse(p.x, p.y, 1.0, .5, ang + (hash(i, 13) - .5) * .8, 0, 2 * Math.PI);
    ctx.fillStyle = i % 2 ? c.stripe : c.cream; ctx.globalAlpha = alpha; ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// Tekir kürkleri için beyaz ve ikinci renk yamaları. BREED.mk (hepsi isteğe bağlı):
//   under   karın-göğüs beyazı: [omurga konumu, karından yükseklik]
//   bl      gövde yamaları: [omurga konumu, yükseklik, en, boy, açı, renk]  (renk: w beyaz, p ikinci renk, a ana renk)
//   fore, hind   beyaz çorap: [eklem sırası, geçiş başı, geçiş sonu]
//   hd      baş yamaları (baş koordinatı): [renk, x, y, en, boy, açı]
//   ear     [uzak, yakın] kulak rengi: a, p, w
//   tail    [uç başlangıç oranı, renk]
//   hw      oturan kalçanın alt yarısı beyaz;   ico: tepsi simgesi yamaları (32 px, önden)
const mkCol = (k, c) => k === 'w' ? c.cream : k === 'p' ? c.patch : c.fur;
// kenarı hafif düzensiz yama (düz elips yapay durur)
function blob(ctx, x, y, rx, ry, rot, seed, j = .13) {
  const n = 10, pts = [], cs = Math.cos(rot), sn = Math.sin(rot);
  for (let i = 0; i < n; i++) {
    const a = i / n * 2 * Math.PI, k = 1 + (hash(i, seed) - .5) * 2 * j, px = Math.cos(a) * rx * k, py = Math.sin(a) * ry * k;
    pts.push(P(x + px * cs - py * sn, y + px * sn + py * cs));
  }
  spline(ctx, pts, true);
}
function bodyMarks(ctx, B, c, white) {
  const mk = BR.mk; if (!mk) return;
  const ang = Math.atan2(B.d.y, B.d.x);
  (mk.bl || []).forEach(([t, h, rx, ry, rot, k], i) => {
    if ((k === 'w') !== white) return;
    const p = B.at(t, h * BR.body);
    ctx.beginPath(); blob(ctx, p.x, p.y, rx, ry * BR.body, ang + rot, i + 3, k === 'p' ? .26 : .13); ctx.fillStyle = mkCol(k, c); ctx.fill();
  });
  if (white && mk.under) {
    const tops = mk.under.map(([t, hgt], i) => B.at(t, -B.belly(t) + hgt * BR.body + (hash(i, 7) - .5) * 1.4));
    const bots = mk.under.map(([t]) => B.at(t, -B.belly(t) - 6)).reverse();
    ctx.beginPath(); spline(ctx, [...tops, ...bots], true); ctx.fillStyle = c.cream; ctx.fill();
  }
}

function drawBody(ctx, f, c) {
  const B = bodyShape(f), m = B.at(.5);
  // kısa tüylü ve tüysüz cinslerde karın/göğüs hattı pürüzsüz; uzun tüylülerde içeri gömülü yumuşak tüy geçişi ve zarif göğüs yelesi
  const clumps = [], long = LONG(), fl = BR.fluff || (long ? 1.0 : 0);
  if (long) {
    const upScale = 1 - B.upright * .35;
    for (let t = .15; t < 1.12; t += .13) clumps.push([B.at(t, -(B.belly(t) - 1.1)), (1.5 + fl * .4) * upScale]);
    for (let t = 1.02; t < 1.30; t += .09) clumps.push([B.at(t, -(B.belly(Math.min(t, 1.28)) - 1.4) + (t - 1.02) * 7), (2.2 + fl * .45) * upScale]);   // zarif göğüs yelesi
  }
  for (const cl of clumps) cl[0] = P(cl[0].x, Math.min(cl[0].y, GROUND + 1.5 - cl[1]));
  // uzun tüy perçemleri: karında aşağı-geriye, göğüs yelesinde öne-aşağı, sağrıda geriye taşan sivri tutamlar (düz balon siluet olmaz)
  const tufts = [];
  if (long) {
    const upScale = 1 - B.upright * .35, down = mul(B.up, -1);
    for (let i = 0, t = .02; t < 1.02; t += .12, i++) tufts.push([B.at(t + hash(i) * .04, -(B.belly(t) - .5)), add(down, mul(B.d, -.6)), 3.4 + fl * .8, (1.6 + fl * 1.8) * upScale * (.7 + .6 * hash(i, 1))]);
    for (let i = 0, t = 1.04; t < 1.32; t += .07, i++) tufts.push([B.at(t, -(B.belly(Math.min(t, 1.28)) - 1.6) + (t - 1.02) * 7), add(mul(down, .75), mul(B.d, .65)), 3.6 + fl * .8, (1.8 + fl * 1.9) * upScale * (.75 + .5 * hash(i, 2))]);
    for (const [i, h] of [[0, 6], [1, 1], [2, -4.5]]) tufts.push([B.at(-.33, h * BR.body), add(mul(B.d, -1), mul(B.up, -.45)), 3.4, (1.4 + fl * 1.4) * (.8 + .4 * hash(i, 3))]);
    for (const tf of tufts) tf[3] = Math.min(tf[3], (GROUND + 1 - tf[0].y) / Math.max(.2, norm(tf[1]).y));
  }
  const build = o => {
    spline(ctx, o ? B.pts.map(p => add(p, mul(norm(sub(p, m)), o))) : B.pts, true);
    for (const [p, r] of clumps) { ctx.moveTo(p.x + r + o, p.y); ctx.arc(p.x, p.y, r + o, 0, 2 * Math.PI); }
    for (const [p, d, w, h] of tufts) if (h > .6) tuft(ctx, p, d, w, h, o);
  };
  solid(ctx, build, c.fur, c);
  ctx.save(); ctx.beginPath(); build(0); ctx.clip();
  // karın ve göğüs açık renk (düz tek renkli British Blue, Rus Mavisi vb. cinslerde açık leke yapmaz)
  const tux = BR.pattern === 'tuxedo', skin = BR.pattern === 'skin';
  if (!BR.solidBelly) {
    // açık karın yandan bakınca alt hatta ince yumuşak bir bant olarak görünür (bacaklar arasında kutu gibi leke kalmaz)
    const belly = B.at(.6, -(tux ? 12.2 : 13.2) * BR.body);
    ctx.save(); ctx.translate(belly.x, belly.y); ctx.rotate(Math.atan2(B.d.y, B.d.x)); ctx.scale(tux ? 2.2 : 1.9, tux ? .74 : .52);
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 15);
    g.addColorStop(0, c.cream); g.addColorStop(tux ? .55 : .3, c.cream); g.addColorStop(1, fade(c.cream));
    if (skin) ctx.globalAlpha = .38;
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 15, 0, 2 * Math.PI); ctx.fill(); ctx.restore();
    if (tux) {
      const mid = B.at(.9, -9.5 * BR.body), gm = ctx.createRadialGradient(mid.x, mid.y, 1, mid.x, mid.y, 10.5);
      gm.addColorStop(0, c.cream); gm.addColorStop(.5, c.cream); gm.addColorStop(1, fade(c.cream));
      ctx.fillStyle = gm; ctx.fillRect(mid.x - 12, mid.y - 12, 24, 24);
    }
    if (!skin) {
      const chest = B.at(1.15, -6), g2 = ctx.createRadialGradient(chest.x, chest.y, 1, chest.x, chest.y, tux ? 12.5 : 8.5);
      g2.addColorStop(0, c.cream); g2.addColorStop(.4, c.cream); g2.addColorStop(1, fade(c.cream)); ctx.fillStyle = g2; ctx.fillRect(chest.x - 14, chest.y - 14, 28, 28);
    }
  }
  bodyMarks(ctx, B, c, false);
  if (TABBY()) {
    // uskumru (mackerel) tekir: sırt şeridinden böğre balık kılçığı gibi inen ince dikey çizgiler; sırtta koyu ve kalın,
    // karına doğru incelip silinir
    const n = 9;
    for (let i = 0; i < n; i++) {
      const t = -.15 + i * (1.2 / (n - 1)), lo = -2 - (i % 3) * 1.5;
      stripe(ctx, B.at(t, 13), B.at(t - .05, lo), 1.2, -1.8 + (i % 2) * 1.2, c, .46);
      stripe(ctx, B.at(t - .05, lo + 1.5), B.at(t - .1, lo - 5.5 - (i % 2) * 1.5), .6, -.6, c, .26);
    }
    // sırt boyunca koyu şerit
    ctx.beginPath(); spline(ctx, B.top.slice(0, 4).map(p => add(p, mul(B.up, -1.2))), false);
    ctx.strokeStyle = c.stripe; ctx.globalAlpha = .5; ctx.lineWidth = 3.0; ctx.lineCap = 'round'; ctx.stroke(); ctx.globalAlpha = 1;
  }
  bodyMarks(ctx, B, c, true);
  // Bengal: yatay akan iki tonlu rozetler; Habeş: ticked tüy sırtta koyulaşır
  if (SPOTS()) {
    const ang = Math.atan2(B.d.y, B.d.x);
    // rozetler yatay sıralar hâlinde akar (dikey çizgi oluşturmaz); karın da benekli
    [[10, -.2, .23], [5.6, -.08, .22], [1.2, -.16, .23], [-3.6, -.04, .24]].forEach(([h, t0, dt], row) => {
      for (let i = 0, t = t0 + hash(row, 20) * .08; t < 1.15; t += dt * (.8 + .4 * hash(i, row + 22)), i++) rosette(ctx, B.at(t + hash(i, row + 21) * .07, (h + (hash(i, row + 30) - .5) * 3.2) * BR.body), ang + (hash(i, row) - .5) * .5, c, .55 + hash(i, row + 40) * .35, row < 3 && hash(i, row + 50) > .15);
    });
    for (let i = 0, t = .05; t < 1.05; t += .17, i++) rosette(ctx, B.at(t + hash(i, 50) * .05, -9.2 * BR.body), ang, c, .42, false);
  }
  if (BR.pattern === 'ticked') {
    const g3 = ctx.createLinearGradient(B.at(.5, 14).x, B.at(.5, 14).y, B.at(.5, -2).x, B.at(.5, -2).y);
    g3.addColorStop(0, c.stripe); g3.addColorStop(1, fade(c.stripe));
    ctx.globalAlpha = .42; ctx.fillStyle = g3; ctx.fillRect(-50, -50, 200, 200); ctx.globalAlpha = 1;
    // ticked tüy: her kılda koyu-açık bantlar; yandan ince, gövdeyle birlikte hareket eden kumlu bir doku verir
    grain(ctx, B, c, 80, .24);
    ctx.beginPath(); spline(ctx, B.top.slice(0, 4).map(p => add(p, mul(B.up, -1.0))), false);
    ctx.strokeStyle = c.stripe; ctx.globalAlpha = .45; ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.stroke(); ctx.globalAlpha = 1;
  }
  // Rus mavisi: gümüş uçlu tüyün ince parıltısı
  if (BR.silverTip) grain(ctx, B, Object.assign({}, c, { stripe: c.cream, cream: '#c4d2e0' }), 60, .22);
  // Sfenks: boyun ve omuzda yumuşak iki tonlu deri katı (çizgi değil katlanmış deri)
  if (skin) {
    for (const t of [1.04, 1.16]) {
      stripe(ctx, B.at(t, 6.5), B.at(t - .05, -3), .85, -1.4, c, .48);
      stripe(ctx, B.at(t + .03, 6), B.at(t - .02, -2.5), .55, -1.3, Object.assign({}, c, { stripe: c.cream }), .35);
    }
    stripe(ctx, B.at(.84, 6.5), B.at(.8, -1.5), .75, -1.3, c, .36);
  }
  // Siyam/Ragdoll: sırt hafifçe koyulaşır
  if (BR.pattern === 'point') { const g3 = ctx.createLinearGradient(B.at(.5, 15).x, B.at(.5, 15).y, B.at(.5, -3).x, B.at(.5, -3).y); g3.addColorStop(0, c.point); g3.addColorStop(1, fade(c.point)); ctx.globalAlpha = .2; ctx.fillStyle = g3; ctx.fillRect(-50, -50, 200, 200); ctx.globalAlpha = 1; }
  ctx.restore();
}

// ---- Baş: yuvarlak kafatası, öne çıkık ağız, yanak tüyleri; sağa bakar ----

// Yüz profili (sağa bakar): alın, burun kökü, burun ucu, geri çekilen üst dudak, daha geride küçük çene, boğaza
// yumuşakça inen çene hattı. Siyam'da ağız uzar, British'te kısalır; esnerken alt çene menteşesinden açılır.
function faceProfile(h) {
  const mz = BR.muzzle, mo = h.mouth || 0, hinge = P(1, 4), jaw = p => add(hinge, rot(sub(p, hinge), mo * .5));
  // İran: basık yüz; alın, burun ve çene neredeyse dikey bir hatta
  if (BR.flat) return [P(-1, -9.6), P(4, -9.6), P(8.2, -7.4), P(9.9, -4.8), P(10.6, -2.8), P(10.9, -.8), P(10.6, .8), P(10.5, 2.4), P(10.2, 3.8),
    jaw(P(9.9, 5.2)), jaw(P(9.1, 6.6)), jaw(P(7.4, 7.8)), jaw(P(4.8, 8.7)), jaw(P(1.5, 9.3)), P(-2, 9), P(-3, 0)];
  const sq = BR.squareMuzzle ? 1 : 0;   // Maine Coon: güçlü kare çene/ağız
  const f = [P(-1, -9.6), P(4, -9.3), P(8, -7.2), P(9.9 + mz * .2, -4.4), P(10.4 + mz * .4, -2.6), P(11.4 + mz * .8, -.6), P(12.2 + mz, 1.2), P(12 + mz + sq * .9, 2.6), P(11.6 + mz + sq * 1.0, 3.8),
    jaw(P(11.1 + mz * .9 + sq * .9, 5)), jaw(P(10.1 + mz * .8 + sq * .5, 6.2)), jaw(P(8.5 + mz * .6, 7.3)), jaw(P(5.5 + mz * .3, 8.4)), jaw(P(2, 9.2)), P(-2, 9), P(-3, 0)];
  // Siyam ve Rus mavisi: kafatasından burun ucuna duraksız düz hat (burun ucundan kafatasına teğet)
  if (BR.straight) {
    const tip = f[6], C = P(0, -.5), r = 9.6, v = sub(C, tip), d = len(v), a = Math.atan2(v.y, v.x) + Math.asin(r / d);
    const T = add(tip, mul(P(Math.cos(a), Math.sin(a)), Math.sqrt(d * d - r * r)));
    [0, .35, .65, .85].forEach((u, i) => { f[2 + i] = add(mul(T, 1 - u), mul(tip, u)); });
  }
  return f;
}

function headBuild(ctx, o, h) {
  const el = (x, y, rx, ry, r = 0) => { ctx.moveTo(x + rx + o, y); ctx.ellipse(x, y, rx + o, ry + o, r, 0, 2 * Math.PI); };
  el(0, -.5, 9.8, 9.4);      // yuvarlak kafatası
  el(-2.5 + (BR.cheek - 1) * 4, 2.4, 9.6 * (.45 + .55 * BR.cheek), 6.4 * (.55 + .45 * BR.cheek));   // yanaklar: Sfenks/Siyam'da dar, British/İran'da dolgun; dolgunluk öne-yana büyür, çene altına sarkmaz
  if (LONG()) {   // uzun tüylüde gürlüğe göre yanak tüyü; arkası ve altı sivri tutamlarla biter
    const fl = BR.fluff || 1.2, rx = 5.4 + fl * 1.6, ry = 4.6 + fl * 1.3;
    el(-5, 3.6, rx, ry);
    for (let i = 0; i < 5; i++) { const a = 1.05 + i * .42, d = P(Math.cos(a), Math.sin(a)); tuft(ctx, P(-5 + d.x * rx * .9, 3.6 + d.y * ry * .9), add(d, P(-.35, .25)), 3, (1.3 + fl * 1.1) * (.8 + .4 * hash(i, 4)), o); }
  }
  const c = P(1, 1), pts = faceProfile(h);
  spline(ctx, o ? pts.map(p => add(p, mul(norm(sub(p, c)), o))) : pts, true);
}

function ear(ctx, x, y, tilt, col, c, inner) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(tilt); ctx.scale(BR.ear, BR.ear);
  if (BR.ear < .9) ctx.scale(1.15, .9);   // küçük kulak: yuvarlakça, alçak
  const wide = BR.earWide || 0;
  const build = BR.fold
    // Scottish Fold: yanlarda başa yapışık, ucu öne ve aşağı katlanmış küçük kep kulak
    ? o => { ctx.moveTo(-4.8 - o, 1.4); ctx.quadraticCurveTo(-4.4 - o, -3.2 - o, -.6, -3.8 - o); ctx.quadraticCurveTo(3.8 + o, -3.6 - o, 5.2 + o, 1.0); ctx.quadraticCurveTo(3.4 + o, 3.0 + o, -.2, 2.2 + o); ctx.closePath(); }
    : wide
      // Sfenks: geniş tabanlı iri çıplak kulak
      ? o => { ctx.moveTo(-6.7 - o, 2); ctx.quadraticCurveTo(-5.6 - o, -5.6, -.8, -9.8 - o); ctx.quadraticCurveTo(4.0 + o, -5.0, 6.7 + o, 2); ctx.closePath(); }
      : o => { ctx.moveTo(-6.2 - o, 2); ctx.quadraticCurveTo(-5, -5.4, -.8, -9.8 - o); ctx.quadraticCurveTo(3.6, -4.6, 6.2 + o, 2); ctx.closePath(); };   // geniş tabanlı, kısa
  solid(ctx, build, col, c, BR.fold ? .45 : .9);
  if (BR.fold) { ctx.beginPath(); ctx.moveTo(-3.4, -.6); ctx.quadraticCurveTo(.8, -1.8, 4.2, 1.2); ctx.strokeStyle = c.line; ctx.globalAlpha = .5; ctx.lineWidth = 1.0; ctx.stroke(); ctx.globalAlpha = 1; }   // katlanma çizgisi
  else if (inner) {
    if (wide) { ctx.beginPath(); ctx.moveTo(-4.3, 1.1); ctx.quadraticCurveTo(-3.7, -4.2, -.8, -7.7); ctx.quadraticCurveTo(2.4, -3.6, 4.3, 1.1); ctx.closePath(); }
    else { ctx.beginPath(); ctx.moveTo(-3.6, 1); ctx.quadraticCurveTo(-3, -4, -.8, -7.2); ctx.quadraticCurveTo(2, -3.4, 3.6, 1); ctx.closePath(); }
    ctx.fillStyle = c.ear; ctx.fill();
  }
  // Habeş: koyu kulak ucu
  if (BR.earTip) {
    ctx.save(); ctx.beginPath(); build(0); ctx.clip();
    ctx.beginPath(); ctx.arc(-.8, -9.4, 2.8, 0, 2 * Math.PI); ctx.fillStyle = c.stripe; ctx.fill();
    ctx.restore();
  }
  // Maine Coon: kulak ucunda vaşak püskülü
  if (BR.tufts) { ctx.beginPath(); ctx.moveTo(-1.6, -8.5); ctx.quadraticCurveTo(-.9, -11.5, .1, -12.8); ctx.quadraticCurveTo(-.2, -11.0, .3, -8.7); ctx.closePath(); ctx.fillStyle = c.stripe; ctx.fill(); }
  ctx.restore();
}

function drawHead(ctx, h, c, neck = null) {
  ctx.save();
  const seam = neck && (cx => { cx.save(); cx.setTransform(base); neck(cx); cx.restore(); }), base = ctx.getTransform();
  ctx.translate(h.x, h.y); ctx.rotate(h.rot || 0); ctx.scale(1.12 * BR.headW, 1.12 * BR.headH);   // kedi başı gövdeye göre iri
  if (h.flip) ctx.scale(-1, 1);   // geriye (kuyruğuna) bakar
  const pt = BR.pattern === 'point', mz = BR.muzzle, mo = h.mouth || 0, wide = BR.earWide || 0;
  const ek = i => { const k = BR.mk && BR.mk.ear && BR.mk.ear[i]; return k === 'p' ? (i ? c.patch : mixHex(c.patch, '#000000', .2)) : k === 'w' ? (i ? c.cream : mixHex(c.cream, c.far, .25)) : null; };   // beyaz ve renkli kulaklar
  const flat = h.ears === 'flat' ? 1 : 0, heldEar = h.ears === 'held' ? 1 : 0, tw = h.earTwitch || 0;   // korkunca geriye yatar; tutulurken yana yatar
  if (BR.fold) {
    // Scottish Fold: uzak kulak tepede hafif görünür (enseden taşmaz), yakın kulak başın yanında öne-aşağı katlanır
    ear(ctx, 3.4 - flat * 1.4, -7.6, .52 - flat * .4, c.far, c, false);
  } else {
    ear(ctx, -5.5 + flat, -6 - flat * 1.5, -.45 - flat * .6 - heldEar * .2 - wide * .2, pt ? c.point : ek(0) || c.far, c, false);
  }
  const build = o => headBuild(ctx, o, h);
  solid(ctx, build, c.fur, c, .9, seam);
  if (!BR.fold) {
    ear(ctx, 2 - flat * 2.4, -7.2 - flat * .3, .3 - flat * 1.1 - tw - heldEar * .38 + wide * .18, pt ? c.point : ek(1) || c.fur, c, true);
  }
  ctx.save(); ctx.beginPath(); build(0); ctx.clip();
  ctx.fillStyle = c.fur; ctx.fillRect(-4, -9.5, 10, 4);   // kulak tabanı kafanın içinde kalsın
  const grad = (x, y, r0, r, col, hold = .55) => { const g = ctx.createRadialGradient(x, y, r0, x, y, r); g.addColorStop(0, col); g.addColorStop(hold, col); g.addColorStop(1, fade(col)); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, 2 * r, 2 * r); };
  if (pt) grad(1.2, -9.6, .5, 4.2, c.point, .2);   // Siyam: koyu kulak, kafada yumuşakça açılır (alında keskin şerit kalmaz)
  if (BR.pattern !== 'skin' && !BR.solidBelly) grad(8.6 + mz, 4.6, 1, 6.8, c.cream);   // açık renk ağız ve çene
  if (BR.pattern === 'tuxedo') { grad(6 + mz, 6, 1, 9, c.cream, .6); ctx.fillStyle = c.cream; ctx.beginPath(); ctx.ellipse(8.6 + mz, -1, 1.8, 5.5, .35, 0, 2 * Math.PI); ctx.fill(); }   // beyaz ağız ve burun sırtı
  if (pt) grad(8 + mz, 1.5, 1, 12, c.point, .35);   // Siyam: koyu yüz maskesi
  if (BR.mitted) grad(7.5 + mz, 8, .5, 4.5, c.cream, .5);   // Ragdoll: beyaz çene
  if (BR.eyeliner) grad(4.2, -1.8, 1, 5.6, c.cream, .45);   // Habeş: göz çevresinde açık halka
  if (BR.pattern === 'ticked') { stripe(ctx, P(.8, -9.1), P(1.2, -4.6), .8, 0, c, .35); stripe(ctx, P(-2.5, -8.6), P(-1.6, -3.8), .8, .3, c, .3); }   // silik M
  // alında M çizgileri, yanakta çizgiler
  const tabbyHead = () => {
    stripe(ctx, P(-2.5, -8.6), P(-1.6, -3.8), .9, .3, c, .7);
    stripe(ctx, P(.8, -9.1), P(1.2, -4.6), .9, 0, c, .7);
    stripe(ctx, P(3.8, -8.4), P(3.4, -4.6), .8, -.3, c, .65);
    stripe(ctx, P(-11, 1.5), P(-3.5, 2.8), 1, -.6, c, .55);
    stripe(ctx, P(-11, 5.5), P(-4.5, 6.2), .9, -.4, c, .5);
    stripe(ctx, P(-7.5, -4), P(-2.2, -1.2), .9, .8, c, .45);
  };
  if (TABBY() || SPOTS()) tabbyHead();
  // Sfenks: hafif alın kırışıkları
  if (BR.pattern === 'skin') {
    for (let i = 0; i < 2; i++) stripe(ctx, P(-1.5 + i * 2.8, -8.5 + i * .3), P(-.8 + i * 2.5, -5.2 + i * .2), .65, .35, c, .48);
  }
  // beyaz ve renk yamaları (yüz): ana renk yaması tekir çizgilerini geri getirir
  (BR.mk && BR.mk.hd || []).forEach(([k, x, y, rx, ry, rot], i) => {
    ctx.beginPath(); blob(ctx, x > 4 ? x + mz : x, y, rx, ry, rot, i + 21, k === 'p' ? .22 : .13); ctx.fillStyle = mkCol(k, c); ctx.fill();
    if (k === 'a' && TABBY()) { ctx.save(); ctx.clip(); tabbyHead(); ctx.restore(); }
  });
  ctx.restore();
  // Scottish Fold: yakın katlı kulak başın yan-üstüne oturur, ucu öne-aşağı eğik
  if (BR.fold) {
    ear(ctx, -2.4 - flat * 1.4, -5.8 + flat * .4, .78 - flat * .45 - tw * .6 - heldEar * .2, c.fur, c, true);
  }
  // göz
  const ex = 4.2, ey = -1.8;
  if (h.eye === 'closed' || h.eye === 'happy') {
    ctx.strokeStyle = c.ink; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
    ctx.beginPath();
    if (h.eye === 'closed') { ctx.moveTo(ex - 3, ey + .2); ctx.quadraticCurveTo(ex, ey + 1.9, ex + 3, ey - .4); }
    else { ctx.moveTo(ex - 2.8, ey + 1); ctx.quadraticCurveTo(ex, ey - 2.2, ex + 2.8, ey + .8); }
    ctx.stroke();
  } else {
    // doğal kedi gözü: üst kapak gölgeli, alt iris aydınlık ve derinlikli; orantılı yuvarlak-badem biçim
    // dilated: korku (tıslama) ve av (pusu) anında göz bebeği büyüyüp yuvarlaklaşır; yarık göz bebeği yalnız parlak ışıkta olur
    const big = h.eye === 'dilated', half = h.eye === 'half';   // half: uykulu, yarı kapalı göz (somun duruşu, yavaş göz kırpma)
    const open = (h.eye === 'wide' || big ? 1.18 : half ? .5 : 1) * (BR.roundEye ? 1.14 : 1) * (BR.kitten ? 1.14 : 1), sz = BR.kitten ? 1.12 : .95;
    ctx.save(); ctx.translate(ex, ey); ctx.scale(sz, sz); ctx.translate(-ex, -ey);
    const top = BR.kitten ? 3.7 : 3.2;   // yetişkinde üst kapak daha düz: iri yuvarlak "ceylan" göz yerine gerçek kedi bakışı
    const almond = () => { ctx.beginPath(); ctx.moveTo(ex - 3.3, ey + .3); ctx.quadraticCurveTo(ex - .3, ey - top * open, ex + 3.2, ey - .4); ctx.quadraticCurveTo(ex + .3, ey + 2.9 * open, ex - 3.3, ey + .3); ctx.closePath(); };
    almond();
    ctx.fillStyle = c.eye; ctx.fill();
    // iris derinliği: üstte kapak gölgesi (eyeEdge), altta parlak ışık (eyeLight)
    ctx.save(); almond(); ctx.clip();
    ctx.beginPath(); ctx.ellipse(ex + .2, ey + 1.4 * open, 2.7, 1.8 * open, 0, 0, 2 * Math.PI); ctx.fillStyle = c.eyeLight; ctx.fill();
    ctx.beginPath(); ctx.ellipse(ex, ey - 2.6 * open, 3.6, 1.9 * open, 0, 0, 2 * Math.PI); ctx.fillStyle = c.eyeEdge; ctx.fill();
    ctx.restore();
    const prx = big ? (BR.kitten ? 2.2 : 2.05) : (BR.kitten ? 1.45 : 1.2);
    const pry = big ? (BR.kitten ? 2.5 : 2.4) : (BR.kitten ? 2.25 : 2.1);
    if (half) { ctx.save(); almond(); ctx.clip(); }   // göz bebeği yarı kapalı kapağın altında kalır
    ctx.beginPath(); ctx.ellipse(ex + .55, ey - .15, prx, pry, 0, 0, 2 * Math.PI); ctx.fillStyle = c.pupil; ctx.fill();
    if (half) ctx.restore();
    // ince üst kirpik / göz kapağı hattı (tüm gözü kalın siyah çerçeveye almaz)
    ctx.beginPath(); ctx.moveTo(ex - 3.2, ey + .2); ctx.quadraticCurveTo(ex - .3, ey - top * open, ex + 3.1, ey - .4);
    ctx.strokeStyle = c.ink; ctx.lineWidth = BR.eyeliner ? .9 : .5; ctx.lineCap = 'round'; ctx.stroke();
    // göz parıltısı: piksel hâline getirildikten sonra beyaz piksel olarak konur (ışıkla gölgelenmesin)
    const g = ctx.getTransform().transformPoint(new DOMPoint(ex + 1.2, ey - 1.3));
    if (!half) GLINTS.push([g.x, g.y]);
    ctx.restore();
  }
  // burun, ağız, bıyık (ağız uzunluğuna göre öne kayar)
  if (mo) {
    // esneme / tıslama: üst dudakla açılan alt çene arasında ağız içi, dil ve köpek dişleri
    const f = faceProfile(h), up = f[8], j1 = f[9], j2 = f[10], j3 = f[11], back = P(3.5, 5.2);
    ctx.beginPath(); ctx.moveTo(back.x, back.y); ctx.quadraticCurveTo(up.x - 3, up.y + .4, up.x - .5, up.y + .2);
    ctx.lineTo(j1.x - .6, j1.y - .4); ctx.quadraticCurveTo(j2.x - .5, j2.y - .8, j3.x - 1, j3.y - 1); ctx.closePath();
    ctx.fillStyle = '#5a1e26'; ctx.fill();
    ctx.beginPath(); ctx.ellipse((j2.x + j3.x) / 2 - .6, (j2.y + j3.y) / 2 - 1.3, 2.6, h.fangs ? .65 : 1.1 + mo * .4, Math.atan2(j1.y - j3.y, j1.x - j3.x), 0, 2 * Math.PI); ctx.fillStyle = '#e07e8a'; ctx.fill();
    ctx.fillStyle = c.white; ctx.beginPath(); ctx.moveTo(up.x - 1.6, up.y + .1); ctx.lineTo(up.x - .9, up.y); ctx.lineTo(up.x - 1.3, up.y + 1.5); ctx.closePath(); ctx.fill();
    if (h.fangs) { ctx.beginPath(); ctx.moveTo(j1.x - 1.8, j1.y - .3); ctx.lineTo(j1.x - 1.0, j1.y - .4); ctx.lineTo(j1.x - 1.5, j1.y - 1.8); ctx.closePath(); ctx.fill(); }
  }
  ctx.save(); if (BR.flat) ctx.translate(-1.6, -2.3); else ctx.translate(mz, 0);   // İran: burun gözlerin hizasında
  ctx.beginPath(); ctx.moveTo(10.6, 1); ctx.quadraticCurveTo(12.6, .9, 12.1, 2.4); ctx.quadraticCurveTo(11.4, 3.5, 10.4, 2.8); ctx.closePath();
  ctx.fillStyle = c.nose; ctx.fill();
  if (h.tongue) { ctx.beginPath(); ctx.ellipse(10.9, 5.2, 1.1, 1.4, .5, 0, 2 * Math.PI); ctx.fillStyle = '#e07e8a'; ctx.fill(); }
  ctx.restore();
  ctx.restore();
}

// ---- Kuyruk: tabanda kalın, uca doğru incelir; halkalı, ucu koyu ----

function drawTail(ctx, t, c, except = null) {
  const pts = [t.base];
  const seg = t.seg * BR.tailLen;
  const lift = t.liftShort && BR.tailLen < .8 ? .55 : 0;   // kısa kuyruk (İran, yavrular) gövde tüyüne karışmasın: daha dik kalkar
  for (const a of t.angles) { const p = pts[pts.length - 1]; pts.push(P(p.x + Math.cos(a + lift) * seg, p.y + Math.sin(a + lift) * seg)); }
  // Catmull-Rom ile sık örneklenmiş orta çizgi
  const n = pts.length, sm = [];
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < 4; k++) {
    const u = k / 4, p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n - 1, i + 2)];
    const cr = (a, b, cc, d) => .5 * (2 * b + (-a + cc) * u + (2 * a - 5 * b + 4 * cc - d) * u * u + (-a + 3 * b - 3 * cc + d) * u * u * u);
    sm.push(P(cr(p0.x, p1.x, p2.x, p3.x), cr(p0.y, p1.y, p2.y, p3.y)));
  }
  sm.push(pts[n - 1]);
  // kalın, uca doğru düzgün incelen kuyruk; uzun tüylüde gür sorguç, Sfenks/Siyam'da kamçı gibi incelen uç
  const edge = p => Math.max(1.5, Math.min(p.x, p.y, 95.5 - p.x, 95.5 - p.y) - 1.6);   // kalın kuyruk hücreden taşmasın
  const fl = BR.fluff || 1.1, m = sm.length;
  const rad = i => {
    const u = i / (m - 1);
    const r = BR.whipTail ? lerp(4.6, 1.5, u) * BR.tail
      : (lerp(4.8, 3.2, u) + (LONG() ? (2.2 + fl * .9) * (KITTEN ? .7 : 1) * Math.sin(Math.PI * Math.min(1, u * 1.2)) : 0)) * BR.tail;
    return Math.min(edge(sm[i]), r);
  };
  // yerde yatan kuyruk (oturma, uyku) zeminin altına taşmaz: kalınlığı kadar yukarıda durur
  if (t.ground) for (let i = 0; i < m; i++) sm[i] = P(sm[i].x, Math.min(sm[i].y, GROUND + .4 - rad(i)));
  // uzun tüylü kuyrukta iki kenarda uca doğru yatık tutamlar (sorguç)
  const tt = [];
  if (LONG()) for (let i = 4; i < m - 2; i += 3) {
    const d = norm(sub(sm[i + 1], sm[i - 1])), nn = P(-d.y, d.x);
    for (const sd of [1, -1]) tt.push([add(sm[i], mul(nn, sd * rad(i) * .9)), add(mul(nn, sd), mul(d, 1.5 + hash(i, sd + 9))), 3.2, (1.2 + fl * 1.1) * (.55 + .8 * hash(i, sd + 7))]);
  }
  const build = o => {
    for (let i = 0; i < m - 1; i++) capsule(ctx, sm[i], rad(i) + o, sm[i + 1], rad(i + 1) + o);
    for (const [p, d, w, h] of tt) tuft(ctx, p, d, w, Math.min(h, Math.max(0, edge(p) - .5)), o);
  };
  solid(ctx, build, c.fur, c, .9, except);
  ctx.save(); ctx.beginPath(); build(0); ctx.clip();
  if (TABBY() || SPOTS()) for (let i = 3; i < m - 2; i += SPOTS() ? 3 : 5) {
    const d = norm(sub(sm[i + 1], sm[i - 1])), nn = P(-d.y, d.x), w = rad(i) + 1;
    if (SPOTS()) rosette(ctx, add(sm[i], mul(nn, (i % 2 ? .4 : -.4) * rad(i))), Math.atan2(d.y, d.x), c, .55, false);   // Bengal: benekli kuyruk
    else stripe(ctx, add(sm[i], mul(nn, w)), add(sm[i], mul(nn, -w)), 1.3, 0, c, .55);
  }
  // koyu kuyruk ucu: yuvarlak top değil, son bölüm uca doğru koyulaşarak kuyruğun biçimini izler
  // (tek yol, boyunca geçişli renk: üst üste binen yarı saydam parçalar halka halka bant bırakmaz)
  const along = (i0, i1, col, a0, a1) => {
    const g = ctx.createLinearGradient(sm[i0].x, sm[i0].y, sm[i1].x, sm[i1].y); g.addColorStop(0, fade(col)); g.addColorStop(1, col);
    ctx.beginPath(); for (let i = Math.max(0, i0 - 2); i < a1; i++) capsule(ctx, sm[i], rad(i) + 4, sm[i + 1], rad(i + 1) + 4);
    ctx.fillStyle = g; ctx.globalAlpha = a0; ctx.fill(); ctx.globalAlpha = 1;
  };
  if (TABBY() || SPOTS() || BR.pattern === 'ticked') along(Math.floor(m * .78), Math.floor(m * .9), c.stripe, .78, m - 1);
  // Siyam/Ragdoll: kökten uca doğru, kuyruk boyunca koyulaşır (kıvrık kuyrukta da)
  if (BR.pattern === 'point') along(1, Math.min(m - 1, 6), c.point, 1, m - 1);
  if (BR.mk && BR.mk.tail) {   // beyaz (ya da renkli) kuyruk ucu
    ctx.beginPath(); for (let i = Math.floor(m * BR.mk.tail[0]); i < m - 1; i++) capsule(ctx, sm[i], rad(i) + 4, sm[i + 1], rad(i + 1) + 4);
    ctx.fillStyle = mkCol(BR.mk.tail[1], c); ctx.fill();
  }
  ctx.restore();
}

// ---- Efektler ----

function heart(ctx, x, y, s, a, c) {
  ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.scale(s, s);
  ctx.beginPath(); ctx.moveTo(0, 3); ctx.bezierCurveTo(-7, -2, -3, -7, 0, -3); ctx.bezierCurveTo(3, -7, 7, -2, 0, 3); ctx.closePath();
  const g = ctx.createLinearGradient(0, -6, 0, 3); g.addColorStop(0, '#ff7d8c'); g.addColorStop(1, c.heart);
  ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = '#8d1f2c'; ctx.lineWidth = .8; ctx.stroke();
  ctx.restore();
}
function zee(ctx, x, y, s, a, c) {
  ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.scale(s, s);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const z = () => { ctx.beginPath(); ctx.moveTo(-3, -3); ctx.lineTo(3, -3); ctx.lineTo(-3, 3); ctx.lineTo(3, 3); };
  z(); ctx.strokeStyle = 'rgba(40,60,90,.7)'; ctx.lineWidth = 3.6; ctx.stroke();
  z(); ctx.strokeStyle = c.white; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
}

// ---- Bütün kedi ----

function drawCat(ctx, f, c = CAT_COLORS) {
  SHADOW = c.shadow;
  BR = Object.assign({}, BREED_BASE, BREED[Object.keys(COATS).find(k => COATS[k] === c)] || {});
  if (f.puff) { BR.tail = Math.min(1.5, BR.tail * (LONG() ? 1.18 : 1.38)); BR.body *= 1.03; }   // korkunca tüyleri kabarır, en çok kuyrukta
  if (KITTEN) {
    BR.headW *= KIT.head; BR.headH *= KIT.head; BR.muzzle += KIT.muzzle; BR.tail *= KIT.tail;
    BR.leg = Math.min(1.12, BR.leg * KIT.leg); BR.body = Math.min(1.12, BR.body * KIT.body);
    if (BR.fluff) BR.fluff = Math.min(1.0, BR.fluff * .8);
    BR.kitten = true;
    c = kitColors(c);
  }
  ctx.save();
  if (f.bowl) bowl(ctx, f.bowl);
  if (f.box) box(ctx, f.box, false);
  if (f.flipY) { ctx.translate(0, f.flipY.cy); ctx.scale(1, f.flipY.s); ctx.translate(0, -f.flipY.cy); }   // sırtüstü yuvarlanma: gövde uzunlamasına döner (s: 1 → -1)
  if (f.curl) drawCurl(ctx, f, c);
  else {
    const B = bodyShape(f);
    const sh = f.shoJoint || B.at(1, -1), hp = f.hipJoint || B.at(.04, 1);
    const shF = add(sh, mul(B.d, -1.6)), hpF = add(hp, mul(B.d, -2.4)), legs = f.paws;
    // uyluğun arka kenarı sağrıdan dizin arkasına iner: uyluk sağrının arkasından taşıp çıkıntı yapmaz
    const thigh = (L, near) => {
      // sağrının arkası (gövde konturunun biraz içinden, sonra dizin ve topuğun arka kenarı) kesilir; baldır ve topuk olduğu gibi kalır
      const [, kn, hock] = L.pts, sd = norm(sub(hock, kn)), nb = sd.y > 0 ? P(-sd.y, sd.x) : P(sd.y, -sd.x);
      const fm = LONG() ? 5 : 0, kB = add(kn, mul(nb, 5.5 * BR.leg + 1.5 + fm)), hB = add(hock, mul(nb, 3.1 * BR.leg + 1.5 + fm)), m = B.at(.5), inset = p => add(p, mul(norm(sub(m, p)), 2.5)), r = inset(B.pts[0]), tb = inset(B.top[0]);
      ctx.save(); ctx.beginPath(); ctx.rect(-50, -50, 200, 200);
      ctx.moveTo(tb.x, -40); ctx.lineTo(tb.x, tb.y); ctx.lineTo(r.x, r.y); ctx.lineTo(kB.x, kB.y); ctx.lineTo(hB.x, hB.y); ctx.lineTo(-45, hB.y); ctx.lineTo(-45, -40); ctx.closePath();
      ctx.clip('evenodd');
      drawLeg(ctx, L, near, c, near ? inBody : null);
      ctx.restore();
    };
    const m = B.at(.5), neck = B.pts.map(p => add(p, mul(norm(sub(m, p)), 1.6))), inBody = cx => spline(cx, neck, true);
    if (legs.hf) thigh(hindLeg(hpF, legs.hf), false);
    if (legs.ff) drawLeg(ctx, frontLeg(shF, legs.ff), false, c);
    // kuyruk omurganın devamı: sağrının üstünden çıkar, sırt çizgisi kuyruğun üst kenarına akar (üstünde çıkıntı kalmaz)
    const tail = f.tail && !f.tailFront ? Object.assign({}, f.tail, { base: B.at(-.22, B.back * .66) }) : f.tail;
    drawBody(ctx, f, c);
    // yakın bacaklar ve baş gövdeye dikişsiz bağlanır: gövdenin içine düşen yerde temas gölgesi çizilmez
    if (tail && !f.tailFront) drawTail(ctx, tail, c, inBody);
    if (f.haunch) drawHaunch(ctx, f.haunch, c, inBody);
    else if (legs.hn) thigh(hindLeg(hp, legs.hn), true);
    if (f.itchLeg) drawLeg(ctx, Object.assign(hindLeg(f.itchLeg.root, f.itchLeg.paw), { sitting: true }), true, c);   // kulak arkasını kaşıyan yakın arka bacak
    // oturunca kuyruk kalçanın önünden yere iner ve patilerin arkasından dolanır: yakın ön pati kuyruğun üstüne basar
    if (f.tail && f.tailFront) drawTail(ctx, f.tail, c);
    if (legs.fn && !f.frontOverHead) drawLeg(ctx, Object.assign(frontLeg(sh, legs.fn), { sitting: !!f.haunch }), true, c, inBody);
    drawHead(ctx, f.head, c, inBody);
    if (legs.fn && f.frontOverHead) drawLeg(ctx, frontLeg(sh, legs.fn), true, c);
  }
  ctx.restore();
  if (f.box) box(ctx, f.box, true);
  if (f.toy) toy(ctx, f.toy);
  if (f.heart) heart(ctx, f.heart.x, f.heart.y, f.heart.s, f.heart.a, c);
  if (f.zees) f.zees.forEach(z => zee(ctx, z.x, z.y, z.s, z.a, c));
  if (f.dirt) f.dirt.forEach(d => { ctx.globalAlpha = d.a; ctx.beginPath(); ctx.ellipse(d.x, d.y, d.r * 1.2, d.r, 0, 0, 2 * Math.PI); ctx.fillStyle = c.far; ctx.fill(); });
  ctx.globalAlpha = 1;
}

// Su kabı: krem seramik kase, içinde su ve halka dalgalar; b = {x, y (taban), ripple 0..1}
function bowl(ctx, b) {
  ctx.save(); ctx.translate(b.x, b.y);
  ctx.beginPath(); ctx.moveTo(-9.5, -7.1); ctx.quadraticCurveTo(-8.6, -.4, -5, 0); ctx.lineTo(5, 0); ctx.quadraticCurveTo(8.6, -.4, 9.5, -7.1); ctx.closePath();
  ctx.fillStyle = '#ece4d6'; ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, -7.1, 9.5, 2.4, 0, 0, 2 * Math.PI); ctx.fillStyle = '#d9cfbd'; ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, -6.8, 7.6, 1.7, 0, 0, 2 * Math.PI); ctx.fillStyle = '#8fa3bb'; ctx.fill();
  if (b.ripple) { ctx.beginPath(); ctx.ellipse(b.rx || 0, -6.8, 1.2 + b.ripple * 3.2, .5 + b.ripple * .8, 0, 0, 2 * Math.PI); ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = .7; ctx.stroke(); }
  ctx.restore();
}

// Eşyalar: karton kutu, çiçek, yumak. Renkleri palete yalnız o karede eşya varsa girer (kürk rengi eşyaya kaymasın)
const PROP = { box: '#c8955c', boxDark: '#93683c', boxIn: '#5c3e22', petal: '#ef7fa0', petalDark: '#c4527a', stem: '#5fa052', center: '#f4cf55', ball: '#5b8fd6', ballDark: '#36609e' };
// Karton kutu (yandan, ağzı açık): front false arka duvar ve kapaklar (kediden önce), true ön yüz (kediden sonra).
// b = {x, y (taban), w, h, s (belirirken büyüme 0..1)}
function box(ctx, b, front) {
  if (!b.s) return;
  ctx.save(); ctx.translate(b.x, b.y); ctx.scale(b.s, b.s);
  const w = b.w / 2, h = b.h;
  if (!front) {
    ctx.beginPath(); ctx.moveTo(-w, -h); ctx.lineTo(-w - 5, -h - 6); ctx.lineTo(-w + 3, -h - 7); ctx.lineTo(-w + 6, -h); ctx.closePath(); ctx.fillStyle = PROP.boxDark; ctx.fill();
    ctx.beginPath(); ctx.moveTo(w, -h); ctx.lineTo(w + 5, -h - 6); ctx.lineTo(w - 3, -h - 7); ctx.lineTo(w - 6, -h); ctx.closePath(); ctx.fillStyle = PROP.boxDark; ctx.fill();
    ctx.fillStyle = PROP.boxIn; ctx.fillRect(-w + 1, -h - 2, b.w - 2, 4);
  } else {
    ctx.fillStyle = PROP.box; ctx.fillRect(-w, -h, b.w, h);
    ctx.fillStyle = PROP.boxDark; ctx.fillRect(-w, -h, b.w, 1.6); ctx.fillRect(w - 3, -h, 3, h);
    ctx.fillStyle = PROP.center; ctx.globalAlpha = .5; ctx.fillRect(-3, -h, 6, h * .45); ctx.globalAlpha = 1;   // bant
  }
  ctx.restore();
}
// Ağızda ya da yerde eşya: t = {x, y, rot, kind: 'flower' | 'ball'}; çiçekte (x, y) sapın tutulduğu yer
function toy(ctx, t) {
  ctx.save(); ctx.translate(t.x, t.y); ctx.rotate(t.rot || 0);
  if (t.kind === 'ball') {
    ctx.beginPath(); ctx.arc(0, -3, 3.4, 0, 2 * Math.PI); ctx.fillStyle = PROP.ball; ctx.fill();
    ctx.strokeStyle = PROP.ballDark; ctx.lineWidth = .9; ctx.beginPath(); ctx.arc(-1.5, -4.5, 3, .2, 1.6); ctx.stroke(); ctx.beginPath(); ctx.arc(1.8, -1.2, 2.6, 3.3, 4.6); ctx.stroke();
  } else {
    ctx.strokeStyle = PROP.stem; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(-3, 0); ctx.quadraticCurveTo(3, -1, 8, -3); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(3, -2.4, 2, 1, -.5, 0, 2 * Math.PI); ctx.fillStyle = PROP.stem; ctx.fill();
    for (let i = 0; i < 5; i++) { const a = i / 5 * 2 * Math.PI; ctx.beginPath(); ctx.ellipse(10 + Math.cos(a) * 2.4, -4 + Math.sin(a) * 2.4, 2.2, 1.6, a, 0, 2 * Math.PI); ctx.fillStyle = i % 2 ? PROP.petalDark : PROP.petal; ctx.fill(); }
    ctx.beginPath(); ctx.arc(10, -4, 1.4, 0, 2 * Math.PI); ctx.fillStyle = PROP.center; ctx.fill();
  }
  ctx.restore();
}

// Otururken yakın arka bacak: iri uyluk ve yerde yatan ayak
function drawHaunch(ctx, h, c, except = null) {
  const ls = .35 + .65 * BR.leg;
  const build = o => {
    ctx.moveTo(h.x + h.rx * BR.body + o, h.y); ctx.ellipse(h.x, h.y, h.rx * BR.body + o, h.ry * BR.body + o, h.rot || 0, 0, 2 * Math.PI);
    capsule(ctx, P(h.x + 3, h.y + h.ry * BR.body - 4), 3.8 * ls + o, h.foot, 3 * ls + o);
    ctx.moveTo(h.foot.x + 1.6 + 3.9 * ls + o, h.foot.y - 1.6); ctx.ellipse(h.foot.x + 1.6, h.foot.y - 1.6, 3.9 * ls + o, 2.4 * ls + o, 0, 0, 2 * Math.PI);
  };
  // uyluk gövdeyle tek parça: kontur yok, biçimini yalnız siluet ve ışık verir (oturan kedide kalça belirgin çizgiyle ayrılmaz)
  solid(ctx, build, c.fur, c, 0);
  ctx.save(); ctx.beginPath(); build(0); ctx.clip();
  if (TABBY()) for (let i = 0; i < 2; i++) {
    const a = -2.1 + i * .6;
    stripe(ctx, P(h.x + Math.cos(a) * (h.rx + 2), h.y + Math.sin(a) * (h.ry + 2)), P(h.x + Math.cos(a) * 5, h.y + Math.sin(a) * 5 + 2), 1.1, 1.5, c, .3);
  }
  if (SPOTS()) for (const [dx, dy] of [[-4, -3], [2, 2]]) rosette(ctx, P(h.x + dx, h.y + dy), -.3, c, .85);
  if (BR.pattern === 'skin') {
    stripe(ctx, P(h.x - 3, h.y - 3), P(h.x + 2, h.y + 3), .7, -1.0, c, .38);
  }
  // ayak: Siyam'da koyu, smokinde ve Ragdoll'da beyaz
  const foot = BR.mitted || BR.pattern === 'tuxedo' || BR.mk && BR.mk.hind ? c.cream : BR.pattern === 'point' ? c.point : null;
  if (BR.mk && BR.mk.hw) { const full = BR.mk.hw > 1; ctx.beginPath(); blob(ctx, h.x + 1, h.y + (full ? 0 : h.ry * BR.body * .72), h.rx * BR.body * (full ? 1.5 : 1.1), h.ry * BR.body * (full ? 1.5 : .5), 0, 31); ctx.fillStyle = c.cream; ctx.fill(); }
  if (foot) { const g = ctx.createLinearGradient(h.x + 3, h.y, h.foot.x, h.foot.y); g.addColorStop(0, fade(foot)); g.addColorStop(.55, foot); g.addColorStop(1, foot); ctx.fillStyle = g; ctx.fillRect(-50, -50, 200, 200); }
  ctx.restore();
}

// Kıvrılıp uyuyan kedi: somun gövde, patilere dayanmış baş, önden dolanan kuyruk
function drawCurl(ctx, f, c) {
  const fl = BR.fluff || (LONG() ? 1.1 : 0);
  const b = Object.assign({}, f.curl, { ry: f.curl.ry * BR.body + fl * .9 }), m = P(b.x, b.y + 2);
  const bx = lerp(1, BR.body, .42), sx = dx => b.x + dx * bx;
  const pts = [P(sx(-29.5), b.y + 4), P(sx(-27), b.y - b.ry * .45), P(sx(-19), b.y - b.ry + .5), P(sx(-6), b.y - b.ry - 1.5), P(sx(10), b.y - b.ry), P(sx(24), b.y - 4.5), P(sx(26), b.y + 8), P(b.x, b.y + 11.8), P(sx(-21), b.y + 11.5)];
  if (f.curl.loaf) { pts[4] = P(sx(12), b.y - b.ry - 2.5); pts[5] = P(sx(25.5), b.y - b.ry * .55); }   // somun: omuz sırttan yüksek, göğüs öne dolgun
  const build = o => spline(ctx, o ? pts.map(p => add(p, mul(norm(sub(p, m)), o))) : pts, true);
  solid(ctx, build, c.fur, c);
  ctx.save(); ctx.beginPath(); build(0); ctx.clip();
  if (TABBY()) for (let i = 0; i < 7; i++) { const x = b.x - 22 + i * 7.5, k = (i - 3) * .16; stripe(ctx, P(x - 2 + k * 6, b.y - b.ry - 2), P(x + 3 - k * 10, b.y + 3 + (i % 2) * 2), 1.5, -2 + (i % 2), c, .45); }
  if (SPOTS()) for (let i = 0; i < 6; i++) rosette(ctx, P(b.x - 20 + i * 8, b.y - b.ry * .45 + (i % 2) * 5), (i % 3 - 1) * .3, c);
  if (BR.pattern === 'ticked') { const g = ctx.createLinearGradient(0, b.y - b.ry, 0, b.y + 6); g.addColorStop(0, c.stripe); g.addColorStop(1, fade(c.stripe)); ctx.globalAlpha = .42; ctx.fillStyle = g; ctx.fillRect(b.x - 40, b.y - 30, 80, 40); ctx.globalAlpha = 1; }
  if (BR.pattern === 'point') { const g = ctx.createLinearGradient(0, b.y - b.ry, 0, b.y + 6); g.addColorStop(0, c.point); g.addColorStop(1, fade(c.point)); ctx.globalAlpha = .22; ctx.fillStyle = g; ctx.fillRect(b.x - 40, b.y - 30, 80, 40); ctx.globalAlpha = 1; }
  if (BR.pattern === 'skin') for (const dx of [6, 13]) stripe(ctx, P(sx(dx), b.y - b.ry + 2), P(sx(dx + 1.5), b.y + 3), .8, -1.3, c, .45);
  if (BR.mk) {   // yamalar gövde koordinatından kıvrık gövdeye taşınır: t → yatay, h → dikey
    const hh = (b.ry + 11.8) / 24, at = (t, h) => P(sx(-24 + (t + .3) * 31), b.y + 11 - (h + 11) * hh);
    (BR.mk.bl || []).forEach(([t, h, rx, ry, rot, k], i) => { const p = at(t, h * BR.body); ctx.beginPath(); blob(ctx, p.x, p.y, rx * bx, ry * hh, rot * .5, i + 3, k === 'p' ? .26 : .13); ctx.fillStyle = mkCol(k, c); ctx.fill(); });
    if (BR.mk.under) { const u = BR.mk.under, tops = u.map(([t, g], i) => at(t, -9.5 + g * .9 + (hash(i, 7) - .5) * 1.4)), bots = u.map(([t]) => at(t, -16)).reverse(); ctx.beginPath(); spline(ctx, [...tops, ...bots], true); ctx.fillStyle = c.cream; ctx.fill(); }
  }
  if (!BR.solidBelly) { ctx.beginPath(); ctx.ellipse(b.x + 3, b.y + 11, 22 * bx, 4, 0, 0, 2 * Math.PI); ctx.fillStyle = c.cream; ctx.globalAlpha = BR.pattern === 'skin' ? .4 : .7; ctx.fill(); ctx.globalAlpha = 1; }
  ctx.restore();
  // kuyruk gövdenin önünden dolanır (kenarda yatarken aşağı sarkar); sarkan ön pati gövdenin önünden iner
  if (f.hang) { drawTail(ctx, Object.assign({ base: P(sx(-22), b.y + 6) }, f.hang.tail), c); drawLeg(ctx, frontLeg(P(sx(18), b.y + 1), f.hang.paw), true, c); }
  else drawTail(ctx, { base: P(sx(-24), b.y + 7), seg: 6.5, angles: [.25, .05, 0, -.02, -.05, -.15, -.35], ground: true }, c);
  // çenenin altında ön patiler
  const paw = BR.mitted || BR.pattern === 'tuxedo' || BR.mk && BR.mk.fore ? c.cream : BR.pattern === 'point' ? c.point : null, ps = .55 + .45 * BR.leg;
  if (!f.curl.loaf) for (const dx of [5, 0]) solid(ctx, o => { ctx.moveTo(b.x + 22 + dx + 4.5 * ps + o, b.y + 9); ctx.ellipse(b.x + 22 + dx, b.y + 9, 4.5 * ps + o, 2.7 * ps + o, 0, 0, 2 * Math.PI); }, paw || (dx ? c.far : c.fur), c);
  drawHead(ctx, f.head, c);
}

// ---- Pozlar: her animasyon t∈[0,1) için iskelet döndürür ----

const fp = (x, y, f = 0, up = 0) => Object.assign(P(x, y), { f, up });
const TAIL = [-2.6, -2.2, -1.85, -1.6, -1.35, -.95, -.6];
const tailWave = (t, amp, base = TAIL) => base.map((v, i) => v + Math.sin(t * 2 * Math.PI - i * .6) * amp * (i + 1) / base.length);

function standBase(o) {
  return Object.assign({
    hip: P(33, 63), sho: P(58, 62),
    head: { x: 70, y: 49, rot: 0, eye: 'open' },
    paws: { hn: fp(37, GROUND), hf: fp(31, GROUND), fn: fp(61, GROUND), ff: fp(56, GROUND) },
    tail: { base: P(23, 60), seg: 6.5, angles: TAIL },
  }, o);
}

// Yürüme: dört bacak çeyrek faz arayla; basış süresi adımın %62'si, havadaki pati yumuşak bükülür
const WALK_STRIDE = 20, DUTY = .62, TRAIL_STRIDE = 12;
const mixP = (a, b, k) => fp(lerp(a.x, b.x, k), lerp(a.y, b.y, k), lerp(a.f, b.f, k), lerp(a.up, b.up, k));
function gait(t, phase, x, stride = WALK_STRIDE, lift = 4.0) {
  const u = (t + phase) % 1;
  if (u < DUTY) return fp(x + stride / 2 - stride * (u / DUTY), GROUND);
  const s = (u - DUTY) / (1 - DUTY);
  return fp(x - stride / 2 + stride * ease(s), GROUND - Math.sin(s * Math.PI) * lift, Math.sin(s * Math.PI) * .68);
}

const POSES = {
  stand(t) {
    const blink = t > .82 && t < .9, br = Math.sin(t * 2 * Math.PI), tw = t > .35 && t < .48 ? Math.sin((t - .35) / .13 * Math.PI) * .28 : 0;
    return standBase({ hip: P(33, 63 + br * .25), sho: P(58, 62 - br * .45), arch: br * .5,
      head: { x: 70, y: 49 - br * .25, rot: Math.sin(t * 2 * Math.PI) * .03, eye: blink ? 'closed' : 'open', earTwitch: tw },
      tail: { base: P(23, 60 + br * .25), seg: 6.5, angles: tailWave(t, .22) } });
  },
  walk(t) {
    const w = t * 4 * Math.PI, bob = Math.sin(w) * .65;
    return standBase({
      hip: P(33 + Math.sin(t * 2 * Math.PI) * .5, 63 + bob * .9), sho: P(58, 62 - bob * .55), arch: .6,
      head: { x: 70.5, y: 49.3 - bob * .25, rot: Math.sin(w) * .022, eye: 'open' },
      paws: { hn: gait(t, 0, 37), fn: gait(t, .73, 61), hf: gait(t, .5, 32), ff: gait(t, .23, 56) },
      tail: { base: P(23, 60 + bob * .9), seg: 6.5, angles: tailWave(t, .32) },
    });
  },
  run(t) {
    // dörtnal (kedilerin döner dörtnalı): uzanmış uçuş → ön patiler sırayla basar → sırt kamburlaşır, arka bacaklar ön
    // bacakların yanına gelir (toplanmış uçuş) → arka patiler sırayla basıp iter → yeniden uzanır
    // [kalça, omuz, kambur, yakın arka, uzak arka, yakın ön, uzak ön]; pati: [x, y, bükülme, dönüş]
    const K = [
      [P(30, 59), P(62, 58), -2.2, [13, 80, .2, .9], [17, 82, .3, .8], [82, 78, .2, -.9], [78.5, 80, .3, -.8]],
      [P(31, 61), P(64, 63), -1, [18, 81, .5, .5], [22, 83, .6, .4], [77, 88, 0, 0], [74, 84, .4, -.4]],
      [P(33, 62), P(62, 63), 1.2, [29, 78, 1, 0], [33, 80, 1, 0], [67.6, 88, 0, 0], [70.5, 88, 0, 0]],
      [P(36, 61), P(59, 62), 3.0, [44, 82, .5, -.3], [40, 80, .6, -.2], [58, 86, .4, .4], [61.1, 88, 0, 0]],
      [P(37, 61), P(59, 60), 3.0, [46, 88, 0, 0], [42, 85, .4, 0], [55, 80, .75, .5], [59, 82, .75, .4]],
      [P(35, 62), P(60, 59), 1.2, [36.6, 88, 0, 0], [46, 88, 0, 0], [68, 79, .7, -.4], [64, 81, .8, -.3]],
      [P(32, 62), P(61, 58), -1.2, [27.2, 88, 0, 0], [36.6, 88, 0, 0], [78, 78, .4, -.8], [74.5, 80, .5, -.7]],
      [P(30, 60), P(62, 57), -2.2, [18, 84, .3, .7], [22, 86, .3, .6], [82, 77, .2, -.9], [78.5, 79, .3, -.8]],
    ];
    const k = K[Math.round(t * 8) % 8], hip = add(k[0], P(1.5, 0)), sho = add(k[1], P(1.5, 0)), arch = k[2];
    const q = a => fp(a[0] + 1.5, a[1], a[2], a[3]), [hn, hf, fn, ff] = k.slice(3);
    const w = Math.sin(t * 2 * Math.PI) * .12;
    return {
      hip, sho, arch,
      head: { x: sho.x + 12, y: sho.y - 9.5, rot: .14, eye: 'open' },   // koşarken baş öne uzanır, alçakta
      paws: { hn: q(hn), hf: q(hf), fn: q(fn), ff: q(ff) },
      // kuyruk arkaya uzanır, ucu hafif yukarı kıvrılır
      tail: { base: add(hip, P(-6, -3)), seg: 4, angles: [3.3 + w, 3.5 + w, 3.7, 3.95 - w, 4.15 - w], liftShort: true },
    };
  },
  sit(t) {
    const blink = t > .7 && t < .78, flick = Math.sin(t * 2 * Math.PI) * .4, br = Math.sin(t * 2 * Math.PI), tw = t > .22 && t < .34 ? Math.sin((t - .22) / .12 * Math.PI) * .26 : 0;
    return {
      hip: P(39, 75), sho: P(53, 56 - br * .45),
      shoJoint: P(52, 63.5 - br * .2), hipJoint: P(40, 79),
      head: { x: 59, y: 41 - br * .3, rot: Math.sin(t * 2 * Math.PI) * .03, eye: blink ? 'closed' : 'open', earTwitch: tw },
      paws: { ff: fp(61, GROUND), fn: fp(57.5, GROUND) },
      haunch: { x: 40, y: 76.5, rx: 14, ry: 11.6, rot: -.35, foot: P(51, 86.5) },
      tail: { base: P(28, 79), seg: 5.8, angles: [1.85, .5, .05, 0, -.05, -.15 + flick * .3, -.45 + flick], ground: true },   // kalçanın arkasından yere iner, önde patilere dolanır
      tailFront: true,
    };
  },
  groom(t) {
    // oturup ön patiyi yalar: pati ağza uzanır, dirsek doğal bükülü, yüz kapanmaz
    const k = Math.sin(t * 4 * Math.PI), f = POSES.sit(0);
    f.head = { x: 59.5, y: 44 + k * 1.0, rot: .32 + k * .08, eye: 'closed', tongue: k > 0 };
    f.paws = { ff: fp(61, GROUND), fn: fp(68.5, 55.5 + k * 1.2, .6, -.95) };
    f.frontOverHead = true;
    return f;
  },
  stretch(t) {
    // ayakta → öne gerinme → bekle → ayakta (tek sefer). Gerçek kedi gibi: ön kollar dirseğe kadar yerde ileri uzanır,
    // göğüs alçalır, kalça ve kuyruk yukarıda kalır; baş patilerin üstünde, burun hafif yukarı, gözler kısık
    const k = t < .3 ? ease(t / .3) : t < .75 ? 1 : 1 - ease((t - .75) / .25);
    return standBase({
      hip: P(34, lerp(63, 59.5, k)), sho: P(lerp(58, 62, k), lerp(62, 76, k)), arch: lerp(0, -4, k),
      head: { x: lerp(70, 77, k), y: lerp(49, 63, k), rot: lerp(0, -.1, k), eye: k > .5 ? 'closed' : 'open' },
      paws: { hn: fp(37, GROUND), hf: fp(lerp(31, 34, k), GROUND), fn: fp(lerp(61, 81, k), GROUND), ff: fp(lerp(56, 77.5, k), GROUND) },
      tail: { base: P(23, lerp(60, 55, k)), seg: 6.5, angles: TAIL.map(a => a + k * .5) },
    });
  },
  sleep(t) {
    const br = Math.sin(t * 2 * Math.PI);
    const zees = [0, 1, 2].map(i => { const u = (t + i / 3) % 1; return { x: 74 + u * 10, y: 60 - u * 30, s: .55 + u * .6, a: Math.min(1, (1 - u) * 2.2) }; });
    return { curl: { x: 44, y: 76 + br * .2, ry: 13.6 + br * .5 }, head: { x: 65, y: 74 - br * .3, rot: .3, eye: 'closed' }, zees };
  },
  purr(t) {
    const f = POSES.sit(.3);
    f.head.eye = 'happy';
    f.head.rot = Math.sin(t * 4 * Math.PI) * .06 - .06;
    const hs = t < .72 ? 1 + t * .28 : Math.max(0, 1.2 * (1 - (t - .72) / .28));
    if (hs > .22) f.heart = { x: 72 + Math.sin(t * 6) * 2, y: 26 - t * 14, s: hs, a: 1 };
    return f;
  },
  held(t) {
    // ensesinden tutulmuş: gövde doğal sarkar; omuz eklemi gövdeye oturur, ön bacaklar gevşekçe aşağı (hafif öne) sarkar
    // ve iki pati de her karede net görünür; arka bacaklar ve kuyruk gevşek sallanır.
    const d = (Math.round(t * 9) - 4) / 4, a = d * (d > 0 ? .22 : .34),
      sho = P(45, 46.5), hip = P(45.5 - d * 1.1, 63.5);
    const sw = (p, j, ang, f, up) => { const q = add(j, rot(sub(p, j), ang)); return fp(q.x, q.y, f, up); };
    const af = Math.min(.14, a * .55);
    return {
      hip: P(43 - d * 1.1, 63), sho: P(46, 39), arch: 3.6, bodyScale: .88,
      shoJoint: sho, hipJoint: hip,
      head: { x: 54, y: 26.5, rot: .22 - a * .06, eye: 'wide', ears: 'held' },
      paws: { ff: sw(P(59, 67), sho, af, .3, .1), fn: sw(P(55, 70), sho, af * 1.1, .3, .15), hf: sw(P(49, 83.5), hip, a * .85, .4, -.3), hn: sw(P(54, 85.5), hip, a * 1.05, .28, -.18) },
      tail: { base: P(35 - d * 1.1, 68), seg: 3.9, angles: [2.15, 2.0, 1.85, 1.65, 1.45, 1.25].map((v, i) => v + a * [.3, .55, .85, 1.15, 1.45, 1.75][i]) },
    };
  },
  fall(t) {
    const k = Math.sin(t * 2 * Math.PI);
    return {
      // düşerken bacaklar inişe hazır aşağı uzanır, sırt hafif kamburdur, kuyruk dengede yukarıda
      // inişe hazırlık: ön bacaklar öne-aşağı, arka bacaklar geriye-aşağı uzanıp açılır, patiler yere dönük; baş inilecek yere bakar
      hip: P(34, 55), sho: P(59, 54), arch: 2.5,
      head: { x: 70, y: 43.5, rot: .2, eye: 'wide' },
      paws: { hn: fp(29 + k * .4, 81, .05, .3), hf: fp(23.5 + k * .4, 79, .1, .4), fn: fp(66.5 - k * .4, 79.5, .05, -.3), ff: fp(71 - k * .4, 77.5, .1, -.4) },
      tail: { base: P(23, 49), seg: 6.5, angles: [-2.7, -2.4, -2.1, -1.8, -1.5, -1.2].map(a => a + k * .1) },
    };
  },
  land(t) {
    // inişte çömelme, sonra doğrulma
    const k = 1 - ease(t);
    return standBase({
      hip: P(33, 63 + 8 * k), sho: P(58, 62 + 10 * k), arch: -1.5 * k,   // darbeyi önce ön bacaklar emer: göğüs daha derin çöker
      head: { x: 70, y: 49 + 9.5 * k, rot: .12 * k, eye: k > .6 ? 'closed' : 'open' },
      paws: { hn: fp(39, GROUND), hf: fp(33, GROUND), fn: fp(62, GROUND), ff: fp(57, GROUND) },
    });
  },
  // İmlece bakar: oturur, başını kaldırır, kuyruk ucu seğirir
  watch(t) {
    const f = POSES.sit(0), k = Math.sin(t * 2 * Math.PI), flick = Math.sin(t * 4 * Math.PI) * .6;
    f.head = { x: 60, y: 40, rot: -.32 + k * .05, eye: 'wide', earTwitch: t > .5 && t < .65 ? Math.sin((t - .5) / .15 * Math.PI) * .22 : 0 };
    f.tail.angles = [1.85, .5, .05, 0, -.05, -.15 + flick * .4, -.45 + flick];
    return f;
  },
  // Kenardan aşağı bakar: ön patiler kenarda (konum noktası), baş boşluğa uzanır
  peek(t) {
    const k = Math.sin(t * 2 * Math.PI);
    return {
      hip: P(24, 62), sho: P(47, 68), arch: .5,
      head: { x: 60 + k, y: 71, rot: .75 + k * .06, eye: 'open' },
      paws: { hn: fp(28, GROUND), hf: fp(22, GROUND), fn: fp(50, GROUND), ff: fp(46, GROUND) },
      tail: { base: P(18, 58), seg: 6, angles: tailWave(t, .25, [-2.2, -1.9, -1.65, -1.45, -1.25, -.9, -.6]) },
    };
  },
  // Pusu: çömelir, gövde yere yakın, baş alçakta ileri bakar; kalçayı sağa sola (yandan: aşağı yukarı) sallar, arka
  // patiler sırayla basar, kuyruk ucu seğirir; sonunda yaylanır. Sıçrayışı ana program yapar (atlama + iniş).
  pounce(t) {
    const down = ease(Math.min(1, t / .22)), wig = t > .25 && t < .85 ? Math.sin((t - .25) * 2 * Math.PI * 5) : 0, coil = t > .85 ? ease((t - .85) / .15) : 0;
    const hy = lerp(63, 70, down) - coil * 2.5, sy = lerp(62, 74, down) - coil, X = lerp(0, 1.4, down);
    const tw = Math.sin(t * 40) * down;   // kuyruk ucu seğirir
    return {
      hip: P(33 + X + wig * .9, hy - Math.abs(wig) * 1.2), sho: P(lerp(58, 59, down) + X, sy), arch: lerp(0, -1.2, down),
      head: { x: lerp(70, 73, down) + X, y: lerp(49, 63, down) - coil, rot: lerp(0, -.08, down), eye: down > .4 ? 'dilated' : 'wide' },
      paws: { hn: fp(37 + X, GROUND - Math.max(0, wig) * 2.5, Math.max(0, wig) * .5), hf: fp(31 + X, GROUND - Math.max(0, -wig) * 2.5, Math.max(0, -wig) * .5), fn: fp(lerp(61, 66, down) + X, GROUND), ff: fp(lerp(56, 62, down) + X, GROUND) },
      // kuyruk alçakta geriye uzanır
      tail: { base: P(23 + X + wig * .9, lerp(60, 67, down)), seg: lerp(6.5, 2.9, Math.min(1, down * 1.6)), angles: [2.5, 2.6, 2.75, 2.95, 3.1 + tw * .3, 3.3 + tw * .6, 3.5 + tw * .8].map((a, i) => lerp(TAIL[i] + (TAIL[i] < 0 ? 2 * Math.PI : 0), a, down)) },
    };
  },
  // Yoğurma: oturur, ön patilerle sırayla bastırır; gözler mutlulukla kısık, baş hafifçe iner kalkar
  knead(t) {
    const f = POSES.sit(.3), k = Math.sin(t * 2 * Math.PI);
    f.head = { x: 59, y: 41.5 + Math.abs(k) * .6, rot: .05, eye: 'happy' };
    f.paws = { ff: fp(61 + Math.max(0, -k) * 2, GROUND - Math.max(0, -k) * 6, Math.max(0, -k) * .7, -Math.max(0, -k) * .3), fn: fp(57.5 + Math.max(0, k) * 2, GROUND - Math.max(0, k) * 6, Math.max(0, k) * .7, -Math.max(0, k) * .3) };
    return f;
  },
  // Esneme: baş kalkar, ağız kocaman açılır, gözler kapanır; ağız kapanınca dudaklarını yalar
  yawn(t) {
    const f = POSES.sit(.3), up = t < .2 ? ease(t / .2) : t < .62 ? 1 : t < .76 ? 1 - ease((t - .62) / .14) : 0, lick = t > .78 && t < .95;
    f.head = { x: 59, y: 41 - up * 1.5, rot: -up * .3, eye: up > .3 ? 'closed' : lick ? 'happy' : 'open', mouth: up, tongue: lick };
    return f;
  },
  // Kuyruk kovalama: gövde kıvrılır, baş geriye kuyruğa döner, ön pati kuyruğa uzanır, sıçrar; baş ile kuyruk ucu ayrık
  tailchase(t) {
    const k = Math.sin(t * 2 * Math.PI), hop = Math.abs(k) * 3;
    return {
      hip: P(37, 64 - hop), sho: P(53, 62 - hop * .6), arch: 1.5, bodyScale: .9,
      head: { x: 55, y: 47 - hop * .7, rot: .12, eye: 'wide', flip: true },
      paws: { hn: fp(40, GROUND - hop * .5), hf: fp(34, GROUND - hop * .3), fn: fp(48 - k * 3.5, 75 - hop, .65, .55), ff: fp(59, GROUND - hop * .4) },
      // kuyruk sırtın üstünden arkada kavis yapar; başla çakışmaz
      tail: { base: P(25, 61 - hop), seg: 5.0, angles: [-2.35, -1.95, -1.5, -1.05, -.55 + k * .35, -.05 + k * .5] },
    };
  },
  // Ekrana çizik: oturur, yakın ön patiyi kaldırır, pençeleri açık hızla aşağı çeker (ekranda üç çizik kalır), patiyi indirir
  scratch(t) {
    const f = POSES.sit(0), hi = fp(71, 51, .6, -1.15), lo = fp(73, 75, .3, -.35), g = fp(57.5, GROUND);
    const mixP = (a, b, k) => fp(lerp(a.x, b.x, k), lerp(a.y, b.y, k), lerp(a.f, b.f, k), lerp(a.up, b.up, k));
    const paw = t < .42 ? mixP(g, hi, ease(t / .42)) : t < .55 ? mixP(hi, lo, (t - .42) / .13) : mixP(lo, g, ease((t - .55) / .45));
    f.head = { x: 60, y: 40.5, rot: t > .3 && t < .6 ? -.12 : -.05, eye: t > .4 && t < .58 ? 'happy' : 'wide' };
    f.paws = { ff: fp(61, GROUND), fn: paw };
    return f;
  },
  // Cama vurma: oturur, yakın ön patiyi kaldırıp cama üç kez hafifçe vurur (her vuruşta buğulu pati izi), patiyi indirir
  tap(t) {
    const f = POSES.sit(0), g = fp(57.5, GROUND), rest = fp(67, 67, .55, -.65), hit = fp(74, 59, .3, -.95);
    const mixP = (a, b, k) => fp(lerp(a.x, b.x, k), lerp(a.y, b.y, k), lerp(a.f, b.f, k), lerp(a.up, b.up, k));
    const paw = t < .18 ? mixP(g, rest, ease(t / .18)) : t < .78 ? mixP(rest, hit, Math.sin(((t - .18) / .2 % 1) * Math.PI) ** 1.5) : mixP(rest, g, ease((t - .78) / .22));
    f.head = { x: 60, y: 40.5, rot: -.14, eye: 'wide' };
    f.paws = { ff: fp(61, GROUND), fn: paw };
    return f;
  },
  // Camı buğulama: oturur, burnunu cama uzatır, iki kez soluk verir (burnunun önünde buğu kalır), sonra geri çekilir
  sniff(t) {
    const f = POSES.sit(0), k = t < .2 ? ease(t / .2) : t < .8 ? 1 : 1 - ease((t - .8) / .2), br = Math.max(0, Math.sin((t - .2) / .6 * 2 * Math.PI * 2)) * (t > .2 && t < .8 ? 1 : 0);
    f.sho = P(53 + k * 2, 56 + k * .5);
    f.head = { x: 59 + k * 6, y: 41 + k * 1.5, rot: k * .1, eye: k > .5 ? 'happy' : 'open', mouth: br * .12 };
    return f;
  },
  // Tıslama (sarsılınca): yan döner, sırtı kamburlaşır, bacaklar dikleşip toplanır, tüyler ve kuyruk kabarıp dikilir,
  // kulaklar geriye yatar, ağız açık tıslar; hafifçe titrer
  hiss(t) {
    const k = ease(Math.min(1, t / .2)), sh = Math.sin(t * 60) * .35 * k, hs = t > .2 ? Math.min(1, (t - .2) / .1) : 0;
    return {
      // bacaklar parmak ucunda dümdüz (boyun %95-97'si, uzamaz); boy sırtın kamburundan gelir: kalça ve omuz biraz alçalır, omurga yükselir
      hip: P(lerp(33, 36, k) + sh, lerp(63, 65, k)), sho: P(lerp(58, 56, k) + sh, lerp(62, 64, k)), arch: lerp(0, 12.5, k), puff: k > .3,
      head: { x: lerp(70, 66, k) + sh, y: lerp(49, 55, k), rot: lerp(0, .18, k), eye: k > .25 ? 'dilated' : 'wide', ears: k > .3 ? 'flat' : undefined, mouth: hs * (.75 + Math.sin(t * 30) * .08), fangs: hs > .2 },
      paws: { hn: fp(lerp(37, 41, k), GROUND), hf: fp(lerp(31, 36, k), GROUND), fn: fp(lerp(61, 55, k), GROUND), ff: fp(lerp(56, 51, k), GROUND) },
      tail: { base: P(lerp(23, 27, k), lerp(60, 53, k)), seg: lerp(6.5, 5.3, k), angles: [-1.9, -1.75, -1.62, -1.55, -1.5, -1.45, -1.4].map((a, i) => lerp(TAIL[i], a, k) + sh * .05) },
    };
  },
  jump(t) {
    // sıçrama: gövde öne uzanır, arka bacaklar geride iter, ön patiler öne-aşağı uzanır
    const k = Math.sin(t * 2 * Math.PI) * 1.5;
    return {
      hip: P(32, 62), sho: P(58, 54), arch: 1,
      head: { x: 70, y: 44, rot: -.14, eye: 'wide' },
      paws: { hn: fp(18 + k, 80, .25, .65), hf: fp(23 + k, 82, .25, .6), fn: fp(75 - k, 64, .3, -.55), ff: fp(79 - k, 60, .3, -.6) },
      tail: { base: P(25, 59), seg: 4.6, angles: [2.9, 3.3, 3.7, 4.0, 4.3] },
    };
  },
  // ---- Yeni davranışlar ----
  // Ekmek somunu: patiler göğsün altına kıvrılmış, kuyruk gövdeye sarılı, baş dik, gözler yarı kapalı; ara sıra kulak seğirir
  loaf(t) {
    const br = Math.sin(t * 2 * Math.PI), tw = t > .5 && t < .62 ? Math.sin((t - .5) / .12 * Math.PI) * .22 : 0, blink = t > .78 && t < .86;
    return { curl: { x: 44, y: 76 + br * .2, ry: 13.6 + br * .5, loaf: true }, head: { x: 66, y: 57.5 - br * .3, rot: .03, eye: blink ? 'closed' : 'half', earTwitch: tw } };
  },
  // Kulak arkası kaşıma: otururken yakın arka bacak yukarı kalkıp boynu hızlı hızlı kaşır, baş kaşınan yana yatar, gözler kapanır
  itch(t) {
    const a = t < .14 ? ease(t / .14) : t > .86 ? 1 - ease((t - .86) / .14) : 1, sc = a > .95 ? Math.sin(t * 2 * Math.PI * 6) : 0, f = POSES.sit(0);
    f.haunch.foot = P(44, 82);
    const rest = fp(50, 85, 0, 0), up = fp(61 + sc * 1.6 * a, 56 + sc * 1.4 * a, 0, -2.3);
    f.itchLeg = { root: P(49, 71), paw: mixP(rest, up, a) };
    f.head = { x: 59.5, y: 42 + a * 2, rot: a * .2, eye: a > .3 ? 'happy' : 'open', earTwitch: a * (.12 + sc * .1) };
    return f;
  },
  // Silkinme: ayakta bütün gövde hızla sağa sola titrer (baş ve kalça ters yönde), kulaklar çırpınır, kuyruk savrulur; sonunda yatışır
  shake(t) {
    const e = t < .08 ? ease(t / .08) : t > .8 ? 1 - ease((t - .8) / .2) : 1, w = Math.sin(t * 2 * Math.PI * 4 + .6) * e, v = Math.abs(w);
    return standBase({
      hip: P(33 - w * 2.4, 63), sho: P(58 + w * 1.6, 62 + v * .5), arch: v * 1.2,
      head: { x: 70 + w * 3.2, y: 49.5 + v * .8, rot: w * .14, eye: e > .3 ? 'closed' : 'open', earTwitch: v * .3 },
      tail: { base: P(23 - w, 60), seg: 6.5, angles: tailWave(t * 3, .45 * e) },
    });
  },
  // Sırtüstü yuvarlanma: çömelir, gövde uzunlamasına dönerek sırtına yatar (dönerken yassılır), patiler havada sallanır, geri döner
  roll(t) {
    const over = t < .1 ? 0 : t < .28 ? ease((t - .1) / .18) : t < .72 ? 1 : t < .9 ? 1 - ease((t - .72) / .18) : 0, down = t < .1 ? ease(t / .1) : t > .9 ? 1 - ease((t - .9) / .1) : 1;
    const s = Math.cos(over * Math.PI), sg = s < 0 ? -1 : 1, mid = Math.sin(over * Math.PI), dx = 8 * over, wig = over > .98 ? Math.sin(t * 2 * Math.PI * 4.5) : 0, wg2 = over > .98 ? Math.sin(t * 2 * Math.PI * 4.5 + 1.6) : 0;
    const paw = (x, y, b, up) => fp(lerp(x, x + dx, over), lerp(GROUND, y, over), over * b, over * up);
    return standBase({
      flipY: { cy: 70, s: sg * Math.max(.34, Math.abs(s)) },
      hip: P(33 + dx, 63 + down * 2.5 - mid * 2), sho: P(58 + dx, 62 + down * 3 - mid * 2), arch: over * 1.5,
      head: { x: lerp(70, 67 + 8, over), y: lerp(49 + down * 5, 82, over), rot: lerp(0, -.1, over), eye: over > .5 ? 'happy' : 'open' },
      paws: { hn: paw(37 + wig * 2.5, 84 + wig * 2.5, .5, .15), hf: paw(31 + wg2 * 2.5, 83 + wg2 * 2.5, .5, .15), fn: paw(61 + wg2 * 2.5, 84 + wig * 2.4, .6, .3), ff: paw(56 + wig * 2.6, 83 + wg2 * 2.4, .6, .3) },
      tail: { base: P(23 + dx, 60), seg: lerp(6.5, 4.2, over) - mid * 1.2, angles: TAIL.map((a, i) => lerp(a, -3.05 - i * .14, over)) },
    });
  },
  // Yan yatarak uyuma: gövde yerde uzanmış, bacaklar yana uzamış, baş yerde; nefes alır, ara sıra bir pati seğirir (rüya)
  sleepside(t) {
    const br = Math.sin(t * 2 * Math.PI), tw = t > .55 && t < .72 ? Math.sin((t - .55) / .17 * Math.PI * 3) : 0;
    const zees = [0, 1, 2].map(i => { const u = (t + i / 3) % 1; return { x: 76 + u * 10, y: 63 - u * 28, s: .55 + u * .6, a: Math.min(1, (1 - u) * 2.2) }; });
    return {
      hip: P(30, 75.5 - br * .15), sho: P(58, 75 - br * .2), arch: 1.2 + br * .5,
      head: { x: 72, y: 76, rot: .08, eye: 'closed' },
      paws: { hn: fp(19.5, 80.5, 0, -1.3), hf: fp(23, 83.5, 0, -1.4), fn: fp(79 + tw * 1.5, 80.5 + tw * 1.2, 0, -1.4), ff: fp(76, 83.5, 0, -1.3) },
      tail: { base: P(24, 79), seg: 5, angles: [.2, .1, .05, 0, -.05, -.1, -.15].map((a, i) => a + Math.sin(t * 2 * Math.PI - i * .5) * .04), ground: true }, tailFront: true,   // kuyruk karnın önünden yere uzanır
      zees,
    };
  },
  // Yavaş göz kırpma ("kedi öpücüğü"): otururken bakar, gözler yavaşça kapanır, bir an kapalı kalır, yavaşça açılır; baş hafif yatar
  slowblink(t) {
    const f = POSES.sit(0), tilt = Math.sin(t * Math.PI);
    f.head = { x: 59, y: 41, rot: -.05 - tilt * .1, eye: t < .12 ? 'open' : t < .3 ? 'half' : t < .62 ? 'closed' : t < .78 ? 'half' : 'open' };
    return f;
  },
  // Karşılama: kuyruk dik ve uçu titrer, ayaklar yerinde sekerek ritim tutar, baş yukarıda, gözler mutlu; sonunda kalp
  welcome(t) {
    const hop = Math.abs(Math.sin(t * 2 * Math.PI * 3)), q = Math.sin(t * 2 * Math.PI * 9) * .16, e = t < .15 ? ease(t / .15) : t > .85 ? 1 - ease((t - .85) / .15) : 1;
    const f = standBase({
      hip: P(33, 63 - hop * 1.6 * e), sho: P(58, 62 - hop * 1.3 * e),
      head: { x: 70, y: 48.5 - hop * 1.2 * e, rot: -.1 * e, eye: e > .3 ? 'happy' : 'open' },
      paws: { hn: gait(t * 3, 0, 37, 0, 3), fn: gait(t * 3, .73, 61, 0, 3), hf: gait(t * 3, .5, 31, 0, 3), ff: gait(t * 3, .23, 56, 0, 3) },
      tail: { base: P(23, 60 - hop * 1.4 * e), seg: lerp(6.5, 5.4, e), angles: TAIL.map((a, i) => lerp(a, -1.62, e) + q * e * (i / 6) ** 2) },
    });
    const hs = t < .4 ? 0 : t < .75 ? (t - .4) / .35 * 1.2 : Math.max(0, 1.2 * (1 - (t - .75) / .25));
    if (hs > .22) f.heart = { x: 72 + Math.sin(t * 6) * 2, y: 28 - t * 10, s: hs, a: 1 };
    return f;
  },
  // Su içme: ön gövde alçalır, baş kaseye iner, dil suyu yalar (kase dalgalanır); kalça yukarıda, kuyruk rahat
  drink(t) {
    const w = t * 2 * Math.PI * 2, lap = Math.sin(w) > .1, k = Math.abs(Math.sin(w));
    return standBase({
      hip: P(30, 62), sho: P(54, 68), arch: -1.5,
      head: { x: 68, y: 72 + k * .8, rot: .62, eye: 'happy', tongue: lap },
      paws: { hn: fp(34, GROUND), hf: fp(28, GROUND), fn: fp(58, GROUND), ff: fp(52, GROUND) },
      tail: { base: P(20, 59), seg: 6.5, angles: tailWave(t, .12) },
      bowl: { x: 83, y: 88, ripple: lap ? k : 0, rx: -4 },
    });
  },
  // Koku takibi: baş yere inik, burun yerde zikzak çizer (baş sağa sola salınır), yavaş ve dikkatli adımlar
  trail(t) {
    const w = t * 2 * Math.PI, bob = Math.sin(w * 2) * .5;
    return standBase({
      hip: P(33, 63 + bob * .3), sho: P(58, 65 + bob * .3), arch: -.5,
      head: { x: 67 + Math.sin(w) * 2.2, y: 74.5 + Math.sin(w * 2) * 1.1, rot: .74 + Math.sin(w) * .07, eye: 'open' },
      paws: { hn: gait(t, 0, 37, TRAIL_STRIDE, 2.6), fn: gait(t, .73, 61, TRAIL_STRIDE, 2.6), hf: gait(t, .5, 31, TRAIL_STRIDE, 2.6), ff: gait(t, .23, 56, TRAIL_STRIDE, 2.6) },
      tail: { base: P(23, 60), seg: 6.5, angles: tailWave(t, .2, TAIL.map(a => a + .45)) },
    });
  },
  // Kazma: baş yere inik, ön patiler sırayla yeri geriye kazır, toprak geriye savrulur; gövde patilerle birlikte sallanır
  dig(t) {
    const w = t * 2 * Math.PI * 3.5, a = Math.sin(w), b = Math.sin(w + Math.PI), e = t < .1 ? ease(t / .1) : t > .88 ? 1 - ease((t - .88) / .12) : 1;
    const pull = (v, x0) => { const k = (v + 1) / 2; return fp(x0 + 5 - k * 12, GROUND - Math.sin(k * Math.PI) * 7.5 * e, .5, -.4); };
    const dirt = [0, 1, 2, 3, 4].map(i => { const u = (t * 3.5 + i / 5) % 1; return { x: 53 - u * 24, y: 86 - Math.sin(u * Math.PI) * 11, r: .9 + (i % 2) * .5, a: e * Math.min(1, (1 - u) * 2) }; });
    return standBase({
      hip: P(33, 62 - Math.abs(a) * .3), sho: P(58, 65 + Math.abs(a) * .5), arch: -1,
      head: { x: 71, y: 72 + a * .8, rot: .62, eye: 'closed' },
      paws: { hn: fp(37, GROUND), hf: fp(31, GROUND), fn: pull(a, 56), ff: pull(b, 54) },
      tail: { base: P(23, 60), seg: 6.5, angles: tailWave(t, .3) },
      dirt,
    });
  },
  // ---- Etkileşimler (yalnız kedi) ----
  // Eşyayı itme: pencerenin ucunda oturur, sana bakar, patiyi yavaşça uzatıp kenardaki yumağı iter; yumak düşer,
  // aşağı bakar, sonra yine sana bakar. Zemin hücrede 79'da (anchor): düşen yumak aşağıda görünsün diye
  knock(t) {
    const f = POSES.sit(0), g = fp(57.5, GROUND), reach = fp(70, 80, .55, -.6), push = fp(79, 84.5, .3, -.25);
    const paw = t < .2 ? g : t < .4 ? mixP(g, reach, ease((t - .2) / .2)) : t < .52 ? mixP(reach, push, ease((t - .4) / .12)) : t < .62 ? push : mixP(push, g, ease(Math.min(1, (t - .62) / .2)));
    const slide = t < .44 ? 0 : Math.min(1, (t - .44) / .1), fall = t < .54 ? 0 : (t - .54) / .26;
    const bx = 76 + slide * 7 + fall * 3.5, by = GROUND + 15 * fall * fall;
    const look = t > .55 && t < .82 ? 1 : 0;
    f.head = { x: 60 + look * 2, y: 40.5 + look * 3, rot: look ? .55 : -.08, eye: t > .86 ? 'half' : 'wide', earTwitch: t > .1 && t < .2 ? .2 : 0 };
    f.paws = { ff: fp(61, GROUND), fn: paw };
    if (fall < .76) f.toy = { kind: 'ball', x: bx, y: by, rot: slide * 1.2 + fall * 3 };
    return shift(f, 0, -9);
  },
  // Kenardan sarkma: pencerenin üstünde yüzüstü uzanır, yakın ön pati ve kuyruk kenardan aşağı sarkıp tembelce sallanır
  dangle(t) {
    const w = Math.sin(t * 2 * Math.PI), f = POSES.loaf(t);
    f.head.eye = t > .6 && t < .68 ? 'closed' : 'half';
    f.hang = { paw: fp(73 + w * 2, 103 - Math.abs(w) * .8, .35, .6), tail: { seg: 3.7, angles: [2.3, 2.05, 1.8, 1.55, 1.25, .9, .55].map((a, i) => a + Math.sin(t * 2 * Math.PI - i * .5 + 1) * .09 * (i + 1) / 3) } };
    return shift(f, 0, -18);
  },
  // Kafa sürtme: imlece (ya da köşeye) doğru başını uzatır, yanağını ve alnını üç kez sürter, gözler mutlu; sonunda kalp
  headbump(t) {
    const f = POSES.sit(0), k = Math.sin(t * 3 * 2 * Math.PI), e = t < .12 ? ease(t / .12) : t > .86 ? 1 - ease((t - .86) / .14) : 1;
    f.sho = P(53 + e * 3, 56 - e * 2);
    f.head = { x: 59 + e * (6 + k * 1.6), y: 41 - e * (4 + k * 1.2), rot: -e * (.35 + k * .18), eye: e > .4 ? 'happy' : 'open', earTwitch: e * (.15 + k * .1) };
    f.tail.angles = f.tail.angles.map((a, i) => a - e * (i > 3 ? .3 : 0));
    const hs = t < .55 ? 0 : t < .8 ? (t - .55) / .25 : Math.max(0, 1 - (t - .8) / .2);
    if (hs > .2) f.heart = { x: 76, y: 26 - t * 8, s: hs, a: 1 };
    return f;
  },
  // Göbek tuzağı: sırtüstü yatar, patiler gevşek havada, kuyruk ucu oynar; göbek "dokun bana" der
  belly(t) {
    const w = Math.sin(t * 2 * Math.PI), q = Math.sin(t * 2 * Math.PI * 2);
    return standBase({
      flipY: { cy: 69, s: -1 },
      hip: P(41, 63.5), sho: P(66, 63), arch: 1.5,
      head: { x: 75, y: 82, rot: -.1 + w * .03, eye: t > .7 && t < .78 ? 'closed' : 'half' },
      paws: { hn: fp(45, 84 + w * .8, .5, .15), hf: fp(39, 83 - w * .8, .5, .15), fn: fp(69 + q * .6, 81, .9, .5), ff: fp(64, 80 + q * .6, .9, .5) },
      tail: { base: P(31, 60), seg: 4.2, angles: TAIL.map((a, i) => -3.05 - i * .14 + (i > 4 ? w * .25 : 0)) },
    });
  },
  // ... ve yakalama: ön patilerle (imleci) kucaklar, arka ayaklarla hızlı hızlı tekmeler, göz bebekleri kocaman, kulaklar yatık
  kick(t) {
    const k = Math.sin(t * 2 * Math.PI * 5), k2 = Math.sin(t * 2 * Math.PI * 5 + 1.9), e = t < .1 ? ease(t / .1) : t > .9 ? 1 - ease((t - .9) / .1) : 1;
    const f = POSES.belly(0);
    f.head = { x: 74, y: 83.5 - e * 2, rot: -.25 * e, eye: e > .3 ? 'dilated' : 'half', ears: e > .3 ? 'flat' : undefined, mouth: e * .25 };
    f.paws.fn = mixP(f.paws.fn, fp(68, 87, .9, .7), e); f.paws.ff = mixP(f.paws.ff, fp(65, 86.5, .9, .7), e);
    f.paws.hn = mixP(f.paws.hn, fp(55 + k * 7, 92 - Math.max(0, -k) * 6, .2 + Math.max(0, -k) * .6, .9), e);
    f.paws.hf = mixP(f.paws.hf, fp(51 + k2 * 7, 91 - Math.max(0, -k2) * 6, .2 + Math.max(0, -k2) * .6, .9), e);
    f.tail.angles = f.tail.angles.map((a, i) => a + Math.sin(t * 2 * Math.PI * 4 - i) * .12 * e);
    return f;
  },
  // Kutuya girme: önünde küçük bir kutu belirir, kedi oturup bakar, sonra içine zıplar (kutu belli ki çok küçük)
  boxin(t) {
    const pop = t < .25 ? Math.min(1, ease(t / .2) * 1.12 - Math.max(0, t - .2) * 2.4) : 1, B = { x: 60, y: GROUND, w: 32, h: 13, s: pop };
    if (t < .48) {
      const f = shift(POSES.sit(0), -17, 0);
      f.head = { x: 43, y: 42 + (t > .25 ? 3 : 0), rot: t > .25 ? .28 : 0, eye: t > .1 ? 'wide' : 'open', earTwitch: t > .28 && t < .36 ? .25 : 0 };
      f.box = B; return f;
    }
    if (t < .76) {
      const u = (t - .48) / .28, arc = Math.sin(u * Math.PI);
      const hx = lerp(29, 43, ease(u)), sx = lerp(45, 65, ease(u)), hy = 65 - arc * 14 + u * 6, sy = 57 - arc * 12 + u * 11;
      const f = {
        hip: P(hx, hy), sho: P(sx, sy), arch: 1.5 - u * 1.0,
        head: { x: sx + 10, y: sy - 10 + u * 3, rot: lerp(-.12, .22, u), eye: 'wide' },
        paws: {
          hn: fp(lerp(28, 42, u), lerp(82, 85, u) - arc * 10, .35, .5 * (1 - u)),
          hf: fp(lerp(24, 38, u), lerp(84, 86, u) - arc * 9, .35, .45 * (1 - u)),
          fn: fp(lerp(56, 70, u), lerp(68, 84, u) - arc * 11, .45, -.45 * (1 - u)),
          ff: fp(lerp(59, 67, u), lerp(65, 85, u) - arc * 11, .45, -.5 * (1 - u)),
        },
        tail: { base: P(hx - 6, hy - 2), seg: 4.2, angles: [-2.5, -2.2, -1.9, -1.65, -1.45] },
        box: B,
      };
      return f;
    }
    const f = POSES.box(0), u = (t - .76) / .24;
    f.curl.y += (1 - ease(u)) * -3.5;
    return f;
  },
  // Kutuda: somun gibi kıvrılmış, gövde kutudan taşar; gözler yarı kapalı, kulak seğirir
  box(t) {
    const f = POSES.loaf(t);
    f.curl.x = 56; f.head.x = 77; f.head.y -= 1;
    f.box = { x: 60, y: GROUND, w: 32, h: 13, s: 1 };
    return f;
  },
  // Çiçek getirme: ağzında çiçekle başı dik, kuyruğu havada gururla yürür
  carry(t) {
    const f = POSES.walk(t);
    f.head.y -= 1; f.head.rot -= .06;
    f.tail.angles = tailWave(t, .2, TAIL.map(a => lerp(a, -1.62, .7)));
    f.toy = { kind: 'flower', x: f.head.x + 8, y: f.head.y + 6.5, rot: .15 };
    return f;
  },
  // Hediye: başını eğip çiçeği yere bırakır, oturur, gururla bakar; çiçek ekranda kalır (ana program: "flower" izi)
  gift(t) {
    const f = POSES.sit(0), d = t < .3 ? ease(t / .3) : t < .45 ? 1 : 1 - ease(Math.min(1, (t - .45) / .2)), drop = t > .3;
    f.sho = P(53 + d * 4, 56 + d * 6);
    f.head = { x: 59 + d * 9, y: 41 + d * 18, rot: d * .55, eye: t > .65 ? 'happy' : 'open' };
    f.toy = drop ? { kind: 'flower', x: 70, y: GROUND, rot: 0 } : { kind: 'flower', x: f.head.x + 7, y: f.head.y + 6.5, rot: .15 + d * .3 };
    const hs = t < .7 ? 0 : (t - .7) / .3 * 1.1;
    if (hs > .2) f.heart = { x: 70, y: 28 - t * 6, s: hs, a: 1 };
    return f;
  },
  // Kar yakalama: oturup yukarı bakar, düşen tanelere iki patisiyle sırayla vurur, arada biraz yükselir
  swat(t) {
    const f = POSES.sit(0), k = Math.sin(t * 2 * Math.PI * 2), up = Math.max(0, k), up2 = Math.max(0, -k), r = .42 + (up + up2) * .22;
    f.sho = P(50, 56 - 10 * r); f.shoJoint = P(50, 62 - 9 * r); f.hip = P(39, 73.5);
    f.head = { x: 57, y: 41 - 10 * r, rot: -.52, eye: 'dilated', earTwitch: up * .2 };
    f.paws = { ff: fp(58 + up2 * 4, 53 - up2 * 20 - 3 * r, .4, -1.9), fn: fp(62 + up * 4, 51 - up * 22 - 3 * r, .4, -2.1) };
    f.frontOverHead = true;
    return f;
  },
};
// Pozu (eşyalarıyla) kaydırır
function shift(f, dx, dy) {
  const m = v => {
    if (Array.isArray(v)) return v.map(m);
    if (!v || typeof v !== 'object') return v;
    const o = {};
    for (const k in v) o[k] = m(v[k]);
    if (typeof v.x === 'number' && typeof v.y === 'number') { o.x = v.x + dx; o.y = v.y + dy; }
    if (k0(v, 'cy')) o.cy = v.cy + dy;
    return o;
  };
  const k0 = (v, k) => typeof v[k] === 'number' && !('x' in v);
  return m(f);
}

// Animasyon listesi: kare sayısı, kare hızı, döngü, hareket ederken yer değiştirme hızı (mantıksal px/sn)
// Yürürken basan pati yerde kayıyormuş gibi görünmesin: hız = adım / basış süresi
const ANIMS = {
  stand: { frames: 12, fps: 8, loop: true },
  walk: { frames: 12, fps: 14, loop: true, speed: Math.round(WALK_STRIDE / (DUTY * 12 / 14)) },
  run: { frames: 8, fps: 16, loop: true, speed: 150 },
  sit: { frames: 12, fps: 6, loop: true },
  groom: { frames: 8, fps: 8, loop: true },
  stretch: { frames: 12, fps: 8, loop: false },
  sleep: { frames: 12, fps: 4, loop: true },
  purr: { frames: 10, fps: 8, loop: false },
  held: { frames: 9, fps: 8, loop: true, anchor: [41, 30] },
  fall: { frames: 4, fps: 10, loop: true },
  land: { frames: 4, fps: 14, loop: false },
  jump: { frames: 4, fps: 10, loop: true },
  watch: { frames: 8, fps: 6, loop: true },
  peek: { frames: 8, fps: 6, loop: true },
  pounce: { frames: 18, fps: 12, loop: false },
  knead: { frames: 8, fps: 6, loop: true },
  yawn: { frames: 14, fps: 8, loop: false },
  tailchase: { frames: 8, fps: 12, loop: true },
  scratch: { frames: 12, fps: 12, loop: false, hit: [74, 62] },   // hit: izin ortası (pençenin ya da burnun ekrana değdiği yer)
  tap: { frames: 18, fps: 12, loop: false, hit: [78, 56] },
  sniff: { frames: 20, fps: 10, loop: false, hit: [81, 45] },
  hiss: { frames: 14, fps: 10, loop: false },
  loaf: { frames: 12, fps: 4, loop: true },
  itch: { frames: 16, fps: 12, loop: false },
  shake: { frames: 12, fps: 16, loop: false },
  roll: { frames: 24, fps: 12, loop: false },
  sleepside: { frames: 12, fps: 4, loop: true },
  slowblink: { frames: 12, fps: 6, loop: false },
  welcome: { frames: 16, fps: 12, loop: false },
  drink: { frames: 12, fps: 8, loop: true },
  trail: { frames: 12, fps: 12, loop: true, speed: Math.round(TRAIL_STRIDE / (DUTY * 12 / 12)) },
  dig: { frames: 16, fps: 12, loop: false },
  knock: { frames: 24, fps: 10, loop: false, anchor: [48, 79] },
  dangle: { frames: 12, fps: 5, loop: true, anchor: [48, 70] },
  headbump: { frames: 18, fps: 10, loop: false },
  belly: { frames: 12, fps: 6, loop: true },
  kick: { frames: 16, fps: 14, loop: false },
  boxin: { frames: 20, fps: 10, loop: false },
  box: { frames: 12, fps: 4, loop: true },
  carry: { frames: 12, fps: 14, loop: true, speed: Math.round(WALK_STRIDE / (DUTY * 12 / 14)) },
  gift: { frames: 20, fps: 10, loop: false, hit: [80, 84] },
  swat: { frames: 16, fps: 12, loop: true },
};

// ---- Sprite sayfası ----
// 128 px hücre (pixelate). Bıyık, ağız çizgisi gibi ince ayrıntılar bu boyda okunmadığı için çizilmez.

const CELL = 128;
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
// Piksel paleti: tüy için açıktan (sıcak) koyuya rampa, uzak bacak tonları, krem rampası, cinsin uç/leke rengi rampası,
// ağız içi; sonra temizlikte korunan özel renkler: göz, burun, kulak içi, beyaz ve efektler.
// KEEP: özel renklerin başladığı sıra; UNLIT: gölgelenmeyenler (göz, göz kenarı, göz bebeği, kalp, uyku harfi); PINK: burun ve kulak içi
let KEEP = 0, UNLIT = [], PINK = [], GLINTS = [];
function pixelPalette(c, f = {}) {
  if (KITTEN) c = kitColors(c);
  const fur = hex(c.fur), st = hex(c.stripe), ln = hex(c.line), cr = hex(c.cream), far = hex(c.far), warm = c.hi || [255, 238, 196];
  const base = [mix(fur, warm, .55), mix(fur, warm, .42), mix(fur, warm, .3), mix(fur, warm, .19), mix(fur, warm, .09), fur, mix(fur, st, .15), mix(fur, st, .3), mix(fur, st, .45), mix(fur, st, .62), st, mix(st, ln, .5), ln, hex(c.ink),
    far, mix(far, st, .5), cr, mix(cr, fur, .22), mix(cr, fur, .45), mix(cr, st, .45), [90, 30, 38], [224, 126, 138],
    // ışığın ürettiği gölge tonları: açık tüyde gölge çizgi rengine sıçramaz, lekeli bant oluşmaz
    ...[.93, .86, .8].flatMap(k => [fur.map(v => Math.round(v * k)), mix(cr, fur, .2).map(v => Math.round(v * k))])];
  const acc = c.point || c.patch;
  if (acc) { const a = hex(acc); base.push(mix(a, warm, .35), mix(a, warm, .15), a, mix(a, ln, .35), mix(a, fur, .5)); }
  KEEP = base.length; UNLIT = [KEEP, KEEP + 1, KEEP + 2, KEEP + 6, KEEP + 7, KEEP + 8]; PINK = [KEEP + 3, KEEP + 4];
  const props = f.box ? [PROP.box, PROP.boxDark, PROP.boxIn, PROP.center] : f.toy ? (f.toy.kind === 'ball' ? [PROP.ball, PROP.ballDark] : [PROP.petal, PROP.petalDark, PROP.stem, PROP.center]) : [];
  return [...base, hex(c.eye), hex(c.eyeEdge), hex(c.pupil), hex(c.nose), hex(c.ear), [255, 255, 255], hex(c.heart), [143, 163, 187], hex(c.eyeLight), ...props.map(hex)];
}
let DITHER = 0;

// Piksel kare: kedi 4 kat büyük, çizgisiz ve gölgesiz tek parça çizilir. Gölge bütün siluete birden verilir: kenardan
// uzaklık hacim gibi kullanılır, ışık üst-soldan. Sonra 4×4 ortalama, hafif desenli (Bayer) palet eşleme, tek kalan
// piksellerin temizlenmesi, komşu rengin koyusundan dış çizgi ve isteğe bağlı zemin temas gölgesi.
let _pix = null;
function pixBuffers(W) {
  const B = W * 4;
  if (_pix && _pix.W === W) return _pix;
  const big = document.createElement('canvas'); big.width = big.height = B;
  const bc = big.getContext('2d', { willReadFrequently: true });
  _pix = { W, B, big, bc, D: new Float32Array(B * B), Hm: new Float32Array(B * B), tmp: new Float32Array(B * B), lit: new Float32Array(B * B * 3), idx: new Int16Array(W * W), cl: new Int16Array(W * W) };
  return _pix;
}

function pixelate(f, c, shadow = false) {
  const W = CELL, B = W * 4, { bc, D, Hm, tmp, lit, idx, cl } = pixBuffers(W);
  bc.clearRect(0, 0, B, B);
  bc.save(); bc.scale(B / 96, B / 96); GLINTS = []; drawCat(bc, f, c); bc.restore();
  const src = bc.getImageData(0, 0, B, B).data;
  // kenar uzaklığı (chamfer)
  for (let i = 0; i < B * B; i++) D[i] = src[i * 4 + 3] > 128 ? 1e6 : 0;
  for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) {
    const i = y * B + x; if (!D[i]) continue;
    let v = D[i];
    if (x > 0) v = Math.min(v, D[i - 1] + 1); if (y > 0) v = Math.min(v, D[i - B] + 1);
    if (x > 0 && y > 0) v = Math.min(v, D[i - B - 1] + 1.41); if (x < B - 1 && y > 0) v = Math.min(v, D[i - B + 1] + 1.41);
    D[i] = x === 0 || y === 0 ? 1 : v;
  }
  for (let y = B - 1; y >= 0; y--) for (let x = B - 1; x >= 0; x--) {
    const i = y * B + x; if (!D[i]) continue;
    let v = D[i];
    if (x < B - 1) v = Math.min(v, D[i + 1] + 1); if (y < B - 1) v = Math.min(v, D[i + B] + 1);
    if (x < B - 1 && y < B - 1) v = Math.min(v, D[i + B + 1] + 1.41); if (x > 0 && y < B - 1) v = Math.min(v, D[i + B - 1] + 1.41);
    D[i] = v;
  }
  const u = B / 256, st = Math.round(2 * u);           // gölge ölçüleri 64'lük hücreye göre ayarlandı
  // yükseklik alanı üç kez kutu bulanıklığından geçer (gaussa yakın; dikdörtgen ışık lekesi kalmaz): gölge geçişleri yumuşak, köşe kırığı yok
  for (let i = 0; i < B * B; i++) Hm[i] = D[i] ? Math.sqrt(Math.min(D[i] / u, 36)) : 0;
  const R = Math.round(3 * u);
  for (let pass = 0; pass < 3; pass++) {
    for (let y = 0; y < B; y++) { let acc = 0; for (let x = -R; x < B; x++) { if (x + R < B) acc += Hm[y * B + x + R]; if (x - R - 1 >= 0) acc -= Hm[y * B + x - R - 1]; if (x >= 0) tmp[y * B + x] = acc / (2 * R + 1); } }
    for (let x = 0; x < B; x++) { let acc = 0; for (let y = -R; y < B; y++) { if (y + R < B) acc += tmp[(y + R) * B + x]; if (y - R - 1 >= 0) acc -= tmp[(y - R - 1) * B + x]; if (y >= 0) Hm[y * B + x] = acc / (2 * R + 1); } }
  }
  const L = [-.45, -.8, .55], warm = c.hi || [255, 238, 196];
  lit.fill(0);
  for (let y = 0; y < B; y++) {
    const ym = Math.max(0, y - st) * B, yp = Math.min(B - 1, y + st) * B, yB = y * B;
    for (let x = 0; x < B; x++) {
      const i = yB + x; if (!D[i]) continue;
      const xm = Math.max(0, x - st), xp = Math.min(B - 1, x + st);
      const gx = (Hm[yB + xp] - Hm[yB + xm]) * 2.8 / st, gy = (Hm[yp + x] - Hm[ym + x]) * 2.8 / st, n = 1 / Math.hypot(gx, gy, 1);
      const lam = Math.max(0, (-gx * L[0] - gy * L[1] + L[2]) * n);
      const k = .78 + .42 * lam;                       // 0.78 gölge … 1.2 ışık
      for (let ch = 0; ch < 3; ch++) {
        const v = src[i * 4 + ch];
        lit[i * 3 + ch] = k <= 1 ? v * k : v + (warm[ch] - v) * (k - 1) * .9;
      }
    }
  }
  const PAL = pixelPalette(c, f), plen = PAL.length, bayer = [0, 2, 3, 1];
  const palR = new Uint8Array(plen), palG = new Uint8Array(plen), palB = new Uint8Array(plen);
  for (let k = 0; k < plen; k++) { palR[k] = PAL[k][0]; palG[k] = PAL[k][1]; palB[k] = PAL[k][2]; }
  const pink0 = PINK[0], pink1 = PINK[1];
  idx.fill(-1);
  let nearD = 0;
  const near = (r, g, b, skipPink, furOnly) => {
    let best = 0, bd = 1e9;
    for (let k = 0; k < plen; k++) {
      if (skipPink && (k === pink0 || k === pink1 || k === 20 || k === 21)) continue;   // 20, 21: ağız içi ve dil, yalnız ağız açıkken
      if (furOnly && (k >= KEEP || k === 20 || k === 21)) continue;   // dış çizgi: göz, burun ya da ağız rengine kaymasın
      const dr = r - palR[k], dg = g - palG[k], db = b - palB[k];
      const dd = dr * dr * 2 + dg * dg * 4 + db * db * 3;
      if (dd < bd) { bd = dd; best = k; }
    }
    nearD = bd;
    return best;
  };
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    let r = 0, g = 0, b = 0, n = 0, r0 = 0, g0 = 0, b0 = 0;
    for (let yy = 0; yy < 4; yy++) for (let xx = 0; xx < 4; xx++) {
      const i = (y * 4 + yy) * B + x * 4 + xx; if (src[i * 4 + 3] < 128) continue;
      r += lit[i * 3]; g += lit[i * 3 + 1]; b += lit[i * 3 + 2]; n++;
      r0 += src[i * 4]; g0 += src[i * 4 + 1]; b0 += src[i * 4 + 2];
    }
    if (n < 8) continue;
    const raw = near(r0 / n, g0 / n, b0 / n, false);
    if ((raw === KEEP || raw === KEEP + 1 || raw === KEEP + 2 || raw === KEEP + 6 || raw === KEEP + 7 || raw === KEEP + 8 || raw === 20 || raw === 21) && nearD < 2500) {
      idx[y * W + x] = raw; continue;   // göz, ağız içi, dil ve efektler gölgelenmez (yalnız gerçekten o renkse)
    }
    const dz = (bayer[(y & 1) * 2 + (x & 1)] - 1.5) * DITHER;
    idx[y * W + x] = near(r / n + dz, g / n + dz, b / n + dz, !(raw === pink0 || raw === pink1 || raw === 20 || raw === 21));   // pembe yalnız burun ve kulak içinde
  }
  // yalnız kalan pikseller: dört komşusundan çoğunun rengine döner
  cl.set(idx);
  for (let y = 1; y < W - 1; y++) for (let x = 1; x < W - 1; x++) {
    const p = y * W + x, v = idx[p]; if (v < 0 || v >= KEEP || v === 20 || v === 21) continue;
    const a = idx[p - 1], b = idx[p + 1], c0 = idx[p - W], d0 = idx[p + W];
    if (a === v || b === v || c0 === v || d0 === v) continue;
    let cand = -1;
    if (a >= 0 && ((a === b && a === c0) || (a === b && a === d0) || (a === c0 && a === d0))) cand = a;
    else if (b >= 0 && b === c0 && b === d0) cand = b;
    if (cand >= 0) cl[p] = cand;
  }
  // göz parıltısı: yetişkinde tek, yavruda iki piksel beyaz
  for (const [gx, gy] of GLINTS) { const x = Math.floor(gx / 4), y = Math.floor(gy / 4); for (const [dx, dy] of KITTEN ? [[0, 0], [0, 1]] : [[0, 0]]) { const p = (y + dy) * W + x + dx; if (cl[p] >= 0) cl[p] = KEEP + 5; } }
  const img = new ImageData(W, W), d = img.data;
  for (let p = 0; p < W * W; p++) if (cl[p] >= 0) { const q = cl[p], p4 = p * 4; d[p4] = palR[q]; d[p4 + 1] = palG[q]; d[p4 + 2] = palB[q]; d[p4 + 3] = 255; }
  // dış çizgi: içerideki komşu rengin koyusu (koyu tüylerde görev çubuğunda erimesin diye hafif soğuk kenar)
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const p = y * W + x; if (cl[p] >= 0) continue;
    const nb0 = x > 0 && cl[p - 1] >= 0 ? cl[p - 1]
      : x < W - 1 && cl[p + 1] >= 0 ? cl[p + 1]
      : y > 0 && cl[p - W] >= 0 ? cl[p - W]
      : y < W - 1 && cl[p + W] >= 0 ? cl[p + W] : -1;
    if (nb0 < 0) continue;
    const p4 = p * 4, r = palR[nb0], g = palG[nb0], b = palB[nb0];
    if (r * 0.299 + g * 0.587 + b * 0.114 < 58) {
      d[p4] = 68; d[p4 + 1] = 74; d[p4 + 2] = 84; d[p4 + 3] = 255;
    } else {
      const k = near(r * .42, g * .42, b * .42, false, true);
      d[p4] = palR[k]; d[p4 + 1] = palG[k]; d[p4 + 2] = palB[k]; d[p4 + 3] = 255;
    }
  }
  // zemin temas gölgesi: yalnızca yerdeyken ve ayak bandında kedi varsa
  if (shadow) {
    let minX = W, maxX = -1;
    for (let y = 114; y <= 120; y++) for (let x = 0; x < W; x++) if (cl[y * W + x] >= 0) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
    }
    if (maxX >= minX) {
      const cx = (minX + maxX) / 2, cy = 117.8, rx = Math.max(8, (maxX - minX) / 2 + 2), ry = 2.1;
      const x0 = Math.max(0, Math.floor(cx - rx)), x1 = Math.min(W - 1, Math.ceil(cx + rx));
      for (let y = 115; y <= 121; y++) for (let x = x0; x <= x1; x++) {
        const p4 = (y * W + x) * 4; if (d[p4 + 3] !== 0) continue;
        const dist = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
        if (dist <= 0.52) { d[p4] = 12; d[p4 + 1] = 16; d[p4 + 2] = 24; d[p4 + 3] = 58; }
        else if (dist <= 1.0) { d[p4] = 12; d[p4 + 1] = 16; d[p4 + 2] = 24; d[p4 + 3] = 28; }
      }
    }
  }
  return img;
}

function renderFrame(name, i, coat = 'mainecoon', kitten = false) {
  const c = COATS[coat], a = ANIMS[name], f0 = POSES[name](i / a.frames), fix = a.anchor || [48, GROUND];
  KITTEN = kitten;
  const f = kitten ? kittenPose(f0, fix[0], fix[1], name === 'held') : f0;
  const cv = document.createElement('canvas'); cv.width = cv.height = CELL;
  cv.getContext('2d').putImageData(pixelate(f, c, name !== 'held' && name !== 'fall' && name !== 'jump' && name !== 'knock' && name !== 'dangle'), 0, 0);
  return cv;
}

// Satır başına bir animasyon; sütunlar kareler
function buildSheet(coat = 'mainecoon', kitten = false) {
  const names = Object.keys(ANIMS), cell = CELL;
  const cols = Math.max(...names.map(n => ANIMS[n].frames));
  const cv = document.createElement('canvas'); cv.width = cols * cell; cv.height = names.length * cell;
  const ctx = cv.getContext('2d');
  names.forEach((n, r) => { for (let i = 0; i < ANIMS[n].frames; i++) ctx.drawImage(renderFrame(n, i, coat, kitten), i * cell, r * cell); });
  return cv;
}

// Ayar penceresi küçük resimleri için tek şerit (üst: yetişkin walk[0], alt: yavru walk[0])
function buildThumbs() {
  const coats = Object.keys(COATS), cv = document.createElement('canvas');
  cv.width = coats.length * CELL; cv.height = 2 * CELL;
  const ctx = cv.getContext('2d');
  coats.forEach((coat, x) => {
    ctx.drawImage(renderFrame('walk', 0, coat, false), x * CELL, 0);
    ctx.drawImage(renderFrame('walk', 0, coat, true), x * CELL, CELL);
  });
  return cv;
}

// Cinse göre tepsi simgesi şeridi
function buildIconStrip(size = 32) {
  const coats = Object.keys(COATS), cv = document.createElement('canvas');
  cv.width = coats.length * size; cv.height = size;
  const ctx = cv.getContext('2d');
  coats.forEach((coat, i) => ctx.drawImage(drawIcon(size, coat), i * size, 0));
  return cv;
}

// Ana programın okuduğu tanım
function petJson() {
  const anims = {};
  Object.keys(ANIMS).forEach((n, r) => { anims[n] = Object.assign({ row: r }, ANIMS[n]); });
  return {
    id: 'cat', name: { tr: 'Kedi', en: 'Cat' }, logical: 96, feet: [48, GROUND],
    cell: CELL, coats: Object.keys(COATS), kitten: KITTEN_SCALE,
    // ayar sayfasında tek kart: Tekir kartına basınca bu kürkler baloncukta açılır (kartta grubun başı görünür)
    groups: COAT_GROUPS,
    anims,
  };
}

// Tepsi ve uygulama simgesi: önden kedi başı; coatName verilirse o cinsin renk ve kulak biçimiyle
function drawIcon(size, coatName) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const ctx = cv.getContext('2d'), c = coatName && COATS[coatName] ? COATS[coatName] : CAT_COLORS;
  const br = coatName ? Object.assign({}, BREED_BASE, BREED[coatName] || {}) : BREED_BASE;
  const s = size / 32, big = size >= 24, pt = br.pattern === 'point', tux = br.pattern === 'tuxedo';
  ctx.scale(s, s);
  const lw = size <= 16 ? 2 : size <= 32 ? 1.6 : 1.1;
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const wide = br.earWide || 0, ck = (1 - br.cheek) * 2.4;
  const tipY = br.fold ? 6.6 : br.ear > 1.3 ? 1.0 : br.ear > 1.15 ? 1.3 : br.ear < .8 ? 4.4 : 2.2;
  const tipX = br.fold ? 8.2 : wide ? 3.2 : br.ear > 1.15 ? 4.3 : 5.2;
  const head = () => {
    ctx.beginPath();
    if (br.fold) {
      ctx.moveTo(3.8 + ck * .4, 13.4);
      ctx.quadraticCurveTo(3.8, 7.6, 8.2, 6.8); ctx.quadraticCurveTo(11, 6.4, 12.2, 7.4);
      ctx.quadraticCurveTo(16, 6.4, 19.8, 7.4);
      ctx.quadraticCurveTo(21, 6.4, 23.8, 6.8); ctx.quadraticCurveTo(28.2, 7.6, 28.2 - ck * .4, 13.4);
    } else {
      ctx.moveTo(4.2 + ck * .45, 13);                              // sol kulak
      ctx.quadraticCurveTo(3.2 - wide * 2.0, 5.2, tipX, tipY); ctx.quadraticCurveTo(9.6, 4.6, 12, 7.4);
      ctx.quadraticCurveTo(16, 6.2, 20, 7.4);                       // alın
      ctx.quadraticCurveTo(22.4, 4.6, 32 - tipX, tipY); ctx.quadraticCurveTo(28.8 + wide * 2.0, 5.2, 27.8 - ck * .45, 13);   // sağ kulak
    }
    ctx.quadraticCurveTo(31.2 - ck * .65, 19, 28.4 - ck * 1.1, 24.6); ctx.quadraticCurveTo(24 - ck * .9, 30.6, 16, 30.6);  // yanak, çene
    ctx.quadraticCurveTo(8 + ck * .9, 30.6, 3.6 + ck * 1.1, 24.6); ctx.quadraticCurveTo(.8 + ck * .65, 19, 4.2 + ck * .45, 13);
    ctx.closePath();
  };
  head();
  const g = ctx.createRadialGradient(13, 13, 2, 16, 18, 17);
  g.addColorStop(0, coatName ? mixHex(c.fur, '#ffffff', .22) : '#f6a85a'); g.addColorStop(1, c.fur);
  ctx.fillStyle = g; ctx.fill();
  ctx.save(); head(); ctx.clip();
  if (pt) {
    ctx.fillStyle = c.point;
    ctx.fillRect(0, 0, 12.5, 11.5); ctx.fillRect(19.5, 0, 12.5, 11.5);   // koyu kulaklar
  }
  if (big) {
    if (!br.fold) {
      const iw = wide ? 1.2 : 0;
      for (const dir of [-1, 1]) { ctx.beginPath(); ctx.moveTo(16 + dir * (8.6 - iw), 6.8); ctx.quadraticCurveTo(16 + dir * (10.4 + iw), tipY + 2.2, 16 + dir * (16 - tipX - .6), tipY + 1.5); ctx.quadraticCurveTo(16 + dir * (7.4 - iw * .5), 5.2, 16 + dir * (6.6 - iw * .5), 7.8); ctx.closePath(); ctx.fillStyle = pt ? c.point : c.ear; ctx.fill(); }
    } else {
      ctx.strokeStyle = c.line; ctx.lineWidth = 1.1;
      for (const dir of [-1, 1]) { ctx.beginPath(); ctx.moveTo(16 + dir * 11, 10.5); ctx.quadraticCurveTo(16 + dir * 8.5, 8.2, 16 + dir * 4.5, 8.6); ctx.stroke(); }
    }
    if (br.earTip) {
      ctx.fillStyle = c.stripe;
      for (const dir of [-1, 1]) { ctx.beginPath(); ctx.arc(16 + dir * (16 - tipX - .3), tipY + .6, 2.3, 0, 2 * Math.PI); ctx.fill(); }
    }
    if (br.pattern === 'skin') {
      ctx.strokeStyle = c.stripe; ctx.lineWidth = .95; ctx.globalAlpha = .55;
      for (const [ry, dy] of [[10.2, 1.1], [12.4, .9]]) { ctx.beginPath(); ctx.moveTo(12.6, ry); ctx.quadraticCurveTo(16, ry - dy, 19.4, ry); ctx.stroke(); }
      ctx.globalAlpha = 1;
    }
    if (!coatName || br.pattern === 'tabby' || br.pattern === 'rosette') {
      ctx.strokeStyle = c.stripe; ctx.lineWidth = 1.5;
      [[13.2, 8, 13.8, 11.4], [16, 7.6, 16, 11.8], [18.8, 8, 18.2, 11.4]].forEach(([a, b, d, e]) => { ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(d, e); ctx.stroke(); });
      [[1.5, 19, 5.5, 19.6], [1.8, 22.4, 5.6, 22]].forEach(([a, b, d, e]) => { for (const m of [0, 1]) { ctx.beginPath(); ctx.moveTo(m ? 32 - a : a, b); ctx.lineTo(m ? 32 - d : d, e); ctx.stroke(); } });
    }
  }
  if (pt) {
    const mg = ctx.createRadialGradient(16, 20.5, 2, 16, 20.5, 11);
    mg.addColorStop(0, c.point); mg.addColorStop(.65, c.point); mg.addColorStop(1, fade(c.point));
    ctx.fillStyle = mg; ctx.fillRect(4, 10, 24, 21);
    if (br.mitted) { ctx.beginPath(); ctx.ellipse(16, 27.6, 5.4, 3.2, 0, 0, 2 * Math.PI); ctx.fillStyle = c.cream; ctx.fill(); }
  } else if (tux) {
    ctx.beginPath(); ctx.ellipse(16, 26, 9.6, 6.2, 0, 0, 2 * Math.PI); ctx.fillStyle = c.cream; ctx.fill();
    ctx.beginPath(); ctx.moveTo(16, 15.5); ctx.lineTo(13, 23); ctx.lineTo(19, 23); ctx.closePath(); ctx.fill();
  } else if (br.pattern !== 'skin') {
    ctx.beginPath(); ctx.ellipse(16, 25.4, 7.4, 5.2, 0, 0, 2 * Math.PI); ctx.fillStyle = c.cream; ctx.fill();   // açık renk ağız
  }
  (br.mk && br.mk.ico || []).forEach(([k, x, y, rx, ry, rot], i) => { ctx.beginPath(); blob(ctx, x, y, rx, ry, rot, i + 5, .1); ctx.fillStyle = mkCol(k, c); ctx.fill(); });   // tekir kürkleri: beyaz ve renkli yamalar
  ctx.restore();
  const furRgb = hex(c.fur), furLum = furRgb[0] * 0.299 + furRgb[1] * 0.587 + furRgb[2] * 0.114;
  head(); ctx.strokeStyle = furLum < 58 ? '#565e6d' : c.ink; ctx.lineWidth = lw; ctx.stroke();
  if (br.tufts && big) {
    ctx.fillStyle = c.stripe;
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(16 + dir * (16 - tipX - 1.3), tipY + .7);
      ctx.quadraticCurveTo(16 + dir * (16 - tipX + .4), tipY - 1.5, 16 + dir * (16 - tipX + 1.2), tipY - 2.1);
      ctx.quadraticCurveTo(16 + dir * (16 - tipX + .3), tipY - .3, 16 + dir * (16 - tipX + .8), tipY + 1.4);
      ctx.closePath(); ctx.fill();
    }
  }
  // iri gözler, beyaz parıltı (Van kedisi çift renkli göz: mavi + kehribar)
  const erx = br.roundEye && big ? 3.7 : 3.3, ery = br.roundEye && big ? 4.0 : 3.7;
  for (const x of [10.4, 21.6]) {
    const eyeCol = coatName === 'van' && x < 16 ? '#5ca2e8' : c.eye;
    ctx.beginPath(); ctx.ellipse(x, 18.2, erx, ery, 0, 0, 2 * Math.PI); ctx.fillStyle = big ? eyeCol : c.ink; ctx.fill();
    if (br.eyeliner && big) { ctx.strokeStyle = c.ink; ctx.lineWidth = .75; ctx.stroke(); }
    if (big) { ctx.beginPath(); ctx.ellipse(x + .3, 18.4, 2, 3, 0, 0, 2 * Math.PI); ctx.fillStyle = c.pupil; ctx.fill(); }
    ctx.beginPath(); ctx.arc(x + 1.2, 16.6, size <= 16 ? 1.1 : .95, 0, 2 * Math.PI); ctx.fillStyle = '#fff'; ctx.fill();
  }
  // burun ve ağız (İran kedisinde burun gözlere daha yakın)
  const ny = br.flat && big ? -1.4 : 0;
  ctx.beginPath(); ctx.moveTo(14.4, 22.6 + ny); ctx.quadraticCurveTo(16, 21.9 + ny, 17.6, 22.6 + ny); ctx.quadraticCurveTo(16.8, 24.2 + ny, 16, 24.4 + ny); ctx.quadraticCurveTo(15.2, 24.2 + ny, 14.4, 22.6 + ny); ctx.closePath();
  ctx.fillStyle = c.nose; ctx.fill();
  if (big) { ctx.beginPath(); ctx.moveTo(16, 24.4 + ny); ctx.lineTo(16, 25.4 + ny * .5); ctx.moveTo(13.6, 25.6 + ny * .4); ctx.quadraticCurveTo(14.8, 26.8 + ny * .4, 16, 25.4 + ny * .5); ctx.quadraticCurveTo(17.2, 26.8 + ny * .4, 18.4, 25.6 + ny * .4); ctx.strokeStyle = c.ink; ctx.lineWidth = .9; ctx.stroke(); }
  return cv;
}

if (typeof window !== 'undefined') Object.assign(window, { CAT_COLORS, COATS, ANIMS, POSES, drawCat, renderFrame, buildSheet, buildThumbs, buildIconStrip, petJson, drawIcon });
