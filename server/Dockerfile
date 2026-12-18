FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1 PIP_DISABLE_PIP_VERSION_CHECK=1
WORKDIR /app
COPY requirements.txt .
RUN pip install -r requirements.txt

# The Whisper model is downloaded once, while building, and stored inside the image.
# After that the helper never needs to download anything.
ARG WHISPER_MODEL=base.en
RUN python -c "from faster_whisper import download_model; download_model('${WHISPER_MODEL}', output_dir='/models/whisper')"

COPY app.py schedule.py ./
ENV HF_HUB_OFFLINE=1 CONFIG_DIR=/config MODEL_DIR=/models/whisper OMP_NUM_THREADS=2
EXPOSE 8765
CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "8765", "--workers", "1", "--no-access-log", "--proxy-headers"]
