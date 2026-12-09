@echo off
REM Starts the CircuitForge 3D server and opens it in your browser.
REM (Reading circuit diagrams uses the built-in image reader: pip install opencv-python-headless pillow - see README.)
cd /d "%~dp0"
start "" http://localhost:8000
python server.py
