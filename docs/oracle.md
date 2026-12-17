# Публичный деплой на Oracle Always Free

Это самый дешёвый вариант с постоянным диском и HTTPS: бесплатная ARM-VM,
домен `*.duckdns.org` и Caddy с автоматическим сертификатом Let's Encrypt.
Пользователи получают обычную ссылку и ставят PWA на телефон/ноутбук.

## Миграция с Render free (важно)

Текущий Render free (`render.yaml`, `plan: free`) использует эфемерный диск.
SQLite лежит в `WAKANDA_DATA_DIR=/data` (см. `server/src/database/database.service.ts`),
поэтому **при рестарте/редеплое/засыпании Render пользователи и данные теряются**.
Восстановить их из кода или из этого репозитория нельзя.

Что это значит при переносе:

- **Существующих пользователей Render восстановить нельзя.** После переезда нужно заново
  зарегистрироваться на новом домене. Админ-логин по умолчанию: `waka_admin`, пароль
  задаётся при bootstrap.
- **Backup JSON с Render не спасает аккаунты.** JSON-бэкап (если вы успели скачать его,
  пока demo жива) переносит только демо-данные привычек/задач/заметок, но не пользователей,
  сессии, push-подписки и историю версий.
- **Push-подписки придётся включить заново.** VAPID-ключи на Render жили в эфемерном
  `/data` и терялись; на Oracle они сохранятся в томе `wakanda-data`. Но даже с теми же
  ключами старая подписка привязана к старому origin (`*.onrender.com`) — на новом домене
  браузер создаст новую подписку.
- **PWA нужно переустановить.** Новый домен = новое приложение/иконка.
- **Перед переносом не пушьте в `main` без необходимости.** Push в `main` запускает
  Render redeploy и может окончательно стереть текущие demo-данные на free-плане. Если
  нужно сохранить код — пушьте в отдельную ветку.

### Что подготовить до миграции

1. Убедиться, что образ есть в GHCR: после зелёного CI на `main` публикуется
   `ghcr.io/denisbekovnurel-ux/wakanda:latest` (см. шаг 0 ниже). Если хотите деплоить
   текущие незакоммиченные фиксы, сначала закоммитьте их в отдельную ветку/PR, дождитесь
   зелёного CI и публикации образа (или соберите образ вручную).
2. Выбрать новый постоянный адрес (DuckDNS-поддомен), например `wakanda-denis.duckdns.org`.
3. Подготовить длинный пароль администратора (или дать bootstrap сгенерировать его).
4. (Опционально) Если demo на Render ещё жива и там есть важные demo-данные — зайдите в
   приложение и скачайте JSON backup. Это не перенесёт пользователей, но сохранит привычки/задачи.

## Порядок миграции (Render -> Oracle)

### A. Зафиксировать текущую ситуацию
- Текущий demo: https://wakanda-xgmb.onrender.com (Render free, ephemeral FS).
- Данные Render уже считаются ненадёжными: пользователи/сессии/push/SQLite могли пропасть после sleep/redeploy.
- Если demo ещё открывается и там есть важные demo-данные, скачайте JSON backup в приложении **до любых действий**. Это сохранит только привычки/задачи/заметки, но не аккаунты.

### B. Подготовить код и образ
1. Проверьте незакоммиченные изменения: `git status`.
2. Важно: этот репозиторий публикует GHCR-образ только из `main` после зелёного CI (`.github/workflows/ci.yml`, job `Publish image (GHCR)`).
3. Безопасный вариант (без лишнего redeploy Render):
   - закоммитьте нужные фиксы в отдельную ветку и запушьте ветку;
   - откройте PR в `main`, дождитесь зелёного CI;
   - после merge в `main` Actions соберёт и опубликует `ghcr.io/denisbekovnurel-ux/wakanda:latest`.
4. Быстрый вариант: прямой push в `main` тоже опубликует образ, но Render пересоберёт free-сервис и может стереть оставшиеся demo-данные. Для миграции это обычно приемлемо, потому что Render-данные всё равно временные.
5. Если хотите перенести именно текущие локальные фиксы (удаление Telegram + звук/надёжность уведомлений), убедитесь, что они попали в образ, который будет деплоиться.

### C. Поднять Oracle
1. Выполните шаги 0–3 ниже (GHCR public, DuckDNS, VM, bootstrap).
2. Bootstrap поставит Docker, скачает `docker-compose.yml` из `main`, поднимет контейнер `wakanda`, Caddy с HTTPS и cron для DuckDNS/бэкапов.
3. После bootstrap проверьте:
   ```bash
   curl -fsS https://<поддомен>.duckdns.org/api/health
   sudo docker compose -f /opt/wakanda/docker-compose.yml ps
   sudo docker compose -f /opt/wakanda/docker-compose.yml logs --tail=100 wakanda
   ```

### D. Проверить, что данные теперь постоянные
- SQLite хранится в Docker volume `wakanda-data`, который монтируется в `/data` (см. `docker-compose.yml` и `WAKANDA_DATA_DIR`).
- Перезапуск контейнера не должен удалять пользователей:
  ```bash
  sudo docker compose -f /opt/wakanda/docker-compose.yml restart wakanda
  ```
