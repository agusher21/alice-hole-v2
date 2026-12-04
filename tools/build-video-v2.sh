#!/bin/bash
# build-video-v2.sh — Alice Hole v2 demo video (16:9, ~33.8s) from REAL motion frames.
# Motion rule (Toni 2 Dec): no zoompan stills as video body — gameplay must
# move. Only the title card is a zoompan still (2.0s, per the rea-video
# pacing lesson); the end card is the game's own win screen held (3.5s,
# narrated throughout, no dead air).
# Pacing lesson from the v3 rea-video breakdown: title ~2s, end card ~2-3s,
# more narration coverage, music bed, more camera movement.
# Run from ~/workspace/meshy-game-on/alice-hole-v2/tools
set -e
cd "$(dirname "$0")"
MF=video-frames-v2
NAR=narration-v2
OUT=../../alice-hole-v2-demo-v1.mp4
FONT=/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf

# Segments (video): title 2.0 | run 6.0 (90f@15) | teacups 5.0 (75f@15)
#   | grow 5.0 (75f@15) | cat 7.0 (105f@15) | gate 5.33 (80f@15) | end 3.5 (win hold)
# Total 33.83s. Narration clips start at segment start +0.3s (n07 at 30.2s,
# over the gate tail, so it finishes inside the end card).
rm -f scene*.mp4 concat.txt "$OUT"

# S1 title card (only still allowed): slow zoompan over title.png, 2.0s
ffmpeg -v error -y -i "$MF/title.png" -vf "scale=2560:1440,zoompan=z='min(zoom+0.0009,1.12)':d=60:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s=1280x720:fps=30" -frames:v 60 -c:v libx264 -pix_fmt yuv420p -r 30 scene01.mp4
echo "file 'scene01.mp4'" >> concat.txt

# S2-S6 motion clips: 15fps sequences, 1280x720, out 30fps
for pair in "02 run" "03 teacups" "04 grow" "05 cat" "06 gate"; do
  set -- $pair; sc=$1; dir=$2
  ffmpeg -v error -y -framerate 15 -i "$MF/$dir/f%04d.jpg" -vf "scale=1280:720:flags=lanczos" -c:v libx264 -pix_fmt yuv420p -r 30 "scene$sc.mp4"
  echo "file 'scene$sc.mp4'" >> concat.txt
done

# S7 end card: win screen held 3.5s
ffmpeg -v error -y -loop 1 -t 3.5 -i "$MF/win.png" -vf "scale=1280:720:flags=lanczos" -c:v libx264 -pix_fmt yuv420p -r 30 scene07.mp4
echo "file 'scene07.mp4'" >> concat.txt

ffmpeg -v error -y -f concat -safe 0 -i concat.txt -c copy video-nocap.mp4

# Captions (match narration; windows = narration start/end)
mkdir -p captions-v2
printf 'This is Alice Hole.\nAlice runs through the Queen'"'"'s garden.' > captions-v2/c1.txt
printf 'She is chasing the White Rabbit.\nLook at her run. Legs pumping,\narms swinging, while her curiosity drains away.' > captions-v2/c2.txt
printf 'Teacups top her curiosity back up.\nChain them, and the combo grows.' > captions-v2/c3.txt
printf 'Eat Me cake makes Alice grow.\nBigger and faster, so she steps\nright over the hedges.' > captions-v2/c4.txt
printf 'Drink Me shrinks her down.\nSmaller target, slower drain.\nThe Cheshire Cat hunts only while you can see it.' > captions-v2/c5.txt
printf 'Two hundred and thirty meters through the garden,\nthe gate is waiting. Past the croquet lawn,\npast the topiary.' > captions-v2/c6.txt
printf 'Reach the gate before the run gets boring.\nAlice Hole. Play it free.' > captions-v2/c7.txt

# Boundaries: S1 0-2.0, S2 2.0-8.0, S3 8.0-13.0, S4 13.0-18.0, S5 18.0-25.0, S6 25.0-30.33, S7 30.33-33.83
# Narration windows: c1 0.3-2.99, c2 2.3-7.8, c3 8.3-11.97, c4 13.3-17.84, c5 18.3-24.35, c6 25.3-29.91, c7 30.2-33.68
DT="drawtext=fontfile=$FONT:textfile=captions-v2/c1.txt:fontsize=30:fontcolor=white:box=1:boxcolor=black@0.55:boxborderw=14:x=(w-text_w)/2:y=24:enable='between(t,0.3,2.99)',drawtext=fontfile=$FONT:textfile=captions-v2/c2.txt:fontsize=30:fontcolor=white:box=1:boxcolor=black@0.55:boxborderw=14:x=(w-text_w)/2:y=h-150:enable='between(t,2.3,7.8)',drawtext=fontfile=$FONT:textfile=captions-v2/c3.txt:fontsize=30:fontcolor=white:box=1:boxcolor=black@0.55:boxborderw=14:x=(w-text_w)/2:y=h-150:enable='between(t,8.3,11.97)',drawtext=fontfile=$FONT:textfile=captions-v2/c4.txt:fontsize=30:fontcolor=white:box=1:boxcolor=black@0.55:boxborderw=14:x=(w-text_w)/2:y=h-110:enable='between(t,13.3,17.84)',drawtext=fontfile=$FONT:textfile=captions-v2/c5.txt:fontsize=30:fontcolor=white:box=1:boxcolor=black@0.55:boxborderw=14:x=(w-text_w)/2:y=h-150:enable='between(t,18.3,24.35)',drawtext=fontfile=$FONT:textfile=captions-v2/c6.txt:fontsize=30:fontcolor=white:box=1:boxcolor=black@0.55:boxborderw=14:x=(w-text_w)/2:y=h-110:enable='between(t,25.3,29.91)',drawtext=fontfile=$FONT:textfile=captions-v2/c7.txt:fontsize=30:fontcolor=white:box=1:boxcolor=black@0.55:boxborderw=14:x=(w-text_w)/2:y=h-150:enable='between(t,30.2,33.68)'"

# Audio: waltz bed (the game's own music-box waltz, rendered offline) +
# brown-noise room tone + 7 narration clips. Bed + tone stay BELOW narration.
ffmpeg -v error -y -i video-nocap.mp4 \
  -f lavfi -i "anoisesrc=color=brown:duration=34:amplitude=0.25" \
  -i "$MF/waltz-bed.wav" \
  -i "$NAR/n01.mp3" -i "$NAR/n02.mp3" -i "$NAR/n03.mp3" -i "$NAR/n04.mp3" -i "$NAR/n05.mp3" -i "$NAR/n06.mp3" -i "$NAR/n07.mp3" \
  -filter_complex "\
[1:a]lowpass=f=300,volume=0.08[tone];\
[2:a]atrim=0:34,volume=0.14[bed];\
[3:a]adelay=300|300[n1];[4:a]adelay=2300|2300[n2];[5:a]adelay=8300|8300[n3];\
[6:a]adelay=13300|13300[n4];[7:a]adelay=18300|18300[n5];[8:a]adelay=25300|25300[n6];[9:a]adelay=30200|30200[n7];\
[tone][bed][n1][n2][n3][n4][n5][n6][n7]amix=inputs=9:normalize=0,volume=0.9[aout]" \
  -map 0:v -map "[aout]" -vf "$DT" -c:v libx264 -pix_fmt yuv420p -c:a aac -b:a 128k -shortest "$OUT"
ffprobe -v error -show_entries format=duration,size -show_entries stream=codec_type,width,height,r_frame_rate -of default=noprint_wrappers=1 "$OUT"
ls -la "$OUT"
