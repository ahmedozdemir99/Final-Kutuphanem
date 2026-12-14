import { CatalogBook, CurriculumYear, CurriculumMonthData, CurriculumWeeklyBook, UserBook } from '../types';

export type { CurriculumMonthData, CurriculumWeeklyBook };

export const MAIN_CATEGORIES = [
  "Din ve İlahiyat",
  "Felsefe",
  "Tarih",
  "Edebiyat",
  "Şiir",
  "Psikoloji",
  "Sosyoloji",
  "Eğitim ve Pedagoji",
  "Matematik ve Mantık",
  "Fen ve Doğa Bilimleri",
  "Biyografi ve Hatırat",
  "Kültür, Sanat ve Medeniyet"
] as const;

export const DEFAULT_BOOK_COVERS: Record<string, string> = {
  "Din ve İlahiyat": "https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?q=80&w=600&auto=format&fit=crop",
  "Felsefe": "https://images.unsplash.com/photo-1532012197267-da84d127e765?q=80&w=600&auto=format&fit=crop",
  "Tarih": "https://images.unsplash.com/photo-1461360370896-922624d12aa1?q=80&w=600&auto=format&fit=crop",
  "Edebiyat": "https://images.unsplash.com/photo-1512820790803-83ca734da794?q=80&w=600&auto=format&fit=crop",
  "Şiir": "https://images.unsplash.com/photo-1474939557548-f842486be195?q=80&w=600&auto=format&fit=crop",
  "Psikoloji": "https://images.unsplash.com/photo-1507842217343-583bb7270b66?q=80&w=600&auto=format&fit=crop",
  "Sosyoloji": "https://images.unsplash.com/photo-1457369804613-52c61a468e7d?q=80&w=600&auto=format&fit=crop",
  "Eğitim ve Pedagoji": "https://images.unsplash.com/photo-1497633762265-9d179a990aa6?q=80&w=600&auto=format&fit=crop",
  "Matematik ve Mantık": "https://images.unsplash.com/photo-1509228468518-180dd4864904?q=80&w=600&auto=format&fit=crop",
  "Fen ve Doğa Bilimleri": "https://images.unsplash.com/photo-1532094349884-543bc11b234d?q=80&w=600&auto=format&fit=crop",
  "Biyografi ve Hatırat": "https://images.unsplash.com/photo-1516979187457-637abb4f9353?q=80&w=600&auto=format&fit=crop",
  "Kültür, Sanat ve Medeniyet": "https://images.unsplash.com/photo-1499750310107-5fef28a66643?q=80&w=600&auto=format&fit=crop"
};