- Ручной бэкап тома:
  ```bash
  sudo /usr/local/bin/wakanda-backup
  ls -lh /opt/backups
  ```

### E. Что сделать после переезда
- Сообщите новый URL: `https://<поддомен>.duckdns.org`.
- Зарегистрируйте пользователей заново (старых Render-аккаунтов нет).
- На каждом устройстве заново включите уведомления (Web Push привязан к origin/домену).
- Переустановите PWA с нового домена.
- В админке проверьте «Системные уведомления», на телефоне сделайте реальную проверку push.
- Старый Render можно оставить как demo или удалить в Render Dashboard, чтобы не путать пользователей.

### F. Важные настройки для Oracle
- `WAKANDA_ADMIN_PASS` — задаётся в `/opt/wakanda/.env` bootstrap-скриптом.
- `WAKANDA_TRUST_PROXY=1` — обязательно за Caddy, иначе rate limit увидит IP прокси.
- `WAKANDA_VAPID_SUBJECT=mailto:admin@<домен>` — контакт для Web Push.
- VAPID-ключи: если не заданы в env, сервер сгенерирует их и сохранит в БД; на Oracle БД в постоянном томе, поэтому ключи переживут рестарт. Лучше не менять их без причины.
- HTTPS обеспечивает Caddy (Let's Encrypt). Web Push на обычном HTTP не работает.
- Render-специфичные env из `render.yaml` (`PORT`, `NODE_ENV`, trust proxy, data dir) на Oracle уже покрыты Dockerfile/`docker-compose.yml`/bootstrap.

## 0. Сначала открой GHCR-пакет

Сделать публичным можно только в веб-интерфейсе (API не разрешает):

1. Открой https://github.com/denisbekovnurel-ux?tab=packages под своим аккаунтом.
2. `wakanda` → шестерёнка **Package settings**.
3. **Danger Zone** → **Change visibility** → **Public** → подтверди вводом имени.
4. Повтори: `docker pull ghcr.io/denisbekovnurel-ux/wakanda:latest` должен пройти без логина.

Репозиторий уже публичный: https://github.com/denisbekovnurel-ux/WakanDa

## 1. Бесплатный поддомен DuckDNS

1. Зайди на https://www.duckdns.org (удобно через Google/GitHub).
2. Добавь поддомен, например `wakanda-denis`. Получится `wakanda-denis.duckdns.org`.
3. Скопируй **token** из дашборда — он понадобится ниже.

## 2. VM на Oracle Cloud

1. Регистрация: https://www.oracle.com/cloud/free/ (нужна карта, списаний не будет
   при использовании только Always Free-ресурсов).
2. Create instance → Image: **Ubuntu 24.04 ARM64**.
3. Shape: **VM.Standard.A1.Flex**, `2 OCPU / 12 GB` (входит в Always Free).
   Boot volume: 50 GB. Если регион говорит «out of capacity» — выбери другой
   регион или повтори позже.
4. В блоке **SSH keys** вставь публичный ключ:

   ```text
   ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIAfQu2h+gdihH4DAe94r8IxnJciBQ58O/qbHQI5AX2cv wakanda-oracle-deploy
   ```

   Приватный ключ лежит на этом ПК: `~/.ssh/wakanda_oracle`.
5. После создания скопируй **Public IP**.
6. В VCN → Security Lists → Ingress Rules открой TCP **80** и **443** для
   `0.0.0.0/0` и `::/0`. Порт 22 лучше оставить только со своего IP.

## 3. Запуск одной командой

С этого ПК (PowerShell в папке репозитория):

```powershell
scp -i "$env:USERPROFILE\.ssh\wakanda_oracle" deploy\oracle\bootstrap.sh ubuntu@<IP>:/tmp/bootstrap.sh
ssh -i "$env:USERPROFILE\.ssh\wakanda_oracle" ubuntu@<IP> "sudo bash /tmp/bootstrap.sh wakanda-denis.duckdns.org <DUCKDNS_TOKEN>"
```

Скрипт сам поставит Docker, подтянет образ из GHCR, поднимет API, Caddy,
cron для DuckDNS и ежедневные бэкапы. В конце напечатает пароль администратора —
сохрани его сразу.

Открой `https://<поддомен>.duckdns.org`. Первый запрос может занять 20–40 секунд,
пока Caddy получит сертификат.

## 4. Обновление и бэкапы

```bash
sudo /usr/local/bin/wakanda-update        # новая версия из GHCR, данные сохраняются
sudo /usr/local/bin/wakanda-backup        # ручной бэкап тома
ls -lh /opt/backups                       # ежедневные копии, последние 14 дней
docker compose -f /opt/wakanda/docker-compose.yml logs -f wakanda
```

Пароль и настройки лежат в `/opt/wakanda/.env`, база — в томе `wakanda-data`.
`/opt/wakanda/.env` не попадает в Git и не должен никому отправляться.


## 6. Проверка PWA

- **Chrome на ноутбуке/Android:** значок установки в адресной строке или `⋮` →
  «Установить приложение».
- **Safari на iPhone:** «Поделиться» → «На экран „Домой“». Chrome на iOS не ставит PWA.
- Если старая версия не обновилась — hard reload или очистка данных сайта.
