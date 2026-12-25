"""Turns PDF, Office and HTML files into Markdown with Docling."""

import logging
from io import BytesIO

from docling.datamodel.base_models import ConversionStatus, DocumentStream
from docling.document_converter import DocumentConverter
from docling.exceptions import ConversionError
from fastapi import FastAPI, HTTPException, UploadFile

app = FastAPI(title="Docling microservice")
converter = DocumentConverter()


@app.get("/health")
def health():
    return {"status": "ok"}


# A plain `def`: conversion keeps the CPU busy, so FastAPI runs it in a separate thread
# and the service can still answer other requests.
@app.post("/convert")
def convert(file: UploadFile):
    # The file is read from memory. Its name never becomes a path on disk.
    document = DocumentStream(name=file.filename or "document", stream=BytesIO(file.file.read()))
    try:
        result = converter.convert(document)
    except ConversionError as error:
        logging.warning("Conversion failed: %s", error)
        raise HTTPException(422, "it is damaged, empty or in a format it does not know") from error
    # When a page fails, Docling returns the others and calls it a partial success.
    if result.status != ConversionStatus.SUCCESS:
        raise HTTPException(422, "some of its pages could not be read, so nothing was saved")
    # By default each picture leaves an "<!-- image -->" line, which would be indexed as text.
    return {"markdown": result.document.export_to_markdown(image_placeholder="")}
