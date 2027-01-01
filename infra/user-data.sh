#!/bin/bash
set -euo pipefail
ROLE=app   # use "worker" in the worker launch template

apt-get update
apt-get install -y docker.io docker-compose-v2
snap install aws-cli --classic

mkdir -p /opt/cloudops && cd /opt/cloudops
curl -fsSL "https://raw.githubusercontent.com/hanine12/cloudops-manager/main/infra/compose.$ROLE.yml" -o docker-compose.yml

param() {
  /snap/bin/aws ssm get-parameter --region us-east-1 --name "/cloudops/$1" \
    --with-decryption --query Parameter.Value --output text
}

umask 077
DB=$(param DATABASE_URL)
JWT=$(param JWT_SECRET)
URL=$(param FRONTEND_URL)
printf "DATABASE_URL='%s'\nJWT_SECRET='%s'\nFRONTEND_URL='%s'\n" "$DB" "$JWT" "$URL" > .env

docker compose up -d