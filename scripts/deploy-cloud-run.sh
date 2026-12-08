#!/usr/bin/env bash
set -euo pipefail

# Run from the project root in Google Cloud Shell. Nothing installs on Windows.
# Cloud Run, Cloud Build and Artifact Registry have separate usage/billing rules.
project_id="${1:-}"
region="${2:-us-central1}"
if [[ -z "$project_id" ]]; then
  echo 'Usage: bash scripts/deploy-cloud-run.sh YOUR_PROJECT_ID [region]'
  exit 1
fi
if [[ ! -f package.json || ! -f Dockerfile ]]; then
  echo 'Run this script from the rescue-swarm project folder.'
  exit 1
fi
gcloud config set project "$project_id"
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com
gcloud run deploy rescue-swarm \
  --project "$project_id" \
  --source . \
  --region "$region" \
  --allow-unauthenticated \
  --port 8080 \
  --cpu 1 \
  --memory 512Mi \
  --min 0 \
  --max 1 \
  --max-instances 1 \
  --cpu-throttling \
  --no-cpu-boost \
  --concurrency 40 \
  --timeout 60 \
  --set-env-vars NODE_ENV=production,ENABLE_GEMINI=false
gcloud run services describe rescue-swarm \
  --project "$project_id" \
  --region "$region" \
  --format='value(status.url)'
