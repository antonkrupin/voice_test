from fastapi import FastAPI, UploadFile, File
from faster_whisper import WhisperModel
import tempfile, os

app = FastAPI()
# Загружаем модель medium на видеокарту RTX 2060 Super (займет ~2 ГБ VRAM)
model = WhisperModel("medium", device="cuda", compute_type="float16")

@app.post("/transcribe")
async def transcribe(file: UploadFile = File(...)):
    with tempfile.NamedTemporaryFile(delete=False, suffix=".webm") as tmp:
        tmp.write(await file.read())
        tmp_path = tmp.name

    try:
        # initial_prompt настраивает Whisper на медицинскую терминологию УЗИ
        segments, _ = model.transcribe(
            tmp_path, 
            language="ru",
            initial_prompt="Протокол УЗИ: печень, правая доля, левая доля, воротная вена, селезеночная вена, желчный пузырь, холедох, поджелудочная железа, почка, паренхима, селезенка, мм, см, эхогенность, конкременты, заключение."
        )
        text = " ".join([s.text for s in segments]).strip()
        return {"text": text}
    finally:
        os.remove(tmp_path)

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8000)