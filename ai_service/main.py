from fastapi import FastAPI, HTTPException, UploadFile, File
from pydantic import BaseModel
import uvicorn
import os
import shutil
import tempfile
import threading
from dotenv import load_dotenv
from sentence_transformers import SentenceTransformer
import faiss
import numpy as np
import whisper

load_dotenv()

app = FastAPI()

# Load Models
print("Loading semantic model...")
model = SentenceTransformer('all-MiniLM-L6-v2')
print("Loading Whisper model...")
whisper_model = whisper.load_model("base")

# FAISS index, saved to disk after every change and reloaded on startup
dimension = 384  # Output dimension of all-MiniLM-L6-v2
index = faiss.IndexFlatL2(dimension)
experience_ids = []  # MongoDB Experience ID at each FAISS position
index_lock = threading.Lock()  # FastAPI runs sync endpoints in parallel threads

INDEX_FILE = os.getenv("AI_INDEX_FILE") or os.path.join(os.path.dirname(os.path.abspath(__file__)), "data", "index.npz")

def save_index():
    # shortcut: rewrites the whole file on each add, switch to a vector database past ~100k experiences
    os.makedirs(os.path.dirname(os.path.abspath(INDEX_FILE)), exist_ok=True)
    tmp_path = INDEX_FILE + ".tmp"
    with open(tmp_path, "wb") as f:
        np.savez(f, vectors=index.reconstruct_n(0, index.ntotal), ids=np.array(experience_ids))
    os.replace(tmp_path, INDEX_FILE)  # atomic, so a crash mid-write keeps the previous file

if os.path.exists(INDEX_FILE):
    with np.load(INDEX_FILE) as saved:
        index.add(saved["vectors"])
        experience_ids = saved["ids"].tolist()
    print(f"Loaded {index.ntotal} indexed experiences")

class TextInput(BaseModel):
    text: str
    experience_id: str | None = None

class SearchInput(BaseModel):
    text: str
    top_k: int = 5

@app.get("/")
def read_root():
    return {"message": "HealNet AI Service Running"}

@app.post("/index")
def add_to_index(input: TextInput):
    if not input.experience_id:
        raise HTTPException(status_code=400, detail="Experience ID required for indexing")
    
    embedding = model.encode([input.text])
    with index_lock:
        index.add(np.array(embedding).astype('float32'))
        experience_ids.append(input.experience_id)
        save_index()
        return {"message": "Indexed successfully", "faiss_id": index.ntotal - 1}

@app.post("/search")
def search_similar(input: SearchInput):
    if index.ntotal == 0:
        return {"results": []}
        
    query_vector = model.encode([input.text])
    with index_lock:
        D, I = index.search(np.array(query_vector).astype('float32'), input.top_k)
    
    results = []
    for i in range(len(I[0])):
        idx = I[0][i]
        if idx != -1:
            results.append({
                "experience_id": experience_ids[idx],
                "score": float(D[0][i])
            })
            
    return {"results": results}

@app.post("/summarize")
def summarize_symptoms(input: TextInput):
    mock_summary = f"Based on the symptoms '{input.text}', similar cases often involve consultation with a specialist. Common treatments include rest and hydration. Please consult a doctor for accurate diagnosis."
    return {"summary": mock_summary}

@app.post("/transcribe")
async def transcribe_audio(file: UploadFile = File(...)):
    try:
        # Save temporary file
        suffix = os.path.splitext(file.filename)[1]
        with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
            shutil.copyfileobj(file.file, tmp)
            tmp_path = tmp.name

        # Transcribe
        result = whisper_model.transcribe(tmp_path)
        
        # Cleanup
        os.remove(tmp_path)
        
        return {"text": result["text"]}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)
