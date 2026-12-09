# Документация REST API

Базовый адрес: `http://localhost:3000/api`. Все тела запросов — JSON с
`Content-Type: application/json`. У GET и DELETE тело отсутствует.
Защищённые маршруты требуют `Authorization: Bearer <accessToken>`.
`<accessToken>` в примерах — условное обозначение; получите токен через login.

Ответы используют snake_case для полей БД, входные DTO — camelCase.
ID — положительные целые int32. Даты — YYYY-MM-DD, время — ISO 8601 UTC.
Деньги в ответе — десятичные строки KZT. Пагинация: `limit=20`, `offset=0`
по умолчанию; limit 1–100, offset 0–1000000. Неизвестные поля запрещены.
Списки обёрнуты в `data`, общего количества и next URL нет.

## Общие ошибки

```json
{"error":{"status":400,"message":"Обязательное поле: email"}}
```

| Код | Причина |
|---|---|
| 400 | Неверный JSON, поля, типы, ID, даты или ограничения данных |
| 401 | Нет JWT, он просрочен/испорчен; неверный email или пароль |
| 403 | Не admin либо договор принадлежит другому пользователю |
| 404 | Не найден маршрут, автомобиль, категория или договор |
| 409 | Дубликат email/номера/категории, конфликт FK, занятость или состояние договора |
| 413 | JSON больше 32 КБ |
| 415 | POST/PATCH без Content-Type application/json |
| 500 | Непредвиденная серверная ошибка, без SQL и стека |

413/415 применимы ко всем POST/PATCH, 500 — ко всем маршрутам, обращающимся к БД.
Ошибки авторизации проверяются до проверки полей защищённого маршрута.

## Авторизация

### POST /auth/register

Доступ: всем. Регистрация с ролью user. Параметров URL нет.
`name`: строка 1–100; `email`: корректный адрес до 254 символов;
`password`: строка 8–128 без обрезки пробелов. Поле role запрещено.

Request:
```json
{"name":"Анна","email":"anna@example.com","password":"My-password-123"}
```
Response **201**:
```json
{"data":{"id":1,"name":"Анна","email":"anna@example.com","role":"user","created_at":"2026-12-08T10:00:00.000Z"}}
```
Ошибки: 400 — невалидные данные/role; 409 — email уже занят.

### POST /auth/login

Доступ: всем. Параметров URL нет.
Request:
```json
{"email":"anna@example.com","password":"My-password-123"}
```
Response **200**:
```json
{"data":{"accessToken":"<accessToken>","tokenType":"Bearer","expiresIn":"1h","user":{"id":1,"name":"Анна","email":"anna@example.com","role":"user"}}}
```
Ошибки: 400 — неправильная структура; 401 — неверные учётные данные.
expiresIn соответствует JWT_EXPIRES_IN конфигурации.

### GET /auth/me

Доступ: user/admin. Заголовок: `Authorization: Bearer <accessToken>`.
Параметров и тела нет. Response **200**:
```json
{"data":{"id":1,"name":"Анна","email":"anna@example.com","role":"user"}}
```
Ошибки: 401 — отсутствующий/недействительный JWT или удалённый аккаунт.

## Категории

### GET /categories

Доступ: всем. Query: limit, offset. Тела нет. Response **200**:
```json
{"data":[{"id":1,"name":"Эконом"}]}
```
Ошибки: 400 — неправильная пагинация или неизвестный query-параметр.

### GET /categories/:id

Доступ: всем. Path: id категории. Тела нет. Response **200**:
```json
{"data":{"id":1,"name":"Эконом"}}
```
Ошибки: 400 — неверный ID; 404 — категория не найдена.

### POST /categories

Доступ: admin, Bearer JWT. Создать категорию. Параметров URL нет.
Request (`name`: строка 1–80):
```json
{"name":"Комфорт"}
```
Response **201**:
```json
{"data":{"id":2,"name":"Комфорт"}}
```
Ошибки: 400 — название; 401 — JWT; 403 — не admin; 409 — название уже существует.

## Автомобили

### GET /cars

Доступ: всем. Query: limit, offset, необязательный categoryId (положительный ID).
Пример `/cars?categoryId=1&limit=20&offset=0`. Тела нет. Response **200**:
```json
{"data":[{"id":1,"category_id":1,"brand":"Hyundai","model":"Accent","plate_number":"001ABC02","year":2024,"daily_rate":"15000.00","status":"available","created_at":"2026-12-08T10:00:00.000Z","category":{"id":1,"name":"Эконом"}}]}
```
Ошибки: 400 — query. Несуществующая категория даёт пустой список.
Статус available означает отсутствие обслуживания, доступность на даты проверяет POST /rentals.

### GET /cars/:id

Доступ: всем. Path: id автомобиля. Тела нет. Response **200**:
```json
{"data":{"id":1,"category_id":1,"brand":"Hyundai","model":"Accent","plate_number":"001ABC02","year":2024,"daily_rate":"15000.00","status":"available","created_at":"2026-12-08T10:00:00.000Z","category":{"id":1,"name":"Эконом"}}}
```
Ошибки: 400 — ID; 404 — автомобиль не найден. Категория включена SQL JOIN.

### POST /cars

