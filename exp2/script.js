const racks=document.querySelector('#racks');
const shelves=document.querySelector('#shelves');
const door=document.querySelector('#door');
const preview=document.querySelector('#cupboard-preview');
const configuration=document.querySelector('#configuration');
const note=document.querySelector('#design-note');

function createBooks(shelfCount){
  const colours=['#9e5547','#d0a362','#557b72','#405b84','#8f6a91','#c2b08a'];
  let html='<div class="books">';
  for(let i=0;i<5;i++){
    const height=Math.min(48+Math.floor(Math.random()*20),Math.max(18,Math.floor(180/shelfCount)));
    html+=`<i class="book" style="--book:${colours[i%colours.length]};height:${height}px"></i>`;
  }
  return html+'</div>';
}

function updateCupboard(){
  const r=Math.max(1,Math.min(6,Number(racks.value)||1));
  racks.value=String(r);
  const s=Math.max(1,Math.min(6,Number(shelves.value)||1));
  shelves.value=String(s);
  let html='<div class="racks">';
  for(let i=0;i<r;i++){
    let rows='';
    for(let j=0;j<s;j++) {
      const shelfDoors = door.value==='hinged'
      ? '<div class="door left"><i class="handle"></i></div><div class="door right"><i class="handle"></i></div>'
      : door.value==='sliding'
      ? '<div class="door sliding left"><i class="handle"></i></div><div class="door sliding right"><i class="handle"></i></div>'
      : door.value==='lift'
      ? '<div class="door lift"><i class="handle"></i></div>'
      : '';
      rows+=`<div class="shelf-unit"><span class="shelf">${createBooks(s)}</span>${shelfDoors}</div>`;
    }
    html+=`<div class="rack-unit"><div class="rack">${rows}</div></div>`;
  }
  html+='</div>';
  preview.className='doors door-type-'+door.value;
  preview.style.setProperty('--racks',r);preview.style.setProperty('--shelves',s);
  preview.innerHTML=html;
  configuration.textContent=`${r} rack${r>1?'s':''} · ${s} shelves · ${door.options[door.selectedIndex].text}`;
  note.textContent='Click a shelf door to open it, then click that shelf to close it.';
}

[racks,shelves].forEach(el=>el.addEventListener('input',updateCupboard));
door.addEventListener('change',updateCupboard);
preview.addEventListener('click',event=>{
  const shelf=event.target.closest('.shelf-unit');
  const clickedDoor=event.target.closest('.shelf-unit .door');
  if(!shelf||door.value==='open') return;
  if(shelf.classList.contains('is-open')) shelf.classList.remove('is-open');
  else if(clickedDoor) shelf.classList.add('is-open');
});
document.querySelector('#reset-door').addEventListener('click',()=>{
  preview.querySelectorAll('.shelf-unit.is-open').forEach(shelf=>shelf.classList.remove('is-open'));
});

document.querySelector('#customer-form').addEventListener('submit',async e=>{
  e.preventDefault();
  const name=document.querySelector('#user-name').value.trim();
  const phone=document.querySelector('#phone-number').value.trim();
  const result=document.querySelector('#customer-result');
  result.textContent='Saving...';
  try{
    const response=await fetch('/api/customers',{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({
        userName:name,
        phoneNumber:phone,
        cupboardPreference:{
          racks:racks.value,
          shelvesPerRack:shelves.value,
          doorType:door.value
        }
      })
    });
    const data=await response.json();
    if(!response.ok) throw new Error(data.message||'Unable to save customer.');
    result.textContent=`Saved ${name} · ${phone} · ${configuration.textContent}`;
  }catch(error){
    result.textContent=error.message;
  }
});

updateCupboard();
