# Deployment (stack rust-axum)

> One executable on a VPS, behind a reverse proxy that handles HTTPS. Two ways: Docker Compose (recommended) or systemd (no Docker, the lightest). Template files are in `Dockerfile`, `docker-compose.yml`, `deploy/`.

## 1. Principles

1. **The application listens only on `127.0.0.1`.** Only the reverse proxy (Caddy) opens ports 80/443 to the Internet.
2. **Runs as a non-root user** that can write only to the data folder.
3. **Limit RAM and CPU** so a memory leak does not hang the whole VPS.
4. **Data lives outside the container/code folder**: it survives rebuilds and can be backed up.
5. **Graceful shutdown:** on SIGTERM, wait for running requests to finish, then close the DB.

## 2. Docker Compose

```bash
git clone <repo> && cd <repo>
cp .env.example .env        # change CORS_ORIGINS to the real domain, LOG_FORMAT=json
docker compose up -d --build
curl http://127.0.0.1:8080/health
```

- **Two-stage `Dockerfile`:** the build stage uses `rust:1-slim` and builds the dependencies first with an empty `main.rs` so Docker caches the dependency layer, then copies `src/` and `migrations/`. The run stage uses `debian:stable-slim`, contains only the executable, `ca-certificates` and `curl` (for the healthcheck), and runs as the system user `app`.
- `HEALTHCHECK` calls `/health` every 30 seconds.
- **`docker-compose.yml`:**

| Key                 | Value in the template | Why                                                                                                                 |
| ------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `ports`             | `127.0.0.1:8080:8080` | The port is open only on the host, not to the Internet (Docker opens the firewall itself if `127.0.0.1` is dropped) |
| `environment.HOST`  | `0.0.0.0`             | Inside the container it must listen on all interfaces for the mapped port to reach it                               |
| `env_file`          | `.env`                | Secrets and configuration, not in the image                                                                         |
| `volumes`           | `./data:/app/data`    | The SQLite file is on the host and survives every rebuild                                                           |
| `mem_limit`, `cpus` | `256m`, `1.0`         | Stops a broken process from taking the whole VPS                                                                    |
| `restart`           | `unless-stopped`      | Restarts automatically after an error or a machine reboot                                                           |

- Update: `git pull && docker compose up -d --build`. Migrations run when the server starts.
- `.dockerignore` excludes `target`, `data`, `.env`, `.git`: builds are faster and secrets do not get into the image.

## 3. systemd (no Docker)

1. Build the release on a Linux machine with the same architecture as the VPS (or on the VPS itself): `cargo build --release --locked`.
2. Create a system user, copy `target/release/<app>` into `/opt/<app>/`, create `/opt/<app>/.env` (mode `600`, owned by that user) and the folder `/opt/<app>/data`.
3. `sudo cp deploy/<app>.service /etc/systemd/system/ && sudo systemctl daemon-reload && sudo systemctl enable --now <app>`.

Important lines in the service file:

| Line                                                                   | Why                                                                                          |
| ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `User=`, `Group=`                                                      | Does not run as root                                                                         |
| `EnvironmentFile=/opt/<app>/.env`                                      | Environment variables and secrets                                                            |
| `Restart=on-failure`, `RestartSec=3`                                   | Restarts automatically when the process dies (a handler panic does not: it only returns 500) |
| `NoNewPrivileges`, `ProtectSystem=strict`, `ProtectHome`, `PrivateTmp` | Narrow the process's privileges                                                              |
| `ReadWritePaths=/opt/<app>/data`                                       | Can write only to the data folder                                                            |
| `MemoryMax=256M`                                                       | RAM limit                                                                                    |

- View logs: `journalctl -u <app> -f`.

## 4. HTTPS with Caddy

`deploy/Caddyfile`:

```
api.example.com {
	encode zstd gzip
	header {
		Strict-Transport-Security "max-age=31536000; includeSubDomains"
		-Server
	}
	reverse_proxy 127.0.0.1:8080
}
```

- Caddy obtains and renews Let's Encrypt certificates automatically. The domain's DNS must point to the VPS and ports 80 and 443 must be open before starting Caddy.
- Nginx can be used instead; you then manage certificates yourself (certbot).
- Firewall (for example `ufw`): open only 22, 80, 443.

## 5. Production environment variables

- `HOST=127.0.0.1` (systemd) or `0.0.0.0` inside the container (Compose already sets it).
- `CORS_ORIGINS`: only the website's real domains, with `https://`, without a trailing `/`.
- `LOG_FORMAT=json` to log one line per event, easy to filter.
- `RUST_LOG=<crate>=info,tower_http=info`. Do not leave `debug` on in production.

## 6. Backup

- Use `sqlite3 ... ".backup '...'"` or `VACUUM INTO`; **do not** copy the `.db` file directly (`database-standards.md` section 7).
- Run on a schedule (cron or a systemd timer), name files by date, delete old copies past the set number of days.
- Copy the backups **off the VPS** (object storage, another machine). A copy on the same disk does not help when the VPS is lost.
- Test the restore periodically: copy a backup to your machine, run the server with `DATABASE_URL` pointing to it, call `/health` and a few read APIs.

## 7. Deploy checklist

- [ ] `commands.check` is green, CI is green.
- [ ] Are new migrations backward compatible with the running version (expand → contract)?
- [ ] Was the DB backed up before a deploy that has migrations?
- [ ] Were new environment variables added to `.env` on the VPS (and to `.env.example` in the repo)?
- [ ] After the deploy: `curl https://<domain>/health` returns 200, no errors in the log.
