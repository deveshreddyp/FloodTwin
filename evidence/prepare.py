"""Extract the reproducible NYC benchmarks from a pinned public data snapshot.

Run with a checkout of the source repo as argv[1]. See README for exact revision.
"""
from pathlib import Path
from datetime import datetime, timedelta, timezone
import json, sys, csv, itertools
import pyarrow.parquet as pq

base = Path(sys.argv[1]) / 'data'
out = Path(__file__).resolve().parent
with (base / 'flood-events.csv').open(encoding='utf8',newline='') as f:
    rows = list(csv.DictReader(f))
assert len(rows) == 3829
assert len({(r['sensor_id'],r['flood_start_time']) for r in rows}) == len(rows)
with (base / 'swmm/carroll-st-storms.csv').open() as f:
    storms = list(csv.DictReader(f))
radar = {r['start_utc']:r for r in pq.read_table(base/'rainfall/carroll-st-radar.parquet').to_pylist()}
corner = [r for r in rows if r['sensor_id']=='BK-carroll-st-4th-av-0ery00']
observations = []
for s in storms:
    begin,end = (datetime.fromisoformat(s[key]) for key in ['began_utc','ended_utc'])
    hits = [r for r in corner if begin<=datetime.fromisoformat(r['flood_start_time']).replace(tzinfo=timezone.utc)<=end]
    assert len(hits)==int(s['floods'])
    d = max(float(r['max_depth_inches']) for r in hits)
    start = begin.replace(minute=0,second=0,microsecond=0)-timedelta(hours=2)
    assert end<=start+timedelta(hours=6)
    q = []
    for i in range(6):
        bins = [radar[start+timedelta(minutes=i*60+j*15)] for j in range(4)]
        total = bins[0]['hourly_in']
        assert total>=0 and all(r['hourly_in']==total and r['radar_in']>=0 for r in bins)
        weight = sum(r['radar_in'] for r in bins)
        q.extend(round(total*25.4*(r['radar_in']/weight if weight else 0.25),7) for r in bins)
    observations.append(dict(id=int(s['storm']),split=s['use'],start=start.isoformat(),observed_mm=round(d*25.4,3),mm=q))
assert [r['split'] for r in observations]==['adjust']*3+['withheld']*6
(out/'storms.json').write_text(json.dumps(observations,indent=2)+'\n')

# Rank two different events at the same sensor. Avoid counting non-events below
# the threshold and exact ties as evidence either way.
def compare(cut,depth_margin=0,time_margin=0):
    data = {}
    for row in rows:
        d=float(row['max_depth_inches'])
        t=float(row['duration_above_%d_inches_mins'%cut])
        if d>=cut and t>0:
            data.setdefault(row['sensor_id'],[]).append((d,t))
    flipped=pairs=sites=any_flip=0
    for seq in data.values():
        diffs=[(a-c,b-d) for (a,b),(c,d) in itertools.combinations(seq,2)
               if abs(a-c)>depth_margin and abs(b-d)>time_margin]
        n=sum(x*y<0 for x,y in diffs)
        sites+=int(len(diffs)>0)
        any_flip+=int(n>0)
        pairs+=len(diffs)
        flipped+=n
    return dict(inches=cut,margin_in=depth_margin,margin_min=time_margin,events=sum(map(len,data.values())),
                sites=sites,sites_with_flip=any_flip,pairs=pairs,flips=flipped)
results=[compare(c,d,t) for d,t in [(0,0),(1,10)] for c in (4,12,24)]
(out/'counts.json').write_text(json.dumps(results,indent=2)+'\n')
print(results)
