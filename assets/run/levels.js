// Lanes are -1/0/1. The fourth value marks the suggested route through a wave.
// 'wall' spans the track. 'echo' places a harmless hologram in the star lane.
export const planets=[
  {
    id:'lava',name:'熔岩星',boss:'熔晶兽',card:'magma-rex',key:'beast',
    intro:'穿越熔岩峡谷，挑战熔晶兽',speed:9,hp:14,run:36,fight:24,
    briefing:'换道躲怪，跨过熔岩石',
    boosts:[['prayer','flex'],['kneeL','kneeR']],
    rules:'跟随星星换道，跳过岩石或下蹲穿过横梁。击中晶核 14 次。',
    waves:[
      [4,0,'jump',-1],[7,-1,'beast',0],[10,0,'duck',1],
      [13,1,'jump',0],[16,0,'beast',-1],[19,-1,'duck',0],
      [22,0,'jump',1],[25,1,'beast',0],[27.8,0,'duck',-1],
      [30.6,-1,'jump',0],[33.5,0,'beast',1]
    ]
  },
  {
    id:'ice',name:'冰封星',boss:'冰霜巨猿',card:'frost-ape',key:'ape',
    intro:'钻过冰墙，击碎巨猿冰盾',speed:9.6,hp:15,run:38,fight:28,
    briefing:'冰墙横跨三道，靠近时下蹲',
    boosts:[['cross','hips'],['leanL','leanR']],
    rules:'整排冰墙只能下蹲穿过。巨猿每受击 5 次会结冰盾，平展双臂蓄力破盾。试玩时长按屏幕或空格。',
    waves:[
      [4,0,'ice',1],[7,0,'wall',1],[10,1,'beast',0],
      [12.8,0,'ice',-1],[15.6,-1,'wall',-1],[18.4,-1,'beast',0],
      [21,0,'ice',1],[23.6,1,'wall',1],[26.2,1,'beast',0],
      [28.8,0,'ice',-1],[31.5,-1,'wall',-1],[34.6,-1,'ice',0]
    ]
  },
  {
    id:'mirage',name:'幻影星',boss:'幻羽凰',card:'astral-phoenix',key:'phoenix',
    intro:'看穿幻象，追击幻羽凰',speed:10.4,hp:16,run:40,fight:32,
    briefing:'穿过透明幻象，跟随金星换道',
    boosts:[['tapL','tapR'],['reachL','reachR']],
    rules:'三只怪兽并排时，带光环的半透明幻象可以穿过。对战时用提示侧的手挥击，试玩时点屏幕左半边或右半边，也可按左右键。',
    waves:[
      [4,0,'echo',-1],[6.8,-1,'duck',0],[9.6,0,'echo',1],
      [12.4,1,'jump',0],[15,0,'echo',-1],[17.6,-1,'echo',0],
      [20,0,'duck',1],[22.5,1,'echo',0],[25,0,'jump',-1],
      [27.5,-1,'echo',1],[30,1,'duck',0],[32.5,0,'echo',-1],
      [35,-1,'echo',0],[37.5,0,'echo',1]
    ]
  }
]

export function buildCourse(level){
  const items=[]
  for(const [at,lane,kind,safe] of level.waves){
    if(kind==='wall'){
      items.push({at,lane:0,kind})
    }else if(kind==='echo'){
      for(const x of [-1,0,1])items.push({at,lane:x,kind:x===safe?'ghost':'beast'})
    }else{
      items.push({at,lane,kind})
      if(at>18||level.id!=='lava')items.push({at,lane:-lane-safe,kind:'beast'})
    }
    for(let j=0;j<5;j++)items.push({at:at-1.42+j*.4,lane:safe,kind:'star'})
  }
  return items
}