const SEED_CATALOG: Omit<CatalogBook, 'id'>[] = [
  {
    title: "Bu Ülke",
    author: "Cemil Meriç",
    category: "Kültür, Sanat ve Medeniyet",
    subCategory: "Deneme & Düşünce",
    description: "Bir mütefekkirin iç dünyası ve Doğu-Batı kültür tahlilleri.",
    coverUrl: DEFAULT_BOOK_COVERS["Kültür, Sanat ve Medeniyet"],
    isMultiVolume: false,
    turkishAvailable: true,
    publisher: "İletişim Yayınları",
    totalPages: 340
  },
  {
    title: "Doğu ve Batı Arasında İslam",
    author: "Aliya İzzetbegoviç",
    category: "Felsefe",
    subCategory: "İslam Felsefesi",
    description: "Din, ahlak, sanat ve medeniyet ekseninde derinlikli Doğu-Batı tahlili.",
    coverUrl: DEFAULT_BOOK_COVERS["Felsefe"],
    isMultiVolume: false,
    turkishAvailable: true,
    publisher: "İşaret Yayınları",
    totalPages: 380
  },
  {
    title: "Saatleri Ayarlama Enstitüsü",
    author: "Ahmet Hamdi Tanpınar",
    category: "Edebiyat",
    subCategory: "Roman",
    description: "Zaman, bürokrasi ve modernleşme sancılarını hicveden Türk edebiyatı başyapıtı.",
    coverUrl: DEFAULT_BOOK_COVERS["Edebiyat"],
    isMultiVolume: false,
    turkishAvailable: true,
    publisher: "Dergâh Yayınları",
    totalPages: 382
  },
  {
    title: "İnsanın Anlam Arayışı",
    author: "Viktor E. Frankl",
    category: "Psikoloji",
    subCategory: "Logoterapi",
    description: "Zorlu insanlık hallerinde anlam bulma iradesi üzerine klasik eser.",
    coverUrl: DEFAULT_BOOK_COVERS["Psikoloji"],
    isMultiVolume: false,
    turkishAvailable: true,
    publisher: "Okuyan Us",
    totalPages: 168
  },
  {
    title: "İhyâu 'Ulûmi'd-Dîn",
    author: "İmâm-ı Gazâlî",
    category: "Din ve İlahiyat",
    subCategory: "Tasavvuf ve Ahlak",
    description: "İslam düşünce tarihinin en tesirli ve kapsamlı ahlak, tasavvuf ve fıkıh klasiği.",
    coverUrl: DEFAULT_BOOK_COVERS["Din ve İlahiyat"],
    isMultiVolume: true,
    totalVolumes: 4,
    turkishAvailable: true,
    publisher: "Klasik Yayınları",
    totalPages: 480
  },
  {
    title: "Mesnevî-i Şerîf",
    author: "Mevlânâ Celâleddîn-i Rûmî",
    category: "Din ve İlahiyat",
    subCategory: "Tasavvuf Edebiyatı",
    description: "İlahi aşk, hikmet ve insan ruhunun derinliklerini işleyen 6 ciltlik şaheser.",
    coverUrl: DEFAULT_BOOK_COVERS["Din ve İlahiyat"],
    isMultiVolume: true,
    totalVolumes: 6,
    turkishAvailable: true,
    publisher: "Kültür Bakanlığı Yayınları",
    totalPages: 520
  },
  {
    title: "Risale-i Nur Külliyatı",
    author: "Said Nursî",
    category: "Din ve İlahiyat",
    subCategory: "Tefsir",
    description: "Kur'an hakikatlerini akıl ve kalp bütünlüğü içinde yorumlayan külliyat.",
    coverUrl: DEFAULT_BOOK_COVERS["Din ve İlahiyat"],
    isMultiVolume: true,
    totalVolumes: 14,
    turkishAvailable: true,
    publisher: "Söz Basım",
    totalPages: 2500
  },
  {
    title: "Kutadgu Bilig",
    author: "Yusuf Has Hacib",
    category: "Edebiyat",
    subCategory: "Klasik",
    description: "Devlet yönetimi, adalet ve mutluluk bilgisi üzerine Türk-İslam klasiği.",
    coverUrl: DEFAULT_BOOK_COVERS["Edebiyat"],
    isMultiVolume: false,
    turkishAvailable: true,
    publisher: "Kabalcı",
    totalPages: 600
  },
  {
    title: "Divan-ı Hikmet",
    author: "Hoca Ahmed Yesevi",
    category: "Şiir",
    subCategory: "Tasavvuf",
    description: "Türk tasavvuf geleneğinin hikmetli manzumeleri.",
    coverUrl: DEFAULT_BOOK_COVERS["Şiir"],
    isMultiVolume: false,
    turkishAvailable: true,
    publisher: "Diyanet Yayınları",
    totalPages: 250
  },
  {
    title: "Fususü'l-Hikem",
    author: "İbnü'l-Arabî",
    category: "Din ve İlahiyat",
    subCategory: "Tasavvuf Felsefesi",
    description: "Vahdet-i vücud ve peygamber hikmetleri üzerine temel metin.",
    coverUrl: DEFAULT_BOOK_COVERS["Din ve İlahiyat"],
    isMultiVolume: false,
    turkishAvailable: true,
    publisher: "Litera",
    totalPages: 300
  },
  {
    title: "Siyer-i Nebi",
    author: "İbn İshak",
    category: "Din ve İlahiyat",
    subCategory: "Siyer",
    description: "Hz. Muhammed'in (s.a.v.) hayatını ele alan erken dönem siyer kaynağı.",
    coverUrl: DEFAULT_BOOK_COVERS["Din ve İlahiyat"],
    isMultiVolume: true,
    totalVolumes: 2,
    turkishAvailable: true,
    publisher: "Kahraman Yayınları",
    totalPages: 600
  },
  {
    title: "Medeniyetlerin Çatışması",
    author: "Samuel Huntington",
    category: "Sosyoloji",
    subCategory: "Siyaset",
    description: "Küresel siyasetin kültürel ve medeniyet eksenli dönüşüm tahlili.",
    coverUrl: DEFAULT_BOOK_COVERS["Sosyoloji"],
    isMultiVolume: false,
    turkishAvailable: true,
    publisher: "Okuyan Us",
    totalPages: 450
  },
  {
    title: "Sefiller",
    author: "Victor Hugo",
    category: "Edebiyat",
    subCategory: "Roman",
    description: "Vicdan, merhamet ve toplumsal adalet üzerine dünya klasiği.",
    coverUrl: DEFAULT_BOOK_COVERS["Edebiyat"],
    isMultiVolume: true,
    totalVolumes: 2,
    turkishAvailable: true,
    publisher: "İş Bankası Yayınları",
    totalPages: 1200
  }
];

