#!/usr/bin/env python3
"""cine3d PHÒNG MÔ PHỎNG 3D — 0-token Episode Scaffolder + COPPA Safety Linter + ElevenLabs Beats Generator.

Usage:
  python3 tools/scaffold_sim.py episodes/<id>.sim.json [--check-only]

Reads a declarative `<id>.sim.json` blueprint and produces:
  1. episodes/<id>.beats.json  (ready for `tools/voice.py need` -> owner ElevenLabs approval -> `voice.py record` -> `voice.py build`)
  2. episodes/<id>.js          (100% code-driven 3D `pack: 'sim'` episode synced to real `times.json` when available, or estimated timings)

Built-in Guardrails:
  - COPPA 2026 Keyword Guard: blocks 'cho bé', 'bạn nhỏ', 'thiếu nhi', 'trẻ em', 'cấp 1', 'tiểu học', 'kids', 'children' in all public text.
  - Subtitle Uniformity Guard: forces clean single-style Karaoke cues (<= 9 words/cue, no rainbow color jumping).
  - HUD Conciseness Guard: warns if top stat boxes exceed spacious 2-line limit.
"""
import argparse
import json
import math
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

COPPA_BANNED = [
    r'\bcho\s+bé\b',
    r'\bbạn\s+nhỏ\b',
    r'\bthiếu\s+nhi\b',
    r'\btrẻ\s+em\b',
    r'\bcấp\s*1\b',
    r'\btiểu\s+học\b',
    r'\bmầm\s+non\b',
    r'\bfor\s+kids\b',
    r'\bkids\b',
    r'\bchildren\b',
]
COPPA_RE = re.compile('|'.join(COPPA_BANNED), re.IGNORECASE | re.UNICODE)

# Subtle sci-fi "Hệ Thống Phòng Mô Phỏng" FFmpeg filter for SYSTEM lines
SYSTEM_AF = 'highpass=f=300,lowpass=f=3400,acompressor=threshold=-16dB:ratio=4:attack=5:release=60,aecho=0.8:0.85:18:0.18'


def walk_strings(obj, path='$'):
    if isinstance(obj, str):
        yield path, obj
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            yield from walk_strings(v, f'{path}[{i}]')
    elif isinstance(obj, dict):
        for k, v in obj.items():
            yield from walk_strings(v, f'{path}.{k}')


def check_coppa(spec):
    hits = []
    for path, txt in walk_strings(spec):
        m = COPPA_RE.search(txt)
        if m:
            hits.append((path, m.group(0), txt[:80]))
    return hits


def check_hud(spec):
    warns = []
    for i, b in enumerate(spec.get('hudBeats', [])):
        for side in ('left', 'right'):
            box = b.get(side)
            if not box:
                continue
            val = str(box.get('value', ''))
            sub = str(box.get('sub', ''))
            if len(val) > 12:
                warns.append(f'hudBeats[{i}].{side}.value too long ({len(val)} chars): "{val}"')
            if len(sub.split()) > 5:
                warns.append(f'hudBeats[{i}].{side}.sub has >5 words ({len(sub.split())}): "{sub}"')
    return warns


def estimate_dur(text):
    words = [w for w in re.split(r'\s+', text.strip()) if w]
    # Natural Vietnamese STEM narrator cadence (~4.3 words/s + breath margin)
    return round(max(1.05, len(words) / 4.35 + 0.25), 2)


def split_karaoke_cues(text, t0, t1, max_words=8):
    words = [w for w in re.split(r'\s+', text.strip()) if w]
    if not words:
        return []
    # Split on clause punctuation or max_words ceiling
    groups = []
    cur = []
    for w in words:
        cur.append(w)
        ends_clause = bool(re.search(r'[.,?!;:]$', w))
        if len(cur) >= max_words or (ends_clause and len(cur) >= 4):
            groups.append(cur)
            cur = []
    if cur:
        if groups and len(cur) <= 2 and len(groups[-1]) + len(cur) <= max_words + 1:
            groups[-1].extend(cur)
        else:
            groups.append(cur)

    weights = [sum(max(2, len(re.sub(r'[.,?!;:]', '', w))) for w in grp) for grp in groups]
    tot = max(1, sum(weights))
    span = max(0.2, t1 - t0)
    cues = []
    acc = t0
    for idx, (grp, wgt) in enumerate(zip(groups, weights)):
        dt = span * (wgt / tot)
        c_end = t1 if idx == len(groups) - 1 else round(acc + dt - 0.02, 2)
        cues.append({'t0': round(acc, 2), 't1': round(max(acc + 0.15, c_end), 2), 'words': grp})
        acc += dt
    return cues


