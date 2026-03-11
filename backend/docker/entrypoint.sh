#!/bin/sh
set -eu

echo "Waiting for PostgreSQL at ${DATABASE_URL}"
until pg_isready -d "${DATABASE_URL}" >/dev/null 2>&1; do
  sleep 2
done

echo "Applying database schema"
psql "${DATABASE_URL}" -f /app/db/schema.sql

echo "Waiting for Temporal at ${TEMPORAL_ADDRESS}"
host="$(printf '%s' "${TEMPORAL_ADDRESS}" | cut -d: -f1)"
port="$(printf '%s' "${TEMPORAL_ADDRESS}" | cut -d: -f2)"
until node -e "const net=require('net');const socket=net.connect({host:'${host}',port:Number('${port}')},()=>{socket.end();process.exit(0)});socket.on('error',()=>process.exit(1));" >/dev/null 2>&1; do
  sleep 2
done

echo "Starting API and Temporal worker"
npm run dev &
API_PID=$!

npm run worker &
WORKER_PID=$!

trap 'kill $API_PID $WORKER_PID' INT TERM

wait $API_PID $WORKER_PID