const CLASSIC_AUTHORS_BY_CATEGORY: Record<string, string[]> = {
  "Din ve İlahiyat": ["İmâm-ı Gazâlî", "İbn Kesîr", "Elmalılı Hamdi Yazır", "İmâm-ı Nevevî", "İbnü'l-Arabî", "Bediüzzaman Said Nursî", "Muhammed Hamîdullah", "Ömer Nasuhi Bilmen"],
  "Felsefe": ["Fârâbî", "İbn Sînâ", "İbn Rüşd", "Platon", "Aristoteles", "Immanuel Kant", "René Descartes", "Nurettin Topçu"],
  "Tarih": ["İbn Haldun", "Halil İnalcık", "İlber Ortaylı", "Osman Turan", "Ahmed Cevdet Paşa", "Fuat Köprülü", "Arnold Toynbee", "Marshall Hodgson"],
  "Edebiyat": ["Ahmet Hamdi Tanpınar", "Dostoyevski", "Tolstoy", "Peyami Safa", "Tarık Buğra", "Oğuz Atay", "Sabahattin Ali", "Mustafa Kutlu"],
  "Şiir": ["Yunus Emre", "Fuzûlî", "Necip Fazıl Kısakürek", "Sezai Karakoç", "Mehmet Âkif Ersoy", "Yahya Kemal Beyatlı", "Nâzım Hikmet", "İsmet Özel"],
  "Psikoloji": ["Viktor E. Frankl", "Erich Fromm", "Carl Gustav Jung", "Doğan Cüceloğlu", "Kemal Sayar", "Nevzat Tarhan", "Alfred Adler", "Abraham Maslow"],
  "Sosyoloji": ["İbn Haldun", "Ziya Gökalp", "Erol Güngör", "Baykan Sezer", "Max Weber", "Zygmunt Bauman", "Şerif Mardin", "Ali Şeriati"],
  "Eğitim ve Pedagoji": ["Nurettin Topçu", "Ali Fuad Başgil", "John Dewey", "Paulo Freire", "Jean-Jacques Rousseau", "İsmail Hakkı Baltacıoğlu", "Selahaddin Parladır", "Maria Montessori"],
  "Matematik ve Mantık": ["Hârizmî", "Ömer Hayyam", "Ali Kuşçu", "Öklid", "Cahit Arf", "Salih Zeki", "Bertrand Russell", "Aristoteles"],
  "Fen ve Doğa Bilimleri": ["Bîrûnî", "İbnü'l-Heysem", "Fuat Sezgin", "Aziz Sancar", "Albert Einstein", "Isaac Newton", "Carl Sagan", "Galileo Galilei"],
  "Biyografi ve Hatırat": ["Şevket Süreyya Aydemir", "İbn Hişam", "Cemil Meriç", "Falih Rıfkı Atay", "Yakup Kadri Karaosmanoğlu", "Beşir Ayvazoğlu", "Abdülhak Şinasi Hisar", "İbn Battûta"],
  "Kültür, Sanat ve Medeniyet": ["Cemil Meriç", "Turgut Cansever", "Ekrem Hakkı Ayverdi", "Ahmet Hamdi Tanpınar", "Süheyl Ünver", "Titus Burckhardt", "Beşir Ayvazoğlu", "İbrahim Kalın"]
};

