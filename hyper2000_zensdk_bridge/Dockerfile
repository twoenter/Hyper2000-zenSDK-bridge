FROM python:3.13-alpine
LABEL org.opencontainers.image.title="Hyper2000 zenSDK Bridge" \
      org.opencontainers.image.description="Local HTTP path bridge between OmniBattery and the Hyper2000 Node-RED flow" \
      org.opencontainers.image.source="https://github.com/twoenter/Hyper2000-zenSDK-bridge" \
      org.opencontainers.image.licenses="MIT" \
      org.opencontainers.image.version="0.3.0"
COPY bridge.py /bridge.py
ENV PYTHONUNBUFFERED=1
EXPOSE 8089
CMD ["python3", "/bridge.py"]
