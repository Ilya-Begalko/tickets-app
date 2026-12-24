# Queen — The Last Spotlight

Демонстрационный фан-сайт тура Queen на Angular 22: афиша, выбор мест, галерея и видео. Без бэкенда, билеты не продаются.

Сайт: https://ilya-begalko.github.io/tickets-app/

## Медиа

Фото и записи лежат в `media/queen/` и попадают в сборку как есть. При сборке для GitHub Pages они публикуются вместе с сайтом.

## Локальная проверка

Нужны Node.js 22 и npm 10. Установка — `npm ci`, запуск — `npm start`, тесты — `npm test -- --watch=false`, сборка — `npm run build`.

## Публикация

Каждый push в `main` запускает workflow `.github/workflows/pages.yml`: тесты, сборка с базовым путём `/tickets-app/` и выкладка на GitHub Pages.
