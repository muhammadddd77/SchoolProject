(() => {
  "use strict";

  // --- ICON SYSTEM ----------------------------------------------------------
  // Lucide handles interface symbols; Font Awesome is retained for Instagram's
  // official brand mark, where its recognizable glyph is the right choice.
  function upgradeInterfaceIcons() {
    if (!window.lucide?.createIcons) return;

    const iconMap = {
      "fa-arrow-up-right-from-square": "arrow-up-right",
      "fa-arrow-right": "arrow-right",
      "fa-award": "award",
      "fa-crown": "crown",
      "fa-graduation-cap": "graduation-cap",
      "fa-language": "languages",
      "fa-medal": "medal",
      "fa-gem": "gem",
      "fa-compass": "compass",
      "fa-expand": "expand",
      "fa-circle-check": "badge-check",
      "fa-heart": "heart",
      "fa-eye": "eye",
      "fa-infinity": "infinity",
      "fa-magnifying-glass-plus": "zoom-in",
      "fa-house": "house",
      "fa-school": "school",
      "fa-images": "images",
      "fa-phone": "phone",
      "fa-xmark": "x",
      "fa-sun": "sun",
      "fa-moon": "moon"
    };

    document.querySelectorAll("i.fa-solid").forEach(icon => {
      const lucideName = [...icon.classList]
        .map(className => iconMap[className])
        .find(Boolean);
      if (!lucideName) return;
      icon.classList.add("ui-icon");
      icon.setAttribute("data-lucide", lucideName);
      icon.setAttribute("aria-hidden", "true");
    });

    window.lucide.createIcons({ attrs: { "stroke-width": 1.8 } });
  }

  upgradeInterfaceIcons();

  // --- TRANSLATIONS (RU / TJ / EN) ---
  const translations = {
    ru: {
      doc_title: "Гимназия имени Асадулло Гуломова — Официальный сайт",
      badge_admission: "ПРИЁМ ДОКУМЕНТОВ 2026/2027 ОТКРЫТ",
      badge_official: "ОФИЦИАЛЬНЫЙ САЙТ ГИМНАЗИИ №9",
      logo1: "Гимназия имени",
      logo2: "Асадулло Гуломова",
      nav1: "О гимназии",
      nav2: "Руководство",
      nav3: "Ценности",
      nav4: "Жизнь",
      nav_insta: "Instagram",
      nav5: "Достижения",
      nav6: "Галерея",
      nav7: "Контакты",
      nav_insta_btn: "Наш Instagram",
      hero_label: "ГОСУДАРСТВЕННАЯ ГИМНАЗИЯ • ДУШАНБЕ",
      hero_h1: "Место, <span>где знания</span><br>становятся будущим.",
      hero_p: "Гимназия имени Асадулло Гуломова — пространство академического лидерства, нравственного воспитания и современных инноваций в самом сердце Душанбе.",
      hero_more: "Узнать больше",
      hero_life: "Жизнь гимназии",
      hero_insta: "Мы в Instagram",
      hero_city: "ДУШАНБЕ",
      hero_edu: "ОБРАЗОВАНИЕ",
      hero_dev: "ИННОВАЦИИ",
      photo_label: "НАША ГИМНАЗИЯ",
      photo_text: "Знания. Личность. Будущее.",
      goal_label: "НАША МИССИЯ",
      goal_text: "Воспитывать сильную личность, готовую к будущему.",
      scroll: "ЛИСТАЙТЕ ВНИЗ",
      stories_title: "АКТУАЛЬНЫЕ СОБЫТИЯ",
      stories_subtitle: "Смотрите живые моменты гимназии",
      stories_open_insta: "Открыть в Instagram",
      bento_rank: "№1 в районе",
      bento_rank_desc: "Одна из ведущих гимназий столицы",
      bento_graduates: "100%",
      bento_graduates_desc: "Поступление выпускников в лучшие вузы",
      bento_langs: "3 языка",
      bento_langs_desc: "Таджикский, русский и углубленный английский",
      bento_olympiad: "250+",
      bento_olympiad_desc: "Призёров городских и республиканских олимпиад",
      about_tag: "01 / О ГИМНАЗИИ",
      about_h2: "Больше, чем<br><em>просто школа.</em>",
      about_intro: "Гимназия объединяет глубокие академические традиции, современные методики обучения, раскрытие талантов и насыщенную школьную жизнь.",
      about_word: "EDUCATION",
      about_h3: "Здесь начинается<br>большая история.",
      about_p: "Каждый урок, каждый проект, победа на олимпиадах и вдохновляющие открытия становятся прочной основой для успешного будущего каждого гимназиста.",
      about_link: "Наши ценности",
      about_side: "Современное образование — это не просто учебники и отметки. Это умение критически мыслить, создавать новое, действовать в команде и уверенно побеждать.",
      director_tag: "02 / РУКОВОДСТВО",
      director_photo_label: "РУКОВОДСТВО",
      director_photo_h: "Лидерство начинается<br>с ответственности.",
      director_h2: "Вести вперёд.<br><em>Создавать.</em>",
      director_p: "Руководство гимназии объединяет высококвалифицированных педагогов, талантливых учеников и родителей вокруг общей цели — высочайшего уровня образования и воспитания достойных граждан Республики Таджикистан.",
      director_name: "ГИМНАЗИЯ ИМЕНИ АСАДУЛЛО ГУЛОМОВА",
      director_role: "Педагогический состав и администрация",
      director_note: "Индивидуальный подход к каждому ученику, преданность образовательным идеалам и постоянное стремление к вершинам.",
      values_tag: "03 / НАШИ ЦЕННОСТИ",
      values_h2: "Три опоры<br><em>одного пути.</em>",
      values_intro: "Ключевые ориентиры, помогающие гимназистам уверенно развиваться и достигать блестящих результатов.",
      v1: "Глубокие знания",
      v1p: "Фундаментальное изучение точных и гуманитарных дисциплин, языковая подготовка и интерес к исследованиям.",
      v2: "Сильная личность",
      v2p: "Воспитание характера, ответственности, патриотизма, честности и уважения к традициям.",
      v3: "Уверенное будущее",
      v3p: "Создание условий для успешного поступления в ведущие вузы страны и мира и всесторонней самореализации.",
      life_tag: "04 / ЖИЗНЬ ГИМНАЗИИ",
      life_h2: "Каждый день<br><em>имеет значение.</em>",
      life_intro: "Олимпиады, праздничные концерты, научные клубы, спортивные турниры и памятные моменты дружбы.",
      life1_tag: "01 / МЕРОПРИЯТИЯ",
      life1_h: "Важные моменты<br>школьной жизни.",
      life2_tag: "02 / ОБРАЗОВАНИЕ",
      life2_h: "Знания<br>становятся<br>возможностями.",
      life3_tag: "03 / ДОСТИЖЕНИЯ",
      life3_h: "Результаты,<br>которыми<br>мы гордимся.",
      insta_tag: "ОФИЦИАЛЬНЫЙ INSTAGRAM",
      insta_h2: "Жизнь гимназии<br>в <em>Instagram.</em>",
      insta_p: "Смотрите живые фото и видеоотчёты со школьных линеек, олимпиад, праздников и учебных будней на странице @gym.asadullo.gulomov.",
      insta_followers: "подписчиков",
      insta_posts_count: "публикаций",
      insta_follow_btn: "Подписаться в Instagram",
      insta_view_post: "Открыть публикацию",
      ach_tag: "05 / ДОСТИЖЕНИЯ",
      ach_h2: "Путь состоит<br>из <em>результатов.</em>",
      ach_p: "Каждая победа на олимпиадах и каждый высокий балл — это плод упорного труда гимназистов и мастерства учителей.",
      stat1: "стремление<br>к развитию",
      stat2: "дней новых<br>открытий в году",
      stat3: "общая цель —<br>успех каждого",
      stat4: "возможностей<br>для будущего",
      gallery_tag: "06 / ГАЛЕРЕЯ",
      gallery_h2: "Моменты,<br><em>которые остаются.</em>",
      gallery_p: "Настоящая школьная атмосфера, яркие эмоции и фотохроника жизни гимназии.",
      filter_all: "Все фотографии",
      filter_insta: "Из Instagram",
      filter_school: "Гимназия",
      filter_events: "События",
      manifesto_tag: "НАШ ДЕВИЗ",
      manifesto_h2: "Образование сегодня.<br><em>Возможности завтра.</em>",
      manifesto_p: "Гимназия имени Асадулло Гуломова — город Душанбе",
      contact_tag: "07 / КОНТАКТЫ",
      contact_h2: "Будем<br><em>на связи.</em>",
      contact_insta_label: "ОФИЦИАЛЬНЫЙ INSTAGRAM",
      contact_insta_desc: "Следите за событиями, новостями и праздниками онлайн",
      contact_insta_btn: "Перейти в профиль Instagram",
      contact_city: "ГОРОД И АДРЕС",
      contact_place: "г. Душанбе, район Исмоили Сомони, Таджикистан",
      contact_page: "ОФИЦИАЛЬНАЯ СТРАНИЦА",
      contact_name: "Гимназия имени Асадулло Гуломова",
      footer1: "Гимназия имени",
      footer2: "Асадулло Гуломова",
      footer_copy: "© 2026 · Официальный сайт гимназии имени Асадулло Гуломова. Все права защищены.",
      floating_insta: "Мы в Instagram",
      bottom_home: "Главная",
      bottom_about: "О нас",
      bottom_gallery: "Галерея",
      bottom_contacts: "Контакты",
      theme_label: "Оформление",
      theme_dark: "Тёмная тема",
      theme_light: "Светлая тема",
      theme_btn: "Сменить тему"
    },

    tj: {
      doc_title: "Гимназияи ба номи Асадулло Ғуломов — Сомонаи расмӣ",
      badge_admission: "ҚАБУЛИ ҲУҶҶАТҲО БАРОИ СОЛИ 2026/2027 КУШОДА АСТ",
      badge_official: "СОМОНАИ РАСМИИ ГИМНАЗИЯИ №9",
      logo1: "Гимназияи ба номи",
      logo2: "Асадулло Ғуломов",
      nav1: "Дар бораи мо",
      nav2: "Роҳбарият",
      nav3: "Арзишҳо",
      nav4: "Ҳаёт",
      nav_insta: "Instagram",
      nav5: "Дастовардҳо",
      nav6: "Галерея",
      nav7: "Тамос",
      nav_insta_btn: "Instagram-и мо",
      hero_label: "ГИМНАЗИЯИ ДАВЛАТӢ • ДУШАНБЕ",
      hero_h1: "Ҷое, <span>ки дониш</span><br>ба оянда табдил меёбад.",
      hero_p: "Гимназияи ба номи Асадулло Ғуломов — маркази пешсафии таълимӣ, тарбияи баланди маънавӣ ва навовариҳои муосир дар қалби пойтахт.",
      hero_more: "Маълумоти бештар",
      hero_life: "Ҳаёти гимназия",
      hero_insta: "Мо дар Instagram",
      hero_city: "ДУШАНБЕ",
      hero_edu: "МАОРИФ",
      hero_dev: "НАВОВАРӢ",
      photo_label: "ГИМНАЗИЯИ МО",
      photo_text: "Дониш. Шахсият. Оянда.",
      goal_label: "ҲАДАФИ МО",
      goal_text: "Тарбияи шахсияти соҳибмаърифат ва омода ба даъватҳои оянда.",
      scroll: "БА ПОЁН ГУЗАРЕД",
      stories_title: "МУҲИМТАРИН РӮЙДОДҲО",
      stories_subtitle: "Лаҳзаҳои зинда ва хотирмони гимназия",
      stories_open_insta: "Кушодан дар Instagram",
      bento_rank: "Пешсаф дар ноҳия",
      bento_rank_desc: "Яке аз беҳтарин гимназияҳои шаҳри Душанбе",
      bento_graduates: "100%",
      bento_graduates_desc: "Дохилшавии хатмкунандагон ба донишгоҳҳои олӣ",
      bento_langs: "3 забон",
      bento_langs_desc: "Тоҷикӣ, русӣ ва омӯзиши амиқи забони англисӣ",
      bento_olympiad: "250+",
      bento_olympiad_desc: "Ғолибони олимпиадаҳои шаҳрӣ ва ҷумҳуриявӣ",
      about_tag: "01 / ДАР БОРАИ ГИМНАЗИЯ",
      about_h2: "Беш аз<br><em>танҳо мактаб.</em>",
      about_intro: "Гимназия анъанаҳои устувори таълимӣ, усулҳои муосири дарсдиҳӣ, кашфи истеъдодҳо ва ҳаёти рангини мактабиро муттаҳид менамояд.",
      about_word: "МАОРИФ",
      about_h3: "Дар ин ҷо оғоз мешавад<br>таърихи бузург.",
      about_p: "Ҳар як дарс, ҳар як лоиҳа, пирӯзӣ дар олимпиадаҳо ва донишҳои нав пояи боэътимоди муваффақияти ояндаи ҳар як хонанда мебошанд.",
      about_link: "Арзишҳои мо",
      about_side: "Маорифи муосир танҳо китобҳои дарсӣ ва баҳоҳо нест. Ин малакаи интиқодӣ андешидан, офаридани навовариҳо, ҳамкорӣ дар даста ва бо боварӣ ба пеш рафтан аст.",
      director_tag: "02 / РОҲБАРИЯТ",
      director_photo_label: "РОҲБАРИЯТ",
      director_photo_h: "Роҳбарӣ оғоз мешавад<br>аз масъулият.",
      director_h2: "Ба пеш роҳнамоӣ кардан.<br><em>Эҷод кардан.</em>",
      director_p: "Роҳбарияти гимназия омӯзгорони баландихтисос, хонандагони боистеъдод ва волидонро гирди ҳадафи ягона — таҳсилоти сатҳи баланд ва тарбияи шоистаи насли навраси Тоҷикистон сарҷамъ мекунад.",
      director_name: "ГИМНАЗИЯИ БА НОМИ АСАДУЛЛО ҒУЛОМОВ",
      director_role: "Ҳайати омӯзгорон ва роҳбарият",
      director_note: "Муносибати инфиродӣ ба ҳар як толибилм, садоқат ба касби омӯзгорӣ ва талоши пайваста барои фатҳи қуллаҳои илм.",
      values_tag: "03 / АРЗИШҲОИ МО",
      values_h2: "Се такягоҳ<br><em>як роҳ.</em>",
      values_intro: "Арзишҳои калидӣ, ки ба хонандагон барои инкишофи ҳамаҷониба ва ноил шудан ба натиҷаҳои дурахшон роҳнамоӣ мекунанд.",
      v1: "Дониши амиқ",
      v1p: "Омӯзиши бунёдии фанҳои дақиқ ва гуманитарӣ, азхудкунии забонҳои хориҷӣ ва шавқ ба пажӯҳишҳои илмӣ.",
      v2: "Шахсияти комил",
      v2p: "Тарбияи хислат, масъулиятшиносӣ, ватандӯстӣ, ростқавлӣ ва эҳтиром ба анъанаҳо ва арзишҳои миллӣ.",
      v3: "Ояндаи дурахшон",
      v3p: "Фароҳам овардани шароит барои шомилшавӣ ба донишгоҳҳои бонуфузи дохилӣ ва хориҷӣ ва рушди комили истеъдодҳо.",
      life_tag: "04 / ҲАЁТИ ГИМНАЗИЯ",
      life_h2: "Ҳар рӯз<br><em>аҳамият дорад.</em>",
      life_intro: "Олимпиадаҳо, консертҳои идона, маҳфилҳои илмӣ, мусобиқаҳои варзишӣ ва лаҳзаҳои хотирмони дӯстӣ.",
      life1_tag: "01 / ЧОРАБИНИҲО",
      life1_h: "Лаҳзаҳои муҳимми<br>ҳаёти мактабӣ.",
      life2_tag: "02 / МАОРИФ",
      life2_h: "Дониш<br>табдил меёбад<br>ба имкониятҳо.",
      life3_tag: "03 / ДАСТОВАРДҲО",
      life3_h: "Натиҷаҳое,<br>ки бо онҳо<br>ифтихор мекунем.",
      insta_tag: "INSTAGRAM-И РАСМӢ",
      insta_h2: "Ҳаёти гимназия<br>дар <em>Instagram.</em>",
      insta_p: "Аксҳо ва наворҳои ҷолибро аз чорабиниҳо, ҷашнҳо, олимпиадаҳо ва рӯзгори таълимӣ дар саҳифаи расмии @gym.asadullo.gulomov тамошо кунед.",
      insta_followers: "обуначиён",
      insta_posts_count: "нашрҳо",
      insta_follow_btn: "Обуна шудан дар Instagram",
      insta_view_post: "Дидани ин нашр",
      ach_tag: "05 / ДАСТОВАРДҲО",
      ach_h2: "Роҳ аз<br><em>натиҷаҳо иборат аст.</em>",
      ach_p: "Ҳар як комёбӣ дар олимпиадаҳо ва баҳои баланд — самараи меҳнати пайвастаи хонандагон ва устодони соҳибтаҷриба аст.",
      stat1: "кӯшиш<br>барои рушд",
      stat2: "рӯзи кашфиётҳои<br>нав дар сол",
      stat3: "ҳадафи ягона —<br>комёбии ҳар як",
      stat4: "имкониятҳо<br>барои оянда",
      gallery_tag: "06 / ГАЛЕРЕЯ",
      gallery_h2: "Лаҳзаҳое,<br><em>ки боқӣ мемонанд.</em>",
      gallery_p: "Муҳити гарми мактабӣ, эҳсосоти самимӣ ва таърихи аксии гимназия.",
      filter_all: "Ҳамаи аксҳо",
      filter_insta: "Аз Instagram",
      filter_school: "Гимназия",
      filter_events: "Чорабиниҳо",
      manifesto_tag: "ШИОРИ МО",
      manifesto_h2: "Маориф имрӯз.<br><em>Имкониятҳо фардо.</em>",
      manifesto_p: "Гимназияи ба номи Асадулло Ғуломов — шаҳри Душанбе",
      contact_tag: "07 / ТАМОС",
      contact_h2: "Ҳамеша<br><em>дар тамос хоҳем буд.</em>",
      contact_insta_label: "INSTAGRAM-И РАСМИИ МО",
      contact_insta_desc: "Рӯйдодҳо, хабарҳо ва ҷашнҳои моро онлайн пайгирӣ намоед",
      contact_insta_btn: "Гузариш ба саҳифаи Instagram",
      contact_city: "ШАҲР ВА СУРОҒА",
      contact_place: "ш. Душанбе, ноҳияи Исмоили Сомонӣ, Тоҷикистон",
      contact_page: "САҲИФАИ РАСМӢ",
      contact_name: "Гимназияи ба номи Асадулло Ғуломов",
      footer1: "Гимназияи ба номи",
      footer2: "Асадулло Ғуломов",
      footer_copy: "© 2026 · Сомонаи расмии гимназияи ба номи Асадулло Ғуломов. Ҳамаи ҳуқуқҳо маҳфузанд.",
      floating_insta: "Мо дар Instagram",
      bottom_home: "Асосӣ",
      bottom_about: "Оид ба мо",
      bottom_gallery: "Галерея",
      bottom_contacts: "Тамос",
      theme_label: "Мавзӯъ",
      theme_dark: "Мавзӯи торик",
      theme_light: "Мавзӯи равшан",
      theme_btn: "Ивази мавзӯъ"
    },

    en: {
      doc_title: "Asadullo Gulomov Gymnasium — Official Portal",
      badge_admission: "ADMISSIONS OPEN FOR ACADEMIC YEAR 2026/2027",
      badge_official: "OFFICIAL GYMNASIUM PORTAL №9",
      logo1: "Gymnasium named after",
      logo2: "Asadullo Gulomov",
      nav1: "About Us",
      nav2: "Leadership",
      nav3: "Values",
      nav4: "Campus Life",
      nav_insta: "Instagram",
      nav5: "Achievements",
      nav6: "Gallery",
      nav7: "Contacts",
      nav_insta_btn: "Our Instagram",
      hero_label: "PRESTIGIOUS PUBLIC GYMNASIUM • DUSHANBE",
      hero_h1: "The place <span>where knowledge</span><br>shapes the future.",
      hero_p: "Asadullo Gulomov Gymnasium is an institution where rigorous academics, personal integrity, modern innovation, and aspiration for excellence come together.",
      hero_more: "Learn More",
      hero_life: "School Life",
      hero_insta: "Our Instagram",
      hero_city: "DUSHANBE",
      hero_edu: "EDUCATION",
      hero_dev: "INNOVATION",
      photo_label: "OUR GYMNASIUM",
      photo_text: "Knowledge. Character. Future.",
      goal_label: "OUR MISSION",
      goal_text: "Fostering well-rounded leaders prepared for tomorrow's challenges.",
      scroll: "SCROLL DOWN",
      stories_title: "CURRENT HIGHLIGHTS",
      stories_subtitle: "Experience authentic campus moments",
      stories_open_insta: "Open in Instagram",
      bento_rank: "#1 in District",
      bento_rank_desc: "Among top elite schools in capital",
      bento_graduates: "100%",
      bento_graduates_desc: "Admission to leading world universities",
      bento_langs: "3 Languages",
      bento_langs_desc: "Tajik, Russian, and advanced English",
      bento_olympiad: "250+",
      bento_olympiad_desc: "Winners of national and city olympiads",
      about_tag: "01 / ABOUT OUR GYMNASIUM",
      about_h2: "More than<br><em>just a school.</em>",
      about_intro: "The Gymnasium unites solid academic traditions, modern educational methodologies, talent cultivation, and a vibrant community.",
      about_word: "EXCELLENCE",
      about_h3: "Where great journeys<br>begin.",
      about_p: "Every lesson, project, olympiad victory, and newly gained insight provides a solid springboard for the lifelong success of our students.",
      about_link: "Our Values",
      about_side: "Modern education is much more than textbooks and exams. It is about thinking critically, creating innovative solutions, collaborating effectively, and moving forward with confidence.",
      director_tag: "02 / LEADERSHIP",
      director_photo_label: "ADMINISTRATION",
      director_photo_h: "Leadership begins<br>with responsibility.",
      director_h2: "Guiding forward.<br><em>Inspiring excellence.</em>",
      director_p: "Our leadership unites qualified educators, talented students, and supportive families around one shared goal: outstanding education and character building for Tajikistan's future.",
      director_name: "ASADULLO GULOMOV GYMNASIUM",
      director_role: "Faculty & School Administration",
      director_note: "Committed to personalized guidance for every pupil, academic integrity, and continual elevation of educational standards.",
      values_tag: "03 / OUR VALUES",
      values_h2: "Three pillars<br><em>one common path.</em>",
      values_intro: "Core principles that guide our students toward holistic development and exceptional achievements every day.",
      v1: "Academic Depth",
      v1p: "Rigorous study in sciences and humanities, foreign language fluency, and a passion for scientific discovery.",
      v2: "Strong Character",
      v2p: "Instilling integrity, independence, civic responsibility, mutual respect, and ethical leadership.",
      v3: "Promising Future",
      v3p: "Providing premier preparation for entry into top domestic and international universities.",
      life_tag: "04 / SCHOOL LIFE",
      life_h2: "Every single day<br><em>truly matters.</em>",
      life_intro: "Olympiads, cultural celebrations, scientific forums, athletic tournaments, and memorable moments of lifelong friendship.",
      life1_tag: "01 / CELEBRATIONS",
      life1_h: "Memorable moments<br>of campus life.",
      life2_tag: "02 / ACADEMICS",
      life2_h: "Knowledge<br>transforms into<br>opportunities.",
      life3_tag: "03 / HONORS",
      life3_h: "Achievements<br>we take great<br>pride in.",
      insta_tag: "OFFICIAL INSTAGRAM",
      insta_h2: "School life<br>on <em>Instagram.</em>",
      insta_p: "Explore live photos, video reports, assemblies, olympiad wins, and daily school life on our official Instagram page @gym.asadullo.gulomov.",
      insta_followers: "followers",
      insta_posts_count: "posts",
      insta_follow_btn: "Follow on Instagram",
      insta_view_post: "View Publication",
      ach_tag: "05 / ACHIEVEMENTS",
      ach_h2: "Excellence defined<br>by <em>results.</em>",
      ach_p: "Each academic distinction and olympiad medal represents the synergy between diligent students and inspired teachers.",
      stat1: "commitment<br>to growth",
      stat2: "days of new<br>discoveries yearly",
      stat3: "shared goal —<br>every child's success",
      stat4: "boundless<br>future possibilities",
      gallery_tag: "06 / PHOTO GALLERY",
      gallery_h2: "Moments<br><em>that inspire forever.</em>",
      gallery_p: "The authentic spirit of our school, bright student smiles, and pictorial highlights.",
      filter_all: "All Photos",
      filter_insta: "From Instagram",
      filter_school: "Gymnasium",
      filter_events: "Events",
      manifesto_tag: "OUR MOTTO",
      manifesto_h2: "Education today.<br><em>Opportunities tomorrow.</em>",
      manifesto_p: "Asadullo Gulomov Gymnasium — Dushanbe, Tajikistan",
      contact_tag: "07 / CONTACT US",
      contact_h2: "Get in touch<br><em>with us.</em>",
      contact_insta_label: "OFFICIAL INSTAGRAM",
      contact_insta_desc: "Stay connected with school news, announcements, and events online",
      contact_insta_btn: "Open Instagram Profile",
      contact_city: "CITY & LOCATION",
      contact_place: "Dushanbe, Ismoili Somoni district, Tajikistan",
      contact_page: "OFFICIAL PAGE",
      contact_name: "Asadullo Gulomov Gymnasium",
      footer1: "Gymnasium named after",
      footer2: "Asadullo Gulomov",
      footer_copy: "© 2026 · Official website of Asadullo Gulomov Gymnasium. All rights reserved.",
      floating_insta: "Follow on Instagram",
      bottom_home: "Home",
      bottom_about: "About",
      bottom_gallery: "Gallery",
      bottom_contacts: "Contact",
      theme_label: "Appearance",
      theme_dark: "Dark Theme",
      theme_light: "Light Theme",
      theme_btn: "Switch Theme"
    }
  };

  // --- STORIES DATA ---
  const storiesDatabase = {
    1: {
      media: "images/insta_school_1.jpg",
      time: {
        ru: "7 Октября 2026",
        tj: "7 Октябри 2026",
        en: "October 7, 2026"
      },
      instaUrl: "https://www.instagram.com/p/DeL5_DJzo-W/",
      title: {
        ru: "День государственного языка в гимназии",
        tj: "Рӯзи забони давлатӣ дар Гимназия",
        en: "State Language Day celebration"
      },
      desc: {
        ru: "В Гимназии имени Асадулло Гуломова отметили День государственного языка с глубоким уважением к национальному языку и культуре.",
        tj: "Дар Гимназияи ба номи Асадулло Ғуломов Рӯзи забони давлатии Ҷумҳурии Тоҷикистон бо арҷгузорӣ ба забони тоҷикӣ таҷлил гардид.",
        en: "Celebration of the State Language Day with cultural and literary honors at Asadullo Гуломов Gymnasium."
      }
    },
    2: {
      media: "images/insta_school_3.jpg",
      time: {
        ru: "6 Октября 2026",
        tj: "6 Октябри 2026",
        en: "October 6, 2026"
      },
      instaUrl: "https://www.instagram.com/p/DeKAjqkTMpl/",
      title: {
        ru: "Торжественное чествование учителей",
        tj: "Баргузории чорабинӣ бахшида ба Рӯзи омӯзгор",
        en: "Honoring our devoted teachers"
      },
      desc: {
        ru: "Торжественное праздничное мероприятие, посвящённое благородному призванию педагога и труду наших наставников.",
        tj: "Чорабинии тантанавии идона бахшида ба касби пуршарафи омӯзгор ва қадршиносии устодони азиз дар шаҳри Душанбе.",
        en: "Festive ceremony dedicated to the honored profession of teachers and academic mentors."
      }
    },
    3: {
      media: "images/insta_school_4.jpg",
      time: {
        ru: "4 Октября 2026",
        tj: "4 Октябри 2026",
        en: "October 4, 2026"
      },
      instaUrl: "https://www.instagram.com/p/DeGZ3IyTyc6/",
      title: {
        ru: "Поздравление от учеников 11 «А» класса",
        tj: "Табрикоти хонандаи синфи 11 «А» Қурбонова Мадина",
        en: "Greetings from Senior Class 11-A"
      },
      desc: {
        ru: "Искренние слова благодарности любимым учителям за заботу, знания и веру в будущее каждого выпускника.",
        tj: "Табрикоти самимии хонандаи синфи 11 «А» Қурбонова Мадина ба муносибати Рӯзи омӯзгорон.",
        en: "Heartfelt gratitude to our beloved mentors for dedication, patience, and inspiring knowledge."
      }
    },
    4: {
      media: "images/insta_school_5.jpg",
      time: {
        ru: "4 Октября 2026",
        tj: "4 Октябри 2026",
        en: "October 4, 2026"
      },
      instaUrl: "https://www.instagram.com/p/DeGXDteTBUE/",
      title: {
        ru: "Преданность гимназии и наставникам — 11 «Г»",
        tj: "Табрикоти синфи 11 «Г» ба омӯзгорон",
        en: "Class 11-G tribute to educators"
      },
      desc: {
        ru: "Ученики 11 «Г» класса подготовили тёплые видеопоздравления для преподавателей гимназии.",
        tj: "Хонандагони синфи 11 «Г» омӯзгорони худро бо муҳаббат ва эҳтироми хоса табрик намуданд.",
        en: "Warmest wishes and commemorative tribute prepared by 11-G class students."
      }
    },
    5: {
      media: "images/insta_school_6.jpg",
      time: {
        ru: "4 Октября 2026",
        tj: "4 Октябри 2026",
        en: "October 4, 2026"
      },
      instaUrl: "https://www.instagram.com/p/DeF7p3tzmVX/",
      title: {
        ru: "Национальные праздники и молодёжь",
        tj: "Иди миллӣ ва саҳми насли наврас",
        en: "National forum participation"
      },
      desc: {
        ru: "Гимназисты активно участвуют в общенациональных праздниках и образовательных инициативах.",
        tj: "Хонандагони гимназия дар таҷлили ҷашнҳои умумидавлатӣ ва чорабиниҳои тарбиявӣ фаъолона ширкат меварзанд.",
        en: "Active student participation in republican cultural assemblies and educational events."
      }
    },
    6: {
      media: "images/ass11.jpeg",
      time: {
        ru: "2026",
        tj: "2026",
        en: "2026"
      },
      instaUrl: "https://www.instagram.com/gym.asadullo.gulomov/",
      title: {
        ru: "Научные достижения и олимпиады",
        tj: "Дастовардҳо ва ғолибони олимпиадаҳо",
        en: "Academic Olympiad victories"
      },
      desc: {
        ru: "Победы гимназистов на городских и республиканских олимпиадах — гордость нашей школы.",
        tj: "Ғолибиятҳои пайвастаи хонандагони Гимназия дар олимпиадаҳои сатҳи гуногун.",
        en: "Consistent top achievements of our students in city and national educational olympiads."
      }
    }
  };

  // --- HEADER SCROLL & MOBILE MENU ---
  const header = document.getElementById("header");
  const menuBtn = document.getElementById("menuBtn");
  const navMenu = document.getElementById("navMenu");
  const readingProgress = document.createElement("div");
  readingProgress.className = "reading-progress";
  readingProgress.setAttribute("aria-hidden", "true");
  document.body.prepend(readingProgress);

  window.addEventListener("scroll", () => {
    if (header) {
      header.classList.toggle("scrolled", window.scrollY > 30);
    }
    updateBottomNav();
    updatePageProgress();
    updateActiveNavigation();
  }, { passive: true });

  function updatePageProgress() {
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    const progress = maxScroll > 0 ? Math.min((window.scrollY / maxScroll) * 100, 100) : 0;
    readingProgress.style.transform = `scaleX(${progress / 100})`;
  }

  function updateActiveNavigation() {
    const links = [...document.querySelectorAll('.nav-menu a[href^="#"]')];
    const scrollMarker = window.scrollY + window.innerHeight * 0.38;
    let activeId = "home";

    links.forEach(link => {
      const id = link.getAttribute("href")?.slice(1);
      const section = id && document.getElementById(id);
      if (section && section.offsetTop <= scrollMarker) activeId = id;
    });

    links.forEach(link => {
      const isActive = link.getAttribute("href") === `#${activeId}`;
      link.classList.toggle("is-active", isActive);
      if (isActive) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
  }

  if (menuBtn && navMenu) {
    menuBtn.addEventListener("click", () => {
      navMenu.classList.toggle("open");
      menuBtn.classList.toggle("active");
      document.body.classList.toggle("menu-open");
    });
  }

  document.querySelectorAll(".nav-menu a").forEach(a => {
    a.addEventListener("click", () => {
      navMenu?.classList.remove("open");
      menuBtn?.classList.remove("active");
      document.body.classList.remove("menu-open");
    });
  });

  // --- SMOOTH SCROLLING FOR HASH LINKS ---
  document.querySelectorAll('a[href^="#"]').forEach(a => {
    a.addEventListener("click", e => {
      const href = a.getAttribute("href");
      if (!href || href === "#") return;
      const target = document.querySelector(href);
      if (target) {
        e.preventDefault();
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  });

  // --- MOBILE BOTTOM DOCK SCROLL SPY ---
  function updateBottomNav() {
    const sections = [
      { id: 'home', btn: document.getElementById('dockHome') },
      { id: 'about', btn: document.getElementById('dockAbout') },
      { id: 'gallery', btn: document.getElementById('dockGallery') },
      { id: 'contacts', btn: document.getElementById('dockContacts') }
    ];

    const scrollPos = window.scrollY + 250;
    for (let i = sections.length - 1; i >= 0; i--) {
      const sec = document.getElementById(sections[i].id);
      if (sec && scrollPos >= sec.offsetTop) {
        document.querySelectorAll('.dock-item').forEach(b => b.classList.remove('active'));
        if (sections[i].btn) sections[i].btn.classList.add('active');
        break;
      }
    }
  }

  // --- REVEAL ANIMATIONS (INTERSECTION OBSERVER) ---
  // Each group enters as a short, deliberate sequence instead of appearing at once.
  document.querySelectorAll(".reveal").forEach(el => {
    const group = [...(el.parentElement?.querySelectorAll(":scope > .reveal") || [])];
    const index = group.indexOf(el);
    if (index > 0) {
      el.style.setProperty("--reveal-delay", `${Math.min(index * 72, 360)}ms`);
    }
  });

  if ("IntersectionObserver" in window) {
    const revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });

    document.querySelectorAll(".reveal").forEach(el => revealObserver.observe(el));
  } else {
    document.querySelectorAll(".reveal").forEach(el => el.classList.add("visible"));
  }

  // --- SUBTLE DESKTOP DEPTH ---
  // The existing visual language stays intact; only small pointer-driven depth is added.
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const precisePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  if (!reducedMotion && precisePointer) {
    const hero = document.querySelector(".hero");
    let heroFrame = null;

    if (hero) {
      hero.addEventListener("pointermove", event => {
        const rect = hero.getBoundingClientRect();
        const x = ((event.clientX - rect.left) / rect.width - 0.5) * 12;
        const y = ((event.clientY - rect.top) / rect.height - 0.5) * 12;
        if (heroFrame) cancelAnimationFrame(heroFrame);
        heroFrame = requestAnimationFrame(() => {
          hero.style.setProperty("--hero-shift-x", `${x.toFixed(2)}px`);
          hero.style.setProperty("--hero-shift-y", `${y.toFixed(2)}px`);
        });
      });

      hero.addEventListener("pointerleave", () => {
        hero.style.setProperty("--hero-shift-x", "0px");
        hero.style.setProperty("--hero-shift-y", "0px");
      });
    }

    document.querySelectorAll(".insta-card").forEach(card => {
      card.addEventListener("pointermove", event => {
        const rect = card.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width - 0.5;
        const y = (event.clientY - rect.top) / rect.height - 0.5;
        card.style.setProperty("--card-tilt-x", `${(-y * 3).toFixed(2)}deg`);
        card.style.setProperty("--card-tilt-y", `${(x * 3).toFixed(2)}deg`);
      });

      card.addEventListener("pointerleave", () => {
        card.style.setProperty("--card-tilt-x", "0deg");
        card.style.setProperty("--card-tilt-y", "0deg");
      });
    });
  }

  // --- STATS COUNTER ANIMATION ---
  if ("IntersectionObserver" in window) {
    const counterObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        const targetVal = Number(el.dataset.target);
        if (isNaN(targetVal)) return;

        let current = 0;
        const duration = 1600;
        const stepTime = Math.max(16, duration / targetVal);
        const increment = Math.max(1, Math.floor(targetVal / (duration / stepTime)));

        const timer = setInterval(() => {
          current += increment;
          if (current >= targetVal) {
            el.textContent = targetVal;
            clearInterval(timer);
          } else {
            el.textContent = current;
          }
        }, stepTime);

        observer.unobserve(el);
      });
    }, { threshold: 0.5 });

    document.querySelectorAll("[data-target]").forEach(el => counterObserver.observe(el));
  }

  // --- 3-LANGUAGE SWITCHER (RU / TJ / EN) ---
  let currentLang = "ru";
  const i18nElements = [...document.querySelectorAll("[data-i18n]")];

  function setLanguage(lang) {
    if (!["ru", "tj", "en"].includes(lang)) {
      lang = "ru";
    }
    currentLang = lang;

    const dict = translations[lang] || translations.ru;

    i18nElements.forEach(el => {
      const key = el.dataset.i18n;
      if (dict && dict[key] !== undefined) {
        if (el.dataset.i18nHtml === "true") {
          el.innerHTML = dict[key];
        } else {
          el.textContent = dict[key];
        }
      }
    });

    // Update Story circle tag names
    document.querySelectorAll(".story-tag-name").forEach(tag => {
      const attr = `data-tag-${lang}`;
      if (tag.hasAttribute(attr)) {
        tag.textContent = tag.getAttribute(attr);
      }
    });

    document.documentElement.lang = lang === "tj" ? "tg" : lang;
    document.title = dict.doc_title || "Гимназия имени Асадулло Гуломова";

    document.querySelectorAll(".lang-btn").forEach(btn => {
      const isActive = btn.dataset.lang === lang;
      btn.classList.toggle("active", isActive);
      btn.setAttribute("aria-pressed", String(isActive));
    });

    try {
      localStorage.setItem("gymnasium-language", lang);
    } catch (e) { }

    updateThemeUI(document.documentElement.getAttribute("data-theme") || "dark");
  }

  document.querySelectorAll(".lang-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      setLanguage(btn.dataset.lang);
    });
  });

  // --- GALLERY FILTER TABS ---
  const filterBtns = document.querySelectorAll(".filter-btn");
  const galleryItems = document.querySelectorAll(".gallery-item");

  filterBtns.forEach(btn => {
    btn.addEventListener("click", () => {
      filterBtns.forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      const filter = btn.dataset.filter;

      galleryItems.forEach(item => {
        const cat = item.dataset.category;
        if (filter === "all" || cat === filter) {
          item.style.display = "";
          setTimeout(() => item.classList.add("visible"), 20);
        } else {
          item.style.display = "none";
        }
      });
    });
  });

  // --- INSTAGRAM FULLSCREEN STORY VIEWER ---
  const storyModal = document.getElementById("storyModal");
  const storyBackdrop = document.getElementById("storyBackdrop");
  const storyCloseBtn = document.getElementById("storyCloseBtn");
  const storyProgress = document.getElementById("storyProgress");
  const storyImage = document.getElementById("storyImage");
  const storyTitle = document.getElementById("storyTitle");
  const storyDesc = document.getElementById("storyDesc");
  const storyTime = document.getElementById("storyTime");
  const storyInstaLink = document.getElementById("storyInstaLink");
  const storyContainer = document.querySelector(".story-viewer-container");
  let storyInterval = null;
  let currentStoryId = 1;
  const totalStories = Object.keys(storiesDatabase).length;
  let isStoryPaused = false;
  let storyElapsed = 0;
  const storyDuration = 7000;

  function openStory(id) {
    const numericId = parseInt(id, 10);
    const data = storiesDatabase[numericId];
    if (!data || !storyModal) return;

    currentStoryId = numericId;
    storyImage.src = data.media;

    // Support multi-language dates
    if (typeof data.time === "object") {
      storyTime.textContent = data.time[currentLang] || data.time.ru;
    } else {
      storyTime.textContent = data.time || "";
    }

    storyTitle.textContent = data.title[currentLang] || data.title.ru;
    storyDesc.textContent = data.desc[currentLang] || data.desc.ru;
    storyInstaLink.href = data.instaUrl;

    storyProgress.style.width = "0%";
    storyModal.classList.add("open");
    storyModal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";

    if (storyInterval) clearInterval(storyInterval);
    storyElapsed = 0;
    isStoryPaused = false;

    storyInterval = setInterval(() => {
      if (isStoryPaused) return;
      storyElapsed += 40;
      const pct = Math.min(100, (storyElapsed / storyDuration) * 100);
      storyProgress.style.width = pct + "%";
      if (storyElapsed >= storyDuration) {
        clearInterval(storyInterval);
        if (currentStoryId < totalStories) {
          openStory(currentStoryId + 1);
        } else {
          closeStory();
        }
      }
    }, 40);
  }

  function closeStory() {
    if (!storyModal) return;
    if (storyInterval) clearInterval(storyInterval);
    storyModal.classList.remove("open");
    storyModal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    if (storyImage) storyImage.src = "";
    isStoryPaused = false;
  }

  // Tap-to-pause (Instagram-like press and hold) and side tap to switch
  if (storyContainer) {
    const pauseStory = () => { isStoryPaused = true; };
    const resumeStory = () => { isStoryPaused = false; };

    storyContainer.addEventListener("mousedown", pauseStory);
    storyContainer.addEventListener("mouseup", resumeStory);
    storyContainer.addEventListener("touchstart", pauseStory, { passive: true });
    storyContainer.addEventListener("touchend", resumeStory, { passive: true });

    // Click left 30% for previous, right 70% for next story
    storyContainer.addEventListener("click", e => {
      if (e.target.closest("#storyCloseBtn") || e.target.closest("#storyInstaLink")) {
        return;
      }
      const rect = storyContainer.getBoundingClientRect();
      const clickX = e.clientX - rect.left;
      if (clickX < rect.width * 0.3) {
        if (currentStoryId > 1) {
          openStory(currentStoryId - 1);
        }
      } else {
        if (currentStoryId < totalStories) {
          openStory(currentStoryId + 1);
        } else {
          closeStory();
        }
      }
    });
  }

  document.querySelectorAll(".story-circle-item").forEach(btn => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-story-id");
      openStory(id);
    });
  });

  if (storyCloseBtn) storyCloseBtn.addEventListener("click", closeStory);
  if (storyBackdrop) storyBackdrop.addEventListener("click", closeStory);

  // --- LIGHTBOX MODAL ---
  const lightboxModal = document.getElementById("lightboxModal");
  const lightboxImg = document.getElementById("lightboxImg");
  const lightboxCaption = document.getElementById("lightboxCaption");
  const lightboxInstaBtn = document.getElementById("lightboxInstaBtn");
  const lightboxClose = document.getElementById("lightboxClose");
  const lightboxBackdrop = document.getElementById("lightboxBackdrop");

  window.openLightbox = function (src, caption, instaUrl) {
    if (!lightboxModal || !lightboxImg) return;
    lightboxImg.src = src;
    if (lightboxCaption) {
      lightboxCaption.textContent = caption || "";
    }
    if (lightboxInstaBtn) {
      lightboxInstaBtn.href = instaUrl || "https://www.instagram.com/gym.asadullo.gulomov/";
    }
    lightboxModal.classList.add("open");
    lightboxModal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  };

  function closeLightbox() {
    if (!lightboxModal) return;
    lightboxModal.classList.remove("open");
    lightboxModal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    if (lightboxImg) lightboxImg.src = "";
  }

  if (lightboxClose) lightboxClose.addEventListener("click", closeLightbox);
  if (lightboxBackdrop) lightboxBackdrop.addEventListener("click", closeLightbox);

  window.addEventListener("keydown", e => {
    if (e.key === "Escape") {
      if (storyModal && storyModal.classList.contains("open")) closeStory();
      if (lightboxModal && lightboxModal.classList.contains("open")) closeLightbox();
      if (navMenu && navMenu.classList.contains("open")) {
        navMenu.classList.remove("open");
        menuBtn?.classList.remove("active");
        document.body.classList.remove("menu-open");
      }
    }
    if (storyModal && storyModal.classList.contains("open")) {
      if (e.key === "ArrowRight" && currentStoryId < totalStories) {
        openStory(currentStoryId + 1);
      } else if (e.key === "ArrowLeft" && currentStoryId > 1) {
        openStory(currentStoryId - 1);
      }
    }
  });

  // Close mobile drawer on outside click
  document.addEventListener("click", e => {
    if (navMenu && navMenu.classList.contains("open")) {
      if (!navMenu.contains(e.target) && menuBtn && !menuBtn.contains(e.target)) {
        navMenu.classList.remove("open");
        menuBtn.classList.remove("active");
        document.body.classList.remove("menu-open");
      }
    }
  });

  // Keyboard activation for role="button" elements
  document.addEventListener("keydown", e => {
    if (e.key === "Enter" || e.key === " ") {
      const activeEl = document.activeElement;
      if (
        activeEl &&
        activeEl.getAttribute("role") === "button" &&
        activeEl.tagName !== "BUTTON" &&
        activeEl.tagName !== "A"
      ) {
        e.preventDefault();
        activeEl.click();
      }
    }
  });

  // --- THEME MANAGEMENT (DARK / LIGHT) ---
  const THEME_STORAGE_KEY = "gymnasium-theme";

  function getPreferredTheme() {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === "dark" || saved === "light") return saved;
    } catch (e) {}
    if (window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches) {
      return "light";
    }
    return "dark";
  }

  function updateThemeUI(theme) {
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute("content", theme === "light" ? "#f8fafc" : "#06172f");
    }

    const dict = translations[currentLang] || translations.ru;
    const statusTexts = document.querySelectorAll(".theme-status-text");
    statusTexts.forEach(el => {
      el.textContent = theme === "dark" ? (dict.theme_dark || "Тёмная тема") : (dict.theme_light || "Светлая тема");
    });

    const themeToggleBtns = document.querySelectorAll(".theme-toggle-btn, .mobile-theme-toggle-pill");
    themeToggleBtns.forEach(btn => {
      btn.setAttribute("data-theme-active", theme);
      const title = theme === "dark" ? (dict.theme_light || "Светлая тема") : (dict.theme_dark || "Тёмная тема");
      btn.setAttribute("title", title);
      btn.setAttribute("aria-label", title);
    });
  }

  function applyTheme(theme, save = true) {
    if (theme !== "light" && theme !== "dark") theme = "dark";
    document.documentElement.setAttribute("data-theme", theme);
    if (save) {
      try {
        localStorage.setItem(THEME_STORAGE_KEY, theme);
      } catch (e) {}
    }
    updateThemeUI(theme);
  }

  function toggleTheme() {
    const current = document.documentElement.getAttribute("data-theme") || "dark";
    const next = current === "dark" ? "light" : "dark";
    applyTheme(next, true);
  }

  const themeToggleBtn = document.getElementById("themeToggleBtn");
  if (themeToggleBtn) {
    themeToggleBtn.addEventListener("click", toggleTheme);
  }

  const mobileThemeToggleBtn = document.getElementById("mobileThemeToggleBtn");
  if (mobileThemeToggleBtn) {
    mobileThemeToggleBtn.addEventListener("click", toggleTheme);
  }

  // Initialize theme
  const initialTheme = getPreferredTheme();
  applyTheme(initialTheme, false);

  // Load saved or default language
  let savedLang = "ru";
  try {
    savedLang = localStorage.getItem("gymnasium-language") || "ru";
  } catch (e) { }
  setLanguage(savedLang);

  window.addEventListener("load", () => {
    document.body.classList.add("loaded");
    updatePageProgress();
    updateActiveNavigation();
  });
})();
