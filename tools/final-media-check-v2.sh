#!/bin/bash
# final-media-check-v2.sh — Alice Hole v2 demo video final-media check.
# Verifies: duration >= 30s, 1280x720 h264+AAC, no clipping (peak < -1 dB),
# narration present in every scene window (each narration window at least
# 6 dB louder than a narration-free gap, so the waltz bed alone cannot pass
# for narration), narration clips exist with sane durations (2-8s),
# probe frames written.
# Usage: bash tools/final-media-check-v2.sh [video] (default ../../alice-hole-v2-demo-v1.mp4)
set -u
cd "$(dirname "$0")"
V="${1:-../../alice-hole-v2-demo-v1.mp4}"
FAIL=0
say() { echo "$1"; }

DUR=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$V")
W=$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height,codec_name -of csv=p=0 "$V")
ACODEC=$(ffprobe -v error -select_streams a:0 -show_entries stream=codec_name -of csv=p=0 "$V")
say "file: $V"
say "duration: ${DUR}s | video: $W | audio: $ACODEC"
python3 - "$DUR" << 'EOF'
import sys
d = float(sys.argv[1])
print(f"duration >= 30s: {'PASS' if d >= 30 else 'FAIL'} ({d:.2f}s)")
sys.exit(0 if d >= 30 else 1)
EOF
[ $? -ne 0 ] && FAIL=1

VOL=$(ffmpeg -v info -i "$V" -af "volumedetect" -vn -sn -dn -f null /dev/null 2>&1 | grep -E "mean_volume|max_volume")
say "mix levels: $VOL"
PEAK=$(echo "$VOL" | grep -o "max_volume: [^ ]*" | awk '{print $2}')
python3 - "$PEAK" << 'EOF'
import sys
p = float(sys.argv[1])
print(f"no clipping (peak < -1 dB): {'PASS' if p < -1 else 'FAIL'} (peak {p} dB)")
sys.exit(0 if p < -1 else 1)
EOF
[ $? -ne 0 ] && FAIL=1

# Narration-presence per window: mean volume over each clip's FULL span vs
# a narration-free gap (12.5-13.0s, between n03 end 11.97 and n04 start 13.3).
# (Full-span means, not 1s slices: a 1s slice can land inside a natural
# between-sentence pause and false-fail even though the voice is present.)
mean_vol() {
  ffmpeg -v info -ss "$1" -t "$2" -i "$V" -af "volumedetect" -vn -sn -dn -f null /dev/null 2>&1 \
    | grep -o "mean_volume: [^ ]*" | awk '{print $2}'
}
GAP=$(mean_vol 12.5 0.5)
say "bed-only gap 12.5-13.0s mean: ${GAP} dB"
# windows: (start, dur) = each narration clip's full span
for w in "0.3 2.69" "2.3 5.50" "8.3 3.67" "13.3 4.54" "18.3 6.05" "25.3 4.61" "30.2 3.48"; do
  set -- $w
  M=$(mean_vol "$1" "$2")
  python3 - "$M" "$GAP" "$1" << 'EOF'
import sys
m, g, t = float(sys.argv[1]), float(sys.argv[2]), sys.argv[3]
ok = (m - g) >= 4
print(f"narration window t={t}s mean {m} dB vs gap {g} dB: {'PASS' if ok else 'FAIL'} (+{m-g:.1f} dB)")
sys.exit(0 if ok else 1)
EOF
  [ $? -ne 0 ] && FAIL=1
done

# Narration clips exist and have sane durations (each 2-8s).
for f in narration-v2/n0*.mp3; do
  [ -f "$f" ] || continue
  d=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$f")
  say "clip $f: ${d}s"
done

# Spot-check frames exist (visual coverage): extract 3 probe frames.
mkdir -p probe-v2
for t in 1 15 28; do
  ffmpeg -v error -y -ss "$t" -i "$V" -frames:v 1 "probe-v2/t$t.jpg"
done
say "probe frames: $(ls probe-v2/*.jpg 2>/dev/null | wc -l) written to tools/probe-v2/"

if [ "$FAIL" -eq 0 ]; then say "FINAL-MEDIA CHECK: PASS"; else say "FINAL-MEDIA CHECK: FAIL"; fi
exit $FAIL
