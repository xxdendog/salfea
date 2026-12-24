/**
 * Salfea — общий скрипт страниц.
 *
 * Библиотеки (подключены до этого файла): GSAP, ScrollTrigger, SplitText,
 * Lenis, NumberFlow.
 * Каждая init-функция сама проверяет, есть ли её блок на странице, и молча
 * выходит, если нет — поэтому файл общий для главной, продукта и блога.
 *
 * Содержание:
 *   Плавный скролл        lenis + ScrollTrigger
 *   Общее для страниц     initGlobalParallax, initTitleRoll (перекат текста),
 *                         initNavDropdown, initMobileMenu (+ createBurger),
 *                         initMobileCallButton, initAnchorScroll,
 *                         initModals,
 *                         initFaq, initCallbackForm, initMetricCounters,
 *                         initBackToTop (кнопка «наверх»),
 *                         initCookieBanner (плашка про cookie),
 *                         initFooterParallax (футер выезжает медленнее),
 *                         initAnalytics (Метрика, GA4 и цели; выключено,
 *                         пока не вписаны номера счётчиков)
 *   Блоки главной         initLogoRoll (буквы лого в первом экране),
 *                         initCardRoll (перекат заголовка карточки хита
 *                         по наведению),
 *                         initMarqueeScrollDirection (лого-ролл и лента SKU),
 *                         initFeaturesStack (тот же блок на телефоне:
 *                         стопка карточек),
 *                         initStickyFeatures (блок «Прямая цена»: пин и смена
 *                         слайдов, только от 992),
 *                         initDeliveryGlobe (глобус и орбита в блоке доставки)
 *   Страница продукта     initProductGallery (галерея товара),
 *                         initOptionsSlider (слайдер рулонов и снег
 *                         в блоке «Можно выбрать характеристики»)
 *   Блог                  initBlogMore («Загрузить ещё»),
 *                         initPostToc (оглавление статьи)
 *   Запуск                внизу файла
 *
 * Хелперы без префикса init (initCounters, initMarqueeDrag,
 * initStickyFeaturesBlock) вызываются из функций выше и отдельно не нужны.
 *
 */

gsap.registerPlugin(ScrollTrigger);

// ============================================================================
// Плавный скролл
// ============================================================================

// Lenis крутит страницу, ScrollTrigger пересчитывается на каждый его кадр
const lenis = new Lenis();
lenis.on('scroll', ScrollTrigger.update);
gsap.ticker.add((time) => lenis.raf(time * 1000));
gsap.ticker.lagSmoothing(0);


// 1rem = 1px макета (html { font-size: calc(100vw / 1440) }), поэтому размер
// шрифта корня — это и есть текущий масштаб вёрстки. Нужен везде, где из JS
// задаются величины в пикселях: отступы якорей, шаг слайдера, пороги.
const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 1;


// ============================================================================
// Общее для всех страниц
// ============================================================================

// Global Parallax (osmo): элементы с data-parallax="trigger"
function initGlobalParallax() {
  const mm = gsap.matchMedia();
  mm.add(
    {
      isMobile: '(max-width:479px)',
      isMobileLandscape: '(max-width:767px)',
      isTablet: '(max-width:991px)',
      isDesktop: '(min-width:992px)'
    },
    (context) => {
      const { isMobile, isMobileLandscape, isTablet, isDesktop } = context.conditions;

      // На телефоне и планшете параллакса нет совсем (решение заказчика
      // 17.12.2026: на мобильном он дёргался — страницу там крутит сам
      // браузер, на своём потоке, и скраб от скролла за ним не успевает).
      // Картинки стоят в покое, на своих местах из стилей.
      if (isTablet) return undefined;

      const ctx = gsap.context(() => {
        document.querySelectorAll('[data-parallax="trigger"]').forEach((trigger) => {
          const disable = trigger.getAttribute('data-parallax-disable');
          if (
            (disable === 'mobile' && isMobile) ||
            (disable === 'mobileLandscape' && isMobileLandscape) ||
            (disable === 'tablet' && isTablet) ||
            // «только на мобильном»: на десктопе у блока свой параллакс
            (disable === 'desktop' && isDesktop)
          ) {
            return;
          }

          const target = trigger.querySelector('[data-parallax="target"]') || trigger;
          const direction = trigger.getAttribute('data-parallax-direction') || 'vertical';
          const prop = direction === 'horizontal' ? 'xPercent' : 'yPercent';
          const scrubAttr = trigger.getAttribute('data-parallax-scrub');
          const scrub = scrubAttr ? parseFloat(scrubAttr) : true;
          const startAttr = trigger.getAttribute('data-parallax-start');
          const startVal = startAttr !== null ? parseFloat(startAttr) : 20;
          const endAttr = trigger.getAttribute('data-parallax-end');
          const endVal = endAttr !== null ? parseFloat(endAttr) : -20;
          const scrollStartRaw = trigger.getAttribute('data-parallax-scroll-start') || 'top bottom';
          const scrollStart = `clamp(${scrollStartRaw})`;
          const scrollEndRaw = trigger.getAttribute('data-parallax-scroll-end') || 'bottom top';
          const scrollEnd = `clamp(${scrollEndRaw})`;

          gsap.fromTo(
            target,
            { [prop]: startVal },
            {
              [prop]: endVal,
              ease: 'none',
              scrollTrigger: {
                trigger,
                start: scrollStart,
                end: scrollEnd,
                scrub
              }
            }
          );
        });
      });

      return () => ctx.revert();
    }
  );
}


// Перекат текста в кадре (приём с madewithgsap.com).
// SplitText режет надпись, каждую строку заворачивает в маску (mask: 'lines'),
// а мы кладём под кромку маски копию — строки или каждой буквы. Когда надпись
// входит в кадр, оригинал уезжает вверх и на его место встаёт копия.
// Заголовки катятся словами в кадре, цифры первого экрана — побуквенно
// вразнобой. Заголовок и описание первого экрана не анимируются: там катается
// только логотип (initLogoRoll). Стили разметки — scss/blocks/_title-roll.scss.
const TITLE_ROLL = '.sec-title:not([data-features-text])';
const CHAR_ROLL = '.hero-stats__value';

// Тайминг и изинг одни на все текстовые перекаты, чтобы текст на сайте
// двигался одинаково (значения авторские)
const ROLL_TIME = 1;
const ROLL_EASE = 'expo.inOut';

function initTitleRoll() {
  // На страницах блога (лента и статьи) текст не анимируется — так решил
  // заказчик 11.12.2026: там читают, а не смотрят
  if (document.body.classList.contains('page-blog')) return;

  const wordTargets = document.querySelectorAll(TITLE_ROLL);
  const charTargets = document.querySelectorAll(CHAR_ROLL);
  const total = wordTargets.length + charTargets.length;
  if (!total || typeof SplitText === 'undefined') return;

  gsap.registerPlugin(SplitText);

  // до готовности шрифтов резать нельзя — строки лягут по запасному шрифту
  document.fonts.ready.then(() => {
    wordTargets.forEach((el) => createRoll(el, 'words'));
    charTargets.forEach((el) => createRoll(el, 'chars'));
  });
}

// Общее для всех режимов: под кромку маски кладём копию каждой части
// и считаем путь переката в процентах — тогда он не зависит от ширины окна
function prepareRoll(parts) {
  parts.forEach((part) => {
    const copy = document.createElement('span');
    copy.className = 'roll-copy';
    copy.setAttribute('aria-hidden', 'true');
    copy.innerHTML = part.innerHTML;
    part.appendChild(copy);
  });

  const first = parts[0];
  return (-100 * first.querySelector('.roll-copy').offsetTop) / first.offsetHeight;
}


// mode — что именно катится:
//   'words' — заголовки: слова вразнобой внутри своей строки, строки со сдвигом
//   'chars' — короткие надписи вроде цифр первого экрана: буквы вразнобой
//   'lines' — описание первого экрана: строки целиком и разом
function createRoll(el, mode) {
  el.classList.add('title-roll');

  // Связка reduceWhiteSpace: false + выравнивание по центру собирает строки
  // неверно: сохранённые пробелы на концах строк сбивают замер, и два
  // визуальных ряда попадают в одну «строку» SplitText. Маска тогда выше
  // строки ровно вдвое, и копия переката видна прямо под оригиналом.
  // На время замера выравнивание снимаем, после сборки возвращаем: строки
  // получаются блоками, и центрирование к ним применяется уже готовым.
  const centred = /center|right/.test(getComputedStyle(el).textAlign);
  const unalign = () => { if (centred) el.style.textAlign = 'left'; };
  const realign = (self) => {
    if (!centred) return;
    el.style.textAlign = '';
    // Выравнивание, которое было на заголовке в момент замера, SplitText
    // переносит на сами строки — снимаем и там, иначе строки остаются
    // прижатыми влево, хотя у заголовка снова стоит center
    self.lines.forEach((line) => {
      line.style.textAlign = '';
      if (line.parentElement !== el) line.parentElement.style.textAlign = '';
    });
  };
  unalign();

  SplitText.create(el, {
    type: mode === 'chars' ? 'lines,words,chars' : 'lines,words',
    // имена односложные не случайно: обёртку-маску SplitText называет сам,
    // дописывая «-mask» к каждому слову класса (line → line-mask)
    linesClass: 'line',
    wordsClass: 'word',
    charsClass: 'char',
    mask: 'lines',
    // SplitText по умолчанию схлопывает любые пробелы в обычный и рвёт текст
    // по ним — неразрывные пробелы в вёрстке тогда перестают держать предлоги.
    // С reduceWhiteSpace: false «в&nbsp;рулоне» остаётся одним словом и на
    // другую строку предлог не уезжает.
    reduceWhiteSpace: false,
    autoSplit: true, // при смене ширины окна строки пересобираются
    onRevert: unalign, // пересборка после ресайза — снова замеряем без выравнивания
    onSplit(self) {
      realign(self);
      const parts = self[mode]; // chars / words / lines — имена от SplitText
      if (!parts.length) return undefined;

      const roll = { yPercent: prepareRoll(parts), duration: ROLL_TIME, ease: ROLL_EASE };
      const scrollTrigger = { trigger: el, start: 'top 80%' };

      // возврат анимации отдаём SplitText: он сам убьёт её при пересборке
      if (mode !== 'words') {
        return gsap.to(parts, {
          ...roll,
          // описание первого экрана трогается на секунду позже заголовка
          delay: mode === 'lines' ? 0.5 : 0.3,
          // буквы идут вразнобой, строки — разом
          stagger: mode === 'chars' ? { each: 0.034, from: 'random' } : 0,
          scrollTrigger
        });
      }

      // Заголовки: буквы вразнобой по всему заголовку слишком рябят, а строки
      // целиком — слишком ровно. Середина: катятся слова, случайный порядок
      // ограничен своей строкой, строки трогаются с шагом 0.12.
      const tl = gsap.timeline({ delay: 0.3, scrollTrigger });

      self.lines.forEach((line, i) => {
        tl.to(line.querySelectorAll('.word'), {
          ...roll,
          stagger: { each: 0.05, from: 'random' }
        }, i * 0.12);
      });

      return tl;
    }
  });
}


