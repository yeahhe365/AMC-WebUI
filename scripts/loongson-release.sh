#!/usr/bin/env bash
set -euo pipefail
umask 077

source_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd -P)
state_dir=${AMC_RELEASE_DIR:-"$HOME/amc-webui/managed"}
project=${AMC_COMPOSE_PROJECT:-amc-webui}
base_image=${AMC_LOONG_NODE_IMAGE:-amc-node:24-loong64}
env_file=${AMC_ENV_FILE:-"$state_dir/.env"}
override_file=${AMC_COMPOSE_OVERRIDE:-"$state_dir/compose.override.yml"}
wait_seconds=${AMC_WAIT_SECONDS:-90}

die() { printf '%s\n' "$*" >&2; exit 1; }

command=${1:-}
version=${2:-}
case "$command" in
  build|adopt|deploy)
    [[ $# == 2 && $version =~ ^[a-zA-Z0-9][a-zA-Z0-9._-]{0,95}$ ]] || die 'Provide a valid version or commit identifier.'
    ;;
  rollback|status) [[ $# == 1 ]] || die "Usage: $0 $command" ;;
  *) die "Usage: $0 {build VERSION|adopt VERSION|deploy VERSION|rollback|status}" ;;
esac

[[ $(docker version --format '{{.Server.Arch}}') == loong64 ]] || die 'This script requires a native LoongArch64 Docker host.'
mkdir -p -- "$state_dir/releases"
state_dir=$(cd -- "$state_dir" && pwd -P)
exec 9>"$state_dir/lock"
flock -n 9 || die 'A release operation is already running.'

compose() {
  local release=$1 action=$2
  shift 2
  local dir="$state_dir/releases/$release"
  local args=(--project-name "$project" --project-directory "$state_dir" --file "$dir/compose.yml")
  if [[ -f $env_file ]]; then
    args+=(--env-file "$env_file")
  elif [[ -n ${AMC_ENV_FILE:-} ]]; then
    die "Environment file $env_file does not exist."
  else
    args+=(--env-file /dev/null)
  fi
  if [[ -f $override_file ]]; then args+=(--file "$override_file"); fi
  if [[ ! -f $override_file && -n ${AMC_COMPOSE_OVERRIDE:-} ]]; then die "Override file $override_file does not exist."; fi
  args+=(--file "$dir/images.yml")
  docker compose "${args[@]}" "$action" "$@"
}

active_container() {
  docker ps --quiet --filter "label=com.docker.compose.project=$project" --filter "label=com.docker.compose.service=$1"
}

check_image() {
  [[ $(docker image inspect --format '{{.Os}}/{{.Architecture}}' "$1") == linux/loong64 ]] ||
    die "Image $1 must be available locally for linux/loong64."
}

write_release() {
  local target="$state_dir/releases/$version" temporary
  temporary=$(mktemp -d "$state_dir/prepare.XXXXXXXX")
  cp -- "$1" "$temporary/compose.yml"
  printf 'services:\n  api:\n    image: %s\n  web:\n    image: %s\n' "$2" "$3" >"$temporary/images.yml"
  mv -T -- "$temporary" "$target"
}

record_active() {
  local temporary
  temporary=$(mktemp "$state_dir/active.XXXXXXXX")
  printf '%s\n%s\n' "$1" "$2" >"$temporary"
  mv -f -- "$temporary" "$state_dir/active"
}

current=''
previous=''
if [[ -f $state_dir/active ]]; then
  {
    IFS= read -r current || :
    IFS= read -r previous || :
  } <"$state_dir/active"
fi

activate() {
  local target=$1
  [[ -f $state_dir/releases/$target/images.yml ]] || die "Unknown release $target."
  if [[ -z $current && ( -n $(active_container api) || -n $(active_container web) ) ]]; then
    die 'Adopt the running deployment before switching versions.'
  fi
  if compose "$target" up -d --no-build --pull never --wait --wait-timeout "$wait_seconds"; then
    local prior=$current
    if [[ $current == "$target" ]]; then prior=$previous; fi
    record_active "$target" "$prior"
    printf 'Active release: %s\n' "$target"
  else
    printf 'Release %s failed to start or pass health checks.\n' "$target" >&2
    if [[ -n $current ]]; then
      compose "$current" up -d --no-build --pull never --wait --wait-timeout "$wait_seconds" ||
        die "Automatic rollback failed. Inspect project $project."
      printf 'Restored release: %s\n' "$current" >&2
    else
      compose "$target" stop
    fi
    exit 1
  fi
}

api_image="amc-webui-api:$version-loong64"
web_image="amc-webui-web:$version-loong64"
if [[ $command == build || $command == adopt ]]; then
  [[ ! -e $state_dir/releases/$version ]] || die "Release $version already exists. Use a new identifier."
fi

case "$command" in
  build)
    [[ -f $source_dir/dist/index.html && -f $source_dir/server/dist/server/src/index.js ]] ||
      die 'Build the frontend and API distributions before building the images.'
    check_image "$base_image"
    docker build --build-arg NODE_IMAGE="$base_image" --build-arg NPM_REGISTRY="${NPM_REGISTRY:-https://registry.npmjs.org}" \
      --file "$source_dir/Dockerfile.api" --tag "$api_image" "$source_dir"
    docker build --build-arg NODE_IMAGE="$base_image" --file "$source_dir/Dockerfile.web" --tag "$web_image" "$source_dir"
    check_image "$api_image"
    check_image "$web_image"
    write_release "$source_dir/docker-compose.yml" "$api_image" "$web_image"
    printf 'Built release: %s\n' "$version"
    ;;
  adopt)
    [[ -z $current ]] || die 'A release is already managed.'
    for service in api web; do
      container=$(active_container "$service")
      [[ $container =~ ^[a-f0-9]+$ ]] || die "Expected one running $service container in project $project."
      [[ $(docker inspect --format '{{.State.Health.Status}}' "$container") == healthy ]] ||
        die "The existing $service container must be healthy."
      image_id=$(docker inspect --format '{{.Image}}' "$container")
      check_image "$image_id"
      docker image tag "$image_id" "amc-webui-$service:$version-loong64"
    done
    write_release "${AMC_ADOPT_COMPOSE_FILE:-"$source_dir/docker-compose.yml"}" "$api_image" "$web_image"
    record_active "$version" ''
    printf 'Adopted release: %s\n' "$version"
    ;;
  deploy) activate "$version" ;;
  rollback)
    [[ -n $previous ]] || die 'No previous release is recorded.'
    activate "$previous"
    ;;
  status)
    printf 'Active release: %s\nPrevious release: %s\n' "${current:-none}" "${previous:-none}"
    if [[ -n $current ]]; then compose "$current" ps; fi
    ;;
esac
