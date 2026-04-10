from fastapi import FastAPI,Form
from fastapi.responses import JSONResponse

from rag.api.ingest import ingest_document
from rag.api.retrieve import retrieve_context

app = FastAPI(title="Justtalks rag api",version="1.0")

# ingest enpoint
@app.post("/ingest")
async def api_ingest(
    file_path: str = Form(...),
    chat_id: str = Form(...),
    document_id: str = Form(None)
):
  
    try:
       
        if document_id is None:
            import uuid
            document_id = str(uuid.uuid4())

        result = ingest_document(document_id, chat_id, file_path)
        return JSONResponse(content=result)
    except Exception as e:
        return JSONResponse(content={"status": "FAILED", "error": str(e)})


# Retrieve endpoint
@app.get("/retrieve")
async def api_retrieve(
    chat_id: str,
    query: str,
    top_k: int = 5
):
    
    try:
        result = retrieve_context(chat_id, query, top_k)
        return JSONResponse(content=result)
    except Exception as e:
        return JSONResponse(content={"status": "FAILED", "error": str(e)})
    
