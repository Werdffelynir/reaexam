#!/usr/bin/bash

LOC_HOST="localhost"
LOC_PORT="8025"
PROFILE_DIR="/home/werd/chromium-profile-dev"

#rm -f "$PROFILE_DIR/Default/Preferences" "$PROFILE_DIR/Local State"

php -S "$LOC_HOST:$LOC_PORT" &
PHP_PID=$!
trap "kill $PHP_PID 2>/dev/null" EXIT

chromium "http://$LOC_HOST:$LOC_PORT" \
  --user-data-dir="$PROFILE_DIR" \
  --disable-features=UsePortal \
  --auto-open-devtools-for-tabs \
  --unsafely-disable-devtools-self-xss-warnings



##!/usr/bin/bash
#
#LOC_HOST="localhost"
#LOC_PORT="8024"
#LOC_DEBUG_PORT="9222"
#
#chromium http://$LOC_HOST:$LOC_PORT \
#  --user-data-dir="/home/werd/chromium-profile-dev" \
#  --auto-open-devtools-for-tabs \
#  --unsafely-disable-devtools-self-xss-warnings \
#  & php -S $LOC_HOST:$LOC_PORT

# --disable-features=UsePortal \
# --ignore-gpu-blacklist \
# --enable-gpu \
# --enable-native-gpu-memory-buffers \
# --max-texture-size=16384 \
# --force-gpu-mem-available-mb=2048 \
# --incognito \
# --new-window \


#rm -rf /home/werd/chromium-profile-dev
#rm -rf /home/werd/chromium-profile-dev/Default/Site\ Characteristics\ Database
#rm -rf /home/werd/chromium-profile-dev/Default/Shared\ Dictionary
#rm -rf /home/werd/chromium-profile-dev/Default/File\ System
#rm -rf /home/werd/chromium-profile-dev/Default/Service\ Worker



