#!/usr/bin/env bash
set -euo pipefail

REGISTRY=ghcr.io/sideeid
PLATFORM=linux/amd64
SOURCE=https://github.com/SideeID/Ider

usage() {
  echo "Cara pakai: $0 <X.Y.Z> [api|brouter|all]"
  echo "  DRY_RUN=1 $0 0.1.0   # cetak perintah saja"
}

V=${1:-}
TARGET=${2:-all}
[[ -z "$V" ]] && { usage; exit 1; }
[[ "$V" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "versi harus X.Y.Z (contoh 0.1.0)"; exit 1; }
[[ "$TARGET" =~ ^(api|brouter|all)$ ]] || { usage; exit 1; }

cd "$(dirname "$0")/.."

run() {
  echo "+ $*"
  [[ "${DRY_RUN:-}" == 1 ]] || "$@"
}

[[ "${DRY_RUN:-}" == 1 ]] || docker buildx version >/dev/null || { echo "docker buildx tidak tersedia"; exit 1; }

pushed=()
build() {
  local name=$1 dockerfile=$2 context=$3
  if ! run docker buildx build --platform "$PLATFORM" --label "org.opencontainers.image.source=$SOURCE" -f "$dockerfile" -t "$REGISTRY/$name:$V" --push "$context"; then
    echo "Push gagal. Login dulu: docker login ghcr.io -u sideeid (PAT dengan scope write:packages)"
    exit 1
  fi
  pushed+=("$REGISTRY/$name:$V")
}

[[ "$TARGET" == api || "$TARGET" == all ]] && build ider-api apps/api/Dockerfile .
[[ "$TARGET" == brouter || "$TARGET" == all ]] && build ider-brouter infra/brouter/Dockerfile infra/brouter

echo
echo "Image:"
printf '  %s\n' "${pushed[@]}"
echo
echo "Di VPS (~/apps/ider): set IDER_TAG=$V di .env, lalu:"
echo "  docker compose pull && docker compose up -d"
