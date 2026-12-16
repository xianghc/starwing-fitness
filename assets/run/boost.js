// The figure faces the player like a mirror. Each pair is an elbow and a wrist.
const poses={
  prayer:['胸前合掌','双手在胸前合拢','up',[33,63,58,48]],
  flex:['双臂屈肘','抬平手肘，前臂向上','down',[21,40,22,17]],
  cross:['交叉抱胸','双手交叉，抱住双肩','down',[37,64,73,41]],
  hips:['双手叉腰','手放腰两侧，手肘向外','up',[29,58,46,73]],
  knee:['提膝','轻抬膝盖','left',[30,55,35,75]],
  lean:['侧屈','双臂放松，上身轻轻侧弯','left',[22,68,25,87]],
  tap:['碰肩','碰另一侧肩膀','left',[42,65,74,40]],
  reach:['斜上伸展','向斜上方伸直手臂','left',[30,27,14,11]]
}
const arrows={up:'↑',down:'↓',left:'←',right:'→'}
export const roundTime=8
export const holdTime=.42
export function moveInfo(id){
  const type=id.replace(/[LR]$/,'')
  const right=id.endsWith('R'), side=right?'右':'左'
  const [label,instruction,control,arm]=poses[type]
  const key=right?'right':control
  let title=label,hint=instruction
  if(type==='knee'){title=side+'腿提膝';hint='轻抬'+side+'膝，或单举'+side+'手'}
  if(type==='lean'){title='向'+side+'侧屈';hint='身体向'+side+'轻轻侧弯'}
  if(type==='tap'){title=side+'手碰肩';hint=side+'手碰'+(right?'左':'右')+'肩，另一手放下'}
  if(type==='reach'){title=side+'臂斜举';hint=side+'手斜向上伸，另一手放下'}
  return {type,title,hint,key,arrow:arrows[key],arm,right}
}

export function figure(id){
  const {type,arm,right}=moveInfo(id)
  const lean=type==='lean', knee=type==='knee'
  const joint=(x,y)=>'<circle cx="'+x+'" cy="'+y+'" r="5.2" fill="#fff3a8"/><circle class="pulse" cx="'+x+'" cy="'+y+'" r="8" fill="none" stroke="#ffcf49" stroke-width="2"/>'
  function limb(points,active){
    const coords=points.join(' ')
    return '<polyline points="'+coords+'" stroke="#071632" stroke-width="13"/><polyline points="'+coords+'" stroke="'+(active?'#ffd45d':'#76ddff')+'" stroke-width="8.5"/>'+(active?joint(...points.slice(-2)):'')
  }
  const both=['cross','prayer','hips','flex'].includes(type)
  const [x,y,u,v]=arm
  const leftLeg=knee?[51,76,36,64,34,92]:[51,76,46,95,42,115]
  const rightArm=both?[120-x,y,120-u,v]:lean?[61,55,65,74]:[86,61,88,79]
  return `<svg class="move-demo" viewBox="0 0 120 128" aria-hidden="true">
    <ellipse cx="60" cy="117" rx="39" ry="5" fill="#1b80ea" opacity=".33"/>
    <g transform="${right?'translate(120 0) scale(-1 1)':''}" fill="none" stroke-linecap="round" stroke-linejoin="round">
      ${limb([69,76,74,95,78,115],false)}
      ${limb(leftLeg,false)}
      <g transform="${lean?'rotate(-22 60 75)':''}">
        <path d="M43 39Q60 31 77 39L71 76Q60 81 49 76Z" fill="#2574d6" stroke="#94eeff" stroke-width="3"/>
        <path d="M45 43L60 56L75 43L60 49Z" fill="#e0ffff"/>
        <path d="M60 3L74 13V24L66 33H54L46 24V13Z" fill="#9fefff" stroke="#328ce7" stroke-width="2"/>
        <path d="M48 15L60 20L72 15L69 23L60 26L51 23Z" fill="#062450"/>
        <path d="M56 7L60 3L64 7L60 16Z" fill="#ffee84"/>
      </g>
      ${limb([lean?62:76,lean?35:40,...rightArm],both)}
      ${limb([lean?32:44,lean?49:40,...arm],!knee)}
      ${knee?joint(36,64):''}
    </g>
  </svg>`
}

export function beginBoost(ids){
  return {ids,index:0,time:roundTime,held:0,ready:0,matchedAt:0,done:false}
}

// Only fresh camera samples count. A missing landmark or a frozen video cannot finish a hold.
export function readPose(round,matched,now){
  if(round.done||round.ready>0)return
  const dt=(now-round.matchedAt)/1000
  if(!matched||!round.matchedAt||dt>.24)round.held=0
  else round.held+=Math.min(dt,.12)
  round.matchedAt=matched?now:0
}
