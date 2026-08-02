"""
SmartTraffic CV API — OpenCV + YOLO (hiari) kupitia detector.py.

POST /detect — JSON { "image_b64": "<optional>" }.
Bila picha: matokeo ya stub random. Na picha: OpenCV, au YOLO ikiwa imesakinishwa.

Run: uvicorn main:app --host 0.0.0.0 --port 8001

Mazingira:
  USE_YOLO=0        — lazima OpenCV heuristic
  YOLO_MODEL=...   — njia ya .pt (chaguo-msingi yolov8n.pt)
"""
from __future__ import annotations

from typing import Any, Optional

from fastapi import Body, FastAPI
from pydantic import BaseModel

from detector import analyze_to_dict

app = FastAPI(title="SmartTraffic CV", version="0.2.0")


class DetectRequest(BaseModel):
    image_b64: Optional[str] = None


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/detect")
def detect(body: DetectRequest = Body(default_factory=DetectRequest)) -> dict[str, Any]:
    return analyze_to_dict(body.image_b64)
