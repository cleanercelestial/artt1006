"""
TouchDesigner ↔ UE5 OSC Bridge
管理 TouchDesigner 與 Unreal Engine 5 之間的 OSC 通訊

OSC 訊息格式：
  TD → UE5:
    /companion/gesture      <gesture_name> <confidence>
    /companion/lookat       <x> <y> <z>
    /companion/emotion      <emotion_name>
    /companion/animation    <clip_name> <blend_time>

  UE5 → TD:
    /companion/state        <current_state>
    /companion/anim_done    <clip_name>
"""

# ── OSC 設定 ──
UE5_IP = '127.0.0.1'
UE5_PORT_SEND = 9000       # TD → UE5
UE5_PORT_RECEIVE = 9001    # UE5 → TD

# ── 動畫對照表 ──
GESTURE_TO_ANIMATION = {
    'wave_hello':     ('wave_hello',      0.3),
    'happy_reaction': ('happy_reaction',  0.5),
    'shy_reaction':   ('shy_reaction',    0.5),
    'reach_hand':     ('reach_hand',      0.3),
    'angry_pout':     ('angry_pout',      0.4),
    'blow_kiss':      ('blow_kiss',       0.3),
    'clap_hands':     ('clap_hands',      0.3),
    'surprised':      ('surprised',       0.2),
    'idle':           ('idle_breathe',    1.0),
    'none':           ('idle_breathe',    1.0),
}

# ── 情緒映射 ──
GESTURE_TO_EMOTION = {
    'wave_hello':     'friendly',
    'happy_reaction': 'happy',
    'shy_reaction':   'shy',
    'reach_hand':     'curious',
    'angry_pout':     'upset',
    'blow_kiss':      'love',
    'clap_hands':     'excited',
    'surprised':      'surprised',
    'idle':           'neutral',
    'none':           'neutral',
}


_last_sent_gesture = None


def send_gesture_to_ue5(gesture_data):
    """
    將手勢資料透過 OSC 傳送到 UE5。
    在 CHOP Execute DAT 的 onValueChange 中呼叫。

    gesture_data: dict from gesture_recognition.process_frame()
    """
    global _last_sent_gesture

    gesture_name = gesture_data['gesture_name']
    confidence = gesture_data['confidence']

    if gesture_name == _last_sent_gesture and gesture_name == 'idle':
        return

    _last_sent_gesture = gesture_name

    osc_out = op('osc_out')

    # 傳送動畫指令
    anim_name, blend_time = GESTURE_TO_ANIMATION.get(
        gesture_name, ('idle_breathe', 1.0)
    )
    osc_out.sendOSC('/companion/animation', anim_name, blend_time)

    # 傳送手勢資訊
    osc_out.sendOSC('/companion/gesture', gesture_name, confidence)

    # 傳送情緒狀態
    emotion = GESTURE_TO_EMOTION.get(gesture_name, 'neutral')
    osc_out.sendOSC('/companion/emotion', emotion)

    # 傳送視線目標（手掌位置）
    if gesture_data.get('hand_detected'):
        osc_out.sendOSC(
            '/companion/lookat',
            gesture_data['palm_x'],
            gesture_data['palm_y'],
            gesture_data['palm_z'],
        )


def on_ue5_message(address, *args):
    """
    接收 UE5 回傳的 OSC 訊息。
    在 OSC In DAT 的 Callback 中呼叫。
    """
    if address == '/companion/state':
        current_state = args[0] if args else 'unknown'
        op('companion_state').text = current_state

    elif address == '/companion/anim_done':
        finished_clip = args[0] if args else ''
        print(f'[UE5] Animation completed: {finished_clip}')


# ── TouchDesigner DAT Callbacks ──

def onValueChange(channel, sampleIndex, val, prev):
    """CHOP Execute DAT — 手勢值變化時觸發"""
    if channel.name == 'gesture_id':
        gesture_chop = op('gesture_recognition')
        gesture_data = {
            'gesture_name': _id_to_name(int(val)),
            'gesture_id': int(val),
            'confidence': float(gesture_chop['confidence']),
            'palm_x': float(gesture_chop['palm_x']),
            'palm_y': float(gesture_chop['palm_y']),
            'palm_z': float(gesture_chop['palm_z']),
            'hand_detected': bool(gesture_chop['hand_detected']),
        }
        send_gesture_to_ue5(gesture_data)


def _id_to_name(gesture_id):
    from gesture_recognition import GESTURES
    for name, gid in GESTURES.items():
        if gid == gesture_id:
            return name
    return 'none'
