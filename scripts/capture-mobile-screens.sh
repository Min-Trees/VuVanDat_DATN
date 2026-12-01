#!/usr/bin/env bash
# Script chup man hinh ung dung di dong (Flutter driver app) cho BCTN.
# Usage: bash scripts/capture-mobile-screens.sh [output_dir]
set -uo pipefail

ADB="${ADB_PATH:-$HOME/AppData/Local/Android/Sdk/platform-tools/adb.exe}"
PKG="vn.vdbus.driver.vdbus_driver"
OUT="${1:-D:/Job/VuVanDat/docs/images/bctn}"
mkdir -p "$OUT"

shot() {
  "$ADB" shell screencap -p /sdcard/_s.png
  "$ADB" pull /sdcard/_s.png "$OUT/$1" >/dev/null 2>&1
  echo "OK   $1"
}
tap() { "$ADB" shell input tap "$1" "$2" >/dev/null 2>&1; sleep "${3:-3}"; }
swipe() { "$ADB" shell input swipe "$1" "$2" "$3" "$4" "${5:-400}" >/dev/null 2>&1; sleep "${6:-3}"; }
back() { "$ADB" shell input keyevent KEYCODE_BACK >/dev/null 2>&1; sleep 3; }

# --- Khoi dong app lai tu dau ---
"$ADB" shell am force-stop "$PKG" >/dev/null 2>&1
sleep 1
"$ADB" shell monkey -p "$PKG" -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1
sleep 10

# 5.1 Giao dien dang nhap tai xe
shot "5.01-dang-nhap-tai-xe.png"

# Bam nut Dang nhap
tap 540 1490 8

# 5.2 Giao dien chuyen xe
shot "5.02-chuyen-xe.png"

# 5.5 De xuat chuyen xe (DE NGHI CHUYEN)
tap 286 978 6
shot "5.05-de-xuat-chuyen-xe.png"
back

# 5.6 Dan duong cho tai xe (DAN DUONG XE TAI)
tap 793 978 10
shot "5.06-dan-duong-tai-xe.png"
back

# 5.3 Buong lai tren ung dung di dong (tab 2)
tap 405 2197 8
shot "5.03-buong-lai-di-dong.png"

# 5.4 Buong lai so va gio lai xe (cuon xuong trong buong lai)
swipe 540 1700 540 800 400 5
shot "5.04-buong-lai-so-gio-lai-xe.png"

# 5.7 Xac nhan giao hang dien tu ePOD (tab 3)
tap 675 2197 8
shot "5.07-xac-nhan-giao-hang-epod.png"

# 5.8 Vi xe & so chi phi (tab 4)
tap 945 2197 8
shot "5.08-vi-xe-so-chi-phi.png"

# 5.9 Vi giay to xe & tai xe
swipe 540 1900 540 900 400 5
shot "5.09-vi-giay-to-xe-tai-xe.png"

# 5.10 Ghi nhan nhien lieu
swipe 540 900 540 1700 400 5
shot "5.10-ghi-nhan-nhien-lieu.png"

echo "Hoan tat. File trong $OUT"
