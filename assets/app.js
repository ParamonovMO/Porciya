'use strict';
const $=id=>document.getElementById(id);
const db=[
['Омлет','omelette',154,10.6,11.7,1.6],['Пицца','pizza',266,11,10,33],['Суши','sushi',150,5,3,26],['Гамбургер','hamburger',250,13,10,28],['Борщ','borscht',49,2,2,6],['Пельмени','dumpling|pelmeni',245,10,12,24],['Картофельное пюре','mashed potato',100,2,4,14],['Чизкейк','cheesecake',321,6,23,26],['Плов','pilaf',180,6,8,21],['Спагетти','spaghetti',158,6,1,31],['Блины','pancake|blini|crêpe',210,6,8,28],['Яблочный пирог','apple pie',237,2,11,34],['Рисовая каша','rice pudding',110,3,3,18],['Гречка варёная','buckwheat',110,4,1,21],['Рис варёный','cooked rice|steamed rice',130,2.7,.3,28],['Куриная грудка','chicken breast',165,31,3.6,0],['Овсяная каша','oatmeal|porridge',88,3,2,14],['Картофель фри','french fries',312,3.4,15,41],['Салат Цезарь','caesar salad',170,6,14,6],['Банан','^banana$',89,1.1,.3,23],['Яйцо варёное','boiled egg',155,13,11,1],['Йогурт','^yogurt$',62,4,3,5],['Творог 5%','^quark$',121,17,5,2],['Котлета мясная','^cutlet$',230,15,16,7],['Яблоко','^apple$',52,.3,.2,14]];
const store='portion.v1';let state=JSON.parse(localStorage.getItem(store)||'{"goal":0,"entries":[]}');
const today=new Date();$('day').value=new Date(today-today.getTimezoneOffset()*60000).toISOString().slice(0,10);
const metric=['ккал','Б','Ж','У'];const persist=()=>localStorage.setItem(store,JSON.stringify(state));
function totals(){return state.entries.filter(x=>x.day===$('day').value).reduce((a,x)=>a.map((v,i)=>v+x.per[i]*x.g/100),[0,0,0,0]);}
function render(){const [k,p,f,c]=totals(),g=state.goal;
 $('balanceLabel').textContent=g?(k>g?'Сверх личной цели':'Остаток по дневнику'):'Записано за день';
 $('balance').textContent=Math.round(g?Math.abs(g-k):k)+' ккал';
 $('summary').textContent=g?Math.round(k)+' из '+g+' ккал':'Можно указать свою цель';
 $('macros').textContent='Белки '+Math.round(p)+' г · Жиры '+Math.round(f)+' г · Углеводы '+Math.round(c)+' г';
 $('progress').style.width=(g?Math.min(100,k/g*100):0)+'%';const list=$('entries');list.replaceChildren();
 for(const x of state.entries.filter(x=>x.day===$('day').value).reverse()){const row=document.createElement('div');row.className='row';const info=document.createElement('div');info.textContent=x.name;const meta=document.createElement('small');meta.textContent=x.g+' г · ≈ '+Math.round(x.per[0]*x.g/100)+' ккал';info.append(meta);const del=document.createElement('button');del.textContent='Удалить';del.onclick=()=>{state.entries=state.entries.filter(v=>v!==x);persist();render()};row.append(info,del);list.append(row);}
 if(!list.children.length)list.textContent='Пока нет записей.';$('repeat').hidden=!state.entries.length;}
db.forEach((v,i)=>$('foods').add(new Option(v[0],i)));$('foods').add(new Option('Своё блюдо','custom'));
['ккал','Белки, г','Жиры, г','Углеводы, г'].forEach((n,i)=>{const label=document.createElement('label');label.textContent=n;const input=document.createElement('input');Object.assign(input,{id:'m'+i,type:'number',min:'0',max:i?'100':'1000',step:'any'});label.append(input);$('customFields').append(label)});
function values(){return $('foods').value==='custom'?metric.map((_,i)=>Number($('m'+i).value)):db[+$('foods').value].slice(2);}
function preview(){const custom=$('foods').value==='custom';$('custom').hidden=!custom;$('name').required=custom;metric.forEach((_,i)=>$('m'+i).required=custom);
 const grams=Number($('grams').value),v=values().map(x=>x*grams/100);
 $('estimate').textContent='≈ '+Math.round(v[0])+' ккал · Б '+Math.round(v[1])+' · Ж '+Math.round(v[2])+' · У '+Math.round(v[3])+' г';
 const left=state.goal-totals()[0]-v[0];$('forecast').textContent=state.goal?(left>=0?'После порции останется ':'После порции сверх цели ')+Math.round(Math.abs(left))+' ккал':'';}
function openMeal(){if(!$('editor').open)$('editor').showModal();$('mealForm').reset();$('suggest').replaceChildren();$('grams').value=100;$('message').textContent='Выберите блюдо и укажите фактический вес. Значения справочника приблизительные.';preview();}
function recognized(msg,ids){$('scan').disabled=false;openMeal();$('message').textContent=msg;ids.forEach((id,j)=>{const name=labels[id]||'';const i=db.findIndex(v=>new RegExp(v[1],'i').test(name));const choose=()=>{$('foods').value=i<0?'custom':String(i);$('name').value=name;preview();};const b=document.createElement('button');b.type='button';b.textContent=i<0?name:db[i][0];b.onclick=choose;$('suggest').append(b);if(j===0)choose();});}
$('manual').onclick=openMeal;$('scan').onclick=()=>{Device.capture();};$('day').onchange=render;
$('mealForm').oninput=preview;$('half').onclick=()=>{$('grams').value=Math.max(1,Math.round(Number($('grams').value)/2));preview()};
$('double').onclick=()=>{$('grams').value=Math.min(5000,Number($('grams').value)*2);preview()};
$('mealForm').onsubmit=e=>{e.preventDefault();const name=$('foods').value==='custom'?$('name').value.trim():db[+$('foods').value][0];if(!name)return;state.entries.push({day:$('day').value,name,g:Number($('grams').value),per:values()});persist();$('editor').close();render()};
$('repeat').onclick=()=>{const x=state.entries[state.entries.length-1];openMeal();$('foods').value='custom';$('name').value=x.name;$('grams').value=x.g;x.per.forEach((v,i)=>$('m'+i).value=v);preview()};
$('goalBtn').onclick=()=>{$('goal').value=state.goal||'';$('goals').showModal()};$('goalForm').onsubmit=e=>{e.preventDefault();state.goal=Number($('goal').value);persist();$('goals').close();render()};
document.querySelectorAll('.close').forEach(b=>b.onclick=()=>b.closest('dialog').close());function closeEditor(){const d=document.querySelector('dialog[open]');if(!d)return false;d.close();return true;}render();
