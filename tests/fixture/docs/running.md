# Running HomeSM

The public stand-in of `docs/running.md` of the HomeSM repository. It holds
every heading and code block that the site's pages take from that file, in
the same shapes, so the site can be built and checked without it. Build with
`sh build.sh` into `out/`.

## On a machine

The two code blocks the check's test pages take.

```bash
first command
```

```bash
second command
```

## What is installed

| Machine | Package | Address | Data folder |
|---|---|---|---|
| SMHUB | `homesm_<version>-1_riscv64.ipk` | `http://<hub>:8090/` | `/opt/homesm/data` |
| Linux PC or server (x86-64, ARM 64-bit) | `homesm-<version>-linux-<arch>.tar.gz` | `http://<machine>:8080/` | `/var/lib/homesm` with the systemd unit |
| Docker, x86-64 and ARM 64-bit | the image `ghcr.io/homesm/homesm` | `http://<machine>:8080/` | the volume `/data` |
| Windows PC (a test build) | `homesm-<version>-windows-x86_64.zip` | `http://localhost:8080/` | `data` next to `homesm.exe` |
| Mac, Apple silicon or Intel (a test build) | `homesm-<version>-macos-<arch>.tar.gz` | `http://localhost:8080/` | `data` next to `homesm` |
| Android (a test build) | `homesm-server-<version>-android.apk` | `http://<tablet>:8080/` | the app's own folder |

## On an SMHUB

In one step, as root on the hub:

```bash
wget -qO- https://<server>/<folder>/install.sh | sudo sh
```

By hand, the same package:

```bash
opkg install homesm_0.1.0-1_riscv64.ipk
```

The data folder is `/opt/homesm/data`, and HomeSM answers on port 8090.

## On a Linux machine

```bash
tar -xzf homesm-0.1.0-linux-x86_64.tar.gz -C /opt && mv /opt/homesm-0.1.0-linux-x86_64 /opt/homesm
```

```bash
useradd --system --home /var/lib/homesm --shell /usr/sbin/nologin --groups dialout homesm
```

```bash
cp /opt/homesm/homesm.service /opt/homesm/homesm-phones.service /etc/systemd/system/
systemctl enable --now homesm-phones homesm
```

The unit keeps the data in `/var/lib/homesm` and answers on port 8080.
Without systemd, run `/opt/homesm/homesm core --data <folder>`.

## On a Windows PC

Unpack the zip and double-click `homesm.exe`: its icon appears next to the
clock, and the browser opens `http://localhost:8080/`. When another program
holds port 8080, this starts it on another port:

```powershell
.\homesm.exe --tray --browser --listen 127.0.0.1:8085
```

## In Docker

```bash
docker run -d --name homesm --restart unless-stopped -p 8080:8080 -v homesm-data:/data <image>
```

```bash
docker rm -f homesm && docker run -d --name homesm --restart unless-stopped -p 8080:8080 -v homesm-data:/data <newer image>
```

## A tablet on the wall

Open **Settings › This browser › Wall panel**, or the address
`http://<the machine>:8080/?panel`.
