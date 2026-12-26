// Values are factual base-skill effects from the version 1.7 table (2026-12-16).
const SKILLS={
 Endministrator:[],
 Xaihi:[['exp',1,10,3,20],['clue5',2,10,4,15]],
 Perlica:[['weapon',2,20,4,30],['recovery',1,8,3,12]],
 'Chen Qianyu':[['weapon',1,10,3,20],['mineral',2,20,4,30]],
 Purrchena:[['exp',2,20,4,30],['clue2',1,10,3,15]],
 Wulfgard:[['exp',1,10,3,20],['mineral',2,20,4,30]],
 Estella:[['recovery',1,8,3,12],['clue',2,20,4,30]],
 Arclight:[['weapon',1,10,3,20],['clue6',2,10,4,15]],
 Ember:[['exp',1,20,3,30],['clue4',2,10,4,15]],
 Rossi:[['clue',2,20,4,30],['lossReception',1,14,3,18]],
 Avywenna:[['recovery',1,8,3,12],['clue2',2,10,4,15]],
 'Da Pan':[['recovery',2,12,4,16],['fungus',1,10,3,20]],
 Camille:[['exp',2,20,4,30],['plant',1,20,3,30]],
 Gilberta:[['weapon',2,20,4,30],['lossMfg',1,14,3,18]],
 Arcane:[['mineral',1,20,3,30],['plant',2,20,4,30]],
 Snowshine:[['recovery',2,12,4,16],['lossMfg',1,10,3,14]],
 Lifeng:[['recovery',1,12,3,16],['clue3',2,10,4,15]],
 Laevatain:[['exp',1,20,3,30],['lossMfg',2,14,4,18]],
 Akekuri:[['lossMfg',1,10,3,14],['lossReception',2,14,4,18]],
 Fluorite:[['recovery',2,12,4,16],['mineral',1,10,3,20]],
 Yvonne:[['fungus',1,20,3,30],['lossGrowth',2,14,4,18]],
 Catcher:[['recovery',1,8,3,12],['lossGrowth',2,14,4,18]],
 Antal:[['weapon',1,10,3,20],['lossGrowth',2,14,4,18]],
 Alesh:[['recovery',1,8,3,12],['clue1',2,10,4,15]],
 Ardelia:[['clue',1,20,3,30],['lossReception',2,14,4,18]],
 'Last Rite':[['plant',1,20,3,30],['clue7',2,10,4,15]],
 Tangtang:[['plant',2,20,4,30],['lossGrowth',1,14,3,18]],
 Pogranichnik:[['weapon',1,20,3,30],['lossMfg',2,14,4,18]],
 'Zhuang Fangyi':[['exp',2,20,4,30],['lossMfg',1,14,3,18]],
 Mifu:[['fungus',2,20,4,30],['clue3',1,10,3,15]],
 Kay:[['weapon',1,20,3,30],['lossMfg',2,14,4,18]],
 Typhoeus:[['fungus',2,20,4,30],['mineral',1,20,3,30]],
 Liino:[['recovery',2,12,4,16],['lossReception',1,14,3,18]],
 Si:[['clue',1,20,3,30],['lossReception',2,14,4,18]],
 'Argent Flow':[['exp',1,20,3,30],['lossMfg',2,14,4,18]],
 Mimino:[['recovery',2,12,4,16],['lossGrowth',1,10,3,14]]
};
const ROSTER=[
 ['Endministrator','管理人',6],['Perlica','ペリカ',5],['Chen Qianyu','チェン・センユー',5],['Wulfgard','ウルフガード',5],['Arclight','アークライト',5],['Ember','エンバー',6],['Xaihi','ザイヒ',5],['Avywenna','アイビーエナ',5],['Gilberta','ギルベルタ',6],['Snowshine','スノーシャイン',5],['Lifeng','リーフォン',6],['Laevatain','レーヴァテイン',6],['Yvonne','イヴォンヌ',6],['Da Pan','ダパン',5],['Akekuri','アケクリ',4],['Catcher','キャッチャー',4],['Estella','エステーラ',4],['Fluorite','フローライト',4],['Antal','アンタル',4],['Alesh','アレッシュ',5],['Ardelia','アルデリア',6],['Last Rite','ラストライト',6],['Tangtang','タンタン',6],['Rossi','ロッシ',6],['Pogranichnik','ポグラニチニク',6],['Zhuang Fangyi','ゾアン・ファンイ',6],['Mifu','ミ・フ',6],['Arcane','オクギ',6],['Camille','カミーユ',6],['Typhoeus','ティフォロス',6],['Liino','リーノ',6],['Si','スー',6],['Argent Flow','ミンホ',6],['Purrchena','プチエナ',5],['Kay','ケーちゃん',6],['Mimino','ミミノ',5]
].map(([id,name,rarity])=>({id,name,rarity,skills:SKILLS[id]}));
const LABEL={mix:'混合培養（複数素材）',exp:'オペレーター経験値',weapon:'武器経験値',fungus:'菌類',mineral:'鉱物',plant:'晶植',clue:'手がかり収集速度',recovery:'全員の体力回復速度',lossMfg:'製造室の体力消耗軽減',lossGrowth:'培養室の体力消耗軽減',lossReception:'応接室の体力消耗軽減',clue1:'手がかり1の確率',clue2:'手がかり2の確率',clue3:'手がかり3の確率',clue4:'手がかり4の確率',clue5:'手がかり5の確率',clue6:'手がかり6の確率',clue7:'手がかり7の確率'};
if(typeof module!=='undefined')module.exports={ROSTER,SKILLS,LABEL};
