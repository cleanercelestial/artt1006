"""
TouchDesigner Gesture Recognition Script
用於 Script CHOP — 從 Leap Motion CHOP 資料辨識手勢

使用方式：
1. 在 TouchDesigner 中建立 Script CHOP
2. 將此腳本貼入 Script CHOP 的 Callbacks
3. 將 Leap Motion CHOP 連接為輸入
"""

import math

# ── 手勢 ID 對照表 ──
GESTURES = {
    'none':           0,
    'idle':           1,
    'wave_hello':     2,
    'happy_reaction': 3,
    'shy_reaction':   4,
    'reach_hand':     5,
    'angry_pout':     6,
    'blow_kiss':      7,
    'clap_hands':     8,
    'surprised':      9,
    'nod_yes':       10,
    'shake_no':      11,
}

# ── 設定參數 ──
WAVE_SPEED_THRESHOLD     = 0.35
GRAB_THRESHOLD           = 0.80
PINCH_THRESHOLD          = 0.80
PUSH_VELOCITY_THRESHOLD  = 0.30
STILL_SPEED_THRESHOLD    = 0.10
CLAP_DISTANCE_THRESHOLD  = 0.06
NO_HAND_TIMEOUT_FRAMES   = 180    # 60fps × 3 秒

# ── 狀態追蹤 ──
_state = {
    'current_gesture': 'none',
    'gesture_hold_frames': 0,
    'no_hand_frames': 0,
    'prev_hand_distance': None,
    'gesture_cooldown': 0,
}

HOLD_FRAMES_REQUIRED = 6
COOLDOWN_FRAMES = 15


def vec_magnitude(v):
    return math.sqrt(sum(c * c for c in v))


def extract_hand_data(chop_input, hand_prefix='L'):
    """從 Leap Motion CHOP 提取單手資料"""
    try:
        palm_pos = [
            chop_input[f'{hand_prefix}_palmPosition_x'],
            chop_input[f'{hand_prefix}_palmPosition_y'],
            chop_input[f'{hand_prefix}_palmPosition_z'],
        ]
        palm_vel = [
            chop_input[f'{hand_prefix}_palmVelocity_x'],
            chop_input[f'{hand_prefix}_palmVelocity_y'],
            chop_input[f'{hand_prefix}_palmVelocity_z'],
        ]
        grab_strength = chop_input[f'{hand_prefix}_grabStrength']
        pinch_strength = chop_input[f'{hand_prefix}_pinchStrength']

        finger_extended = []
        for finger in ['thumb', 'index', 'middle', 'ring', 'pinky']:
            finger_extended.append(
                bool(chop_input.get(f'{hand_prefix}_{finger}_extended', 0))
            )

        return {
            'valid': True,
            'palm_position': palm_pos,
            'palm_velocity': palm_vel,
            'grab_strength': grab_strength,
            'pinch_strength': pinch_strength,
            'finger_extended': finger_extended,
            'speed': vec_magnitude(palm_vel),
        }
    except (KeyError, TypeError):
        return {'valid': False}


