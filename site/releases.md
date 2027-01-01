# Release notes

What is new in each version of HomeSM, the program people install at home,
and in the programs that run on HomeSM Remote Link's own servers.

## HomeSM

A home shows what is new in the version it offers under Settings › Updates.

### 1.0.0

The first version of HomeSM.

- The release is built for Linux on x86-64, ARM 64-bit, ARM 32-bit and
  RISC-V, for the SMHUB, for Windows, for macOS and for Android, and as a
  container image for x86-64 and ARM 64-bit.
- HomeSM looks for a new version 24 hours after its last look and tells its
  administrators when there is one: what is new, how much it downloads and
  about how long it takes. Nothing is installed until an administrator presses
  Update. HomeSM then downloads the release from its own repository on GitHub,
  checks its SHA-512 checksum, backs up the home and restarts into the new
  version.
- This is the same on Linux, in Docker, on an SMHUB, on Windows and on a Mac.
  On Android the button downloads the new app, and Android asks before it
  installs it.

## HomeSM Remote Link servers

Each of these servers fetches the new versions of its programs from the
service's own host and installs them by itself. The live demo's server runs
HomeSM itself, and its notes are those of that version of HomeSM.

### homesm-relay 0.1.0

The first version of the relay of remote access. It stands at the addresses
of the homes of its group under `myhome-sm.com` and passes each visitor's
connection to the home it asks for, through a tunnel that home keeps open.
Encryption ends in the home: the relay reads only the unencrypted start of a
connection, to learn which home it is for, and holds no key for a home's
name.

### homesm-fetch 0.1.0

The first version of the program that keeps the programs of a server up to
date. A timer starts it; each run reads the server's channel file from the
service's own host over HTTPS and installs a newer release when the channel
offers one, never an older one: of the program the server runs, or of
homesm-fetch itself. It takes a file only from that host and checks its
SHA-512 checksum before it installs it.
