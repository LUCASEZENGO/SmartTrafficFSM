"""
OpenCV + YOLO pipeline for /detect.

- Ambulance: utambuzi wa rangi (nyekundu + nyeupe + beacon ya bluu) kwenye frame.
- YOLO: magari ya kawaida; basi/lori kama large_vehicle emergency proxy.
"""
from __future__ import annotations

import base64
import os
import random
from typing import Any, NamedTuple

import cv2
import numpy as np

# COCO classes (YOLOv8 default): 2 car, 3 motorcycle, 5 bus, 7 truck
VEHICLE_CLASS_IDS = {2, 3, 5, 7}
EMERGENCY_CLASS_IDS = set() # Restricted to ambulance via CV only

_yolo_model: Any = None
_yolo_load_error: str | None = None


class DetectResult(NamedTuple):
    ns_density: float
    ew_density: float
    emergency: bool
    emergency_lane: str | None
    emergency_vehicle: str | None  # "ambulance" | "police" | "fire_truck" | "vvip" | None
    source: str


def _clamp01(x: float) -> float:
    return max(0.0, min(1.0, float(x)))


def decode_bgr(image_b64: str | None) -> np.ndarray | None:
    if not image_b64:
        return None
    try:
        raw = base64.b64decode(image_b64, validate=False)
        arr = np.frombuffer(raw, dtype=np.uint8)
        bgr = cv2.imdecode(arr, cv2.IMREAD_COLOR)
        if bgr is None or bgr.size == 0:
            return None
        return bgr
    except Exception:
        return None


def _edge_density(gray: np.ndarray) -> float:
    if gray.size == 0:
        return 0.0
    small = cv2.resize(gray, (160, 160), interpolation=cv2.INTER_AREA)
    edges = cv2.Canny(small, 60, 140)
    return float(np.mean(edges)) / 255.0


def _lane_from_xy(x: float, y: float, w: int, h: int) -> str | None:
    cx, cy = w / 2, h / 2
    dx, dy = abs(x - cx), abs(y - cy)
    if max(dx, dy) < min(w, h) * 0.08:
        return None
    if dy > dx * 1.05:
        return "north" if y < cy else "south"
    if dx > dy * 1.05:
        return "west" if x < cx else "east"
    return None