// Перекат заголовка карточки хита по наведению (блок 2 главной): та же
// разметка, что у createRoll, но надпись катится целиком (строкой, без
// разбивки на буквы) по mouseenter и только вперёд. После прохода она
// мгновенно встаёт в начало — копия
// неотличима от оригинала, поэтому сброс не виден. Пока перекат идёт,
// повторное наведение его не перезапускает. Изинг мягкий, как у остального
// ховера карточки (рост рулона — --ease-out-quart). На тач-экранах ховера
// нет — там функция выходит.
const CARD_ROLL_TIME = 0.8;
const CARD_ROLL_EASE = 'power4.out';

function initCardRoll() {
  const cards = document.querySelectorAll('.hit-card');
  if (!cards.length || typeof SplitText === 'undefined') return;
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

  gsap.registerPlugin(SplitText);

  document.fonts.ready.then(() => {
    cards.forEach((card) => {
      const title = card.querySelector('.hit-card__title');
      if (!title) return;
      title.classList.add('title-roll');

      let lines = [];
      let path = 0;
      let busy = false;

      SplitText.create(title, {
        type: 'lines',
        linesClass: 'line',
        mask: 'lines',
        reduceWhiteSpace: false,
        autoSplit: true,
        onSplit(self) {
          lines = self.lines;
          path = lines.length ? prepareRoll(lines) : 0;
          busy = false;
        }
      });

      card.addEventListener('mouseenter', () => {
        if (busy || !lines.length) return;
        busy = true;
        const targets = lines;
        gsap.to(targets, {
          yPercent: path,
          duration: CARD_ROLL_TIME,
          ease: CARD_ROLL_EASE,
          onComplete() {
            gsap.set(targets, { yPercent: 0 });
            if (targets === lines) busy = false;
          }
        });
      });
    });
  });
}


// Мобильное меню: бургер раскрывает панель во весь экран.
// Пока она открыта — страница под ней не скроллится (глушим Lenis), строки
// выезжают по очереди тем же изингом, что и остальные перекаты на сайте.
// Закрывается крестом, Esc, клику по ссылке и переходу на десктопную ширину.
// Кнопка-бургер: анимация из снипета osmo Burger Menu Button, значения и
// порядок шагов авторские. Открытие: средняя полоса схлопывается, крайние
// разъезжаются в стороны и гаснут, затем мгновенно переставляются уже
// повёрнутыми — и возвращаются в кадр готовым крестом. Закрытие — одним
// движением обратно. Смещения заданы в em и считаются от кегля кнопки
// (см. .burger в _mob-menu.scss).
function createBurger(button) {
  const lines = Array.from(button.querySelectorAll('.burger__line'));
  if (lines.length < 3) return null;
  const [line1, line2, line3] = lines;

  // CustomEase подключён не на всех страницах (на блоге его нет) — там
  // берём ближайший встроенный
  if (window.CustomEase && !CustomEase.get('button-ease')) {
    gsap.registerPlugin(CustomEase);
    CustomEase.create('button-ease', '0.5, 0.05, 0.05, 0.99');
  }
  const ease = window.CustomEase ? 'button-ease' : 'power3.inOut';

  const tl = gsap.timeline({ defaults: { overwrite: 'auto', ease, duration: 0.3 } });

  return {
    open() {
      tl.clear()
        .to(line2, { scaleX: 0, opacity: 0 })                       // средняя схлопывается
        .to(line1, { x: '-1.3em', opacity: 0 }, '<')                // верхняя уезжает влево
        .to(line3, { x: '1.3em', opacity: 0 }, '<')                 // нижняя — вправо
        .to([line1, line3], { opacity: 0, duration: 0.1 }, '<+=0.2')
        .set(line1, { rotate: -135, y: '-1.3em', scaleX: 0.9 })     // переставляем повёрнутыми
        .set(line3, { rotate: 135, y: '-1.4em', scaleX: 0.9 }, '<')
        .to(line1, { opacity: 1, x: '0em', y: '0.5em' })            // и возвращаем крестом
        .to(line3, { opacity: 1, x: '0em', y: '-0.25em' }, '<+=0.1');
    },
    close() {
      tl.clear().to(lines, {
        scaleX: 1, rotate: 0, x: '0em', y: '0em', opacity: 1,
        duration: 0.45, overwrite: 'auto'
      });
    }
  };
}


function initMobileMenu() {
  const header = document.querySelector('.header');
  const toggle = document.querySelector('[data-mob-toggle]');
  const menu = document.querySelector('[data-mob-menu]');
  if (!header || !toggle || !menu) return;

  const burger = createBurger(toggle);
  const rows = Array.from(menu.querySelectorAll('[data-mob-link]'));
  let open = false;

  // «Продукты» раскрывают карточки товаров по нажатию (макет 1111); при
  // закрытии меню раскрывашка сворачивается — без анимации и уже после
  // шторки, чтобы не дёргать содержимое, пока панель уезжает
  const subToggle = menu.querySelector('[data-mob-sub-toggle]');
  const sub = subToggle && document.getElementById(subToggle.getAttribute('aria-controls'));
  let subReset = 0;
  const setSub = (next, instant = false) => {
    if (!sub) return;
    subToggle.setAttribute('aria-expanded', String(next));
    sub.classList.toggle('is--instant', instant);
    sub.classList.toggle('is--open', next);
    if (instant) requestAnimationFrame(() => sub.classList.remove('is--instant'));
  };
  if (sub) {
    subToggle.addEventListener('click', () => setSub(subToggle.getAttribute('aria-expanded') !== 'true'));
  }

  const setOpen = (next) => {
    if (next === open) return;
    open = next;
    header.classList.toggle('is--menu', open);
    toggle.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-hidden', String(!open));
    if (burger) (open ? burger.open : burger.close)();

    clearTimeout(subReset);
    if (open) {
      lenis.stop();
      // фото в карточках «Продуктов» ленивые, а в свёрнутом блоке браузер
      // считает их невидимыми и не грузит — к раскрытию их бы ещё не было
      if (sub) sub.querySelectorAll('img[loading="lazy"]').forEach((img) => { img.loading = 'eager'; });
      // панель раскрывается справа налево, содержимое приходит справа
      // из прозрачности — все строки разом, без очереди (18.12.2026)
      gsap.fromTo(rows,
        { x: 40 * rem(), autoAlpha: 0 },
        { x: 0, autoAlpha: 1, duration: 0.9, ease: 'power2.out', delay: 0.18 });
    } else {
      lenis.start();
      gsap.killTweensOf(rows);
      gsap.set(rows, { clearProps: 'all' });
      subReset = setTimeout(() => setSub(false, true), 800); // шторка — 0.8 с
    }
  };

  toggle.addEventListener('click', () => setOpen(!open));
  rows.forEach((row) => row.addEventListener('click', (e) => {
    if (e.target.closest('a')) setOpen(false);
  }));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') setOpen(false);
  });
  // вернулись на десктопную ширину — панели там нет, состояние надо сбросить
  window.matchMedia('(min-width: 992px)').addEventListener('change', (e) => {
    if (e.matches) setOpen(false);
  });
}


// Кнопка-телефон в шапке: на десктопе открывает окно «Контакты», на телефоне —
// сразу форму заявки. Контакты на мобильном и так лежат в меню целиком,
// поэтому второе окно с ними дублирует меню, а форма — следующий шаг.
// Цель читается в момент клика (initModals берёт её из атрибута), поэтому
// достаточно переписать атрибут при смене ширины.
function initMobileCallButton() {
  const btn = document.querySelector('.header-contact[data-modal-open]');
  if (!btn) return;

  const wide = window.matchMedia('(min-width: 992px)');
  const desktopTarget = btn.getAttribute('data-modal-open');

  const apply = () => {
    btn.setAttribute('data-modal-open', wide.matches ? desktopTarget : '#modal-callback');
  };

  apply();
  wide.addEventListener('change', apply);
}