def classify_gesture(left_hand, right_hand):
    """根據雙手資料判斷手勢"""

    has_left = left_hand['valid']
    has_right = right_hand['valid']

    if not has_left and not has_right:
        return 'none', 0.0

    primary = right_hand if has_right else left_hand

    # ── 雙手拍手偵測 ──
    if has_left and has_right:
        dist = vec_magnitude([
            left_hand['palm_position'][i] - right_hand['palm_position'][i]
            for i in range(3)
        ])

        prev_dist = _state.get('prev_hand_distance')
        _state['prev_hand_distance'] = dist

        if prev_dist is not None:
            closing_speed = prev_dist - dist
            if dist < CLAP_DISTANCE_THRESHOLD and closing_speed > 0.02:
                return 'clap_hands', min(closing_speed * 10, 1.0)

    speed = primary['speed']
    grab = primary['grab_strength']
    pinch = primary['pinch_strength']
    fingers = primary['finger_extended']
    vel = primary['palm_velocity']

    # ── 揮手 ──
    if all(fingers) and abs(vel[0]) > WAVE_SPEED_THRESHOLD and speed > 0.4:
        return 'wave_hello', min(speed, 1.0)

    # ── 握拳 → 生氣 ──
    if grab > GRAB_THRESHOLD:
        return 'angry_pout', grab

    # ── 比心 / 飛吻 ──
    if (pinch > PINCH_THRESHOLD
            and not fingers[2] and not fingers[3] and not fingers[4]):
        return 'blow_kiss', pinch

    # ── 手掌推出 → 伸手 ──
    if all(fingers) and vel[2] < -PUSH_VELOCITY_THRESHOLD:
        return 'reach_hand', min(abs(vel[2]), 1.0)

    # ── 手快速上抬 → 驚訝 ──
    if all(fingers) and vel[1] > 0.5:
        return 'surprised', min(vel[1], 1.0)

    # ── 手張開靜止 → 開心 ──
    if all(fingers) and speed < STILL_SPEED_THRESHOLD:
        return 'happy_reaction', 0.8

    # ── 半握（害羞） ──
    if 0.3 < grab < 0.7 and speed < 0.15:
        return 'shy_reaction', 0.6

    return 'idle', 0.5


def process_frame(chop_input):
    """
    每幀呼叫一次，回傳手勢資訊 dict：
    {
        'gesture_name': str,
        'gesture_id': int,
        'confidence': float,
        'palm_x': float, 'palm_y': float, 'palm_z': float,
        'hand_detected': bool,
    }
    """
    left = extract_hand_data(chop_input, 'L')
    right = extract_hand_data(chop_input, 'R')

    gesture_name, confidence = classify_gesture(left, right)
    hand_detected = left['valid'] or right['valid']

    # 無手偵測計時
    if not hand_detected:
        _state['no_hand_frames'] += 1
        if _state['no_hand_frames'] > NO_HAND_TIMEOUT_FRAMES:
            gesture_name = 'none'
            confidence = 0.0
    else:
        _state['no_hand_frames'] = 0

    # 手勢穩定性：需持續 N 幀才確認
    if _state['gesture_cooldown'] > 0:
        _state['gesture_cooldown'] -= 1
        gesture_name = _state['current_gesture']
    elif gesture_name == _state['current_gesture']:
        _state['gesture_hold_frames'] += 1
    else:
        _state['gesture_hold_frames'] += 1
        if _state['gesture_hold_frames'] >= HOLD_FRAMES_REQUIRED:
            _state['current_gesture'] = gesture_name
            _state['gesture_hold_frames'] = 0
            _state['gesture_cooldown'] = COOLDOWN_FRAMES
        else:
            gesture_name = _state['current_gesture']

    primary = right if right.get('valid') else left if left.get('valid') else None
    palm = primary['palm_position'] if primary else [0, 0, 0]

    return {
        'gesture_name': gesture_name,
        'gesture_id': GESTURES.get(gesture_name, 0),
        'confidence': confidence,
        'palm_x': palm[0],
        'palm_y': palm[1],
        'palm_z': palm[2],
        'hand_detected': hand_detected,
    }


# ── TouchDesigner Script CHOP Callbacks ──

def onCook(scriptOp):
    """TouchDesigner 每幀呼叫"""
    chop_input = scriptOp.inputs[0] if scriptOp.inputs else None
    if chop_input is None:
        return

    result = process_frame(chop_input)

    scriptOp.clear()
    for key, value in result.items():
        chan = scriptOp.appendChan(key)
        if isinstance(value, bool):
            chan[0] = 1.0 if value else 0.0
        elif isinstance(value, str):
            chan[0] = GESTURES.get(value, 0)
        else:
            chan[0] = float(value)
