# Deployment Guide

This guide walks you through deploying the application on an AWS EC2 instance using Docker and Caddy (which handles HTTPS automatically), and automating future deployments via GitHub Actions.

## Prerequisites

- AWS account with an EC2 instance (Ubuntu recommended)
- A domain name with an A record pointing to your EC2 public IP
- DNS fully propagated before starting — check with [dnschecker.org](https://dnschecker.org)

---

## Step 0: Build & Push Docker Images

> **You only need this for the first deploy or to publish by hand.** Once Step 6 is
> set up, every push to `main` builds and pushes both images for you.

> **Run these from the repository ROOT, not from inside `frontend/` or `backend/`.**
> Both images build from the workspace root so they share the single root
> `pnpm-lock.yaml`. The build context is the final `.`, and `-f` points at the
> service's Dockerfile. (`cd frontend && docker build .` will NOT work anymore —
> the context must be the repo root.)

If you're building on Mac (Apple Silicon), you need to target Linux AMD64 explicitly.

```bash
# From the repo root:

# Frontend
docker buildx build --platform linux/amd64 -t ishnoopy/fit-check-frontend:latest -f frontend/Dockerfile --push .

# Backend
docker buildx build --platform linux/amd64 -t ishnoopy/fit-check-backend:latest -f backend/Dockerfile --push .

# Verify
docker buildx imagetools inspect ishnoopy/fit-check-frontend:latest
docker buildx imagetools inspect ishnoopy/fit-check-backend:latest
```

Or build and push both at once:

```bash
sh scripts/build-and-push.sh
```

---

## Step 1: Setup EC2 Instance

### 1.1 Configure Security Group Inbound Rules

| Port | Protocol | Purpose |
|------|----------|---------|
| 22   | TCP      | SSH     |
| 80   | TCP      | HTTP (required for SSL challenge) |
| 443  | TCP      | HTTPS   |

### 1.2 Install Docker

SSH into your instance and run:

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y apt-transport-https ca-certificates curl software-properties-common

curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /usr/share/keyrings/docker-archive-keyring.gpg
echo "deb [arch=$(dpkg --print-architecture) signed-by=/usr/share/keyrings/docker-archive-keyring.gpg] https://download.docker.com/linux/ubuntu $(lsb_release -cs) stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null

sudo apt update
sudo apt install -y docker-ce docker-ce-cli containerd.io

DOCKER_COMPOSE_VERSION=$(curl -s https://api.github.com/repos/docker/compose/releases/latest | grep -Po '"tag_name": "\K.*?(?=")')
sudo curl -L "https://github.com/docker/compose/releases/download/$DOCKER_COMPOSE_VERSION/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose

sudo systemctl enable docker
sudo systemctl start docker
sudo usermod -aG docker $USER
newgrp docker
```

Log out and back in for group permissions to take effect.

---

## Step 2: Whitelist VPS IP in MongoDB Atlas

1. Go to [MongoDB Atlas](https://cloud.mongodb.com) and open your project
2. Navigate to **Security > Network Access**
3. Click **Add IP Address**
4. Enter your EC2 public IP address
5. Click **Confirm**

Without this, the backend will fail to connect to the database.

---

## Step 3: Configure DNS

In your domain provider (e.g. Namecheap), add an A record:

- **Host:** `@` or your subdomain
- **Value:** EC2 public IPv4 address
- **TTL:** Automatic

Wait for DNS to propagate before proceeding.

---

## Step 4: Setup Application Files on the Server

```bash
mkdir -p ~/app/fit-check && cd ~/app/fit-check
```

Create the three required files:

```bash
nano .env
```
Copy `deployed/env.template` and fill in all values. Every variable the compose file lists must have a value: the backend refuses to start on an empty one.

```bash
nano docker-compose.yml
```
Copy the contents of `deployed/docker-compose.yml`.

```bash
nano Caddyfile
```
Copy the contents of `deployed/Caddyfile`.

---

## Step 5: Deploy

Before starting, confirm your domain is fully propagated — check with [dnschecker.org](https://dnschecker.org). Caddy requests an SSL certificate on first start and will fail if the domain doesn't resolve to your server yet.

```bash
docker compose up -d
```

Caddy will automatically obtain and configure a Let's Encrypt SSL certificate on first start. No manual SSL setup needed.

To check logs:
```bash
docker compose logs -f caddy
```

---

## Step 6: Automated Deployment with GitHub Actions

The workflow in `.github/workflows/ci.yml` runs on every push to `main` and on every pull request.

1. **Checks** (pushes and pull requests): backend type check and tests, frontend lint and type check.
2. **Build and push** (push to `main` only, after the checks pass): both images, built from the repo root, tagged `latest` and with the commit SHA.
3. **Deploy** (after both images are pushed): copies `deployed/docker-compose.yml` to `~/app/fit-check/` on the server, pulls, restarts, then checks `/api/health` and the home page.

A pull request never builds images or deploys.

Add these secrets in **GitHub > Settings > Secrets and variables > Actions**:

| Secret | Value |
|--------|-------|
| `DOCKER_USERNAME` | Docker Hub username |
| `DOCKER_PASSWORD` | Docker Hub password or access token |
| `EC2_HOST` | EC2 public IP or DNS |
| `EC2_USERNAME` | SSH username (e.g. `ec2-user`) |
| `EC2_KEY` | Contents of your `.pem` private key file |

And this variable, under the **Variables** tab:

| Variable | Value |
|----------|-------|
| `DOMAIN` | The site's domain, without `https://`; used by the health checks |

To roll back, set the image tags in `deployed/docker-compose.yml` on the server to an earlier commit SHA and run `docker compose up -d`.

---

## Troubleshooting

```bash
# View all logs
docker compose logs -f

# Restart all services
docker compose restart

# Check Caddy specifically
docker compose logs caddy
```
