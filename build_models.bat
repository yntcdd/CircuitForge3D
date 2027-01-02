@echo off
REM Rebuilds the 3D part models (GLB + thumbnails) with Blender.
REM   build_models.bat              every part
REM   build_models.bat led nano     only these parts
cd /d "%~dp0"
"C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --factory-startup --python blender\remodel_parts.py -- %*
pause
