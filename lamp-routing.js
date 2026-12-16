// The same centreline drives the CAD cut and the non-printable LED guide.
export const trackWidth=10.5;
export function straightTrack(m,length,y,top){
  return m.box(length,trackWidth,1.4,0,y,top-1.2);
}

export function lineRoute(length,y,z,exit,location){
  return {points:[[-length/2,y,z],[length/2,y,z]],exit,location};
}

// Printable support under the tape, with its normal shared by the preview.
export function tiltedTrack(m,length,y,bottom,degrees,width=8.6){
  const angle=degrees*Math.PI/180,s=Math.sin(angle),c=Math.cos(angle);
  const a=width*c/2,b=width*s/2,seat=1+b;
  const solid=m.move(m.profile([[-a,0],[a,0],[a,seat+b],[-a,seat-b]],length),[0,y,bottom]);
  const direction=[0,-s,c],stripThickness=1;
  return {solid,y:y-s*stripThickness/2,z:bottom+seat+c*stripThickness/2,direction,stripWidth:7,stripThickness};
}
