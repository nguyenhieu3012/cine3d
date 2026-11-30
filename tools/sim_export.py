#!/usr/bin/env python3
"""cine3d PHÒNG MÔ PHỎNG 3D — One-Command Multi-Platform Export Pipeline (< 20 MB Guaranteed!).

Usage:
  python3 tools/sim_export.py episodes/<id>.js [--audio out/<id>/audio/mix.wav] \
      [--yt] [--fb] [--carousel 1.5,6.5,11.5] [--thumb 4.5] [--chunk 20] [--max-mb 18.5]

Capabilities:
  1. Auto-chunked parallel 30fps WebGL rendering via tools/render.cjs (zero command timeout on CPU SwiftShader!).
  2. Dual-platform render from ONE 3D episode file:
     - `--yt`: YouTube Shorts / TikTok master (`out/<id>/<id>_yt_under20mb.mp4`)
     - `--fb`: Facebook Reels Mute-First preset (`?preset=fb` -> `out/<id>/<id>_fb_under20mb.mp4`)
  3. Guaranteed < 20 MB Delivery Encode (1080x1920 30fps BT.709 H.264 + AAC 160k +faststart) using adaptive bitrate budgeting.
  4. `--carousel t1,t2,t3`: Auto-cuts 3 crisp 1080x1350 (4:5) Facebook Photo Carousel slides directly from live 3D frames!
  5. `--thumb t`: Auto-exports 1080x1920 vertical cover + 1280x720 landscape thumbnail.
"""
import argparse
import json
import math
import os
import re
import shutil
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def run(cmd, **kw):
    r = subprocess.run(cmd, cwd=ROOT, **kw)
    if r.returncode != 0:
        sys.exit(f'COMMAND FAILED ({r.returncode}): {" ".join(cmd)}')
    return r


def get_episode_meta(ep_rel):
    txt = open(os.path.join(ROOT, ep_rel), encoding='utf-8').read()
    m_id = re.search(r"['\"]?id['\"]?\s*:\s*['\"]([^'\"]+)['\"]", txt)
    m_dur = re.search(r"['\"]?dur['\"]?\s*:\s*([0-9.]+)", txt)
    m_fps = re.search(r"['\"]?fps['\"]?\s*:\s*([0-9]+)", txt)
    ep_id = m_id.group(1) if m_id else os.path.splitext(os.path.basename(ep_rel))[0]
    dur = float(m_dur.group(1)) if m_dur else 30.0
    fps = int(m_fps.group(1)) if m_fps else 30
    return ep_id, dur, fps


def render_chunked_mp4(ep_rel, out_mp4, dur, fps, audio_path=None, query='', chunk_s=20.0, workers=2, max_mb=18.5):
    tmp_dir = os.path.splitext(out_mp4)[0] + '_chunks'
    shutil.rmtree(tmp_dir, ignore_errors=True)
    os.makedirs(tmp_dir, exist_ok=True)

    chunks = []
    t = 0.0
    idx = 0
    while t < dur - 0.01:
        t_end = min(dur, round(t + chunk_s, 3))
        c_mp4 = os.path.join(tmp_dir, f'c{idx:02d}.mp4')
        cmd = [
            'node', 'tools/render.cjs', 'mp4', ep_rel, c_mp4,
            '--from', f'{t:.3f}', '--to', f'{t_end:.3f}',
            '--fps', str(fps), '--workers', str(workers),
            '--crf', '18', '--preset', 'medium',
        ]
        if query:
            cmd += ['--q', query]
        print(f'  [chunk {idx + 1}] {t:.1f}s -> {t_end:.1f}s ({query or "default"})...')
        run(cmd)
        chunks.append(c_mp4)
        t = t_end
        idx += 1

    # Concat lossless video chunks
    list_txt = os.path.join(tmp_dir, 'concat.txt')
    with open(list_txt, 'w', encoding='utf-8') as f:
        for c in chunks:
            f.write(f"file '{os.path.abspath(c)}'\n")

    # Adaptive video maxrate so final MP4 is STRICTLY < max_mb (default 18.5 MB < 20 MB rule!)
    audio_kbps = 160 if audio_path else 0
    total_kbps = int((max_mb * 8192.0) / max(1.0, dur))
    vid_max_kbps = max(900, min(3200, int((total_kbps - audio_kbps) * 0.90)))
    buf_kbps = vid_max_kbps * 2

    ff_cmd = [
        'ffmpeg', '-hide_banner', '-loglevel', 'error', '-y',
        '-f', 'concat', '-safe', '0', '-i', list_txt,
    ]
    if audio_path and os.path.exists(audio_path):
        ff_cmd += ['-i', os.path.abspath(audio_path), '-map', '0:v:0', '-map', '1:a:0', '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-shortest']
    else:
        # Always include a clean silent stereo AAC track so Android/iOS/mobile players never reject audio-less MP4s
        ff_cmd += ['-f', 'lavfi', '-t', f'{dur:.3f}', '-i', 'anullsrc=channel_layout=stereo:sample_rate=48000', '-map', '0:v:0', '-map', '1:a:0', '-c:a', 'aac', '-b:a', '128k', '-ar', '48000', '-shortest']

    ff_cmd += [
        '-c:v', 'libx264', '-profile:v', 'main', '-level', '4.0', '-preset', 'slow',
        '-crf', '21', '-maxrate', f'{vid_max_kbps}k', '-bufsize', f'{buf_kbps}k',
        '-pix_fmt', 'yuv420p',
        '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
        '-movflags', '+faststart',
        out_mp4,
    ]
    run(ff_cmd)
    shutil.rmtree(tmp_dir, ignore_errors=True)
    size_mb = os.path.getsize(out_mp4) / (1024 * 1024)
    if size_mb >= 20.0:
        sys.exit(f'FAIL: {out_mp4} is {size_mb:.2f} MB (>= 20 MB limit!)')
    return size_mb


