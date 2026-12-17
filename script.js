(() => {
  "use strict";

  document.documentElement.classList.add("js");

  // --- Instagram content (stories + posts) ---------------------------------
  // Each item links to the real post on @gym.asadullo.gulomov.
  const POSTS = [
    {
      img: "images/insta_school_1.jpg",
      url: "https://www.instagram.com/p/DeL5_DJzo-W/",
      date: { ru: "7 октября 2026", tj: "7 октябри 2026", en: "October 7, 2026" },
      label: { ru: "День языка", tj: "Рӯзи забон", en: "Language Day" },
      title: {
        ru: "День государственного языка в гимназии",
        tj: "Рӯзи забони давлатӣ дар гимназия",
        en: "State Language Day at the gymnasium"
      },
      text: {
        ru: "В гимназии отметили День государственного языка Республики Таджикистан.",
        tj: "Дар гимназия Рӯзи забони давлатии Ҷумҳурии Тоҷикистон таҷлил гардид.",
        en: "The gymnasium celebrated the State Language Day of the Republic of Tajikistan."
      }
    },
    {
      img: "images/insta_school_3.jpg",
      url: "https://www.instagram.com/p/DeKAjqkTMpl/",
      date: { ru: "6 октября 2026", tj: "6 октябри 2026", en: "October 6, 2026" },
      label: { ru: "День учителя", tj: "Рӯзи омӯзгор", en: "Teachers' Day" },
      title: { ru: "Чествование учителей", tj: "Эҳтироми омӯзгорон", en: "Honouring our teachers" },
      text: {
        ru: "Праздничное мероприятие, посвящённое Дню учителя.",
        tj: "Чорабинии идона бахшида ба Рӯзи омӯзгор.",
        en: "A celebration dedicated to Teachers' Day."
      }
    },
    {
      img: "images/insta_school_4.jpg",
      url: "https://www.instagram.com/p/DeGZ3IyTyc6/",
      date: { ru: "4 октября 2026", tj: "4 октябри 2026", en: "October 4, 2026" },
      label: { ru: "11 «А»", tj: "11 «А»", en: "Class 11 A" },
      title: {
        ru: "Поздравление от 11 «А» класса",
        tj: "Табрикоти синфи 11 «А»",
        en: "Greetings from class 11 A"
      },
      text: {
        ru: "Ученица 11 «А» Мадина Курбонова поздравила учителей с Днём учителя.",
        tj: "Хонандаи синфи 11 «А» Қурбонова Мадина омӯзгоронро бо Рӯзи омӯзгор табрик намуд.",
        en: "Madina Kurbonova of class 11 A congratulated the teachers on Teachers' Day."
      }
    },
    {
      img: "images/insta_school_5.jpg",
      url: "https://www.instagram.com/p/DeGXDteTBUE/",
      date: { ru: "4 октября 2026", tj: "4 октябри 2026", en: "October 4, 2026" },
      label: { ru: "11 «Г»", tj: "11 «Г»", en: "Class 11 G" },
      title: {
        ru: "Видеопоздравление от 11 «Г» класса",
        tj: "Табрикоти видеоии синфи 11 «Г»",
        en: "Video greeting from class 11 G"
      },
      text: {
        ru: "Ученики 11 «Г» подготовили видеопоздравление для учителей гимназии.",
        tj: "Хонандагони синфи 11 «Г» барои омӯзгорони гимназия табрикоти видеоӣ омода карданд.",
        en: "Students of class 11 G prepared a video greeting for the gymnasium's teachers."
      }
    },
    {
      img: "images/insta_school_6.jpg",
      url: "https://www.instagram.com/p/DeF7p3tzmVX/",
      date: { ru: "4 октября 2026", tj: "4 октябри 2026", en: "October 4, 2026" },
      label: { ru: "Праздники", tj: "Ҷашнҳо", en: "Holidays" },
      title: {
        ru: "Национальные праздники и молодёжь",
        tj: "Иди миллӣ ва насли наврас",
        en: "National holidays and young people"
      },
      text: {
        ru: "Гимназисты участвуют в общенациональных праздниках и просветительских мероприятиях.",
        tj: "Хонандагони гимназия дар ҷашнҳои умумидавлатӣ ва чорабиниҳои тарбиявӣ ширкат меварзанд.",
        en: "Students take part in national celebrations and educational events."
      }
    },
    {
      img: "images/insta_school_7.jpg",
      url: "https://www.instagram.com/p/DeNldQuzTau/",
      date: null,
      label: { ru: "История", tj: "Таърих", en: "History" },
      title: {
        ru: "Знакомство с достижениями страны",
        tj: "Шиносоӣ бо дастовардҳои кишвар",
        en: "Learning about the country's achievements"
      },
      text: {
        ru: "Изучение истории и культурного наследия страны.",
        tj: "Омӯзиши таърих ва мероси фарҳангии кишвар.",
        en: "Studying the history and cultural heritage of the country."
      }
    }
  ];

  // --- Translations -------------------------------------------------------
  const T = {
    ru: {
      doc_title: "Гимназия имени Асадулло Гуломова — Душанбе",
      skip: "Перейти к содержанию",
      brand1: "Гимназия имени",
      brand2: "Асадулло Гуломова",
      nav_about: "О гимназии",
      nav_values: "Ценности",
      nav_events: "События",
      nav_gallery: "Галерея",
      nav_contacts: "Контакты",
      menu: "Меню",
      close: "Закрыть",
      prev: "Назад",
      next: "Дальше",
      theme: "Сменить тему",
      admission: "Приём документов на 2026/2027 учебный год открыт",
      hero_title1: "Гимназия имени",
      hero_title2: "Асадулло Гуломова",
      hero_text: "Государственная гимназия в Душанбе, район Исмоили Сомони. Обучение на таджикском, русском и английском языках.",
      cta_about: "О гимназии",
      cta_insta: "Мы в Instagram",
      hero_alt: "Ученики гимназии в классе",
      hero_badge: "Знания. Личность. Будущее.",
      stories_h: "Сторис из Instagram",
      stories_hint: "Нажмите, чтобы открыть",
      city_alt: "Центр Душанбе с монументом Исмоили Сомони и флагштоком",
      city_kicker: "Душанбе, район Исмоили Сомони",
      fact_langs: "языка обучения: таджикский, русский и английский",
      fact_olymp: "призёров городских и республиканских олимпиад",
      fact_insta: "подписчика в Instagram гимназии",
      fact_name: "прежний номер: Гимназия № 9 имени Низами Гянджеви",
      about_eyebrow: "О гимназии",
      about_h: "Школа, где учат знать и уметь",
      about_lead: "Гимназия объединяет академические традиции, современные методики обучения и насыщенную школьную жизнь.",
      about_p: "Уроки, проекты, олимпиады и школьные праздники складываются в одну систему: ученик получает знания и учится применять их.",
      about_side: "Кроме учебной программы гимназисты учатся критически мыслить, создавать новое и работать в команде.",
      about_alt: "Педагоги гимназии на торжественном мероприятии",
      library_alt: "Национальная библиотека Таджикистана и фонтаны, Душанбе",
      library_cap: "Национальная библиотека Таджикистана, Душанбе",
      values_eyebrow: "Ценности",
      values_h: "Три опоры гимназии",
      values_intro: "На этих направлениях строятся учёба и воспитание.",
      v1: "Глубокие знания",
      v1p: "Фундаментальное изучение точных и гуманитарных дисциплин, языковая подготовка и интерес к исследованиям.",
      v2: "Сильная личность",
      v2p: "Воспитание характера, ответственности, патриотизма, честности и уважения к традициям.",
      v3: "Уверенное будущее",
      v3p: "Подготовка к поступлению в ведущие вузы страны и мира.",
      lead_eyebrow: "Руководство",
      lead_h: "Руководство и педагоги",
      lead_p: "Руководство гимназии объединяет педагогов, учеников и родителей вокруг общей цели: качественного образования и воспитания граждан Республики Таджикистан.",
      lead_note: "Индивидуальный подход к каждому ученику и требовательность к себе — основа работы педагогического коллектива.",
      lead_alt: "Выступление на мероприятии гимназии",
      insta_text: "Новости, фото и видео с мероприятий гимназии.",
      insta_followers: "подписчика",
      insta_city: "Душанбе",
      insta_follow: "Подписаться",
      events_h: "События",
      events_intro: "Последние публикации гимназии. Нажмите на карточку, чтобы открыть пост.",
      open_post: "Открыть публикацию",
      open_insta: "Открыть в Instagram",
      gallery_h: "Галерея",
      gallery_intro: "Фотографии с уроков, праздников и школьных мероприятий.",
      g_fest: "Праздник во дворе гимназии",
      g_speech: "Ученицы выступают на школьной линейке",
      g_building: "Здание гимназии",
      contact_eyebrow: "Контакты",
      contact_h: "Приходите к нам",
      contact_addr: "Адрес",
      contact_place: "г. Душанбе, район Исмоили Сомони, Таджикистан",
      contact_map: "Открыть на карте",
      footer_name: "Гимназия имени Асадулло Гуломова",
      footer_former: "Ранее — Гимназия № 9 имени Низами Гянджеви",
      footer_copy: "© 2026 Гимназия имени Асадулло Гуломова, Душанбе",
      footer_credits: "Фото Душанбе: Wikimedia Commons, лицензии CC BY и CC BY-SA. Авторы указаны на фотографиях.",
      dock_home: "Главная",
      dock_about: "О нас",
      dock_gallery: "Галерея",
      dock_contacts: "Контакты"
    },

    tj: {
      doc_title: "Гимназияи ба номи Асадулло Ғуломов — Душанбе",
      skip: "Гузариш ба мундариҷа",
      brand1: "Гимназияи ба номи",
      brand2: "Асадулло Ғуломов",
      nav_about: "Дар бораи мо",
      nav_values: "Арзишҳо",
      nav_events: "Рӯйдодҳо",
      nav_gallery: "Галерея",
      nav_contacts: "Тамос",
      menu: "Меню",
      close: "Пӯшидан",
      prev: "Ба қафо",
      next: "Минбаъд",
      theme: "Иваз кардани мавзӯъ",
      admission: "Қабули ҳуҷҷатҳо барои соли таҳсили 2026/2027 кушода аст",
      hero_title1: "Гимназияи ба номи",
      hero_title2: "Асадулло Ғуломов",
      hero_text: "Гимназияи давлатӣ дар шаҳри Душанбе, ноҳияи Исмоили Сомонӣ. Таълим бо забонҳои тоҷикӣ, русӣ ва англисӣ.",
      cta_about: "Дар бораи гимназия",
      cta_insta: "Мо дар Instagram",
      hero_alt: "Хонандагони гимназия дар синф",
      hero_badge: "Дониш. Шахсият. Оянда.",
      stories_h: "Сторисҳо аз Instagram",
      stories_hint: "Барои кушодан пахш кунед",
      city_alt: "Маркази Душанбе бо пайкараи Исмоили Сомонӣ ва парчамдор",
      city_kicker: "Душанбе, ноҳияи Исмоили Сомонӣ",
      fact_langs: "забони таълим: тоҷикӣ, русӣ ва англисӣ",
      fact_olymp: "ғолибони олимпиадаҳои шаҳрӣ ва ҷумҳуриявӣ",
      fact_insta: "обуначӣ дар Instagram-и гимназия",
      fact_name: "рақами пештара: Гимназияи № 9 ба номи Низомии Ганҷавӣ",
      about_eyebrow: "Дар бораи гимназия",
      about_h: "Мактабе, ки донистан ва тавонистанро меомӯзонад",
      about_lead: "Гимназия анъанаҳои таълимӣ, усулҳои муосири дарсдиҳӣ ва ҳаёти рангини мактабиро муттаҳид мекунад.",
      about_p: "Дарсҳо, лоиҳаҳо, олимпиадаҳо ва ҷашнҳои мактабӣ як низомро ташкил медиҳанд: хонанда дониш мегирад ва истифодаи онро меомӯзад.",
      about_side: "Ғайр аз барномаи таълимӣ хонандагон интиқодӣ андешидан, офаридани навовариҳо ва ҳамкорӣ дар дастаро меомӯзанд.",
      about_alt: "Омӯзгорони гимназия дар чорабинии тантанавӣ",
      library_alt: "Китобхонаи миллии Тоҷикистон ва фаввораҳо, Душанбе",
      library_cap: "Китобхонаи миллии Тоҷикистон, Душанбе",
      values_eyebrow: "Арзишҳо",
      values_h: "Се такягоҳи гимназия",
      values_intro: "Таълим ва тарбия ба ин самтҳо асос ёфтааст.",
      v1: "Дониши амиқ",
      v1p: "Омӯзиши бунёдии фанҳои дақиқ ва гуманитарӣ, азхудкунии забонҳо ва шавқ ба пажӯҳишҳои илмӣ.",
      v2: "Шахсияти комил",
      v2p: "Тарбияи хислат, масъулиятшиносӣ, ватандӯстӣ, ростқавлӣ ва эҳтиром ба анъанаҳо.",
      v3: "Ояндаи боэътимод",
      v3p: "Омодагӣ ба дохилшавӣ ба донишгоҳҳои пешсафи кишвар ва ҷаҳон.",
      lead_eyebrow: "Роҳбарият",
      lead_h: "Роҳбарият ва омӯзгорон",
      lead_p: "Роҳбарияти гимназия омӯзгорон, хонандагон ва волидонро гирди ҳадафи ягона сарҷамъ мекунад: таҳсилоти босифат ва тарбияи шаҳрвандони Ҷумҳурии Тоҷикистон.",
      lead_note: "Муносибати инфиродӣ ба ҳар як хонанда ва талабкорӣ нисбат ба худ асоси кори ҳайати омӯзгорон аст.",
      lead_alt: "Баромад дар чорабинии гимназия",
      insta_text: "Хабарҳо, аксҳо ва наворҳои чорабиниҳои гимназия.",
      insta_followers: "обуначӣ",
      insta_city: "Душанбе",
      insta_follow: "Обуна шудан",
      events_h: "Рӯйдодҳо",
      events_intro: "Нашрҳои охирини гимназия. Барои кушодани нашр кортро пахш кунед.",
      open_post: "Дидани нашр",
      open_insta: "Кушодан дар Instagram",
      gallery_h: "Галерея",
      gallery_intro: "Аксҳо аз дарсҳо, ҷашнҳо ва чорабиниҳои мактабӣ.",
      g_fest: "Ҷашн дар ҳавлии гимназия",
      g_speech: "Баромади хонандагон дар саф",
      g_building: "Бинои гимназия",
      contact_eyebrow: "Тамос",
      contact_h: "Ба назди мо биёед",
      contact_addr: "Суроға",
      contact_place: "ш. Душанбе, ноҳияи Исмоили Сомонӣ, Тоҷикистон",
      contact_map: "Дидан дар харита",
      footer_name: "Гимназияи ба номи Асадулло Ғуломов",
      footer_former: "Пештар — Гимназияи № 9 ба номи Низомии Ганҷавӣ",
      footer_copy: "© 2026 Гимназияи ба номи Асадулло Ғуломов, Душанбе",
      footer_credits: "Аксҳои Душанбе: Wikimedia Commons, иҷозатномаҳои CC BY ва CC BY-SA. Муаллифон дар аксҳо зикр шудаанд.",
      dock_home: "Асосӣ",
      dock_about: "Оид ба мо",
      dock_gallery: "Галерея",
      dock_contacts: "Тамос"
    },

    en: {
      doc_title: "Asadullo Gulomov Gymnasium — Dushanbe",
      skip: "Skip to content",
      brand1: "Gymnasium named after",
      brand2: "Asadullo Gulomov",
      nav_about: "About",
      nav_values: "Values",
      nav_events: "Events",
      nav_gallery: "Gallery",
      nav_contacts: "Contact",
      menu: "Menu",
      close: "Close",
      prev: "Previous",
      next: "Next",
      theme: "Switch theme",
      admission: "Admissions for the 2026/2027 school year are open",
      hero_title1: "Gymnasium named after",
      hero_title2: "Asadullo Gulomov",
      hero_text: "A state gymnasium in Dushanbe, Ismoili Somoni district. Teaching in Tajik, Russian and English.",
      cta_about: "About the school",
      cta_insta: "Find us on Instagram",
      hero_alt: "Gymnasium students in a classroom",
      hero_badge: "Knowledge. Character. Future.",
      stories_h: "Instagram stories",
      stories_hint: "Tap to open",
      city_alt: "Central Dushanbe with the Ismoil Somoni monument and the flagpole",
      city_kicker: "Dushanbe, Ismoili Somoni district",
      fact_langs: "languages of instruction: Tajik, Russian and English",
      fact_olymp: "prize winners of city and national olympiads",
      fact_insta: "followers on the gymnasium's Instagram",
      fact_name: "former number: Gymnasium No. 9 named after Nizami Ganjavi",
      about_eyebrow: "About",
      about_h: "A school that teaches knowing and doing",
      about_lead: "The gymnasium combines academic tradition, modern teaching methods and an active school life.",
      about_p: "Lessons, projects, olympiads and school celebrations form one system: students gain knowledge and learn to use it.",
      about_side: "Beyond the curriculum, students learn to think critically, build new things, and work as a team.",
      about_alt: "Gymnasium teachers at a formal ceremony",
      library_alt: "The National Library of Tajikistan and fountains, Dushanbe",
      library_cap: "National Library of Tajikistan, Dushanbe",
      values_eyebrow: "Values",
      values_h: "Three pillars of the gymnasium",
      values_intro: "Teaching and upbringing rest on these directions.",
      v1: "Deep knowledge",
      v1p: "Rigorous study of sciences and humanities, language training and an interest in research.",
      v2: "Strong character",
      v2p: "Building character, responsibility, patriotism, honesty and respect for tradition.",
      v3: "A confident future",
      v3p: "Preparation for admission to leading universities in Tajikistan and abroad.",
      lead_eyebrow: "Leadership",
      lead_h: "Leadership and teachers",
      lead_p: "The gymnasium's leadership brings teachers, students and parents together around one goal: quality education and the upbringing of citizens of the Republic of Tajikistan.",
      lead_note: "Teachers work with each student individually and hold themselves to high standards.",
      lead_alt: "A speech at a gymnasium event",
      insta_text: "News, photos and videos from the gymnasium's events.",
      insta_followers: "followers",
      insta_city: "Dushanbe",
      insta_follow: "Follow",
      events_h: "Events",
      events_intro: "Recent posts from the gymnasium. Select a card to open the post.",
      open_post: "Open the post",
      open_insta: "Open in Instagram",
      gallery_h: "Gallery",
      gallery_intro: "Photos from lessons, celebrations and school events.",
      g_fest: "A celebration in the gymnasium courtyard",
      g_speech: "Students speaking at a school assembly",
      g_building: "The gymnasium building",
      contact_eyebrow: "Contact",
      contact_h: "Come and visit",
      contact_addr: "Address",
      contact_place: "Dushanbe, Ismoili Somoni district, Tajikistan",
      contact_map: "Open in maps",
      footer_name: "Asadullo Gulomov Gymnasium",
      footer_former: "Formerly Gymnasium No. 9 named after Nizami Ganjavi",
      footer_copy: "© 2026 Asadullo Gulomov Gymnasium, Dushanbe",
      footer_credits: "Photos of Dushanbe: Wikimedia Commons, CC BY and CC BY-SA licences. Authors are credited on each photo.",
      dock_home: "Home",
      dock_about: "About",
      dock_gallery: "Gallery",
      dock_contacts: "Contact"
    }
  };

  const LANG_KEY = "gymnasium-language";
  const THEME_KEY = "gymnasium-theme";
  const htmlLang = { ru: "ru", tj: "tg", en: "en" };
  let lang = "ru";

  const icons = () => {
    if (window.lucide?.createIcons) {
      window.lucide.createIcons({ attrs: { "stroke-width": 1.75, "aria-hidden": "true" } });
    }
  };

  const esc = s =>
    String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  // --- Render stories and posts -------------------------------------------
  const storiesRow = document.getElementById("storiesRow");
  const postsEl = document.getElementById("posts");

  function renderInstagram() {
    storiesRow.innerHTML = POSTS.map(
      (p, i) => `
      <li class="story">
        <button type="button" data-story="${i}">
          <span class="story-ring"><img src="${p.img}" alt="" loading="lazy" width="84" height="84" /></span>
          <span class="story-label">${esc(p.label[lang])}</span>
        </button>
      </li>`
    ).join("");

    postsEl.innerHTML = POSTS.map(
      p => `
      <a class="post reveal" href="${p.url}" target="_blank" rel="noopener">
        <span class="post-media">
          <img src="${p.img}" alt="" loading="lazy" />
          <span class="post-ig"><i data-lucide="instagram"></i></span>
        </span>
        <span class="post-body">
          ${p.date ? `<time>${esc(p.date[lang])}</time>` : ""}
          <h3>${esc(p.title[lang])}</h3>
          <p>${esc(p.text[lang])}</p>
          <span class="post-open">${esc(T[lang].open_post)} <i data-lucide="arrow-up-right"></i></span>
        </span>
      </a>`
    ).join("");

    icons();
    observeReveals();
  }

  // --- Language -------------------------------------------------------------
  function setLanguage(next) {
    lang = T[next] ? next : "ru";
    const dict = T[lang];
    document.documentElement.lang = htmlLang[lang];
    document.title = dict.doc_title;

    document.querySelectorAll("[data-i18n]").forEach(el => {
      const v = dict[el.dataset.i18n];
      if (v !== undefined) el.textContent = v;
    });
    document.querySelectorAll("[data-i18n-alt]").forEach(el => {
      const v = dict[el.dataset.i18nAlt];
      if (v !== undefined) el.alt = v;
    });
    document.querySelectorAll("[data-i18n-aria]").forEach(el => {
      const v = dict[el.dataset.i18nAria];
      if (v !== undefined) el.setAttribute("aria-label", v);
    });
    document.querySelectorAll(".lang button").forEach(btn => {
      btn.setAttribute("aria-pressed", String(btn.dataset.lang === lang));
    });

    renderInstagram();
    try {
      localStorage.setItem(LANG_KEY, lang);
    } catch (e) {}
  }

  document.querySelectorAll(".lang button").forEach(btn =>
    btn.addEventListener("click", () => setLanguage(btn.dataset.lang))
  );

  // --- Theme ------------------------------------------------------------------
  const themeMeta = document.querySelector('meta[name="theme-color"]');

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    themeMeta.setAttribute("content", theme === "light" ? "#ffffff" : "#071226");
  }

  document.getElementById("themeBtn").addEventListener("click", () => {
    const next = document.documentElement.getAttribute("data-theme") === "light" ? "dark" : "light";
    applyTheme(next);
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch (e) {}
  });

  applyTheme(document.documentElement.getAttribute("data-theme") || "dark");

  // --- Scroll reveal ------------------------------------------------------------
  const revealer =
    "IntersectionObserver" in window
      ? new IntersectionObserver(
          entries =>
            entries.forEach(entry => {
              if (entry.isIntersecting) {
                entry.target.classList.add("is-in");
                revealer.unobserve(entry.target);
              }
            }),
          { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
        )
      : null;

  function observeReveals() {
    document.querySelectorAll(".reveal:not(.is-in)").forEach((el, i) => {
      if (!revealer) return el.classList.add("is-in");
      if (el.classList.contains("post")) el.style.transitionDelay = `${(i % 3) * 80}ms`;
      revealer.observe(el);
    });
  }

  // --- Header, active links ----------------------------------------------------
  const header = document.querySelector(".site-header");
  const navLinks = [...document.querySelectorAll('.main-nav a[href^="#"], .dock a[href^="#"]')];
  const sections = [...new Set(navLinks.map(a => a.getAttribute("href")))]
    .map(h => document.querySelector(h))
    .filter(Boolean);

  function onScroll() {
    header.classList.toggle("is-scrolled", window.scrollY > 8);
    const probe = window.scrollY + window.innerHeight * 0.35;
    let current = "top";
    sections.forEach(s => {
      if (s.id !== "top" && s.offsetTop <= probe) current = s.id;
    });
    if (window.scrollY < 200) current = "top";
    navLinks.forEach(a => a.classList.toggle("is-active", a.getAttribute("href") === `#${current}`));
  }

  window.addEventListener("scroll", onScroll, { passive: true });

  // --- Mobile menu -------------------------------------------------------------
  const menuBtn = document.getElementById("menuBtn");
  const nav = document.getElementById("mainNav");
  const setMenu = open => {
    nav.classList.toggle("is-open", open);
    menuBtn.setAttribute("aria-expanded", String(open));
  };
  menuBtn.addEventListener("click", () => setMenu(!nav.classList.contains("is-open")));
  nav.addEventListener("click", e => {
    if (e.target.closest("a")) setMenu(false);
  });

  // --- Story viewer --------------------------------------------------------------
  const modal = document.getElementById("storyModal");
  const media = document.getElementById("storyMedia");
  const sTitle = document.getElementById("storyTitle");
  const sDesc = document.getElementById("storyDesc");
  const sDate = document.getElementById("storyDate");
  const sLink = document.getElementById("storyLink");
  const bar = modal.querySelector(".story-progress span");
  let storyIndex = 0;

  function showStory(i) {
    storyIndex = (i + POSTS.length) % POSTS.length;
    const p = POSTS[storyIndex];
    media.src = p.img;
    media.alt = p.title[lang];
    sTitle.textContent = p.title[lang];
    sDesc.textContent = p.text[lang];
    sDate.textContent = p.date ? p.date[lang] : "";
    sLink.href = p.url;
    storiesRow.querySelector(`[data-story="${storyIndex}"]`)?.closest(".story").classList.add("is-seen");
    // restart the progress bar
    bar.style.animation = "none";
    void bar.offsetWidth;
    bar.style.animation = "";
  }

  storiesRow.addEventListener("click", e => {
    const btn = e.target.closest("[data-story]");
    if (!btn) return;
    showStory(Number(btn.dataset.story));
    modal.showModal();
  });

  bar.addEventListener("animationend", () => {
    if (modal.open) showStory(storyIndex + 1);
  });
  modal.querySelector(".story-next").addEventListener("click", () => showStory(storyIndex + 1));
  modal.querySelector(".story-prev").addEventListener("click", () => showStory(storyIndex - 1));
  modal.querySelector(".story-close").addEventListener("click", () => modal.close());
  modal.addEventListener("click", e => {
    if (e.target === modal) modal.close();
  });
  modal.addEventListener("keydown", e => {
    if (e.key === "ArrowRight") showStory(storyIndex + 1);
    if (e.key === "ArrowLeft") showStory(storyIndex - 1);
  });

  // --- Gallery lightbox ------------------------------------------------------------
  const lightbox = document.getElementById("lightbox");
  const lightImg = lightbox.querySelector("img");
  document.querySelectorAll(".tile").forEach(tile =>
    tile.addEventListener("click", () => {
      lightImg.src = tile.dataset.full;
      lightImg.alt = tile.querySelector("img").alt;
      lightbox.showModal();
    })
  );
  lightbox.querySelector(".lightbox-close").addEventListener("click", () => lightbox.close());
  lightbox.addEventListener("click", e => {
    if (e.target === lightbox) lightbox.close();
  });

  // --- Start -------------------------------------------------------------------------
  let saved = "ru";
  try {
    saved = localStorage.getItem(LANG_KEY) || "ru";
  } catch (e) {}
  setLanguage(saved);
  onScroll();
})();
