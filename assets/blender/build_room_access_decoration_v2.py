"""Small reusable threshold set, no habitat geometry or operational entity."""
from pathlib import Path
source=Path(__file__).with_name('build_room_decoration_v2.py')
text=source.read_text(encoding='utf8')
exec(compile(text[:text.index('# Command is rebuilt')],str(source),'exec'),globals())
kit.install(api);reset();m=palette();plants=kit.palette(final=True);g=empty('Decoration_access')
g['visualOnly']=True;g['clusters']=3;g['scope']='Immediate room threshold only'
kit.foliage('Entrance living edge',1.15,2.96,.35,plants,.72,g,'broad')
cube('Threshold material insert',(.0,.354,2.83),(1.15,.012,.46),m['metal'],g,.012)
for side in (-1,1):
    cube('Inlaid circulation light',(side*.48,.363,2.83),(.015,.006,.30),m['warm'],g,.003)
    # A small chamfered marker housed by the plant rather than a HUD/console.
cube('Physical access beacon',(1.38,.49,2.72),(.06,.27,.10),m['metal'],g,.018)
cube('Access optical aperture',(1.379,.53,2.777),(.026,.07,.004),m['cyan'],g,.004)
export('access')
