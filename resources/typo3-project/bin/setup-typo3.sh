#!/usr/bin/env bash
set -e

IFS= read -r TYPO3_SETUP_ADMIN_PASSWORD
IFS= read -r TYPO3_DB_PASSWORD
export TYPO3_SETUP_ADMIN_PASSWORD TYPO3_DB_PASSWORD

exec vendor/bin/typo3 setup --no-interaction --server-type=apache \
  --driver=mysqli --host="$1" --port="$2" --dbname="$3" --username="$4" \
  --admin-username=admin --project-name=TYPO3 --create-site=no