Доступ: admin, Bearer JWT. Параметров URL нет. Обязательны все поля примера,
кроме status (по умолчанию available). categoryId — существующий ID;
brand/model — строки 1–80; plateNumber — строка 1–20, уникальная;
year — целое от 1950 до текущего года + 1; dailyRate — JSON-число
1–10000000, до двух десятичных знаков; status — available/maintenance.

Request:
```json
{"categoryId":1,"brand":"Hyundai","model":"Accent","plateNumber":"001ABC02","year":2024,"dailyRate":15000,"status":"available"}
```
Response **201**:
```json
{"data":{"id":1,"category_id":1,"brand":"Hyundai","model":"Accent","plate_number":"001ABC02","year":2024,"daily_rate":"15000.00","status":"available","created_at":"2026-12-08T10:00:00.000Z"}}
```
Ошибки: 400 — данные; 401 — JWT; 403 — роль; 409 — номер занят или категория отсутствует.

### PATCH /cars/:id

Доступ: admin, Bearer JWT. Path: id автомобиля. Можно менять любое непустое
подмножество полей POST /cars с теми же ограничениями. Request:
```json
{"dailyRate":17000,"status":"maintenance"}
```
Response **200**:
```json
{"data":{"id":1,"category_id":1,"brand":"Hyundai","model":"Accent","plate_number":"001ABC02","year":2024,"daily_rate":"17000.00","status":"maintenance","created_at":"2026-12-08T10:00:00.000Z"}}
```
Ошибки: 400 — ID/поля/пустое тело; 401 — JWT; 403 — роль; 404 — ID отсутствует;
409 — номер занят или категория отсутствует. История ставок договоров не меняется.

### DELETE /cars/:id

Доступ: admin, Bearer JWT. Path: id автомобиля. Тело отсутствует.
Response **204**, тело ответа отсутствует.
Ошибки: 400 — ID; 401 — JWT; 403 — роль; 404 — машина отсутствует;
409 — есть договоры, в том числе отменённые/завершённые.

## Договоры аренды

### POST /rentals

Доступ: user/admin, Bearer JWT. Параметров URL нет.
carId — ID автомобиля. startDate/endDate — YYYY-MM-DD; начало не в прошлом UTC,
конец позже начала, срок до 365 суток. userId, стоимость и status передавать нельзя.
Request:
```json
{"carId":1,"startDate":"2040-01-01","endDate":"2040-01-04"}
```
Response **201** (пример со ставкой 15000):
```json
{"data":{"id":1,"user_id":1,"car_id":1,"start_date":"2040-01-01","end_date":"2040-01-04","daily_rate":"15000.00","total_price":"45000.00","status":"active","created_at":"2026-12-08T10:00:00.000Z"}}
```
Ошибки: 400 — поля/даты; 401 — JWT; 404 — машина отсутствует;
409 — обслуживание или пересечение активной аренды.
Конец интервала не включается: новую аренду можно начать 2040-01-04.

### GET /rentals

Доступ: user видит свои, admin все. Bearer JWT. Query: limit, offset. Тела нет.
Response **200**:
```json
{"data":[{"id":1,"user_id":1,"car_id":1,"start_date":"2040-01-01","end_date":"2040-01-04","daily_rate":"15000.00","total_price":"45000.00","status":"active","created_at":"2026-12-08T10:00:00.000Z","car":{"id":1,"brand":"Hyundai","model":"Accent","plate_number":"001ABC02"},"client":{"id":1,"name":"Анна","email":"anna@example.com"}}]}
```
Ошибки: 400 — query; 401 — JWT. JOIN включает автомобиль и клиента.

### GET /rentals/:id

Доступ: владелец/admin, Bearer JWT. Path: id договора. Тела нет.
Response **200**:
```json
{"data":{"id":1,"user_id":1,"car_id":1,"start_date":"2040-01-01","end_date":"2040-01-04","daily_rate":"15000.00","total_price":"45000.00","status":"active","created_at":"2026-12-08T10:00:00.000Z","car":{"id":1,"brand":"Hyundai","model":"Accent","plate_number":"001ABC02"},"client":{"id":1,"name":"Анна","email":"anna@example.com"}}}
```
Ошибки: 400 — ID; 401 — JWT; 403 — чужой договор; 404 — договор отсутствует.

### PATCH /rentals/:id

Доступ: владелец/admin для cancelled, только admin для completed. Bearer JWT.
Path: id договора. Единственное поле — status (cancelled/completed).
Request:
```json
{"status":"cancelled"}
```
Response **200**:
```json
{"data":{"id":1,"user_id":1,"car_id":1,"start_date":"2040-01-01","end_date":"2040-01-04","daily_rate":"15000.00","total_price":"45000.00","status":"cancelled","created_at":"2026-12-08T10:00:00.000Z"}}
```
Для завершения отправить `{"status":"completed"}` после истечения срока.
Ошибки: 400 — ID/status; 401 — JWT; 403 — чужой договор/недостаточная роль;
404 — договор отсутствует; 409 — уже закрыт либо срок ещё не истёк.

## Пример проверки доступа

Запрос `POST /cars` с корректным JSON без Authorization вернёт 401;
с токеном user — 403; с токеном admin и корректными данными — 201.
Быстрые готовые запросы приведены в [requests.http](requests.http).
