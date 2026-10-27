"""Versioned optical reveal derivative. Geometry count remains unchanged.
Read v2 authoring, export v3 only; no historical asset is saved over.
"""
import sys
sys.dont_write_bytecode = True
import pathlib
ROOT = pathlib.Path(__file__).resolve().parents[2]
source = ROOT/'assets/blender/build_alpha_final_architecture_v2.py'
program = source.read_text(encoding='utf-8')
program = program.replace("review/alpha-final/iterations/02/staging-architecture", "review/alpha-final/iterations/04/staging-architecture")
for name in ('plaza', 'access', 'orbital-hull'):
    program = program.replace('alpha-final-'+name+'-v2', 'alpha-final-'+name+'-v3')
insertion = '''
# Production optical widths: 18 mm aliases below a pixel in real Panorama.
# 55 mm route reveals / 45 mm rings retain the same mesh topology and count.
text=text.replace("(.018,.005,end-start-.09)","(.055,.005,end-start-.09)")
text=text.replace("m['warm'] if r==5.16 else m['led'],.014,root", "m['warm'] if r==5.16 else m['led'],.045,root")
text=text.replace("(.018,.007,6.16)", "(.055,.007,6.16)")
text=text.replace("m['led'],.012,root", "m['led'],.035,root")
text=text.replace("(.021,.007,2.92)", "(.055,.007,2.92)")
'''
program = program.replace("floor,access=text.split", insertion+"\nfloor,access=text.split")
exec(compile(program,str(source),'exec'),{'__file__':str(source),'__name__':'alpha_final_optical_v3'})