// Выпадающее меню «Продукты» в шапке (osmo Multilevel Navigation):
// открывается по наведению и по клику, закрывается уходом мыши, Esc,
// кликом мимо и наведением на соседний пункт. Пока открыто — шапка тёмная.
function initNavDropdown() {
  const header = document.querySelector('.header');
  const toggle = header && header.querySelector('[data-dropdown-toggle]');
  const panel = header && header.querySelector('[data-dropdown-panel]');
  if (!toggle || !panel) return;

  const links = Array.from(panel.querySelectorAll('a'));

  const setOpen = (open) => {
    toggle.dataset.dropdownToggle = open ? 'open' : 'closed';
    toggle.setAttribute('aria-expanded', String(open));
    panel.setAttribute('aria-hidden', String(!open));
    panel.classList.toggle('is--open', open);
    header.classList.toggle('is--open', open);
  };

  setOpen(false);
  toggle.setAttribute('aria-haspopup', 'true');

  toggle.addEventListener('mouseenter', () => setOpen(true));
  // панель лежит внутри .header, поэтому уход мыши из шапки закрывает и её
  header.addEventListener('mouseleave', () => setOpen(false));

  // наведение на любой другой пункт меню закрывает панель
  header.querySelectorAll('.header-nav a, .header-actions a').forEach((el) => {
    el.addEventListener('mouseenter', () => setOpen(false));
  });

  toggle.addEventListener('click', (e) => {
    e.preventDefault();
    const open = toggle.dataset.dropdownToggle !== 'open';
    setOpen(open);
    if (open && links[0]) links[0].focus();
  });

  document.addEventListener('click', (e) => {
    if (!toggle.contains(e.target) && !panel.contains(e.target)) setOpen(false);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || toggle.dataset.dropdownToggle !== 'open') return;
    setOpen(false);
    toggle.focus();
  });

  // стрелками вверх/вниз ходим по карточкам
  panel.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const i = links.indexOf(document.activeElement);
    const next = e.key === 'ArrowDown' ? i + 1 : i - 1 + links.length;
    links[next % links.length].focus();
  });
}

// Плавный скролл к якорям через Lenis.
// data-anchor-offset сдвигает точку остановки — заголовкам в статье нужен
// запас, иначе якорь встаёт ровно под шапку и уезжает за неё.
function initAnchorScroll() {
  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener('click', (e) => {
      const href = link.getAttribute('href');
      if (href.length < 2) return;
      const target = document.querySelector(href);
      if (!target) return;
      e.preventDefault();
      // значение пишем в единицах макета (1 = 1px на 1440), умножение на rem()
      // тянет запас вместе с вёрсткой
      lenis.scrollTo(target, { offset: Number(link.dataset.anchorOffset || 0) * rem() });
    });
  });
}


// Модалки: [data-modal-open="#id"] открывает, [data-modal-close] и Esc закрывают
function initModals() {
  let current = null;

  const open = (selector) => {
    const modal = document.querySelector(selector);
    if (!modal || modal === current) return;
    // кнопка внутри окна может открыть другое окно (из «Влажные — в
    // разработке» в заявку): текущее схлопывается, новое раскрывается
    if (current) close();
    current = modal;
    if (selector === '#modal-callback') track('form_open');
    modal.classList.add('is--open');
    lenis.stop();
  };

  // Закрытие — шторка уезжает в обратную сторону: на время анимации вешаем
  // is--closing, окно остаётся видимым, и только потом снимаем оба класса
  const close = () => {
    if (!current) return;
    const modal = current;
    current = null;
    lenis.start();
    // is--open снимаем сразу — именно он держит окно раскрытым; is--closing
    // оставляем на время анимации, он не даёт окну пропасть раньше времени
    modal.classList.add('is--closing');
    modal.classList.remove('is--open');
    setTimeout(() => modal.classList.remove('is--closing'), 800);
  };

  document.querySelectorAll('[data-modal-open]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      open(btn.getAttribute('data-modal-open'));
    });
  });

  document.querySelectorAll('.modal [data-modal-close]').forEach((el) => {
    el.addEventListener('click', close);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close();
  });
}


// FAQ-аккордеон: открытым может быть один вопрос, анимация через max-height
function initFaq() {
  document.querySelectorAll('.faq-item').forEach((item) => {
    const head = item.querySelector('.faq-item__head');
    const body = item.querySelector('.faq-item__body');
    if (!head || !body) return;

    head.addEventListener('click', () => {
      const isOpen = item.classList.contains('is--open');

      // закрываем соседей
      item.parentElement.querySelectorAll('.faq-item.is--open').forEach((other) => {
        other.classList.remove('is--open');
        other.querySelector('.faq-item__body').style.maxHeight = '';
        other.querySelector('.faq-item__head').setAttribute('aria-expanded', 'false');
      });

      if (!isOpen) {
        item.classList.add('is--open');
        body.style.maxHeight = body.scrollHeight + 'px';
        head.setAttribute('aria-expanded', 'true');
      }
    });
  });
}


// Формы обратной связи (в секции и в попапе): валидация, отправка, состояния.
// Заявку принимает api/lead.php и пересылает в Telegram. «Отправлена» пишем
// только после его ответа. На превью GitHub Pages обработчик не работает —
// там форма честно покажет ошибку.
const LEAD_URL = new URL('../api/lead.php', document.currentScript.src).href;
const LEAD_SENT = 'Заявка отправлена! Менеджер свяжется с вами в течение рабочего дня.';
const LEAD_FAILED = 'Не получилось отправить заявку. Позвоните или напишите нам: +375 (44) 770-30-00.';

async function sendLead(form) {
  const data = Object.fromEntries(new FormData(form));
  data.agree = form.elements.agree.checked;
  data.page = window.location.pathname;

  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 20000);
  try {
    const response = await fetch(LEAD_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
      signal: abort.signal
    });
    // проверяем и тело: защита хостинга может ответить своей страницей с кодом 200
    return response.ok && (await response.json()).ok === true;
  } catch (e) {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

function initCallbackForm() {
  const validators = {
    name: (v) => v.trim().length > 1,
    email: (v) => /^\S+@\S+\.\S+$/.test(v.trim()),
    phone: (v) => (v.match(/\d/g) || []).length >= 9
  };

  const getFieldWrap = (input) => input.closest('.form-field, .form-check');

  document.querySelectorAll('form[data-callback]').forEach((form) => {
    const status = form.querySelector('.callback-form__status');

    function validateInput(input) {
      const wrap = getFieldWrap(input);
      let valid = true;
      if (input.required) {
        valid = input.type === 'checkbox'
          ? input.checked
          : (validators[input.name] ? validators[input.name](input.value) : input.value.trim() !== '');
      }
      wrap.classList.toggle('is--error', !valid);
      return valid;
    }

    const inputs = form.querySelectorAll('input, textarea');

    inputs.forEach((input) => {
      const clear = () => getFieldWrap(input).classList.remove('is--error');
      input.addEventListener('input', clear);
      input.addEventListener('change', clear);
      if (input.type !== 'checkbox') {
        input.addEventListener('blur', () => {
          if (input.value.trim() !== '') validateInput(input);
        });
      }
    });

    let sending = false;

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (sending) return; // второе нажатие, пока первая заявка в пути

      let firstInvalid = null;
      inputs.forEach((input) => {
        if (!validateInput(input) && !firstInvalid) firstInvalid = input;
      });

      if (firstInvalid) {
        status.classList.remove('is--visible');
        firstInvalid.focus();
        return;
      }

      sending = true;
      status.classList.remove('is--visible');
      form.setAttribute('aria-busy', 'true');
      const sent = await sendLead(form);
      form.removeAttribute('aria-busy');
      sending = false;

      // при ошибке поля не очищаем: заявку можно отправить ещё раз
      if (sent) {
        track('form_submit');
        form.reset();
      }
      status.textContent = sent ? LEAD_SENT : LEAD_FAILED;
      status.classList.toggle('is--error', !sent);
      status.classList.add('is--visible');
    });
  });
}


// Лента, которую можно тянуть мышкой (data-marquee-drag).
// Во время перетаскивания двигаем время самой бесконечной анимации — лента
// не рвётся и не теряет позицию. На отпускании даём разгон через timeScale,
// и он плавно гаснет до обычной скорости — это и есть инерция.
function initMarqueeDrag(marquee, animation, loopWidth) {
  const duration = animation.duration();
  let dragging = false;
  let lastX = 0;
  let lastTime = 0;
  let velocity = 0; // px/мс, нужна для броска
  let moved = 0;

  const shift = (dx) => {
    let time = animation.totalTime() - (dx / loopWidth) * duration;
    if (time < 0) time += Math.ceil(-time / duration) * duration; // не уходим в минус
    animation.totalTime(time);
  };

  marquee.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    dragging = true;
    moved = 0;
    velocity = 0;
    lastX = e.clientX;
    lastTime = performance.now();
    animation.pause();
    marquee.setPointerCapture(e.pointerId);
    marquee.classList.add('is--dragging');
  });

  marquee.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const now = performance.now();
    const dx = e.clientX - lastX;
    velocity = dx / (now - lastTime || 16);
    moved += Math.abs(dx);
    lastX = e.clientX;
    lastTime = now;
    shift(dx);
  });

  const release = () => {
    if (!dragging) return;
    dragging = false;
    marquee.classList.remove('is--dragging');
    animation.play();

    // скорость броска в единицах timeScale + плавное возвращение к обычной
    const base = Math.sign(animation.timeScale()) || -1;
    const boost = gsap.utils.clamp(-40, 40, (-velocity * duration * 1000) / loopWidth);
    animation.timeScale(base + boost);
    gsap.to(animation, { timeScale: base, duration: 1.2, ease: 'power3.out', overwrite: true });
  };

  marquee.addEventListener('pointerup', release);
  marquee.addEventListener('pointercancel', release);

  // после протяжки карточку не открываем
  marquee.addEventListener('click', (e) => {
    if (moved > 8) e.preventDefault();
  }, true);

  // иначе картинки внутри ссылок перехватывают перетаскивание
  marquee.addEventListener('dragstart', (e) => e.preventDefault());
}