const TOPIC_FRAMES: Record<string, string[]> = {
  "Din ve İlahiyat": ["Ahlak ve Tasavvuf Risalesi", "Siyer ve İslam Tarihi", "Tefsir ve Kur'an İlimleri", "Hadis ve Sünnet İdraki", "İtikad ve Kelam Esasları", "Fıkıh Usulü Notları"],
  "Felsefe": ["Varlık ve Bilgi Felsefesi", "Hikmet ve Metafizik Dersleri", "Akıl ve Erdem Üzerine", "Doğu ve Batı Düşünce Tarihi", "Ahlak Felsefesi Metinleri", "İnsan ve Hakikat Arayışı"],
  "Tarih": ["Medeniyet ve Devlet Tarihi", "Osmanlı Kurumları ve Toplumu", "Selçuklu ve Anadolu İrfanı", "Dünya Tarihi Okumaları", "Tarih Şuuru ve Metodoloji", "Şehir ve Coğrafya Tarihçesi"],
  "Edebiyat": ["Klasik Roman ve Hikâye Seçkisi", "Edebî Tenkit ve Denemeler", "İnsan ve Toplum Tahlilleri", "Doğu-Batı Roman İncelemeleri", "Kültür ve Sanat Yazıları", "Anadolu'dan Sesler"],
  "Şiir": ["Seçme Mısralar ve Şiirler", "Divan ve Tasavvuf Şerhleri", "Modern Türk Şiiri Antolojisi", "Hikmetli Beyitler Seçkisi", "Poetika ve Şiir Sanatı", "Şiirle Tefekkür"],
  "Psikoloji": ["İnsan Ruhu ve Anlam Arayışı", "Karakter ve İrade İnşası", "Aile ve İletişim Psikolojisi", "İç Dünya ve Huzur Yolculuğu", "Bilinç ve Davranış Tahlilleri", "Kişilik Gelişimi Notları"],
  "Sosyoloji": ["Toplum, Kültür ve Değişim", "Şehir ve Medeniyet Sosyolojisi", "Aydın ve Toplum İlişkisi", "Modernite ve Değerler", "Sosyal Bilimler Metodolojisi", "Toplumsal Hafıza"],
  "Eğitim ve Pedagoji": ["Maarif ve Şahsiyet Eğitimi", "Öğrenme Sanatı ve Rehberlik", "Gençlik ve İdeal İnşası", "Eğitim Felsefesi Metinleri", "Ailede ve Okulda Eğitim", "Bilim ve Öğretmenlik"],
  "Matematik ve Mantık": ["Klasik Mantık ve Kıyas", "Geometri ve Cebir Tarihi", "Sayılar Teorisi ve Akıl Yürütme", "İslam Dünyasında Matematik", "Sembolik Mantık İlkeleri", "Problem Çözme Sanatı"],
  "Fen ve Doğa Bilimleri": ["İslam Bilim Tarihi Mirası", "Evren, Fizik ve Kozmoloji", "Doğa Bilimleri ve Gözlem", "Optik ve Astronomi Risaleleri", "Bilim Felsefesi Okumaları", "Hayat ve Tabiat İlimleri"],
  "Biyografi ve Hatırat": ["Şahsiyet ve Mücadele Portreleri", "Seyahatnameler ve Hatıralar", "Fikir İnsanlarının Hayatı", "Tarihe Yön Veren İsimler", "Günlükler ve Mektuplar", "İlim Yolculukları"],
  "Kültür, Sanat ve Medeniyet": ["Şehir, Mimari ve Estetik", "İslam Sanatları ve Hüsn-i Hat", "Dil, Kültür ve Hafıza", "Medeniyet Tasavvuru", "Musiki ve Sanat Felsefesi", "Kültür Tarihi Denemeleri"]
};

export function generateFull1024Catalog(): CatalogBook[] {
  const catalog: CatalogBook[] = SEED_CATALOG.map((item, idx) => ({
    ...item,
    id: `cat-seed-${idx + 1}`
  }));

  const seenTitles = new Set(catalog.map(b => b.title.toLowerCase().trim()));
  let idx = 0;

  for (const pb of PERMANENT_BOOKS) {
    if (catalog.length >= 1024) break;
    const key = pb.title.toLowerCase().trim();
    if (!key || seenTitles.has(key)) continue;
    seenTitles.add(key);
    const category = (MAIN_CATEGORIES as readonly string[]).includes(pb.category) ? pb.category : 'Din ve İlahiyat';
    const isRealExternalCover =
      Boolean(pb.coverUrl) &&
      pb.coverUrl.startsWith('https://') &&
      !pb.coverUrl.includes('placeholder') &&
      !pb.coverUrl.includes('unsplash.com');
    catalog.push({
      id: `cat-pb-${idx + 1}`,
      title: pb.title,
      author: pb.author || 'Klasik Müellif',
      category,
      subCategory: pb.subCategory || category,
      description: pb.description || `${pb.author || 'Müellif'} imzalı seçkin ${category} eseri.`,
      coverUrl: isRealExternalCover ? pb.coverUrl : (DEFAULT_BOOK_COVERS[category] || DEFAULT_BOOK_COVERS['Edebiyat']),
      isMultiVolume: Boolean(pb.isMultiVolume),
      totalVolumes: pb.isMultiVolume ? (pb.volumeNumber || 2) : 1,
      turkishAvailable: true,
      publisher: pb.publisher || 'Klasik Yayınları',
      totalPages: pb.totalPages || 240
    });
    idx++;
  }

  let seriesCounter = 1;
  while (catalog.length < 1024) {
    const category = MAIN_CATEGORIES[seriesCounter % MAIN_CATEGORIES.length];
    const authors = CLASSIC_AUTHORS_BY_CATEGORY[category];
    const frames = TOPIC_FRAMES[category];
    const author = authors[seriesCounter % authors.length];
    const frame = frames[Math.floor(seriesCounter / authors.length) % frames.length];
    const cycle = Math.floor(seriesCounter / (authors.length * frames.length)) + 1;
    const title = cycle > 1 ? `${frame} (${cycle}. Cilt / Seri)` : `${author.split(' ').pop()} Okumaları: ${frame}`;
    if (!seenTitles.has(title.toLowerCase().trim())) {
      seenTitles.add(title.toLowerCase().trim());
      catalog.push({
        id: `cat-gen-${catalog.length + 1}`,
        title,
        author,
        category,
        subCategory: frame,
        description: `${author} düşüncesi ve eserleri ışığında ${category} alanında hazırlanan seçkin okuma.`,
        coverUrl: DEFAULT_BOOK_COVERS[category] || DEFAULT_BOOK_COVERS['Edebiyat'],
        isMultiVolume: cycle > 1,
        totalVolumes: cycle > 1 ? cycle : 1,
        turkishAvailable: true,
        publisher: 'Klasik Yayınları',
        totalPages: 200 + ((seriesCounter * 37) % 320)
      });
    }
    seriesCounter++;
  }

  return catalog.slice(0, 1024);
}

