#!/bin/bash
# Puts the swap film together: monta.sh <folder with bruto.mkv, som.wav and marcas.json> <out.mp4>
set -e; P=$1; O=$2; T="$(cd "$(dirname "$0")" && pwd)/troca"
eval "$(node -e '
const m=Object.fromEntries(JSON.parse(require("fs").readFileSync(process.argv[1]+"/marcas.json")).marks.map(([n,t])=>[n,t/1000]));
const a=m["erro hoje"],b=m["abre"],c=m["erro xp"],d=m["volta"],e=m["erro de volta"],f=m["fim"],ini=Math.max(0,a-0.7);
const r=(t)=>`clip((t-${t.toFixed(3)})/0.4,0,1)`,s=(x)=>`(${x}*${x}*(3-2*${x}))`; const on=(t,u)=>`${s(r(t))}*(1-${s(r(u))})`;
const z=`1+0.75*(${[[a+0.15,b-0.55],[c+0.15,d-0.55],[e+0.15,f-0.55]].map(([t,u])=>on(t,u)).join("+")})`.replace(/\bt\b/g,"in_time");
console.log(`INI=${ini.toFixed(3)} FIM=${(f+0.3).toFixed(3)} T1=${b.toFixed(3)} T2=${c.toFixed(3)} T3=${d.toFixed(3)} T4=${e.toFixed(3)}`); console.log(`Z="${z}"`);
// Um Windows sem mouse ligado nao desenha a seta na gravacao. Ela e posta aqui, pelo caminho exato que o mouse fez.
const v=JSON.parse(require("fs").readFileSync(process.argv[1]+"/marcas.json")).moves; let A=[1010,640],X=[A[0]],Y=[A[1]]; for(const [t0,x,y,ms] of v){const k=`clip((t-${(t0/1000).toFixed(3)})/${(ms/1000).toFixed(3)},0,1)`; X.push(`(${x-A[0]})*${s(k)}`); Y.push(`(${y-A[1]})*${s(k)}`); A=[x,y];} console.log(`SX="2.12*(${X.join("+")})-3" SY="2.12*(${Y.join("+")})-3"`)' "$P")"
X=${CX:-832}; Y=${CY:-478}; D=$(echo "$FIM-$INI" | bc); echo "de $INI a $FIM, $D s + 2.6 s de fim"
ffmpeg -hide_banner -loglevel warning -stats -stats_period 15 -y -i "$P/bruto.mkv" -i "$P/som.wav" -loop 1 -framerate 30 -t 30 -i "$T/l1.png" -loop 1 -framerate 30 -t 30 -i "$T/l2.png" -loop 1 -framerate 30 -t 30 -i "$T/l3.png" -loop 1 -framerate 30 -t 30 -i "$T/l4.png" -loop 1 -framerate 30 -t 30 -i "$T/l5.png" -loop 1 -framerate 30 -t 2.6 -i "$T/fim.png" -loop 1 -framerate 30 -t 30 -i "$T/seta.png" -filter_complex "
[0:v]setpts=PTS-STARTPTS,fps=30,scale=3392:1908:flags=lanczos[tela];[tela][8:v]overlay=x='$SX':y='$SY':shortest=1,zoompan=z='$Z':x='clip($X/1600*iw-iw/zoom/2,0,iw-iw/zoom)':y='clip($Y/900*ih-ih/zoom/2,0,ih-ih/zoom)':d=1:s=1696x954:fps=30,pad=1920:1088:112:134,crop=1920:1080:0:0[g];
[g][2:v]overlay=enable='lt(t,$T1)':shortest=1[a];[a][3:v]overlay=enable='between(t,$T1,$T2-0.001)':shortest=1[b];[b][4:v]overlay=enable='between(t,$T2,$T3-0.001)':shortest=1[c];[c][5:v]overlay=enable='between(t,$T3,$T4-0.001)':shortest=1[d];[d][6:v]overlay=enable='gte(t,$T4)':shortest=1,trim=$INI:$FIM,setpts=PTS-STARTPTS,format=yuv420p,setsar=1[v];
[7:v]format=yuv420p,setsar=1,fps=30[f];[v][f]concat=n=2:v=1[out];
[1:a]atrim=$INI:$FIM,asetpts=PTS-STARTPTS,volume=3dB,alimiter=limit=0.9:level=0,apad=pad_dur=2.6[som]" -map "[out]" -map "[som]" -c:v libx264 -crf 19 -preset medium -c:a aac -b:a 160k -ar 48000 -movflags +faststart -shortest "$O"
ffprobe -v error -show_entries format=duration,size -of csv=p=0 "$O"
