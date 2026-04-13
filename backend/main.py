from fastapi import FastAPI, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import os
import datetime

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

os.makedirs("recordings", exist_ok=True)

@app.post("/upload")
async def upload_recording(video: UploadFile = File(...)):
    timestamp = datetime.datetime.now().strftime("%Y%m%d_%H%M%S")
    # Using WebM since MediaRecorder saves WebM by default
    filename = f"video_{timestamp}.webm"
    filepath = os.path.join("recordings", filename)
    with open(filepath, "wb") as f:
        f.write(await video.read())
    return JSONResponse(content={"message": "Upload successful", "filename": filename})

@app.get("/")
def read_root():
    return {"status": "Air Writing API is running."}
