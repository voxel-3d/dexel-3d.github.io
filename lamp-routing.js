// The same centreline drives the CAD cut and the non-printable LED guide.
export const trackWidth=10.5;
export function straightTrack(m,length,y,top){
  return m.box(length,trackWidth,1.4,0,y,top-1.2);
}

export function lineRoute(length,y,z,exit,location){
  return {points:[[-length/2,y,z],[length/2,y,z]],exit,location};
}

export function squareRoute(radius,z,exit){
  const points=[[-radius,radius],[-radius,-radius],[radius,-radius],[radius,radius],[-radius,radius]];
  return {points:points.map(([x,y])=>[x,y,z]),exit,location:'по четырём сторонам посадочной плиты, соедините отрезки на углах проводами'};
}
