export function dimensionStepper(input,label,step=null){
  const control=document.createElement('span');
  control.className='cad-dimension-stepper';
  const button=(side,text)=>{
    const item=document.createElement('button');
    item.type='button';
    item.className='suite-btn';
    item.textContent=text;
    item.setAttribute('aria-label',(side>0?'Увеличить: ':'Уменьшить: ')+label);
    item.addEventListener('click',()=>{
      if(step===null){
        if(side>0) input.stepUp();
        else input.stepDown();
      }else{
        const amount=(Number.isFinite(input.valueAsNumber)?input.valueAsNumber:0)+step*side;
        const value=Math.min(Number(input.max||Infinity),Math.max(Number(input.min||-Infinity),amount));
        input.value=+value.toFixed(5);
      }
      input.dispatchEvent(new Event('input',{bubbles:true}));
    });
    return item;
  };
  control.append(button(-1,'−'),input,button(1,'+'));
  return control;
}
