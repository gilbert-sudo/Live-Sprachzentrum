# Live-Sprachzentrum — Production Architecture & Step-by-Step Deployment Guide ($0/mo)

> **Project Email Owner:** `livesprachzentrum2@gmail.com`  
> **Domain:** `livesprachzentrum.com` (registered at Tranokala `client.tranokala.pro`, ID `#3504`)  
> **GitHub Repository:** `https://github.com/gilbert-sudo/Live-Sprachzentrum.git` *(your only attachment to this project)*

---

## 1. Production Architecture Overview

| Component | Live URL | Platform | Account Owner | Role & Routing |
| :--- | :--- | :--- | :--- | :--- |
| **Domain Registrar** | `livesprachzentrum.com` | **Tranokala** (`client.tranokala.pro`) | `livesprachzentrum2@gmail.com` (Loïsa Rakotomalala) | Domain registration & Nameserver delegation to Cloudflare |
| **Authoritative DNS** | `livesprachzentrum.com` | **Cloudflare Free DNS** | `livesprachzentrum2@gmail.com` (`d14965ff0b8a779c7793ba89b27d99d4`) | DNS records (`A @`, `CNAME www`, `A api`, `A meet` — all **Grey Cloud / DNS only**) |
| **Root Domain** | `https://livesprachzentrum.com` | **Vercel** (`livesprachzentrum2-7274`) | `livesprachzentrum2@gmail.com` | `308 Permanent Redirect` → `https://www.livesprachzentrum.com` |
| **Frontend Web App** (`frontend/`) | `https://www.livesprachzentrum.com` | **Vercel** (`livesprachzentrum2-7274`) | `livesprachzentrum2@gmail.com` | React SPA (`frontend/`), SPA routing via `frontend/vercel.json` |
| **Backend API + Socket.io** (`backend/`) | `https://api.livesprachzentrum.com` | **Oracle Cloud Always Free VM** | `livesprachzentrum2@gmail.com` | Docker Compose: Node.js/Express + Socket.io (`:5001`) behind Caddy 2 automatic Let's Encrypt HTTPS (`:80/:443`) |
| **Self-Hosted Jitsi Video Server** | `https://meet.livesprachzentrum.com` | **Oracle Cloud Always Free VM** | `livesprachzentrum2@gmail.com` | Official `docker-jitsi-meet` (`web`, `prosody`, `jicofo`, `jvb` on UDP `10000`) behind Caddy HTTPS + HS256 JWT auth |
| **Database** | MongoDB Atlas (or Docker MongoDB) | **MongoDB Atlas Free M0** | `livesprachzentrum2@gmail.com` | Stores users, students, classrooms, homeworks, library items, and level test results |
| **Media Storage** | Cloudinary + UploadThing | **Cloudinary & UploadThing** | `livesprachzentrum2@gmail.com` | Avatars & library assets (PDFs, audio, video) + Oracle VM `/app/uploads` persistent fallback |

---

## 2. Personal Account Decoupling Checklist

All personal credentials previously used during development are removed and replaced with accounts under **`livesprachzentrum2@gmail.com`**:

- [x] **8x8 JaaS (`vpaas-magic-cookie-9c8d3d139d304e2ab96e890e756b9a0a` & `backend/Key 29_07_2026 21_18_37.pk/.pub`)** → Removed from Git and codebase; replaced by **self-hosted Jitsi Meet (`meet.livesprachzentrum.com`)** using HS256 JWT tokens signed with `JITSI_APP_SECRET`.
- [ ] **MongoDB Atlas (`mikamickswonder_db_user@cluster0.fjjzp1r.mongodb.net`)** → Replace `MONGO_URI` with new `livesprachzentrum2@gmail.com` MongoDB Atlas cluster (and run `node scripts/migrateAccountData.js` to copy existing data).
- [ ] **Cloudinary (`dsijucofa`)** → Replace `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` with new `livesprachzentrum2@gmail.com` Cloudinary account.
- [ ] **UploadThing (`rpg26qrcb4`)** → Replace `UPLOADTHING_APP_ID`, `UPLOADTHING_SECRET`, `UPLOADTHING_TOKEN` with new `livesprachzentrum2@gmail.com` UploadThing account.

---

## 3. Step-by-Step Interactive Setup Checklist

We will execute these steps together one by one:

### Step 1 — Cloudflare DNS + Tranokala Nameservers
1. In **Cloudflare** (`livesprachzentrum2@gmail.com`):
   - Click **Add a domain** → enter `livesprachzentrum.com` → choose the **Free** plan.
   - Cloudflare will display **2 assigned nameservers** (e.g., `xxx.ns.cloudflare.com`, `yyy.ns.cloudflare.com`).
2. In **Tranokala** (`client.tranokala.pro/clientarea.php?action=domaindetails&id=3504`):
   - Click **Serveurs DNS** in the left sidebar.
   - Select **Utiliser des serveurs de noms personnalisés** (Custom nameservers).
   - Enter the 2 Cloudflare nameservers and save.
