"""Shared project locations and local-service identity; no startup side effects."""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FRONTEND = ROOT / 'frontend'
RUNTIME = ROOT / '.runtime'
BACKUPS = ROOT / 'backups'
SERVICE_ID = 'hitbox-studio'
CONTROL_VERSION = 1
