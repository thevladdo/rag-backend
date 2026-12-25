FROM python:3.13-slim

# Needed by OpenCV, which Docling uses to read scanned pages.
RUN apt-get update && apt-get install -y --no-install-recommends libgl1 libglib2.0-0 && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY requirements.txt .
# The CPU build of PyTorch: the default one for Linux brings gigabytes of GPU libraries.
RUN pip install --no-cache-dir --extra-index-url https://download.pytorch.org/whl/cpu -r requirements.txt

# Docling's models go in the image, so the first conversion needs no download.
ENV DOCLING_ARTIFACTS_PATH=/models
RUN docling-tools models download -o /models layout tableformer rapidocr

COPY app.py .
USER nobody
CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "8000"]