def export_carousel(ep_rel, out_dir, times_str, titles=None):
    os.makedirs(out_dir, exist_ok=True)
    raw_dir = os.path.join(out_dir, '_raw_stills')
    shutil.rmtree(raw_dir, ignore_errors=True)
    run(['node', 'tools/render.cjs', 'stills', ep_rel, raw_dir, times_str, '--q', 'preset=fb'])

    ts = [float(x) for x in times_str.split(',') if x.strip()]
    slides = []
    for i, t in enumerate(ts):
        src = os.path.join(raw_dir, f't{t:.2f}.png')
        dst = os.path.join(out_dir, f'carousel_slide_{i + 1:02d}_4x5.jpg')
        # Smart center-weighted crop from 1080x1920 -> 1080x1350 (4:5 Facebook Carousel sweet spot: y = 175..1525 captures HUD + 3D Cube + Captions!)
        vf = 'crop=1080:1350:0:180'
        run([
            'ffmpeg', '-hide_banner', '-loglevel', 'error', '-y',
            '-i', src, '-vf', vf, '-q:v', '2', dst,
        ])
        slides.append(dst)
    shutil.rmtree(raw_dir, ignore_errors=True)
    return slides


def export_thumbs(ep_rel, out_dir, t_val):
    os.makedirs(out_dir, exist_ok=True)
    raw_dir = os.path.join(out_dir, '_raw_thumb')
    shutil.rmtree(raw_dir, ignore_errors=True)
    run(['node', 'tools/render.cjs', 'stills', ep_rel, raw_dir, f'{t_val:.2f}', '--q', 'preset=fb'])
    src = os.path.join(raw_dir, f't{t_val:.2f}.png')
    cov_9x16 = os.path.join(out_dir, 'cover_9x16.jpg')
    th_16x9 = os.path.join(out_dir, 'thumb_16x9.jpg')
    run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', src, '-q:v', '2', cov_9x16])
    # Blurred dark obsidian pillarbox + centered crisp 3D frame for 1280x720 preview/YT thumbnail base
    fc = '[0:v]scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720,gblur=sigma=24,eq=brightness=-0.28[bg];[0:v]crop=1080:1360:0:180,scale=-1:720[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2'
    run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', src, '-filter_complex', fc, '-q:v', '2', th_16x9])
    shutil.rmtree(raw_dir, ignore_errors=True)
    return cov_9x16, th_16x9


def main():
    ap = argparse.ArgumentParser(description='Export PHÒNG MÔ PHỎNG 3D (< 20 MB YT/FB + 4:5 FB Carousel + Covers)')
    ap.add_argument('ep', help='Relative path to episodes/<id>.js')
    ap.add_argument('--audio', default=None, help='Optional mixed audio WAV/MP3 path')
    ap.add_argument('--yt', action='store_true', help='Export YouTube Shorts / TikTok MP4 (< 20 MB)')
    ap.add_argument('--fb', action='store_true', help='Export Facebook Reels ?preset=fb MP4 (< 20 MB)')
    ap.add_argument('--carousel', default=None, help='Comma-separated timestamps for 4:5 FB Carousel slides (e.g. 1.8,6.8,12.2)')
    ap.add_argument('--thumb', type=float, default=None, help='Timestamp for cover_9x16.jpg & thumb_16x9.jpg')
    ap.add_argument('--chunk', type=float, default=20.0, help='Render chunk length in seconds (default 20)')
    ap.add_argument('--workers', type=int, default=2, help='Playwright workers (default 2)')
    ap.add_argument('--max-mb', type=float, default=18.5, help='Target max MB strictly under 20 MB (default 18.5)')
    args = ap.parse_args()

    if not (args.yt or args.fb or args.carousel or args.thumb is not None):
        args.yt = True

    ep_id, dur, fps = get_episode_meta(args.ep)
    out_dir = os.path.join(ROOT, 'out', ep_id)
    os.makedirs(out_dir, exist_ok=True)
    print(f'SIM EXPORT: {ep_id} (dur={dur}s, fps={fps}, max={args.max_mb} MB)')

    if args.yt:
        yt_out = os.path.join(out_dir, f'{ep_id}_yt_under20mb.mp4')
        mb = render_chunked_mp4(args.ep, yt_out, dur, fps, args.audio, query='', chunk_s=args.chunk, workers=args.workers, max_mb=args.max_mb)
        print(f'  YT Shorts MP4 : {os.path.relpath(yt_out, ROOT)} ({mb:.2f} MB < 20 MB PASS)')

    if args.fb:
        fb_out = os.path.join(out_dir, f'{ep_id}_fb_under20mb.mp4')
        mb = render_chunked_mp4(args.ep, fb_out, dur, fps, args.audio, query='preset=fb', chunk_s=args.chunk, workers=args.workers, max_mb=args.max_mb)
        print(f'  FB Reels  MP4 : {os.path.relpath(fb_out, ROOT)} ({mb:.2f} MB < 20 MB PASS)')

    if args.carousel:
        slides = export_carousel(args.ep, os.path.join(out_dir, 'carousel_fb'), args.carousel)
        print(f'  FB Carousel   : {len(slides)} slides (1080x1350 4:5) -> out/{ep_id}/carousel_fb/')

    if args.thumb is not None:
        cov, th = export_thumbs(args.ep, os.path.join(out_dir, 'thumbs'), args.thumb)
        print(f'  Covers        : {os.path.relpath(cov, ROOT)}, {os.path.relpath(th, ROOT)}')

    print('SIM EXPORT DONE.')


if __name__ == '__main__':
    main()
