"""Where things are: this folder, the game's models, and a place for what is only needed while baking."""
import os, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(HERE+'/../../..'); OUT = ROOT+'/assets/models/'; THREE_URL = 'file://'+ROOT+'/vendor/three/three.module.js'
WORK = os.environ.get('BEASTS', tempfile.gettempdir()+'/beasts'); os.makedirs(WORK, exist_ok=True); sys.path.insert(0, HERE)
