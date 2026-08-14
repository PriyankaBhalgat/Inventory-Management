#!/usr/bin/env bash
set -e

echo "Creating IMS database role and database..."
sudo -u postgres psql <<'SQL'
CREATE ROLE ims WITH LOGIN PASSWORD 'ims_dev_password_2026';
CREATE DATABASE ims_db OWNER ims;
SQL

echo "Done. Database 'ims_db' created with user 'ims'."
echo "Next: run  npm run db:setup  inside apps/api to create tables and seed data."