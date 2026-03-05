"""
Frame Mapper — Script CHOP for TouchDesigner
Maps gesture_id to FBX animation frame ranges with smooth blending.

Setup:
1. Create a Script CHOP, paste this into Callbacks
2. Connect gesture_out Null CHOP as reference (not wired input)
3. Wire output to FBX SOP's Index parameter via expression:
   op('frame_mapper')['target_frame']
"""

# ── Clip frame ranges ──
# Adjust these to match your Blender timeline layout
# Format: gesture_id → (start_frame, end_frame, is_loop)

CLIP_RANGES = {
    0: (0,   150, True),     # none → idle loop
    1: (0,   150, True),     # idle → idle loop
    2: (151, 210, False),    # wave_hello
    3: (211, 280, False),    # happy_reaction
    4: (281, 350, False),    # shy_reaction
    5: (351, 410, False),    # reach_hand
    6: (411, 470, False),    # surprised
    7: (471, 530, False),    # angry_pout
    8: (531, 590, False),    # blow_kiss
    9: (591, 650, False),    # clap_hands
}

IDLE_CLIP_ID = 1
BLEND_SPEED = 5.0

_current_clip = 0
_current_frame = 0.0
_blending = False
_blend_progress = 0.0
_prev_frame = 0.0


def onCook(scriptOp):
    global _current_clip, _current_frame
    global _blending, _blend_progress, _prev_frame

    gesture_chop = op('gesture_out')
    if gesture_chop is None:
        return

    try:
        gesture_id = int(gesture_chop['gesture_id'])
    except:
        gesture_id = 0

    dt = 1.0 / max(me.time.rate, 1)

    if gesture_id != _current_clip:
        _prev_frame = _current_frame
        _current_clip = gesture_id
        start = CLIP_RANGES.get(gesture_id, (0, 150, True))[0]
        _current_frame = float(start)
        _blending = True
        _blend_progress = 0.0

    start, end, loop = CLIP_RANGES.get(_current_clip, (0, 150, True))
    _current_frame += me.time.rate * dt

    if _current_frame > end:
        if loop:
            _current_frame = float(start)
        else:
            _current_frame = float(end)
            _current_clip = IDLE_CLIP_ID
            start_idle = CLIP_RANGES[IDLE_CLIP_ID][0]
            _current_frame = float(start_idle)

    if _blending:
        _blend_progress += BLEND_SPEED * dt
        if _blend_progress >= 1.0:
            _blending = False
            _blend_progress = 1.0
        output_frame = _prev_frame + (_current_frame - _prev_frame) * _blend_progress
    else:
        output_frame = _current_frame

    scriptOp.clear()

    f = scriptOp.appendChan('target_frame')
    f[0] = output_frame

    c = scriptOp.appendChan('current_clip')
    c[0] = float(_current_clip)

    l = scriptOp.appendChan('is_looping')
    l[0] = 1.0 if CLIP_RANGES.get(_current_clip, (0, 0, True))[2] else 0.0

    b = scriptOp.appendChan('is_blending')
    b[0] = 1.0 if _blending else 0.0
