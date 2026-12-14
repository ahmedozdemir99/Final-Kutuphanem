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

import rawCatalog1024 from './catalog1024.json';

function createDefaultCategoryCover(label: string, bgStart: string, bgEnd: string, gold: string): string {
  const safeLabel = label.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" data-dk-default="1" width="360" height="540" viewBox="0 0 360 540"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${bgStart}"/><stop offset="100%" stop-color="${bgEnd}"/></linearGradient></defs><rect width="360" height="540" fill="url(#g)"/><rect x="18" y="18" width="324" height="504" rx="8" fill="none" stroke="${gold}" stroke-width="2" stroke-opacity="0.72"/><rect x="28" y="28" width="304" height="484" rx="4" fill="none" stroke="${gold}" stroke-width="0.9" stroke-opacity="0.38"/><path d="M24 0V540" stroke="#000" stroke-opacity="0.28" stroke-width="14"/><circle cx="180" cy="195" r="56" fill="none" stroke="${gold}" stroke-width="1.5" stroke-opacity="0.65"/><circle cx="180" cy="195" r="44" fill="none" stroke="${gold}" stroke-width="0.9" stroke-opacity="0.4"/><text x="180" y="206" text-anchor="middle" fill="${gold}" font-size="32" font-family="Georgia, serif">✦</text><text x="180" y="316" text-anchor="middle" fill="#FAF0DE" font-size="22" font-weight="bold" font-family="Georgia, serif">${safeLabel.slice(0, 24)}</text><path d="M96 346H264" stroke="${gold}" stroke-width="1.2" stroke-opacity="0.6"/><text x="180" y="458" text-anchor="middle" fill="${gold}" font-size="11" letter-spacing="3" font-family="sans-serif">KLASİK KÜLLİYAT</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const DEFAULT_BOOK_COVERS: Record<string, string> = {
  "Din ve İlahiyat": createDefaultCategoryCover("Din ve İlahiyat", "#0B4D38", "#04291D", "#DFBE6F"),
  "Felsefe": createDefaultCategoryCover("Felsefe", "#6C4514", "#331E08", "#ECC682"),
  "Tarih": createDefaultCategoryCover("Tarih", "#6B261C", "#2F100B", "#E4B879"),
  "Edebiyat": createDefaultCategoryCover("Edebiyat", "#742C3C", "#3A121B", "#E8C693"),
  "Şiir": createDefaultCategoryCover("Şiir", "#4F2458", "#240F29", "#E6BEE2"),
  "Psikoloji": createDefaultCategoryCover("Psikoloji", "#1B4E75", "#0C253B", "#9AC8EE"),
  "Sosyoloji": createDefaultCategoryCover("Sosyoloji", "#3B3749", "#1B1824", "#D4C6AA"),
  "Eğitim ve Pedagoji": createDefaultCategoryCover("Eğitim", "#1A5B47", "#0B2C22", "#B5DEC8"),
  "Matematik ve Mantık": createDefaultCategoryCover("Mantık", "#253C6B", "#101B34", "#BFD2F5"),
  "Fen ve Doğa Bilimleri": createDefaultCategoryCover("Bilim", "#17545E", "#09272D", "#A8DFDE"),
  "Biyografi ve Hatırat": createDefaultCategoryCover("Hatırat", "#61392B", "#2B1710", "#E4C1A3"),
  "Kültür, Sanat ve Medeniyet": createDefaultCategoryCover("Medeniyet", "#6B2840", "#2E0F1B", "#DFBD7F")
};

// Return full curated 1024-book catalog with real verified covers
export function generateFull1024Catalog(): CatalogBook[] {
  return rawCatalog1024 as CatalogBook[];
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

