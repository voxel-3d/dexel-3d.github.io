import {single,tau} from './workshop-solid.js';

// A removable carrier sits inside the 36 mm socket. Each post prints upright
// with its guide ledges growing outwards at less than 45 degrees.
export function carrier(m,p){
  const ring=m.subtract(m.disk(17.8),m.disk(13));
  const parts=[single(m.slice(ring,2),'Кольцо LED',p.body)];
  for(let i=0;i<4;i++){
    const height=p.height-12;
    const post=m.slice(m.round(6,10,1),height);
    const ledges=[];
    if(p.winding==='spiral'){
      for(let z=8+i*3;z<height-9;z+=12){
        ledges.push(m.profile([[-.1,z-2],[1.5,z],[1.5,z+.7],[-.1,z+.7]],7));
      }
    }
    const guides=ledges.map(s=>m.move(m.rotate(s,[0,0,-90]),[3,0,0]));
    parts.push(single(m.combine([post,...guides]),'Стойка LED '+(i+1),p.body));
  }
  return parts;
}