3. Back in **Cloudflare → DNS → Records**, configure:
   - `A` | Name: `@` | Target: `76.76.21.21` (or Vercel's project IP) | Proxy status: **DNS only (Grey Cloud)**
   - `CNAME` | Name: `www` | Target: `cname.vercel-dns.com` (or Vercel's assigned CNAME) | Proxy status: **DNS only (Grey Cloud)**
   - *(Once Oracle VM is created in Step 4)*:
     - `A` | Name: `api` | Target: `<ORACLE_VM_PUBLIC_IP>` | Proxy status: **DNS only (Grey Cloud)**
     - `A` | Name: `meet` | Target: `<ORACLE_VM_PUBLIC_IP>` | Proxy status: **DNS only (Grey Cloud)**

---

### Step 2 — New Data & Media Accounts (`livesprachzentrum2@gmail.com`)
1. **MongoDB Atlas (`cloud.mongodb.com`):**
   - Sign in with Google (`livesprachzentrum2@gmail.com`).
   - Create a **Free M0** cluster (e.g. `Cluster0`, AWS Frankfurt `eu-central-1` or closest region to Oracle VM).
   - Under **Database Access**: create user `livesprachzentrum_db` with a strong password.
   - Under **Network Access**: add `0.0.0.0/0` (Allow access from anywhere, or restrict to the Oracle VM IP once provisioned).
   - Copy the connection string (`mongodb+srv://livesprachzentrum_db:<password>@...`).
2. **Cloudinary (`cloudinary.com`):**
   - Sign up / sign in with `livesprachzentrum2@gmail.com`.
   - Copy `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`.
3. **UploadThing (`uploadthing.com`):**
   - Sign in with `livesprachzentrum2@gmail.com`, create app `live-sprachzentrum`.
   - Copy `UPLOADTHING_APP_ID`, `UPLOADTHING_SECRET`, and `UPLOADTHING_TOKEN`.
4. **Migrate Existing Data from Your Old Accounts:**
   - Run the migration script locally before deleting your personal accounts:
     ```powershell
     cd backend
     $env:OLD_MONGO_URI="mongodb+srv://mikamickswonder_db_user:..."
     $env:NEW_MONGO_URI="mongodb+srv://livesprachzentrum_db:..."
     node scripts/migrateAccountData.js
     ```

---

### Step 3 — Deploy Frontend on Vercel (`livesprachzentrum2-7274`)
1. In **Vercel** (`vercel.com/livesprachzentrum2-7274`):
   - Click **Import Project** → connect GitHub repo `gilbert-sudo/Live-Sprachzentrum` (or grant read access to only this repository).
   - **Framework Preset:** `Create React App`
   - **Root Directory:** `frontend`
   - **Environment Variables:**
     - `REACT_APP_API_URL` = `https://api.livesprachzentrum.com`
     - `REACT_APP_JITSI_DOMAIN` = `meet.livesprachzentrum.com`
     - `GENERATE_SOURCEMAP` = `false`
   - Click **Deploy**.
2. Once deployed, go to **Project Settings → Domains**:
   - Add `livesprachzentrum.com` and `www.livesprachzentrum.com`.
   - Set `www.livesprachzentrum.com` as **Production** and `livesprachzentrum.com` as **308 Permanent Redirect** to `www.livesprachzentrum.com`.
   - Verify the exact `A` and `CNAME` values shown by Vercel match the records in Cloudflare DNS.

---

### Step 4 — Oracle Cloud Always Free VM (`api.livesprachzentrum.com` + `meet.livesprachzentrum.com`)
1. **Create Always Free ARM VM (`oracle.com` under `livesprachzentrum2@gmail.com`):**
   - **Image:** `Canonical Ubuntu 24.04 Minimal aarch64`
   - **Shape:** `VM.Standard.A1.Flex` (**4 OCPUs, 24 GB RAM** — 100% Always Free)
   - **Boot Volume:** `50 GB` (or up to `200 GB` Always Free)
   - Download the **SSH private key** and save it locally.
2. **Open Oracle VCN Ingress Firewall Rules (Security List for Subnet):**
   - Allow **TCP `80`** (`0.0.0.0/0`) — HTTP & Let's Encrypt HTTP-01 verification
   - Allow **TCP `443`** (`0.0.0.0/0`) — HTTPS for `api.livesprachzentrum.com` & `meet.livesprachzentrum.com`
   - Allow **UDP `10000`** (`0.0.0.0/0`) — Jitsi Videobridge (`jvb`) WebRTC video/audio streaming
3. **Add `A` records in Cloudflare DNS (Grey Cloud / DNS only):**
   - `A` `api` → `<ORACLE_VM_PUBLIC_IP>`
   - `A` `meet` → `<ORACLE_VM_PUBLIC_IP>`
4. **Provision the Ubuntu VM via SSH:**
   ```bash
   ssh -i /path/to/oracle-ssh.key ubuntu@<ORACLE_VM_PUBLIC_IP>

   # 1. Open Ubuntu host iptables for TCP 80, 443 and UDP 10000
   sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 80 -j ACCEPT
   sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 443 -j ACCEPT
   sudo iptables -I INPUT 6 -p udp --dport 10000 -j ACCEPT
   sudo netfilter-persistent save

   # 2. Install Docker & Docker Compose plugin
   sudo apt-get update && sudo apt-get install -y ca-certificates curl git
   curl -fsSL https://get.docker.com | sudo sh
   sudo usermod -aG docker ubuntu
   newgrp docker

   # 3. Clone repository
   git clone https://github.com/gilbert-sudo/Live-Sprachzentrum.git ~/live-sprachzentrum
   cd ~/live-sprachzentrum/backend

   # 4. Create production .env from template
   cp .env.example .env
   nano .env
   ```
5. **Start Backend + Caddy + Self-Hosted Jitsi Meet:**
   ```bash
   cd ~/live-sprachzentrum/backend
   docker compose up -d --build
   ```
6. **Verify Live Endpoints:**
   ```bash
   curl -fsS https://api.livesprachzentrum.com/api/health
   curl -I https://meet.livesprachzentrum.com
   ```

---

## 4. Routine Redeploy Commands (Oracle VM)

Whenever code is pushed to GitHub (`main` or `dev`):
```bash
ssh -i /path/to/oracle-ssh.key ubuntu@<ORACLE_VM_PUBLIC_IP>
cd ~/live-sprachzentrum
git pull --ff-only
cd backend
docker compose up -d --build
curl -fsS https://api.livesprachzentrum.com/api/health
```
