# REST API системы аренды автомобилей

Курсовой проект по теме №14 ПМ4. Только серверная часть: JavaScript ES Modules,
Node.js 24+, Express, PostgreSQL. Prisma исключена по условию пользователя,
доступ к БД выполняется параметризованными SQL-запросами через `pg`.
Фронтенд не требуется. Замена Prisma отличается от исходного ТЗ колледжа.

## Состав проекта

```text
src/
  app.js                         сборка Express-приложения
  server.js                      запуск и корректное завершение
  config/                        конфигурация и подключение PostgreSQL
  middleware/                    JWT, роли, обработка ошибок
  utils/                         валидация, scrypt, HTTP-ошибки
  modules/
    auth/                        регистрация, вход, текущий пользователь
    categories/                  категории автомобилей
    cars/                        полный CRUD автомобилей
    rentals/                     договоры аренды и права владельца
test/
  unit/                          проверки правил и паролей
  integration/                   реальные HTTP-запросы и PostgreSQL
scrips/                          название папки сохранено по запросу
  sql/001_initial.sql            схема БД
  migrate.js                     транзакционная миграция
  seed.js                        начальные категории и автомобили
  create-admin.js                создание администратора
docs/
  TASK.md                        полное адаптированное задание
  API.md                         каждый маршрут и примеры JSON
  DESIGN.md                      архитектура и правила данных
  requests.http                  запросы для ручной демонстрации
  VERIFICATION.md                результаты проверки в среде сборки
```

Внутри каждого предметного модуля: `*.routes.js` → `*.controller.js` →
`*.service.js`. Контроллер проверяет входные данные, сервис выполняет SQL.
Зависимости только `express`, `pg`, `jsonwebtoken`; scrypt, тесты, загрузка
`.env` и watch входят в Node.js. Docker, ORM, TypeScript, сборщик, Jest,
Supertest и дополнительные серверы не используются.

## Запуск с нуля

