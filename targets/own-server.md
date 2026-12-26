---
title: "Your Own Server (Rust APIs)"
version: "4.6.0"
updated: "2026-12-26"
tier: 2
---

# Your Own Server

The default host for a Rust API. Docker Compose runs the image of the
[template](../templates/rust-api.md#your-own-server), and
[Cloudflare Tunnel](https://developers.cloudflare.com/tunnel/) publishes it. The facts on this page were read
on 2026-12-26.

```text
browser ──▶ Cloudflare ◀── tunnel ── API ── SQLite file, in a volume
                         (your server opens no port)
```

If nobody can keep a server up to date, start with [Cloudflare Containers](cloudflare-containers.md), and
write down that reason.

## What it costs

| Part                                   | Today          | Limit                                                                                           | After the limit                                           |
| -------------------------------------- | -------------- | ----------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| A machine that you already have        | $0             | Its CPU, memory, and disk                                                                       | A bigger machine, or Containers                           |
| Or a free one, from Oracle Always Free | $0             | 2 Arm cores and 12 GB of memory                                                                 | A paid machine                                            |
| Cloudflare Tunnel                      | $0             | [1,000 tunnels](https://developers.cloudflare.com/cloudflare-one/account-limits/) in an account | Ask Cloudflare for more                                   |
| A domain that uses Cloudflare          | Paid each year | —                                                                                               | —                                                         |
| Your time                              | —              | System updates, backups, and alerts                                                             | [Containers](cloudflare-containers.md), from US$5 a month |

- **The tunnel needs a domain.** A tunnel without one has a temporary address, only for tests.
  [Workers VPC](https://developers.cloudflare.com/workers-vpc/) lets a Worker reach the tunnel without a
  domain, but it is a beta, so it is [under evaluation](../backlog/under-evaluation.md).
- **Oracle may take back a free server that stays idle for 7 days.** Keep the backups somewhere else, and
  write down how to create the server again. It is Arm, so build the image on the server or with
  `--platform linux/arm64`. Our CI tests the `linux/amd64` image only.

## Publish the API

You need Docker with Compose on the server, and a domain on Cloudflare.

1. Make Docker start with the system. Debian and Ubuntu already do it; other systems need the command:

   ```sh
   sudo systemctl enable docker containerd
   ```

2. Clone the repository on the server, and check out the version to publish. In `compose.yaml`, change the
   `name`: two projects with the same name replace each other.
3. In the Cloudflare dashboard, open **Networking > Tunnels** and create a tunnel. Copy its token.
4. On the server, create `tunnel.env` next to `compose.yaml`. Anyone who has the token can run the tunnel, so
   only you may read the file:

   ```sh
   install -m 600 /dev/null tunnel.env
   ```

   Open it in an editor and write `TUNNEL_TOKEN=<token>`. Typed in the terminal, the token would stay in the
   history. Then run `git check-ignore tunnel.env`, which must print the name. If it does not, add `*.env` to
   `.gitignore` and `.dockerignore`.

5. Start the containers:

   ```sh
   docker compose up --detach --build
   ```

6. In the tunnel, add a route of the type **Published application**. Use a hostname such as
   `api.example.com`, and `http://api:8080` as the service.
7. Open `https://api.example.com/health`. Then restart the server, and open it again.

The server needs no open port for the API. The tunnel connects from the inside, to port 7844 of
Cloudflare, with the [post-quantum key exchange](../stack/security.md#post-quantum-key-exchange). Close
every other port in the firewall, except the one that you use to manage the server.

## Keep it running

| Work                  | How                                                                                                                                                                                      |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Deploy**            | `git fetch --tags`, `git checkout <new tag>`, and `docker compose up --detach --build`. The API stops for about a second, because one container replaces the other                       |
| **Go back**           | The same, with the previous tag. That version must still work with the new tables, because a migration is never undone                                                                   |
| **Back up**           | SQLite: `docker compose run --rm --no-deps api backup /data/backups` each day, with [a copy in another place](../templates/rust-sqlite.md#make-a-backup). Restore one before you need it |
| **Get an alert**      | Create a [Tunnel Health Alert](https://developers.cloudflare.com/tunnel/observability/#notifications). It tells you that the server or the tunnel stopped, not that the API has errors   |
| **Update the system** | Turn on the automatic security updates of the system, and choose when it restarts                                                                                                        |
| **Update the tunnel** | Raise the version in `compose.yaml`. Cloudflare supports a version for [one year](https://developers.cloudflare.com/tunnel/downloads/)                                                   |

One server is one point of failure. When a few minutes offline cost more than the plan, move the API to
[Containers](cloudflare-containers.md) and the data to [Postgres](../stack/databases.md). The image is the
same.

## With a React app

The web app stays on Workers static assets, and its Worker sends `/api/*` to the tunnel. See
[React and Rust in one repository](../templates/react-rust.md#deploy).

## What we tested

CI starts the API with `compose.yaml`. With SQLite, it also starts the worker, makes a backup, replaces the
containers, and reads the data again. We have not tested the tunnel with a real account.