def build_beats_json(spec):
    ep_id = spec['id']
    beats = []
    for i, line in enumerate(spec.get('lines', [])):
        bid = line.get('id') or f'l{i + 1:02d}'
        who = line.get('who', 'narrator').lower()
        spk = line.get('spk') or ('SYSTEM' if who == 'system' else 'NARRATOR')
        entry = {
            'id': bid,
            'who': who,
            'spk': spk,
            'text': line['text'],
        }
        if line.get('say'):
            entry['say'] = line['say']
        if line.get('gap') is not None:
            entry['gap'] = float(line['gap'])
        elif i == 0:
            entry['gap'] = 0.35
        else:
            entry['gap'] = 0.28
        if spk == 'SYSTEM':
            entry['af'] = line.get('af', SYSTEM_AF)
        if line.get('tension') is not None:
            entry['tension'] = line['tension']
        if line.get('impact'):
            entry['impact'] = line['impact']
        beats.append(entry)

    return {
        'id': ep_id,
        'channel': 'sim',
        'pack': 'sim',
        'title': spec.get('title', ep_id),
        'mode': spec.get('mode', 'shorts'),
        'music': spec.get('music', 'none'),
        'foley': spec.get('foley', 'off'),
        'beats': beats,
        'sfx': spec.get('sfx', []),
    }


def load_real_times(ep_id):
    p = os.path.join(ROOT, 'out', ep_id, 'audio', 'times.json')
    if not os.path.exists(p):
        return None
    try:
        return json.load(open(p, encoding='utf-8'))
    except Exception:
        return None


def compute_timeline(spec, beats_doc):
    ep_id = spec['id']
    real = load_real_times(ep_id)
    timed = []
    if real and isinstance(real.get('lines'), list) and len(real['lines']) == len(beats_doc['beats']):
        for b, rl in zip(beats_doc['beats'], real['lines']):
            timed.append({'id': b['id'], 'text': b['text'], 't0': float(rl['t0']), 't1': float(rl['t1'])})
        dur = float(real.get('dur') or (timed[-1]['t1'] + 2.2))
        return timed, round(dur, 2), True

    cur_t = 0.0
    for b in beats_doc['beats']:
        cur_t += float(b.get('gap', 0.28))
        d = estimate_dur(b['text'])
        timed.append({'id': b['id'], 'text': b['text'], 't0': round(cur_t, 2), 't1': round(cur_t + d, 2)})
        cur_t += d
    end_pad = float(spec.get('endPad', 2.4))
    dur = float(spec.get('dur') or round(cur_t + end_pad, 2))
    return timed, dur, False


def build_episode_js(spec, timed_lines, dur, is_real_audio):
    ep_id = spec['id']
    cues = []
    for ln in timed_lines:
        cues.extend(split_karaoke_cues(ln['text'], ln['t0'], ln['t1']))

    set_opts = {
        'bg': spec.get('bg', '#020813'),
        'cxWorld': spec.get('cxWorld', -0.17),
        'cyWorld': spec.get('cyWorld', 0.16),
    }
    if spec.get('sim'):
        set_opts['sim'] = spec['sim']
        set_opts['cubeOpts'] = spec.get('cubeOpts', {'human': True, 'clamps': True, 'glass': True})
        if spec.get('simOpts'):
            set_opts['simOpts'] = spec['simOpts']
        set_opts['keyframes'] = spec.get('keyframes', [])
    if spec.get('scenes'):
        set_opts['scenes'] = spec['scenes']

    overlays = []
    # 1. Top HUD (+ ?preset=fb Mute-First Hook Banner support!)
    overlays.append({
        'kind': 'simHud',
        't0': 0,
        't1': dur,
        'brand': spec.get('brand', 'PHÒNG MÔ PHỎNG 3D'),
        'fbHook': spec.get('fbHook', spec.get('title', '')),
        'fbHookEnd': spec.get('fbHookEnd', 5.5),
        'totalSteps': spec.get('totalSteps', max(1, len(spec.get('hudBeats', [])))),
        'clocks': spec.get('clocks', [{'t0': 0, 't1': dur, 's0': 0, 's1': int(dur)}]),
        'beats': spec.get('hudBeats', []),
    })

    # 2. Optional Rulers
    for r in spec.get('rulers', []):
        overlays.append({'kind': 'simRuler', **r})

    # 3. Callouts (pills, gauges, pointers, vs cards, barograph, jet)
    if spec.get('callouts'):
        overlays.append({'kind': 'simCallouts', 't0': 0, 't1': dur, 'items': spec['callouts']})

    # 4. Uniform Single-Color Karaoke Captions (white + warm gold #FACC15 active word)
    ec = spec.get('endCard')
    ec_t0 = ec.get('t0', round(max(0, dur - 2.6), 2)) if ec else None
    cap_end = round(timed_lines[-1]['t1'] + 0.12, 2) if timed_lines else dur
    if ec_t0 is not None:
        # Ensure clean gap between final caption cue and EndCard
        ec_t0 = round(max(ec_t0, cap_end + 0.08), 2)
        if ec_t0 >= dur - 1.2:
            # Clamp cues gracefully if user explicitly fixed a short dur
            ec_t0 = ec.get('t0', round(max(0, dur - 2.4), 2))
            cap_end = round(ec_t0 - 0.12, 2)
            cues = [c for c in cues if c['t0'] < cap_end]
            for c in cues:
                if c['t1'] > cap_end:
                    c['t1'] = cap_end
    overlays.append({
        'kind': 'simCaptions',
        't0': 0,
        't1': cap_end,
        'y': spec.get('captionY', 1460),
        'activeColor': '#facc15',
        'cues': cues,
    })

    # 5. Monetization & Binge End-Card (COPPA-clean + ?preset=fb Save Pill)
    if ec:
        overlays.append({
            'kind': 'simEndCard',
            't0': ec_t0,
            't1': dur,
            'line1': ec.get('line1', 'BÌNH LUẬN ĐÁP ÁN · ĐÁP ÁN CHUẨN Ở GHIM BÌNH LUẬN'),
            'nextEp': ec.get('nextEp', '▶ TẬP TIẾP THEO · PHÒNG MÔ PHỎNG 3D'),
            'monetizeSlot': ec.get('monetizeSlot', 'SỔ TAY KHOA HỌC 3D · LINK BIO'),
            'fbSaveSlot': ec.get('fbSaveSlot', 'LƯU LẠI ĐỂ KIỂM TRA · XEM GHIM'),
        })

    ep_obj = {
        'id': ep_id,
        'pack': 'sim',
        'set': 'sim',
        'fps': int(spec.get('fps', 30)),
        'dur': dur,
        'ss': float(spec.get('ss', 0.72)),
        'msaa': int(spec.get('msaa', 1)),
        'dof': 0,
        'assets': spec.get('assets', []),
        'setOpts': set_opts,
        'shots': [{
            't0': 0,
            't1': dur,
            'cam': 'wide',
            'free': {'from': [0, 0, 10], 'to': [0, 0, 10], 'at': [0, 0, 0], 'f': 58.9, 'dof': 0},
        }],
        'lines': [],
        'overlays': overlays,
    }

    banner = (
        f"// AUTO-GENERATED by tools/scaffold_sim.py from episodes/{ep_id}.sim.json\n"
        f"// Mode: 100% Code-Driven 3D Animation (NO Veo/Flow) | Audio Sync: {'REAL times.json' if is_real_audio else 'ESTIMATED (silent preview)'}\n"
        f"// COPPA Guard: PASS | Subtitle Style: Single-Color Uniform (#FACC15 active)\n\n"
    )
    return banner + 'export default ' + json.dumps(ep_obj, ensure_ascii=False, indent=2) + ';\n'


