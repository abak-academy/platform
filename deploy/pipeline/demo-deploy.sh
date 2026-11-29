#!/usr/bin/env bash
# Demo stack on Cloud Run (api + worker + web) over the snapshot DB on vm-demo.
#   ./demo-deploy.sh secrets          create/refresh demo-config + demo-secrets in Secret Manager
#   TAG=<sha> ./demo-deploy.sh deploy deploy api, worker, web (images from the pipeline's workflow_dispatch)
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../.."

PROJECT="${PROJECT:-abak-academy-platform}"
REGION="${REGION:-asia-southeast2}"
REGISTRY="${REGION}-docker.pkg.dev/${PROJECT}/app"
VM="${VM:-vm-demo}"; VM_ZONE="${VM_ZONE:-asia-southeast2-b}"
SUBNET="${SUBNET:-abak-platform-asia-southeast2}"; NETWORK="${NETWORK:-abak-platform-vpc}"
# Not app-server/db-server: those tags open prod's firewall rules to this traffic.
NET_TAGS="demo-run"
# api/worker read config/env/<APP_ENV>/{config,secrets}.yaml; two secrets cannot share one mount dir, so copy both in.
START='mkdir -p /app/config/env/demo && cp /cfg/config.yaml /sec/secrets.yaml /app/config/env/demo/ && exec'

# Project-level and conditioned to demo-* secrets: secret-level setIamPolicy is not available to the deploy account.
grant_runtime_access() {
  local num; num="$(gcloud projects describe "$PROJECT" --format='value(projectNumber)')"
  gcloud projects add-iam-policy-binding "$PROJECT" --role roles/secretmanager.secretAccessor \
    --member "serviceAccount:${num}-compute@developer.gserviceaccount.com" \
    --condition="title=demo-secrets-only,description=Read demo-* secrets only,expression=resource.name.startsWith(\"projects/${num}/secrets/demo-\")" >/dev/null
}

secrets() {
  local tmp; tmp="$(mktemp -d)"; trap "rm -rf '$tmp'" EXIT; umask 077
  local env_file
  env_file="$(gcloud compute ssh "$VM" --zone "$VM_ZONE" --tunnel-through-iap --quiet --project "$PROJECT" --command 'sudo cat /opt/demo/.env' 2>/dev/null)"
  local pg redis; pg="$(sed -n 's/^PG_PASSWORD=//p' <<<"$env_file")"; redis="$(sed -n 's/^REDIS_PASSWORD=//p' <<<"$env_file")"
  [ -n "$pg" ] && [ -n "$redis" ] || { echo "could not read passwords from $VM" >&2; exit 1; }
  # demo-gcs-hmac holds "<access id>\n<secret>" for the abak-demo-run service account (bucket abak-demo-media only).
  local hmac access_key secret_key
  hmac="$(gcloud secrets versions access latest --secret demo-gcs-hmac --project "$PROJECT")"
  access_key="$(sed -n 1p <<<"$hmac")"; secret_key="$(sed -n 2p <<<"$hmac")"
  local vm_ip; vm_ip="$(gcloud compute instances describe "$VM" --zone "$VM_ZONE" --project "$PROJECT" --format='value(networkInterfaces[0].networkIP)')"
  cat > "$tmp/secrets.yaml" <<YAML
database_url: "postgres://abak:${pg}@${vm_ip}:5432/abak_academy?sslmode=disable"
migration_database_url: ""
jwt_secret: "$(openssl rand -hex 32)"
config_encryption_key: "$(openssl rand -hex 32)"
otp_secret: "$(openssl rand -hex 16)"
object_storage_access_key: "${access_key}"
object_storage_secret_key: "${secret_key}"
redis_password: "${redis}"
midtrans_server_key: ""
midtrans_client_key: ""
biteship_api_key: ""
smtp_host: ""
YAML
  for pair in "demo-config:deploy/demo/config.yaml" "demo-secrets:$tmp/secrets.yaml"; do
    local name="${pair%%:*}" file="${pair#*:}"
    gcloud secrets describe "$name" --project "$PROJECT" >/dev/null 2>&1 || gcloud secrets create "$name" --project "$PROJECT" --replication-policy=automatic
    gcloud secrets versions add "$name" --project "$PROJECT" --data-file "$file"
  done
}

deploy() {
  : "${TAG:?commit SHA the images were built from}"
  local common=(--project "$PROJECT" --region "$REGION" --network "$NETWORK" --subnet "$SUBNET" --network-tags "$NET_TAGS" --vpc-egress private-ranges-only)
  [ -z "${RUN_SA:-}" ] || common+=(--service-account "$RUN_SA")
  local mounts=(--set-secrets "/cfg/config.yaml=demo-config:latest,/sec/secrets.yaml=demo-secrets:latest")

  # TODO: uncertain — startup-probe flag syntax and a 300s window for first-boot migrations are untested, verify on first run
  gcloud run deploy demo-api --image "${REGISTRY}/api:${TAG}" "${common[@]}" "${mounts[@]}" --set-env-vars APP_ENV=demo \
    --port 8080 --min-instances 1 --max-instances 2 --allow-unauthenticated \
    --startup-probe "tcpSocket.port=8080,periodSeconds=10,failureThreshold=30,timeoutSeconds=5" \
    --command sh --args "-c,${START} /app/api"

  # The worker only serves metrics; point that at $PORT so Cloud Run sees a listener, and keep CPU on for its poll loop.
  gcloud run deploy demo-worker --image "${REGISTRY}/worker:${TAG}" "${common[@]}" "${mounts[@]}" --set-env-vars APP_ENV=demo,METRICS_ADDR=:8080 \
    --port 8080 --min-instances 1 --max-instances 1 --no-cpu-throttling --no-allow-unauthenticated \
    --command sh --args "-c,${START} /app/worker"

  gcloud run deploy demo-web --image "${REGISTRY}/web:demo-${TAG}" --project "$PROJECT" --region "$REGION" \
    --port 3000 --min-instances 0 --max-instances 3 --allow-unauthenticated
}

case "${1:-}" in
  secrets) secrets; grant_runtime_access ;;
  deploy) deploy ;;
  *) echo "usage: $0 secrets | deploy" >&2; exit 2 ;;
esac