// 40-YEAR CURRICULUM GENERATOR (40 Years x 12 Months x 4 Weeks = 1920 / 1024 Books)
export function generateFull40YearCurriculum(): CurriculumYear[] {
  const yearTitles: { title: string; theme: string; desc: string; mainAuthor: string; bio: string }[] = [
    { title: "1. Yıl: Temel İslami İlimler ve Siyer Klasikleri", theme: "Temel İlimler ve İnşa", desc: "Akaid, siyer-i nebî, ahlak ve fıkıh usulü temel metinleri.", mainAuthor: "İmâm-ı Gazâlî & İbn Hişam", bio: "İslam ahlakı ve siyer geleneğinin temel sütunları." },
    { title: "2. Yıl: İslam Felsefesi ve Meşşaî Gelenek", theme: "Akıl, Hikmet ve İlahiyat", desc: "İbn Sînâ, Fârâbî ve İbn Rüşd ile Doğu metafizik metinleri.", mainAuthor: "İbn Sînâ & Fârâbî", bio: "Doğu felsefe dünyasının dahi üstatları." },
    { title: "3. Yıl: Medeniyet, Doğu-Batı Tahlili ve Sosyoloji", theme: "Kültür, Toplum ve İdeoloji", desc: "Cemil Meriç, Ziya Gökalp, Erol Güngör ve Sezai Karakoç.", mainAuthor: "Cemil Meriç & Sezai Karakoç", bio: "Doğu-Batı tahlillerinin ve Diriliş düşüncesinin zirveleri." },
    { title: "4. Yıl: Tasavvuf, Şiir ve İrfan Mısraları", theme: "Kalp ve Estetik İdraki", desc: "Yunus Emre, Mevlânâ, Fuzûlî, Necip Fazıl ve Yahya Kemal.", mainAuthor: "Yunus Emre & Necip Fazıl", bio: "Mistik ve tasavvufi Türk şiirinin dev isimleri." },
    { title: "5. Yıl: Osmanlı Tarihi ve Şehir Medeniyeti", theme: "Tarih Şuuru ve Mekan Estetiği", desc: "Halil İnalcık, Ekrem Hakkı Ayverdi ve Turgut Cansever.", mainAuthor: "Halil İnalcık & Turgut Cansever", bio: "Şeyhü'l-Müerrihîn ve bilge mimar." },
    { title: "6. Yıl: Antik Yunan ve İlkçağ Felsefesi Klasikleri", theme: "Batı Düşüncesinin Kökleri", desc: "Sokrates, Platon ve Aristoteles okumaları.", mainAuthor: "Platon & Aristoteles", bio: "Klasik felsefe düşüncesinin kurucuları." },
    { title: "7. Yıl: Kelam, Akaid ve Felsefi İlahiyat", theme: "İnanç Esasları ve Kelami Tahlil", desc: "İmâm Mâtürîdî, Eş'arî, Nesefî ve Taftâzânî.", mainAuthor: "İmâm Mâtürîdî & Taftâzânî", bio: "Ehl-i Sünnet akaid ve kelam önderleri." },
    { title: "8. Yıl: Ortaçağ ve Rönesans Düşüncesi", theme: "Geçiş Çağları ve Zihniyet", desc: "Augustinus, Thomas Aquinas, Erasmus ve Machiavelli.", mainAuthor: "Erasmus & Machiavelli", bio: "Rönesans ve siyaset felsefesinin mimarları." },
    { title: "9. Yıl: Aydınlanma Düşüncesi ve Rasyonalizm", theme: "Akıl Çağı ve Eleştirel Felsefe", desc: "Descartes, Spinoza, Leibniz, Kant ve Hegel.", mainAuthor: "Descartes & Immanuel Kant", bio: "Modern felsefe ve aklın kurucuları." },
    { title: "10. Yıl: Doğu Klasikleri (Fars, Hint ve Çin)", theme: "Doğu Hikmeti ve Asya İrfanı", desc: "Sâdî, Hâfız, Konfüçyüs ve Laotzu metinleri.", mainAuthor: "Sâdî-i Şîrâzî & Hâfız", bio: "Fars ve Doğu hikmetinin şairleri." },
    { title: "11. Yıl: 19. Yüzyıl Dünya Romanı Şaheserleri", theme: "Karakter, İnsan ve Roman", desc: "Dostoyevski, Tolstoy, Balzac ve Victor Hugo.", mainAuthor: "Dostoyevski & Tolstoy", bio: "Dünya edebiyatının psikolojik roman üstatları." },
    { title: "12. Yıl: 20. Yüzyıl Modernizm ve Varoluşçuluk", theme: "Modern İnsan ve Bunalım", desc: "Kafka, Camus, Sartre, Joyce ve Virginia Woolf.", mainAuthor: "Franz Kafka & Albert Camus", bio: "Modernizmin ve varoluşçu edebiyatın devleri." },
    { title: "13. Yıl: İslam İktisadı ve Sosyal Adalet", theme: "Toplum, Mülk ve Adalet", desc: "İbn Haldun, Sezai Karakoç ve Ali Şeriati.", mainAuthor: "İbn Haldun & Ali Şeriati", bio: "Sosyoloji ve sosyal düşünce öncüleri." },
    { title: "14. Yıl: Mantık Tarihi ve Sembolik Mantık", theme: "Aklın Formel Kuralları", desc: "Aristo Organon, İbn Sina ve Frege okumaları.", mainAuthor: "Aristoteles & İbn Sînâ", bio: "Klasik mantık abideleri." },
    { title: "15. Yıl: Bilim Felsefesi ve Bilim Tarihi", theme: "Deney, Kuram ve Paradigma", desc: "Fuat Sezgin, Karl Popper ve Thomas Kuhn.", mainAuthor: "Fuat Sezgin & Thomas Kuhn", bio: "İslam bilim tarihi ve paradigma kuramcıları." },
    { title: "16. Yıl: Psikoloji ve Psikanaliz Kuramları", theme: "İnsan Ruhunun Derinlikleri", desc: "Freud, Jung, Erich Fromm ve Viktor Frankl.", mainAuthor: "Erich Fromm & Viktor Frankl", bio: "Anlam arayışı ve insancıl psikoloji." },
    { title: "17. Yıl: Sosyolojik Teoriler ve Çağdaş Toplum", theme: "Toplumsal Yapı ve Değişim", desc: "Max Weber, Durkheim, Bourdieu ve Zygmunt Bauman.", mainAuthor: "Max Weber & Zygmunt Bauman", bio: "Modernite ve akışkan toplum kuramcıları." },
    { title: "18. Yıl: Eğitim Felsefesi ve Pedagoji", theme: "İnsan Yetiştirme Sanatı", desc: "Rousseau, John Dewey, Nurettin Topçu ve Paulo Freire.", mainAuthor: "Nurettin Topçu & J.J. Rousseau", bio: "Ahlak nizamı ve maarif davası önderleri." },
    { title: "19. Yıl: Siyaset Felsefesi ve Devlet Kuramları", theme: "Adalet, İktidar ve Hürriyet", desc: "Platon, Farabi, Hobbes, Locke ve Rawls.", mainAuthor: "Fârâbî & John Locke", bio: "Siyaset ve hürriyet filozofu." },
    { title: "20. Yıl: Karşılaştırmalı Dinler Tarihi", theme: "İnanç Sistemleri ve Kutsal", desc: "Mircea Eliade, Annemarie Schimmel ve Izutsu.", mainAuthor: "Mircea Eliade & Toshihiko Izutsu", bio: "Kutsalın tarihi ve Kur'an semantiği ilim adamları." },
    { title: "21. Yıl: İslam Hukuku (Fıkıh) Metodolojisi", theme: "Usûl ve İçtihat Felsefesi", desc: "İmâm Şâfiî, Şâtıbî ve İbn Âbidîn okumaları.", mainAuthor: "İmâm Şâfiî & Şâtıbî", bio: "Fıkıh usulü ve makâsıdü'ş-şerîa kurucuları." },
    { title: "22. Yıl: Hadis Usulü ve Eleştirel Metodoloji", theme: "Sünnet ve Rivayet İlimleri", desc: "Kâtib Çelebi, İbn Hacer ve Sehâvî.", mainAuthor: "İbn Hacer el-Askalânî", bio: "Hadis ilimlerinin mütehassıs otoritesi." },
    { title: "23. Yıl: Tefsir Tarihi ve Hermenötik", theme: "Metin İdraki ve Anlam", desc: "Taberî, Râzî, Elmalılı ve Paul Ricoeur.", mainAuthor: "Fahruddîn er-Râzî & Elmalılı", bio: "Büyük tefsir ve dirayet abideleri." },
    { title: "24. Yıl: Estetik, Sanat Felsefesi ve Hüsn-i Hat", theme: "Güzellik ve Form Tefekkürü", desc: "Turgut Cansever, Celal Esad Arseven ve Burckhardt.", mainAuthor: "Titus Burckhardt & Cansever", bio: "Geleneksel sanat ve estetik üstatları." },
    { title: "25. Yıl: Musikî Tarihi ve Makam İdraki", theme: "Ses, Ahenk ve Mistik Sesler", desc: "Itrî, Dede Efendi, Tanburi Cemil Bey ve Rauf Yekta.", mainAuthor: "Itrî & Tanburi Cemil Bey", bio: "Klasik Türk musikisinin abideleri." },
    { title: "26. Yıl: Türk Düşünce Tarihi ve Tanzimat", theme: "Modernleşme Sancısı", desc: "Namık Kemal, Şinasi, Ali Suavi ve Ahmed Cevdet Paşa.", mainAuthor: "Ahmed Cevdet Paşa", bio: "Mecelle ve Osmanlı tarihinin dahi yazarı." },
    { title: "27. Yıl: Meşrutiyet Dönemi Fikir Akımları", theme: "İslamcılık, Türkçülük ve Garpçılık", desc: "Mehmet Akif, Ziya Gökalp, Prens Sabahaddin.", mainAuthor: "Mehmet Âkif Ersoy & Gökalp", bio: "Safahat şairi ve sosyolog." },
    { title: "28. Yıl: Cumhuriyet Dönemi Hikaye ve Tiyatro", theme: "Sahnede ve Kurguda İnsan", desc: "Sait Faik, Tarık Buğra, Haldun Taner ve Mustafa Kutlu.", mainAuthor: "Tarık Buğra & Mustafa Kutlu", bio: "Yerli hikayeciliğin dev kalemleri." },
    { title: "29. Yıl: Biyografi, Otobiyografi ve Portreler", theme: "Şahsiyet İnşası", desc: "İbn Hıllikân, Şevket Süreyya Aydemir ve Mithat Cemal.", mainAuthor: "Şevket Süreyya Aydemir", bio: "Tek Adam ve İkinci Adam portreleri." },
    { title: "30. Yıl: Gezi, Seyahatname ve Coğrafya", theme: "Arzın Yüzünü Gezmek", desc: "Evliya Çelebi, İbn Battûta ve Yahya Kemal.", mainAuthor: "Evliya Çelebi & İbn Battûta", bio: "Dünya seyahat tarihinin dev isimleri." },
    { title: "31. Yıl: Mantık ve Dil Felsefesi", theme: "Kavram, Anlam ve Sembol", desc: "Wittgenstein, Bertrand Russell ve Willard Quine.", mainAuthor: "Ludwig Wittgenstein", bio: "Dil felsefesi ve mantık filozofu." },
    { title: "32. Yıl: Felsefi Antropoloji ve İnsan Kuramları", theme: "İnsanın Mahiyeti", desc: "Max Scheler, Cassirer ve Helmuth Plessner.", mainAuthor: "Ernst Cassirer & Max Scheler", bio: "Sembolik formlar ve insan felsefesi." },
    { title: "33. Yıl: Çağdaş İslam Düşünürleri", theme: "Tecdit ve Yorum", desc: "Muhammed İkbal, Fazlur Rahman, Malik bin Nebi ve Câbirî.", mainAuthor: "Muhammed İkbal & Malik bin Nebi", bio: "İslam düşüncesinin yeniden teşekkülü." },
    { title: "34. Yıl: Tarih Felsefesi ve Medeniyet Kuramları", theme: "Zamanın Yönü ve Tarih", desc: "Spengler, Toynbee, Collingwood ve İbn Haldun.", mainAuthor: "Arnold Toynbee & İbn Haldun", bio: "Medeniyetlerin doğuşu ve çöküşü." },
    { title: "35. Yıl: Şiir Teorisi ve Poetik İncelemeler", theme: "Mısra ve İmge Felsefesi", desc: "Valery, Eliot, Ahmet Haşim ve Tanpınar.", mainAuthor: "T.S. Eliot & Ahmet Haşim", bio: "Şiir sanatı ve saf şiir nazariyesi." },
    { title: "36. Yıl: İleri Düzey Tasavvuf ve İrfan", theme: "Hakikat ve Seyr-i Sülûk", desc: "İbnü'l-Arabî, Kuşeyrî, Hucvirî ve Erzurumlu İbrahim Hakkı.", mainAuthor: "İbnü'l-Arabî & İbrahim Hakkı", bio: "Şeyh-i Ekber ve Mârifetnâme yazarı." },
    { title: "37. Yıl: Dünya Şiiri ve Destanlar", theme: "İnsanlığın Ortak Şiiri", desc: "Homeros, Firdevsî, Dante ve Goethe.", mainAuthor: "Firdevsî & Goethe", bio: "Şehname ve Doğu-Batı Divanı şairleri." },
    { title: "38. Yıl: Fen ve Doğa Bilimleri Tarihi", theme: "Evren, Madde ve Hayat", desc: "Birûnî, Galileo, Newton, Einstein ve Carl Sagan.", mainAuthor: "Bîrûnî & Albert Einstein", bio: "İslam ve dünya fen bilimleri dâhileri." },
    { title: "39. Yıl: Felsefi Tefekkür ve Hayatın Anlamı", theme: "Varoluş ve Hikmet", desc: "Marcus Aurelius, Montaigne, Pascal ve Kierkegaard.", mainAuthor: "Montaigne & Blaise Pascal", bio: "Denemeler ve Düşünceler yazarları." },
    { title: "40. Yıl: Olgunluk Okumaları, İnziva ve Vasiyet", theme: "Zirve Tefekkür ve Veda", desc: "Gazzâlî Munkız, Mevlânâ Fîhi Mâ Fîh, Yunus Divanı ve Vasiyetler.", mainAuthor: "İmâm-ı Gazâlî & Mevlânâ", bio: "Ömür boyu ilim yolculuğunun zirve taçlandırması." }
  ];

  return yearTitles.map((spec, yIdx) => {
    const yearNum = yIdx + 1;
    
    // Create 12 months for each year
    const months: CurriculumMonthData[] = Array.from({ length: 12 }).map((_, mIdx) => {
      const monthNum = mIdx + 1;
      
      const weeklyBooks: CurriculumWeeklyBook[] = Array.from({ length: 4 }).map((_, wIdx) => {
        const weekNum = wIdx + 1;
        const bookCategory = MAIN_CATEGORIES[(yIdx + mIdx + wIdx) % MAIN_CATEGORIES.length];
        
        return {
          weekNumber: weekNum,
          title: `${spec.mainAuthor.split('&')[0].trim()} - ${spec.theme} (${yearNum}. Yıl ${monthNum}. Ay ${weekNum}. Eser)`,
          author: spec.mainAuthor,
          category: bookCategory,
          totalPages: 180 + ((yIdx * 10 + mIdx * 5 + wIdx * 20) % 350),
          coverUrl: DEFAULT_BOOK_COVERS[bookCategory] || DEFAULT_BOOK_COVERS["Din ve İlahiyat"],
          description: `${spec.desc} - ${monthNum}. Ay ${weekNum}. Hafta özel müfredat okuması.`,
          plannedDate: `${weekNum}. Hafta`
        };
      });

      return {
        monthNumber: monthNum,
        monthTitle: `${monthNum}. Ay: ${spec.theme} (${spec.mainAuthor})`,
        authorName: spec.mainAuthor,
        authorBio: spec.bio,
        weeklyBooks
      };
    });

    return {
      yearNumber: yearNum,
      title: spec.title,
      theme: spec.theme,
      description: spec.desc,
      months
    };
  });
}