def main():
    ap = argparse.ArgumentParser(description='Scaffold a PHÒNG MÔ PHỎNG 3D episode from declarative .sim.json')
    ap.add_argument('spec_path', help='Path to episodes/<id>.sim.json')
    ap.add_argument('--check-only', action='store_true', help='Only run COPPA & HUD lint without writing files')
    args = ap.parse_args()

    spec_p = os.path.abspath(args.spec_path)
    spec = json.load(open(spec_p, encoding='utf-8'))
    ep_id = spec['id']

    coppa_hits = check_coppa(spec)
    if coppa_hits:
        print(f'COPPA GUARD FAIL ({len(coppa_hits)} banned phrase(s) detected in {ep_id}):')
        for path, kw, snippet in coppa_hits:
            print(f'  - {path}: matched "{kw}" in "{snippet}"')
        sys.exit(2)

    hud_warns = check_hud(spec)
    for w in hud_warns:
        print(f'HUD WARN: {w}')

    beats_doc = build_beats_json(spec)
    timed, dur, is_real = compute_timeline(spec, beats_doc)

    if args.check_only:
        print(f'CHECK PASS: {ep_id} | {len(beats_doc["beats"])} lines | est_dur={dur}s | COPPA=0 hits | HUD_warns={len(hud_warns)}')
        sys.exit(0)

    beats_out = os.path.join(ROOT, 'episodes', f'{ep_id}.beats.json')
    ep_out = os.path.join(ROOT, 'episodes', f'{ep_id}.js')
    with open(beats_out, 'w', encoding='utf-8') as f:
        json.dump(beats_doc, f, ensure_ascii=False, indent=2)
        f.write('\n')
    js_src = build_episode_js(spec, timed, dur, is_real)
    with open(ep_out, 'w', encoding='utf-8') as f:
        f.write(js_src)

    print(f'SCAFFOLD PASS: {ep_id}')
    print(f'  COPPA Guard : PASS (0 banned phrases)')
    print(f'  Beats JSON  : {os.path.relpath(beats_out, ROOT)} ({len(beats_doc["beats"])} lines -> run `voice.py need` for ElevenLabs quote)')
    print(f'  Episode JS  : {os.path.relpath(ep_out, ROOT)} (dur={dur}s, sync={"REAL" if is_real else "ESTIMATED"})')


if __name__ == '__main__':
    main()
