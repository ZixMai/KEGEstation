# KEGEstation — фронтенд

## Вход в админку

Скопируйте `.env.example` в `.env` при первом запуске. Задайте `BETTER_AUTH_SECRET` случайным значением, например из `openssl rand -base64 48`. Для каждого окружения нужен свой постоянный секрет. Все экземпляры одного окружения должны использовать один и тот же секрет.

`BETTER_AUTH_URL` — публичный адрес фронтенда с протоколом и портом. Для локального запуска откройте [localhost:3000/login](http://localhost:3000/login). В рабочем окружении используйте HTTPS. `NEXT_PUBLIC_API_URL` — базовый URL API с окончанием `/api/v1/`. Для запросов с сервера Next.js можно отдельно задать `KEGE_API_URL`. Используйте доверенный адрес .NET API, поскольку на него отправляются учётные данные.

```sh
npm ci
npm run dev
```

Для Docker Compose задайте `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` и `NextConfiguration__ApiUrl` в окружении Compose или корневом файле `.env`. Публичный адрес API встраивается при сборке. После его изменения пересоберите сервис `frontend`. За обратным прокси заголовок `X-Real-IP` должен задавать сам прокси, как в Caddyfile.

Пароль проверяет .NET. Better Auth выдаёт сессию только пользователям с ролью `ADMIN`. После миграции войдите повторно с прежними учётными данными. Миграция таблиц не требуется.

Перед запросом админки Axios получает `session.accessToken` через `authClient.getSession()` и отправляет его в заголовке `Authorization: Bearer` напрямую на `NEXT_PUBLIC_API_URL`. Для этого API должен разрешать в CORS адрес фронтенда и заголовок `Authorization`. Публичные запросы идут без токена.

Сессия действует максимум сутки. Если до истечения access token осталось 30 секунд или его срок уже истёк, Next.js при следующем чтении сессии обновляет пару токенов и проверяет роль. При первом ответе `401` от API Axios запрашивает обновление через ту же сессию и один раз повторяет запрос. Если другой запрос уже обновил токен, используется новая версия. При повторном `401` или отклонении refresh token потребуется снова войти. При временной недоступности сервиса входа сессия сохраняется.

Refresh token остаётся в зашифрованной HttpOnly cookie. Access token доступен JavaScript, поэтому HTML заданий проходит очистку перед отображением. Приложение не сохраняет токены в Web Storage. Выход удаляет cookies в текущем браузере. Отзыв уже выданных JWT и проверка прав остаются задачей .NET.

## Проверка входа

Команда `npm run build && npm run test:auth` запускает собранное приложение и тестовый API на временных локальных портах. Для теста используйте Node.js 24 или новее с поддержкой TypeScript. Доступ к рабочим учётным записям не требуется.

This is a [T3 Stack](https://create.t3.gg/) project bootstrapped with `create-t3-app`.

## What's next? How do I make an app with this?

We try to keep this project as simple as possible, so you can start with just the scaffolding we set up for you, and add additional things later when they become necessary.

If you are not familiar with the different technologies used in this project, please refer to the respective docs. If you still are in the wind, please join our [Discord](https://t3.gg/discord) and ask for help.

- [Next.js](https://nextjs.org)
- [Better Auth](https://better-auth.com/docs/concepts/session-management)
- [Prisma](https://prisma.io)
- [Drizzle](https://orm.drizzle.team)
- [Tailwind CSS](https://tailwindcss.com)
- [tRPC](https://trpc.io)

## Learn More

To learn more about the [T3 Stack](https://create.t3.gg/), take a look at the following resources:

- [Documentation](https://create.t3.gg/)
- [Learn the T3 Stack](https://create.t3.gg/en/faq#what-learning-resources-are-currently-available) — Check out these awesome tutorials

You can check out the [create-t3-app GitHub repository](https://github.com/t3-oss/create-t3-app) — your feedback and contributions are welcome!

## How do I deploy this?

Follow our deployment guides for [Vercel](https://create.t3.gg/en/deployment/vercel), [Netlify](https://create.t3.gg/en/deployment/netlify) and [Docker](https://create.t3.gg/en/deployment/docker) for more information.
