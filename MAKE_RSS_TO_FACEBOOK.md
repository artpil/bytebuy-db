# Make Scenario: RSS -> Facebook Page Post (ByteBuy)

Готовый сценарий для автопостинга новых статей из RSS в Facebook Page через Make.

Источник RSS:
- `https://bytebuy.store/facebook-blog-rss.xml`

---

## 1) Что нужно до старта

- Facebook Page (куда публиковать посты)
- Make аккаунт
- Подключённый Facebook connection в Make
- RSS доступен публично (`https://bytebuy.store/facebook-blog-rss.xml`)

---

## 2) Схема сценария (модули по порядку)

1. `RSS > Watch RSS feed items`
2. `Tools > Set variable` (собираем UTM-ссылку)
3. `Data store > Get a record` (проверка дублей)
4. `Filter` (пускать только новые)
5. `Facebook Pages > Create a Post`
6. `Data store > Create/Update a record` (помечаем как опубликованное)

---

## 3) Настройка модулей

### Module 1: RSS > Watch RSS feed items

- **Feed URL**: `https://bytebuy.store/facebook-blog-rss.xml`
- **Choose where to start**: `From now on` (для первого запуска)
- **Limit**: `1-3` (на старте лучше 1)

Ожидаемые поля из RSS:
- `title`
- `description`
- `link`
- `guid`
- `pubDate`

---

### Module 2: Tools > Set variable

- **Variable name**: `post_url_utm`
- **Variable value** (вставить как формулу):

```text
{{if(contains(1.link; "?"); concat(1.link; "&utm_source=facebook&utm_medium=social&utm_campaign=blog_auto&utm_content=make_rss"); concat(1.link; "?utm_source=facebook&utm_medium=social&utm_campaign=blog_auto&utm_content=make_rss"))}}
```

Это добавляет UTM и корректно учитывает, есть ли уже `?` в URL.

---

### Module 3: Data store > Get a record

Сначала создайте Data Store в Make:
- **Name**: `bytebuy_facebook_posted`
- **Key type**: Text

В модуле:
- **Data store**: `bytebuy_facebook_posted`
- **Key**: `{{1.guid}}`

---

### Filter (между 3 и 5)

Имя фильтра: `Only new items`

Условие:
- пропускать дальше, если записи ещё нет в Data Store
- обычно это проверка, что поле `Value`/`Record` из Module 3 пустое

Если в вашем интерфейсе нет простого условия на пустоту, используйте:

```text
{{empty(3.value)}}
```

(в некоторых аккаунтах поле может называться иначе: `3.record`, `3.data`)

---

### Module 5: Facebook Pages > Create a Post

- **Page**: выберите вашу страницу
- **Message**: шаблон ниже
- **Link URL**: `{{2.post_url_utm}}`
- Опция публикации: сразу (Publish now)

Шаблон текста поста (копипаст):

```text
New on ByteBuy: {{1.title}}

{{1.description}}

Read full article:
{{2.post_url_utm}}

#ByteBuy #ShoppingTips #TechReview
```

Короткий RU-вариант:

```text
Новая статья на ByteBuy: {{1.title}}

{{1.description}}

Читать полностью:
{{2.post_url_utm}}

#ByteBuy #Обзор #Покупки
```

---

### Module 6: Data store > Create/Update a record

- **Data store**: `bytebuy_facebook_posted`
- **Key**: `{{1.guid}}`
- **Value** (JSON/text):

```json
{"postedAt":"{{now}}","title":"{{1.title}}","url":"{{2.post_url_utm}}"}
```

Это блокирует повторные публикации одной и той же статьи.

---

## 4) Рекомендованное расписание

- **Run every**: 15 minutes
- **Max items per cycle**: 1-3

---

## 5) Тест (обязательный)

1. Нажмите `Run once` в Make.
2. Убедитесь, что создался пост в Facebook.
3. Проверьте, что ссылка содержит UTM:
   - `utm_source=facebook`
   - `utm_medium=social`
   - `utm_campaign=blog_auto`
   - `utm_content=make_rss`
4. Запустите `Run once` ещё раз и проверьте, что дубль не создаётся.

---

## 6) Частые проблемы

- **Нет новых записей**: в `Watch RSS items` выбран `From now on`, а новых статей не было.
- **Дубли постов**: не настроен Data Store шаг 3/6 или ключ не `guid`.
- **Нет UTM**: в модуле Facebook в `Link URL` указали `1.link` вместо `2.post_url_utm`.
- **Слишком длинный текст**: сократите `Message` до 2-3 строк + ссылка.

---

## 7) Что делать после добавления новой статьи

Ваш текущий процесс уже достаточен:

1. Добавляете статью в `public/articles/index.json`
2. Делаете деплой (`deploy.sh` или `deploy-push.sh`)
3. Обновляется `https://bytebuy.store/facebook-blog-rss.xml`
4. Make подхватывает новый item и публикует пост в Facebook автоматически

