# API Lab

Навчальна демонстрація публічних API українською мовою. Чисті HTML, CSS і JavaScript, без React, npm, бекенду, API-ключів та ШІ.

## Запуск

1. Завантажте репозиторій або виконайте `git clone https://github.com/sunmeat/api.git`.
2. Відкрийте `index.html` у сучасному браузері. Якщо браузер блокує запити з file://, запустіть локальний сервер командою `python -m http.server 8000` у папці проєкту та відкрийте http://localhost:8000.
3. Для публікації можна імпортувати репозиторій у Vercel (Framework Preset: Other, без build-команди та змінних середовища) або увімкнути GitHub Pages (Settings → Pages → Deploy from a branch → main / root).

## Сервіси

| API | Дані |
| --- | --- |
| [Open-Meteo](https://open-meteo.com/en/docs) | Сьогодні й завтра, Одеса та Дніпро, часовий пояс Europe/Kyiv |
| [НБУ](https://bank.gov.ua/) | USD, EUR, PLN до гривні, офіційний курс за київською датою |
| [Currency API](https://github.com/fawazahmed0/currency-api) | Резервний курс, якщо НБУ недоступний; позначається окремо |
| [Cat Facts](https://catfact.ninja/) | Випадковий факт англійською |
| [countries.dev](https://countries.dev/docs) | П'ять випадкових різних країн та їхні столиці |
| [Art Institute of Chicago](https://api.artic.edu/docs/) | Випадкова картина у public domain, автор, дата й зображення IIIF |

REST Countries замінено на countries.dev, оскільки нова версія REST Countries вимагає API-ключ. Для Open-Meteo безкоштовний тариф призначений для некомерційного використання.

## Для студентів

- `index.html` — структура сторінки.
- `style.css` — адаптивний дизайн.
- `script.js` — HTTP-запити через fetch, async/await, JSON, DOM, обробка помилок, кешування списку країн.
- У кожній картці можна розгорнути реальний HTTP-запит та JSON-відповідь. Для музею використовується POST з JSON-тілом, для інших сервісів — GET.
- DevTools → Network дозволяє дослідити метод, статус, заголовки та відповідь.

Сервіси можуть обмежувати частоту запитів або змінювати CORS-політику. Дані завантажуються незалежно, а помилки відображаються у відповідній картці.
