# rkn-152fz-check

Быстрая утилита командной строки и GitHub Action для первичной технической проверки сайтов по 152-ФЗ (с учётом поправок 420-ФЗ в ст. 13.11 КоАП РФ).

Работает на чистом Node.js 20+ без внешних пакетов. Можно запускать локально по папке сборки (`dist/`, `build/`, `.html`) или по живому адресу сайта.

Нужны готовые правки? Пришлите адрес сайта в [@audit152fz_ru_bot](https://t.me/audit152fz_ru_bot?start=oss_cli). Обсудим всё в переписке.
Пробный разбор стоит 1 990 ₽. Если закажете [Фикс-пак за 14 900 ₽](https://audit152fz.ru/#pricing) или комплексный [пакет Q1 2027](https://audit152fz.ru/q1-2027-migration/), зачтём 100% стоимости разбора. Для ООО и ИП выставляем счёт ИП (ОГРНИП `326784700480995`) с закрывающими через ЭДО Контур.Диадок.

## Что проверяет утилита

- Зарубежные подключения в `<script>`, `<link>`, `<iframe>`, `<img>`, `<style> url()` и встроенных скриптах: Google Analytics / Tag Manager, Google Fonts / Typekit / Bunny Fonts, reCAPTCHA / Turnstile / hCaptcha, YouTube / Vimeo, Google Ads, Meta Pixel, Hotjar, Clarity и зарубежные виджеты Intercom, Zendesk, HubSpot и Tawk.to.
- В каждой форме с контактными данными сканер ищет отдельный чекбокс согласия на обработку ПДн. Он отмечает заранее проставленную галочку, отсутствие `required` и объединение согласия с офертой или рекламой (`form-bundled-consent`).
- Публичная ссылка на Политику обработки персональных данных на странице.
- Уведомление о файлах cookie и веб-аналитике.
- Встроенная защита от SSRF: по умолчанию запросы к `localhost` и приватным IP-адресам отклоняются (для локального стенда в CI есть флаг `--allow-private`).

### Как читать замечания

[Статья 9 закона о персональных данных](https://www.consultant.ru/document/cons_doc_LAW_61801/6c94959bc017ac80140621762d2ac59f6006b08c/) в редакции 156-ФЗ требует оформлять согласие отдельно от других подтверждаемых документов. Чекбокс служит техническим ориентиром для случаев, когда основанием обработки является согласие. 420-ФЗ изменил [ответственность по ст. 13.11 КоАП РФ](https://www.consultant.ru/document/cons_doc_LAW_34661/1f421640c6775ff67079ebde06a7d2f6d17b96db/).

Для проверки [доступности политики](https://www.consultant.ru/document/cons_doc_LAW_61801/eeeebe22bf738fd65bb66b95cc278911ae2525ee/) есть два сигнала. `missing-privacy-policy` относится ко всей странице. `form-missing-policy-link` проверяет видимую ссылку внутри формы или в соседней подписи. Ссылка только в подвале не закрывает вторую проверку. Сканер учитывает скрытые элементы и встроенные стили, но не загружает внешний CSS.

При срабатывании `foreign-crm-widget` или `foreign-captcha` проверьте фактические запросы, получателей и состав данных. Класс виджета капчи с атрибутом `data-sitekey` тоже служит поводом для проверки. Сама разметка не доказывает передачу данных.

## Быстрый старт (CLI)

Запускайте напрямую на Node.js 20+ через `npx` или из локальной копии пакета:

```bash
npx --yes github:limbslayer5/rkn-152fz-check --url https://example.ru
npx --yes github:limbslayer5/rkn-152fz-check --file ./dist/index.html --format markdown
npx --yes github:limbslayer5/rkn-152fz-check --file ./dist --format json --out report-152fz.json --fail-on high
npx --yes github:limbslayer5/rkn-152fz-check --file ./dist --format sarif --out privacy.sarif
npx --yes github:limbslayer5/rkn-152fz-check --file ./dist --format pr-comment --white-label --out comment.md
npx --yes github:limbslayer5/rkn-152fz-check --verify-license "$RKN_LICENSE_KEY"
```

### Пример реального вывода CLI

```text
rkn-152fz-check v2.0.0 — проверено целей: 1, найдено признаков риска: 5 | Оценка 26/100 (Грейд F, critical: 3, high: 2, medium: 0, low: 0)

Цель: https://example-shop.ru/ (уровень: critical, признаков: 5)
  [CRITICAL] foreign-gtm (строка 6) — Google Tag Manager (googletagmanager.com)
    Ориентир: 152-ФЗ ст. 12, ст. 18 ч. 5 · 420-ФЗ
  [CRITICAL] form-missing-consent (строка 24) — Форма #1: нет отдельного чекбокса согласия на ПДн (156-ФЗ)

--- Pro CI/CD (ключ RKN1) и готовые правки за 48 часов ---
Сводка рисков: critical=3, high=2 (Оценка 26/100, Грейд F).
Ключ RKN1 (--license-key / RKN_LICENSE_KEY) открывает: батч до 100 страниц/sitemap, полный набор примеров правок и брендированные White-Label HTML/PDF отчёты для клиентов студий.
  • Пробный разбор 1 990 ₽ (100% зачёт в Фикс-пак 14 900 ₽) и лицензии CI/CD (счёт ИП + ЭДО Контур.Диадок): https://audit152fz.ru/#pricing
```

### Отчёт для клиента

```bash
npx --yes github:limbslayer5/rkn-152fz-check --file ./dist --format html --white-label --out report.html
```

Откройте `report.html` в браузере. В отчёте собрана сводка по уровням риска с номерами строк и рекомендациями. Для PDF выберите «Печать» → «Сохранить как PDF». Интернет для просмотра не нужен.

Флаг `--white-label` убирает цены и все ссылки на исполнителя. Без него предложение появится в HTML и сводке GitHub только при наличии замечаний. Сохраняйте отчёт вне папки со сборкой, чтобы исключить его из следующей проверки. Код возврата по-прежнему зависит от `--fail-on`.

### Коды возврата

- `0`: замечаний с уровнем `--fail-on` и выше не найдено.
- `1`: найдены признаки риска уровня `--fail-on` и выше (`critical` / `high` / `medium` / `low` / `none`).
- `2`: ошибка параметров запуска или сетевого запроса.

## Проверка для агентств и Open-Core границы

В бесплатном MIT-режиме CLI и GitHub Action проверяют до **5 страниц** за пакетный запуск (`--sitemap` / `--urls`), показывают до **2 примеров правил** по `--suggest-fixes`, а `--white-label` убирает ссылки сервиса из логов CI/SARIF/HTML.

Подписанный офлайн-ключ **`RKN1`** (`--license-key` или `RKN_LICENSE_KEY`) открывает:
- пакетный обход до **100 страниц** (`--max-pages 100`) по sitemap или списку доменов;
- брендированные клиентские HTML/PDF-отчёты (`--brand-name`, `--brand-logo`, `--client-name`);
- полный набор примеров `--suggest-fixes` для всех сработавших правил.

```sh
# Бесплатная CI-проверка (до 5 страниц, превью 2 правил)
npx --yes github:limbslayer5/rkn-152fz-check --sitemap https://example.org/sitemap.xml --max-pages 5 --suggest-fixes --format html --out audit.html
npx --yes github:limbslayer5/rkn-152fz-check --sitemap sitemap.xml --format html --out review.html

# Брендированный клиентский отчёт студии (с подписанным ключом RKN1)
npx --yes github:limbslayer5/rkn-152fz-check --urls urls.txt --max-pages 50 --license-key "$RKN_LICENSE_KEY" --brand-name "Студия Маяк" --brand-logo studio.png --client-name "Книжная лавка" --suggest-fixes --format html --out client.html
```

Чтобы получить PDF, откройте отчёт, выберите «Печать / Сохранить в PDF» и отключите колонтитулы, иначе в файл попадёт локальный путь. С `--license-key` и `--brand-name` в отчёте будет бренд агентства, а не наш. Логотип можно взять из локального PNG или JPEG до 512 КиБ, он встроится прямо в отчёт.

По умолчанию в бесплатном режиме проверяется до **5 страниц** (с ключом `--license-key` — до **100 страниц**). Карт читается не больше 16, вложенность индексов до трёх уровней. Локальный индекс может ссылаться на XML в своей папке или на публичные адреса HTTP(S). Перед каждым запросом проверяются DNS и редиректы, частные адреса блокируются, на ответ даётся 15 секунд. Страницы, которые не открылись, попадают в отдельный блок. Параметры и якоря ссылок в HTML и отчётах для CI скрыты. `--allow-private` нужен только для доверенных локальных стендов.

`--suggest-fixes` добавляет до 2 примеров правил в бесплатном режиме (полный набор — с ключом `--license-key`). Файлы сайта сканер не трогает, так что сверьте пример со своей разметкой. [Проверка за 1 990 ₽](https://audit152fz.ru/#pricing) на 100% засчитывается в стоимость пакета правок за 14 900 ₽ с повторной проверкой за 48 часов. [Написать боту](https://t.me/audit152fz_ru_bot?start=oss_cli).

Для GitHub Actions добавьте `suggest-fixes: 'true'` (и при необходимости `license-key: ${{ secrets.RKN_LICENSE_KEY }}`) в блок `with`. Код выхода зависит от порога `--fail-on`. Если страницу не удалось проверить, код выхода равен 2 даже при `--fail-on none`.

## GitLab CI и Bitbucket Pipelines

Подставьте адрес своей публичной страницы. Сохраняйте отчёт и при ошибке проверки.

**.gitlab-ci.yml**

```yaml
audit_152fz:
  image: node:22
  script:
    - npx --yes github:limbslayer5/rkn-152fz-check --url https://example.org/ --junit test-reports/audit.xml --badge-json badge.json
  artifacts:
    when: always
    reports:
      junit: test-reports/audit.xml
    paths:
      - test-reports/audit.xml
      - badge.json
```

**bitbucket-pipelines.yml**

```yaml
image: node:22
pipelines:
  default:
    - step:
        name: Проверка сайта
        script:
          - npx --yes github:limbslayer5/rkn-152fz-check --url https://example.org/ --junit test-reports/audit.xml --badge-json badge.json
        artifacts:
          - test-reports/audit.xml
          - badge.json
```

Замечания попадают в JUnit как `failure`, а страницы, которые не удалось проверить, как `error`. Для значка в README откройте публичный доступ только к `badge.json` по постоянному адресу HTTPS и замените адрес примера в ссылке Shields.

```md
![Проверка по 152-ФЗ](https://img.shields.io/endpoint?url=https%3A%2F%2Fexample.org%2Fbadge.json)
```

## Использование в GitHub Actions

```yaml
name: 152-FZ Technical Check
on: [pull_request]

jobs:
  check-152fz:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: limbslayer5/rkn-152fz-check@v1
        with:
          file: dist/
          fail-on: high
          format: html
          white-label: 'true'
          report-file: report.html
```

Готовый файл доступен следующим шагам задания. Параметр `format` принимает `sarif`, `pr-comment`, `html`, `json`, `md` (также `markdown` или `summary`) и `text`. По умолчанию CLI выводит текст, а Action записывает Markdown в сводку задания.

### Комментарий к пул-реквесту

Вместо шага с HTML можно сохранить короткую сводку.

```yaml
- uses: limbslayer5/rkn-152fz-check@v1
  with:
    file: public/
    format: pr-comment
    report-file: comment.md
    white-label: 'true'
```

Тот же текст появится в сводке задания. Сканер ничего не публикует в GitHub. Статус учитывает порог `fail-on`. При `none` замечания остаются в таблице, а проверка проходит. В таблице до пяти правил по убыванию риска, число срабатываний и место первого примера. Для первого критического замечания есть фрагмент исправления. Перед применением сверьте адреса, текст согласия и логику сервера. Режим `white-label` убирает ссылку на Фикс-пак.

### SARIF 2.1.0 и GitHub Code Scanning

Для [загрузки отчёта](https://docs.github.com/en/code-security/how-tos/find-and-fix-code-vulnerabilities/integrate-with-existing-tools/upload-sarif-file) включите Code Scanning и используйте следующий вариант задания. Замените `public/` на папку с файлами, которые отслеживает Git. Условие на шаге загрузки позволяет передать отчёт даже при превышении порога риска.

```yaml
name: 152-FZ Code Scanning
on: [pull_request]
permissions:
  contents: read
  security-events: write
  actions: read
jobs:
  scan:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: limbslayer5/rkn-152fz-check@v1
        id: scan
        with:
          file: public/
          format: sarif
          report-file: privacy.sarif
      - uses: github/codeql-action/upload-sarif@v4
        if: ${{ !cancelled() && steps.scan.outputs.report-path != '' }}
        with:
          sarif_file: ${{ steps.scan.outputs.report-path }}
          category: rkn-152fz
```

В отчёте указаны пути от корня репозитория и номера строк, начиная с единицы. При проверке URL сохраняются домен и путь без данных входа, параметров и фрагмента. Для URL и файлов сборки вне Git привязка замечаний к строкам коммита может быть недоступна.

## Границы статической проверки

Утилита читает HTML-разметку за доли секунды и ловит типовые регрессии прямо в CI, но не выполняет JavaScript в браузере и не заменяет юридическое заключение. Скрипты, которые подгружают зарубежные домены динамически после рендера, видны только при реальном браузерном сканировании.

## От CLI-скана к фикс-паку и сопровождению (B2B)

Если CLI нашёл зарубежные скрипты, шрифты или ошибки согласий в формах, передайте список в работу и получите готовые патчи с повторной проверкой:

| Формат | Что внутри | Стоимость |
|---|---|---|
| Экспресс-аудит (пробный разбор) | Браузерный скан динамических запросов и форм, список нарушений и приоритетный план правок | **1 990 ₽** (**100% зачёт экспресс-аудита** при переходе на Фикс-пак или пакет Q1 2027) |
| [Фикс-пак 152-ФЗ под ключ](https://audit152fz.ru/#pricing) | Готовые патчи для сайта, отдельное согласие 156-ФЗ, комплект шаблонов документов и повторная проверка за 48 часов | **14 900 ₽** |
| [Пакет Q1 2027 (перенос рекламы + 152-ФЗ + ОРД)](https://audit152fz.ru/q1-2027-migration/) | Перенос рекламы из Telegram и YouTube в Яндекс Директ и VK Ads, закрытие 152-ФЗ на посадочных и регламент ОРД/ЕРИР | **49 000 ₽** (Старт) / **149 000 ₽** (Компания) |

- **Оплата для ООО и ИП:** выставляем счёт ИП (ИП Павлов Алексей Сергеевич, **ОГРНИП `326784700480995`**, р/с Т-Банк) и отправляем закрывающие документы (УПД / акт) через **ЭДО Контур.Диадок** (в 2026 году также выдаём чек ФНС с ИНН компании, с 01.01.2027 — УСН 6%).
- **100% зачёт экспресс-аудита:** оплату пробного разбора (`1 990 ₽`) полностью вычитаем из счёта за Фикс-пак (`14 900 ₽`) или пакет Q1 2027.
- **Связь и согласование строго в текстовой переписке:** почта `audit@audit152fz.ru`, Telegram-бот [@audit152fz_ru_bot](https://t.me/audit152fz_ru_bot?start=oss_cli) или личный рабочий чат [@pavlov_audit152](https://t.me/pavlov_audit152).
- Полный браузерный аудит и тарифы: [https://audit152fz.ru/](https://audit152fz.ru/) · пакет Q1 2027: [https://audit152fz.ru/q1-2027-migration/](https://audit152fz.ru/q1-2027-migration/)

## Лицензия

MIT (см. файл [LICENSE](./LICENSE)).
