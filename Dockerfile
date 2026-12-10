# CircuitForge 3D on Google Cloud Run (or any Linux server that runs containers).
# Build and deploy:  gcloud run deploy circuitforge --source . --region us-central1 --allow-unauthenticated
FROM python:3.12-slim

# Tesseract reads the words on diagrams (Linux has no Windows OCR); the fonts are for glyph_reader.py.
RUN apt-get update \
    && apt-get install -y --no-install-recommends tesseract-ocr fonts-liberation fonts-dejavu-core \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# only what the server needs: the web app and the Python readers
COPY server.py schematic_reader.py schematic_generic.py glyph_reader.py tinkercad_import.py ./
COPY web/ web/

# Cloud Run tells the server which port to use in $PORT; HOST=0.0.0.0 lets visitors in
ENV HOST=0.0.0.0 \
    PORT=8080 \
    PYTHONUNBUFFERED=1
CMD ["python", "server.py"]