Установите Node.js 24+ и PostgreSQL 14+ с официальных сайтов
[Node.js](https://nodejs.org/) и [PostgreSQL](https://www.postgresql.org/download/).
Сервер PostgreSQL должен работать. Установщик PostgreSQL позволяет задать пароль
пользователя `postgres`. Если `psql` отсутствует в PATH, используйте полный путь
к `bin/psql` вашей установки. В Windows, например:
`& 'C:/Program Files/PostgreSQL/18/bin/psql.exe' -U postgres`.

1. Откройте терминал в этой папке. Выполните `npm ci`.
2. Создайте БД, например через `psql -U postgres`:

   ```sql
   CREATE DATABASE car_rental;
   CREATE DATABASE car_rental_test;
   ```

3. Скопируйте `.env.example` в `.env` (PowerShell: `Copy-Item .env.example .env`).
   Укажите правильные логин, пароль и адрес в `DATABASE_URL`. Спецсимволы в
   пароле URL нужно кодировать (например, `@` как `%40`). Сгенерируйте секрет:

   ```sh
   node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
   ```

   Вставьте его в `JWT_SECRET`. Задайте собственные `ADMIN_EMAIL`, `ADMIN_NAME`,
   `ADMIN_PASSWORD` (от 8 до 128 символов). Секрет и пароли не публикуйте.
4. Выполните по порядку:

   ```sh
   npm run db:migrate
   npm run db:seed
   npm run admin:create
   npm start
   ```

5. Откройте `http://localhost:3000/api/cars` или выполните:

   ```sh
   curl http://localhost:3000/api/cars
   ```

Миграция и seed допускают повторный запуск. Повторное создание администратора
с тем же email завершится конфликтом и не изменит существующую учётную запись.
Строки `ADMIN_*` после создания можно удалить из `.env`. Для разработки:
`npm run dev`. Остановка сервера: Ctrl+C.

## Тесты

`npm test` запускает модульные тесты без БД. Для проверки всего API:

1. `Copy-Item .env.test.example .env.test`.
2. Укажите отдельную БД `car_rental_test` в `TEST_DATABASE_URL`.
3. Оставьте `TEST_ALLOW_RESET=yes` и запустите `npm run test:integration`.

Интеграционные тесты очищают таблицы **только указанной тестовой БД**; имя БД
обязано содержать `test`. Не используйте БД с нужными данными. Миграция тестовой
БД выполняется автоматически. Нужен работающий PostgreSQL.

Тесты проверяют CRUD, внешние ключи, JWT, роли, владельца, цену, конкурентную
аренду, соседние интервалы, отмену и завершение договора, ошибки HTTP и
отсутствие хеша пароля в ответах. Подробности фактического запуска —
[VERIFICATION.md](docs/VERIFICATION.md).

## ER-диаграмма

```mermaid
erDiagram
    USERS ||--o{ RENTALS : rents
    CATEGORIES ||--o{ CARS : contains
    CARS ||--o{ RENTALS : booked_in
    USERS {
        int id PK
        varchar name
        varchar email UK
        text password_hash
        varchar role
        timestamptz created_at
    }
    CATEGORIES {
        int id PK
        varchar name UK
    }
    CARS {
        int id PK
        int category_id FK
        varchar brand
        varchar model
        varchar plate_number UK
        int year
        numeric daily_rate
        varchar status
        timestamptz created_at
    }
    RENTALS {
        int id PK
        int user_id FK
        int car_id FK
        date start_date
        date end_date
        numeric daily_rate
        numeric total_price
        varchar status
        timestamptz created_at
    }
```

Клиент представлен пользователем `users`: отдельная сущность с дублирующими
данными не нужна. Администратор тоже может заключить договор на своё имя.
Данные клиента других пользователей видны только администратору.

## Доступ

| Операция | Гость | user | admin |
|---|---|---|---|
| Регистрация и вход | Да | Да | Да |
| Чтение категорий и автомобилей | Да | Да | Да |
| Создание категории, CRUD автомобилей | Нет | Нет | Да |
| Текущий профиль | Нет | Свой | Свой |
| Создание договора | Нет | На себя | На себя |
| Список и чтение договоров | Нет | Свои | Все |
| Отмена активного договора | Нет | Свой | Любой |
| Завершение истёкшего договора | Нет | Нет | Да |

Полное описание маршрутов с примерами — [API.md](docs/API.md).
Задание и порядок защиты — [TASK.md](docs/TASK.md).
Архитектура и ограничения — [DESIGN.md](docs/DESIGN.md).

| Метод и путь (префикс /api) | Назначение | Доступ |
|---|---|---|
| POST /auth/register | Регистрация | Все |
| POST /auth/login | Получение JWT | Все |
| GET /auth/me | Свой профиль | user/admin |
| GET /categories | Список категорий | Все |
| GET /categories/:id | Одна категория | Все |
| POST /categories | Создать категорию | admin |
| GET /cars | Каталог с фильтром categoryId | Все |
| GET /cars/:id | Автомобиль и категория | Все |
| POST /cars | Создать автомобиль | admin |
| PATCH /cars/:id | Изменить автомобиль | admin |
| DELETE /cars/:id | Удалить без истории | admin |
| POST /rentals | Заключить договор на себя | user/admin |
| GET /rentals | Свои/все договоры | user/admin |
| GET /rentals/:id | Договор, машина и клиент | Владелец/admin |
| PATCH /rentals/:id | Отменить/завершить | Владелец/admin, завершение только admin |

## GitHub и демонстрация

Создайте собственный пустой репозиторий и опубликуйте содержимое этой папки:

```sh
git init
git add .
git commit -m "Add car rental REST API"
git branch -M main
git remote add origin https://github.com/YOUR_LOGIN/car-rental-api.git
git push -u origin main
```

Перед коммитом проверьте `git status`: `.env`, `.env.test` и `node_modules`
исключены через `.gitignore`. Публикация за пользователя не выполнялась.
Для защиты: вход пользователя и администратора → GET автомобилей → CRUD
автомобиля администратором → договор → связанная выборка → ошибки 401 и 403
→ конфликт бронирования 409 → запуск тестов.
