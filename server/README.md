# AI Teacher speech helper

A small listening service for the AI Teacher page, for iPhone and iPad.
The page records the child's short answer, sends it here, and gets the words back.
It uses the free, open-source Whisper model. Nothing is paid for and no recording is saved.

## What it is allowed to use

| | |
|---|---|
| Processor | at most 1.5 of the 4 cores, and always last in line behind everything else |
| Memory | about 300 MB while working (hard limit 1 GB); about 120 MB while resting |
| Awake | 4 pm to 4 am India time on market days; all day Saturday, Sunday and on the dates in `config/holidays.txt` |
| Resting | 4 am to 4 pm on market days. It answers "resting" and does no speech work. The model is taken out of memory |
| Who can use it | only a device that has the secret key |
| What it accepts | one recording at a time, 10 seconds at most, 30 a minute at most |

## Install

On the server, as the user who normally runs Docker:

    curl -fsSL https://raw.githubusercontent.com/reddyamith/ai-teacher/main/server/install.sh | bash

The installer checks the server first and stops without changing anything if Docker is missing,
memory is short, or the market is open (it asks before building in market hours).
At the end it prints two things to do: add the web address in Cloudflare, and open a set-up link on the iPhone.

### On a server without Docker

Run this as root instead. It installs no system packages: it makes a private Python folder in
`/opt/ai-teacher-speech` and one capped systemd service called `ai-teacher-speech`, with the same limits.

    curl -fsSL https://raw.githubusercontent.com/reddyamith/ai-teacher/main/server/install-service.sh | bash

In that case the settings are in `/opt/ai-teacher-speech/config/`, you stop and start it with
`systemctl stop ai-teacher-speech` and `systemctl start ai-teacher-speech`, and you remove it with
`bash /opt/ai-teacher-speech/uninstall-service.sh`.

## Day to day (Docker install)

| To do this | Do this |
|---|---|
| Change the hours | edit `~/ai-teacher-speech/config/settings.txt` (picked up within a minute) |
| Add a market holiday | add a line like `2027-01-26` to `~/ai-teacher-speech/config/holidays.txt` |
| See if it is awake | open `https://speech.getdelegra.com/status` |
| Stop it for now | `cd ~/ai-teacher-speech && docker compose stop` |
| Start it again | `cd ~/ai-teacher-speech && docker compose start` |
| See what it is using | `docker stats ai-teacher-speech --no-stream` |
| Remove it completely | `bash ~/ai-teacher-speech/uninstall.sh` |
| Change the key | delete `config/secret.key`, run the installer again, open the new set-up link on the phone |

## Files

- `app.py` the service, `schedule.py` the awake/resting rule
- `Dockerfile`, `docker-compose.yml` the container and its limits
- `config/settings.txt`, `config/holidays.txt` yours to edit; `config/secret.key` made by the installer
- `install.sh`, `uninstall.sh`
