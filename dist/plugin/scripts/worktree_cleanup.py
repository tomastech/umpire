#!/usr/bin/env python3
import os, sys
from pathlib import Path
os.execvp("bun", ["bun", "--no-env-file", str(Path(__file__).resolve().with_suffix(".mjs")), *sys.argv[1:]])