// Цифры рейтинга (NumberFlow): когда полоса входит в кадр, значения
// прокручиваются одометром от нуля к реальным. Модуль подключён в разметке,
// кастомный элемент может определиться позже — тогда настраиваем повторно.
// Полоса показателей одна на блоки «рейтинг» и «производство» (общий
// компонент .metrics), но запуск у каждой свой: блоки стоят в разных местах
// страницы и в кадр попадают в разное время.
function initMetricCounters() {
  document.querySelectorAll('.metrics, [data-counters]').forEach(initCounters);
}

// Одна механика на все счётчики: значения стартуют с data-from (или нуля)
// и при входе полосы в кадр прокручиваются одометром к data-count
// group — одна полоса показателей: и цифры, и триггер берём внутри неё,
// иначе соседняя полоса на другом конце страницы заводится вместе с этой
function initCounters(group) {
  const flows = Array.from(group.querySelectorAll('[data-count]'));
  if (!flows.length) return;

  const fired = new Set(); // запущенные — им значение ставится заново, если компонент определился позже

  const setup = (el) => {
    const digits = Number(el.dataset.digits || 0);
    // Разрядность фиксируем по большему из старта и цели: иначе элемент
    // по мере набора разрядов расширяется и цифры едут сбоку.
    const intLen = (v) => String(Math.trunc(Math.abs(parseFloat(v) || 0))).length;
    const pad = Math.max(intLen(el.dataset.count), intLen(el.dataset.from));
    // дробные держим на en-US, иначе 4.9 показывается как 4,9
    el.locales = digits ? 'en-US' : 'ru-RU';
    el.format = {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
      minimumIntegerDigits: pad,
      useGrouping: false // в макете число слитно: 9000, а не 9 000
    };
    el.transformTiming = { duration: 2200, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' };
    el.spinTiming = { duration: 2200, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' };
    el.opacityTiming = { duration: 400, easing: 'ease-out' };
    // Направление одно на всё число и совпадает со знаком изменения: растём —
    // крутим вверх, уменьшаемся — вниз (9 → 8 … → 1, а не 9 → 0 → 1).
    // При trend: 0 компонент выбирает направление для каждой цифры сам,
    // и разряды едут вразнобой.
    el.trend = parseFloat(el.dataset.count) >= Number(el.dataset.from || 0) ? 1 : -1;
    // стартовое значение: у «#1» крутим сверху, от 21 — иначе с нуля
    setValue(el, Number(el.dataset.from || 0));
  };

  const setValue = (el, value) => {
    if (typeof el.update === 'function') el.update(value);
    else el.textContent = String(value);
  };

  const fire = (el, delay = 0) => {
    fired.add(el);
    gsap.delayedCall(delay, () => setValue(el, parseFloat(el.dataset.count)));
  };

  flows.forEach(setup);

  if (window.customElements && !customElements.get('number-flow')) {
    customElements.whenDefined('number-flow').then(() => {
      flows.forEach(setup);
      fired.forEach((el) => setValue(el, parseFloat(el.dataset.count)));
    });
  }

  // На телефоне колонки полосы стоят друг под другом, и общий запуск крутил
  // нижние цифры ещё за экраном — там каждая стартует сама, входя в кадр
  // (заказчик 20.12.2026). На компьютере полоса видна целиком: общий
  // запуск, карточки трогаются одна за другой, иначе всё проскакивает разом.
  if (window.matchMedia('(max-width: 991px)').matches) {
    flows.forEach((el) => ScrollTrigger.create({
      trigger: el,
      start: 'top 85%',
      once: true,
      onEnter: () => fire(el)
    }));
    return;
  }

  ScrollTrigger.create({
    trigger: group,
    start: 'top 80%',
    once: true,
    onEnter: () => flows.forEach((el, i) => fire(el, i * 0.18))
  });
}


// Логотип в ленте первого экрана: знак и буквы перекатываются после загрузки —
// уезжают вверх, и на их место встают такие же копии, лежащие под маской.
// Настройки как у референса (madewithgsap): порядок случайный, шаг 34 мс,
// expo.inOut. Все копии ленты анимируем одним твином, иначе каталось бы
// вразнобой. Заголовок и описание первого экрана не анимируются.
// Запас, на который оригинал уезжает за верхнюю кромку маски. Копия лежит
// не ровно на высоте фигуры, а на запас ниже, и перекат идёт на ту же
// величину: копия приходит точно на место, а низ оригинала оказывается
// за кромкой, а не впритык к ней. Впритык математически верно, но на экране
// композитор округляет слой до целых пикселей, и из-под кромки проступает
// ниточка предыдущей копии. Те же грабли, что у переката заголовков
// (там копия стоит на 100% + зазор + 2px).
const LOGO_ROLL = { delay: 0.3, step: 0.034, gap: 4 };

function initLogoRoll() {
  const parts = document.querySelectorAll('.logo-letter');
  if (!parts.length) return;

  // Копия — последний потомок группы: у букв это <path>, у знака <g>
  parts.forEach((g) => {
    const shift = Number(g.dataset.roll) + LOGO_ROLL.gap;
    g.lastElementChild.setAttribute('transform', `translate(0 ${shift})`);
    g.dataset.roll = shift;
  });

  const start = () => {
    // Лента состоит из пяти одинаковых копий. Фильтровать по видимости
    // бесполезно: пока идёт перекат, лента едет и в кадр въезжают копии,
    // которые на старте были за краем. Поэтому катим все, но задержку берём
    // не от элемента, а от места фигуры внутри своего блока — знак и шесть
    // букв. Копии одной буквы едут синхронно, разбежка короткая (7 шагов).
    const slots = 7;
    const order = gsap.utils.shuffle(Array.from({ length: slots }, (v, i) => i));
    const slotOf = (el) => {
      const item = el.closest('.marquee-item');
      return item ? Array.from(item.querySelectorAll('.logo-letter')).indexOf(el) : 0;
    };

    gsap.to(parts, {
      // ход лежит в data-roll — у группы две копии, bbox не годится
      y: (i, el) => -Number(el.dataset.roll),
      duration: ROLL_TIME,
      ease: ROLL_EASE,
      delay: LOGO_ROLL.delay,
      stagger: (i, el) => order[slotOf(el) % slots] * LOGO_ROLL.step
    });
  };

  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });
}


// Back To Top Button (osmo): кнопка «наверх» в правом нижнем углу.
// Появляется, когда страница прокручена на половину экрана, и прячется
// обратно. Значения появления авторские: поворот −65°, масштаб 0.4 → 1,
// 0.45s power4.out; уход чуть короче и с масштаба 0.6. Обёртка скрыта
// стилями, снимаем это только здесь — иначе кнопка мигала бы при загрузке.
const BACK_TOP = { showAt: 50, time: 0.45, back: 0.4, turn: -65 };

// Плашка про cookie: показывается один раз, через секунду после загрузки
// (чтобы не спорить с первым экраном). «Хорошо» пишет согласие в localStorage
// и схлопывает плашку тем же движением, что и попапы. Если хранилище
// недоступно (приватный режим), плашка просто закрывается до перезагрузки.
const COOKIE_KEY = 'salfea-cookie-ok';

function initCookieBanner() {
  const banner = document.querySelector('[data-cookie]');
  if (!banner) return;

  let accepted = false;
  try { accepted = localStorage.getItem(COOKIE_KEY) === '1'; } catch (e) { /* нет доступа */ }
  if (accepted) {
    banner.remove();
    return;
  }

  setTimeout(() => banner.classList.add('is--open'), 1000);

  banner.querySelector('[data-cookie-accept]').addEventListener('click', () => {
    try { localStorage.setItem(COOKIE_KEY, '1'); } catch (e) { /* нет доступа */ }
    banner.classList.remove('is--open');
    setTimeout(() => banner.remove(), 900);
  });
}


