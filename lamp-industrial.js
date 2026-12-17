import {cyberReferenceTower} from './lamp-cyber-reference.js?v=cyber-corners-1';
import {modularReferenceTower} from './lamp-modular-reference.js?v=modular-ref-1';

export function industrialTower(m,p){
  return p.architecture==='cyber'?cyberReferenceTower(m,p):modularReferenceTower(m,p);
}
