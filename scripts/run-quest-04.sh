#!/bin/bash

# ─── PATH (nvm binaries are not on cron's default PATH) ───────────────────────
export PATH="/home/mas-ud/.nvm/versions/node/v24.13.1/bin:$PATH"

# ─── Config ───────────────────────────────────────────────────────────────────
DIR="/home/mas-ud/Downloads/backend-quest"
LOG="$DIR/data/cron.log"
SCRIPT="$DIR/scripts/run-quest-04.sh"
CRON_JOB="*/1 * * * * $SCRIPT"

# ─── Helpers ──────────────────────────────────────────────────────────────────
mkdir -p "$DIR/data"

log() {
  echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1" | tee -a "$LOG"
}

# ─── Ensure this script is executable (required for cron) ─────────────────────
chmod +x "$SCRIPT"

log "===== Starting quest-04 ====="

# ─── Load environment variables ───────────────────────────────────────────────
if [ -f "$DIR/.env" ]; then
  export $(grep -v '^#' "$DIR/.env" | xargs)
  log "Loaded .env"
else
  log "WARNING: .env file not found"
fi

# ─── Install dependencies if missing ──────────────────────────────────────────
if [ ! -d "$DIR/node_modules" ]; then
  log "node_modules missing — running npm install..."
  cd "$DIR" && npm install >> "$LOG" 2>&1
  log "npm install done"
fi

# ─── Register cron job if not already set ─────────────────────────────────────
if ! crontab -l 2>/dev/null | grep -qF "$SCRIPT"; then
  (crontab -l 2>/dev/null; echo "$CRON_JOB") | crontab -
  log "Cron job registered: $CRON_JOB"
else
  log "Cron job already registered"
fi

# ─── Run the scraper ──────────────────────────────────────────────────────────
cd "$DIR"
log "Running scraper..."
npm run quest:04 >> "$LOG" 2>&1
EXIT_CODE=$?

if [ $EXIT_CODE -eq 0 ]; then
  log "Scraper finished successfully"
else
  log "ERROR: Scraper exited with code $EXIT_CODE"
fi

log "===== Done ====="