function initBackToTop() {
  const wrap = document.querySelector('[data-back-to-top="wrap"]');
  const btn = document.querySelector('[data-back-to-top="button"]');
  if (!wrap || !btn) return;

  gsap.set(wrap, { autoAlpha: 1 });
  gsap.set(btn, { autoAlpha: 0 });

  ScrollTrigger.create({
    trigger: document.body,
    start: `top top-=${BACK_TOP.showAt}%`,
    onEnter: () => {
      gsap.fromTo(
        btn,
        { autoAlpha: 0, rotate: BACK_TOP.turn, scale: 0.4 },
        { autoAlpha: 1, rotate: 0, scale: 1, duration: BACK_TOP.time, ease: 'power4.out', overwrite: true }
      );
    },
    onLeaveBack: () => {
      gsap.to(btn, {
        autoAlpha: 0,
        rotate: BACK_TOP.turn,
        scale: 0.6,
        duration: BACK_TOP.back,
        ease: 'power4.out',
        overwrite: true
      });
    }
  });

  // В самом низу страницы кнопка не наезжает на нижнюю строку подвала:
  // когда до неё докатывается линия подвала, кнопка поднимается вместе
  // с линией и держится в 16 над ней. Считаем от фактического положения
  // линии (футер едет параллаксом, не 1:1 со скроллом) и только пока
  // подвал на экране. Только на компьютере: на телефоне копирайт стоит
  // слева и кнопка его не закрывает, а прокрутку там ведёт браузер —
  // подъём отставал на кадр, и кнопку дёргало.
  const line = document.querySelector('.footer-bottom');
  if (line) {
    gsap.matchMedia().add('(min-width: 992px)', () => {
      const lift = () => {
        const bottom = parseFloat(getComputedStyle(wrap).bottom) || 0;
        const base = window.innerHeight - bottom; // нижний край кнопки без сдвига
        const y = Math.min(0, line.getBoundingClientRect().top - 16 * rem() - base);
        gsap.set(wrap, { y });
      };
      ScrollTrigger.create({
        trigger: line,
        start: 'top bottom',
        end: 'max',
        onUpdate: lift,
        onRefresh: lift,
        onLeaveBack: () => gsap.set(wrap, { y: 0 })
      });
      return () => gsap.set(wrap, { y: 0 });
    });
  }

  btn.addEventListener('click', () => lenis.scrollTo(0, { lerp: 0.1 }));
}


// Footer Parallax Effect (osmo): футер выезжает медленнее
// страницы и на подходе притемнён. Ход — от «верх обёртки коснулся низа экрана»
// до «верх обёртки у верха экрана»; clamp держит точки внутри страницы, поэтому
// на самом низу анимация всегда доходит до конца.
function initFooterParallax() {
  // только на десктопе: на телефоне параллакс отключён везде (см. initGlobalParallax)
  gsap.matchMedia().add('(min-width: 992px)', () => buildFooterParallax());
}

function buildFooterParallax() {
  document.querySelectorAll('[data-footer-parallax]').forEach((el) => {
    const inner = el.querySelector('[data-footer-parallax-inner]');
    const dark = el.querySelector('[data-footer-parallax-dark]');

    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: el,
        start: 'clamp(top bottom)',
        end: 'clamp(top top)',
        scrub: true
      }
    });

    if (inner) tl.from(inner, { yPercent: -25, ease: 'linear' });
    if (dark) tl.from(dark, { opacity: 0.5, ease: 'linear' }, '<');
  });
}


// ============================================================================
// Блоки главной и страницы продукта
// ============================================================================

// Marquee with Scroll Direction (osmo): бесконечная строка,
// направление и скорость меняются от направления скролла
function initMarqueeScrollDirection() {
  document.querySelectorAll('[data-marquee-scroll-direction-target]').forEach((marquee) => {
    const marqueeContent = marquee.querySelector('[data-marquee-collection-target]');
    const marqueeScroll = marquee.querySelector('[data-marquee-scroll-target]');
    if (!marqueeContent || !marqueeScroll) return;

    const { marqueeSpeed: speed, marqueeDirection: direction, marqueeDuplicate: duplicate, marqueeScrollSpeed: scrollSpeed } = marquee.dataset;

    const marqueeSpeedAttr = parseFloat(speed);
    const marqueeDirectionAttr = direction === 'right' ? 1 : -1;
    const duplicateAmount = parseInt(duplicate || 0);
    const scrollSpeedAttr = parseFloat(scrollSpeed);
    const speedMultiplier = window.innerWidth < 479 ? 0.25 : window.innerWidth < 991 ? 0.5 : 1;

    let marqueeSpeed = marqueeSpeedAttr * (marqueeContent.offsetWidth / window.innerWidth) * speedMultiplier;

    marqueeScroll.style.marginLeft = `${scrollSpeedAttr * -1}%`;
    marqueeScroll.style.width = `${(scrollSpeedAttr * 2) + 100}%`;

    if (duplicateAmount > 0) {
      const fragment = document.createDocumentFragment();
      for (let i = 0; i < duplicateAmount; i++) {
        fragment.appendChild(marqueeContent.cloneNode(true));
      }
      marqueeScroll.appendChild(fragment);
    }

    const marqueeItems = marquee.querySelectorAll('[data-marquee-collection-target]');
    const animation = gsap.to(marqueeItems, {
      xPercent: -100,
      repeat: -1,
      duration: marqueeSpeed,
      ease: 'linear'
    }).totalProgress(0.5);

    gsap.set(marqueeItems, { xPercent: marqueeDirectionAttr === 1 ? 100 : -100 });
    animation.timeScale(marqueeDirectionAttr);
    animation.play();

    marquee.setAttribute('data-marquee-status', 'normal');

    if ('marqueeDrag' in marquee.dataset) {
      initMarqueeDrag(marquee, animation, marqueeContent.offsetWidth);
    }

    ScrollTrigger.create({
      trigger: marquee,
      start: 'top bottom',
      end: 'bottom top',
      onUpdate: (self) => {
        const isInverted = self.direction === 1;
        const currentDirection = isInverted ? -marqueeDirectionAttr : marqueeDirectionAttr;
        animation.timeScale(currentDirection);
        marquee.setAttribute('data-marquee-status', isInverted ? 'normal' : 'inverted');
      }
    });

    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: marquee,
        start: '0% 100%',
        end: '100% 0%',
        scrub: 0
      }
    });

    const scrollStart = marqueeDirectionAttr === -1 ? scrollSpeedAttr : -scrollSpeedAttr;
    const scrollEnd = -scrollStart;

    tl.fromTo(marqueeScroll, { x: `${scrollStart}vw` }, { x: `${scrollEnd}vw`, ease: 'none' });
  });
}


// Sticky Features (osmo Sticky Features + приём с custo.io):
// секция пинится, тексты сменяются на месте, колонка картинок прокручивается скрабом
// Ниже 992 секция разворачивается в обычную колонку (текст — фото — текст —
// фото), пинить там нечего: на телефоне пин со скрабом дерётся со
// сворачивающейся адресной строкой, а колонка картинок шириной в экран
// всё равно не даёт того эффекта, ради которого пин затевался.
const STICKY_MIN = '(min-width: 992px)';

// Блок «Прямая цена» на телефоне — стопка карточек (стили в _features.scss,
// ветка ниже 992, макет 776.svg). Карточки прилипают сами, через CSS sticky;
// здесь две вещи:
// 1) точка прилипания: карточка должна побыть на экране целиком, поэтому
//    та, что выше экрана (короткий телефон), прилипает с отрицательным top —
//    низ карточки у низа экрана; пересчёт на каждом refresh ScrollTrigger;
// 2) пока следующая карточка едет к своему месту, предыдущая уходит
//    в прозрачность (на скрабе, только opacity). Параллакс вместо этого
//    пробовали — на телефоне дёргался.
// На десктопе блок собирает initStickyFeatures, а это снимается вместе
// с медиазапросом.
function initFeaturesStack() {
  const wrap = document.querySelector('.features--main');
  if (!wrap) return;
  const items = Array.from(wrap.querySelectorAll('[data-features-item]'));
  if (items.length < 2) return;

  gsap.matchMedia().add('(max-width: 991px)', () => {
    const topOf = (el) => Math.min(0, window.innerHeight - el.offsetHeight);
    const place = () => items.forEach((el) => el.style.setProperty('--stack-top', `${topOf(el)}px`));
    place();
    ScrollTrigger.addEventListener('refreshInit', place);

    items.slice(0, -1).forEach((item, i) => {
      const next = items[i + 1];
      gsap.fromTo(item, { opacity: 1 }, {
        opacity: 0,
        ease: 'none',
        scrollTrigger: {
          trigger: next,
          start: 'top bottom',
          end: () => `top ${topOf(next)}px`,
          scrub: true,
          invalidateOnRefresh: true
        }
      });
    });

    return () => {
      ScrollTrigger.removeEventListener('refreshInit', place);
      items.forEach((el) => el.style.removeProperty('--stack-top'));
    };
  });
}


function initStickyFeatures() {
  const wide = window.matchMedia(STICKY_MIN);
  let built = false;

  // Блоков может быть несколько: на странице продукта их два
  const build = () => {
    if (built || !wide.matches) return;
    built = true;
    document.querySelectorAll('[data-features]').forEach(initStickyFeaturesBlock);
  };

  build();
  wide.addEventListener('change', build); // окно доросло до десктопа — собираем
}