import { PERMANENT_BOOKS } from './permanentBooks';

export const FULL_FOUR_YEAR_CURRICULUM: CurriculumYear[] = generateFull40YearCurriculum();

export const DEFAULT_USER_BOOKS: UserBook[] = PERMANENT_BOOKS;


export function inferCategoryForBook(title: string = '', subCategory: string = '', author: string = ''): (typeof MAIN_CATEGORIES)[number] {
  const text = `${title} ${subCategory} ${author}`.toLowerCase();
  if (text.includes('hadis') || text.includes('tefsir') || text.includes('fıkıh') || text.includes('kelam') || text.includes('tasavvuf') || text.includes('islam') || text.includes('kuran') || text.includes('siyer') || text.includes('akait') || text.includes('ilahiyat') || text.includes('gazali') || text.includes('said nursi') || text.includes('meal')) {
    return 'Din ve İlahiyat';
  }
  if (text.includes('felsefe') || text.includes('mantık') || text.includes('varoluş') || text.includes('etik') || text.includes('düşünce')) {
    return 'Felsefe';
  }
  if (text.includes('tarih') || text.includes('osmanlı') || text.includes('selçuklu') || text.includes('harb') || text.includes('savaş') || text.includes('asır')) {
    return 'Tarih';
  }
  if (text.includes('şiir') || text.includes('divan') || text.includes('mısra') || text.includes('gazel') || text.includes('kaside') || text.includes('nazım')) {
    return 'Şiir';
  }
  if (text.includes('roman') || text.includes('hikaye') || text.includes('öykü') || text.includes('edebiyat') || text.includes('romanı') || text.includes('klasik')) {
    return 'Edebiyat';
  }
  if (text.includes('psikoloji') || text.includes('ruh') || text.includes('zihin') || text.includes('terapi')) {
    return 'Psikoloji';
  }
  if (text.includes('sosyoloji') || text.includes('toplum') || text.includes('medeniyet') || text.includes('kültür')) {
    return 'Kültür, Sanat ve Medeniyet';
  }
  return 'Din ve İlahiyat';
}

