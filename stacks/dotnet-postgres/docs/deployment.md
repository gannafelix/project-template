# Deployment (stack dotnet-postgres)

> The server and PostgreSQL run with Docker Compose on an Ubuntu server, behind Caddy, which handles HTTPS. Template files:
> `Dockerfile`, `docker-compose.yml`, `deploy/Caddyfile`, `.env.example`. The Windows app is released separately (section 6).

## 1. Principles

1. **The server and database listen only on `127.0.0.1`.** Only Caddy opens ports 80/443 to the Internet.
2. **Run as a non-root user** (the `app` user of the .NET image).
3. **Limit RAM and CPU** so that one memory leak does not hang the whole machine.
4. **Data lives outside the container** (volume `db-data`): rebuilding does not lose it, and it can be backed up.
5. **Have a test environment** identical to production before deploying to production.

## 2. Prepare the Ubuntu server (once)

```bash
sudo apt-get update && sudo apt-get install -y docker.io docker-compose-v2 caddy
sudo usermod -aG docker <deploy-user>
sudo ufw allow 22,80,443/tcp && sudo ufw enable
```

- The domain's DNS points to the server before Caddy is turned on.
- Docker opens the firewall by itself for ports mapped to `0.0.0.0`: that is why every `ports` entry in Compose says `127.0.0.1:`.

## 3. Deploy

```bash
git clone <repo> && cd <repo>
cp .env.example .env && chmod 600 .env   # set long, random POSTGRES_PASSWORD and APP_DB_PASSWORD (openssl rand -hex 32)
bash deploy/deploy.sh                    # check .env → build → migrate → replace the server; prints "done" when /health/ready is OK
sudo cp deploy/Caddyfile /etc/caddy/Caddyfile   # change the domain
sudo systemctl reload caddy
```

- **Update: `git pull && bash deploy/deploy.sh`.** Order:
  1. Check the two passwords in `.env`: present, at least 32 characters, hex digits only, not the example value. The values are not printed.
  2. Build the image while the old server keeps running.
  3. `migrate` as the database owner: apply migrations, create or update the server's login.
  4. Replace the server, wait for `/health/ready`.

  If something fails before step 4, the old server keeps running. But the database is shared: migrations already applied stay applied, so migrations must be compatible with the old code (add first, remove in a later release).

- The server checks the schema itself at startup: if the database is missing a migration (`migrate` was skipped), the server stops with a message to run `deploy/deploy.sh`. If the database cannot be reached yet, the server still runs and `/health/ready` returns 503. The image's `HEALTHCHECK` calls `/health/ready`, so `docker compose ps` reports `unhealthy` when the server cannot reach the database.
- **Two database users:** the database owner is used only for PostgreSQL, the `migrate` container and backups. The server connects as `<slug>_app`: not a superuser, owns no tables, reads and writes the business tables, cannot change the schema. Append-only tables (for example an audit log): add `REVOKE UPDATE, DELETE, TRUNCATE` for that table in `src/Server/Data/MigrateCommand.cs`.
- Change the server's password: edit `APP_DB_PASSWORD` in `.env`, then `bash deploy/deploy.sh` (`migrate` sets the password again, the server restarts with the new one). For a few seconds between the two steps, `/health/ready` may return 503.
- Passwords use hex digits only (`openssl rand -hex 32`): `;` breaks the connection string, and Compose reads `$` as a variable.
- **Do not use `docker compose up -d --build` directly to update:** it replaces the server before knowing whether `migrate` succeeded. Do not use `--no-deps server` by hand: it skips `migrate` (the server will refuse to run on a database that is missing a migration).
- Dev machine: `docker compose up -d db` needs only `POSTGRES_PASSWORD`; the server runs with `dotnet run --project src/Server` (http://localhost:5080, from `launchSettings.json`; Windows often reserves port 5000), with one user and migrations at startup (`Database:MigrateOnStartup` defaults to `true`).
- View logs: `docker compose logs -f server`.
- **Two-stage `Dockerfile`:** the build stage uses `dotnet/sdk:10.0` and restores first from the `.csproj`/`.props` files so Docker caches the package layer, then copies the code and runs `dotnet publish`. The run stage uses `dotnet/aspnet:10.0`, adds `curl` for `HEALTHCHECK`, and runs as `$APP_UID`.

| Compose key         | Value                                                     | Why                                                                       |
| ------------------- | --------------------------------------------------------- | ------------------------------------------------------------------------- |
| `ports`             | `127.0.0.1:8080:8080`                                     | Not exposed to the Internet; Caddy forwards to it                         |
| `depends_on`        | `migrate` done; `migrate` waits for `db: service_healthy` | The server starts only when migrations have finished and its login exists |
| `env_file`          | `.env`                                                    | Secrets are not in the image or the repo                                  |
| `volumes`           | `db-data`                                                 | Data survives every rebuild                                               |
| `mem_limit`, `cpus` | `512m`, `1.0`                                             | Keeps a broken process from taking the whole machine                      |
| `restart`           | `unless-stopped`                                          | Starts again after an error or a machine reboot                           |

## 4. Test environment

- Prefer a separate machine: nothing in `docker-compose.yml` has to change. Update it with `deploy/deploy.sh` like production.
- On the same server, use a separate folder and a separate subdomain in the Caddyfile. The two copies collide unless you also change, in the test folder:
  - `COMPOSE_PROJECT_NAME=<name>-test` in `.env` (its own containers and data volume; `deploy/deploy.sh` picks it up).
  - The host ports in `docker-compose.yml`: for example `127.0.0.1:5433:5432` and `127.0.0.1:8081:8080`.
  - The subnet and gateway in `docker-compose.yml`, together with `ForwardedHeaders__KnownProxies`.
  - The image name of `migrate` and `server`, otherwise a test build replaces the image production uses.
- Test data is not real customer data.

## 5. Backup

```bash
docker compose exec -T db pg_dump -U <user> -Fc <database> > backup-$(date +%F).dump
```

- Run on a schedule (cron or a systemd timer), delete old copies past the set number of days.
- Copy the backup **off the server**. A copy on the same disk does not help when the machine is lost.
- Test the restore periodically: `pg_restore` into a temporary database, run the server against it, call `/health/ready` and a few read APIs.

## 6. Windows app

- Release: `dotnet publish src/Desktop -c Release -r win-x64 --self-contained` (users' machines do not need .NET installed).
- Set the server address through the app's configuration; do not hard-code the domain.
- Updating many machines: choose one way (shared folder, Intune, MSIX) and write an ADR.

## 7. Deploy checklist

- [ ] `commands.check` is green, CI is green, it has run in the test environment.
- [ ] Is the new migration backward compatible with the running version (expand → contract)?
- [ ] Was the DB backed up before a deploy that has migrations?
- [ ] Have new environment variables been added to `.env` on the server (and `.env.example` in the repo)?
- [ ] After the deploy: `curl https://<domain>/health/ready` returns 200, the log has no errors.