function initStickyFeaturesBlock(wrap) {
  const items = Array.from(wrap.querySelectorAll('[data-features-item]'));
  const visual = wrap.querySelector('[data-features-visual]');
  const track = wrap.querySelector('[data-features-track]');
  if (items.length < 2 || !visual || !track) return;

  const rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const DURATION = rm ? 0.01 : 0.75;
  // Изинг тот же, что у перекатов букв и слов на сайте — характер общий.
  // Мягче делаем только длительностью: смена идёт на скрабе и её видно дольше.
  const SWAP_TIME = rm ? 0.01 : 1;
  const SWAP_EASE = ROLL_EASE;
  const SCROLL_AMOUNT = 0.9; // доля скролла, за которую проходят все смены текста
  const steps = items.length - 1;

  // Все тексты карточки — заголовок, подпись и описание — разрезаны на строки
  // в масках и меняются одинаково: строки уходят вверх под маску и выезжают
  // снизу на новом экране. Все разом, без разбежки; тайминг и изинг общие
  // для перекатов текста на сайте (ROLL_TIME / ROLL_EASE).
  const getTexts = (el) => Array.from(el.querySelectorAll('[data-features-text]'));
  const getLines = (el) => Array.from(el.querySelectorAll('[data-features-text] .line'));

  if (typeof SplitText !== 'undefined') {
    gsap.registerPlugin(SplitText);
    // резать до готовности шрифтов нельзя — строки лягут по запасному
    document.fonts.ready.then(() => {
      items.forEach((item) => {
        getTexts(item).forEach((text) => {
          text.classList.add('title-roll'); // маски строк — scss/blocks/_title-roll.scss
          SplitText.create(text, {
            type: 'lines,words',
            linesClass: 'line',
            wordsClass: 'word',
            mask: 'lines',
            reduceWhiteSpace: false, // иначе распадаются связки с неразрывным пробелом
            autoSplit: true
          });
        });
      });
    });
  }

  gsap.set(items[0], { autoAlpha: 1 });
  let currentIndex = 0;

  // dir: 1 — скроллим вниз (строки уходят вверх, новые приходят снизу),
  // -1 — вверх (всё наоборот)
  // Два правила против гонки при быстром скролле туда-обратно:
  //   overwrite — встречный твин убивает предыдущий на тех же строках,
  //     иначе уход и приход одной карточки едут одновременно и дёргают её;
  //   проверка в onComplete — гасим карточку, только если она так и осталась
  //     не текущей. Без неё уход, запущенный до разворота, досматривался до
  //     конца и прятал карточку, которую уже успели показать обратно —
  //     это и был пропадающий первый слайд.
  function animateOut(itemEl, dir) {
    const lines = getLines(itemEl);
    const hide = () => {
      if (items[currentIndex] !== itemEl) gsap.set(itemEl, { autoAlpha: 0 });
    };

    if (lines.length) {
      gsap.to(lines, {
        yPercent: -115 * dir,
        duration: SWAP_TIME,
        ease: SWAP_EASE,
        overwrite: true,
        onComplete: hide
      });
      return;
    }

    // запасной путь, пока строки не нарезаны (шрифты ещё грузятся)
    gsap.to(getTexts(itemEl), {
      autoAlpha: 0,
      y: -30 * dir,
      ease: ROLL_EASE,
      duration: rm ? 0.01 : 0.4,
      overwrite: true,
      onComplete: hide
    });
  }

  function animateIn(itemEl, dir) {
    gsap.set(itemEl, { autoAlpha: 1 });
    const lines = getLines(itemEl);

    if (lines.length) {
      // Тексты могли спрятать целиком запасным путём, пока строки ещё не были
      // нарезаны (страница открылась сразу на середине блока) — возвращаем
      gsap.killTweensOf(getTexts(itemEl));
      gsap.set(getTexts(itemEl), { autoAlpha: 1, y: 0 });
      gsap.fromTo(lines,
        { yPercent: 115 * dir },
        { yPercent: 0, duration: SWAP_TIME, ease: SWAP_EASE, overwrite: true });
      return;
    }

    gsap.fromTo(getTexts(itemEl), {
      autoAlpha: 0,
      y: 30 * dir
    }, {
      autoAlpha: 1,
      y: 0,
      ease: ROLL_EASE,
      duration: rm ? 0.01 : ROLL_TIME,
      overwrite: true
    });
  }

  function transition(fromIndex, toIndex) {
    if (fromIndex === toIndex) return;
    const dir = toIndex > fromIndex ? 1 : -1; // куда листаем
    const fromEl = items[fromIndex];
    const lines = getLines(fromEl);
    const targets = lines.length ? lines : getTexts(fromEl);

    // Карточку, которую пролистали, не дав ей доехать, убираем без анимации:
    // на экране она толком не была, и её уход читался бы лишним кадром.
    // Признак — она всё ещё доигрывает свой приход: уходящей карточка быть
    // не может, уходим мы всегда с текущей.
    if (gsap.isTweening(targets)) {
      gsap.killTweensOf(targets);
      gsap.set(fromEl, { autoAlpha: 0 });
    } else {
      animateOut(fromEl, dir);
    }

    animateIn(items[toIndex], dir);
  }

  // Внутренний параллакс картинок: смещение зависит от положения карточки
  // относительно центра вьюпорта (работает и внутри пина). Коэффициент равен
  // пределу — иначе на половине пути смещение упирается в кламп и картинка,
  // уже будучи на экране, стоит на месте. Невидимые карточки тоже считаем:
  // иначе при входе в кадр они прыгают с нуля на своё значение.
  const IMG_SHIFT = 8; // предел смещения картинки, % её высоты
  const parallaxImgs = Array.from(track.querySelectorAll('.features-img img'));
  function updateImgParallax() {
    const vh = window.innerHeight;
    parallaxImgs.forEach((img) => {
      const rect = img.parentElement.getBoundingClientRect();
      const centerOffset = (rect.top + rect.height / 2 - vh / 2) / vh; // -1…1
      gsap.set(img, {
        yPercent: gsap.utils.clamp(-IMG_SHIFT, IMG_SHIFT, centerOffset * -IMG_SHIFT)
      });
    });
  }
  gsap.ticker.add(updateImgParallax);

  // Блок держит на экране CSS sticky (_features.scss), а не pin из ScrollTrigger:
  // pin переключает секцию на position: fixed, и браузер считает это скачком
  // вёрстки — показатель CLS на главной выходил около 2 при норме до 0.1.
  // Пустой хвост под секцией задаёт, сколько прокрутки она стоит на месте.
  const holder = wrap.closest('[data-features-pin]');
  const run = holder.querySelector('[data-features-run]');
  run.style.height = `${steps * 100}vh`;
  holder.classList.add('is--built');

  gsap.fromTo(track, { y: 0 }, {
    y: () => -(track.offsetHeight - visual.offsetHeight),
    ease: 'none',
    scrollTrigger: {
      trigger: holder,
      start: 'top top',
      end: () => `+=${run.offsetHeight}`,
      scrub: true,
      invalidateOnRefresh: true,
      onUpdate: (self) => {
        const p = Math.min(self.progress, SCROLL_AMOUNT) / SCROLL_AMOUNT;
        // round, а не floor: текст сменяется на середине слайда, то есть
        // когда колонка картинок прошла половину пути до следующей. С floor
        // смена совпадала с приездом картинки, и последний текст успевал
        // показаться только в самом конце пина.
        let idx = Math.round(p * steps);
        idx = Math.max(0, Math.min(steps, idx));
        if (idx !== currentIndex) {
          transition(currentIndex, idx);
          currentIndex = idx;
        }
      }
    }
  });

}


// Общая смена слайдов «шторкой с параллаксом» (приём прежнего конфигуратора,
// osmo Parallax Image Gallery) — на ней и галерея товара, и слайдер рулонов.
// Слайд — обрезающая обёртка, внутри него содержимое. Уходящий слайд едет
// на 100% в сторону, его содержимое — на 50% навстречу; новый приходит
// с другой стороны тем же движением. direction 1 — новый въезжает справа.
// Изинг 'slideshow-wipe' (0.6, 0.08, 0.02, 0.99), 0.9 с; где CustomEase
// не подключён — ближайший встроенный.
const WIPE_TIME = 0.9;

function wipeEase() {
  if (!window.CustomEase) return 'power3.inOut';
  if (!CustomEase.get('slideshow-wipe')) {
    gsap.registerPlugin(CustomEase);
    CustomEase.create('slideshow-wipe', '0.6, 0.08, 0.02, 0.99');
  }
  return 'slideshow-wipe';
}

function wipeSlides({ out, outInner, into, intoInner, direction, onStart, onComplete }) {
  return gsap.timeline({
    defaults: { duration: WIPE_TIME, ease: wipeEase() },
    onStart: () => {
      into.classList.add('is--current');
      if (onStart) onStart();
    },
    onComplete: () => {
      out.classList.remove('is--current');
      gsap.set([out, outInner], { xPercent: 0 });
      if (onComplete) onComplete();
    }
  })
    .to(out, { xPercent: -direction * 100 }, 0)
    .to(outInner, { xPercent: direction * 50 }, 0)
    .fromTo(into, { xPercent: direction * 100 }, { xPercent: 0 }, 0)
    .fromTo(intoInner, { xPercent: -direction * 50 }, { xPercent: 0 }, 0);
}

// Перетаскивание мышью и пальцем для слайдеров: зажал и повёл по горизонтали
// больше чем на 40 px — один шаг (step(1) — следующий, step(-1) — предыдущий).
// Сдвиг считается только от точки нажатия: GSAP Observer здесь не годится,
// он меряет от конца прошлого жеста и новый захват иногда принимал за рывок
// в обратную сторону. Ссылки и кнопки не перехватываем; вертикаль отдаём
// странице — у области должен стоять touch-action: pan-y. На время жеста
// области ставится is--grabbing (курсор).
function onSwipe(area, step) {
  let press = null;
  area.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.target.closest('a, button, input, textarea')) return;
    press = { x: e.clientX, y: e.clientY, id: e.pointerId, done: false };
    area.classList.add('is--grabbing');
  });
  window.addEventListener('pointermove', (e) => {
    if (!press || press.done || e.pointerId !== press.id) return;
    const dx = e.clientX - press.x;
    if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(e.clientY - press.y)) return;
    press.done = true;
    step(dx < 0 ? 1 : -1);
  });
  const release = () => {
    press = null;
    area.classList.remove('is--grabbing');
  };
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
}


