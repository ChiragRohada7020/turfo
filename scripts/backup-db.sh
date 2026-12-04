#!/bin/bash
set -e
BACKUP_DIR="/home/ubuntu/backups"
mkdir -p "$BACKUP_DIR"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
PGPASSWORD=postgres pg_dump -h localhost -p 5432 -U postgres -d turf_booking -F c -f "$BACKUP_DIR/turf_booking_$TIMESTAMP.dump"
# Keep only last 7 days
find "$BACKUP_DIR" -name "turf_booking_*.dump" -mtime +7 -delete
echo "Backup created: turf_booking_$TIMESTAMP.dump"
