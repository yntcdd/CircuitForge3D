@echo off
REM Rebuilds the 3 part models (GLB + thumbnails + .blend) with Blender.
cd /d "%~dp0"
"C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --factory-startup --python blender\build_parts.py
pause