// Галерея товара (блок 2 страницы продукта): фото без параллакса — уходящее
// целиком уезжает за край кадра и гаснет, новое въезжает с другой стороны
// и проявляется (изинг и длительность те же, что у слайдера рулонов).
// Логика та же: пока переход идёт, новые нажатия не принимаются. Направление — по ходу
// листания: вперёд — справа, назад — слева, по кругу. Листается стрелками,
// превью и перетаскиванием мышью или пальцем.
function initProductGallery() {
  document.querySelectorAll('[data-gallery]').forEach((gallery) => {
    const slides = Array.from(gallery.querySelectorAll('[data-gallery-slide]'));
    const thumbs = Array.from(gallery.querySelectorAll('[data-gallery-thumb]'));
    if (slides.length < 2) return;
    const n = slides.length;
    let current = 0;
    let animating = false;

    const mark = () => thumbs.forEach((t, k) => {
      t.classList.toggle('is--active', k === current);
      t.setAttribute('aria-current', k === current ? 'true' : 'false');
    });
    slides[current].classList.add('is--current');
    gallery.classList.add('is--ready');
    mark();

    const go = (target, dir) => {
      const i = (target + n) % n;
      if (animating || i === current) return;
      const direction = dir || (i > current ? 1 : -1);
      const prev = current;
      current = i;
      animating = true;
      mark();
      const out = slides[prev];
      const into = slides[current];
      gsap.timeline({
        defaults: { duration: WIPE_TIME, ease: wipeEase() },
        onStart: () => into.classList.add('is--current'),
        onComplete: () => {
          out.classList.remove('is--current');
          gsap.set(out, { clearProps: 'transform,opacity,visibility' });
          animating = false;
        }
      })
        .to(out, { xPercent: -direction * 100, autoAlpha: 0 }, 0)
        .fromTo(into, { xPercent: direction * 100, autoAlpha: 0 }, { xPercent: 0, autoAlpha: 1 }, 0);
    };

    gallery.querySelector('[data-gallery-prev]')?.addEventListener('click', () => go(current - 1, -1));
    gallery.querySelector('[data-gallery-next]')?.addEventListener('click', () => go(current + 1, 1));
    thumbs.forEach((t, k) => t.addEventListener('click', () => go(k)));
    onSwipe(gallery.querySelector('.p-gallery__stage'), (d) => go(current + d, d));
  });
}

// Снег (osmo Snowflake Effect): снежинки сыплются внутри переданной коробки.
// Каждая — копия шаблона [data-snowflake]: падает сверху вниз за 8–12 с,
// по пути качается и чуть поворачивается, к концу пути гаснет. Сила снега
// (0–10) — атрибут data-strength. Возвращает ручки start/stop: снег идёт,
// только пока его слайд открыт и секция на экране. На старте коробка
// засевается снежинками, которые уже в пути, — слайд открывается при идущем
// снеге, а не с пустой картинкой. Перенесено из прежнего конфигуратора.
const SNOW = {
  fall: [8, 12],      // сколько секунд летит снежинка
  scale: [0.3, 1.2],
  opacity: [0.2, 1],
  sway: [12, 60],     // размах покачивания в пикселях
  swayTime: [1.6, 3.8],
  turn: [-28, 28],
  turnTime: [2.2, 5]
};

function initSnowflake(container) {
  if (!container) return null;
  const template = container.querySelector('[data-snowflake]');
  if (!template) return null;

  const strength = gsap.utils.clamp(0, 10, parseFloat(container.dataset.strength) || 0);
  const rate = gsap.utils.mapRange(0, 10, 0.15, 5, strength);      // снежинок в секунду
  const limit = Math.round(gsap.utils.mapRange(0, 10, 12, 180, strength));
  const seed = Math.round(gsap.utils.mapRange(0, 10, 6, 60, strength));

  let running = false;
  let alive = 0;
  let next = null;

  // head — какую долю пути снежинка уже пролетела к моменту появления
  const drop = (head = 0) => {
    if (!running || alive >= limit) return;

    const flake = template.cloneNode(true);
    flake.classList.remove('hidden');
    flake.style.willChange = 'transform, opacity';

    // от краёв отступаем на размах качания, иначе у кромок снег реже
    const sway = gsap.utils.random(...SNOW.sway, 0.1) * (0.6 + strength / 20);
    const pad = Math.min(20, (sway / (container.clientWidth || 1)) * 100);
    flake.style.left = `${gsap.utils.random(pad, 100 - pad, 0.1)}%`;
    flake.style.opacity = gsap.utils.random(...SNOW.opacity, 0.001);

    container.appendChild(flake);
    alive++;

    const h = container.clientHeight || window.innerHeight;
    const time = gsap.utils.random(...SNOW.fall, 0.001);
    const turn = gsap.utils.random(-12, 12, 0.1);
    const swayTime = gsap.utils.random(...SNOW.swayTime, 0.001);
    const turnTime = gsap.utils.random(...SNOW.turnTime, 0.001);
    const tweens = [];

    const done = () => {
      tweens.forEach((t) => t && t.kill());
      flake.remove();
      alive--;
    };

    const fall = gsap.fromTo(
      flake,
      { y: -gsap.utils.random(30, Math.min(180, h * 0.25), 1), xPercent: -50, scale: gsap.utils.random(...SNOW.scale, 0.001), rotate: turn },
      { y: h + gsap.utils.random(30, Math.min(220, h * 0.35), 1), ease: 'none', duration: time, onComplete: done }
    );
    const swayTween = gsap.fromTo(
      flake,
      { x: sway },
      { x: -sway, ease: 'sine.inOut', duration: swayTime, repeat: Math.max(1, Math.floor(time / swayTime)), yoyo: true }
    );
    const turnTween = gsap.fromTo(
      flake,
      { rotate: turn },
      { rotate: gsap.utils.random(...SNOW.turn, 0.1), ease: 'sine.inOut', duration: turnTime, repeat: Math.max(1, Math.floor(time / turnTime)), yoyo: true }
    );
    const left = time * (1 - head);
    const fade = gsap.to(flake, { opacity: 0, duration: 1, ease: 'power1.out', delay: Math.max(0, left - 1) });
    tweens.push(fall, swayTween, turnTween, fade);

    if (head) {
      fall.progress(head);
      swayTween.totalProgress(gsap.utils.random(0, 1, 0.001));
      turnTween.totalProgress(gsap.utils.random(0, 1, 0.001));
    }
  };

  const schedule = () => {
    if (!running) return;
    const gap = 1 / rate;
    next = gsap.delayedCall(gsap.utils.random(gap * 0.6, gap * 1.4, 0.001), () => {
      drop();
      schedule();
    });
  };

  return {
    start() {
      if (running) return;
      running = true;
      for (let i = 0; i < seed; i++) drop(gsap.utils.random(0, 0.9, 0.001));
      schedule();
    },
    stop() {
      if (!running) return;
      running = false;
      if (next) next.kill();
      container.querySelectorAll('[data-snowflake]:not(.hidden)').forEach((el) => {
        gsap.killTweensOf(el);
        el.remove();
      });
      alive = 0;
    }
  };
}


// Слайдер рулонов в блоке «Можно выбрать характеристики» (страница продукта).
// Приём прежнего конфигуратора (osmo Parallax Image Gallery): уходящий слайд
// едет на 100% в сторону, его содержимое — на 50% навстречу, новый слайд
// приходит с другой стороны тем же движением. Изинг и длительность те же,
// что были: 'slideshow-wipe' (0.6, 0.08, 0.02, 0.99), 0.9 с. Направление —
// по номеру слайда: дальше по списку кнопок — справа налево. Пока переход
// идёт, новые нажатия не принимаются. Слайды можно перетаскивать мышью
// и пальцем. Снег на своём слайде идёт, только пока этот слайд открыт
// и блок на экране.
function initOptionsSlider() {
  const root = document.querySelector('[data-options]');
  if (!root) return;

  const slides = Array.from(root.querySelectorAll('[data-opt-slide]'));
  const inners = Array.from(root.querySelectorAll('[data-opt-inner]'));
  const switches = Array.from(root.querySelectorAll('[data-opt-switch]'));

  let current = parseInt(root.dataset.slide, 10) || 0;
  let animating = false;

  const markSwitches = () => {
    switches.forEach((b, n) => {
      const on = n === current;
      b.classList.toggle('is--active', on);
      b.setAttribute('aria-checked', on ? 'true' : 'false');
    });
  };
  slides[current].classList.add('is--current');
  markSwitches();

  const snowBox = root.querySelector('[data-snowflake-container]');
  const snow = initSnowflake(snowBox);
  const snowSlide = snowBox ? slides.indexOf(snowBox.closest('[data-opt-slide]')) : -1;
  let onScreen = false;
  const syncSnow = () => {
    if (!snow) return;
    if (onScreen && current === snowSlide) snow.start();
    else snow.stop();
  };
  if (snow) {
    const seen = ScrollTrigger.create({
      trigger: root,
      start: 'top bottom',
      end: 'bottom top',
      onToggle: (self) => { onScreen = self.isActive; syncSnow(); }
    });
    onScreen = seen.isActive;
    syncSnow();
  }

  // direction: 1 — новый слайд въезжает справа, -1 — слева. По кнопкам
  // считается из номеров, при перетаскивании задаётся жестом
  const go = (target, dir) => {
    if (animating || target === current) return;
    const direction = dir || (target > current ? 1 : -1);
    const prev = current;
    current = target;
    animating = true;
    root.dataset.slide = String(current);
    markSwitches();

    wipeSlides({
      out: slides[prev], outInner: inners[prev],
      into: slides[current], intoInner: inners[current],
      direction,
      // снег на входящем слайде начинается вместе со шторкой, а на уходящем
      // гаснет только после неё — иначе он обрывался бы посреди перехода
      onStart: () => { if (current === snowSlide) syncSnow(); },
      onComplete: () => {
        animating = false;
        syncSnow();
      }
    });
  };

  switches.forEach((b) => {
    b.addEventListener('click', () => go(parseInt(b.dataset.optSwitch, 10)));
  });

  // Перетаскивание мышью и пальцем за любое место блока, не только за рулон:
  // текст и пункты лежат поверх сцены. Влево — следующий, вправо — предыдущий.
  const n = slides.length;
  onSwipe(root.closest('.p-options') || root, (d) => go((current + d + n) % n, d));
}


