# All the films, two at a time.  bash all_films.sh
cd "$(dirname "$0")"
printf '%s\n' "keeper high" "striker kick" "keeper low" "striker cheer" "keeper mid-high" "keeper mid-low" "keeper ready" "striker ready" |
  xargs -P 2 -L 1 sh -c 'python3 -I film.py "$0" "$1" 2>&1 | grep -iE "^done|error|Traceback" | grep -v CUEW'
