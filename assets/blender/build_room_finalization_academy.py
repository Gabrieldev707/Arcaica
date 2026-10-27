"""Additive finish-calibrated derivative of the approved hybrid Agent Academy."""
import runpy, sys
provided = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
defaults = ['--room', 'room-3', '--output-blend', 'assets/blender/room-final-academy.blend', '--output-glb', 'public/assets/arcadia/room-final-academy.glb']
for key in ('--room', '--output-blend', '--output-glb'):
    if key in provided: defaults[defaults.index(key) + 1] = provided[provided.index(key) + 1]
sys.argv = [sys.argv[0], '--', *defaults]
runpy.run_path('assets/blender/finalize_existing_room.py', run_name='__main__')