// ============================================================================
// Блог
// ============================================================================

// Блог: «Загрузить ещё» — снимает класс с карточек, спрятанных в разметке.
// Подгрузки нет: вся лента лежит в документе, так её целиком обходит поиск.
// Рубрик в новом макете нет (прежний фильтр — в salfea-archive).
function initBlogMore() {
  const more = document.querySelector('[data-blog-more]');
  if (!more) return;

  more.querySelector('button').addEventListener('click', () => {
    document.querySelectorAll('.blog-card.is--hidden').forEach((card) => card.classList.remove('is--hidden'));
    more.classList.add('is--done');
    ScrollTrigger.refresh();
  });
}


// Оглавление статьи: подсвечиваем пункт того раздела, который читают сейчас.
// Слушаем обычный scroll (Lenis крутит страницу нативно) и считаем в кадре,
// а не на каждое событие.
function initPostToc() {
  const toc = document.querySelector('[data-post-toc]');
  if (!toc) return;

  const links = Array.from(toc.querySelectorAll('a'));
  const targets = links.map((link) => document.querySelector(link.getAttribute('href')));
  if (targets.some((target) => !target)) return;

  let frame = 0;

  const sync = () => {
    frame = 0;
    // граница в единицах макета: заголовок считается прочитанным, когда ушёл
    // выше линии под шапкой
    const edge = 160 * rem();
    let index = 0;
    targets.forEach((target, i) => {
      if (target.getBoundingClientRect().top <= edge) index = i;
    });
    links.forEach((link, i) => link.classList.toggle('is--on', i === index));
  };

  window.addEventListener('scroll', () => {
    if (!frame) frame = requestAnimationFrame(sync);
  }, { passive: true });

  sync();
}


// Блок «Доставка»: глобус — osmo Accelerating Globe on Scroll (механика
// сниппета 1:1: восемь половинок кругов меняют ширину по кругу, и каркас
// читается как вращающийся шар). Вокруг — орбита из макета: пунктир и
// стрелки крутятся тем же циклом, поэтому разгон от прокрутки у них общий.
// Разгон — от скорости прокрутки (как в сниппете), через 0.1 с после
// остановки скорость плавно возвращается к базовой. Вне экрана всё стоит.
function initDeliveryGlobe() {
  document.querySelectorAll('[data-delivery-globe]').forEach((box) => {
    const circles = box.querySelectorAll('[data-accelerating-globe-circle]');
    if (circles.length < 8) return;

    const rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (rm) return;

    const globe = gsap.timeline({ repeat: -1, defaults: { duration: 1, ease: 'none' } });
    const widths = [
      ['50%', '37.5%'],
      ['37.5%', '25%'],
      ['25%', '12.5%'],
      ['calc(12.5% + 1px)', 'calc(0% + 1px)'],
      ['calc(0% + 1px)', 'calc(12.5% + 1px)'],
      ['12.5%', '25%'],
      ['25%', '37.5%'],
      ['37.5%', '50%']
    ];
    circles.forEach((el, i) => {
      const [fromW, toW] = widths[i];
      globe.fromTo(el, { width: fromW }, { width: toW }, i === 0 ? 0 : '<');
    });

    // Орбита: пунктир 6°/с, стрелки 9°/с — стрелки обгоняют пунктир
    const spins = [globe];
    const ring = box.querySelector('.delivery-globe__orbit.is--ring');
    const arrows = box.querySelector('.delivery-globe__orbit.is--arrows');
    if (ring) spins.push(gsap.to(ring, { rotation: 360, duration: 60, ease: 'none', repeat: -1 }));
    if (arrows) spins.push(gsap.to(arrows, { rotation: 360, duration: 40, ease: 'none', repeat: -1 }));

    const speed = { value: 1 };
    const apply = () => spins.forEach((t) => t.timeScale(speed.value));

    let lastY = window.scrollY;
    let lastT = performance.now();
    let stopTimeout;
    window.addEventListener('scroll', () => {
      const now = performance.now();
      const dy = window.scrollY - lastY;
      const dt = now - lastT;
      lastY = window.scrollY;
      lastT = now;
      const velocity = dt > 0 ? (dy / dt) * 1000 : 0; // px/с
      gsap.killTweensOf(speed);
      speed.value = 1 + Math.abs(velocity * 0.005);
      apply();
      clearTimeout(stopTimeout);
      stopTimeout = setTimeout(() => {
        gsap.to(speed, { value: 1, duration: 0.6, ease: 'power2.out', onUpdate: apply });
      }, 100);
    }, { passive: true });

    ScrollTrigger.create({
      trigger: box,
      start: 'top bottom',
      end: 'bottom top',
      onToggle: (self) => spins.forEach((t) => (self.isActive ? t.play() : t.pause()))
    });
  });
}


// ============================================================================
// Аналитика: Яндекс Метрика, Google Analytics 4 и цели
// ============================================================================

// Пока номера пустые, ничего не загружается и никуда не отправляется.
// Счётчики работают только на боевом домене: превью и локальная копия
// статистику не портят. Когда номера появятся — дописать сервисы в политику.
const ANALYTICS = {
  host: 'salfea.kg',
  metrika: '', // номер счётчика Метрики, например '12345678'
  ga4: ''      // идентификатор потока GA4, например 'G-XXXXXXXXXX'
};

// Цели. В Метрике завести их с типом «JavaScript-событие» и теми же именами:
//   form_open      открыли окно заявки
//   form_submit    заявка ушла (сервер подтвердил)
//   phone_click    нажали на телефон
//   email_click    нажали на почту
//   messenger_click  перешли в Telegram, WhatsApp или Viber
function track(goal) {
  if (ANALYTICS.metrika && window.ym) window.ym(Number(ANALYTICS.metrika), 'reachGoal', goal);
  if (ANALYTICS.ga4 && window.gtag) window.gtag('event', goal);
}

function initAnalytics() {
  const goals = [
    ['a[href^="tel:"]', 'phone_click'],
    ['a[href^="mailto:"]', 'email_click'],
    ['a[href^="https://t.me/"], a[href^="https://wa.me/"], a[href^="viber:"]', 'messenger_click']
  ];
  document.addEventListener('click', (e) => {
    const goal = goals.find(([selector]) => e.target.closest(selector));
    if (goal) track(goal[1]);
  });

  if (window.location.hostname !== ANALYTICS.host) return;

  const load = (src) => {
    const script = document.createElement('script');
    script.async = true;
    script.src = src;
    document.head.append(script);
  };

  if (ANALYTICS.metrika) {
    window.ym = window.ym || function () { (window.ym.a = window.ym.a || []).push(arguments); };
    window.ym.l = Date.now();
    load('https://mc.yandex.ru/metrika/tag.js');
    // вебвизор не включаем: он записывает то, что вводят в форму
    window.ym(Number(ANALYTICS.metrika), 'init', { clickmap: true, trackLinks: true, accurateTrackBounce: true });
  }

  if (ANALYTICS.ga4) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    load(`https://www.googletagmanager.com/gtag/js?id=${ANALYTICS.ga4}`);
    window.gtag('js', new Date());
    window.gtag('config', ANALYTICS.ga4);
  }
}


// ============================================================================
// Запуск
// ============================================================================

document.addEventListener('DOMContentLoaded', () => {
  initMarqueeScrollDirection();
  initLogoRoll();
  // Закреплённый блок собираем ДО параллакс-триггеров: он добавляет прокрутку,
  // и блоки ниже должны считать свои позиции уже с ней
  initStickyFeatures();
  initFeaturesStack();
  initGlobalParallax();
  initTitleRoll();
  initCardRoll();
  initNavDropdown();
  initMobileMenu();
  initMobileCallButton();
  initAnchorScroll();
  initCallbackForm();
  initModals();
  initFaq();
  initBackToTop();
  initCookieBanner();
  initFooterParallax();
  initMetricCounters();
  initDeliveryGlobe();
  initProductGallery();
  initOptionsSlider();
  initBlogMore();
  initPostToc();
  initAnalytics();

  // Пересчёт после того, как всё создано (и ещё раз после загрузки картинок)
  ScrollTrigger.sort();
  ScrollTrigger.refresh();
  window.addEventListener('load', () => ScrollTrigger.refresh());
});
