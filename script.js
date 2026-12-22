(() => {
  "use strict";

  document.documentElement.classList.add("js");

  // --- Instagram content (stories + posts) ---------------------------------
  // Each item links to the real post on @gym.asadullo.gulomov.
  const POSTS = [
    {
      img: "images/russian_week.jpg",
      url: "https://www.instagram.com/p/DhAjhpAH2C7/",
      date: { ru: "16 декабря 2026", tj: "16 декабри 2026", en: "December 16, 2026" },
      label: { ru: "Русский язык", tj: "Забони русӣ", en: "Russian Week" },
      title: { ru: "Неделя русского языка", tj: "Ҳафтаи забони русӣ", en: "Russian Language Week" },
      text: {
        ru: "10 «В» и 10 «Д» соревновались на открытом уроке, провести его помогал 11 «В».",
        tj: "Синфҳои 10 «В» ва 10 «Д» дар дарси кушод мусобиқа карданд, синфи 11 «В» дар баргузорӣ кумак кард.",
        en: "Classes 10 V and 10 D competed at an open lesson; class 11 V helped to run it."
      }
    },
    {
      img: "images/lesson_5a.jpg",
      url: "https://www.instagram.com/p/Dg5J7N4HyPz/",
      date: { ru: "13 декабря 2026", tj: "13 декабри 2026", en: "December 13, 2026" },
      label: { ru: "5 «А»", tj: "5 «А»", en: "Class 5 A" },
      title: { ru: "Классный час в 5 «А»", tj: "Соати тарбиявӣ дар синфи 5 «А»", en: "Class hour in 5 A" },
      text: {
        ru: "Говорили о том, чем коррупция вредит обществу.",
        tj: "Мавзӯъ: «Коррупсия зуҳуроти номатлуби ҷомеа».",
        en: "The topic was how corruption harms society."
      }
    },
    {
      img: "images/awards_6b.jpg",
      url: "https://www.instagram.com/p/Dgke8o3n0Es/",
      date: { ru: "5 декабря 2026", tj: "5 декабри 2026", en: "December 5, 2026" },
      label: { ru: "6 «Б»", tj: "6 «Б»", en: "Class 6 B" },
      title: { ru: "6 «Б» победил в конкурсе", tj: "Ғолибияти синфи 6 «Б»", en: "Class 6 B wins a contest" },
      text: {
        ru: "Ученики участвовали в конкурсе «Ту қалби Тоҷикистон — Душанбе» и вернулись с наградами.",
        tj: "Хонандагон дар озмуни «Ту қалби Тоҷикистон — Душанбе» иштирок карда, ғолиб омаданд.",
        en: "The students took part in “Tu qalbi Tojikiston — Dushanbe” and came back with awards."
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
      storyOnly: true,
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
      storyOnly: true,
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
    },
    {
      img: "images/ass11.jpeg",
      url: "https://www.instagram.com/gym.asadullo.gulomov/",
      date: { ru: "2026", tj: "2026", en: "2026" },
      storyOnly: true,
      label: { ru: "Олимпиады", tj: "Олимпиадаҳо", en: "Olympiads" },
      title: {
        ru: "Научные достижения и олимпиады",
        tj: "Дастовардҳо ва ғолибони олимпиадаҳо",
        en: "Academic Olympiad victories"
      },
      text: {
        ru: "Победы гимназистов на городских и республиканских олимпиадах — гордость нашей школы.",
        tj: "Ғолибиятҳои пайвастаи хонандагони Гимназия дар олимпиадаҳои сатҳи гуногун.",
        en: "Consistent top achievements of our students in city and national educational olympiads."
      }
    }
  ];

  // Story highlights on the Instagram profile, grouped by school year.
  const HIGHLIGHTS = [
    { icon: "calendar", label: { ru: "2026–2027", tj: "2026–2027", en: "2026–2027" } },
    { icon: "calendar", label: { ru: "2025–2026", tj: "2025–2026", en: "2025–2026" } },
    { icon: "calendar", label: { ru: "2024–2025", tj: "2024–2025", en: "2024–2025" } },
    { icon: "calendar", label: { ru: "2023–2024", tj: "2023–2024", en: "2023–2024" } },
    { icon: "sprout", label: { ru: "Навруз 2025", tj: "Наврӯз 2025", en: "Navruz 2025" } },
    { icon: "party-popper", label: { ru: "Мероприятия 2025", tj: "Чорабиниҳо 2025", en: "Events 2025" } }
  ];
  const PROFILE = "https://www.instagram.com/gym.asadullo.gulomov/";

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
      nav_teachers: "Учителя",
      cta_enter: "Зайти в гимназию",
      v_inside: "Зайти внутрь",
      w_rooms: "Куда пройти",
      w_hall: "Холл",
      w_upper: "2 этаж",
      w_wing: "Коридор",
      w_pad: "Движение внутри",
      w_leave: "Выйти",
      w_back: "Назад",
      w_go: "Вперёд",
      p1: "Одилзода Маликноз Абухалим",
      p1r: "Директор",
      p2: "Рахимов Джамшед",
      p2r: "Первый заместитель директора, заместитель по учебной работе",
      p3: "Гафурова Табассум",
      p3r: "Заместитель директора по воспитательной работе",
      p4: "Неделя русского языка",
      p4r: "Педагоги на открытом уроке-соревновании 10 «В» и 10 «Д»",
      p5: "Классный час в 5 «А»",
      p5r: "Ведёт классный руководитель Табассум Гафурова",
      life_cap: "6 «Б» с наградами конкурса «Ту қалби Тоҷикистон — Душанбе»",
      hero_alt: "Здание гимназии имени Асадулло Гуломова",
      g_class: "Ученики гимназии в классе",
      hero_note: "3D-модель по фотографиям здания",
      nav_building: "Здание",
      b_h: "Здание на улице Мирзо Турсунзаде",
      b_p: "63 метра красной плитки с белыми пилястрами, стеклянный вход под аркой и три крыла во двор. Облетите здание, как на дроне, или зайдите внутрь: большой холл, парадная лестница и коридор на втором этаже.",
      pin_school: "Гимназия",
      pin_stadium: "Стадион «Спартак»",
      pin_alif: "Алиф",
      pin_street: "ул. Мирзо Турсунзаде",
      pin_park: "Детский парк",
      b_addr: "Душанбе, ул. Мирзо Турсунзаде, 76",
      b_near_t: "Рядом",
      b_near: "Стадион «Спартак», офис «Алиф»",
      b_route: "Маршрут в Яндекс Картах",
      b_note_g: "Это настоящая 3D-съёмка Google: дома, деревья и дороги такие, какими их сняли с воздуха. Метки поставлены по карте OpenStreetMap.",
      b_note: "Дома, улицы и форма здания взяты с карты OpenStreetMap, фасады соседей условные. Фасад гимназии собран по фотографиям. Холл и второй этаж внутри созданы для модели, это не план здания.",
      b_canvas: "3D-модель гимназии. Стрелки поворачивают, плюс и минус меняют расстояние. Внутри стрелки вверх и вниз ведут вперёд и назад",
      b_hint: "Тяните мышью, приближайте Ctrl + колесом",
      b_hint_touch: "Тяните пальцем, приближайте двумя",
      v_tools: "Управление 3D",
      v_in: "Ближе",
      v_out: "Дальше",
      v_fly: "Облёт дроном",
      v_time: "Вечер",
      v_full: "На весь экран",
      v_views: "Виды",
      v_facade: "Фасад",
      v_entrance: "Вход",
      v_street: "С улицы",
      v_yard: "Двор",
      v_top: "Сверху",
      coin_flip: "Перевернуть звезду",
      life_eyebrow: "Школьная жизнь",
      life_h: "Олимпиады, праздники, кружки и спорт",
      life_intro: "После уроков гимназисты готовятся к олимпиадам, выступают на праздниках, занимаются в кружках и играют за свою команду.",
      l1: "Олимпиады",
      l1p: "Более 250 гимназистов стали призёрами городских и республиканских олимпиад.",
      l2: "Праздники и концерты",
      l2p: "День учителя, День государственного языка, Навруз: ученики сами готовят выступления и поздравления.",
      l3: "Научные кружки",
      l3p: "Для тех, кто хочет изучать предмет глубже школьной программы.",
      l4: "Спорт",
      l4p: "Спортивные турниры между классами и школами.",
      hl_h: "Архив сторис по учебным годам",
      faq_eyebrow: "Вопросы",
      faq_h: "Что спрашивают родители",
      q1: "Открыт ли приём в гимназию?",
      a1: "Да, приём документов на 2026/2027 учебный год открыт. Условия приёма уточняйте в гимназии или в сообщениях Instagram.",
      q2: "На каких языках ведётся обучение?",
      a2: "На таджикском, русском и английском.",
      q3: "Где находится гимназия?",
      a3: "В Душанбе, в районе Исмоили Сомони. Точку на карте можно открыть в разделе «Контакты».",
      q4: "Как гимназия называлась раньше?",
      a4: "Гимназия № 9 имени Низами Гянджеви. Сейчас она носит имя Асадулло Гуломова.",
      q5: "Где следить за новостями?",
      a5: "В Instagram @gym.asadullo.gulomov: там публикуются фото и видео с мероприятий, а сторис собраны по учебным годам.",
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
      lead_h: "Учителя и руководство",
      lead_p: "Директор, заместители и уроки гимназии. Листайте вбок.",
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
      g_speech: "Ученицы выступают на школьной линейке",
      g_building: "Здание гимназии",
      contact_eyebrow: "Контакты",
      contact_h: "Приходите к нам",
      contact_addr: "Адрес",
      contact_place: "г. Душанбе, ул. Мирзо Турсунзаде, 76",
      contact_map: "Открыть на карте",
      footer_name: "Гимназия имени Асадулло Гуломова",
      footer_former: "Ранее — Гимназия № 9 имени Низами Гянджеви",
      footer_copy: "© 2026 Гимназия имени Асадулло Гуломова, Душанбе",
      footer_credits: "Фото Душанбе: Wikimedia Commons, лицензии CC BY и CC BY-SA. Авторы указаны на фотографиях.",
      dock_home: "Главная",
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
      nav_teachers: "Омӯзгорон",
      cta_enter: "Дохил шавед",
      v_inside: "Ба дарун",
      w_rooms: "Ба куҷо рафтан",
      w_hall: "Толор",
      w_upper: "Ошёнаи 2",
      w_wing: "Долон",
      w_pad: "Ҳаракат дар дарун",
      w_leave: "Баромад",
      w_back: "Ба ақиб",
      w_go: "Ба пеш",
      p1: "Одилзода Маликноз Абуҳалим",
      p1r: "Директор",
      p2: "Раҳимов Ҷамшед",
      p2r: "Муовини аввали директор ва муовини таълимии гимназия",
      p3: "Ғафурова Табассум",
      p3r: "Муовини директор оид ба корҳои тарбиявӣ",
      p4: "Ҳафтаи забони русӣ",
      p4r: "Омӯзгорон дар дарси кушоди мусобиқавии синфҳои 10 «В» ва 10 «Д»",
      p5: "Соати тарбиявӣ дар синфи 5 «А»",
      p5r: "Роҳбари синф Табассум Ғафурова",
      life_cap: "Синфи 6 «Б» бо ҷоизаҳои озмуни «Ту қалби Тоҷикистон — Душанбе»",
      hero_alt: "Бинои гимназияи ба номи Асадулло Ғуломов",
      g_class: "Хонандагони гимназия дар синф",
      hero_note: "Модели 3D аз рӯи аксҳои бино",
      nav_building: "Бино",
      b_h: "Бино дар кӯчаи Мирзо Турсунзода",
      b_p: "63 метр кошии сурх бо пиляструҳои сафед, даромадгоҳи шишагӣ зери равоқ ва се қанот ба ҳавлӣ. Гирди бино мисли дрон парвоз кунед ё ба дарун дароед: толори калон, зинаи асосӣ ва долони ошёнаи дуюм.",
      pin_school: "Гимназия",
      pin_stadium: "Варзишгоҳи «Спартак»",
      pin_alif: "Алиф",
      pin_street: "кӯчаи Мирзо Турсунзода",
      pin_park: "Боғи кӯдакон",
      b_addr: "Душанбе, кӯчаи Мирзо Турсунзода, 76",
      b_near_t: "Дар наздикӣ",
      b_near: "Варзишгоҳи «Спартак», дафтари «Алиф»",
      b_route: "Масир дар Яндекс Картаҳо",
      b_note_g: "Ин аксбардории воқеии 3D-и Google аст: хонаҳо, дарахтҳо ва роҳҳо ҳамон тавре ки аз ҳаво сабт шудаанд. Аломатҳо аз рӯи харитаи OpenStreetMap гузошта шудаанд.",
      b_note: "Хонаҳо, кӯчаҳо ва шакли бино аз харитаи OpenStreetMap гирифта шудаанд, намои ҳамсояҳо шартӣ аст. Намои гимназия аз рӯи аксҳо сохта шудааст. Толор ва ошёнаи дуюм барои модел сохта шудаанд, ин нақшаи бино нест.",
      b_canvas: "Модели 3D-и гимназия. Тирчаҳо мегардонанд, плюс ва минус масофаро тағйир медиҳанд. Дар дарун тирчаҳои боло ва поён ба пеш ва ба ақиб мебаранд",
      b_hint: "Бо муш кашед, бо Ctrl + чархак наздик кунед",
      b_hint_touch: "Бо ангушт кашед, бо ду ангушт наздик кунед",
      v_tools: "Идоракунии 3D",
      v_in: "Наздиктар",
      v_out: "Дуртар",
      v_fly: "Парвози дрон",
      v_time: "Шом",
      v_full: "Экрани пурра",
      v_views: "Намудҳо",
      v_facade: "Намои бино",
      v_entrance: "Даромад",
      v_street: "Аз кӯча",
      v_yard: "Ҳавлӣ",
      v_top: "Аз боло",
      coin_flip: "Гардондани ситора",
      life_eyebrow: "Ҳаёти мактабӣ",
      life_h: "Олимпиадаҳо, ҷашнҳо, маҳфилҳо ва варзиш",
      life_intro: "Баъд аз дарс хонандагон ба олимпиадаҳо омода мешаванд, дар ҷашнҳо баромад мекунанд, дар маҳфилҳо машғул мешаванд ва барои дастаи худ бозӣ мекунанд.",
      l1: "Олимпиадаҳо",
      l1p: "Зиёда аз 250 хонанда ғолиби олимпиадаҳои шаҳрӣ ва ҷумҳуриявӣ гаштаанд.",
      l2: "Ҷашнҳо ва консертҳо",
      l2p: "Рӯзи омӯзгор, Рӯзи забони давлатӣ, Наврӯз: хонандагон баромад ва табрикотро худашон омода мекунанд.",
      l3: "Маҳфилҳои илмӣ",
      l3p: "Барои онҳое, ки мехоҳанд фанро аз барномаи мактабӣ амиқтар омӯзанд.",
      l4: "Варзиш",
      l4p: "Мусобиқаҳои варзишӣ байни синфҳо ва мактабҳо.",
      hl_h: "Бойгонии сторисҳо аз рӯи солҳои таҳсил",
      faq_eyebrow: "Саволҳо",
      faq_h: "Волидон чӣ мепурсанд",
      q1: "Оё қабул ба гимназия кушода аст?",
      a1: "Бале, қабули ҳуҷҷатҳо барои соли таҳсили 2026/2027 кушода аст. Шартҳои қабулро дар гимназия ё тавассути паёмҳои Instagram дақиқ кунед.",
      q2: "Таълим бо кадом забонҳо мегузарад?",
      a2: "Бо забонҳои тоҷикӣ, русӣ ва англисӣ.",
      q3: "Гимназия дар куҷо ҷойгир аст?",
      a3: "Дар шаҳри Душанбе, ноҳияи Исмоили Сомонӣ. Нуқтаро дар харита аз бахши «Тамос» кушодан мумкин аст.",
      q4: "Гимназия пештар чӣ ном дошт?",
      a4: "Гимназияи № 9 ба номи Низомии Ганҷавӣ. Ҳоло он номи Асадулло Ғуломовро дорад.",
      q5: "Хабарҳоро аз куҷо пайгирӣ кардан мумкин?",
      a5: "Дар Instagram @gym.asadullo.gulomov: дар он ҷо аксу наворҳои чорабиниҳо нашр мешаванд ва сторисҳо аз рӯи солҳои таҳсил ҷамъ шудаанд.",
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
      lead_h: "Омӯзгорон ва роҳбарият",
      lead_p: "Директор, муовинон ва дарсҳои гимназия. Ба паҳлӯ варақ занед.",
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
      g_speech: "Баромади хонандагон дар саф",
      g_building: "Бинои гимназия",
      contact_eyebrow: "Тамос",
      contact_h: "Ба назди мо биёед",
      contact_addr: "Суроға",
      contact_place: "ш. Душанбе, кӯчаи Мирзо Турсунзода, 76",
      contact_map: "Дидан дар харита",
      footer_name: "Гимназияи ба номи Асадулло Ғуломов",
      footer_former: "Пештар — Гимназияи № 9 ба номи Низомии Ганҷавӣ",
      footer_copy: "© 2026 Гимназияи ба номи Асадулло Ғуломов, Душанбе",
      footer_credits: "Аксҳои Душанбе: Wikimedia Commons, иҷозатномаҳои CC BY ва CC BY-SA. Муаллифон дар аксҳо зикр шудаанд.",
      dock_home: "Асосӣ",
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
      nav_teachers: "Teachers",
      cta_enter: "Step inside",
      v_inside: "Go inside",
      w_rooms: "Where to go",
      w_hall: "Hall",
      w_upper: "2nd floor",
      w_wing: "Corridor",
      w_pad: "Moving inside",
      w_leave: "Leave",
      w_back: "Back",
      w_go: "Forward",
      p1: "Odilzoda Maliknoz Abuhalim",
      p1r: "Principal",
      p2: "Rahimov Jamshed",
      p2r: "First deputy principal, deputy for academic work",
      p3: "Ghafurova Tabassum",
      p3r: "Deputy principal for student development",
      p4: "Russian Language Week",
      p4r: "Teachers at an open lesson contest between classes 10 V and 10 D",
      p5: "Class hour in 5 A",
      p5r: "Led by class teacher Tabassum Ghafurova",
      life_cap: "Class 6 B with awards from the contest “Tu qalbi Tojikiston — Dushanbe”",
      hero_alt: "The Asadullo Gulomov Gymnasium building",
      g_class: "Gymnasium students in class",
      hero_note: "3D model made from photos of the building",
      nav_building: "Building",
      b_h: "The building on Mirzo Tursunzade Street",
      b_p: "63 metres of red tile with white pilasters, a glass entrance under an arch and three wings toward the yard. Circle the building like a drone, or go inside: a large hall, the main staircase and the second-floor corridor.",
      pin_school: "Gymnasium",
      pin_stadium: "Spartak stadium",
      pin_alif: "Alif",
      pin_street: "Mirzo Tursunzade St.",
      pin_park: "Children's park",
      b_addr: "76 Mirzo Tursunzade St., Dushanbe",
      b_near_t: "Nearby",
      b_near: "Spartak Stadium, Alif office",
      b_route: "Route in Yandex Maps",
      b_note_g: "This is real 3D imagery from Google: buildings, trees and roads as they were captured from the air. Labels are placed from OpenStreetMap.",
      b_note: "Buildings, streets and the shape of the school come from OpenStreetMap; neighbouring facades are generic. The gymnasium facade follows photos. The hall and the second floor were made for this model and are not a plan of the building.",
      b_canvas: "3D model of the gymnasium. Arrow keys turn it, plus and minus change the distance. Inside, up and down walk forward and back",
      b_hint: "Drag to turn, Ctrl + wheel to zoom",
      b_hint_touch: "Drag to turn, pinch to zoom",
      v_tools: "3D controls",
      v_in: "Closer",
      v_out: "Farther",
      v_fly: "Drone flight",
      v_time: "Evening",
      v_full: "Full screen",
      v_views: "Views",
      v_facade: "Facade",
      v_entrance: "Entrance",
      v_street: "From the street",
      v_yard: "Courtyard",
      v_top: "From above",
      coin_flip: "Turn the star over",
      life_eyebrow: "School life",
      life_h: "Olympiads, celebrations, clubs and sport",
      life_intro: "After lessons, students prepare for olympiads, perform at celebrations, join clubs and play for their team.",
      l1: "Olympiads",
      l1p: "More than 250 students have won prizes at city and national olympiads.",
      l2: "Celebrations and concerts",
      l2p: "Teachers' Day, State Language Day, Navruz: students prepare the performances and greetings themselves.",
      l3: "Science clubs",
      l3p: "For students who want to study a subject beyond the curriculum.",
      l4: "Sport",
      l4p: "Sports tournaments between classes and schools.",
      hl_h: "Story archive by school year",
      faq_eyebrow: "Questions",
      faq_h: "What parents ask",
      q1: "Are admissions open?",
      a1: "Yes, admissions for the 2026/2027 school year are open. Ask the gymnasium or send a message on Instagram for the admission terms.",
      q2: "What languages are used for teaching?",
      a2: "Tajik, Russian and English.",
      q3: "Where is the gymnasium?",
      a3: "In Dushanbe, Ismoili Somoni district. You can open the map in the Contact section.",
      q4: "What was the gymnasium called before?",
      a4: "Gymnasium No. 9 named after Nizami Ganjavi. It now bears the name of Asadullo Gulomov.",
      q5: "Where can I follow the news?",
      a5: "On Instagram at @gym.asadullo.gulomov, which posts photos and videos from events and keeps stories grouped by school year.",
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
      lead_h: "Teachers and leadership",
      lead_p: "The principal, deputies and lessons at the gymnasium. Swipe sideways.",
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
      g_speech: "Students speaking at a school assembly",
      g_building: "The gymnasium building",
      contact_eyebrow: "Contact",
      contact_h: "Come and visit",
      contact_addr: "Address",
      contact_place: "76 Mirzo Tursunzade St., Dushanbe",
      contact_map: "Open in maps",
      footer_name: "Asadullo Gulomov Gymnasium",
      footer_former: "Formerly Gymnasium No. 9 named after Nizami Ganjavi",
      footer_copy: "© 2026 Asadullo Gulomov Gymnasium, Dushanbe",
      footer_credits: "Photos of Dushanbe: Wikimedia Commons, CC BY and CC BY-SA licences. Authors are credited on each photo.",
      dock_home: "Home",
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

    postsEl.innerHTML = POSTS.filter(p => !p.storyOnly).map(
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

    document.getElementById("hlList").innerHTML = HIGHLIGHTS.map(
      h => `
      <li>
        <a href="${PROFILE}" target="_blank" rel="noopener">
          <span class="hl-star"><i data-lucide="${h.icon}"></i></span>
          <span>${esc(h.label[lang])}</span>
        </a>
      </li>`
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
  const sections = [...document.querySelectorAll("main > section[id]")];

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

  // --- Teachers strip ----------------------------------------------------------------
  const people = document.getElementById("peopleScroll");
  const slides = [...document.querySelectorAll("[data-slide]")];
  const calmScroll = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function slideState() {
    const end = people.scrollWidth - people.clientWidth;
    slides[0].disabled = people.scrollLeft < 8;
    slides[1].disabled = people.scrollLeft > end - 8;
  }
  slides.forEach(b =>
    b.addEventListener("click", () =>
      people.scrollBy({ left: Number(b.dataset.slide) * people.clientWidth * 0.6, behavior: calmScroll ? "auto" : "smooth" })
    )
  );
  people.addEventListener("scroll", slideState, { passive: true });
  window.addEventListener("resize", slideState);
  slideState();

  // --- 3D star coin ------------------------------------------------------------------
  const coinStage = document.getElementById("coinStage");
  const coinTilt = document.getElementById("coin");
  const coinBody = document.getElementById("coinBody");
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let flip = calm ? 0 : 180; // start on the seal, then turn to the building
  let flipTimer = null;

  const setFlip = deg => {
    flip = deg;
    coinBody.style.setProperty("--flip", `${deg}deg`);
  };
  const turnOver = () => setFlip(flip + 180);
  const scheduleFlips = () => {
    clearInterval(flipTimer);
    if (!calm) flipTimer = setInterval(turnOver, 7000);
  };

  setFlip(flip);
  if (!calm) setTimeout(turnOver, 1600);
  scheduleFlips();

  coinTilt.addEventListener("click", () => {
    turnOver();
    scheduleFlips();
  });

  if (!calm && window.matchMedia("(hover: hover)").matches) {
    coinStage.addEventListener("pointermove", e => {
      const r = coinStage.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      coinTilt.style.setProperty("--ry", `${(x * 24).toFixed(2)}deg`);
      coinTilt.style.setProperty("--rx", `${(-y * 24).toFixed(2)}deg`);
    });
    coinStage.addEventListener("pointerleave", () => {
      coinTilt.style.setProperty("--ry", "0deg");
      coinTilt.style.setProperty("--rx", "0deg");
    });
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) clearInterval(flipTimer);
    else scheduleFlips();
  });

  // --- Start -------------------------------------------------------------------------
  let saved = "ru";
  try {
    saved = localStorage.getItem(LANG_KEY) || "ru";
  } catch (e) {}
  setLanguage(saved);
  onScroll();
})();
