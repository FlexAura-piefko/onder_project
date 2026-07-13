import sys
import os

path = '/home/FlexAura/mysite'
if path not in sys.path:
    sys.path.insert(0, path)

from src.flask_app import application