def detect_emergency_vehicle_cv(bgr: np.ndarray) -> tuple[bool, str | None, str | None]:
    """
    Detects simulation emergency vehicles based on color profiles and beacons.
    Returns: (detected, lane, vehicle_type)
    """
    h, w = bgr.shape[:2]
    scale = min(1.0, 320 / max(w, h))
    small = cv2.resize(bgr, (int(w * scale), int(h * scale)), interpolation=cv2.INTER_AREA)
    hsv = cv2.cvtColor(small, cv2.COLOR_BGR2HSV)

    # 1. Beacons (Red & Blue flashing)
    lower_red1, upper_red1 = np.array([0, 150, 150]), np.array([10, 255, 255])
    lower_red2, upper_red2 = np.array([160, 150, 150]), np.array([180, 255, 255])
    red_mask = cv2.bitwise_or(cv2.inRange(hsv, lower_red1, upper_red1), cv2.inRange(hsv, lower_red2, upper_red2))
    
    lower_blue, upper_blue = np.array([100, 150, 150]), np.array([130, 255, 255])
    blue_mask = cv2.inRange(hsv, lower_blue, upper_blue)
    
    beacons = cv2.bitwise_or(red_mask, blue_mask)

    # 2. Body Colors
    # White (Ambulance)
    white_mask = cv2.inRange(hsv, np.array([0, 0, 200]), np.array([180, 40, 255]))
    # Black (Police/VVIP)
    black_mask = cv2.inRange(hsv, np.array([0, 0, 0]), np.array([180, 255, 30]))
    # Fire Red (Fire Truck) - High saturation red
    fire_mask = cv2.bitwise_or(cv2.inRange(hsv, np.array([0, 180, 100]), np.array([10, 255, 255])),
                                cv2.inRange(hsv, np.array([170, 180, 100]), np.array([180, 255, 255])))

    # Find candidate contours from beacons
    contours, _ = cv2.findContours(cv2.dilate(beacons, np.ones((3,3))), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    
    sh, sw = small.shape[:2]
    min_area = (sh * sw) * 0.0005 # Small because beacons are small
    
    for c in contours:
        if cv2.contourArea(c) < min_area:
            continue
        
        # Expand ROI to check body color around the beacon
        x, y, mw, mh = cv2.boundingRect(c)
        roi_padding = 20
        x1, y1 = max(0, x - roi_padding), max(0, y - roi_padding)
        x2, y2 = min(sw, x + mw + roi_padding), min(sh, y + mh + roi_padding)
        
        roi_white = white_mask[y1:y2, x1:x2]
        roi_black = black_mask[y1:y2, x1:x2]
        roi_fire = fire_mask[y1:y2, x1:x2]
        
        vtype = "ambulance"
        if np.count_nonzero(roi_fire) > 100:
            vtype = "fire_truck"
        elif np.count_nonzero(roi_black) > 100:
            vtype = "police"
        elif np.count_nonzero(roi_white) > 100:
            vtype = "ambulance"
        else:
            # Check for VVIP (Black body + White/Blue strobes)
            # vvip body is very dark black
            if np.count_nonzero(roi_black) > 50:
                vtype = "vvip"
            else:
                continue

        cx = (x + mw/2) / scale
        cy = (y + mh/2) / scale
        lane = _lane_from_xy(cx, cy, w, h)
        return True, lane, vtype

    return False, None, None


def analyze_opencv_only(bgr: np.ndarray) -> DetectResult:
    h, w = bgr.shape[:2]
    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    cx, cy = w // 2, h // 2
    mw = max(24, w // 8)
    mh = max(24, h // 8)

    north = gray[0:cy, max(0, cx - mw) : min(w, cx + mw)]
    south = gray[cy:h, max(0, cx - mw) : min(w, cx + mw)]
    west = gray[max(0, cy - mh) : min(h, cy + mh), 0:cx]
    east = gray[max(0, cy - mh) : min(h, cy + mh), cx:w]

    n, s, we, ea = map(_edge_density, (north, south, west, east))
    ns_raw = (n + s) / 2.0
    ew_raw = (we + ea) / 2.0
    ns_density = _clamp01(ns_raw * 4.5)
    ew_density = _clamp01(ew_raw * 4.5)

    detected, lane, vtype = detect_emergency_vehicle_cv(bgr)
    if detected:
        return DetectResult(ns_density, ew_density, True, lane, vtype, "opencv_emergency")

    return DetectResult(ns_density, ew_density, False, None, None, "opencv_heuristic")


def _get_yolo() -> Any | None:
    global _yolo_model, _yolo_load_error
    if os.environ.get("USE_YOLO", "1").lower() in ("0", "false", "no"):
        return None
    if _yolo_load_error is not None:
        return None
    if _yolo_model is not None:
        return _yolo_model
    try:
        from ultralytics import YOLO

        path = os.environ.get("YOLO_MODEL", "yolov8n.pt")
        _yolo_model = YOLO(path)
        return _yolo_model
    except Exception as e:
        _yolo_load_error = str(e)
        return None


def analyze_yolo(bgr: np.ndarray) -> DetectResult:
    model = _get_yolo()
    if model is None:
        return analyze_opencv_only(bgr)

    h, w = bgr.shape[:2]
    results = model.predict(bgr, imgsz=416, verbose=False, conf=0.25)
    r0 = results[0]
    if r0.boxes is None or len(r0.boxes) == 0:
        return DetectResult(0.12, 0.12, False, None, None, "yolo_empty")

    counts_ns = {"north": 0, "south": 0}
    counts_ew = {"east": 0, "west": 0}
    emergency = False
    emergency_lane: str | None = None

    xyxy = r0.boxes.xyxy.cpu().numpy()
    cls = r0.boxes.cls.cpu().numpy().astype(int)
    conf = r0.boxes.conf.cpu().numpy()

    for box, c, cf in zip(xyxy, cls, conf):
        if c not in VEHICLE_CLASS_IDS:
            continue
        x1, y1, x2, y2 = box
        cx_, cy_ = (x1 + x2) / 2, (y1 + y2) / 2
        lane = _lane_from_xy(cx_, cy_, w, h)
        if lane in counts_ns:
            counts_ns[lane] += 1
        elif lane in counts_ew:
            counts_ew[lane] += 1
        if c in EMERGENCY_CLASS_IDS and cf >= 0.55 and lane:
            emergency = True
            emergency_lane = lane

    max_per_side = max(1, (h + w) // 400)
    ns_count = counts_ns["north"] + counts_ns["south"]
    ew_count = counts_ew["east"] + counts_ew["west"]
    ns_density = _clamp01(ns_count / (2 * max_per_side))
    ew_density = _clamp01(ew_count / (2 * max_per_side))

    if emergency and emergency_lane is None:
        emergency = False

    ev: str | None = None # Ambulance is handled by _merge_ambulance
    return DetectResult(ns_density, ew_density, emergency, emergency_lane, ev, "yolo")


def _merge_emergency(bgr: np.ndarray, base: DetectResult) -> DetectResult:
    detected, lane, vtype = detect_emergency_vehicle_cv(bgr)
    if not detected:
        return base
    lane = lane or base.emergency_lane
    src = base.source + "+emergency_cv"
    return DetectResult(
        base.ns_density,
        base.ew_density,
        True,
        lane,
        vtype,
        src,
    )


def analyze(image_b64: str | None) -> DetectResult:
    bgr = decode_bgr(image_b64)
    if bgr is None:
        ns = random.uniform(0.15, 0.92)
        ew = random.uniform(0.15, 0.92)
        emergency = random.random() < 0.16
        lane = random.choice(["north", "south", "east", "west"]) if emergency else None
        vtype = random.choice(["ambulance", "police", "fire_truck", "vvip"]) if emergency else None
        return DetectResult(ns, ew, emergency, lane, vtype, "stub_random")

    if _get_yolo() is not None:
        return _merge_emergency(bgr, analyze_yolo(bgr))
    return _merge_emergency(bgr, analyze_opencv_only(bgr))


def analyze_to_dict(image_b64: str | None) -> dict[str, Any]:
    r = analyze(image_b64)
    return {
        "ns_density": round(r.ns_density, 3),
        "ew_density": round(r.ew_density, 3),
        "emergency": r.emergency,
        "emergency_lane": r.emergency_lane,
        "emergency_vehicle": r.emergency_vehicle,
        "source": r.source,
    }
