# Доступ Через Tailscale Для Локального Тестирования

Этот проект можно показать другим участникам tailnet без публикации в интернет.

## Backend API

Gateway слушает локальный порт `4000`.

Рабочий прямой вариант через Tailscale IP:

```text
http://100.79.254.18:4000/docs
http://100.79.254.18:4000/api/status
http://100.79.254.18:4000/api/questions/sets
```

Этот вариант использует обычный HTTP-порт на Tailscale IP машины. Он не публикует сервер в интернет.

Опциональный вариант через Tailscale Serve:

```powershell
tailscale serve --bg 4000
tailscale serve status
```

После этого Tailscale покажет HTTPS URL внутри tailnet. По нему можно открыть:

```text
/health
/api/status
/docs
/api/questions/sets
```

Это не Tailscale Funnel. Доступ получают только устройства и пользователи, которым разрешен доступ в tailnet.

## Frontend CORS

Gateway в локальном режиме разрешает:

- `http://localhost:3000`
- `http://127.0.0.1:3000`
- `http://100.x.x.x:<port>` для Tailscale IP
- `https://*.ts.net` для Tailscale Serve/MagicDNS

Эти настройки задаются через:

```text
CLIENT_ORIGINS=http://localhost:3000,http://127.0.0.1:3000
CLIENT_ORIGIN_REGEX=^https?://(localhost|127\.0\.0\.1|100\.\d{1,3}\.\d{1,3}\.\d{1,3})(:\d+)?$|^https://[a-zA-Z0-9.-]+\.ts\.net$
```

## Что Давать Тестеру

Если тестируют только backend:

```text
http://100.79.254.18:4000/docs
```

Если тестируют frontend, frontend должен обращаться к gateway по Tailscale URL или Tailscale IP, а не к `localhost`, потому что `localhost` у тестера указывает на его компьютер.
