# RiftDraft · Заявка и план интеграций

Эти материалы описывают версию 0.1.0 и вопросы для Riot. Статус проверки смотри на странице продукта в [Developer Portal](https://developer.riotgames.com/). Само наличие ключа или записи в кабинете не подтверждает допустимость будущих функций.

## Описание для личной заявки

RiftDraft is a free, non-commercial League of Legends study tool. Its source code is public for review. The proposed Riot API access is for personal use and limited private testing only. No hosted public service or public distribution with a personal key is planned.

Version 0.1.0 runs locally in a browser. Before a match, users manually enter champions, roles and their own games played per champion. The tool compares historical item builds, rune pages, counters and ally pairings with sample sizes. Swiftplay has a separate guide. Sources are Riot Data Dragon for static data and art, OP.GG's documented MCP for aggregate statistics, and a few manually checked, dated examples from public LoLalytics and Mobalytics pages. No Riot API key is currently used.

I am requesting personal Standard API access for opt-in match history. ACCOUNT-V1 would resolve a user's own Riot ID to a PUUID. MATCH-V5 match IDs, match details and timelines would be used to calculate play frequency by champion, role and queue and review item purchases after a match. No player identifiers would be sent to build providers or keys distributed to users.

Future proposals for separate review include read-only visible draft picks and comparing alternatives based on visible items. There is no current client or live-game integration, overlay, memory access, input automation, hidden-player lookup or automatic purchasing.

## Вопросы о следующих версиях

I would like to confirm the scope of allowed future functionality for RiftDraft. None of the integrations below are enabled in v0.1.0.

1. Could we use the local League Client API (GET /lol-champ-select/v1/session) only to prefill the champion picks and roles already visible in the user's draft? We would discard identifying fields and never reveal hidden players. The UI would compare several historical rune, matchup and team synergy options.
2. During a match, would it be permissible to use the Live Client Data API (GET /liveclientdata/playerlist and /liveclientdata/playeritems) to display only item information already visible to the player in the scoreboard?
3. Would a separate, user-opened panel comparing multiple historical item paths filtered by visible purchases be acceptable, or must comparisons remain static until after the game? There would be no prompts to buy, automatic actions, hidden data or predictions of enemy activity.

If a feature is not permitted or cannot be verified as visible, it will remain disabled. We plan to use completed match timelines for post-game analysis instead.

## План проверок

| Этап | Что получает пользователь | Что проверить перед включением |
| --- | --- | --- |
| Текущий прототип | Ручной выбор команд, сравнение предметов и рун по роли и сопернику, личный пул, отдельная подготовка к Swiftplay | Подписывать источник, патч и объём выборки. Не смешивать режимы. При отсутствии данных скрывать неподтверждённые советы. |
| История матчей | Собственный пул по сыгранным матчам, разбор покупок после игры | По запросу пользователя читать только нужные данные о завершённых матчах. Отделять статистику очередей. Не передавать ключ, Riot ID и историю сторонним сервисам статистики. |
| Драфт | Подстановка видимых пиков и ролей, несколько вариантов чемпионов с учётом опыта и состава | Указать Riot конкретные методы и поля. Скрытые слоты оставлять пустыми. Не искать личности участников. При потере подключения возвращать ручной выбор. |
| Игра | Возможное сравнение вариантов сборки по уже видимым покупкам | Запросить отдельный ответ Riot о каждом сценарии. До прояснения оставить выключенным. При отсутствии надёжной проверки видимости предметов использовать только послематчевый разбор. |
| Возможная публикация | Доступ за пределами частного тестирования | Отдельно пересмотреть тип доступа, права на данные, защиту информации и правила распространения. Не публиковать продукт с персональным ключом. |

## Перед каждой версией

- Сверить текущие правила, сообщить об изменении функций через страницу проекта, записать дату и точную область ответа Riot. Если ответ касается только одного сценария, не распространять его на остальные.
- Исключить доступ к памяти процесса, вмешательство в Vanguard, автоматические покупки и выбор чемпиона, эмуляцию ввода, раскрытие скрытых данных и команды во время игры.
- Тестировать на сохранённых обезличенных примерах. Проверять смену патча, неизвестную роль, скрытый пик, недоступный источник и устаревшие ответы. Не заполнять пропуски догадками.
- Не включать ключи и учётные данные в репозиторий, архивы, клиентский код или журналы. Не отправлять сведения о пользователях в сторонние сервисы подбора билдов.

## Документация Riot

- [Проверка новых функций](https://developer.riotgames.com/policies/general)
- [Личное и публичное использование](https://developer.riotgames.com/docs/portal)
- [Правила League of Legends и локальные API](https://developer.riotgames.com/docs/lol)
- [Сторонние приложения и честная игра](https://support.riotgames.com/en-us/riot/events/third-party-applications)
