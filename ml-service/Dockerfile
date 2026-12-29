FROM python:3.11-slim

# Install OpenMP runtime required by XGBoost on Debian slim
RUN apt-get update \
    && apt-get install -y --no-install-recommends libgomp1 \
    && rm -rf /var/lib/apt/lists/*

# Create non-root user for hardened runtime
RUN useradd --create-home --shell /bin/sh appuser

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY --chown=appuser:appuser main.py ./main.py
COPY --chown=appuser:appuser artifacts ./artifacts

USER appuser

ENV ALLOWED_ORIGINS=*
ENV ENABLE_RELOAD_ENDPOINT=false
EXPOSE 8000

CMD ["sh", "-c", "uvicorn main:app --host 0.0.0.0 --port ${PORT:-8000}"]
