"""Rebuild approved Command architecture, preserving table/display/scale."""
import sys,pathlib,bpy
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parent))
from frontend_completion_common import api,kit,export,version
original_chair,original_station=kit.chair,kit.station
def spaced_chair(name,x,z,a,m,par):
    if name=='Strategy chair 2':return original_chair(name,-.83,-1.95,.35,m,par)
    if name=='Strategy chair 5':return original_chair(name,.83,-1.95,-.35,m,par)
    return None
def spaced_station(name,x,z,a,m,par):
    if name=='Front operator station':return None
    return original_station(name,x,z,a,m,par)
def save(*_):
    root=bpy.data.objects['CommandRoom'];root.name='CommandCirculation';root['completionZone']='CommandCirculation'
    # Keep the complete approved table/hologram assembly and every material.
    # A56cm rearward spacing correction opens its front/right approach around
    # the protected Git Bot's operational anchor; architecture stays fixed.
    prefixes=('Strategy pedestal','Pedestal underlight','Strategy ceramic rim','Strategy metal inset','Strategy data surface','Display rim LED','Holographic data globe','Hologram latitude','Hologram meridian','Table control pad')
    for obj in bpy.data.objects:
        if obj.name.startswith(prefixes):obj.location.y+=.56
    root['tableSpacingOffsetZ']=-.56
    root['retainedTable']=True;root['twoIndependentBodies']=True;root['visualOnly']=True
    export('command',version())
kit.chair=spaced_chair;kit.station=spaced_station;api['export']=save
try:kit.build_command(api)
finally:kit.chair=original_chair;kit.station=original_station
