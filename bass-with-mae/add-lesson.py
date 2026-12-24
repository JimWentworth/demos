"""Append a short note drill to Mae's course. Requires Python 3."""
from pathlib import Path
import argparse,json,re,shutil
root=Path(__file__).resolve().parent
p=argparse.ArgumentParser(description=__doc__)
for arg in ['title','text','notes']:p.add_argument(arg)
p.add_argument('--audio',type=Path,help='Optional recorded MP3')
p.add_argument('--hint',action='store_true')
p.add_argument('--intro',default='Play these notes on the virtual bass.')
p.add_argument('--finish',default='Repeat the exercise with your eyes closed.')
a=p.parse_args()
slug=re.sub('[^a-z0-9]+','-',a.title.lower()).strip('-')
index=root/'lessons/index.json'
ids=json.loads(index.read_text())
dest=root/'lessons'/(slug+'.json')
if not slug or slug in ids or dest.exists():p.error('Choose another title')
notes=a.notes.split()
if not notes or set(notes)-set('E A D G Bb B'.split()):p.error('Use E A D G Bb B separated by spaces')
step=dict(text=a.text,notes=a.notes,hint=a.hint,prompt=' → '.join(notes))
if a.audio:
 out=root/'audio'/(slug+'.mp3')
 if out.exists() or not a.audio.is_file() or a.audio.suffix.lower()!='.mp3':p.error('Check MP3 input and destination')
 shutil.copyfile(a.audio,out)
 step['audio']='audio/'+out.name
dest.write_text(json.dumps(dict(title=a.title,intro=a.intro,finish=a.finish,steps=[step]),indent=2,ensure_ascii=False)+'\n')
index.write_text(json.dumps(ids+[slug],indent=2)+'\n')
print('Added',slug)
