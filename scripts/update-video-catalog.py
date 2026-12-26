"""Refresh the public normal-video catalog from the channel's YouTube uploads playlist.
No user credentials are used. If parsing or image download fails, keep the existing catalog.
Usage: python scripts/update-video-catalog.py
"""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from urllib.request import Request, urlopen
from datetime import datetime, timezone, timedelta
import json, re, tempfile, shutil

PLAYLIST = 'https://www.youtube.com/playlist?list=UULFQy_s17tbjkuUce0q4GCpbw'
BASE = Path(__file__).resolve().parents[1]
ROOT = (BASE / 'dist' if (BASE / 'dist' / 'index.html').exists() else BASE) / 'videos'
UA = 'Mozilla/5.0'
ID = re.compile(r'^[A-Za-z0-9_-]{11}$')

def get(url):
    with urlopen(Request(url, headers={'User-Agent': UA}), timeout=30) as r:
        return r.read()

def walk(node, key):
    if isinstance(node, dict):
        for k, v in node.items():
            if k == key:
                yield v
            else:
                yield from walk(v, key)
    elif isinstance(node, list):
        for sub in node:
            yield from walk(sub, key)

def categories(title):
    rules = [
        ('zipline', r'ジップライン|電柱|電線'),
        ('activity', r'超域活性点'),
        ('factory', r'工業|工場|図面|畑|協約倉庫|化学反応炉|培養|生産'),
        ('event', r'イベント|競技会|六方密境|根脈奇景|宝箱|警備端末|密境の探索者|建設基地'),
        ('growth', r'育成|最適装備|基質|精錬|スキル特化'),
        ('combat', r'ガチャ|インフレ|編成|キャラクター性能|餅武器|DPS'),
        ('resources', r'FP商店|取引券|赤晶玉|資源管理|希少素材|備蓄|理性|日課|週課'),
    ]
    result=[key for key, pattern in rules if re.search(pattern,title,re.I)]
    # A category can match multiple topics; "完全放置" alone is not enough to infer an activity.
    return result or ['other']

def parse(html):
    m=re.search(r'(?:var ytInitialData\s*=\s*|window\["ytInitialData"\]\s*=\s*)(\{)',html)
    if not m: raise ValueError('YouTubeの公開一覧を読み取れませんでした。')
    data=json.JSONDecoder().raw_decode(html[m.start(1):])[0]
    contents=data['contents']; result=[]; seen=set()
    if list(walk(contents,'continuationItemRenderer')):
        raise ValueError('一覧が複数ページになりました。全件取得方法を更新してから実行してください。既存データは変更しません。')
    for v in walk(contents,'lockupViewModel'):
        vid=v.get('contentId')
        if v.get('contentType')!='LOCKUP_CONTENT_TYPE_VIDEO' or not ID.fullmatch(vid or '') or vid in seen:
            continue
        title=v['metadata']['lockupMetadataViewModel']['title']['content']
        dur=''
        for badge in walk(v.get('contentImage',{}),'thumbnailBadgeViewModel'):
            t=badge.get('text','')
            if re.fullmatch(r'\d+:\d{2}(?::\d{2})?',t): dur=t; break
        if not title or not dur: continue
        version=re.search(r'(?i)ver\.?\s*(\d+\.\d+)',title)
        result.append({'id':vid,'title':title,'duration':dur,'categories':categories(title),'version':version.group(1) if version else None,'thumbnail':'thumbnails/'+vid+'.jpg'})
        seen.add(vid)
    if not result: raise ValueError('公開動画を取得できません。')
    return result

def main():
    items=parse(get(PLAYLIST).decode('utf-8'))
    root=ROOT; root.mkdir(parents=True,exist_ok=True)
    # Download in a temporary directory, validate JPEG before replacing any files.
    with tempfile.TemporaryDirectory(dir=root) as t:
        stage=Path(t)
        def thumbnail(item):
            vid=item['id']
            body=get('https://i.ytimg.com/vi/'+vid+'/mqdefault.jpg')
            if len(body)<1000 or not body.startswith(b'\xff\xd8') or not body.endswith(b'\xff\xd9'):
                raise ValueError('サムネイルを取得できません: '+vid)
            (stage/(vid+'.jpg')).write_bytes(body)
        with ThreadPoolExecutor(max_workers=6) as pool:
            list(pool.map(thumbnail,items))
        old=root/'catalog.json'
        if old.exists():
            previous=json.loads(old.read_text(encoding='utf-8'))
            if len(items)<len(previous.get('videos',[]))*.75:
                raise ValueError('件数が大きく減少しました。既存データは変更していません。')
        overrides=root/'category-overrides.json'
        if overrides.exists():
            custom=json.loads(overrides.read_text(encoding='utf-8'))
            for item in items:
                if item['id'] in custom: item['categories']=custom[item['id']]
        stamp=datetime.now(timezone(timedelta(hours=9))).date().isoformat()
        payload={'channel':'Azuki @Game解説','source':PLAYLIST,'updated':stamp,'videos':items}
        thumb=root/'thumbnails';thumb.mkdir(exist_ok=True)
        for file in stage.glob('*.jpg'): shutil.copyfile(file,thumb/file.name)
        output=root/'catalog.json.tmp'
        output.write_text(json.dumps(payload,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
        output.replace(old)
        js=root/'catalog.js.tmp'
        js.write_text('window.EndfieldVideoCatalog = '+json.dumps(payload,ensure_ascii=False,indent=2)+';\n',encoding='utf-8')
        js.replace(root/'catalog.js')
    print(f'{len(items)}本の攻略動画を更新しました ({stamp})')

if __name__=='__main__': main()
